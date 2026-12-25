import { test, expect, Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
test("mobile guest account gate, keyboard registration, field limits and Escape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/account");
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByText("Deactivate account")).toHaveCount(0);
  await page.goto("/");
  await page.getByLabel("Toggle navigation").click();
  await button(page, "Sign in").press("Enter");
  await button(page, "Create an account").press("Enter");
  await page.getByLabel("Email").fill("sample@example.com");
  await page.getByLabel("Password").fill("short");
  await page.getByLabel("Display name").fill("   ");
  await page.getByLabel(/^Bio/).fill("a".repeat(161));
  await expect(page.getByLabel(/^Bio/)).toHaveValue("a".repeat(160));
  await button(page, "Create account").press("Enter");
  await expect(
    page.getByText(/Use at least 10 characters and no more/),
  ).toBeVisible();
  await page.getByLabel("Password").fill(randomUUID());
  await button(page, "Create account").press("Enter");
  await expect(page.getByText(/Enter a display name/)).toBeVisible();
  expect(
    await page
      .getByRole("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("a protected request returning 401 clears the settings form and prompts for sign-in", async ({
  page,
}) => {
  const id = randomUUID();
  await page.route("**/api/session", (r) =>
    r.fulfill({ json: { id, expiresAt: Date.now() + 60000 } }),
  );
  await page.route("**/api/auth/status", (r) =>
    r.fulfill({ json: { verified: true, email: "expired@example.org" } }),
  );
  await page.route("**/api/users/" + id, (r) =>
    r.fulfill({
      json: { id, displayName: "Expired user", bio: "Existing bio" },
    }),
  );
  await page.route("**/api/users/me", (r) =>
    r.fulfill({ status: 401, json: { message: "Session expired" } }),
  );
  await page.goto("/account");
  await button(page, "Save changes").click();
  await expect(page.getByText(/Your session expired/)).toBeVisible();
  await expect(page.getByLabel("Display name")).toHaveCount(0);
  await expect(page.getByLabel("Password")).toHaveValue("");
});
test("registration, profile privacy, duplicate email, login, sign-out and deactivation", async ({
  page,
  request,
  context,
}) => {
  test.skip(
    process.env.LOCAL_INTEGRATION !== "1",
    "Requires disposable backend",
  );
  test.setTimeout(60000);
  const email = randomUUID() + "@example.com",
    password = randomUUID();
  await page.goto("/");
  await button(page, "Sign in").click();
  async function register() {
    await button(page, "Create an account").click();
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByLabel("Display name").fill("Aneeq Test");
    await page.getByLabel(/^Bio/).fill("Learning React");
    await button(page, "Create account").click();
  }
  await register();
  await expect(page.getByText("Welcome back, Aneeq")).toBeVisible();
  const cookies = await context.cookies();
  expect(cookies.find((c) => c.name === "skillloop_session")?.httpOnly).toBe(
    true,
  );
  await page.getByLabel("Account settings").click();
  await page.getByLabel("Display name").fill("  ");
  await button(page, "Save changes").click();
  await expect(page.getByText(/Enter a display name/)).toBeVisible();
  await page.getByLabel("Display name").fill("Alex Example");
  await page.getByLabel(/^Bio/).fill("Weekend teacher");
  await button(page, "Save changes").click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  const profile = await page
    .getByRole("link", { name: "Public profile" })
    .getAttribute("href");
  const id = profile!.split("/").pop();
  for (const status of ["draft", "published"]) {
    const response = await page.request.post("/api/listings", {
      headers: { Origin: "http://127.0.0.1:3100" },
      data: {
        title: "Lesson " + status,
        type: "offer",
        category: "Art",
        description: "A lesson",
        status,
        tags: ["drawing"],
      },
    });
    expect(response.ok()).toBeTruthy();
  }
  const second = await context.newPage();
  await second.goto("/account");
  await expect(second.getByLabel("Display name")).toHaveValue("Alex Example");
  await button(page, "Sign out").click();
  await expect(second.getByLabel("Email")).toBeVisible();
  await expect(second.getByLabel("Display name")).toHaveCount(0);
  await second.close();
  await expect(
    page.getByRole("heading", { name: "Learn a skill. Share yours." }),
  ).toBeVisible();
  await expect(page.locator(".stats, .avatar, .match-card")).toHaveCount(0);
  expect(
    (await context.cookies()).some((c) => c.name === "skillloop_session"),
  ).toBe(false);
  expect(
    (
      await request.patch("/api/users/me", {
        headers: { Origin: "http://127.0.0.1:3100" },
        data: { displayName: "Guest" },
      })
    ).status(),
  ).toBe(401);
  const publicData = await (await request.get("/api/users/" + id)).json();
  expect(Object.keys(publicData).sort()).toEqual([
    "bio",
    "completedTrades",
    "displayName",
    "id",
    "listings",
    "totalTrades",
    "trust",
  ]);
  await page.goto(profile!);
  await expect(page.getByText("Alex Example")).toBeVisible();
  await expect(page.getByText("Weekend teacher")).toBeVisible();
  await expect(page.getByText("Lesson published")).toBeVisible();
  await expect(page.getByText("Lesson draft")).toHaveCount(0);
  await expect(page.getByText(email)).toHaveCount(0);
  await page.goto("/account");
  await register();
  await expect(page.getByText(/email is unavailable/)).toBeVisible();
  await button(page, "Already a member? Sign in").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(randomUUID());
  await button(page, "Sign in").click();
  await expect(page.getByText(/Check your email and password/)).toBeVisible();
  await page.getByLabel("Password").fill(password);
  await button(page, "Sign in").click();
  await button(page, "Deactivate account").click();
  await button(page, "Cancel").click();
  await button(page, "Deactivate account").click();
  await button(page, "Confirm deactivation").click();
  await expect(
    page.getByRole("heading", { name: "Learn a skill. Share yours." }),
  ).toBeVisible();
  await expect(page.locator(".stats, .avatar, .match-card")).toHaveCount(0);
  expect(
    (await context.cookies()).some((c) => c.name === "skillloop_session"),
  ).toBe(false);
  expect((await request.get("/api/users/" + id)).status()).toBe(404);
  expect(
    (
      await request.post("/api/login", {
        headers: { Origin: "http://127.0.0.1:3100" },
        data: { email, password },
      })
    ).status(),
  ).toBe(401);
});
