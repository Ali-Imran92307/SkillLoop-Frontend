import { test, expect, Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { verifyMember } from "./verifyMember";
const origin = "http://127.0.0.1:3100";
const headers = { Origin: origin };
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
test("mobile trade gate and failed load recovery", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/trades");
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(button(page, "New proposal")).toHaveCount(0);
  await page.route("**/api/session", (r) =>
    r.fulfill({ json: { id: randomUUID(), expiresAt: Date.now() + 60000 } }),
  );
  await page.route("**/api/live", (r) =>
    r.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: 'data: {"kind":"connecting"}\n\n',
    }),
  );
  await page.route("**/api/notifications", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/notifications?*", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/notifications/unread", (r) =>
    r.fulfill({ json: { unread: 0 } }),
  );
  let retry = false;
  await page.route("**/api/trades", (r) =>
    r.fulfill(
      retry
        ? { json: [] }
        : { status: 503, json: { message: "Trade list unavailable" } },
    ),
  );
  await page.reload();
  await expect(page.getByText(/Trade list unavailable/)).toBeVisible();
  retry = true;
  await button(page, "Retry").click();
  await expect(page.getByText("No incoming trades yet.")).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
test("participant permissions, live chat, offline replay, read status, closure and vouches", async ({
  browser,
  request,
}) => {
  test.skip(
    process.env.LOCAL_INTEGRATION !== "1",
    "Requires disposable backend",
  );
  test.setTimeout(150000);
  const base = "http://127.0.0.1:3000/api/";
  async function member(displayName: string) {
    const email = randomUUID() + "@example.com",
      password = randomUUID();
    const register = await request.post(base + "auth/register", {
      data: { email, password, displayName },
    });
    expect(register.ok()).toBeTruthy();
    if (displayName === "Sender") await verifyMember(request, email);
    const ctx = await browser.newContext({ baseURL: origin });
    const res = await ctx.request.post("/api/login", {
      headers,
      data: { email, password },
    });
    expect(res.ok()).toBeTruthy();
    return ctx;
  }
  const alice = await member("Sender"),
    bob = await member("Recipient"),
    outsider = await member("Observer");
  try {
    const a = await alice.newPage(),
      b = await bob.newPage();
    await b.setViewportSize({ width: 360, height: 780 });
    const uid = randomUUID().slice(0, 6);
    async function publish(page: Page, type: string, title: string) {
      const res = await page.request.post("/api/listings", {
        headers,
        data: {
          title: title + uid,
          type,
          category: "Art",
          tags: ["art"],
          description: "Class",
          status: "published",
          meetup: { lat: 33.712345, lon: 73.112345 },
        },
      });
      expect(res.ok()).toBeTruthy();
      return (await res.json()).id;
    }
    const offer = await publish(a, "offer", "Art basics "),
      want = await publish(b, "want", "Art lesson ");
    await b.goto("/trades");
    await expect(b.getByText("Live", { exact: true })).toBeVisible({
      timeout: 15000,
    });
    await a.goto("/trades?want=" + want);
    await a.getByLabel("Your offer").selectOption(offer);
    await expect(a.getByLabel("Their request")).toHaveValue(want);
    await a.getByLabel("Message (optional)").fill("Saturday morning?");
    await button(a, "Send proposal").click();
    await expect(button(a, "Withdraw")).toBeVisible();
    await expect(button(a, "Accept")).toHaveCount(0);
    await expect(button(b, "Accept")).toBeVisible({ timeout: 10000 });
    await expect(button(b, "Notifications 1")).toBeVisible();
    await button(b, "Notifications 1").click();
    await button(b, "Mark read").click();
    await expect(button(b, "Notifications 0")).toBeVisible();
    await button(b, "Notifications 0").click();
    const [trade] = await (await a.request.get("/api/trades?box=sent")).json();
    const path = "/api/trades/" + trade.id,
      place = "/api/listings/" + want + "/meetup/" + trade.id;
    expect((await outsider.request.get(path)).status()).toBe(404);
    expect(
      (await a.request.patch(path + "/accept", { headers })).status(),
    ).toBe(403);
    expect(
      (await a.request.patch(path + "/complete", { headers })).status(),
    ).toBe(409);
    expect((await a.request.get(place)).status()).toBe(404);
    await button(b, "Accept").click();
    await button(a, "Active").click();
    for (const page of [a, b])
      await expect(page.getByText(/Private meetup · 33.712345/)).toBeVisible({
        timeout: 12000,
      });
    expect((await outsider.request.get(place)).status()).toBe(404);
    expect((await outsider.request.get(path + "/messages")).status()).toBe(404);
    expect(
      (
        await outsider.request.post(path + "/messages", {
          headers,
          data: { body: "blocked" },
        })
      ).status(),
    ).toBe(404);
    await a.getByLabel("Message", { exact: true }).fill("First live message");
    await button(a, "Send message").click();
    for (const p of [a, b])
      await expect(
        p.getByText("First live message", { exact: true }),
      ).toHaveCount(1);
    expect(
      await b.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(360);
    await bob.setOffline(true);
    await expect(b.getByText("Connecting…")).toBeVisible({ timeout: 20000 });
    await a.getByLabel("Message", { exact: true }).fill("Missed message");
    await button(a, "Send message").click();
    await expect(a.getByText("Missed message")).toBeVisible();
    await bob.setOffline(false);
    await expect(b.getByText("Live", { exact: true })).toBeVisible({
      timeout: 20000,
    });
    await expect(b.getByText("Missed message")).toHaveCount(1);
    await expect(b.getByText("First live message")).toHaveCount(1);
    await expect(button(b, "Notifications 2")).toBeVisible();
    const file = {
      name: "lesson.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Private lesson notes"),
    };
    await a.getByLabel("Attach file").setInputFiles(file);
    const link = b.getByRole("link", { name: /lesson.txt/ });
    await expect(link).toBeVisible();
    const url = (await link.getAttribute("href"))!;
    expect(await (await b.request.get(url)).text()).toBe(
      "Private lesson notes",
    );
    expect((await outsider.request.get(url)).status()).toBe(404);
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
      "base64",
    );
    await b
      .getByLabel("Attach file")
      .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: png });
    await expect(a.getByAltText("Shared image")).toBeVisible();
    expect(
      (
        await a.request.post(path + "/files", {
          headers,
          multipart: { file: { ...file, name: "fake.png" } },
        })
      ).status(),
    ).toBe(400);
    await button(a, "Complete").click();
    for (const p of [a, b]) {
      await button(p, "Past").click();
      await expect(p.getByText(/Chat closed/)).toBeVisible();
      await expect(p.getByText(/Private meetup/)).toHaveCount(0);
      await expect(p.getByText("Missed message")).toHaveCount(1);
      await expect(button(p, "Send message")).toHaveCount(0);
      await button(p, "Vouch").click();
      await expect(button(p, "Vouched")).toBeDisabled();
      expect(
        (await p.request.post(path + "/vouch", { headers, data: {} })).status(),
      ).toBe(409);
    }
    expect(
      (
        await a.request.post(path + "/messages", {
          headers,
          data: { body: "closed" },
        })
      ).status(),
    ).toBe(409);
    expect((await b.request.get(place)).status()).toBe(404);
    expect(
      (
        await b.request.post(path + "/files", { headers, multipart: { file } })
      ).status(),
    ).toBe(409);
    expect((await b.request.get(url)).status()).toBe(200);
    expect(
      (
        await outsider.request.post(path + "/vouch", { headers, data: {} })
      ).status(),
    ).toBe(403);
    for (const action of ["Withdraw", "Decline", "Cancel"]) {
      const created = await alice.request.post("/api/trades", {
        headers,
        data: { offerId: offer, wantId: want },
      });
      expect(created.status()).toBe(201);
      const next = (await created.json()).id;
      const actor = action === "Withdraw" ? a : b;
      await button(actor, action === "Withdraw" ? "Sent" : "Incoming").click();
      if (action === "Cancel") await button(actor, "Accept").click();
      await button(actor, action).click();
      const expected =
        action === "Withdraw"
          ? "withdrawn"
          : action === "Decline"
            ? "declined"
            : "cancelled";
      await expect
        .poll(
          async () =>
            (await (await alice.request.get("/api/trades/" + next)).json())
              .status,
        )
        .toBe(expected);
    }
  } finally {
    await Promise.all([alice.close(), bob.close(), outsider.close()]);
  }
});
