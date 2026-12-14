import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { promotionInputValue } from "../../src/modules/services/promotions.ts";
import { publicBookingFixture } from "./public-booking-fixture.mjs";

export async function runServicePromotionBrowser({
  browser,
  origin,
  sql,
  users,
  jar,
}) {
  const f = publicBookingFixture(sql, users[0].id);
  const admin = await browser.newContext({
    viewport: { width: 1280, height: 1000 },
    timezoneId: "Asia/Tokyo",
  });
  const publicContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    timezoneId: "Asia/Tokyo",
  });
  await admin.addCookies(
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
  const page = await admin.newPage(),
    customer = await publicContext.newPage();
  let errors = 0,
    checkpoint = "administrative form";
  page.on("pageerror", () => errors++);
  customer.on("pageerror", () => errors++);
  const base = `${origin}/api/v1/public/${f.slug}`;
  async function call(path, body, headers = {}) {
    const r = await publicContext.request.fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { Origin: origin, "X-Merivo-Public": "1", ...headers },
      ...(body === undefined ? {} : { data: body }),
    });
    return { status: r.status(), data: await r.json() };
  }
  async function fill() {
    await customer.goto(`${origin}/b/${f.slug}`);
    await customer
      .getByRole("button", { name: "Comenzar reserva de prueba", exact: true })
      .click();
    // Guided flow: barber and service, then the week loads automatically.
    await customer.locator(`input[name="staff"][value="${f.staff}"]`).check();
    await customer
      .locator(`input[name="service"][value="${f.service}"]`)
      .check();
    await customer.getByLabel("Fecha pública", { exact: true }).fill(f.day);
    // Any free slot: earlier checkpoints may already have booked 09:00.
    await expect(customer.locator(".slot-chip").first()).toBeVisible();
  }
  try {
    sql("update app.public_booking_runtime set disposable=true;");
    await page.goto(`${origin}/app/${f.b}/servicios`);
    const card = page.locator("article.catalog-card");
    await card.locator("summary").click();
    await card.locator('[name="price"]').fill("25000");
    await card.getByLabel("Activar promoción", { exact: true }).check();
    await card
      .getByLabel("Precio promocional (ARS)", { exact: true })
      .fill("22500");
    const now = Date.parse(sql("select clock_timestamp()::text"));
    const start = promotionInputValue(
      new Date(now - 3600000).toISOString(),
      "America/Argentina/Buenos_Aires",
    );
    const end = promotionInputValue(
      new Date(now + 3600000).toISOString(),
      "America/Argentina/Buenos_Aires",
    );
    await card.getByLabel("Inicio de promoción", { exact: true }).fill(start);
    await card.getByLabel("Fin de promoción", { exact: true }).fill(end);
    await card
      .getByRole("button", { name: "Guardar servicio", exact: true })
      .click();
    await expect(
      card.getByText("Servicio guardado.", { exact: true }),
    ).toBeVisible();
    await expect(
      card.getByLabel("Activar promoción", { exact: true }),
    ).toBeChecked();
    assert.equal(
      sql(
        `select price_cents||':'||promotion_price_cents||':'||to_char(promotion_ends_at at time zone 'America/Argentina/Buenos_Aires','YYYY-MM-DD"T"HH24:MI') from public.services where id='${f.service}'`,
      ),
      `2500000:2250000:${end}`,
      "Business timezone must prevail over browser Tokyo timezone",
    );
    await expect(card.locator(".service-price s")).toContainText("25.000");
    await expect(card.locator(".service-price strong")).toContainText("22.500");
    mkdirSync("test-results", { recursive: true });
    await page.screenshot({
      path: "test-results/promotions-admin-desktop.png",
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await card.locator("summary").click();
    await expect(
      card.getByLabel("Activar promoción", { exact: true }),
    ).toBeChecked();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Administrative promotion mobile overflow",
    );
    await page.screenshot({
      path: "test-results/promotions-admin-mobile.png",
      fullPage: true,
    });

    checkpoint = "HTTP validation and legacy compatibility";
    const catalog = `${origin}/api/v1/businesses/${f.b}/catalog`;
    const fields = {
      name: "Corte público de prueba",
      price_cents: 2500000,
      duration_minutes: 30,
      buffer_minutes: 15,
    };
    const headers = {
      Authorization: `Bearer ${users[0].token}`,
      "Content-Type": "application/json",
      "Idempotency-Key": randomUUID(),
      "If-Match": '"2"',
    };
    const updated = await fetch(`${catalog}/service/${f.service}`, {
      method: "PUT",
      headers,
      body: JSON.stringify(fields),
    });
    assert.equal(
      updated.status,
      200,
      "Legacy omitted fields preserve a promotion",
    );
    assert.equal(
      sql(
        `select promotion_price_cents from public.services where id='${f.service}'`,
      ),
      "2250000",
    );
    const bad = await fetch(`${catalog}/service`, {
      method: "POST",
      headers: { ...headers, "Idempotency-Key": randomUUID() },
      body: JSON.stringify({
        id: randomUUID(),
        data: { ...fields, promotion_price_cents: 2200000 },
      }),
    });
    assert.equal(bad.status, 400);

    checkpoint = "public prices and lost response replay after expiry";
    await fill();
    // Both the public catalog and the current quote show the same truthful price.
    await expect(customer.locator(".service-price s").first()).toContainText(
      "25.000",
    );
    await expect(
      customer.locator(".service-price strong").first(),
    ).toContainText("22.500");
    await expect(customer.locator(".promo-panel")).toBeVisible();
    await expect(customer.locator(".promo-until")).toContainText(
      "Disponible hasta el",
    );
    await expect(customer.locator(".promo-until")).toContainText(
      new Intl.DateTimeFormat("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        dateStyle: "medium",
        timeStyle: "short",
        hourCycle: "h23",
      }).format(new Date(end)),
    );
    await expect(
      customer.getByText(
        /Confirmá antes del|Válido para reservas confirmadas hasta/,
      ),
    ).toHaveCount(0);
    await customer.getByRole("radio", { name: "09:00", exact: true }).check();
    await customer
      .getByRole("button", { name: "Continuar", exact: true })
      .click();
    await customer
      .getByLabel("Nombre", { exact: true })
      .fill("Cliente ficticio promoción");
    await customer
      .getByLabel("Teléfono declarado", { exact: true })
      .fill("1144445555");
    await customer.getByRole("checkbox").check();
    let status = 0;
    await customer.route(
      `**/api/v1/public/${f.slug}/appointments`,
      async (route) => {
        const r = await route.fetch();
        status = r.status();
        if (status === 201) {
          sql(
            `update public.services set promotion_ends_at=clock_timestamp()-interval '1 second' where id='${f.service}';`,
          );
          await route.abort();
        } else await route.fulfill({ response: r });
      },
      { times: 1 },
    );
    await customer
      .getByRole("button", { name: "Confirmar reserva de prueba", exact: true })
      .click();
    await expect(
      customer.getByRole("button", {
        name: "Reintentar confirmación",
        exact: true,
      }),
    ).toBeEnabled();
    assert.equal(status, 201);
    await customer
      .getByRole("button", { name: "Reintentar confirmación", exact: true })
      .click();
    await expect(
      customer.getByRole("link", {
        name: "Abrir y guardar mi enlace de gestión",
        exact: true,
      }),
    ).toBeVisible();
    assert.equal(
      sql(
        `select count(*)||':'||min(price_cents_snapshot) from public.appointments where business_id='${f.b}'`,
      ),
      "1:2250000",
    );
    assert.equal(
      sql(
        `select count(*) from public.appointment_events where business_id='${f.b}'`,
      ),
      "1",
    );

    checkpoint = "expired and scheduled prices, responsive layout";
    await customer.goto(`${origin}/b/${f.slug}`);
    await expect(
      customer.getByText("Promoción vencida. Precio habitual vigente.", {
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(customer.locator(".promo-panel")).toHaveCount(0);
    await expect(customer.locator(".service-price s")).toHaveCount(0);
    await expect(
      customer.locator(".service-price strong").first(),
    ).toContainText("25.000");
    assert.ok(
      await customer.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Public promotion mobile overflow",
    );
    await customer.screenshot({
      path: "test-results/promotions-public-mobile.png",
      fullPage: true,
    });
    sql(
      `update public.services set promotion_starts_at=clock_timestamp()+interval '1 hour',promotion_ends_at=clock_timestamp()+interval '2 hours' where id='${f.service}';`,
    );
    await customer.reload();
    await expect(customer.getByText(/Promoción programada:/)).toHaveCount(0);
    await expect(customer.locator(".promo-panel")).toHaveCount(0);
    await expect(customer.locator(".service-price s")).toHaveCount(0);
    await expect(
      customer.locator(".service-price strong").first(),
    ).toContainText("25.000");

    checkpoint = "logical expiry refresh and old quote rejection";
    sql(
      `update public.services set promotion_starts_at=clock_timestamp()-interval '1 hour',promotion_ends_at=clock_timestamp()+interval '12 seconds' where id='${f.service}';`,
    );
    await fill();
    const attempt = randomUUID(),
      id = randomUUID(),
      key = randomUUID();
    assert.equal((await call("/attempts", { id: attempt })).status, 201);
    const quote = await call(
      `/availability?staff_id=${f.staff}&service_id=${f.service}&from=${f.day}`,
    );
    assert.equal(quote.status, 200);
    assert.equal(quote.data.price_cents, 2250000);
    await expect(
      customer.getByText(
        "La cotización venció. Consultá nuevamente los horarios y el precio.",
        { exact: true },
      ),
    ).toBeVisible({ timeout: 20000 });
    await expect(customer.locator('input[name="slot"]')).toHaveCount(0);
    await expect(
      customer.getByText("Promoción vencida. Precio habitual vigente.", {
        exact: true,
      }),
    ).toHaveCount(0);
    const proof = await call("/challenge", { purpose: "create", resource: id });
    assert.equal(proof.status, 200);
    const rejected = await call(
      "/appointments",
      {
        id,
        attempt_id: attempt,
        staff_id: f.staff,
        service_id: f.service,
        starts_at: `${f.day}T11:00:00-03:00`,
        quote_id: quote.data.quote_id,
        customer: {
          full_name: "Expired synthetic fixture",
          phone_raw: "1144445555",
        },
        privacy_policy_version: "test-notice-v1",
      },
      { "Idempotency-Key": key, "X-Merivo-Challenge": proof.data.challenge },
    );
    assert.equal(rejected.status, 412);
    assert.equal(rejected.data.code, "PRECONDITION_FAILED");
    assert.equal(
      sql(
        `select count(*) from public.customers where business_id='${f.b}' and source='public_booking'`,
      ),
      "1",
    );
    assert.equal(errors, 0, "Promotion UI runtime errors");
    console.log(
      "Promotions browser/HTTP PASS: owner form in business timezone with Tokyo browser, active/scheduled/expired price, legacy omission, invalid input, lost-response replay after expiry, automatic quote expiry, 412 rollback and mobile layout.",
    );
  } catch (error) {
    throw Error(`Promotion ${checkpoint}: ${error.message.split("\n")[0]}`);
  } finally {
    await admin.close();
    await publicContext.close();
    sql("update app.public_booking_runtime set disposable=false;");
  }
}
