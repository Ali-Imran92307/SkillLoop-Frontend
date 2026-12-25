import { test, expect, Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const example = {
  title: "Photography",
  type: "offer",
  owner: "partner",
  id: randomUUID(),
  description: "Portraits",
  tags: ["camera"],
  trust: 0,
  category: "Art",
  lat: 33.7,
  lon: 73.1,
  status: "published",
};
test("mobile listing recovery, unavailable location, empty results and map fallback", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.context().grantPermissions([]);
  let attempt = 0;
  await page.route("**/api/listings?*", (route) =>
    ++attempt === 1
      ? route.fulfill({ status: 503, json: { message: "Offline" } })
      : route.fulfill({ json: attempt === 2 ? [example] : [] }),
  );
  await page.route("**/api/listings/pins?*", (route) => route.abort());
  await page.goto("/");
  await page.getByLabel("Toggle navigation").click();
  await button(page, "Listings").click();
  await button(page, "Retry").click();
  await expect(page.getByText("Photography")).toBeVisible();
  await button(page, "Show map").click();
  await expect(page.getByText(/Map unavailable/)).toBeVisible();
  await button(page, "Filters").click();
  await button(page, "Use my location").click();
  await expect(page.getByText(/Location unavailable/)).toBeVisible({
    timeout: 10000,
  });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.getByLabel("Radius in km").fill("2");
  await button(page, "Search").click();
  await expect(page.getByText(/Choose a location/)).toBeVisible();
  await button(page, "Reset").click();
  await button(page, "Search").click();
  await expect(page.getByText(/No listings found/)).toBeVisible();
});
test("matching list and pin filters, nearest sort and page boundaries", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 33.7, longitude: 73.1 });
  const items = Array.from({ length: 10 }, (_, i) => ({
    ...example,
    id: randomUUID(),
    title: "Photo " + i,
  }));
  let list = "",
    pins = "";
  await page.route("**/api/listings?*", (route) => {
    list = new URL(route.request().url()).search;
    return route.fulfill({
      json: items.slice(Number(new URLSearchParams(list).get("offset"))),
    });
  });
  await page.route("**/api/listings/pins?*", (route) => {
    pins = new URL(route.request().url()).search;
    return route.fulfill({
      json: items.map((x) => ({ ...x, position: { lat: x.lat, lng: x.lon } })),
    });
  });
  await page.goto("/");
  await button(page, "Listings").click();
  await page.getByLabel("Listing type").selectOption("offer");
  await page.getByLabel("Keyword").fill("Photo");
  await page.getByLabel("Category").fill("Art");
  await page.getByLabel("Tags").fill("Camera");
  await page.getByLabel("Sort listings").selectOption("nearest");
  await page.getByLabel("Radius in km").fill("5");
  await button(page, "Use my location").click();
  await expect(page.getByText("Current location")).toBeVisible();
  await button(page, "Search").click();
  await button(page, "Show map").click();
  await expect(page.getByRole("link", { name: /Photo/ })).toHaveCount(9);
  expect(pins).toEqual(list);
  expect(Object.fromEntries(new URLSearchParams(list))).toMatchObject({
    keyword: "Photo",
    category: "Art",
    tags: "camera",
    radiusKm: "5",
    sort: "nearest",
    type: "offer",
    lat: "33.700",
    lon: "73.100",
  });
  await button(page, "Next").click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Photo 9/ })).toBeVisible();
  await expect(button(page, "Next")).toBeDisabled();
});
test("real listing draft, publication, private location, owner permissions and deletion", async ({
  page,
  request,
  context,
}) => {
  test.skip(
    process.env.LOCAL_INTEGRATION !== "1",
    "Requires a disposable local API",
  );
  const base = "http://127.0.0.1:3000/api/";
  const password = randomUUID(),
    email = randomUUID() + "@example.com",
    other = randomUUID() + "@example.com";
  for (const address of [email, other]) {
    const result = await request.post(base + "auth/register", {
      data: { email: address, password, displayName: "Member" },
    });
    expect(result.ok()).toBeTruthy();
  }
  const { accessToken } = await (
    await request.post(base + "auth/login", {
      data: { email: other, password },
    })
  ).json();
  const headers = { Authorization: "Bearer " + accessToken };
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 33.712345, longitude: 73.112345 });
  await page.goto("/");
  await button(page, "Sign in").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("dialog").getByText("Sign in", { exact: true }).click();
  await expect(page.getByText("Welcome back, Member")).toBeVisible();
  await button(page, "Listings").click();
  await button(page, "New listing").click();
  const modal = page.getByRole("dialog");
  const title = "Photo " + randomUUID().slice(0, 8);
  await modal.getByLabel("Title").fill(title);
  await modal.getByLabel("Category").fill("Art");
  await modal.getByLabel("Description").fill("Learn composition");
  await modal.getByLabel(/Tags/).fill("1,2,3,4");
  await button(page, "Save draft").click();
  await expect(modal.getByRole("alert")).toContainText("three");
  await modal.getByLabel(/Tags/).fill("Camera");
  await modal.getByText("Use my location").click();
  await expect(modal.getByText("Current location")).toBeVisible();
  await button(page, "Save draft").click();
  await expect(page.getByText("Draft saved.")).toBeVisible();
  const search = async () =>
    (
      await request.get(base + "listings", { params: { keyword: title } })
    ).json();
  expect(await search()).toEqual([]);
  await button(page, "View details").click();
  await button(page, "Edit listing").click();
  await modal.getByLabel("Description").fill("Updated lesson");
  await button(page, "Publish").click();
  await expect(page.getByText("Listing published.")).toBeVisible();
  const [listing] = await search();
  expect(listing.description).toBe("Updated lesson");
  expect(listing.lat).not.toBeNull();
  expect(listing.lat).not.toBe(33.712345);
  await button(page, "Browse").click();
  const geocode = "**/api/listings/lookup";
  await page.route(geocode, (r) => r.fulfill({ status: 503, json: {} }));
  await page.getByLabel("Area").fill("Sample place");
  await page.getByText("Find area").click();
  await expect(page.getByText(/lookup unavailable/)).toBeVisible();
  await page.route("**/api/listings/lookup", (route) =>
    route.fulfill({ json: [{ label: "Nearby town", lat: 33.71, lon: 73.11 }] }),
  );
  await page.getByLabel("Area", { exact: true }).fill("Nearby");
  await button(page, "Find area").click();
  await button(page, "Nearby town").click();
  await page.getByLabel("Keyword").fill(title);
  await page.getByLabel("Radius in km").fill("3");
  await page.getByLabel("Sort listings").selectOption("nearest");
  await button(page, "Search").click();
  await button(page, "Show map").click();
  const link = page.getByRole("link", { name: new RegExp(title) });
  await expect(link).toHaveAttribute(
    "href",
    "https://www.openstreetmap.org/?mlat=" +
      listing.lat +
      "&mlon=" +
      listing.lon +
      "#map=13/" +
      listing.lat +
      "/" +
      listing.lon,
  );
  await expect(page.getByRole("article")).toHaveCount(1);
  const url = base + "listings/" + listing.id;
  expect(
    (
      await request.patch(url, { headers, data: { title: "Unauthorized" } })
    ).status(),
  ).toBe(403);
  expect((await request.delete(url, { headers })).status()).toBe(403);
  await button(page, "View details").click();
  await button(page, "Delete").click();
  await button(page, "Cancel").click();
  await button(page, "Delete").click();
  await button(page, "Confirm deletion").click();
  await expect(page.getByText("Listing deleted.")).toBeVisible();
  expect(await search()).toEqual([]);
});

test("Map tab groups shared areas across pages and filters requests on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const rows = Array.from({ length: 100 }, (_, i) => ({
    ...example,
    id: randomUUID(),
    title: "Offer " + i,
  }));
  const request = {
    ...example,
    id: randomUUID(),
    type: "want",
    title: "Learn portraits",
    lat: 33.8,
  };
  await page.route("**/api/listings?*", (route) => {
    const offset = new URL(route.request().url()).searchParams.get("offset");
    return route.fulfill({
      json:
        offset === "0" ? rows : [request, { ...example, lat: null, lon: null }],
    });
  });
  await page.route("**/api/listings/" + request.id, (route) =>
    route.fulfill({ json: request }),
  );
  await page.goto("/");
  await page.getByLabel("Toggle navigation").click();
  await button(page, "Map").click();
  await expect(page.getByText("101 listings in 2 areas")).toBeVisible();
  await page.getByLabel("Listing type").selectOption("want");
  await expect(page.getByText("1 listing in 1 area")).toBeVisible();
  await page.getByText(request.title, { exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(request.title);
});
