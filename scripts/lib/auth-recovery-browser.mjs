import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { expect } from "@playwright/test";

// This capability stays inside the disposable Node harness, never in the app env.
export function createRecoveryHarness({ auth, call, jwtSecret, sql }) {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const payload = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ role: "service_role", exp: Math.floor(Date.now() / 1000) + 1800 })}`;
  const admin = `${payload}.${createHmac("sha256", jwtSecret).update(payload).digest("base64url")}`;
  const fixtures = new Set();
  return {
    async create(withMfa) {
      const email = `recovery-${randomUUID()}@example.test`,
        password = randomBytes(24).toString("base64url");
      const signup = await call(auth, "/signup", { email, password });
      assert.equal(signup.status, 200, "Disposable recovery fixture signup");
      const login = await call(auth, "/token?grant_type=password", {
        email,
        password,
      });
      assert.equal(login.status, 200, "Disposable recovery fixture login");
      const fixture = { email, password, id: login.data.user.id };
      fixtures.add(fixture.id);
      if (withMfa) {
        const factor = await call(
          auth,
          "/factors",
          { factor_type: "totp", friendly_name: "Recovery test only" },
          login.data.access_token,
        );
        assert.equal(factor.status, 200, "Recovery fixture factor enrollment");
        fixture.secret = factor.data.totp.secret;
        fixture.enrolledStep = Math.floor(Date.now() / 30000);
        const challenge = await call(
          auth,
          `/factors/${factor.data.id}/challenge`,
          {},
          login.data.access_token,
        );
        const verified = await call(
          auth,
          `/factors/${factor.data.id}/verify`,
          { challenge_id: challenge.data.id, code: this.totp(fixture.secret) },
          login.data.access_token,
        );
        assert.equal(
          verified.status,
          200,
          "Recovery fixture factor verification",
        );
      }
      return fixture;
    },
    async issue(fixture, expired = false) {
      assert.ok(
        fixtures.has(fixture.id),
        "Only newly created recovery fixtures permitted",
      );
      const result = await call(
        auth,
        "/admin/generate_link",
        { type: "recovery", email: fixture.email },
        admin,
      );
      assert.equal(result.status, 200, "Disposable recovery OTP issuance");
      const code = result.data.email_otp;
      assert.match(code, /^\d{6}$/, "Recovery OTP contract is six digits");
      if (expired)
        sql(
          `update auth.users set recovery_sent_at=now()-interval '2 hours' where id='${fixture.id}';`,
        );
      return code;
    },
    async passwordWorks(fixture, password) {
      const result = await call(auth, "/token?grant_type=password", {
        email: fixture.email,
        password,
      });
      return result.status === 200;
    },
    totp(secret) {
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
      const bits = [...secret]
        .map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0"))
        .join("");
      const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
      const counter = Buffer.alloc(8);
      counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
      const hash = createHmac("sha1", key).update(counter).digest();
      return ((hash.readUInt32BE(hash.at(-1) & 15) & 0x7fffffff) % 1000000)
        .toString()
        .padStart(6, "0");
    },
  };
}

export async function runAuthRecoveryBrowser({ browser, origin, harness }) {
  for (const withMfa of [false, true]) {
    let checkpoint = "create fixture";
    const fixture = await harness.create(withMfa);
    const context = await browser.newContext({
      viewport: { width: withMfa ? 390 : 1280, height: 900 },
    });
    const page = await context.newPage();
    let errors = 0;
    page.on("pageerror", () => errors++);
    const verify = async (code) => {
      const form = page.getByRole("form", { name: "Verificar recuperación" });
      await form.getByLabel("Email al que llegó el código").fill(fixture.email);
      await form.getByLabel("Código de recuperación").fill(code);
      await form
        .getByRole("button", { name: "Confirmar código", exact: true })
        .click();
    };
    try {
      await page.goto(`${origin}/login`);
      await page.getByRole("link", { name: "Olvidé mi contraseña" }).click();
      await expect(page).toHaveURL(`${origin}/auth/recuperar`);
      await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
        "content",
        "no-referrer",
      );
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      );
      const expired = await harness.issue(fixture, true);
      checkpoint = "reject expired OTP";
      await verify(expired);
      await expect(page.getByRole("status")).toContainText("venció");
      const code = await harness.issue(fixture);
      checkpoint = "verify valid OTP";
      await verify(code);
      await expect(page).toHaveURL(`${origin}/seguridad?recovery=1`);
      const passwordInput = page.getByLabel("Nueva contraseña", {
        exact: true,
      });
      if (withMfa) {
        checkpoint = "require existing MFA";
        await expect(passwordInput).toBeDisabled();
        // Avoid reusing the time step consumed during this fixture's enrollment.
        while (Math.floor(Date.now() / 30000) <= fixture.enrolledStep)
          await new Promise((resolve) => setTimeout(resolve, 500));
        await page
          .getByLabel("Código de 6 dígitos", { exact: true })
          .fill(harness.totp(fixture.secret));
        await page
          .getByRole("button", { name: "Verificar y continuar", exact: true })
          .click();
        await expect(
          page.getByText("Segundo factor verificado para esta sesión.", {
            exact: true,
          }),
        ).toBeVisible();
        await expect(page).toHaveURL(`${origin}/seguridad?recovery=1`);
      }
      await expect(passwordInput).toBeEnabled();
      checkpoint = "change fixture password";
      const replacement = randomBytes(24).toString("base64url");
      await passwordInput.fill(replacement);
      await page
        .getByRole("button", { name: "Actualizar contraseña", exact: true })
        .click();
      await expect(page.getByRole("status")).toHaveText(
        "Contraseña actualizada.",
      );
      assert.equal(
        await harness.passwordWorks(fixture, fixture.password),
        false,
        "Old fixture password rejected",
      );
      assert.equal(
        await harness.passwordWorks(fixture, replacement),
        true,
        "New fixture password accepted",
      );
      await page.goto(`${origin}/auth/recuperar`);
      checkpoint = "reject reused OTP";
      await verify(code);
      await expect(page.getByRole("status")).toContainText("venció");
      assert.equal(errors, 0, "Recovery browser has no page errors");
    } catch {
      const feedback = (await page.getByRole("status").allTextContents()).join(
        " ",
      );
      throw new Error(
        `Recovery fixture (${withMfa ? "MFA" : "password"}) failed at ${checkpoint}; feedback flags: expired=${feedback.includes("venció")}, verifyFailure=${feedback.includes("verificar")}, unavailable=${feedback.includes("disponible")}, success=${feedback.includes("actualizada")}; securityPage=${page.url().includes("/seguridad")}`,
      );
    } finally {
      await context.close();
    }
  }
  console.log(
    "Recovery UI/Auth PASS: independent fictitious accounts; expired/reused OTP rejected, email verified, password replaced, existing TOTP required and preserved, desktop/mobile; no real emails or owner changes.",
  );
}
