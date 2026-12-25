import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
test("Theme persists across pages and invalid OAuth state is rejected", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Learn a skill. Share yours." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Dark mode" }).click();
  await page.goto("/account");
  await expect(page.locator("html")).toHaveAttribute("data-bs-theme", "dark");
  await page.getByRole("button", { name: "Light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-bs-theme", "light");
  await page.goto("/api/oauth/github/callback?code=invalid&state=invalid");
  await expect(page.getByText(/Sign-in cancelled/)).toBeVisible();
});
test("Verification and password recovery from a private test outbox", async ({
  page,
}) => {
  const dir = process.env.TEST_OUTBOX;
  test.skip(
    !dir || process.env.LOCAL_INTEGRATION !== "1",
    "Requires dedicated test mail storage",
  );
  const email = randomUUID() + "@example.org",
    password = randomUUID();
  async function link(kind: string) {
    let url = "";
    await expect
      .poll(async () => {
        for (const file of await readdir(dir!)) {
          if (!file.includes(kind)) continue;
          const text = await readFile(join(dir!, file), "utf8");
          if (text.startsWith("To: " + email + "\n")) {
            url = text.split("\n")[2];
            return !!url;
          }
        }
        return false;
      })
      .toBeTruthy();
    return url;
  }
  await page.goto("/account");
  await page.getByText("Create an account", { exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Display name").fill("Email tester");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByText("Verify your email")).toBeVisible();
  await page.goto(await link("verify"));
  await page.getByText("Verify email", { exact: true }).click();
  await expect(page.getByText("Your email has been verified.")).toBeVisible();
  await page.goto("/account");
  await expect(page.getByText("Email verified")).toBeVisible();
  await page.goto("/access#forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByText("Send reset link").click();
  await expect(page.getByText(/local mail outbox/)).toBeVisible();
  await page.goto(await link("reset"));
  await page.getByLabel("New password").fill(randomUUID());
  await page.getByText("Save password").click();
  await expect(page.getByText(/Password updated/)).toBeVisible();
});
