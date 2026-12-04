import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { privateReviewFixture } from "./private-review-fixture.mjs";
export async function runPrivateReviewBrowser({
  browser,
  origin,
  sql,
  users,
  jar,
}) {
  const f = privateReviewFixture(sql, users[0].id);
  sql(
    `insert into public.business_members(business_id,user_id,role) values('${f.b}','${users[1].id}','admin'),('${f.b}','${users[2].id}','barber');update app.public_booking_runtime set disposable=true;`,
  );
  const customer = await browser.newContext({
      viewport: { width: 390, height: 844 },
    }),
    other = await browser.newContext();
  const admin = await browser.newContext({
    viewport: { width: 1280, height: 1000 },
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
  const page = await customer.newPage();
  let errors = 0,
    checkpoint = "future eligibility";
  page.on("pageerror", () => errors++);
  const base = `${origin}/api/v1/public/${f.slug}`;
  async function call(context, path, body, headers = {}) {
    const response = await context.request.fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { Origin: origin, "X-Merivo-Public": "1", ...headers },
      ...(body === undefined ? {} : { data: body }),
    });
    return { status: response.status(), data: await response.json() };
  }
  async function command(n, body, key = randomUUID()) {
    const challenge = await call(customer, "/challenge", {
      purpose: "review",
      resource: f.appointments[n],
    });
    assert.equal(challenge.status, 200);
    return call(customer, `/manage/${f.appointments[n]}/review`, body, {
      "Idempotency-Key": key,
      "If-Match": '"1"',
      "X-Merivo-Challenge": challenge.data.challenge,
    });
  }
  try {
    await page.goto(
      `${origin}/b/${f.slug}/r/${f.appointments[4]}#t=${f.tokens[4]}`,
    );
    await expect(
      page.getByText(/Podrás dejar tu reseña después/),
    ).toBeVisible();
    await expect(page.getByLabel("Estrellas de la reseña")).toHaveCount(0);
    assert.equal((await command(4, { rating: 5 })).status, 409);
    checkpoint = "private submit and lost response";
    await page.goto(
      `${origin}/b/${f.slug}/r/${f.appointments[0]}#t=${f.tokens[0]}`,
    );
    await expect(page.getByLabel("Estrellas de la reseña")).toBeVisible();
    await expect(page).not.toHaveURL(/#t=/);
    const comment =
      "<script>window.__review_xss = true</script>\nMuy buen trato";
    await page.getByLabel("Estrellas de la reseña").selectOption("4");
    await page.getByLabel("Comentario de la reseña").fill(comment);
    let lost = false;
    await page.route(`**/manage/${f.appointments[0]}/review`, async (route) => {
      if (!lost && route.request().method() === "POST") {
        lost = true;
        const response = await route.fetch();
        assert.equal(response.status(), 200);
        await route.abort("connectionreset");
      } else await route.continue();
    });
    await page
      .getByRole("button", { name: "Enviar reseña privada", exact: true })
      .click();
    await expect(page.getByLabel("Estado de la reseña")).toContainText(
      "Volvé a intentar",
    );
    await page
      .getByRole("button", { name: "Enviar reseña privada", exact: true })
      .click();
    await expect(
      page.getByText("Ya enviaste una reseña para este turno.", {
        exact: true,
      }),
    ).toBeVisible();
    assert.equal(
      sql(
        `select count(*) from app.appointment_reviews where appointment_id='${f.appointments[0]}'`,
      ),
      "1",
    );
    assert.equal(
      sql(
        `select count(*) from public.audit_logs where action='review.submitted' and business_id='${f.b}'`,
      ),
      "1",
    );
    const status = await call(customer, `/manage/${f.appointments[0]}/review`);
    assert.deepEqual(Object.keys(status.data).sort(), [
      "can_submit",
      "submitted",
    ]);
    assert.equal(
      (await call(other, `/manage/${f.appointments[0]}/review`)).status,
      404,
    );
    const publicDetail = await call(customer, `/manage/${f.appointments[0]}`);
    assert.ok(
      !Object.hasOwn(publicDetail.data, "rating") &&
        !Object.hasOwn(publicDetail.data, "comment"),
    );
    checkpoint = "administration only and escaped text";
    const inbox = await admin.newPage();
    inbox.on("pageerror", () => errors++);
    await inbox.goto(`${origin}/app/${f.b}`);
    await inbox.getByRole("link", { name: /Reseñas privadas/ }).click();
    await expect(
      inbox.getByRole("heading", { name: "Reseñas privadas." }),
    ).toBeVisible();
    await expect(inbox.getByLabel("4 de 5 estrellas")).toBeVisible();
    await expect(inbox.locator(".review-comment")).toContainText(
      "Muy buen trato",
    );
    assert.equal(await inbox.evaluate(() => window.__review_xss), undefined);
    const denied = await fetch(`${origin}/api/v1/businesses/${f.b}/reviews`, {
      headers: { Authorization: `Bearer ${users[2].token}` },
    });
    assert.equal(denied.status, 403);
    const unauthorized = await other.request.get(
      `${origin}/app/${f.b}/resenas`,
    );
    assert.ok(unauthorized.url().includes("/login"));
    mkdirSync("test-results/private-reviews", { recursive: true });
    await inbox.screenshot({
      path: "test-results/private-reviews/admin-desktop.png",
      fullPage: true,
    });
    await inbox.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await inbox.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await inbox.screenshot({
      path: "test-results/private-reviews/admin-mobile.png",
      fullPage: true,
    });
    await page.screenshot({
      path: "test-results/private-reviews/customer-mobile.png",
      fullPage: true,
    });
    assert.equal(errors, 0);
    console.log(
      "Private review HTTP/E2E PASS: post-end only, one review after lost response/replay, cookie authority, admin-only inbox, escaped comment and mobile layout.",
    );
  } catch {
    throw Error(
      `Private review ${checkpoint} failed (details suppressed to protect capabilities).`,
    );
  } finally {
    await customer.close();
    await other.close();
    await admin.close();
  }
}
