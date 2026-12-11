import { expect, test } from "@playwright/test";

test("password recovery is reachable without a session and keeps platform identity", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("link", { name: "Olvidé mi contraseña", exact: true })
    .click();
  await expect(page).toHaveURL(/\/auth\/recuperar$/);
  await expect(
    page.getByRole("heading", { name: "Recuperá tu contraseña", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("form", { name: "Verificar recuperación" }),
  ).toBeVisible();
  await expect(page.getByText(/no crea una cuenta nueva/)).toBeVisible();
  await expect(
    page.getByText(/vas a necesitar también tu autenticador/),
  ).toBeVisible();
  await expect(page.locator('[data-business-brand="session"]')).toHaveCount(0);
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
    "content",
    "no-referrer",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("link", { name: "← Volver al ingreso", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
});
