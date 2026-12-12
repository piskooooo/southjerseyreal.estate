import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
  await page.route("**/rest/v1/site_pages?*", route => route.fulfill({ json: [] }));
  await page.setViewportSize({ width: 390, height: 844 });
});

test("Counties links to the comparison guide before and after the town finder loads", async ({ page }) => {
  const path = "/insights/questions-before-choosing-a-community";
  const response = await page.goto("/counties");
  expect(await response!.text()).toContain(`href="${path}"`);
  await expect(page.getByRole("searchbox", { name: "Find a town" })).toBeEnabled();
  const link = page.locator(".hub-hero-section").getByRole("link", { name: "How to compare towns" });
  await expect(link).toHaveAttribute("href", path);
  await link.click();
  await expect(page).toHaveURL(path);
  await expect(page.locator("main h1")).toContainText("Choosing a South Jersey Community");
});

test("a first visit presents all three actions above privacy choices and recent stories on both hubs", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".home-welcome-hero")).toContainText("I grew up in Deptford");
  await page.evaluate(() => document.fonts.ready);
  const banner = await page.locator(".privacy-banner").boundingBox();
  for (const label of ["Find a Town", "Buyer & Seller Guides", "Contact Arthur"]) {
    const action = page.locator(".hero-copy").getByRole("link", { name: label });
    await expect(action).toBeVisible();
    const bounds = (await action.boundingBox())!;
    expect(bounds.y + bounds.height).toBeLessThan(banner!.y);
  }
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  expect(await page.locator("#mobile-menu a").evaluateAll(nodes => nodes.slice(0, 3).map(node => node.getAttribute("href"))))
    .toEqual(["/contact", "/counties", "/insights"]);
  for (const path of ["/", "/insights"]) {
    await page.goto(path);
    const latest = page.getByRole("region", { name: "Latest from South Jersey" });
    await expect(latest.getByRole("link")).toHaveCount(2);
    await expect(latest.getByRole("link").first()).toHaveAttribute("href", "/insights/before-deptford-mall");
    await expect(latest.getByRole("link").last()).toHaveAttribute("href", "/insights/glassboro-camden-line");
  }
});

test("signup makes confirmation clear before submission and keeps preferences available", async ({ page }) => {
  await page.goto("/newsletter");
  const form = page.locator(".newsletter-form");
  await expect(form).toContainText(/confirmation email/i);
  expect((await form.locator('[name="email"]').boundingBox())!.y).toBeLessThan(400);
  expect((await form.locator('[type="submit"]').boundingBox())!.y).toBeLessThan(810);
  await expect(form.locator('[name="consent"]')).toHaveAttribute("required", "");
  await expect(page.locator(".newsletter-sample")).toContainText("Glassboro");
  await form.locator("summary").click();
  for (const name of ["name", "county", "interest"]) await expect(form.locator(`[name="${name}"]`)).toBeVisible();
});

test("town navigation follows the heading and mobile details span the card", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("analytics-consent", "denied"));
  await page.goto("/camden-county");
  await page.locator(".county-intro h1 + details summary").click({ timeout: 3000 });
  await page.locator('.county-intro a[href="#cherry-hill"]').click();
  const details = page.locator("#cherry-hill .town-card-details");
  await expect(details).toBeVisible();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    expect((await details.boundingBox())!.width).toBeGreaterThanOrEqual(width - 64);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await expect(details.locator('a[href^="/insights/municipal-records"]')).toBeVisible();
  for (const [county, town, href] of [
    ["gloucester", "deptford-township", "/insights/before-deptford-mall"],
    ["camden", "camden-city", "/insights/glassboro-camden-line"],
    ["gloucester", "glassboro", "/insights/glassboro-camden-line"],
    ["cumberland", "millville", "/contact?topic=question"],
  ]) {
    await page.goto(`/${county}-county#${town}`);
    await expect(page.locator(`#${town} a[href="${href}"]`)).toBeVisible();
  }
});

test("Tab reaches expanded links and reverse tabbing keeps focus below both sticky bars", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("analytics-consent", "denied"));
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.goto("/camden-county");
  const card = page.locator("#cherry-hill");
  const toggle = card.locator("button.town-card-indicator");
  await toggle.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(card.locator(".town-card-details a").first()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(toggle).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect.poll(() => page.evaluate(() => document.activeElement!.getBoundingClientRect().top
    - document.querySelector(".town-grid-toolbar")!.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0);
});

test("the seller guide keeps its bookmark and preselects the seller inquiry", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("analytics-consent", "denied"));
  await page.goto("/insights/preparing-to-sell-a-new-jersey-home#address-disclosures-as-a-document-project");
  await expect(page.locator("#address-disclosures-as-a-document-project h2")).toHaveText("What records should I gather before selling?");
  await page.getByRole("link", { name: "Discuss selling a property" }).click();
  await expect(page.locator(".contact-form select option:checked")).toHaveText("Sell a home");
  await page.goto("/insights/municipal-records-permits-and-zoning");
  await expect(page.locator(".insight-article-hero")).toContainText("Cherry Hill");
  await expect(page.locator(".insight-article-meta")).toContainText("October 30, 2026");
});
