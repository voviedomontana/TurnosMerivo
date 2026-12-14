import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect } from "@playwright/test";

const ZONE = "America/Argentina/Buenos_Aires";
const localDate = (offsetDays) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(
    new Date(Date.now() + offsetDays * 86_400_000),
  );

// Business reports: owner/admin only, aggregates without customer data, and a
// server-rendered page usable at 360px. Synthetic tenant only.
export async function runBusinessReportsBrowser({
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
    plan = randomUUID(),
    customer = randomUUID(),
    service = randomUUID(),
    done = randomUUID(),
    booked = randomUUID(),
    cancelled = randomUUID();
  const day = localDate(1);
  const at = (hour) => `'${day} ${hour}:00-03'`;
  const appointment = (id, hour, status) =>
    `('${id}','${b}','${customer}','${staff}','${service}','${status}',${status === "cancelled" ? "now()" : "null"},${at(hour)},${at(hour)}::timestamptz+interval '30 minutes',${at(hour)}::timestamptz+interval '30 minutes','Corte reportes',1000000,30,0,'${users[0].id}')`;
  sql(`begin;insert into public.businesses(id,slug,name,timezone) values('${b}','reports-ui-${b.slice(0, 16)}','Reportes de prueba','${ZONE}');
    insert into public.business_settings(business_id) values('${b}');
    insert into public.business_members(id,business_id,user_id,role) values('${ownerMember}','${b}','${users[0].id}','owner'),('${barberMember}','${b}','${users[2].id}','barber');
    insert into public.staff_members(id,business_id,member_id,display_name) values('${staff}','${b}','${barberMember}','Barbero reportes');
    insert into public.staff_working_plans(id,business_id,staff_member_id,effective_from,created_by) values('${plan}','${b}','${staff}','${localDate(-1)}','${users[0].id}');
    insert into public.working_hours(business_id,plan_id,position,weekday,start_minute,end_minute) select '${b}','${plan}',d,d,540,1080 from generate_series(1,7) d;
    insert into public.customers(id,business_id,full_name,phone_raw,phone_status,private_notes) values('${customer}','${b}','Cliente secreto reportes','1144448888','needs_review','PRIVATE REPORT NOTE');
    insert into public.services(id,business_id,name,price_cents,duration_minutes,buffer_minutes) values('${service}','${b}','Corte reportes',1000000,30,0);
    insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,status,cancelled_at,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by) values
      ${appointment(done, "10", "confirmed")},${appointment(booked, "11", "confirmed")},${appointment(cancelled, "12", "cancelled")};
    insert into app.appointment_occupancy(business_id,appointment_id,staff_member_id,generation,starts_at,blocked_until,released_at) select business_id,id,staff_member_id,1,starts_at,blocked_until,case when status='cancelled' then now() end from public.appointments where business_id='${b}';
    insert into app.appointment_attendance(business_id,appointment_id,status,scheduled_start_at,arrived_at,started_at,completed_at,version,updated_by,updated_at) values('${b}','${done}','completed',${at("10")},${at("10")},${at("10")},${at("10")}::timestamptz+interval '30 minutes',1,'${users[0].id}',now());commit;`);

  const base = `${origin}/api/v1/businesses/${b}/reports`;
  async function api(query, user = users[0]) {
    const response = await fetch(base + query, {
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
  const owner = await api(`?from=${day}&days=1`);
  assert.equal(owner.status, 200);
  assert.equal(owner.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(
    {
      confirmed: owner.data.totals.confirmed,
      cancelled: owner.data.totals.cancelled,
      completed: owner.data.totals.completed,
      estimated: owner.data.totals.estimated_cents,
      booked: owner.data.totals.booked_minutes,
      available: owner.data.totals.available_minutes,
    },
    {
      confirmed: 2,
      cancelled: 1,
      completed: 1,
      estimated: 2000000,
      booked: 60,
      available: 540,
    },
  );
  for (const secret of [
    "Cliente secreto reportes",
    "1144448888",
    "PRIVATE REPORT NOTE",
  ])
    assert.ok(!owner.text.includes(secret), "report has no customer data");
  assert.equal((await api(`?from=${day}&days=7`)).data.by_day.length, 7);
  assert.equal((await api(`?from=${day}&days=5`)).status, 400);
  assert.equal((await api(`?from=14-12-2026`)).status, 400);
  assert.equal((await api(`?from=${day}`, users[2])).status, 403);
  assert.equal((await api(`?from=${day}`, null)).status, 401);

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
    step = "open from tab";
  page.on("pageerror", () => errors++);
  const fits = async () =>
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      "no horizontal scroll at 360px",
    );
  try {
    await page.goto(`${origin}/app/${b}`);
    await fits();
    // Classic business (no pilot tab bar): reports open from the home tile.
    await expect(
      page.getByRole("navigation", { name: "Secciones del negocio" }),
    ).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Ver avisos/ })).toBeVisible();
    await page.getByRole("link", { name: /Ver reportes/ }).click();
    await expect(
      page.getByRole("heading", { name: "Reportes.", exact: true }),
    ).toBeVisible();
    step = "single day figures";
    await page.goto(`${origin}/app/${b}/reportes?from=${day}&days=1`);
    const report = page.getByRole("region", { name: "Reporte del período" });
    const stat = (label) =>
      report.locator(".day-stats div", {
        has: page.getByText(label, { exact: true }),
      });
    await expect(stat("Turnos confirmados").locator("dd")).toHaveText("2");
    await expect(stat("Ocupación").locator("dd")).toHaveText("11%");
    await expect(stat("Completados").locator("dd")).toHaveText("1");
    await expect(
      report.getByRole("row", { name: /Barbero reportes/ }),
    ).toBeVisible();
    await expect(
      report.getByRole("row", { name: /Corte reportes/ }),
    ).toBeVisible();
    assert.ok(
      !(await page.locator("body").innerText()).includes(
        "Cliente secreto reportes",
      ),
    );
    await fits();
    step = "change period with the form";
    await report.getByLabel("Período", { exact: true }).selectOption("7");
    await report.getByRole("button", { name: "Ver reporte" }).click();
    await expect(page).toHaveURL(/days=7/);
    await expect(
      report.getByRole("heading", { name: "Por día" }),
    ).toBeVisible();
    await expect(report.locator(".report-days li")).toHaveCount(7);
    await fits();
    mkdirSync("test-results", { recursive: true });
    await page.screenshot({
      path: path.resolve("test-results/business-reports-mobile.png"),
      fullPage: true,
    });
    step = "drill into a day";
    await report.getByRole("link", { name: /: 2 turnos, / }).click();
    await expect(page).toHaveURL(new RegExp(`from=${day}&days=1`));
    step = "previous period";
    await page.getByRole("link", { name: "← Anterior" }).click();
    await expect(page).toHaveURL(new RegExp(`from=${localDate(0)}&days=1`));
    await expect(stat("Turnos confirmados").locator("dd")).toHaveText("0");
    assert.equal(errors, 0);
    console.log(
      "Business reports HTTP/E2E PASS: owner aggregates (confirmed, cancelled, completed, estimated revenue, occupancy), no customer data, period validation, barber 403, anonymous 401, tab, GET form, daily drill-down and period navigation at 360px.",
    );
  } catch (error) {
    await page
      .screenshot({
        path: path.resolve("test-results/business-reports-failure.png"),
        fullPage: true,
      })
      .catch(() => undefined);
    throw new Error(
      `Business reports ${step}: ${error.message.split("\n")[0]}`,
    );
  } finally {
    await context.close();
  }
}
