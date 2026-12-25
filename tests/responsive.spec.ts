import { test, expect } from "@playwright/test";
for (const width of [375, 768, 1440]) {
  test(
    "Skill discovery and keyboard navigation at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 960 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      const explore = page.getByRole("button", { name: "Explore skills" });
      await expect(explore).toBeInViewport();
      await expect(
        page.getByRole("button", { name: "Sign in", exact: true }),
      ).toBeInViewport();
      await expect(page.locator(".stats, .avatar, .match-card")).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.getByRole("button", { name: "Try demo" }).press("Enter");
      if (width < 1200) {
        const toggle = page.getByLabel("Toggle navigation");
        await toggle.press("Enter");
        await page
          .getByRole("button", { name: "Matches", exact: true })
          .press("Escape");
        await expect(toggle).toBeFocused();
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
      }
      const trigger = page
        .getByRole("button", { name: "Propose trade" })
        .first();
      await expect(trigger).toBeInViewport({ ratio: 1 });
      await trigger.press("Enter");
      const dialog = page.getByRole("dialog");
      await expect(dialog).toContainText("Sara Ahmed");
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
      const search = page.getByRole("searchbox");
      await search.fill("Photography");
      await search.press("Enter");
      await expect(page.getByLabel("Search matches")).toHaveValue(
        "Photography",
      );
      await expect(page.getByRole("article")).toHaveCount(1);
      await expect(page.getByText(/Trust 94/)).toBeVisible();
      await expect(page.getByRole("main")).toBeFocused();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    },
  );
}
