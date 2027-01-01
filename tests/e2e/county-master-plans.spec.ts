import { expect, test } from "@playwright/test";

const woodburyPlan = "https://woodbury.nj.us/DocumentCenter/View/493/Comprehensive-Master-Plan-of-the-City-of-Woodbury---December-4-2006-PDF";

test("serves a town's master plan before JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("/gloucester-county#woodbury");
    await expect(page.locator("article#woodbury").getByRole("link", { name: "2006 Master Plan for Woodbury", exact: true }))
      .toHaveAttribute("href", woodburyPlan);
    const nationalPark = page.locator("article#national-park");
    await expect(nationalPark).toBeVisible();
    await expect(nationalPark.getByRole("link", { name: /master plan/i })).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("keeps the plan on a renamed published card and leaves removed towns out", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("analytics-consent", "denied"));
  await page.route("**/rest/v1/site_pages?*", (route) => route.fulfill({
    json: [{
      page_key: "/gloucester-county",
      published_at: "2026-12-10T12:00:00Z",
      published_content: {
        page: {
          path: "/gloucester-county",
          title: "Gloucester County",
          sections: [{
            id: "67e5c85c1d6a276044ed2f40",
            kind: "town",
            images: [],
            blocks: [
              { tag: "H3", text: "City of Woodbury" },
              { tag: "P", text: "Published Woodbury introduction." },
            ],
          }],
        },
      },
    }],
  }));
  await page.route(woodburyPlan, (route) => route.fulfill({ body: "Official plan destination." }));
  await page.goto("/gloucester-county");

  const card = page.locator("article.town-card#city-of-woodbury");
  await expect(card.getByText("Published Woodbury introduction.")).toBeVisible();
  await expect(card.getByRole("button", { name: /expand/i })).toHaveCount(0);
  await expect(page.locator("article.town-card#deptford-township")).toHaveCount(0);
  await expect(card.getByRole("link", { name: "Where to Find Out What Woodbury Is Planning" }))
    .toHaveAttribute("href", "/insights/woodbury-master-plan");
  const plan = card.getByRole("link", { name: "2006 Master Plan for City of Woodbury", exact: true });
  await expect(plan).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  const resources = card.locator(".town-resources");
  const planRow = card.locator(".town-card-master-plan");
  await expect(resources).toBeVisible();
  await expect(planRow).toBeVisible();
  const [resourceBox, planBox] = await Promise.all([resources.boundingBox(), planRow.boundingBox()]);
  expect(planBox!.width).toBeGreaterThan(300);
  expect(resourceBox!.width).toBeCloseTo(planBox!.width, 0);
  expect(resourceBox!.x).toBeCloseTo(planBox!.x, 0);
  for (const element of [resources, planRow, card]) {
    expect(await element.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
  }

  await plan.click();
  await expect(page).toHaveURL(woodburyPlan);
});

test("shows the master plan when a town card is expanded", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("analytics-consent", "denied"));
  await page.route("**/rest/v1/site_pages?*", (route) => route.fulfill({
    contentType: "application/json",
    body: "[]",
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/gloucester-county");

  const card = page.locator("article.town-card#woodbury");
  const plan = card.getByRole("link", { name: "2006 Master Plan for Woodbury", exact: true });
  await expect(plan).toBeHidden();
  await card.getByRole("button", { name: "Expand Woodbury details", exact: true }).click();
  await expect(plan).toBeVisible();
  await expect(plan).toHaveAttribute("href", woodburyPlan);
  const firstFact = card.locator(".town-card-details p").filter({ hasText: /^Population:/ }).locator("strong");
  const firstSource = card.locator(".content-source-note").first();
  const [factBox, planBox, sourceBox] = await Promise.all([
    firstFact.boundingBox(), plan.boundingBox(), firstSource.boundingBox(),
  ]);
  expect(factBox!.y - (planBox!.y + planBox!.height)).toBeGreaterThanOrEqual(12);
  expect(sourceBox!.y).toBeGreaterThan(factBox!.y + factBox!.height);
  await expect(plan.locator("..")).toHaveCSS("border-bottom-width", "1px");
  await card.getByRole("button", { name: "Collapse Woodbury details", exact: true }).click();
  await expect(plan).toBeHidden();
});

test("places the master plan and divider above both desktop columns", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("analytics-consent", "denied"));
  await page.route("**/rest/v1/site_pages?*", (route) => route.fulfill({ json: [] }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/atlantic-county#atlantic-city");

  const card = page.locator("article.town-card#atlantic-city");
  const plan = card.getByRole("link", { name: "2008 Master Plan for Atlantic City", exact: true });
  const details = card.locator(".town-card-details");
  const planRow = card.locator(".town-card-master-plan");
  const population = details.locator("p").filter({ hasText: /^Population:/ }).locator("strong");
  const firstSource = card.locator(".content-source-note strong").first();
  await expect(plan).toBeVisible();
  const [populationBox, planBox, sourceBox] = await Promise.all([
    population.boundingBox(), plan.boundingBox(), firstSource.boundingBox(),
  ]);
  expect(Math.abs(planBox!.x - populationBox!.x)).toBeLessThanOrEqual(2);
  expect(populationBox!.y - (planBox!.y + planBox!.height)).toBeGreaterThanOrEqual(12);
  expect(sourceBox!.x).toBeGreaterThan(populationBox!.x + populationBox!.width);
  await expect(planRow).toHaveCSS("border-bottom-width", "1px");
  const [rowBox, detailsBox] = await Promise.all([planRow.boundingBox(), details.boundingBox()]);
  expect(rowBox!.x).toBeCloseTo(detailsBox!.x);
  expect(rowBox!.width).toBeCloseTo(detailsBox!.width);
  const dividerY = rowBox!.y + rowBox!.height;
  expect(populationBox!.y).toBeGreaterThan(dividerY);
  expect(sourceBox!.y).toBeGreaterThan(dividerY);
});
