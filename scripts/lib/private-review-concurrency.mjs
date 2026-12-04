import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { privateReviewFixture } from "./private-review-fixture.mjs";
export async function runPrivateReviewConcurrency({ sql, dbName, prefix }) {
  assert.ok(prefix.startsWith("merivo-s2-check-"));
  assert.equal(dbName, `${prefix}-db`);
  const f = privateReviewFixture(sql);
  sql("update app.public_booking_runtime set disposable=true");
  const clients = new Set();
  let serial = 0;
  async function until(check) {
    for (let n = 0; n < 320; n++) {
      if (check()) return;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw Error("Review concurrency barrier timed out");
  }
  function connection() {
    const name = `private-review-${++serial}`,
      child = spawn(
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
    child.stdout.on("data", (v) => {
      c.output += v;
    });
    child.stderr.on("data", (v) => {
      c.error += v;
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
      `set application_name='${name}';set statement_timeout='10s';set lock_timeout='9s';`,
    );
    return c;
  }
  async function waiting(c) {
    await until(() => {
      assert.ok(!c.closed);
      return (
        sql(
          `select count(*) from pg_stat_activity where application_name='${c.name}' and wait_event_type='Lock'`,
        ) === "1"
      );
    });
  }
  const submit = (n, key) =>
    `set role app_server;select app_internal.submit_private_review('${f.slug}','${f.appointments[n]}','${f.tokens[n]}','${key}',1,5,'Synthetic private opinion');`;
  try {
    for (let n = 0; n < 2; n++) {
      const first = connection(),
        second = connection(),
        key = randomUUID();
      first.send(`begin;${submit(n, key)}select 'REVIEW_HELD';`);
      await until(() => first.output.includes("REVIEW_HELD"));
      second.send(submit(n, n === 0 ? key : randomUUID()));
      await waiting(second);
      await first.finish("commit;");
      await second.finish();
      assert.equal(first.code, 0);
      if (n === 0) assert.equal(second.code, 0);
      else {
        assert.match(second.error, /PT409/);
        assert.match(second.error, /REVIEW_ALREADY_SUBMITTED/);
      }
      assert.equal(
        sql(
          `select count(*) from app.appointment_reviews where appointment_id='${f.appointments[n]}'`,
        ),
        "1",
      );
      assert.equal(
        sql(
          `select count(*) from public.audit_logs where entity_id in(select id from app.appointment_reviews where appointment_id='${f.appointments[n]}')`,
        ),
        "1",
      );
    }
    for (const [n, change, code] of [
      [
        2,
        `update app.public_manage_tokens set expires_at=clock_timestamp()-interval '1 second' where appointment_id='${f.appointments[2]}';`,
        "PT404",
      ],
      [3, "update app.public_booking_runtime set disposable=false;", "PT503"],
    ]) {
      const holder = connection(),
        waiter = connection();
      holder.send(
        `begin;select id from public.businesses where id='${f.b}' for update;select 'ROOT_HELD';`,
      );
      await until(() => holder.output.includes("ROOT_HELD"));
      waiter.send(submit(n, randomUUID()));
      await waiting(waiter);
      await holder.finish(change + "commit;");
      await waiter.finish();
      assert.equal(holder.code, 0);
      assert.match(waiter.error, new RegExp(code));
      assert.equal(
        sql(
          `select count(*) from app.appointment_reviews where appointment_id='${f.appointments[n]}'`,
        ),
        "0",
      );
    }
    sql("update app.public_booking_runtime set disposable=true");
    console.log(
      "Private review concurrency PASS: 4 independent-session races; replay, duplicate intention, token expiry and closed gate after root wait.",
    );
    return 4;
  } finally {
    for (const c of clients) c.child.kill();
  }
}
