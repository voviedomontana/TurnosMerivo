import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect } from "@playwright/test";

// Staff notices: HTTP permissions/projection and the in-app badge, feed and
// toast. Synthetic tenant only; events are inserted like the booking writers do.
export async function runStaffNoticesBrowser({
  browser,
  origin,
  jar,
  users,
  sql,
}) {
  const b = randomUUID(),
    ownerMember = randomUUID(),
    adminMember = randomUUID(),
    barberMember = randomUUID(),
    staff = randomUUID(),
    otherStaff = randomUUID(),
    customer = randomUUID(),
    service = randomUUID(),
    mine = randomUUID(),
    other = randomUUID();
  const event = (id, appointment, version, type, member, user, minutes) =>
    `('${id}','${b}','${appointment}',${version},'${type}','${user}','${member}',${type === "created" ? "null" : "'PRIVATE NOTICE REASON'"},${type === "created" ? "null" : "jsonb_build_object('starts_at',now()+interval '1 day')"},jsonb_build_object('starts_at',now()+interval '2 days'),gen_random_uuid(),clock_timestamp()-interval '${minutes} minutes')`;
  sql(`begin;insert into public.businesses(id,slug,name) values('${b}','notices-ui-${b.slice(0, 16)}','Avisos de prueba');
    insert into public.business_settings(business_id) values('${b}');
    insert into public.business_members(id,business_id,user_id,role) values('${ownerMember}','${b}','${users[0].id}','owner'),('${adminMember}','${b}','${users[1].id}','admin'),('${barberMember}','${b}','${users[2].id}','barber');
    insert into public.staff_members(id,business_id,member_id,display_name) values('${staff}','${b}','${barberMember}','Barbero avisos'),('${otherStaff}','${b}',null,'Otro barbero avisos');
    insert into public.customers(id,business_id,full_name,phone_raw,phone_status,private_notes) values('${customer}','${b}','Cliente avisos','1144449999','needs_review','PRIVATE NOTICE NOTE');
    insert into public.services(id,business_id,name,price_cents,duration_minutes,buffer_minutes) values('${service}','${b}','Corte avisos',987654,30,0);
    insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by) values
      ('${mine}','${b}','${customer}','${staff}','${service}',now()+interval '2 days',now()+interval '2 days 30 minutes',now()+interval '2 days 30 minutes','Corte avisos',987654,30,0,'${users[1].id}'),
      ('${other}','${b}','${customer}','${otherStaff}','${service}',now()+interval '2 days',now()+interval '2 days 30 minutes',now()+interval '2 days 30 minutes','Corte avisos',987654,30,0,'${users[1].id}');
    insert into app.appointment_occupancy(business_id,appointment_id,staff_member_id,generation,starts_at,blocked_until) select business_id,id,staff_member_id,1,starts_at,blocked_until from public.appointments where business_id='${b}';
    insert into public.appointment_events(id,business_id,appointment_id,version,event_type,actor_user_id,actor_member_id,reason,before_data,after_data,request_id,created_at) values
      ${event(randomUUID(), mine, 1, "created", adminMember, users[1].id, 20)},
      ${event(randomUUID(), other, 1, "created", adminMember, users[1].id, 15)},
      ${event(randomUUID(), mine, 2, "rescheduled", ownerMember, users[0].id, 10)};commit;`);
  const base = `${origin}/api/v1/businesses/${b}/notices`;
  async function api(url, body, user = users[0], extra = {}) {
    const response = await fetch(base + url, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
        "Content-Type": "application/json",
        ...extra,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    // Framework 405 responses have no body.
    const text = await response.text();
    return { status: response.status, data: text ? JSON.parse(text) : null };
  }
  const owner = await api("");
  assert.equal(owner.status, 200);
  assert.deepEqual(
    owner.data.data.map((n) => n.event_type),
    ["created", "created"],
    "owner sees team notices without their own reschedule",
  );
  assert.ok(owner.data.data.every((n) => n.unread && n.origin === "team"));
  const leaked =
    /1144449999|PRIVATE NOTICE|987654|private_notes|phone_raw|reason/;
  assert.ok(!leaked.test(JSON.stringify(owner.data)));
  const barber = await api("", undefined, users[2]);
  assert.equal(barber.status, 200);
  assert.deepEqual(
    barber.data.data.map((n) => [n.event_type, n.staff_name]),
    [
      ["rescheduled", "Barbero avisos"],
      ["created", "Barbero avisos"],
    ],
    "barber sees only notices of their linked staff",
  );
  assert.ok(barber.data.data[0].previous_starts_at);
  assert.ok(!leaked.test(JSON.stringify(barber.data)));
  const paged = await api("?limit=1", undefined, users[2]);
  assert.equal(paged.data.page.has_more, true);
  const second = await api(
    `?limit=1&cursor=${paged.data.page.next_cursor}`,
    undefined,
    users[2],
  );
  assert.equal(second.data.data[0].event_type, "created");
  assert.equal((await api("?cursor=not*valid")).status, 400);
  assert.equal(
    (await api("/unread-count", undefined, users[2])).data.unread,
    2,
  );
  assert.equal(
    (await api("/read", { until: barber.data.data[0].created_at }, users[2]))
      .status,
    200,
  );
  assert.equal(
    (await api("/unread-count", undefined, users[2])).data.unread,
    0,
  );
  assert.equal((await api("/unread-count", undefined, null)).status, 401);
  assert.equal((await api("/read", undefined)).status, 405);
  assert.equal(
    (await api("/read", { until: new Date().toISOString() }, null)).status,
    403,
    "cookie writes without a same-origin header are refused",
  );

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addCookies(
    jar.map((c) => ({
      name: c.name,
      value: c.value,
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    })),
  );
  const page = await context.newPage();
  let errors = 0,
    step = "open business home";
  page.on("pageerror", () => errors++);
  try {
    await page.goto(`${origin}/app/${b}`);
    const tabs = page.getByRole("navigation", {
      name: "Secciones del negocio",
    });
    step = "unread badge";
    await expect(
      tabs.getByRole("link", { name: /^Avisos.*2 sin leer$/ }),
    ).toBeVisible();
    step = "open feed";
    await tabs.getByRole("link", { name: /^Avisos/ }).click();
    await expect(
      page.getByRole("heading", { name: "Avisos.", exact: true }),
    ).toBeVisible();
    const feed = page.getByRole("region", { name: "Avisos" });
    await expect(feed.getByRole("listitem")).toHaveCount(2);
    await expect(feed.getByText("Nuevo", { exact: true })).toHaveCount(2);
    await expect(
      feed.getByText("Cliente avisos · Corte avisos con Otro barbero avisos"),
    ).toBeVisible();
    step = "mark read on open";
    await expect
      .poll(async () => (await api("/unread-count")).data.unread)
      .toBe(0);
    step = "badge cleared";
    await expect(
      tabs.getByRole("link", { name: "Avisos", exact: true }),
    ).toBeVisible();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    mkdirSync("test-results", { recursive: true });
    await page.screenshot({
      path: path.resolve("test-results/staff-notices-mobile.png"),
      fullPage: true,
    });
    step = "live toast";
    // A notice that arrives while the app is open shows a toast on next check.
    await page.goto(`${origin}/app/${b}`);
    // Baseline processed: later checks compare against it.
    await expect(
      page.locator(".staff-tabbar[data-notices-checked]"),
    ).toHaveCount(1);

    sql(
      `insert into public.appointment_events(id,business_id,appointment_id,version,event_type,actor_user_id,actor_member_id,reason,before_data,after_data,request_id,created_at) values ${event(randomUUID(), other, 2, "cancelled", adminMember, users[1].id, 0)};`,
    );
    await page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await expect(
      page.getByText("Tenés un aviso nuevo de la agenda.", { exact: true }),
    ).toBeVisible();
    await expect(
      tabs.getByRole("link", { name: /^Avisos.*1 sin leer$/ }),
    ).toBeVisible();
    await page.screenshot({
      path: path.resolve("test-results/staff-notices-toast-mobile.png"),
    });
    step = "toast link";
    await page.getByRole("link", { name: "Ver avisos", exact: true }).click();
    await expect(
      page.getByRole("region", { name: "Avisos" }).getByText("Turno cancelado"),
    ).toBeVisible();
    assert.equal(errors, 0);
    console.log(
      "Staff notices HTTP/E2E PASS: owner/admin business feed without own actions, barber own staff only, no contacts/notes/reasons/prices, keyset cursor, per-person read marker, cookie CSRF refusal, unread badge, feed and live toast at 390px.",
    );
  } catch (error) {
    await page
      .screenshot({
        path: path.resolve("test-results/staff-notices-failure.png"),
        fullPage: true,
      })
      .catch(() => undefined);
    throw new Error(`Staff notices ${step}: ${error.message.split("\n")[0]}`);
  } finally {
    await context.close();
  }
}
