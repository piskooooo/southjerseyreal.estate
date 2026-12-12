import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const seoEntries = JSON.parse(
  readFileSync(new URL("../../src/content/seoEntries.json", import.meta.url), "utf8"),
) as { path: string; image?: string }[];

test("all published articles share their own image across Open Graph and Twitter cards", () => {
  for (const { path, image } of seoEntries.filter((entry) => entry.path.startsWith("/insights/"))) {
    const html = readFileSync(new URL(`../../dist${path}.html`, import.meta.url), "utf8");
    const imageUrl = `https://southjerseyreal.estate${image}`;
    expect(html).toContain(`property="og:image" content="${imageUrl}"`);
    expect(html).toContain(`name="twitter:image" content="${imageUrl}"`);
    expect(html).toContain('property="og:image:width" content="1200"');
    expect(html).toContain('property="og:image:height" content="630"');
    expect(html).toContain('property="og:image:type" content="image/png"');
  }
});

test("county directory loads responsive thumbnails and keeps large maps out of its requests", async ({ page }) => {
  const originals: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("-county-map-png.webp")) originals.push(request.url());
  });
  await page.route("**/rest/v1/**", (route) => route.fulfill({ json: [] }));
  await page.goto("/counties");
  const maps = page.locator(".hub-card-media img");
  await expect(maps).toHaveCount(7);
  for (const map of await maps.all()) {
    await expect(map).toHaveAttribute("loading", "lazy");
    await map.scrollIntoViewIfNeeded();
    await expect.poll(() => map.evaluate((element: HTMLImageElement) =>
      element.complete && element.naturalWidth > 0 ? element.currentSrc : "",
    )).toMatch(/\/assets\/responsive\/[a-z-]+-county-map-(64|128|256)\.webp$/);
  }
  expect(originals).toEqual([]);
});

test.describe("public routes without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("FAQ disclosures open and full policies are reachable from the footer", async ({ page }) => {
    await page.goto("/faq");
    const panel = page.locator("main details").first();
    await panel.locator("summary").click();
    await expect(panel.locator(".guide-panel-content")).toBeVisible();
    await page.locator('footer a[href="/privacy-policy"]').click();
    await expect(page.locator("main")).toContainText("Google Analytics");
    await expect(page.locator("main")).toContainText("Google My Maps");
    await page.locator('footer a[href="/terms-of-service"]').click();
    await expect(page.locator("main")).toContainText("appropriate written agreement");
    await page.locator('footer a[href="/disclaimer"]').click();
    await expect(page.locator("main")).toContainText("You are free to choose any provider");
  });

  test("protected form pages offer contact and signup directions", async ({ page }) => {
    await page.goto("/newsletter");
    await expect(page.locator("main noscript p")).toBeVisible();
    expect(await page.locator("main noscript p").innerText()).toContain("enable JavaScript");
    await expect(page.locator("form")).toHaveCount(0);
    await page.goto("/contact");
    await expect(page.locator("main noscript p")).toBeVisible();
    expect(await page.locator("main noscript p").innerText()).toContain("enable JavaScript");
    await expect(page.locator("main a[href^='tel:']").first()).toBeVisible();
    await expect(page.locator("main a[href^='mailto:']").first()).toBeVisible();
    await expect(page.locator("form")).toHaveCount(0);
  });
});
