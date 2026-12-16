import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect } from "@playwright/test";
import { publicBookingFixture } from "./public-booking-fixture.mjs";
export async function runPublicBookingBrowser({ browser, origin, sql, users }) {
  const f = publicBookingFixture(sql, users[0].id),
    context = await browser.newContext({
      viewport: { width: 1280, height: 1000 },
    }),
    page = await context.newPage();
  let errors = 0,
    captured = false,
    checkpoint = "disabled gate";
  page.on("pageerror", () => errors++);
  const endpoint = (fixture) => `${origin}/api/v1/public/${fixture.slug}`;
  async function api(ctx, fixture, p, body, headers = {}) {
    const r = await ctx.request.fetch(endpoint(fixture) + p, {
      method: body === undefined ? "GET" : "POST",
      headers: { "X-Merivo-Public": "1", Origin: origin, ...headers },
      ...(body === undefined ? {} : { data: body }),
    });
    return { status: r.status(), data: await r.json(), headers: r.headers() };
  }
  async function fill(fixture) {
    await page.goto(`${origin}/b/${fixture.slug}`);
    await page
      .getByRole("button", { name: "Comenzar reserva de prueba", exact: true })
      .click();
    // Guided flow: barber, service, day/time (auto-loaded) and then details.
    await page.locator(`input[name="staff"][value="${fixture.staff}"]`).check();
    await page
      .locator(`input[name="service"][value="${fixture.service}"]`)
      .check();
    await page.getByLabel("Fecha pública", { exact: true }).fill(fixture.day);
    await page.getByRole("radio", { name: "09:00", exact: true }).check();
    if (!captured) {
      mkdirSync("test-results", { recursive: true });
      await page.screenshot({
        path: path.resolve("test-results/public-booking-step3-desktop.png"),
        fullPage: true,
      });
    }
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    if (!captured) {
      await page.screenshot({
        path: path.resolve("test-results/public-booking-step4-desktop.png"),
        fullPage: true,
      });
      captured = true;
    }
    await page
      .getByLabel("Nombre", { exact: true })
      .fill("Cliente ficticio público");
    await page
      .getByLabel("Teléfono declarado", { exact: true })
      .fill("1144445555");
    await page
      .getByLabel("Instagram", { exact: true })
      .fill("https://www.instagram.com/cliente.ficticio/?hl=es");
    await page.getByRole("checkbox").check();
  }
  try {
    assert.equal(
      (
        await api(
          context,
          f,
          `/availability?staff_id=${f.staff}&service_id=${f.service}&from=${f.day}`,
        )
      ).status,
      503,
    );
    sql("update app.public_booking_runtime set disposable=true;");
    checkpoint = "response lost after commit";
    await fill(f);
    let observedStatus = 0,
      observedCode = "",
      payloadShape = "";
    let resolveIntercept;
    const intercepted = new Promise((resolve) => {
      resolveIntercept = resolve;
    });
    await page.route(
      `**/api/v1/public/${f.slug}/appointments`,
      async (route) => {
        try {
          const dto = route.request().postDataJSON();
          payloadShape = JSON.stringify({
            name:
              typeof dto.customer?.full_name === "string" &&
              dto.customer.full_name.length > 0,
            phone:
              typeof dto.customer?.phone_raw === "string" &&
              dto.customer.phone_raw.length > 0,
            instagram_plain:
              dto.customer?.instagram_handle === "cliente.ficticio",
            quote: typeof dto.quote_id === "string",
            notice: typeof dto.privacy_policy_version === "string",
          });
          const r = await route.fetch();
          observedStatus = r.status();
          if (observedStatus === 201) await route.abort();
          else {
            const safe = await r.json();
            observedCode = /^[A-Z_]+$/.test(safe.code ?? "")
              ? safe.code
              : "UNCLASSIFIED";
            await route.fulfill({ response: r });
          }
        } catch {
          observedCode = "INTERCEPTION_FAILED";
          await route.abort();
        } finally {
          resolveIntercept();
        }
      },
      { times: 1 },
    );
    await page
      .getByRole("button", { name: "Confirmar reserva de prueba", exact: true })
      .click();
    await intercepted;
    assert.match(payloadShape, /"instagram_plain":true/);
    assert.equal(
      observedStatus,
      201,
      `Create failed: ${observedStatus}/${observedCode}; field-presence flags ${payloadShape}`,
    );
    await expect(
      page.getByRole("button", {
        name: "Reintentar confirmación",
        exact: true,
      }),
    ).toBeEnabled();
    assert.equal(
      sql(
        `select count(*) from public.appointments where business_id='${f.b}'`,
      ),
      "1",
    );
    await page
      .getByRole("button", { name: "Reintentar confirmación", exact: true })
      .click();
    const link = page.getByRole("link", {
      name: "Abrir y guardar mi enlace de gestión",
      exact: true,
    });
    await expect(link).toBeVisible();
    // The draft keeps the phone after the form is locked by a lost response.
    const whatsapp = await page
      .getByRole("link", { name: "Enviarme el enlace por WhatsApp" })
      .getAttribute("href");
    assert.ok(
      new URL(whatsapp).searchParams
        .get("text")
        .endsWith(await link.evaluate((node) => node.href)),
      "The WhatsApp message must carry the complete management link",
    );
    const manageLink = await link.getAttribute("href"),
      id = sql(`select id from public.appointments where business_id='${f.b}'`);
    assert.equal(
      sql(
        `select count(*) from public.customers where business_id='${f.b}' and source='public_booking'`,
      ),
      "1",
    );
    assert.equal(
      sql(
        `select count(*) from public.appointment_events where appointment_id='${id}'`,
      ),
      "1",
    );
    assert.equal(
      sql(
        `select count(*) from app.appointment_outbox where appointment_id='${id}'`,
      ),
      "1",
    );
    const cookies = await context.cookies(endpoint(f) + "/appointments");
    assert.ok(
      cookies.some(
        (c) =>
          c.name.startsWith("merivo_attempt_") &&
          c.httpOnly &&
          c.sameSite === "Lax",
      ),
    );
    await link.click();
    await expect(
      page.getByRole("heading", { name: "Gestioná tu reserva.", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Corte público de prueba · Profesional público de prueba",
        { exact: true },
      ),
    ).toBeVisible();
    assert.equal(new URL(page.url()).hash, "");
    assert.ok(
      !(await page
        .locator("body")
        .innerText()
        .then((t) => t.includes("PRIVATE-NOTES") || t.includes("1144445555"))),
    );
    checkpoint = "self management";
    await page
      .getByLabel("Nueva fecha pública", { exact: true })
      .fill(f.nextDay);
    await page
      .getByRole("button", { name: "Buscar nuevo horario", exact: true })
      .click();
    await page
      .getByRole("group", { name: "Nuevo horario público", exact: true })
      .getByRole("radio", { name: "11:00", exact: true })
      .check();
    await page
      .getByRole("button", { name: "Confirmar cambio de horario", exact: true })
      .click();
    await expect(page.getByRole("status")).toHaveText("Turno reprogramado.");
    assert.equal(
      sql(`select version from public.appointments where id='${id}'`),
      "2",
    );
    mkdirSync("test-results", { recursive: true });
    await page.screenshot({
      path: path.resolve("test-results/public-management-desktop.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.resolve("test-results/public-management-mobile.png"),
      fullPage: true,
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    await page
      .getByRole("button", { name: "Cancelar mi turno", exact: true })
      .click();
    await page
      .getByRole("button", {
        name: "Confirmar cancelación pública",
        exact: true,
      })
      .click();
    await expect(page.getByRole("status")).toHaveText(
      "Turno cancelado. Se liberó el horario.",
    );
    assert.equal(
      sql(
        `select count(*) from app.appointment_occupancy where appointment_id='${id}' and released_at is null`,
      ),
      "0",
    );
    assert.equal(
      sql(
        `select count(*) from public.appointment_events where appointment_id='${id}'`,
      ),
      "3",
    );
    const lost = await browser.newContext(),
      lostPage = await lost.newPage();
    await lostPage.goto(`${origin}/b/${f.slug}/r/${id}`);
    await expect(lostPage.getByRole("status")).toContainText(
      "No encontramos un acceso válido",
    );
    await lostPage.goto(origin + manageLink);
    await expect(lostPage.getByText(/min · Cancelado/)).toBeVisible();
    await lost.close();
    checkpoint = "response lost before commit";
    const second = publicBookingFixture(sql, users[0].id);
    await fill(second);
    await page.route(
      `**/api/v1/public/${second.slug}/appointments`,
      (route) => route.abort(),
      { times: 1 },
    );
    await page
      .getByRole("button", { name: "Confirmar reserva de prueba", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Reintentar confirmación",
        exact: true,
      }),
    ).toBeEnabled();
    assert.equal(
      sql(
        `select count(*) from public.appointments where business_id='${second.b}'`,
      ),
      "0",
    );
    await page
      .getByRole("button", { name: "Reintentar confirmación", exact: true })
      .click();
    await expect(
      page.getByRole("link", {
        name: "Abrir y guardar mi enlace de gestión",
        exact: true,
      }),
    ).toBeVisible();
    assert.equal(
      sql(
        `select count(*) from public.appointments where business_id='${second.b}'`,
      ),
      "1",
    );
    checkpoint = "Session team portraits";
    {
      const shop = publicBookingFixture(sql, users[0].id);
      const slug = "session-prueba-703f3e93-e81";
      sql(
        `update public.businesses set slug='${slug}',name='Session Barber Studio' where id='${shop.b}';
        update public.staff_members set display_name='Alexander' where id='${shop.staff}';
        with team as (insert into public.staff_members(id,business_id,display_name)
          select gen_random_uuid(),'${shop.b}',n from unnest(array['Lautaro','Lucas','Miqueas']) n returning id)
        insert into public.staff_services(business_id,staff_member_id,service_id) select '${shop.b}',id,'${shop.service}' from team;`,
      );
      for (const [name, width] of [
        ["desktop", 1280],
        ["mobile", 360],
      ]) {
        const view = await browser.newContext({
            viewport: { width, height: 800 },
          }),
          home = await view.newPage();
        await home.goto(`${origin}/b/${slug}`);
        for (const barber of ["Alexander", "Lautaro", "Lucas", "Miqueas"]) {
          const photo = home.getByRole("img", { name: `Foto de ${barber}` });
          await photo.scrollIntoViewIfNeeded();
          await expect(photo).toHaveJSProperty("naturalWidth", 800);
        }
        await home.screenshot({
          path: path.resolve(`test-results/session-team-${name}.png`),
          fullPage: true,
        });
        await home
          .getByRole("button", { name: "Comenzar reserva de prueba" })
          .click();
        await expect(home.locator("img.choice-avatar")).toHaveCount(4);
        await home.locator("#reservar").screenshot({
          path: path.resolve(`test-results/session-step1-${name}.png`),
        });
        await view.close();
      }
    }
    checkpoint = "guided booking at 360px";
    {
      const narrowFixture = publicBookingFixture(sql, users[0].id),
        narrow = await browser.newContext({
          viewport: { width: 360, height: 780 },
          isMobile: true,
          hasTouch: true,
        }),
        phone = await narrow.newPage();
      phone.on("pageerror", () => errors++);
      const noHorizontalScroll = async () =>
        assert.ok(
          await phone.evaluate(
            () =>
              document.documentElement.scrollWidth <=
              document.documentElement.clientWidth,
          ),
          "Horizontal scroll at 360px",
        );
      await phone.goto(`${origin}/b/${narrowFixture.slug}`);
      await noHorizontalScroll();
      await phone.screenshot({
        path: path.resolve("test-results/public-home-mobile.png"),
        fullPage: true,
      });
      // The team section only presents people: booking starts at the top.
      await expect(
        phone.getByRole("heading", { name: "Conocé a los barberos" }),
      ).toBeVisible();
      await expect(
        phone.getByRole("button", { name: /^Reservar/ }),
      ).toHaveCount(0);
      await phone
        .getByRole("button", {
          name: "Comenzar reserva de prueba",
          exact: true,
        })
        .click();
      await phone
        .locator(`input[name="staff"][value="${narrowFixture.staff}"]`)
        .check();
      await phone
        .locator(`input[name="service"][value="${narrowFixture.service}"]`)
        .check();
      await expect(
        phone.getByRole("button", { name: /Día y hora/ }),
      ).toHaveAttribute("aria-current", "step");
      await phone
        .getByLabel("Fecha pública", { exact: true })
        .fill(narrowFixture.day);
      const slot = phone.getByRole("radio", { name: "09:00", exact: true });
      await expect(slot).toBeVisible();
      await noHorizontalScroll();
      // Touch targets of the guided flow keep at least 44px of height.
      for (const selector of [".day-chip", ".slot-chip", ".icon-button"]) {
        const box = await phone.locator(selector).first().boundingBox();
        assert.ok(box && box.height >= 44, `${selector} below 44px`);
      }
      await phone.screenshot({
        path: path.resolve("test-results/public-booking-step3-mobile.png"),
        fullPage: true,
      });
      await slot.check();
      await phone
        .getByRole("button", { name: "Continuar", exact: true })
        .click();
      await expect(phone.getByLabel("Nombre", { exact: true })).toBeVisible();
      await noHorizontalScroll();
      await phone.screenshot({
        path: path.resolve("test-results/public-booking-step4-mobile.png"),
        fullPage: true,
      });
      await narrow.close();
    }
    checkpoint = "persistent shared quota and origin";
    const quotaFixture = publicBookingFixture(sql, users[0].id),
      other = await browser.newContext();
    assert.equal(
      (
        await api(
          other,
          quotaFixture,
          "/attempts",
          { id: randomUUID() },
          { Origin: "https://untrusted.example" },
        )
      ).status,
      403,
    );
    for (let n = 0; n < 11; n++) {
      const r = await api(
        n % 2 ? other : context,
        quotaFixture,
        "/attempts",
        { id: randomUUID() },
        { "X-Forwarded-For": `192.0.2.${n + 1}` },
      );
      assert.equal(r.status, n < 10 ? 201 : 429);
    }
    await other.close();
    assert.equal(errors, 0);
    console.log(
      "Public booking E2E PASS: response lost before/after commit and authorized recovery, one customer/effect, HttpOnly cookie, fragment exchange/clear, self reschedule/cancel, lost-cookie denial, original-link recovery, shared persistent quota despite spoofed forwarding, origin checks and mobile.",
    );
  } catch (error) {
    throw Error(
      `Public booking ${checkpoint}: ${error.message.split("\n")[0]}`,
    );
  } finally {
    await context.close();
  }
}
