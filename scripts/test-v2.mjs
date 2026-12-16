// V2 checks against a brand-new disposable database (never loads .env).
//   node scripts/test-v2.mjs          migration + pgTAP + rollback
//   node scripts/test-v2.mjs --e2e    also runs the app and tests/e2e/v2.spec.ts
import { execFileSync, spawn } from "node:child_process";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import assert from "node:assert/strict";

const V2 = "20261215120000_simple_operations.sql";
const e2e = process.argv.includes("--e2e");
const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice(7);
const prefix = `merivo-v2-check-${randomUUID().slice(0, 8)}`;
const password = randomBytes(24).toString("hex");
const jwtSecret = randomBytes(48).toString("base64url");
const images = {
  db: "public.ecr.aws/supabase/postgres:17.12.0.002",
  auth: "public.ecr.aws/supabase/gotrue:v2.197.0",
  rest: "public.ecr.aws/supabase/postgrest:v16.5",
};
const containers = [];
let network = false;
let gateway;
let stage = "start";

const redact = (text) =>
  String(text)
    .replaceAll(password, "[redacted]")
    .replaceAll(jwtSecret, "[redacted]");

function docker(args, input) {
  try {
    return execFileSync("docker", args, {
      input,
      encoding: "utf8",
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 90_000,
      maxBuffer: 64 * 1024 * 1024,
    }).trim();
  } catch (error) {
    const detail = String(error.stderr ?? "")
      .split("\n")
      .filter((line) => /ERROR|CONTEXT|LINE|HINT|rror/.test(line))
      .slice(0, 6)
      .join("\n");
    throw new Error(`${stage}: docker ${args[0]} failed\n${redact(detail)}`);
  }
}
const psql = [
  "psql",
  "-X",
  "-d",
  "postgres",
  "-v",
  "ON_ERROR_STOP=1",
  "-At",
  "-U",
];
const sql = (input, role = "postgres") =>
  docker(["exec", "-i", `${prefix}-db`, ...psql, role], input);

