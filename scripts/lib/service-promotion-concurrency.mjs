import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { publicBookingFixture } from "./public-booking-fixture.mjs";

export function verifyPromotionLegacyMigration(sql, migration) {
  const user = randomUUID(),
    business = randomUUID(),
    id = randomUUID(),
    key = randomUUID();
  const command = `select api.write_catalog('${business}','service','${id}','create','{"name":"Legacy promotion fixture","price_cents":10000,"duration_minutes":30}','${key}',null)`;
  sql(`begin;
    insert into auth.users(id,email,email_confirmed_at) values('${user}','legacy-${user}@example.test',now());
    insert into public.businesses(id,slug,name) values('${business}','lp-${business.slice(0, 20)}','Legacy promotion fixture');
    insert into public.business_settings(business_id) values('${business}');
    insert into public.business_members(business_id,user_id,role) values('${business}','${user}','owner');
    set local role authenticated;set local "request.jwt.claim.sub"='${user}';set local "request.jwt.claims"='{"aal":"aal2"}';
    ${command};reset role;
    select set_config('fixture.old_result',(select result::text from app.catalog_requests where business_id='${business}' and key='${key}'),true);
    ${migration}
    set local role authenticated;${command};reset role;
    do $$begin
      if (select count(*) from public.audit_logs where entity_id='${id}')<>1
        or (select version from public.services where id='${id}')<>1
        or (select result from app.catalog_requests where business_id='${business}' and key='${key}')<>current_setting('fixture.old_result')::jsonb then
        raise exception 'Legacy catalog replay changed';end if;
    end$$;rollback;`);
  console.log(
    "Promotion migration PASS: pre-migration catalog intent replays after migration without changing result, version or audit.",
  );
}

