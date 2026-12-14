// Focused CSS regression: no .env, servers, database or cloud services.
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import {
  installBookingBadge,
  buttonCenterIsReachable,
} from "./lib/booking-badge-fixture.mjs";

const css = readFileSync("src/app/globals.css", "utf8").replace(
  /^@import[^;]+;/gm,
  "",
);
const directory = "test-results/booking-badge-layout";
mkdirSync(directory, { recursive: true });
const results = [];
const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of [
    { width: 354, height: 901 },
    { width: 390, height: 844 },
    { width: 1280, height: 900 },
  ]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    try {
      await page.route("**/*", (route) => route.abort());
      await page.setContent(`<!doctype html><style>${css}</style>
        <style>.test-slot-space{height:1800px}button{height:50px;width:100%}</style>
        <div class="product-shell" data-business-brand="session">
          <main class="product-main"><section class="product-card booking">
            <div class="booking-layout"><form class="booking-form">
              <fieldset class="booking-panel"><legend>Elegí día y horario</legend>
                <div class="test-slot-space">Horarios ficticios</div>
                <button class="booking-next" type="button">Continuar</button>
              </fieldset>
            </form></div>
          </section></main>
        </div>`);
      await installBookingBadge(page);
      await page.evaluate(() => scrollTo(0, 300));
      const button = page.getByRole("button", {
        name: "Continuar",
        exact: true,
      });
      const hit = await buttonCenterIsReachable(button);
      results.push({ viewport, ...hit });
      await page.screenshot({
        path: `${directory}/${viewport.width}.png`,
      });
      assert.equal(
        hit.reachable,
        true,
        `Continue center is intercepted at ${viewport.width}px by ${hit.hitId}`,
      );
      await button.click();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    } finally {
      await context.close();
    }
  }
} catch (error) {
  console.log(error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  writeFileSync(
    `${directory}/result.json`,
    JSON.stringify({ passed: !process.exitCode, results }, null, 2),
  );
  console.log(JSON.stringify({ passed: !process.exitCode, results }));
}
