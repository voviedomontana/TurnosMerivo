import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

export async function runAttendanceConcurrency({ sql, dbName, prefix }) {
  assert.ok(prefix.startsWith("merivo-s2-check-"));
  assert.equal(dbName, `${prefix}-db`);
  const clients = new Set();
  let serial = 0;
  async function until(check) {
    for (let n = 0; n < 320; n++) {
      if (check()) return;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw Error("Attendance concurrency barrier timed out");
  }
  function connection() {
    const name = `attendance-${++serial}`;
    const child = spawn(
      "docker",
      [
        "exec",
        "-i",
        dbName,
        "psql",
        "-X",
        "-U",
        "postgres",
        "-d",
        "postgres",
        "-At",
        "-v",
        "ON_ERROR_STOP=1",
        "-v",
        "VERBOSITY=verbose",
      ],
      { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
    );
    const c = { name, child, output: "", error: "", closed: false, code: null };
    clients.add(c);
    child.stdout.on("data", (value) => {
      c.output += value;
    });
    child.stderr.on("data", (value) => {
      c.error += value;
    });
    child.stdin.on("error", () => {});
    child.on("error", () => {
      c.closed = true;
      c.code = -1;
    });
    child.on("close", (code) => {
      c.closed = true;
      c.code = code;
      clients.delete(c);
    });
    c.send = (query) => child.stdin.write(query + "\n");
    c.finish = async (query = "") => {
      child.stdin.end(query);
      await until(() => c.closed);
      return c;
    };
    c.send(
      `set application_name='${name}';set statement_timeout='10s';set lock_timeout='9s';`,
    );
    return c;
  }
  async function waiting(c) {
    await until(() => {
      assert.ok(!c.closed, "Attendance actor must wait on the root");
      return (
        sql(
          `select count(*) from pg_stat_activity where application_name='${c.name}' and wait_event_type='Lock'`,
        ) === "1"
      );
    });
  }
  const b = randomUUID(),
    owner = randomUUID(),
    barber = randomUUID(),
    member = randomUUID(),
    staff = randomUUID(),
    customer = randomUUID(),
    service = randomUUID();
  const ids = Array.from({ length: 4 }, () => randomUUID());
  sql(`begin;insert into auth.users(id,email,email_confirmed_at) values('${owner}','attendance-owner-${owner}@example.test',now()),('${barber}','attendance-barber-${barber}@example.test',now());
    insert into public.businesses(id,slug,name) values('${b}','attendance-${b.slice(0, 16)}','Attendance race');
    insert into public.business_settings(business_id) values('${b}');
    insert into public.business_members(business_id,user_id,role) values('${b}','${owner}','owner');
    insert into public.business_members(id,business_id,user_id,role) values('${member}','${b}','${barber}','barber');
    insert into public.staff_members(id,business_id,member_id,display_name) values('${staff}','${b}','${member}','Synthetic staff');
    insert into public.customers(id,business_id,full_name) values('${customer}','${b}','Synthetic client');
    insert into public.services(id,business_id,name,price_cents,duration_minutes,buffer_minutes) values('${service}','${b}','Corte',1000,30,0);
    insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by)
    values ${ids.map((id, n) => `('${id}','${b}','${customer}','${staff}','${service}',now()-interval '${n + 1} hours',now(),now(),'Corte',1000,30,0,'${owner}')`).join(",")};
    insert into app.appointment_occupancy(business_id,appointment_id,staff_member_id,generation,starts_at,blocked_until) select business_id,id,staff_member_id,1,starts_at,blocked_until from public.appointments where business_id='${b}';commit;`);
  function actor(c, id, user = owner, status = "arrived", key = randomUUID()) {
    c.send(
      `begin;set local role authenticated;set local "request.jwt.claim.sub"='${user}';set local "request.jwt.claims"='{"aal":"${user === owner ? "aal2" : "aal1"}"}';select api.mark_attendance('${b}','${id}','${status}','${key}',0,1);`,
    );
  }
  try {
    // One committed observation, one stale contender, distinct backend sessions.
    const first = connection(),
      second = connection();
    actor(first, ids[0]);
    await until(() => first.output.includes('"version": 1'));
    actor(second, ids[0], owner, "absent");
    await waiting(second);
    await first.finish("commit;");
    await second.finish("commit;");
    assert.equal(first.code, 0);
    assert.match(second.error, /PT412/);
    assert.equal(
      sql(
        `select count(*) from app.attendance_events where appointment_id='${ids[0]}'`,
      ),
      "1",
    );
    for (const [index, change, expected] of [
      [
        1,
        `update public.business_members set status='suspended' where id='${member}';`,
        /PT404/,
      ],
      [
        2,
        `update public.staff_members set member_id=null where id='${staff}';`,
        /PT404/,
      ],
      [
        3,
        `update public.appointments set status='cancelled' where id='${ids[3]}';update app.appointment_occupancy set released_at=clock_timestamp() where appointment_id='${ids[3]}' and released_at is null;`,
        /PT412/,
      ],
    ]) {
      sql(
        `update public.business_members set status='active' where id='${member}';update public.staff_members set member_id='${member}' where id='${staff}';`,
      );
      const blocker = connection(),
        contender = connection();
      blocker.send(
        `begin;select id from public.businesses where id='${b}' for update;select 'ROOT_HELD';`,
      );
      await until(() => blocker.output.includes("ROOT_HELD"));
      actor(contender, ids[index], barber);
      await waiting(contender);
      await blocker.finish(change + "commit;");
      await contender.finish("commit;");
      assert.equal(blocker.code, 0);
      assert.match(contender.error, expected);
      assert.equal(
        sql(
          `select count(*) from app.appointment_attendance where appointment_id='${ids[index]}'`,
        ),
        "0",
      );
    }
    console.log(
      "Attendance concurrency PASS: 4 independent-session races; single winner, revocation, reassignment and cancellation revalidated after root wait.",
    );
    return 4;
  } finally {
    for (const c of clients) {
      c.child.stdin.end("rollback;\n");
      c.child.kill();
    }
  }
}
