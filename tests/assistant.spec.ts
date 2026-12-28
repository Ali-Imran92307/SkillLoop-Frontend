import { test, expect, type Page } from "@playwright/test";
const launch = (page: Page) =>
  page.getByRole("button", { name: "Ask SkillLoop", exact: true });
const chat = (page: Page) =>
  page.getByRole("dialog", { name: "Ask SkillLoop" });
const ask = async (page: Page, text: string) => {
  const input = chat(page).getByRole("textbox");
  await input.fill(text);
  await input.press("Enter");
};

for (const width of [375, 768, 1440]) {
  test("Assistant works by keyboard at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 375 ? 760 : 900 });
    if (width === 768)
      await page.addInitScript(() =>
        localStorage.setItem("skillloop-theme", "dark"),
      );
    await page.goto("/");
    const button = launch(page);
    await button.press("Enter");
    const dialog = chat(page);
    await expect(dialog.getByRole("textbox")).toBeFocused();
    await expect(
      dialog.getByRole("button", { name: "Send question" }),
    ).toBeDisabled();
    await expect(dialog).toBeInViewport({ ratio: 1 });
    await ask(page, "How are matches found?");
    await expect(dialog.getByRole("log")).toContainText("70%");
    await ask(page, "How do credits work?");
    await expect(dialog.getByRole("log")).toContainText("one credit");
    await dialog
      .getByRole("button", { name: "How do I earn credits?" })
      .click();
    await expect(dialog.getByRole("log")).toContainText("learner marks");
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
    await button.click();
    await expect(dialog.getByRole("log")).toContainText("learner marks");
    await dialog.getByRole("button", { name: "Start over" }).click();
    await expect(dialog.getByRole("log")).toBeEmpty();
    await expect(dialog.getByRole("textbox")).toBeFocused();
    await dialog.getByRole("button", { name: "Close assistant" }).click();
    await expect(dialog).toHaveCount(0);
  });
}
test("Searches only public listings, pages through offers and finds people to teach", async ({
  page,
}) => {
  const queries: string[] = [];
  await page.route("**/api/listings?*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const type = params.get("type"),
      keyword = params.get("keyword");
    queries.push([type, keyword, params.get("offset")].join(":"));
    const rows = Array.from({ length: 4 }, (_, i) => ({
      id: String(i),
      owner: "member",
      type,
      title: keyword + " " + i,
      description: "A practical session",
      trust: 81,
      category: "Design",
    }));
    return route.fulfill({
      json: keyword === "Piano" ? [] : rows.slice(Number(params.get("offset"))),
    });
  });
  await page.goto("/");
  await launch(page).click();
  const dialog = chat(page);
  await ask(page, "How do I sign in?");
  expect(queries).toHaveLength(0);
  await ask(page, "I want to learn C++");
  await dialog.locator("summary").filter({ hasText: "C++ 0" }).click();
  await expect(dialog.locator("details[open]")).toContainText(
    "A practical session",
  );
  await expect(
    dialog.getByRole("link", { name: "View profile" }),
  ).toHaveAttribute("href", "/members/member");
  await dialog.getByRole("button", { name: "Show more" }).click();
  await expect(
    dialog.locator("summary").filter({ hasText: "C++ 3" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Find learners" }).click();
  await ask(page, "Piano");
  await expect(dialog.getByRole("log")).toContainText("no public requests");
  await ask(page, "What about Python?");
  await expect(dialog.getByRole("log")).toContainText(
    "Public requests for “Python”",
  );
  expect(queries).toEqual([
    "offer:C++:0",
    "offer:C++:3",
    "want:Piano:0",
    "want:Python:0",
  ]);
});
test("A failed search can be retried, clearing pending work discards late replies", async ({
  page,
}) => {
  let calls = 0;
  let resolve!: () => void;
  const hold = new Promise<void>((r) => {
    resolve = r;
  });
  await page.route("**/api/listings?*", async (route) => {
    calls++;
    if (calls === 1)
      return route.fulfill({ status: 503, json: { message: "offline" } });
    if (calls === 3) await hold;
    await route.fulfill({ json: [] });
  });
  await page.goto("/account");
  await launch(page).click();
  const dialog = chat(page);
  await ask(page, "Find Python");
  await dialog.getByRole("button", { name: "Retry search" }).click();
  await expect(dialog.getByRole("log")).toContainText("no public offers");
  await ask(page, "Find React");
  await expect(dialog.getByRole("status")).toContainText(
    "Searching public listings",
  );
  await dialog.getByRole("button", { name: "Start over" }).click();
  resolve();
  await ask(page, "What is a vouch?");
  await expect(dialog.getByRole("log")).toContainText("completed exchange");
  await expect(dialog.getByRole("log")).not.toContainText("React");
  await page.evaluate(() => window.dispatchEvent(new Event("session-expired")));
  await expect(dialog).toHaveCount(0);
  await launch(page).click();
  await expect(dialog.getByRole("log")).toBeEmpty();
});
