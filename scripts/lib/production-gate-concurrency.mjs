import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { publicBookingFixture } from "./public-booking-fixture.mjs";
export async function runProductionGateConcurrency({ sql, dbName, prefix }) {
  assert.ok(prefix.startsWith("merivo-s2-check-"));
  assert.equal(dbName, `${prefix}-db`);
  const clients = new Set();
  let serial = 0;
  async function until(check) {
    for (let i = 0; i < 320; i++) {
      if (check()) return;
      await new Promise((r) => setTimeout(r, 25));
    }
    throw Error("Public booking concurrency barrier timed out");
  }
  function connection() {
    const name = `production-gate-${++serial}`,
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
      ),
      c = { name, child, output: "", error: "", closed: false, code: null };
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
  const f = publicBookingFixture(sql);
  const site = "79000000-0000-4000-8000-000000000002",
    ref = "bbbbbbbbbbbbbbbbbbbb",
    origin = "https://production-fixture.netlify.app";
  const binding = `select set_config('app.public_origin','${origin}',true),set_config('app.public_site_id','${site}',true),set_config('app.public_project_ref','${ref}',true);`;
  sql(
    `update app.public_booking_runtime set disposable=false,staging_enabled=false;update app.public_booking_runtime set production_origin='${origin}',production_site_id='${site}',production_project_ref='${ref}',production_enabled=true;`,
  );
  try {
    const attempt = randomUUID();
    sql(
      `begin;${binding}set role app_server;select app_internal.public_issue_attempt('${f.slug}','${attempt}','${"a".repeat(43)}');commit;`,
    );
    const quote = sql(
      `begin;${binding}set role app_server;select app_internal.public_availability('${f.slug}','${f.staff}','${f.service}','${f.day}',1)->>'quote_id';commit;`,
    )
      .split(/\r?\n/)
      .find((line) => /^[0-9a-f-]{36}$/.test(line));
    assert.ok(quote, "production quote was not created");
    const data = {
      staff_id: f.staff,
      service_id: f.service,
      starts_at: `${f.day}T12:00:00-03:00`,
      quote_id: quote,
      customer: {
        full_name: "Production gate fixture",
        phone_raw: "1144445555",
      },
      privacy_policy_version: "test-notice-v1",
    };
    const envelope = {
      key_id: "fixture",
      nonce: "c".repeat(16),
      tag: "d".repeat(22),
      ciphertext: "e".repeat(58),
    };
    const blocker = connection(),
      caller = connection(),
      id = randomUUID();
    blocker.send(
      `begin;select id from public.businesses where id='${f.b}' for update;select 'ROOT_HELD';`,
    );
    await until(() => blocker.output.includes("ROOT_HELD"));
    caller.send(
      `begin;${binding}set role app_server;select app_internal.public_create('${f.slug}','${attempt}','${"a".repeat(43)}','${id}','${randomUUID()}','${JSON.stringify(data)}','${"b".repeat(43)}','${f.day}T12:00:00-03:00'::timestamptz+interval '24 hours','${JSON.stringify(envelope)}');commit;`,
    );
    await waiting(caller);
    sql("update app.public_booking_runtime set production_enabled=false;");
    await blocker.finish("commit;");
    const rejected = await caller.finish();
    assert.notEqual(
      rejected.code,
      0,
      "booking must revalidate the closed gate after its root wait",
    );
    assert.match(rejected.error, /PT503/);
    assert.equal(
      sql(
        `select count(*) from public.appointments where business_id='${f.b}' and id='${id}'`,
      ),
      "0",
    );
    sql("update app.public_booking_runtime set production_enabled=true;");
    const valid = connection();
    const accepted = await valid.finish(
      `begin;${binding}set role app_server;select app_internal.public_issue_attempt('${f.slug}','${randomUUID()}','${"b".repeat(43)}');commit;`,
    );
    assert.equal(accepted.code, 0, "bound production request failed");
    const foreign = connection();
    const denied = await foreign.finish(
      `begin;${binding}select set_config('app.public_origin','https://foreign.netlify.app',true);set role app_server;select app_internal.public_issue_attempt('${f.slug}','${randomUUID()}','${"c".repeat(43)}');commit;`,
    );
    assert.notEqual(denied.code, 0);
    assert.match(denied.error, /PT503/);
    console.log(
      "Production gate PASS: close after root-lock wait rolls back; explicit binding succeeds; foreign binding denied.",
    );
    return 1;
  } finally {
    for (const c of clients) c.child.kill();
    sql("update app.public_booking_runtime set production_enabled=false;");
  }
}
