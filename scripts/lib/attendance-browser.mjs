import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect } from "@playwright/test";

export async function runAttendanceBrowser({
  browser,
  origin,
  jar,
  users,
  sql,
}) {
  const b = randomUUID(),
    staff = randomUUID(),
    otherStaff = randomUUID(),
    member = randomUUID(),
    customer = randomUUID(),
    otherCustomer = randomUUID(),
    service = randomUUID(),
    appointment = randomUUID(),
    otherAppointment = randomUUID();
  sql(`begin;insert into public.businesses(id,slug,name) values('${b}','attendance-ui-${b.slice(0, 16)}','Asistencia de prueba');
    insert into public.business_settings(business_id) values('${b}');
    insert into public.business_members(business_id,user_id,role) values('${b}','${users[0].id}','owner'),('${b}','${users[1].id}','admin');
    insert into public.business_members(id,business_id,user_id,role) values('${member}','${b}','${users[2].id}','barber');
    insert into public.staff_members(id,business_id,member_id,display_name) values('${staff}','${b}','${member}','Barbero de prueba'),('${otherStaff}','${b}',null,'Otro barbero');
    insert into public.customers(id,business_id,full_name,private_notes) values('${customer}','${b}','Cliente asistencia','NEVER DISCLOSE THIS NOTE'),('${otherCustomer}','${b}','Cliente de otro barbero','PRIVATE');
    insert into public.services(id,business_id,name,price_cents,duration_minutes,buffer_minutes) values('${service}','${b}','Corte asistencia',1000,30,0);
    insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by) values
      ('${appointment}','${b}','${customer}','${staff}','${service}',now()-interval '1 hour',now(),now(),'Corte asistencia',1000,30,0,'${users[0].id}'),
      ('${otherAppointment}','${b}','${otherCustomer}','${otherStaff}','${service}',now()-interval '1 hour',now(),now(),'Corte asistencia',1000,30,0,'${users[0].id}');
    insert into app.appointment_occupancy(business_id,appointment_id,staff_member_id,generation,starts_at,blocked_until) select business_id,id,staff_member_id,1,starts_at,blocked_until from public.appointments where business_id='${b}';commit;`);
  const from = sql(
    "select ((clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date-1)::text",
  );
  const base = `${origin}/api/v1/businesses/${b}`;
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
    return {
      status: response.status,
      data: await response.json(),
      headers: response.headers,
    };
  }
  const detail = await api(`/appointments/${appointment}/attendance`);
  assert.equal(detail.status, 200);
  assert.equal(detail.headers.get("etag"), '"1:0"');
  const own = await api(`/attendance?from=${from}&days=3`, undefined, users[2]);
  assert.equal(own.status, 200);
  assert.equal(own.data.data.length, 1);
  assert.equal(own.data.data[0].id, appointment);
  assert.ok(!JSON.stringify(own.data).includes("PRIVATE"));
  assert.ok(!JSON.stringify(own.data).includes("Cliente de otro barbero"));
  assert.equal(
    (
      await api(
        `/appointments/${otherAppointment}/attendance`,
        { status: "arrived" },
        users[2],
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await api(
        `/appointments/${appointment}/attendance`,
        { status: "arrived" },
        users[0],
        { "Idempotency-Key": randomUUID() },
      )
    ).status,
    428,
  );
  const key = randomUUID();
  const body = { status: "absent" };
  const headers = { "Idempotency-Key": key, "If-Match": '"1:0"' };
  const marked = await api(
    `/appointments/${appointment}/attendance`,
    body,
    users[2],
    headers,
  );
  assert.equal(marked.status, 200);
  assert.equal(marked.data.status, "absent");
  assert.equal(
    (
      await api(
        `/appointments/${appointment}/attendance`,
        body,
        users[2],
        headers,
      )
    ).data.version,
    1,
  );
  assert.equal(
    (
      await api(
        `/appointments/${appointment}/attendance`,
        { status: "arrived" },
        users[2],
        headers,
      )
    ).status,
    409,
  );
  assert.equal(
    sql(
      `select count(*) from app.attendance_events where appointment_id='${appointment}'`,
    ),
    "1",
  );
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1000 },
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
  let errors = 0;
  page.on("pageerror", () => errors++);
  try {
    await page.goto(`${origin}/app/${b}`);
    await page.getByRole("link", { name: /Control de asistencia/ }).click();
    await expect(
      page.getByRole("heading", { name: "Control de asistencia." }),
    ).toBeVisible();
    await page.getByLabel("Desde", { exact: true }).fill(from);
    await page.getByLabel("Período", { exact: true }).selectOption("7");
    await page
      .getByRole("button", { name: "Consultar asistencia", exact: true })
      .click();
    const card = page.getByRole("article", {
      name: "Asistencia de Cliente asistencia",
      exact: true,
    });
    await expect(card).toContainText("No vino");
    await card
      .getByRole("button", { name: "Corregir registro", exact: true })
      .click();
    await card.getByLabel("Estado de asistencia").selectOption("unmarked");
    await card
      .getByLabel("Motivo de la corrección")
      .fill("Se marcó el turno equivocado");
    await card
      .getByRole("button", { name: "Guardar asistencia", exact: true })
      .click();
    await expect(page.getByRole("status")).toHaveText("Asistencia registrada.");
    await expect(card).toContainText("Sin registrar");
    const other = page.getByRole("article", {
      name: "Asistencia de Cliente de otro barbero",
      exact: true,
    });
    await other.getByRole("button", { name: "Llegó", exact: true }).click();
    await expect(other).toContainText("Tardanza mayor a 30 minutos");
    // Service flow: start and finish without a correction reason.
    await other
      .getByRole("button", { name: "Empezar atención", exact: true })
      .click();
    await expect(other).toContainText("En curso desde las");
    await other
      .getByRole("button", { name: "Terminar atención", exact: true })
      .click();
    await expect(other).toContainText("Completado ·");
    await expect(other).toContainText("Tardanza mayor a 30 minutos");
    await page.getByLabel("Mostrar", { exact: true }).selectOption("true");
    await page
      .getByRole("button", { name: "Consultar asistencia", exact: true })
      .click();
    await expect(other).toBeVisible();
    await expect(card).toHaveCount(0);
    assert.equal(
      sql(
        `select count(*) from app.attendance_events where appointment_id='${appointment}'`,
      ),
      "2",
    );
    assert.equal(
      sql(
        `select status||':'||version from public.appointments where id='${appointment}'`,
      ),
      "confirmed:1",
    );
    assert.equal(
      sql(
        `select count(*) from app.appointment_occupancy where business_id='${b}' and released_at is null`,
      ),
      "2",
    );
    const dir = path.join("test-results", "attendance");
    mkdirSync(dir, { recursive: true });
    await page.screenshot({
      path: path.join(dir, "desktop.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(
      page.getByRole("heading", { name: "Control de asistencia." }),
    ).toBeVisible();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
    );
    await page.screenshot({
      path: path.join(dir, "mobile.png"),
      fullPage: true,
    });
    assert.equal(errors, 0);
    console.log(
      "Attendance HTTP/E2E PASS: own linked customers only, 428, authorized replay/409, quick arrival, start/finish service without reason, audited correction, incident filter, unchanged occupancy and mobile layout.",
    );
  } finally {
    await context.close();
  }
}
