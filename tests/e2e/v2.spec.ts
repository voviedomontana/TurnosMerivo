import { createHmac } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";

// Runs only through scripts/test-v2.mjs, against its disposable database.
const ownerPassword = process.env.V2_E2E_PASSWORD ?? "";
test.skip(!ownerPassword, "Use: node scripts/test-v2.mjs --e2e");
test.describe.configure({ mode: "serial", timeout: 120_000 });

const shots = "test-results/v2";
const barberPassword = "barbero-prueba-1";
const adminPassword = "admin-prueba-1";
const secrets = new Map<string, string>();

function totp(secret: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret]
    .map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  const offset = hash[hash.length - 1] & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(
    6,
    "0",
  );
}
async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
}
async function verify(page: Page, email: string) {
  await page.waitForURL("**/seguridad");
  if (!secrets.has(email)) {
    await page.getByRole("button", { name: "Configurar autenticador" }).click();
    secrets.set(email, await page.locator(".mfa-setup code").innerText());
  }
  await page.getByLabel("Código de 6 dígitos").fill(totp(secrets.get(email)!));
  await page.getByRole("button", { name: "Verificar y continuar" }).click();
  await page.waitForURL(/\/app/);
}
async function session(
  browser: Browser,
  email: string,
  password: string,
  mfa: boolean,
  mobile = false,
) {
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    baseURL: test.info().project.use.baseURL,
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await login(page, email, password);
  if (mfa) await verify(page, email);
  return { page, errors, close: () => context.close() };
}
const day = (offset: number) => {
  const date = new Date(Date.now() - 3 * 3600_000 + offset * 86400_000);
  return date.toISOString().slice(0, 10);
};
const noOverflow = async (page: Page) =>
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);

let business = "";

test("owner runs the whole platform from the console", async ({ browser }) => {
  const { page, errors, close } = await session(
    browser,
    "owner@example.test",
    ownerPassword,
    true,
  );
  await page.getByRole("link", { name: "Consola" }).click();
  await expect(page.getByRole("heading", { name: "Consola" })).toBeVisible();

  await page.getByLabel("Nombre del negocio").fill("Barbería Alfa");
  await expect(page.getByText("/b/barberia-alfa")).toBeVisible();
  await page.getByRole("button", { name: "Crear negocio" }).click();
  await expect(page.getByText("Negocio creado.")).toBeVisible();

  for (const [name, email, password, role] of [
    ["Ana Admin", "ana@example.test", adminPassword, "Administrador"],
    ["Beto", "beto@example.test", barberPassword, "Barbero"],
    ["Caro", "caro@example.test", barberPassword, "Barbero"],
  ]) {
    const form = page.locator("aside", { hasText: "Nuevo usuario" });
    await form.getByLabel("Nombre").fill(name);
    await form.getByLabel(/^Email/).fill(email);
    await form.getByLabel("Contraseña", { exact: true }).fill(password);
    await form.getByLabel("Negocio").selectOption({ label: "Barbería Alfa" });
    await form.getByLabel("Rol").selectOption({ label: role });
    await form.getByRole("button", { name: "Crear usuario" }).click();
    await expect(form.locator("pre")).toContainText(email);
    await expect(page.locator(".user-card", { hasText: email })).toContainText(
      `Barbería Alfa: ${role}`,
    );
  }
  const form = page.locator("aside", { hasText: "Nuevo usuario" });
  await form.getByLabel("Nombre").fill("Repetido");
  await form.getByLabel(/^Email/).fill("beto@example.test");
  await form.getByRole("button", { name: "Generar una contraseña" }).click();
  await form.getByRole("button", { name: "Crear usuario" }).click();
  await expect(form).toContainText("Ya existe un usuario con ese email.");

  const caro = page.locator(".user-card", { hasText: "caro@example.test" });
  await caro.locator("summary").click();
  await page.screenshot({ path: `${shots}/consola.png`, fullPage: true });
  await caro.getByLabel("Barbería Alfa").selectOption("");
  await expect(caro).toContainText("Sin acceso a ningún negocio");
  await caro.getByLabel("Barbería Alfa").selectOption("barber");
  await expect(caro).toContainText("Barbería Alfa: Barbero");
  page.once("dialog", (dialog) => void dialog.accept());
  await caro.getByRole("button", { name: "Bloquear usuario" }).click();
  await expect(caro.locator("summary")).toContainText("Bloqueado");
  await caro.getByRole("button", { name: "Habilitar usuario" }).click();
  await expect(caro.getByText("Usuario habilitado.")).toBeVisible();

  const shop = page.locator(".user-card", { hasText: "/b/barberia-alfa" });
  await shop.locator("summary").click();
  await shop.getByRole("button", { name: "Abrir página pública" }).click();
  await expect(shop.getByText("Página pública abierta.")).toBeVisible();
  await page.getByRole("link", { name: "Entrar al negocio" }).click();
  await page.waitForURL(/\/app\/[0-9a-f-]{36}/);
  business = new URL(page.url()).pathname;
  expect(errors).toEqual([]);
  await close();
});

