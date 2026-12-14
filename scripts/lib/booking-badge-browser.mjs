import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import {
  installBookingBadge,
  buttonCenterIsReachable,
} from "./booking-badge-fixture.mjs";

export async function runBookingBadgeBrowser({ page, origin, slug, day }) {
  mkdirSync("test-results", { recursive: true });
  for (const viewport of [
    { width: 354, height: 901 },
    { width: 390, height: 844 },
    { width: 1280, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(`${origin}/b/${slug}`);
    await page
      .getByRole("button", {
        name: "Reservar Servicio de prueba con Profesional de marca de prueba",
        exact: true,
      })
      .click();
    await page.getByLabel("Fecha pública", { exact: true }).fill(day);
    await page.getByRole("radio", { name: "12:00", exact: true }).check();
    await installBookingBadge(page);
    await page
      .locator(".week-nav")
      .evaluate((el) => el.scrollIntoView({ block: "start" }));
    const next = page.getByRole("button", { name: "Continuar", exact: true });
    assert.equal((await buttonCenterIsReachable(next)).reachable, true);
    await page.screenshot({
      path: `test-results/session-badge-step3-${viewport.width}.png`,
    });
    await next.click();
    await expect(page.getByLabel("Nombre", { exact: true })).toBeVisible();

    const confirm = page.getByRole("button", {
      name: "Confirmar reserva de prueba",
      exact: true,
    });
    await confirm.scrollIntoViewIfNeeded();
    assert.equal((await buttonCenterIsReachable(confirm)).reachable, true);
    let writes = 0;
    const observe = (request) => {
      if (
        request.method() === "POST" &&
        request.url().endsWith(`/api/v1/public/${slug}/appointments`)
      )
        writes++;
    };
    page.on("request", observe);
    try {
      // Native required-field validation proves the click reaches the form,
      // without confirming a reservation or submitting any personal details.
      await confirm.click();
      await expect(page.getByLabel("Nombre", { exact: true })).toBeFocused();
      assert.equal(writes, 0);
      await page.screenshot({
        path: `test-results/session-badge-step4-${viewport.width}.png`,
      });
    } finally {
      page.off("request", observe);
    }
    await page.getByRole("button", { name: "Servicio", exact: true }).click();
    await expect(page.getByLabel("Nombre", { exact: true })).toBeHidden();
    await page.getByRole("button", { name: "Barbero", exact: true }).click();
    await expect(
      page.getByRole("group", { name: "¿Con quién te querés atender?" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Día y hora", exact: true })
      .press("Enter");
    await next.press("Enter");
    await expect(page.getByLabel("Nombre", { exact: true })).toBeVisible();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await expect(page.locator("#nl-badge-frame")).toBeVisible();
  }
  console.log(
    "Booking badge UI PASS: 354/390/1280px, normal Continue click, reachable confirmation with native validation and zero booking writes, step navigation, keyboard, visible provider overlay and no horizontal overflow.",
  );
}