function start(kind, env, port) {
  const name = `${prefix}-${kind}`;
  docker([
    "run",
    "-d",
    "--pull=never",
    "--name",
    name,
    "--network",
    prefix,
    ...Object.entries(env).flatMap(([key, value]) => ["-e", `${key}=${value}`]),
    "-p",
    `127.0.0.1::${port}`,
    images[kind],
  ]);
  containers.push(name);
  return `http://${docker(["port", name, `${port}/tcp`])}`;
}
async function wait(check) {
  for (let n = 0; n < 80; n++) {
    try {
      if (await check()) return;
    } catch {
      /* still starting */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${stage}: service not ready`);
}
function jwt(role) {
  const part = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${part({ alg: "HS256", typ: "JWT" })}.${part({
    role,
    iss: "supabase",
    exp: Math.floor(Date.now() / 1000) + 7200,
  })}`;
  return `${body}.${createHmac("sha256", jwtSecret).update(body).digest("base64url")}`;
}
const signatures = () =>
  sql(`select n.nspname||'.'||p.proname||'|'||md5(replace(pg_get_functiondef(p.oid),chr(13),''))||'|'||coalesce(p.proacl::text,'')
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('api','app','app_internal') and p.prokind='f'
    union all select 'trigger|'||c.relname||'|'||pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid=t.tgrelid
    join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','app') and not t.tgisinternal order by 1`);

// Independent connections racing for one barber and time: exactly one wins.
async function bookSameSlot() {
  const [business, owner, barber, service] = Array.from({ length: 4 }, () =>
    randomUUID(),
  );
  sql(`begin;
    insert into auth.users(id,email,email_confirmed_at) values('${owner}','race-${owner}@example.test',now());
    insert into public.businesses(id,slug,name) values('${business}','race-${business.slice(0, 8)}','Race');
    insert into public.business_settings(business_id) values('${business}');
    insert into public.business_members(business_id,user_id,role) values('${business}','${owner}','owner');
    insert into public.staff_members(id,business_id,display_name) values('${barber}','${business}','Race');
    insert into public.services(id,business_id,name,duration_minutes,price_cents) values('${service}','${business}','Race',30,100);
    insert into public.staff_services(business_id,staff_member_id,service_id) values('${business}','${barber}','${service}');
    commit;`);
  const attempt = (n) =>
    new Promise((resolve) => {
      const child = spawn(
        "docker",
        ["exec", "-i", `${prefix}-db`, ...psql, "postgres"],
        { windowsHide: true, stdio: ["pipe", "ignore", "pipe"] },
      );
      let error = "";
      child.stderr.on("data", (chunk) => (error += chunk));
      child.on("close", (code) => resolve({ code, error }));
      child.stdin.end(`set role authenticated;
        set "request.jwt.claim.sub"='${owner}';set "request.jwt.claims"='{"aal":"aal2"}';
        select api.calendar_book('${business}','${randomUUID()}','${barber}','${service}',
          ((now() at time zone 'America/Argentina/Buenos_Aires')::date+1)::text,600,null,'Cliente ${n}',null,true);`);
    });
  const results = await Promise.all([1, 2, 3, 4, 5].map(attempt));
  const lost = results.filter(({ code }) => code !== 0);
  assert.equal(lost.length, 4, "exactly one booking wins the slot");
  for (const { error } of lost) assert.match(error, /SLOT_|OCCUPIED|TAKEN/);
  assert.equal(
    sql(
      `select count(*)||':'||(select count(*) from public.customers where business_id='${business}') from public.appointments where business_id='${business}'`,
    ),
    "1:1",
    "losers leave nothing behind",
  );
  console.log("Same slot, 5 simultaneous bookings: 1 saved, 4 rejected.");
}

async function startGateway(auth, rest) {
  gateway = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const target = request.url.startsWith("/auth/v1")
      ? auth + request.url.slice(8)
      : rest + request.url.slice(8);
    const headers = new Headers();
    // Hosted gateways translate the publishable key; PostgREST only knows JWTs.
    if (/sb_publishable_/.test(request.headers.authorization ?? ""))
      delete request.headers.authorization;
    for (const [key, value] of Object.entries(request.headers))
      if (
        !["host", "connection", "content-length", "transfer-encoding"].includes(
          key,
        )
      )
        headers.set(key, String(value));
    try {
      const result = await fetch(target, {
        method: request.method,
        headers,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      const body = Buffer.from(await result.arrayBuffer());
      const version = result.headers.get("x-supabase-api-version");
      response.writeHead(result.status, {
        "content-type":
          result.headers.get("content-type") ?? "application/json",
        ...(version ? { "x-supabase-api-version": version } : {}),
      });
      response.end(body);
    } catch {
      response.writeHead(502).end();
    }
  });
  await new Promise((resolve) => gateway.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${gateway.address().port}`;
}

try {
  docker(["network", "create", prefix]);
  network = true;
  const dbHttp = start(
    "db",
    { POSTGRES_PASSWORD: password, POSTGRES_DB: "postgres" },
    5432,
  );
  await wait(() => {
    docker(["exec", `${prefix}-db`, "pg_isready", "-h", "127.0.0.1"]);
    return sql("select 1") === "1";
  });
  stage = "platform roles";
  sql(
    `create schema if not exists extensions; create schema if not exists auth;
    do $$ begin
      if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
      if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
      if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
      if not exists(select 1 from pg_roles where rolname='authenticator') then create role authenticator login noinherit; end if;
      if not exists(select 1 from pg_roles where rolname='supabase_auth_admin') then create role supabase_auth_admin login createrole; end if;
    end $$;
    alter role authenticator password '${password}'; alter role supabase_auth_admin password '${password}';
    grant anon,authenticated,service_role to authenticator;
    grant usage on schema public,extensions to anon,authenticated,service_role;
    alter schema auth owner to supabase_auth_admin; grant all on schema auth to supabase_auth_admin;
    create or replace function auth.uid() returns uuid language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
    create or replace function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
    grant usage on schema auth to anon,authenticated,service_role;
    grant execute on function auth.uid(),auth.jwt() to anon,authenticated,service_role;
    alter function auth.uid() owner to supabase_auth_admin; alter function auth.jwt() owner to supabase_auth_admin;`,
    "supabase_admin",
  );
  stage = "auth";
  const auth = start(
    "auth",
    {
      GOTRUE_API_HOST: "0.0.0.0",
      GOTRUE_API_PORT: "9999",
      API_EXTERNAL_URL: "http://127.0.0.1:9999",
      GOTRUE_DB_DRIVER: "postgres",
      GOTRUE_DB_DATABASE_URL: `postgres://supabase_auth_admin:${password}@${prefix}-db:5432/postgres`,
      GOTRUE_SITE_URL: "http://127.0.0.1:3000",
      GOTRUE_JWT_SECRET: jwtSecret,
      GOTRUE_JWT_AUD: "authenticated",
      GOTRUE_JWT_ADMIN_ROLES: "service_role",
      GOTRUE_JWT_DEFAULT_GROUP_NAME: "authenticated",
      GOTRUE_JWT_EXP: "3600",
      GOTRUE_DISABLE_SIGNUP: "true",
      GOTRUE_EXTERNAL_EMAIL_ENABLED: "true",
      GOTRUE_MAILER_AUTOCONFIRM: "true",
      GOTRUE_MFA_TOTP_ENROLL_ENABLED: "true",
      GOTRUE_MFA_TOTP_VERIFY_ENABLED: "true",
      GOTRUE_RATE_LIMIT_VERIFY: "1000",
      GOTRUE_RATE_LIMIT_TOKEN_REFRESH: "1000",
    },
    9999,
  );
  await wait(async () => (await fetch(`${auth}/health`)).ok);

  const files = readdirSync("supabase/migrations")
    .filter((file) => file.endsWith(".sql"))
    .sort();
  const v2 = files.indexOf(V2);
  assert.ok(v2 > 0, "V2 migration is missing");
  for (const file of files.slice(0, v2)) {
    stage = `migration ${file}`;
    sql(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  stage = `migration ${V2}`;
  const before = signatures();
  const migration = readFileSync(`supabase/migrations/${V2}`, "utf8");
  const rollback = readFileSync(`supabase/rollback/${V2}`, "utf8");
  sql(`begin;${migration}\ncommit;`);
  stage = "rollback";
  sql(rollback);
  assert.equal(signatures(), before, "Rollback must restore every function");
  console.log("Rollback restores functions, grants and triggers exactly.");
  stage = `migration ${V2} (again)`;
  // The private history table is the only object the rollback keeps.
  sql(`drop table app.hours_requests;begin;${migration}\ncommit;`);
  // Every later migration ships its own exact way back.
  for (const file of files.slice(v2 + 1)) {
    stage = `migration and rollback ${file}`;
    const previous = signatures();
    const next = readFileSync(`supabase/migrations/${file}`, "utf8");
    sql(`begin;${next}\ncommit;`);
    sql(readFileSync(`supabase/rollback/${file}`, "utf8"));
    assert.equal(signatures(), previous, `${file} rollback is not exact`);
    sql(`begin;${next}\ncommit;`);
  }

  const failed = [];
  let total = 0;
  for (const file of readdirSync("supabase/tests")
    .filter(
      (name) => name.endsWith(".test.sql") && (!only || name.includes(only)),
    )
    .sort()) {
    stage = `pgTAP ${file}`;
    try {
      const output = sql(readFileSync(`supabase/tests/${file}`, "utf8"));
      const bad = output.split("\n").filter((line) => /^not ok|^# /.test(line));
      const count = output.match(/^ok \d+/gm)?.length ?? 0;
      total += count;
      if (bad.length || !count) failed.push(`${file}\n  ${bad.join("\n  ")}`);
      else console.log(`${file}: ${count} ok`);
    } catch (error) {
      failed.push(`${file}\n  ${error.message}`);
    }
  }
  if (failed.length) throw new Error(`pgTAP failures:\n${failed.join("\n")}`);
  console.log(`pgTAP: ${total} assertions passed.`);

  stage = "two people book the same slot";
  await bookSameSlot();

  if (e2e) {
    stage = "app";
    const rest = start(
      "rest",
      {
        PGRST_DB_URI: `postgres://authenticator:${password}@${prefix}-db:5432/postgres`,
        PGRST_DB_SCHEMAS: "api,public",
        PGRST_DB_ANON_ROLE: "anon",
        PGRST_JWT_SECRET: jwtSecret,
        PGRST_DB_EXTRA_SEARCH_PATH: "public,extensions",
      },
      3000,
    );
    await wait(async () => (await fetch(rest)).status === 200);
    const url = await startGateway(auth, rest);
    const serviceKey = jwt("service_role");
    // The only account created outside the console: the platform owner.
    const created = await fetch(`${auth}/admin/users`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${serviceKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email: "owner@example.test",
        password,
        email_confirm: true,
      }),
    });
    assert.equal(created.status, 200, "Owner fixture");
    const owner = (await created.json()).id;
    sql(
      `update public.users set full_name='Dueño Prueba' where id='${owner}';
      insert into public.platform_admins(user_id) values('${owner}');
      alter role app_server login password '${password}';`,
    );
    const code = await new Promise((resolve) => {
      const child = spawn(
        process.execPath,
        [
          "node_modules/@playwright/test/cli.js",
          "test",
          "v2.spec.ts",
          "--project=desktop",
          ...process.argv.filter((arg) => arg.startsWith("--grep")),
        ],
        {
          stdio: "inherit",
          windowsHide: true,
          env: {
            ...process.env,
            PLAYWRIGHT_PORT: process.env.PLAYWRIGHT_PORT || "3217",
            NEXT_PUBLIC_SUPABASE_URL: url,
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_disposable",
            SUPABASE_AUTH_ADMIN_KEY: serviceKey,
            DATABASE_URL_APP_SERVER: `postgres://app_server:${password}@${new URL(dbHttp).host}/postgres`,
            V2_E2E_PASSWORD: password,
          },
        },
      );
      child.on("exit", resolve);
    });
    if (code !== 0) throw new Error(`Playwright exited with ${code}`);
  }
  console.log("PASS");
} catch (error) {
  console.error(`FAIL: ${redact(error.message)}`);
  process.exitCode = 1;
} finally {
  gateway?.close();
  gateway?.closeAllConnections();
  // Only resources created by this run.
  for (const name of containers.reverse()) docker(["rm", "-f", "-v", name]);
  if (network) docker(["network", "rm", prefix]);
}
