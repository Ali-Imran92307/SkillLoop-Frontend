import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("Mapbox live search, meetup picker and public marker", async ({
  page,
  request,
}) => {
  test.skip(
    process.env.LOCAL_INTEGRATION !== "1" || process.env.MAPBOX_LIVE !== "1",
    "Requires a disposable API, WebGL and a configured public Mapbox token",
  );
  test.setTimeout(90000);
  const email = randomUUID() + "@example.com",
    password = randomUUID();
  const register = await request.post(
    "http://127.0.0.1:3000/api/auth/register",
    { data: { email, password, displayName: "Map tester" } },
  );
  expect(register.ok()).toBeTruthy();
  const login = await page.request.post("/api/login", {
    headers: { Origin: "http://127.0.0.1:3100" },
    data: { email, password },
  });
  expect(login.ok()).toBeTruthy();
  await page.goto("/");
  await page.getByRole("button", { name: "Listings", exact: true }).click();
  await page.getByRole("button", { name: "New listing" }).click();
  const dialog = page.getByRole("dialog");
  const name = "Map check " + randomUUID().slice(0, 6);
  await dialog.getByLabel("Title").fill(name);
  await dialog.getByLabel("Category").fill("Art");
  await dialog.getByLabel("Description").fill("Test");
  await dialog.getByLabel("Area").fill("Islamabad");
  const lookup = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/listings/lookup" &&
      r.request().method() === "POST",
  );
  await dialog.getByText("Find area").click();
  const response = await lookup;
  expect(response.ok()).toBeTruthy();
  expect((await response.json())[0].label).toMatch(/Islamabad/i);
  await dialog
    .getByRole("button", { name: /Islamabad/i })
    .first()
    .click({ timeout: 13000 });
  const canvas = dialog.locator(".mapboxgl-canvas");
  await expect(canvas).toBeVisible({ timeout: 15000 });
  await canvas.click({ position: { x: 110, y: 110 } });
  await expect(dialog.getByText("Selected meetup")).toBeVisible();
  await dialog.getByText("Publish", { exact: true }).click();
  await expect(page.getByText("Listing published.")).toBeVisible();
  await page.getByRole("button", { name: "Browse" }).click();
  await page.getByLabel("Keyword").fill(name);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const tiles = page.waitForResponse(
    (res) =>
      new URL(res.url()).hostname.endsWith("mapbox.com") &&
      res.ok() &&
      res.url().includes(".pbf"),
    { timeout: 25000 },
  );
  await page.getByRole("button", { name: "Show map" }).click();
  await tiles;
  const marker = page.getByLabel("Open listing " + name);
  await expect(marker).toBeVisible();
  await marker.click();
  await expect(dialog.getByText(name)).toBeVisible();
});