export async function runServicePromotionConcurrency({ sql, dbName, prefix }) {
  assert.ok(prefix.startsWith("merivo-s2-check-"));
  assert.equal(dbName, `${prefix}-db`);
  const clients = new Set();
  let serial = 0;
  async function until(check) {
    for (let i = 0; i < 400; i++) {
      if (check()) return;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw Error("Promotion concurrency barrier timed out");
  }
  function connection() {
    const name = `promotion-${++serial}`;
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
    child.stdout.on("data", (x) => {
      c.output += x;
    });
    child.stderr.on("data", (x) => {
      c.error += x;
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
    c.send = (q) => child.stdin.write(q + "\n");
    c.finish = async (q = "") => {
      child.stdin.end(q);
      await until(() => c.closed);
      return c;
    };
    c.send(
      `set application_name='${name}';set statement_timeout='12s';set lock_timeout='11s';`,
    );
    return c;
  }
  async function waiting(c) {
    await until(() => {
      assert.ok(!c.closed, "Promotion waiter unexpectedly exited");
      return (
        sql(
          `select count(*) from pg_stat_activity where application_name='${c.name}' and wait_event_type='Lock'`,
        ) === "1"
      );
    });
  }
  const f = publicBookingFixture(sql);
  const claims = `set role authenticated;set "request.jwt.claim.sub"='${f.owner}';set "request.jwt.claims"='{"aal":"aal2"}';`;
  const backend = "set role app_server;";
  const envelope = JSON.stringify({
    key_id: "fixture",
    nonce: "c".repeat(16),
    tag: "d".repeat(22),
    ciphertext: "e".repeat(58),
  });
  const json = (query) => JSON.parse(sql(query).split(/\r?\n/).at(-1));
  const window = (end) =>
    sql(
      `update public.services set promotion_price_cents=120000,promotion_starts_at=clock_timestamp()-interval '1 hour',promotion_ends_at=${end} where id='${f.service}';`,
    );
  const preview = () =>
    json(
      backend +
        `select app_internal.public_availability('${f.slug}','${f.staff}','${f.service}','${f.day}',1);`,
    );
  function intent(q, hour) {
    const attempt = randomUUID(),
      id = randomUUID(),
      key = randomUUID();
    sql(
      backend +
        `select app_internal.public_issue_attempt('${f.slug}','${attempt}','${"a".repeat(43)}');`,
    );
    const data = {
      staff_id: f.staff,
      service_id: f.service,
      starts_at: `${f.day}T${hour}:00:00-03:00`,
      quote_id: q.quote_id,
      customer: {
        full_name: "Promotion synthetic fixture",
        phone_raw: "1144445555",
      },
      privacy_policy_version: "test-notice-v1",
    };
    return {
      id,
      query:
        backend +
        `select app_internal.public_create('${f.slug}','${attempt}','${"a".repeat(43)}','${id}','${key}','${JSON.stringify(data)}','${"b".repeat(43)}','${f.day}T${hour}:00:00-03:00'::timestamptz+interval '24 hours','${envelope}');`,
    };
  }
  async function root() {
    const c = connection();
    c.send(
      `begin;select id from public.businesses where id='${f.b}' for update;select 'ROOT_HELD';`,
    );
    await until(() => c.output.includes("ROOT_HELD"));
    return c;
  }
  function assertNoEffects() {
    assert.equal(
      sql(
        `select (select count(*) from public.appointments where business_id='${f.b}')+(select count(*) from public.customers where business_id='${f.b}' and source='public_booking')+(select count(*) from app.appointment_occupancy where business_id='${f.b}')+(select count(*) from public.audit_logs where business_id='${f.b}')+(select count(*) from public.appointment_events where business_id='${f.b}')+(select count(*) from app.appointment_outbox where business_id='${f.b}')+(select count(*) from app.public_booking_requests where business_id='${f.b}')+(select count(*) from app.appointment_requests where business_id='${f.b}')`,
      ),
      "0",
      "Price rejection must roll back every booking effect",
    );
  }
  let passed = 0;
  sql(
    "update app.public_booking_runtime set disposable=true,staging_enabled=false;",
  );
  try {
    // The clock, not an edit/version bump, invalidates a quote while root is held.
    window("clock_timestamp()+interval '3 seconds'");
    const q = preview(),
      stale = intent(q, "09");
    let holder = await root(),
      waiter = connection();
    waiter.send(stale.query);
    await waiting(waiter);
    await until(
      () =>
        sql(
          `select (clock_timestamp()>=promotion_ends_at)::text from public.services where id='${f.service}'`,
        ) === "true",
    );
    await holder.finish("commit;");
    assert.match((await waiter.finish()).error, /PT412:/);
    assertNoEffects();
    passed++;

    // Internal expected price is also checked after waiting and rolls back core writes.
    window("clock_timestamp()+interval '3 seconds'");
    const version = Number(
      sql(`select version from public.services where id='${f.service}'`),
    );
    const data = {
      customer_id: f.customer,
      staff_id: f.staff,
      service_id: f.service,
      starts_at: `${f.day}T10:00:00-03:00`,
      expected_price_cents: 120000,
      context_versions: {
        staff: 1,
        service: version,
        customer: 1,
        calendar: 1,
        settings: 1,
        business: 1,
      },
    };
    holder = await root();
    waiter = connection();
    waiter.send(
      claims +
        `select api.manage_appointment('${f.b}','create','${randomUUID()}','${JSON.stringify(data)}','${randomUUID()}',null);`,
    );
    await waiting(waiter);
    await until(
      () =>
        sql(
          `select (clock_timestamp()>=promotion_ends_at)::text from public.services where id='${f.service}'`,
        ) === "true",
    );
    await holder.finish("commit;");
    assert.match((await waiter.finish()).error, /PT412:/);
    assertNoEffects();
    passed++;

    // A service edit serialized before a waiting public command invalidates its quote.
    window("clock_timestamp()+interval '1 hour'");
    const edited = intent(preview(), "11");
    holder = await root();
    waiter = connection();
    waiter.send(edited.query);
    await waiting(waiter);
    await holder.finish(
      `update public.services set promotion_price_cents=110000 where id='${f.service}';commit;`,
    );
    assert.match((await waiter.finish()).error, /PT412:/);
    assertNoEffects();
    passed++;

    // Lost-response retry remains the original authorized result after the window ends.
    const accepted = intent(preview(), "12");
    holder = connection();
    holder.send("begin;" + accepted.query + "select 'CREATED';");
    await until(() => holder.output.includes("CREATED"));
    waiter = connection();
    waiter.send(accepted.query);
    await waiting(waiter);
    await holder.finish(
      `reset role;update public.services set promotion_ends_at=clock_timestamp()-interval '1 second' where id='${f.service}';commit;`,
    );
    assert.equal(
      (await waiter.finish()).code,
      0,
      "Authorized replay must survive promotion expiry",
    );
    assert.equal(
      sql(
        `select price_cents_snapshot from public.appointments where id='${accepted.id}'`,
      ),
      "110000",
    );
    assert.equal(
      sql(
        `select count(*) from public.appointment_events where business_id='${f.b}'`,
      ),
      "1",
    );
    assert.equal(
      sql(
        `select count(*) from app.public_booking_requests where business_id='${f.b}'`,
      ),
      "1",
    );
    passed++;
    console.log(
      `Promotions concurrency PASS: ${passed} independent-connection scenarios: public/internal expiry after root wait, edit invalidation and authorized replay after expiry; atomic rollback.`,
    );
    return passed;
  } finally {
    for (const c of clients) c.child.kill();
    sql(
      "update app.public_booking_runtime set disposable=false,staging_enabled=false;",
    );
  }
}
