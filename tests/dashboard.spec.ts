import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("dashboard, trade review and network", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(3);
  await page.screenshot({
    path: info.outputPath("dashboard.png"),
    fullPage: true,
  });
  await page.getByText("Propose trade").first().click();
  await page.getByText("Simulate proposal").click();
  await expect(page.getByRole("status")).toContainText("Demo complete");
  await page.getByText("View all").click();
  await page.getByLabel("Search matches").fill("Amna");
  await expect(
    page.getByText("No matching request", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText("Propose trade")).toHaveCount(0);
  await page.getByRole("button", { name: /Amna/ }).click();
  await expect(page.getByText(/No directed trust/)).toBeVisible();
  await expect(page.locator(".ring b")).toHaveText("0");
  await page.getByLabel("Member", { exact: true }).selectOption("hamza");
  await expect(page.getByText("You → Sara Ahmed → Hamza Khan")).toBeVisible();
});
test("mobile menu and empty results", async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(page.getByText("Top matches")).toBeVisible();
  await page.screenshot({ path: info.outputPath("mobile.png") });
  await page.getByLabel("Toggle navigation").click();
  await page.getByRole("button", { name: "Matches", exact: true }).click();
  await page.getByLabel("Search matches").fill("unmatched");
  await expect(page.getByText(/No matches found/)).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
test("loading and API failure recover on retry", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(
    "**/api/session",
    async (route) => {
      await gate;
      await route.fulfill({
        status: 503,
        json: { message: "API unavailable" },
      });
    },
    { times: 1 },
  );
  await page.goto("/");
  await expect(page.getByText(/Loading SkillLoop/)).toBeVisible();
  release();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "API unavailable",
  );
  await page.getByText("Retry").click();
  await expect(page.getByText("Top matches")).toBeVisible();
});
test("local API integration with disposable users", async ({
  page,
  request,
}) => {
  test.skip(
    process.env.LOCAL_INTEGRATION !== "1",
    "Requires disposable backend on port 3000",
  );
  const password = randomUUID();
  async function seed(name: string, offer: string, want: string) {
    const email = randomUUID() + "@example.com";
    const post = async (path: string, data: object, token?: string) => {
      const response = await request.post("http://127.0.0.1:3000/api/" + path, {
        data,
        headers: token ? { Authorization: "Bearer " + token } : {},
      });
      expect(response.ok(), path + " " + response.status()).toBeTruthy();
      return response.json();
    };
    await post("auth/register", { email, password, displayName: name });
    const { accessToken } = await post("auth/login", { email, password });
    for (const [type, title] of [
      ["offer", offer],
      ["want", want],
    ])
      await post(
        "listings",
        {
          title,
          type,
          category: "Skills",
          tags: [title],
          description: "Group lesson",
          status: "published",
        },
        accessToken,
      );
    return email;
  }
  const suffix = randomUUID().slice(0, 6);
  const email = await seed("Tester", "JS" + suffix, "Art" + suffix);
  await seed("Partner", "Art" + suffix, "JS" + suffix);
  await page.goto("/");
  await page.getByText("Sign in", { exact: true }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("dialog").getByText("Sign in", { exact: true }).click();
  await expect(page.getByText("Welcome back, Tester")).toBeVisible();
  await page.getByRole("button", { name: /Partner/ }).click();
  await expect(page.getByText(/No directed trust/)).toBeVisible();
  await page.getByText("Dashboard", { exact: true }).click();
  await page.getByText("Propose trade").first().click();
  await page.getByText("Send proposal").click();
  await expect(page.getByRole("status")).toContainText("Proposal sent");
  await page.getByText("Sign out").click();
  await expect(page.getByText("Demo", { exact: true })).toBeVisible();
});
