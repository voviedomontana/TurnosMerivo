import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { runBookingBadgeBrowser } from "./booking-badge-browser.mjs";

function contrast(a, b) {
  const luminance = (color) => {
    const channels = color
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map(Number);
    return channels.reduce((sum, value, i) => {
      const c = value / 255;
      return (
        sum +
        (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) *
          [0.2126, 0.7152, 0.0722][i]
      );
    }, 0);
  };
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

export async function runBusinessBrandBrowser({
  browser,
  origin,
  sql,
  jar,
  users,
  business,
  gatewayUrl,
  publicKey,
}) {
  const themed = randomUUID(),
    control = randomUUID(),
    staff = randomUUID(),
    service = randomUUID(),
    controlStaff = randomUUID(),
    controlService = randomUUID();
  const slug = "session-barber-studio",
    otherSlug = `brand-control-${control.slice(0, 12)}`;
  sql(`insert into public.businesses(id,slug,name) values('${themed}','${slug}','Session Barber Studio'),('${control}','${otherSlug}','Control de marca');
    insert into public.business_settings(business_id,public_booking_enabled) values('${themed}',true),('${control}',true);
    insert into public.business_members(business_id,user_id,role) values('${themed}','${users[0].id}','owner'),('${themed}','${users[2].id}','barber');
    insert into public.staff_members(id,business_id,display_name) values('${staff}','${themed}','Profesional de marca de prueba');
    insert into public.services(id,business_id,name,price_cents,duration_minutes) values('${service}','${themed}','Servicio de prueba',100000,30);
    insert into public.staff_services(business_id,staff_member_id,service_id) values('${themed}','${staff}','${service}');
    insert into public.staff_members(id,business_id,display_name) values('${controlStaff}','${control}','Profesional de control');
    insert into public.services(id,business_id,name,price_cents,duration_minutes) values('${controlService}','${control}','Servicio de control',100000,30);
    insert into public.staff_services(business_id,staff_member_id,service_id) values('${control}','${controlStaff}','${controlService}');`);
  const cookies = (values) =>
    values.map((c) => ({
      name: c.name,
      value: c.value,
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    }));
  mkdirSync("test-results", { recursive: true });
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ viewport });
    await context.addCookies(cookies(jar));
    const page = await context.newPage();
    let errors = 0;
    page.on("pageerror", () => errors++);
    try {
      await page.goto(`${origin}/app/${themed}`);
      await expect(
        page.getByRole("heading", {
          name: "Session Barber Studio.",
          exact: true,
        }),
      ).toBeVisible();
      await expect(page.locator(".product-shell")).toHaveCount(1);
      await expect(page.locator('[data-business-brand="session"]')).toHaveCount(
        1,
      );
      await expect(
        page.getByRole("img", { name: "Session Barber Studio", exact: true }),
      ).toBeVisible();
      await expect
        .poll(() =>
          page
            .locator(".session-logo")
            .evaluate((e) => e.complete && e.naturalWidth === 512),
        )
        .toBe(true);
      assert.ok(!(await page.locator("body").innerText()).includes("50% OFF"));
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      );
      await page.screenshot({
        path: path.resolve(`test-results/session-admin-${viewport.width}.png`),
        fullPage: true,
      });
      const ownerTabs = page.getByRole("navigation", {
        name: "Secciones del negocio",
      });
      await expect(
        ownerTabs.getByRole("link", { name: "Agenda", exact: true }),
      ).toBeVisible();
      await expect(
        ownerTabs.getByRole("link", { name: "Inicio", exact: true }),
      ).toHaveAttribute("aria-current", "page");
      await page.goto(`${origin}/app/${themed}/servicios`);
      const colors = await page
        .getByRole("button", { name: "Crear servicio", exact: true })
        .evaluate((e) => ({
          background: getComputedStyle(e).backgroundColor,
          text: getComputedStyle(e).color,
        }));
      assert.equal(colors.background, "rgb(232, 233, 227)");
      assert.ok(contrast(colors.background, colors.text) >= 4.5);
      await page
        .getByRole("link", { name: "Mis negocios", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Mis negocios.", exact: true }),
      ).toBeVisible();
      await expect(page.locator('[data-business-brand="session"]')).toHaveCount(
        0,
      );
      await expect(
        page.getByRole("img", {
          name: "Merivo, diamante rojo y nombre dorado",
        }),
      ).toBeVisible();
      await page.goto(`${origin}/app/${business}/miembros`);
      await expect(page.locator("article.member-card").first()).toBeVisible();
      await expect(page.locator('[data-business-brand="session"]')).toHaveCount(
        0,
      );
      assert.equal(
        await page
          .locator(".product-shell")
          .evaluate((e) =>
            getComputedStyle(e).getPropertyValue("--primary").trim(),
          ),
        "#b71926",
      );
      assert.equal(errors, 0);
    } finally {
      await context.close();
    }
  }
  const anonymous = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    }),
    page = await anonymous.newPage();
  let publicErrors = 0;
  page.on("pageerror", () => publicErrors++);
  try {
    assert.equal((await page.goto(`${origin}/app/${themed}`)).status(), 200);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator('[data-business-brand="session"]')).toHaveCount(
      0,
    );
    await page.goto(`${origin}/b/${slug}`);
    await expect(
      page.getByRole("heading", {
        name: "Session Barber Studio.",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page).toHaveTitle(/Session Barber Studio/);
    // Pilot UX: team catalog with per-service booking buttons.
    await expect(page.locator("#equipo")).toHaveCount(1);
    await expect(
      page.getByRole("img", { name: "Session Barber Studio", exact: true }),
    ).toBeVisible();
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
      "content",
      "no-referrer",
    );
    await page.screenshot({
      path: path.resolve("test-results/session-public-1280.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    await page.screenshot({
      path: path.resolve("test-results/session-public-390.png"),
      fullPage: true,
    });
    await page.goto(`${origin}/b/${slug}/r/${randomUUID()}`);
    await expect(page.locator('[data-business-brand="session"]')).toHaveCount(
      1,
    );
    await expect(page).toHaveTitle(/Gestionar mi turno.*Session Barber Studio/);
    await page.goto(`${origin}/b/${otherSlug}`);
    await expect(page.locator('[data-business-brand="session"]')).toHaveCount(
      0,
    );
    await expect(
      page.getByRole("img", { name: "Merivo, diamante rojo y nombre dorado" }),
    ).toBeVisible();
    // Other businesses keep the classic public screen.
    await expect(
      page.getByRole("heading", { name: "Profesional de control" }),
    ).toBeVisible();
    await expect(page.locator("#equipo")).toHaveCount(0);
    await expect(page.locator(".team-service-book")).toHaveCount(0);
    // Session guided booking with real hours, in Session colors.
    const plan = randomUUID();
    sql(`update app.public_booking_runtime set disposable=true;
      update public.business_settings set min_notice_minutes=0,privacy_policy_version='test-notice-v1' where business_id='${themed}';
      insert into public.staff_working_plans(id,business_id,staff_member_id,effective_from,created_by) values('${plan}','${themed}','${staff}',(clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date,'${users[0].id}');
      insert into public.working_hours(business_id,plan_id,position,weekday,start_minute,end_minute) select '${themed}','${plan}',n,n,720,1200 from generate_series(1,7)n;`);
    try {
      const day = sql(
        "select ((clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date+1)::text",
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${origin}/b/${slug}`);
      await page.screenshot({
        path: path.resolve("test-results/session-booking-home-390.png"),
      });
      await page
        .getByRole("button", {
          name: "Reservar Servicio de prueba con Profesional de marca de prueba",
          exact: true,
        })
        .click();
      await page.getByLabel("Fecha pública", { exact: true }).fill(day);
      const slot = page.getByRole("radio", { name: "12:00", exact: true });
      await expect(slot).toBeVisible();
      // The chosen day keeps a readable selected state in Session colors.
      const chosen = page.locator(".day-chip:has(input:checked)");
      assert.equal(
        await chosen.evaluate((el) => getComputedStyle(el).backgroundColor),
        "rgb(232, 233, 227)",
      );
      await slot.check();
      await expect(page.locator(".slot-chip:has(input:checked)")).toHaveCSS(
        "background-color",
        "rgb(232, 233, 227)",
      );
      await page
        .locator(".week-nav")
        .evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.screenshot({
        path: path.resolve("test-results/session-booking-step3-390.png"),
      });
      await page
        .getByRole("button", { name: "Continuar", exact: true })
        .click();
      await expect(page.getByLabel("Nombre", { exact: true })).toBeVisible();
      await page.locator(".booking-steps").scrollIntoViewIfNeeded();
      await page.screenshot({
        path: path.resolve("test-results/session-booking-step4-390.png"),
      });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      );
      await runBookingBadgeBrowser({ page, origin, slug, day });
    } finally {
      sql(`update app.public_booking_runtime set disposable=false;
`);
    }
    assert.equal(publicErrors, 0);
  } finally {
    await anonymous.close();
  }
  const barberJar = [],
    client = createServerClient(gatewayUrl, publicKey, {
      cookies: {
        getAll: () => barberJar,
        setAll: (values) => {
          for (const value of values) {
            const index = barberJar.findIndex((c) => c.name === value.name);
            if (index >= 0) barberJar.splice(index, 1);
            barberJar.push(value);
          }
        },
      },
    });
  assert.equal((await client.auth.setSession(users[2].session)).error, null);
  const barber = await browser.newContext();
  await barber.addCookies(cookies(barberJar));
  const barberPage = await barber.newPage();
  try {
    await barberPage.goto(`${origin}/app/${themed}/profesionales`);
    await expect(
      barberPage.locator('[data-business-brand="session"]'),
    ).toHaveCount(1);
    await expect(
      barberPage.getByRole("button", {
        name: "Crear profesional",
        exact: true,
      }),
    ).toHaveCount(0);
    // Section navigation follows the role: no agenda or customers for barbers.
    const barberTabs = barberPage.getByRole("navigation", {
      name: "Secciones del negocio",
    });
    await expect(
      barberTabs.getByRole("link", { name: "Asistencia", exact: true }),
    ).toBeVisible();
    await expect(
      barberTabs.getByRole("link", { name: "Agenda", exact: true }),
    ).toHaveCount(0);
    await expect(
      barberTabs.getByRole("link", { name: "Clientes", exact: true }),
    ).toHaveCount(0);
    await expect(
      barberTabs.getByRole("link", { name: "Reportes", exact: true }),
    ).toHaveCount(0);
    await barberPage.goto(`${origin}/app/${control}/profesionales`);
    assert.ok(
      !(await barberPage.locator("body").innerText()).includes(
        "Profesional de marca de prueba",
      ),
    );
    await expect(
      barberPage.locator('[data-business-brand="session"]'),
    ).toHaveCount(0);
  } finally {
    await barber.close();
  }
  sql(
    `update public.business_settings set public_booking_enabled=false where business_id in ('${themed}','${control}');`,
  );
  console.log(
    "Brand UI/E2E PASS: Session-only admin/public/manage theme and pilot UX (others classic), restored official logo, 390/1280px, button contrast, platform/other-tenant isolation, barber permissions and anonymous denial.",
  );
}
