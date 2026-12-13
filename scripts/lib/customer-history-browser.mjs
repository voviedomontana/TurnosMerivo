import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect } from "@playwright/test";

// Customer history: owner/admin only, frozen prices, attendance per visit and
// keyset paging, shown inside the record at 360px. Synthetic tenant only.
export async function runCustomerHistoryBrowser({
  browser,
  origin,
  jar,
  users,
  sql,
}) {
  const b = randomUUID(),
    ownerMember = randomUUID(),
    barberMember = randomUUID(),
    staff = randomUUID(),
    customer = randomUUID(),
    other = randomUUID(),
    service = randomUUID();
  const ids = Array.from({ length: 23 }, () => randomUUID());
  // 21 past visits, one absence and one upcoming appointment.
  const rows = ids
    .map(
      (id, i) =>
        `('${id}','${b}','${customer}','${staff}','${service}',date_trunc('hour',now())-interval '${i === 22 ? -3 : i + 1} days',date_trunc('hour',now())-interval '${i === 22 ? -3 : i + 1} days'+interval '30 minutes',date_trunc('hour',now())-interval '${i === 22 ? -3 : i + 1} days'+interval '30 minutes','Corte historial',${i === 0 ? 1500000 : 1000000},30,0,'${users[0].id}')`,
    )
    .join(",");
  sql(`begin;insert into public.businesses(id,slug,name) values('${b}','history-ui-${b.slice(0, 16)}','Historial de prueba');
    insert into public.business_settings(business_id) values('${b}');
    insert into public.business_members(id,business_id,user_id,role) values('${ownerMember}','${b}','${users[0].id}','owner'),('${barberMember}','${b}','${users[2].id}','barber');
    insert into public.staff_members(id,business_id,member_id,display_name) values('${staff}','${b}','${barberMember}','Barbero historial');
    insert into public.customers(id,business_id,full_name,phone_raw,phone_status,private_notes) values('${customer}','${b}','Cliente con historial','1144443333','needs_review','PRIVATE HISTORY UI NOTE'),('${other}','${b}','Otro cliente historial','1144442222','needs_review',null);
    insert into public.services(id,business_id,name,price_cents,duration_minutes,buffer_minutes) values('${service}','${b}','Corte historial',2000000,30,0);
    insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by) values ${rows};
    insert into app.appointment_occupancy(business_id,appointment_id,staff_member_id,generation,starts_at,blocked_until) select business_id,id,staff_member_id,1,starts_at,blocked_until from public.appointments where business_id='${b}';
    insert into app.appointment_attendance(business_id,appointment_id,status,scheduled_start_at,arrived_at,started_at,completed_at,version,updated_by,updated_at) select business_id,id,'completed',starts_at,starts_at,starts_at,starts_at+interval '30 minutes',1,'${users[0].id}',now() from public.appointments where id='${ids[0]}';
    insert into app.appointment_attendance(business_id,appointment_id,status,scheduled_start_at,version,updated_by,updated_at) select business_id,id,'absent',starts_at,1,'${users[0].id}',now() from public.appointments where id='${ids[1]}';commit;`);

  const base = `${origin}/api/v1/businesses/${b}/customers/${customer}/history`;
  async function api(query = "", user = users[0], method = "GET") {
    const response = await fetch(base + query, {
      method,
      headers: user ? { Authorization: `Bearer ${user.token}` } : {},
    });
    const text = await response.text();
    return {
      status: response.status,
      headers: response.headers,
      text,
      data: text ? JSON.parse(text) : null,
    };
  }
  const first = await api();
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("cache-control"), "private, no-store");
  assert.equal(first.data.summary.visits, 21);
  assert.equal(first.data.summary.absent, 1);
  assert.equal(first.data.summary.spent_cents, 21500000, "frozen prices");
  assert.equal(first.data.summary.next.staff_name, "Barbero historial");
  assert.equal(first.data.data.length, 20);
  assert.ok(first.data.page.next_cursor);
  for (const secret of [
    "PRIVATE HISTORY UI NOTE",
    "1144443333",
    "Otro cliente historial",
  ])
    assert.ok(!first.text.includes(secret), "history has no contacts or notes");
  const second = await api(
    `?cursor=${encodeURIComponent(first.data.page.next_cursor)}`,
  );
  assert.equal(second.status, 200);
  assert.equal(second.data.data.length, 3);
  assert.equal(
    new Set([...first.data.data, ...second.data.data].map((i) => i.id)).size,
    23,
    "keyset pages do not repeat",
  );
  assert.equal((await api("?cursor=!!")).status, 400);
  assert.equal((await api("?limit=0")).status, 400);
  assert.equal((await api("", users[2])).status, 403);
  assert.equal((await api("", null)).status, 401);
  assert.equal(
    (
      await fetch(
        `${origin}/api/v1/businesses/${b}/customers/${customer}/archive`,
        { headers: { Authorization: `Bearer ${users[0].token}` } },
      )
    ).status,
    405,
    "only the history action is readable by GET",
  );

  const context = await browser.newContext({
    viewport: { width: 360, height: 800 },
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
    step = "open record";
  page.on("pageerror", () => errors++);
  try {
    await page.goto(`${origin}/app/${b}/clientes`);
    await page
      .locator(".customer-card", { hasText: "Cliente con historial" })
      .getByRole("button", { name: "Abrir ficha" })
      .click();
    const history = page.getByRole("region", {
      name: "Historial del cliente",
    });
    step = "summary";
    const stat = (label) =>
      history.locator(".day-stats div", {
        has: page.getByText(label, { exact: true }),
      });
    await expect(stat("Visitas").locator("dd")).toHaveText("21");
    await expect(stat("No vino").locator("dd")).toHaveText("1");
    await expect(
      history.getByText("Suele atenderse con: Barbero historial"),
    ).toBeVisible();
    await expect(history.getByText(/^Próximo turno:/)).toBeVisible();
    step = "visits";
    await expect(history.locator(".customer-history-list li")).toHaveCount(20);
    await expect(
      history.locator(".customer-history-list li").first(),
    ).toContainText("Próximo");
    await expect(history.getByText("Completado", { exact: true })).toHaveCount(
      1,
    );
    step = "older visits";
    await history
      .getByRole("button", { name: "Ver turnos anteriores" })
      .click();
    await expect(history.locator(".customer-history-list li")).toHaveCount(23);
    await expect(
      history.getByRole("button", { name: "Ver turnos anteriores" }),
    ).toHaveCount(0);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      "no horizontal scroll at 360px",
    );
    mkdirSync("test-results", { recursive: true });
    await page.screenshot({
      path: path.resolve("test-results/customer-history-mobile.png"),
      fullPage: true,
    });
    step = "switch customer";
    await page
      .locator(".customer-card", { hasText: "Otro cliente historial" })
      .getByRole("button", { name: "Abrir ficha" })
      .click();
    await expect(history.getByText("Todavía no tiene turnos.")).toBeVisible();
    assert.equal(errors, 0);
    console.log(
      "Customer history HTTP/E2E PASS: owner-only summary (visits, absences, frozen spend, habits, next), keyset paging without repeats, no contacts/notes, cursor/limit validation, barber 403, anonymous 401, GET limited to history, record UI with paging and customer switch at 360px.",
    );
  } catch (error) {
    await page
      .screenshot({
        path: path.resolve("test-results/customer-history-failure.png"),
        fullPage: true,
      })
      .catch(() => undefined);
    throw new Error(
      `Customer history ${step}: ${error.message.split("\n")[0]}`,
    );
  } finally {
    await context.close();
  }
}
