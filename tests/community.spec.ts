import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { verifyMember } from "./verifyMember";
test("Interests to a credit lesson, calendar, feedback and awards", async ({
  browser,
}) => {
  test.skip(process.env.LOCAL_INTEGRATION !== "1", "Uses disposable database");
  test.setTimeout(90000);
  const baseURL = "http://127.0.0.1:3100";
  const headers = { Origin: baseURL };
  const suffix = randomUUID().slice(0, 7);
  async function member(displayName: string) {
    const ctx = await browser.newContext({ baseURL });
    const data = {
      email: randomUUID() + "@example.org",
      password: randomUUID(),
    };
    const signup = await ctx.request.post("/api/register", {
      headers,
      data: { ...data, displayName },
    });
    expect(signup.ok()).toBeTruthy();
    if (displayName === "Learner") await verifyMember(ctx.request, data.email);
    const login = await ctx.request.post("/api/login", { headers, data });
    expect(login.ok()).toBeTruthy();
    return ctx.newPage();
  }
  const a = await member("Learner"),
    b = await member("Teacher");
  try {
    const title = "Photography " + suffix;
    const published = await b.request.post("/api/listings", {
      headers,
      data: {
        title,
        category: "Photography",
        type: "offer",
        tags: ["camera"],
        description: "Portraits",
        status: "published",
      },
    });
    expect(published.ok()).toBeTruthy();
    const { owner } = await published.json();
    await a.goto("/account");
    await a.getByLabel(/Learning interests/).fill("portrait lighting");
    await a.getByText("Save public details").click();
    await expect(a.getByText("Public details saved.")).toBeVisible();
    await a.goto("/");
    await a.getByRole("button", { name: "AI matches" }).click();
    await a.locator(".suggestions").getByText(title).click();
    await a.getByText("Save listing", { exact: true }).click();
    await expect(a.getByText("Remove from saved")).toBeVisible();
    await a.reload();
    await a.getByRole("button", { name: "Listings", exact: true }).click();
    await a.getByRole("button", { name: "Saved", exact: true }).click();
    await expect(a.getByText(title, { exact: true })).toBeVisible();
    expect(await (await b.request.get("/api/saved")).json()).toEqual([]);
    await a.getByText("View details").click();
    await a.getByText("Remove from saved").click();
    await expect(a.getByText("Save listing", { exact: true })).toBeVisible();
    await a.getByText("Book for 1 credit").click();
    await expect(a.getByText(/Request sent/)).toBeVisible();
    await b.goto("/trades");
    await b.getByRole("button", { name: "Accept", exact: true }).click();
    await b.getByText(/Choose a time/).click();
    const future = new Date(Date.now() + 86400000);
    await b
      .getByLabel("Session time")
      .fill(
        new Date(+future - future.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16),
      );
    await b.getByText("Propose time").click();
    await expect(b.getByText("Waiting for your partner")).toBeVisible();
    await a.goto("/trades");
    await a.getByRole("button", { name: "Active", exact: true }).click();
    await a.getByText("Confirm time").click();
    await expect(a.getByText("Confirmed", { exact: true })).toBeVisible();
    await a.getByText(/Session calendar/).click();
    if (new Date().getMonth() !== future.getMonth())
      await a.getByLabel("Next month").click();
    await expect(a.getByText("Add to calendar")).toBeVisible();
    await a.getByRole("button", { name: "Complete", exact: true }).click();
    await a.getByText("Rate this exchange").click();
    await a.getByLabel("5 stars").click();
    await a.getByLabel("Public review").fill("Excellent lesson");
    await a.getByText("Publish review").click();
    await expect(a.getByText("Excellent lesson")).toBeVisible();
    const teacher =
      owner || (await (await b.request.get("/api/session")).json()).id;
    await a.goto("/members/" + teacher);
    await expect(a.getByText("Reviews · 5.0 / 5")).toBeVisible();
    await b.goto("/");
    await expect(b.getByText("2 credits")).toBeVisible();
    await b.getByRole("button", { name: /Achievements/ }).click();
    await expect(b.getByText("Five-star feedback")).toBeVisible();
  } finally {
    await a.context().close();
    await b.context().close();
  }
});