test("admin sets up the shop and books on the calendar", async ({
  browser,
}) => {
  const { page, errors, close } = await session(
    browser,
    "ana@example.test",
    adminPassword,
    false,
  );
  await page.waitForURL(`**${business}`);
  expect((await page.goto("/consola"))?.status()).toBe(404);

  await page.goto(`${business}/servicios`);
  const form = page.locator("aside", { hasText: "Nuevo servicio" });
  await form.getByLabel("Nombre del servicio").fill("Corte");
  await form.getByLabel("Precio (ARS)", { exact: true }).fill("10000");
  await form.getByRole("button", { name: "Crear servicio" }).click();
  await expect(page.getByRole("heading", { name: "Corte" })).toBeVisible();

  await page.goto(`${business}/profesionales`);
  for (const name of ["Beto", "Caro"])
    await expect(
      page.locator(".catalog-card", {
        has: page.getByRole("heading", { name }),
      }),
    ).toContainText("Corte");

  await page.goto(`${business}/horarios`);
  for (const name of ["Beto", "Caro"]) {
    await page.getByRole("button", { name, exact: true }).click();
    for (const weekday of [
      "Lunes",
      "Martes",
      "Miércoles",
      "Jueves",
      "Viernes",
      "Sábado",
      "Domingo",
    ])
      await page.getByRole("checkbox", { name: weekday }).check();
    await page.getByRole("button", { name: "Guardar semana" }).click();
    await expect(page.getByText("Horario guardado.")).toBeVisible();
  }
  await page.screenshot({ path: `${shots}/horarios.png`, fullPage: true });

  await page.goto(`${business}?fecha=${day(1)}`);
  await expect(page.locator(".grid-head")).toHaveText([/Beto/, /Caro/]);
  // Click an empty spot of Caro's column, like in Google Calendar.
  const column = page.getByRole("button", { name: "Agendar con Caro" });
  const box = (await column.boundingBox())!;
  // The grid opens at 08:00 with 1.25px per minute: 11:00 is 180 minutes down.
  await page.mouse.click(box.x + box.width / 2, box.y + 182 * 1.25);
  const dialog = page.getByRole("dialog", { name: "Nuevo turno" });
  await expect(dialog.getByLabel("Hora")).toHaveValue("11:00");
  await expect(dialog.getByLabel("Barbero")).toHaveValue(/.+/);
  await dialog.getByLabel("Cliente").fill("Juan Pérez");
  await dialog.getByLabel(/Teléfono/).fill("11 5555-1234");
  await page.screenshot({ path: `${shots}/nuevo-turno.png` });
  await dialog.getByRole("button", { name: "Agendar turno" }).click();
  await expect(page.getByText(/Turno agendado: Juan Pérez/)).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Turnos de Caro" }),
  ).toContainText("Juan Pérez");

  // Busy slot, and a saved customer offered while typing.
  await page.getByRole("button", { name: "Nuevo turno" }).click();
  await dialog.getByLabel("Cliente").fill("juan");
  await dialog.getByRole("button", { name: /Juan Pérez/ }).click();
  await dialog.getByLabel("Barbero").selectOption({ label: "Caro" });
  await dialog.getByLabel("Hora").fill("11:15");
  await dialog.getByRole("button", { name: "Agendar turno" }).click();
  await expect(dialog.getByRole("alert")).toContainText("ya está ocupado");
  await dialog.getByLabel("Hora").fill("21:00");
  await dialog.getByRole("button", { name: "Agendar turno" }).click();
  await dialog.getByRole("button", { name: "Agendar igual" }).click();
  await expect(dialog).toBeHidden();

  // Move to another barber, then cancel the other one.
  await page.getByRole("button", { name: /^11:00 Juan Pérez/ }).click();
  const detail = page.getByRole("dialog", { name: "Juan Pérez" });
  await detail.getByRole("button", { name: "Mover turno" }).click();
  await detail.getByLabel("Barbero").selectOption({ label: "Beto" });
  await detail.getByLabel("Hora").fill("12:30");
  await detail.getByRole("button", { name: "Guardar cambio" }).click();
  await expect(
    page.getByRole("group", { name: "Turnos de Beto" }),
  ).toContainText("12:30");
  await page.getByRole("button", { name: /^21:00 Juan Pérez/ }).click();
  await detail.getByRole("button", { name: "Cancelar turno" }).click();
  await detail.getByRole("button", { name: "Sí, cancelar turno" }).click();
  await expect(page.getByText(/cancelado\./)).toBeVisible();
  await expect(page.locator(".grid-item")).toHaveCount(1);
  for (const [who, name, time] of [
    ["Beto", "Martín Gómez", "10:00"],
    ["Beto", "Lucas Díaz", "15:00"],
    ["Caro", "Pedro Ruiz", "09:30"],
    ["Caro", "Nicolás Sosa", "13:00"],
  ]) {
    await page.getByRole("button", { name: "Nuevo turno" }).click();
    await dialog.getByLabel("Cliente").fill(name);
    await dialog.getByLabel("Barbero").selectOption({ label: who });
    await dialog.getByLabel("Hora").fill(time);
    await dialog.getByRole("button", { name: "Agendar turno" }).click();
    await expect(dialog).toBeHidden();
  }
  await expect(page.locator(".grid-item")).toHaveCount(5);

  // One tap opens WhatsApp with the reminder already written.
  await page.getByRole("button", { name: /^12:30 Juan Pérez/ }).click();
  const reminder = new URL(
    (await detail
      .getByRole("link", { name: "Recordar por WhatsApp" })
      .getAttribute("href"))!,
  );
  expect(reminder.pathname).toBe("/5491155551234");
  expect(reminder.searchParams.get("text")).toContain("mañana");
  expect(reminder.searchParams.get("text")).toContain("a las 12:30 con Beto");
  await page.screenshot({ path: `${shots}/whatsapp.png` });
  await detail.getByRole("button", { name: "Cerrar" }).click();

  // Same tap on a free spot: block it instead, then free it again.
  await column.click({ position: { x: 40, y: 482 * 1.25 } });
  await dialog.getByRole("button", { name: "Bloquear", exact: true }).click();
  const blocker = page.getByRole("dialog", { name: "Bloquear horario" });
  await expect(blocker.getByLabel("Hasta")).toHaveValue("17:00");
  await blocker.getByLabel("Hasta").fill("16:30");
  await page.screenshot({ path: `${shots}/bloquear.png` });
  await blocker.getByRole("button", { name: "Bloquear horario" }).click();
  await expect(page.getByText("Horario bloqueado.")).toBeVisible();
  const blocked = page.getByRole("button", {
    name: "Bloqueado de 16:00 a 16:30, Caro",
  });
  await blocked.click();
  await page.getByRole("button", { name: "Quitar bloqueo" }).click();
  await expect(blocked).toHaveCount(0);
  await column.click({ position: { x: 40, y: 482 * 1.25 } });
  await dialog.getByRole("button", { name: "Bloquear", exact: true }).click();
  await blocker.getByRole("button", { name: "Bloquear horario" }).click();
  await expect(page.locator(".grid-block")).toHaveCount(1);
  await page.screenshot({ path: `${shots}/calendario.png` });
  await page.getByRole("link", { name: "Semana", exact: true }).click();
  await expect(page.locator(".grid-head")).toHaveCount(7);
  await page.screenshot({ path: `${shots}/semana.png` });

  for (const path of ["", "/horarios", "/clientes", "/avisos", "/negocio"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${business}${path}`);
    await expect(page.locator("h1").first()).toBeVisible();
    await noOverflow(page);
  }
  await page.goto(`${business}?fecha=${day(1)}`);
  await page.screenshot({ path: `${shots}/calendario-celular.png` });
  expect(errors).toEqual([]);
  await close();
});

test("barber marks attendance and proposes new hours", async ({ browser }) => {
  const { page, errors, close } = await session(
    browser,
    "beto@example.test",
    barberPassword,
    false,
    true,
  );
  await page.waitForURL(`**${business}`);
  await expect(page.getByRole("link", { name: "Lista" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("link", { name: "Clientes" })).toHaveCount(0);

  // Walk-in: one barber and one service, so a single tap does it.
  await page.getByRole("button", { name: "Sin turno", exact: true }).click();
  const walkIn = page.locator(".list-items li", {
    hasText: "Cliente sin turno",
  });
  await expect(walkIn).toContainText(/Asistió · llegó \d\d:\d\d/);
  await walkIn.getByRole("button", { name: "Finalizó" }).click();
  await expect(walkIn).toContainText(/Finalizó \d\d:\d\d · tardó \d+ min/);
  await expect(walkIn.getByRole("button", { name: "Finalizó" })).toHaveCount(0);
  await page.screenshot({ path: `${shots}/finalizo.png` });
  await walkIn.getByRole("button", { name: "Deshacer" }).click();
  await expect(walkIn.getByRole("button", { name: "Finalizó" })).toBeVisible();
  await page.getByRole("button", { name: "Sin turno", exact: true }).click();
  const busy = page.getByRole("dialog", { name: "Cliente sin turno, ahora" });
  await expect(busy.getByRole("alert")).toContainText("se superpone");
  await page.screenshot({ path: `${shots}/sin-turno.png` });
  await busy.getByRole("button", { name: "Cerrar" }).click();

  await page.getByRole("button", { name: "Nuevo turno" }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo turno" });
  await dialog.getByLabel("Cliente").fill("Cliente de hoy");
  await dialog.getByLabel("Fecha").fill(day(0));
  await dialog.getByLabel("Hora").fill("00:00");
  await dialog.getByRole("button", { name: "Agendar turno" }).click();
  await dialog.getByRole("button", { name: "Agendar igual" }).click();
  await expect(dialog).toBeHidden();
  const item = page.locator(".list-items li", { hasText: "Cliente de hoy" });
  await page.screenshot({ path: `${shots}/barbero-agenda.png` });
  await item.getByRole("button", { name: "Asistió", exact: true }).click();
  await expect(item).toContainText(/llegó \d\d:\d\d/);
  await item.getByRole("button", { name: "Corregir hora" }).click();
  await item.getByLabel("Hora de llegada").fill("00:12");
  await item.getByRole("button", { name: "Guardar" }).click();
  await expect(item).toContainText("llegó 00:12 · 12 min tarde");
  await page.screenshot({ path: `${shots}/barbero-asistencia.png` });
  await item.getByRole("button", { name: "Deshacer" }).click();
  await item.getByRole("button", { name: "No asistió" }).click();
  await expect(item).toContainText(/No asistió · marcado \d\d:\d\d/);

  await page.goto(`${business}?fecha=${day(1)}`);
  await expect(page.locator(".list-items li")).toHaveCount(3);
  await expect(page.getByText("Pedro Ruiz")).toHaveCount(0);
  await noOverflow(page);

  await page.getByRole("link", { name: "Mis horarios" }).click();
  await page.getByLabel("Lunes, desde").fill("11:00");
  await page
    .getByRole("button", { name: "+ Corte al mediodía" })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Enviar para aprobar" })
    .first()
    .click();
  await expect(page.getByText(/Falta que lo apruebe/)).toBeVisible();
  await page.getByLabel("Fecha").fill(day(3));
  await page
    .getByRole("button", { name: "Enviar para aprobar" })
    .last()
    .click();
  await expect(page.locator(".requests article")).toHaveCount(2);
  await noOverflow(page);
  await page.screenshot({
    path: `${shots}/barbero-horarios.png`,
    fullPage: true,
  });
  expect(errors).toEqual([]);
  await close();
});

test("admin sees and approves the new hours", async ({ browser }) => {
  const { page, errors, close } = await session(
    browser,
    "ana@example.test",
    adminPassword,
    false,
  );
  await page.waitForURL(`**${business}`);
  const tab = page.getByRole("link", { name: /Horarios/ });
  await expect(tab).toContainText("2");
  await tab.click();
  await expect(page.locator(".requests article")).toHaveCount(2);
  await page.screenshot({ path: `${shots}/aprobaciones.png`, fullPage: true });
  await page
    .locator(".requests article", { hasText: "Nuevo horario semanal" })
    .getByRole("button", { name: "Aprobar" })
    .click();
  await expect(page.locator(".requests article")).toHaveCount(1);
  await page.getByRole("button", { name: "Rechazar" }).click();
  await expect(page.locator(".requests")).toHaveCount(0);
  await page.getByRole("button", { name: "Beto", exact: true }).click();
  await expect(page.getByLabel("Lunes, desde").first()).toHaveValue("11:00");
  expect(errors).toEqual([]);
  await close();
});

test("owner changes a password and removes access", async ({ browser }) => {
  const { page, close } = await session(
    browser,
    "owner@example.test",
    ownerPassword,
    true,
  );
  await page.goto("/consola");
  const beto = page.locator(".user-card", { hasText: "beto@example.test" });
  await beto.locator("summary").click();
  await beto.getByLabel("Nueva contraseña").fill("otra-clave-prueba-2");
  await beto.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(beto.getByText(/Contraseña cambiada/)).toBeVisible();
  await beto.getByLabel("Barbería Alfa").selectOption("");
  await expect(beto).toContainText("Sin acceso a ningún negocio");
  await close();

  const barber = await session(
    browser,
    "beto@example.test",
    "otra-clave-prueba-2",
    false,
  );
  await expect(
    barber.page.getByText("Todavía no tenés negocios asignados"),
  ).toBeVisible();
  expect((await barber.page.goto(business))?.status()).toBe(404);
  await barber.close();
  const admin = await session(
    browser,
    "ana@example.test",
    adminPassword,
    false,
  );
  await admin.page.waitForURL(`**${business}`);

  // Suspending a business cuts its team off at once; reactivating restores it.
  const boss = await session(
    browser,
    "owner@example.test",
    ownerPassword,
    true,
  );
  await boss.page.goto("/consola");
  const shop = boss.page.locator(".user-card", {
    hasText: "/b/barberia-alfa",
  });
  await shop.locator("summary").click();
  boss.page.once("dialog", (dialog) => void dialog.accept());
  await shop.getByRole("button", { name: "Suspender" }).click();
  await expect(shop.locator(".role-badge")).toHaveText("Suspendido");
  expect((await admin.page.goto(business))?.status()).toBe(404);
  await shop.getByRole("button", { name: "Reactivar" }).click();
  await expect(shop.locator(".role-badge")).toHaveText("Activo");
  expect((await admin.page.goto(business))?.status()).toBe(200);
  await boss.close();
  await admin.close();
});

test("public page keeps working for any business", async ({ page }) => {
  await page.goto("/b/barberia-alfa");
  await expect(
    page.getByRole("heading", { name: "Barbería Alfa" }),
  ).toBeVisible();
  await expect(page.getByText("Corte").first()).toBeVisible();
  await page.screenshot({ path: `${shots}/publica.png`, fullPage: true });
});

test("Session keeps its own brand on the new screens", async ({ browser }) => {
  const { page, errors, close } = await session(
    browser,
    "owner@example.test",
    ownerPassword,
    true,
  );
  await page.goto("/consola");
  await page.getByLabel("Nombre del negocio").fill("Session Barber Studio");
  await page.getByRole("button", { name: "Crear negocio" }).click();
  await expect(page.getByText("Negocio creado.")).toBeVisible();
  const form = page.locator("aside", { hasText: "Nuevo usuario" });
  await form.getByLabel("Nombre").fill("Dani");
  await form.getByLabel(/^Email/).fill("dani@example.test");
  await form.getByLabel("Contraseña", { exact: true }).fill(barberPassword);
  await form
    .getByLabel("Negocio")
    .selectOption({ label: "Session Barber Studio" });
  await form.getByRole("button", { name: "Crear usuario" }).click();
  await expect(form.locator("pre")).toBeVisible();
  const shop = page.locator(".user-card", {
    hasText: "/b/session-barber-studio",
  });
  await shop.locator("summary").click();
  await shop.getByRole("link", { name: "Entrar al negocio" }).click();
  await expect(page.locator(".grid-head")).toHaveText([/Dani/]);
  await expect(page.locator("[data-business-brand=session]")).toBeVisible();
  // The whole calendar fits: only the grid scrolls on a desktop.
  expect(
    await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    ),
  ).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `${shots}/session-calendario.png` });
  const root = new URL(page.url()).pathname;
  await page.goto(`${root}/horarios`);
  await page.screenshot({ path: `${shots}/session-horarios.png` });
  await page.goto(`${root}/negocio`);
  await page.screenshot({ path: `${shots}/session-negocio.png` });
  expect(errors).toEqual([]);
  await close();
});
