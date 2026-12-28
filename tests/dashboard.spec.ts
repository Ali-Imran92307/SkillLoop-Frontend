import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { verifyMember } from "./verifyMember";
test("guests search public listings without assuming a member identity", async ({
  page,
}) => {
  let term: string | null = null;
  await page.route("**/api/listings?*", (route) => {
    term = new URL(route.request().url()).searchParams.get("keyword");
    return route.fulfill({ json: [] });
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Learn a skill. Share yours." }),
  ).toBeVisible();
  await expect(page.locator(".avatar, .stats, .ring, .match-card")).toHaveCount(
    0,
  );
  await expect(
    page.getByText(
      /Welcome back|Ali Imran|trust score|completed trades|direct vouchers|Top matches/i,
    ),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Trust network" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  const search = page.getByRole("searchbox", {
    name: "Search public skill listings",
  });
  await search.fill("Guitar");
  await search.press("Enter");
  await expect(page.getByLabel("Keyword")).toHaveValue("Guitar");
  await expect(page.getByText(/No listings found/)).toBeVisible();
  expect(term).toBe("Guitar");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByLabel("Keyword")).toHaveValue("");
  await expect.poll(() => term).toBeNull();
});
test("session expiry clears the personal dashboard and closes back to the guest page", async ({
  page,
}) => {
  const id = randomUUID();
  await page.route(
    "**/api/session",
    (r) =>
      r.fulfill({
        json: {
          id,
          expiresAt: Date.now() + 60000,
          trust: {
            score: 72,
            directVouchers: [],
            path: [id],
            completedTrades: 3,
          },
        },
      }),
    { times: 1 },
  );
  await page.route("**/api/users/" + id, (r) =>
    r.fulfill({ json: { id, displayName: "Test Member" } }),
  );
  await page.route("**/api/matches", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/live", (r) =>
    r.fulfill({ contentType: "text/event-stream", body: "" }),
  );
  await page.route("**/api/notifications/unread", (r) =>
    r.fulfill({ json: { unread: 0 } }),
  );
  await page.route("**/api/community/**", (r) =>
    r.fulfill({ status: 503, json: { message: "Unavailable" } }),
  );
  await page.goto("/");
  await expect(page.getByText("Welcome back, Test")).toBeVisible();
  await expect(page.locator(".ring b")).toHaveText("72");
  await page.evaluate(() => window.dispatchEvent(new Event("session-expired")));
  await expect(page.getByText(/Your session expired/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "Learn a skill. Share yours." }),
  ).toBeVisible();
  await expect(page.locator(".stats, .match-card, .avatar")).toHaveCount(0);
});
test("opt-in demo, trade review and network", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try demo" }).click();
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(page.getByText(/Welcome back|Your trust score/)).toHaveCount(0);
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
  await page.getByRole("button", { name: "Exit demo" }).click();
  await expect(page.getByRole("button", { name: "Try demo" })).toBeVisible();
  await expect(page.locator(".stats,.match-card")).toHaveCount(0);
});
test("mobile menu and empty results", async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Learn a skill. Share yours." }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("mobile.png") });
  await page.getByRole("button", { name: "Try demo" }).click();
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
  await expect(
    page.getByRole("heading", { name: "Learn a skill. Share yours." }),
  ).toBeVisible();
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
  await expect(page.getByText("Your trust score")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try demo" })).toHaveCount(0);
  await page.getByRole("button", { name: /Partner/ }).click();
  await expect(page.getByText(/No directed trust/)).toBeVisible();
  await page.getByText("Dashboard", { exact: true }).click();
  await page.getByText("Propose trade").first().click();
  await expect(
    page.getByText("Verify your email before starting a trade."),
  ).toBeVisible();
  await expect(page.getByText("Send proposal")).toHaveCount(0);
  await verifyMember(request, email);
  await page.keyboard.press("Escape");
  await page.getByText("Propose trade").first().click();
  await page.getByText("Send proposal").click();
  await expect(page.getByRole("status")).toContainText("Proposal sent");
  await page.getByText("Sign out").click();
  await expect(
    page.getByRole("heading", { name: "Learn a skill. Share yours." }),
  ).toBeVisible();
  await expect(page.locator(".stats, .avatar, .match-card")).toHaveCount(0);
  await expect(page.getByText(/Welcome back/)).toHaveCount(0);
});
