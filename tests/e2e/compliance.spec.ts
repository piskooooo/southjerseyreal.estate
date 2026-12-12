import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { insightIndex } from "../../src/content/insights";

const readJson = <T,>(relativePath: string): T => JSON.parse(
  readFileSync(new URL(relativePath, import.meta.url), "utf8"),
) as T;

type ComplianceData = {
  agentLicensedName: string;
  brokerDescriptor: string;
  brokerLegalName: string;
  brokerWebsite: string;
  licensedOfficePhone: string;
  licensedOfficePhoneHref: string;
  realtorMembershipVerified: boolean;
};

const compliance = readJson<ComplianceData>("../../src/content/complianceData.json");
const seoEntries = readJson<Array<{ path: string; title: string; description: string }>>("../../src/content/seoEntries.json");

const routes = seoEntries.map((entry) => entry.path);
const siteUrl = "https://southjerseyreal.estate";
const screenshotDir = "test-results/compliance-screenshots";

const readDistFile = (fileName: string) => readFileSync(
  new URL(`../../dist/${fileName}`, import.meta.url),
  "utf8",
);

const prerenderedHtmlForPath = (path: string) => readDistFile(
  path === "/" ? "index.html" : `${path.slice(1)}.html`,
);

const structuredDataFromHtml = (html: string) => {
  const match = html.match(/<script id="structured-data" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  return match ? JSON.parse(match[1]) as Record<string, unknown> : undefined;
};

async function denyAnalyticsBeforeLoad(page: Page) {
  await page.addInitScript(() => window.localStorage.setItem("analytics-consent", "denied"));
}

async function openHydratedRoute(page: Page, path: string) {
  await denyAnalyticsBeforeLoad(page);
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-seo-prerendered="true"]')).toHaveCount(0);
  await expect(page.locator("#page h1")).toHaveCount(1);
  await expect(page.locator("#page h1")).toBeVisible();
  await page.waitForTimeout(250);
}

test.describe("compliance route crawl", () => {
  for (const entry of seoEntries) {
    test(`${entry.path} has the required rendered disclosure and metadata`, async ({ page }) => {
      await openHydratedRoute(page, entry.path);

      const footerDisclosure = page.locator(".brokerage-disclosure-footer");
      await expect(page.locator(".brokerage-disclosure-header")).toHaveCount(0);
      await expect(footerDisclosure).toBeVisible();
      await expect(footerDisclosure).toContainText(compliance.brokerLegalName);
      await expect(footerDisclosure).toContainText(compliance.brokerDescriptor);
      await expect(footerDisclosure).toContainText(compliance.licensedOfficePhone);
      await expect(footerDisclosure.locator(".brokerage-legal-name")).toHaveAttribute("href", compliance.brokerWebsite);

      const fairHousing = page.locator(".fair-housing-notice");
      await expect(fairHousing).toContainText("Equal Housing Opportunity");
      await expect(fairHousing.getByAltText("Equal Housing Opportunity")).toBeVisible();
      await expect(fairHousing.getByAltText("REALTOR® member logo")).toBeVisible();

      const renderedText = await page.locator("body").innerText();
      expect(renderedText).not.toMatch(/family[- ]friendly|ideal for families|perfect for families|young professionals?|retirees?|empty nesters?/i);
      expect(renderedText).not.toMatch(/safe(?:st)? (?:neighborhood|community|area)|great schools?|excellent schools?|strong schools?|reputable schools?|best school|good schools?/i);
      expect(renderedText).not.toMatch(/most sought[- ]after|exclusive|prestigious|top dollar|sell faster|deliver results/i);

      const imageAltValues = await page.locator("main img").evaluateAll((images) =>
        images.map((image) => image.getAttribute("alt")),
      );
      expect(imageAltValues.every((alt) => Boolean(alt?.trim()))).toBe(true);

      await expect(page).toHaveTitle(entry.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", entry.description);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", entry.title);
      await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", entry.title);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `${siteUrl}${entry.path === "/" ? "/" : entry.path}`,
      );

      const structuredData = await page.locator("#structured-data").textContent();
      const parsedStructuredData = JSON.parse(structuredData || "{}") as Record<string, unknown>;
      const graph = parsedStructuredData["@graph"] as Array<Record<string, unknown>>;
      const website = graph.find((item) => item["@type"] === "WebSite");
      const brokerage = graph.find((item) => item["@id"] === `${siteUrl}/#brokerage`);
      const agent = graph.find((item) => item["@id"] === `${siteUrl}/#agent`);
      expect(website?.name).toBe("South Jersey Real Estate");
      if (["/", "/about", "/contact"].includes(entry.path)) {
        expect(brokerage?.name).toBe(compliance.brokerLegalName);
        expect(brokerage?.description).toBe(compliance.brokerDescriptor);
        expect(brokerage?.telephone).toBe(compliance.licensedOfficePhoneHref.replace("tel:", ""));
        expect((agent?.worksFor as Record<string, unknown>)?.["@id"]).toBe(`${siteUrl}/#brokerage`);
      } else {
        expect(brokerage).toBeUndefined();
        expect(agent).toBeUndefined();
      }

      const prerenderedHtml = prerenderedHtmlForPath(entry.path);
      expect(prerenderedHtml).toContain('data-seo-prerendered="true"');
      expect(prerenderedHtml).not.toContain("brokerage-disclosure-header");
      expect(prerenderedHtml).toContain("brokerage-disclosure-footer");
      expect(prerenderedHtml).toMatch(/<h1>[^<]+<\/h1>/);
      if (entry.path === "/insights") {
        expect(prerenderedHtml).toContain('class="insights-index-page"');
      } else if (entry.path.startsWith("/insights/")) {
        expect(prerenderedHtml).toContain('class="insight-article-page"');
        expect(prerenderedHtml).toContain('class="insight-sources"');
      } else {
        expect(prerenderedHtml).toMatch(/<nav aria-label="Related pages">/);
      }
      expect(structuredDataFromHtml(prerenderedHtml)).toEqual(parsedStructuredData);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
});

test("approved SEO guidance is visible and crawlable on the homepage and selected county pages", async ({ page }) => {
  await openHydratedRoute(page, "/");
  await expect(page.getByText("I'm Arthur Pisko Jr. I grew up in Deptford", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Read Buyer and Seller Guides" })).toHaveAttribute("href", "/insights");
  await expect(page.getByRole("link", { name: "Contact Arthur" })).toHaveAttribute("href", "/contact");

  for (const path of [
    "/atlantic-county",
    "/burlington-county",
    "/camden-county",
    "/cape-may-county",
    "/cumberland-county",
  ]) {
    await openHydratedRoute(page, path);
    await expect(page.getByText("Use these community profiles as a starting point", { exact: false })).toBeVisible();
    await expect(page.getByRole("link", { name: "Read Buyer and Seller Guides" })).toHaveAttribute("href", "/insights");

    const prerenderedHtml = prerenderedHtmlForPath(path);
    expect(prerenderedHtml).toContain("Use these community profiles as a starting point");
    expect(prerenderedHtml).toContain('<a href="/insights">Read Buyer and Seller Guides</a>');
    expect(prerenderedHtml).toMatch(/<a href="\/contact"[^>]*>[^<]*Contact[^<]*<\/a>/);
  }
});

test("homepage merges its regional introduction and buyer-seller actions into two editorial rows", async ({ page }) => {
  await openHydratedRoute(page, "/");

  const welcomeHero = page.locator(".home-welcome-hero");
  await expect(welcomeHero).toBeVisible();
  await expect(welcomeHero.getByText("Explore the towns of South Jersey", { exact: false })).toBeVisible();
  await expect(welcomeHero.getByText("I grew up in Deptford", { exact: false })).toBeVisible();
  await expect(welcomeHero.getByRole("link", { name: "Find a Town" })).toHaveAttribute("href", "/counties");

  const guidanceRow = page.locator(".home-guidance-teaser");
  await expect(guidanceRow).toBeVisible();
  await expect(guidanceRow.locator("img")).toHaveAttribute("alt", /Brick storefronts/);
  await expect(guidanceRow.getByRole("heading", { name: "Buying or selling in South Jersey?" })).toBeVisible();
  await expect(guidanceRow.getByRole("link", { name: "Read Buyer and Seller Guides" })).toHaveAttribute("href", "/insights");
  await expect(guidanceRow.getByRole("link", { name: "Ask about a property" })).toHaveAttribute("href", "/contact");

  await expect(page.locator(".section-actions-home-guidance")).toHaveCount(0);
});

test("guidance CTAs use a compact desktop composition", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });

  await openHydratedRoute(page, "/");
  const homeGuidance = page.locator(".home-guidance-teaser");
  await expect(homeGuidance).toBeVisible();
  expect((await homeGuidance.evaluate((element) => element.getBoundingClientRect().height))).toBeLessThanOrEqual(520);

  await openHydratedRoute(page, "/cape-may-county");
  const countyGuidance = page.locator(".county-support-section-guidance");
  await expect(countyGuidance).toBeVisible();
  expect((await countyGuidance.evaluate((element) => element.getBoundingClientRect().height))).toBeLessThanOrEqual(320);

  const countyGuidanceButtons = countyGuidance.locator(".button");
  await expect(countyGuidanceButtons).toHaveCount(2);
  for (const button of await countyGuidanceButtons.all()) {
    const styles = await button.evaluate((element) => {
      const computed = window.getComputedStyle(element);
      return {
        backgroundColor: computed.backgroundColor,
        borderBottomWidth: computed.borderBottomWidth,
        minHeight: Number.parseFloat(computed.minHeight),
      };
    });
    expect(styles.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(styles.borderBottomWidth).toBe("0px");
    expect(styles.minHeight).toBeGreaterThanOrEqual(60);
  }

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  for (const button of await countyGuidanceButtons.all()) {
    const styles = await button.evaluate((element) => {
      const computed = window.getComputedStyle(element);
      return {
        backgroundColor: computed.backgroundColor,
        borderBottomWidth: computed.borderBottomWidth,
        minHeight: Number.parseFloat(computed.minHeight),
      };
    });
    expect(styles.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(styles.borderBottomWidth).toBe("0px");
    expect(styles.minHeight).toBeGreaterThanOrEqual(60);
  }
});

test("prerendered breadcrumbs use the site hierarchy and omit a one-item home trail", () => {
  const homeGraph = structuredDataFromHtml(prerenderedHtmlForPath("/"))?.["@graph"] as Array<Record<string, unknown>>;
  expect(homeGraph.some((item) => item["@type"] === "BreadcrumbList")).toBe(false);

  const countyGraph = structuredDataFromHtml(prerenderedHtmlForPath("/atlantic-county"))?.["@graph"] as Array<Record<string, unknown>>;
  const breadcrumbs = countyGraph.find((item) => item["@type"] === "BreadcrumbList");
  expect(breadcrumbs?.itemListElement).toEqual([
    expect.objectContaining({ position: 1, name: "Home", item: `${siteUrl}/` }),
    expect.objectContaining({ position: 2, name: "Counties", item: `${siteUrl}/counties` }),
    expect.objectContaining({ position: 3, item: `${siteUrl}/atlantic-county` }),
  ]);
});

test("Insights publishes an editable guide library with article metadata and sources", async ({ page }) => {
  await openHydratedRoute(page, "/insights");
  await expect(page.getByRole("heading", { level: 1, name: "Guides & Local Stories" })).toBeVisible();
  await expect(page.locator(".insight-card")).toHaveCount(insightIndex.articles.length);

  await page.getByRole("link", { name: "A First Look at the New Jersey Homebuying Process" }).click();
  await expect(page).toHaveURL(/\/insights\/new-jersey-homebuying-process$/);
  await expect(page.locator(".insight-article-body > section")).toHaveCount(6);
  await expect(page.locator(".content-source-note")).toHaveCount(3);
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
  await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute("content", "2026-07-25");
  await expect(page.locator('meta[property="article:modified_time"]')).toHaveAttribute("content", "2026-10-19");

  const structuredData = JSON.parse(await page.locator("#structured-data").textContent() || "{}") as Record<string, unknown>;
  const graph = structuredData["@graph"] as Array<Record<string, unknown>>;
  expect(graph.find((item) => item["@type"] === "Article")).toMatchObject({
    headline: "A First Look at the New Jersey Homebuying Process",
    dateModified: "2026-10-19",
  });
});

test("production artifacts include truthful sitemap metadata, canonical redirects, and non-indexable special entries", () => {
  const sitemap = new JSDOM(readDistFile("sitemap.xml"), { contentType: "application/xml" });
  const entries = [...sitemap.window.document.querySelectorAll("urlset > url")];
  const locations = entries.map((entry) => {
    const loc = entry.querySelectorAll(":scope > loc");
    expect(loc).toHaveLength(1);
    return loc[0].textContent;
  });
  expect(locations.sort()).toEqual(routes.map((path) => siteUrl + path).sort());
  for (const lastmod of sitemap.window.document.querySelectorAll("lastmod")) {
    expect(lastmod.textContent).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  }
  sitemap.window.close();

  const redirects = readDistFile("_redirects");
  expect(redirects).toContain("/home / 301");
  expect(redirects).toContain("/main / 301");

  const notFound = readDistFile("404.html");
  expect(notFound).toContain('<meta name="robots" content="noindex, follow"');
  expect(notFound).toContain("This page is not available.");
  expect(notFound).not.toContain('rel="canonical"');
  expect(notFound).not.toContain('id="structured-data"');

  const admin = readDistFile("admin.html");
  expect(admin).toContain('<meta name="robots" content="noindex, nofollow, noarchive"');
  expect(admin).toContain("Opening website editor…");
  expect(admin).not.toContain('rel="canonical"');
  expect(admin).not.toContain('id="structured-data"');
});

test("sitewide footer disclosure remains prominent and readable at 320 pixels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await openHydratedRoute(page, "/about");

  const disclosure = page.locator(".brokerage-disclosure-footer");
  const broker = disclosure.locator(".brokerage-legal-name");
  const agent = disclosure.locator(".agent-license-disclosure");
  const sizes = await page.evaluate(() => ({
    broker: Number.parseFloat(getComputedStyle(document.querySelector(".brokerage-disclosure-footer .brokerage-legal-name")!).fontSize),
    agent: Number.parseFloat(getComputedStyle(document.querySelector(".brokerage-disclosure-footer .agent-license-disclosure")!).fontSize),
  }));

  await expect(disclosure).toBeVisible();
  await expect(broker).toBeVisible();
  await expect(agent).toBeVisible();
  expect(sizes.broker).toBeGreaterThan(sizes.agent);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  await page.locator(".fair-housing-notice a").click();
  await expect(page).toHaveURL(/\/disclaimer$/);
  await expect(page.getByRole("heading", { level: 2, name: "Fair housing" })).toBeVisible();
  await expect(page.locator("main")).toContainText("source of lawful income used for rental or mortgage payments");
});

test("footer brokerage disclosure has no unexplained leading indent", async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 1000 },
    { width: 320, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await openHydratedRoute(page, "/");

    const alignment = await page.locator(".brokerage-disclosure-footer").evaluate((disclosure) => {
      const legalName = disclosure.querySelector(".brokerage-legal-name");
      const agentLine = disclosure.querySelector(".agent-license-disclosure");
      if (!legalName || !agentLine) throw new Error("Footer brokerage disclosure is incomplete.");
      const disclosureLeft = disclosure.getBoundingClientRect().left;
      return {
        legalNameOffset: legalName.getBoundingClientRect().left - disclosureLeft,
        agentLineOffset: agentLine.getBoundingClientRect().left - disclosureLeft,
      };
    });

    expect(alignment.legalNameOffset).toBeLessThanOrEqual(1);
    expect(alignment.agentLineOffset).toBeLessThanOrEqual(1);
  }
});

test("the About portrait does not show stale fallback pixels while published content loads", async ({ page }) => {
  let releaseContentResponse: (() => void) | undefined;
  const contentResponseReleased = new Promise<void>((resolve) => {
    releaseContentResponse = resolve;
  });
  await page.route("**/rest/v1/site_pages?*", async (route) => {
    await contentResponseReleased;
    await route.fulfill({ contentType: "application/json", body: "[]" });
  });

  await denyAnalyticsBeforeLoad(page);
  await page.goto("/about", { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-seo-prerendered="true"]')).toHaveCount(0);

  const portrait = page.locator(".about-portrait");
  await expect(portrait).toHaveClass(/is-loading/);
  await expect(portrait.locator("img")).toHaveCSS("opacity", "0");

  releaseContentResponse?.();
  await expect(portrait).toHaveClass(/is-ready/);
  await expect(portrait.locator("img")).toHaveCSS("opacity", "1");
});

test("Google reviews load and expand within the About page only after activation", async ({ page }) => {
  let reviewRequestCount = 0;
  await page.route("**/functions/v1/google-reviews", async (route) => {
    reviewRequestCount += 1;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        rating: 4.9,
        userRatingCount: 12,
        reviewsUrl: "https://www.google.com/maps/place/example/reviews",
        writeReviewUrl: "",
        attributions: [],
        reviews: [
          {
            id: "places/example/reviews/five-star",
            rating: 5,
            text: "This review expands on the About page.",
            relativePublishTimeDescription: "a month ago",
            publishTime: "2026-06-01T12:00:00Z",
            translated: false,
            author: {
              displayName: "Acceptance Test Reviewer",
              uri: "https://www.google.com/maps/contrib/example",
              photoUri: "",
            },
            googleMapsUri: "https://www.google.com/maps/reviews/example",
            flagContentUri: "https://www.google.com/local/review/rap/example",
          },
          {
            id: "places/example/reviews/one-star",
            rating: 1,
            text: "This low-rated review must remain hidden.",
            relativePublishTimeDescription: "two months ago",
            publishTime: "2026-05-01T12:00:00Z",
            translated: false,
            author: {
              displayName: "Low Rating Test Reviewer",
              uri: "",
              photoUri: "",
            },
            googleMapsUri: "https://www.google.com/maps/reviews/low-rating",
            flagContentUri: "https://www.google.com/local/review/rap/low-rating",
          },
        ],
      }),
    });
  });

  await openHydratedRoute(page, "/about");
  expect(reviewRequestCount).toBe(0);
  await expect(page.getByRole("button", { name: "Load Google reviews" })).toBeVisible();
  await expect(page.getByText("This review expands on the About page.")).toHaveCount(0);

  await page.getByRole("button", { name: "Load Google reviews" }).click();

  await expect(page.getByText("This review expands on the About page.")).toBeVisible();
  await expect(page.getByText("This low-rated review must remain hidden.")).toHaveCount(0);
  await expect(page).toHaveURL(/\/about$/);
  expect(reviewRequestCount).toBe(1);
});

test("contact and newsletter forms show the required consent and legal links", async ({ page }) => {
  await openHydratedRoute(page, "/contact");
  const contactForm = page.locator("form.contact-form");
  await expect(contactForm.locator(".form-consent")).toContainText(
    `By submitting this form, you authorize ${compliance.agentLicensedName} and ${compliance.brokerLegalName}`,
  );
  await expect(contactForm.locator(".form-consent")).toContainText("not consent to receive automated or prerecorded marketing calls or texts");
  await expect(contactForm.locator('a[href="/privacy-policy"]')).toBeVisible();
  await expect(contactForm.locator('a[href="/terms-of-service"]')).toBeVisible();
  const inquiryOptIn = contactForm.getByRole("checkbox", { name: /also send me the weekly south jersey real estate newsletter/i });
  await expect(inquiryOptIn).not.toBeChecked();
  await expect(inquiryOptIn).not.toHaveAttribute("required", "");
  await inquiryOptIn.press("Space");
  await expect(inquiryOptIn).toBeChecked();
  await inquiryOptIn.press("Space");
  await expect(inquiryOptIn).not.toBeChecked();

  await page.goto("/newsletter", { waitUntil: "domcontentloaded" });
  const newsletterForm = page.locator("form.newsletter-form");
  const consent = newsletterForm.locator('input[name="consent"]');
  await expect(consent).not.toBeChecked();
  await expect(consent).toHaveAttribute("required", "");
  await expect(newsletterForm).toContainText("By subscribing, you agree to receive real-estate and local-information emails");
  await expect(newsletterForm.locator('a[href="/privacy-policy"]')).toBeVisible();
  await expect(newsletterForm.locator('a[href="/terms-of-service"]')).toBeVisible();
  await expect(newsletterForm.locator('input[type="checkbox"]')).toHaveCount(1);
});

test("analytics remains off before opt-in and unloads after withdrawal", async ({ page }) => {
  await page.route("https://www.googletagmanager.com/**", (route) => route.abort());
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#ga4-script")).toHaveCount(0);

  await page.getByRole("button", { name: "Accept Analytics" }).click();
  await expect(page.locator("#ga4-script")).toHaveCount(1);
  expect(await page.evaluate(() => window.localStorage.getItem("analytics-consent"))).toBe("granted");

  await page.getByRole("button", { name: "Cookie Settings" }).click();
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(page.locator("#ga4-script")).toHaveCount(0);
  expect(await page.evaluate(() => window.localStorage.getItem("analytics-consent"))).toBe("denied");

  await page.getByRole("button", { name: "Cookie Settings" }).click();
  await page.getByRole("button", { name: "Accept Analytics" }).click();
  await expect(page.locator("#ga4-script")).toHaveCount(1);
  expect(await page.evaluate(() => window.localStorage.getItem("analytics-consent"))).toBe("granted");
});

test("optional support link keeps the newsletter free and records a GA4 outbound click", async ({ page }) => {
  await page.route("https://www.googletagmanager.com/**", (route) => route.abort());
  await page.setViewportSize({ width: 320, height: 900 });
  await openHydratedRoute(page, "/newsletter");
  await page.getByRole("button", { name: "Cookie Settings" }).click();
  await page.getByRole("button", { name: "Accept Analytics" }).click();

  const support = page.locator(".site-footer-support");
  const supportLink = support.getByRole("link", { name: "Support SJRE", exact: true });
  await expect(support).toContainText("Optional support. The newsletter remains free.");
  await expect(supportLink).toHaveAttribute(
    "href",
    "https://ko-fi.com/southjerseyrealestate?utm_source=southjerseyreal.estate&utm_medium=website&utm_campaign=sjre_support",
  );
  await expect(supportLink).toHaveAttribute("target", "_blank");
  await expect(supportLink).toHaveAttribute("rel", "noreferrer");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  await supportLink.dispatchEvent("click");
  const analytics = await page.evaluate(() => (window.dataLayer || []).map((entry) => Array.from(entry as ArrayLike<unknown>)));
  expect(analytics).toEqual(expect.arrayContaining([
    expect.arrayContaining(["event", "outbound_click", expect.objectContaining({
      destination_type: "external",
      link_source: "footer_support",
      link_url: "https://ko-fi.com/southjerseyrealestate",
    })]),
  ]));
});

test("unpaid providers and paid local advertising remain separate", async ({ page }) => {
  await page.route("https://www.googletagmanager.com/**", (route) => route.abort());
  await page.setViewportSize({ width: 320, height: 900 });
  await openHydratedRoute(page, "/partners");
  await page.getByRole("button", { name: "Cookie Settings" }).click();
  await page.getByRole("button", { name: "Accept Analytics" }).click();
  await expect(page.locator("#ga4-script")).toHaveCount(1);
  const main = page.locator("main");
  await expect(main).toContainText("Unpaid directory");
  await expect(main).toContainText("receive no fee or other compensation");
  await expect(main).toContainText("You are free to choose any provider");
  await expect(main).toContainText("not a guarantee or warranty");
  await expect(page.locator("footer")).toContainText(compliance.brokerLegalName);
  const partnerPanel = page.locator("#partners-and-vendors");
  await partnerPanel.locator("summary").click();
  await expect(main).toContainText("HomeBase CRM is owned by Fat Cat Finance, LLC");
  await expect(main).toContainText("no payment or cross-ownership relationship");
  await expect(main).toContainText("disclosed brokerage affiliation, not a paid directory placement");
  const homeBaseLink = partnerPanel.getByRole("link", { name: "Visit HomeBase CRM", exact: true });
  const brokerageLink = partnerPanel.getByRole("link", { name: "Visit The Plum Real Estate Group", exact: true });
  await expect(homeBaseLink).toHaveAttribute("target", "_blank");
  await expect(homeBaseLink).toHaveAttribute("rel", "noreferrer");
  await expect(brokerageLink).toHaveAttribute("target", "_blank");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await homeBaseLink.dispatchEvent("click");
  await brokerageLink.dispatchEvent("click");
  const partnerAnalytics = await page.evaluate(() => (window.dataLayer || []).map((entry) => Array.from(entry as ArrayLike<unknown>)));
  expect(partnerAnalytics).toEqual(expect.arrayContaining([
    expect.arrayContaining(["event", "outbound_click", expect.objectContaining({
      destination_type: "external",
      link_source: "content_button",
      link_url: "https://homebasecrm.com/",
    })]),
    expect.arrayContaining(["event", "outbound_click", expect.objectContaining({
      destination_type: "external",
      link_source: "content_button",
      link_url: "https://www.theplumrealestategroup.com/",
    })]),
  ]));
  await page.locator("#mortgage-professionals summary").click();
  await expect(main).toContainText("Sam Hamilton");
  await expect(main).toContainText("NMLS #1094595");
  await expect(main).toContainText("Terri Santiago-Parker");
  await expect(main.locator('a[href="https://lo.citizensbank.com/nj/marlton/drew-whipple"]')).toBeVisible();
  await page.locator("#title-companies summary").click();
  await expect(main).toContainText("Foundation Title, LLC");
  await expect(main).not.toContainText("Signature Title Agency");

  await openHydratedRoute(page, "/advertise");
  const advertising = page.locator("main");
  await expect(advertising).toContainText("not part of a real estate transaction");
  await expect(advertising).toContainText("Paid advertisement");
  await expect(advertising).toContainText("separate from the unpaid Real Estate Provider Directory");
  await advertising.locator("#advertising-options summary").click();
  await expect(advertising).toContainText("County or town placement");
});

test("desktop folders switch without overlap and support keyboard dismissal", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openHydratedRoute(page, "/");
  const counties = page.getByRole("button", { name: "Counties menu" });
  const connect = page.getByRole("button", { name: "Connect menu" });

  await counties.click();
  await expect(counties).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#counties-menu")).toBeVisible();
  await connect.hover();
  await expect(counties).toHaveAttribute("aria-expanded", "false");
  await expect(connect).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#counties-menu")).toBeHidden();
  await expect(page.locator("#connect-menu")).toBeVisible();

  await page.mouse.move(0, 0);
  await page.locator(".brand").focus();
  await counties.focus();
  await expect(counties).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await expect(counties).toHaveAttribute("aria-expanded", "true");
  await expect(connect).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Escape");
  await expect(counties).toHaveAttribute("aria-expanded", "false");
  await expect(counties).toBeFocused();

  await connect.click();
  await page.locator("#page h1").click();
  await expect(connect).toHaveAttribute("aria-expanded", "false");
});

test("connect cards are text-only and the newsletter heading stays inside its column", async ({ page }) => {
  await page.setViewportSize({ width: 1807, height: 797 });
  await openHydratedRoute(page, "/connect");
  await expect(page.locator(".hub-page-connect .hub-card")).toHaveCount(9);
  await expect(page.locator(".hub-page-connect .hub-card-media")).toHaveCount(0);

  await openHydratedRoute(page, "/newsletter");

  for (const viewport of [
    { width: 1807, height: 797 },
    { width: 1280, height: 900 },
    { width: 1024, height: 768 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    const layout = await page.locator(".newsletter-section").evaluate((section) => {
      const heading = section.querySelector<HTMLElement>(".newsletter-copy h1");
      const form = section.querySelector<HTMLElement>(".newsletter-form");
      if (!heading || !form) throw new Error("Newsletter heading or form is missing");

      const headingRect = heading.getBoundingClientRect();
      const formRect = form.getBoundingClientRect();
      const verticallyAligned = headingRect.top < formRect.bottom && headingRect.bottom > formRect.top;

      return {
        headingFits: heading.scrollWidth <= heading.clientWidth + 1,
        overlapsForm: verticallyAligned && headingRect.left + heading.scrollWidth > formRect.left,
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });

    expect(layout.headingFits).toBe(true);
    expect(layout.overlapsForm).toBe(false);
    expect(layout.pageOverflow).toBeLessThanOrEqual(1);
  }
});

test("hub labels, history, mobile navigation, analytics, and missing routes behave correctly", async ({ page }) => {
  await page.route("https://www.googletagmanager.com/**", (route) => route.abort());
  await page.addInitScript(() => window.localStorage.setItem("analytics-consent", "granted"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const testOrigin = new URL(page.url()).origin;

  const desktopNav = page.locator(".desktop-nav");
  await desktopNav.getByRole("link", { name: "Counties", exact: true }).click();
  await expect(page).toHaveURL(/\/counties$/);
  await expect(page.getByRole("heading", { level: 1, name: "South Jersey Counties" })).toBeVisible();
  await expect(desktopNav.getByRole("link", { name: "Counties", exact: true })).toHaveAttribute("aria-current", "page");

  const analyticsCommands = await page.evaluate(() => (window.dataLayer || []).map((entry) => Array.from(entry as ArrayLike<unknown>)));
  expect(analyticsCommands).toEqual(expect.arrayContaining([
    expect.arrayContaining(["event", "internal_link_click", expect.objectContaining({
      destination_type: "internal",
      link_url: "/counties",
      link_source: "header_hub",
    })]),
  ]));
  expect(JSON.stringify(analyticsCommands)).not.toContain("link_text");

  const pageViews = analyticsCommands.filter((entry) => entry[0] === "event" && entry[1] === "page_view");
  expect(pageViews).toHaveLength(2);
  expect(pageViews[1]).toEqual(expect.arrayContaining([
    "event",
    "page_view",
    expect.objectContaining({
      page_location: `${testOrigin}/counties`,
      page_path: "/counties",
      page_referrer: `${testOrigin}/`,
    }),
  ]));

  await desktopNav.getByRole("link", { name: "Connect", exact: true }).click();
  await expect(page).toHaveURL(/\/connect$/);
  await expect(page.getByRole("heading", { level: 1, name: "Connect and Explore" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/counties$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await page.locator("#mobile-menu").getByRole("link", { name: "Connect", exact: true }).click();
  await expect(page).toHaveURL(/\/connect$/);
  await expect(page.locator("#mobile-menu")).not.toHaveClass(/is-open/);

  await page.goto("/a-page-that-does-not-exist", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1, name: "This page is not available." })).toBeVisible();
  await expect(page).toHaveTitle("Page Not Found | South Jersey Real Estate");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator("#structured-data")).toHaveCount(0);
  await page.getByRole("link", { name: "Return Home" }).click();
  await expect(page).toHaveURL(/\/$/);
});

for (const route of ["/", "/counties", "/connect", "/atlantic-county", "/contact", "/partners", "/insights", "/insights/new-jersey-homebuying-process", "/privacy-policy"]) {
  test(`automated WCAG checks pass on ${route}`, async ({ page }) => {
    await openHydratedRoute(page, route);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations).toEqual([]);
  });
}

test("homepage preserves the oversized headline overlap on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1653, height: 900 });
  await openHydratedRoute(page, "/");

  const composition = await page.evaluate(() => {
    const heading = document.querySelector<HTMLElement>(".hero-copy h1, .hero-copy h2");
    const image = document.querySelector<HTMLElement>(".hero-image");
    if (!heading || !image) return null;

    const headingRect = heading.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    const headingStyle = getComputedStyle(heading);

    return {
      headingWidth: headingRect.width,
      imageLeft: imageRect.left,
      overlap: headingRect.right - imageRect.left,
      viewportWidth: window.innerWidth,
      whiteSpace: headingStyle.whiteSpace,
    };
  });

  expect(composition).not.toBeNull();
  expect(composition!.whiteSpace).toBe("nowrap");
  expect(composition!.headingWidth).toBeGreaterThan(composition!.viewportWidth * 0.75);
  expect(composition!.overlap).toBeGreaterThan(300);
  expect(composition!.imageLeft).toBeGreaterThan(0);
});

test("first-time visitors receive the light editorial theme", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.removeItem("site-theme"));
  await openHydratedRoute(page, "/");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
});

test("dark mode uses the midnight editorial palette and integrated form fields", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.removeItem("site-theme"));
  await openHydratedRoute(page, "/");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();

  const palette = await page.evaluate(() => {
    const styles = getComputedStyle(document.documentElement);
    return {
      background: styles.getPropertyValue("--bg").trim(),
      text: styles.getPropertyValue("--text").trim(),
      brand: styles.getPropertyValue("--brand").trim(),
      button: styles.getPropertyValue("--button").trim(),
      focus: styles.getPropertyValue("--focus").trim(),
    };
  });

  expect(palette).toEqual({
    background: "#0a0e14",
    text: "#f7f5ef",
    brand: "#78add0",
    button: "#d7bd7a",
    focus: "#f0d32b",
  });

  await page.getByRole("link", { name: "Contact", exact: true }).first().click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const fieldColors = await page.locator(".contact-form input").first().evaluate((field) => {
    const styles = getComputedStyle(field);
    return { background: styles.backgroundColor, text: styles.color, border: styles.borderColor };
  });

  expect(fieldColors).toEqual({
    background: "rgb(17, 24, 33)",
    text: "rgb(247, 245, 239)",
    border: "rgb(96, 117, 138)",
  });
});

test("town expansion keeps directory order and desktop layout stable", async ({ page }) => {
  await page.setViewportSize({ width: 1640, height: 900 });
  await openHydratedRoute(page, "/cape-may-county");

  const headings = page.locator(".town-card h3");
  const originalOrder = await headings.allTextContents();

  for (const town of ["Wildwood", "Wildwood Crest"]) {
    await page.getByRole("button", { name: `Expand ${town} details`, exact: true }).click();
    await expect(headings).toHaveText(originalOrder);

    const card = page.locator(".town-card", { has: page.getByRole("heading", { name: town, exact: true }) });
    const layout = await card.evaluate((element) => {
      const media = element.querySelector<HTMLElement>(".town-card-media")?.getBoundingClientRect();
      const body = element.querySelector<HTMLElement>(".town-card-body")?.getBoundingClientRect();
      return media && body ? {
        mediaLeft: media.left,
        mediaRight: media.right,
        bodyLeft: body.left,
        bodyWidth: body.width,
      } : null;
    });

    expect(layout).not.toBeNull();
    expect(layout!.mediaLeft).toBeLessThan(layout!.bodyLeft);
    expect(layout!.mediaRight).toBeLessThanOrEqual(layout!.bodyLeft + 1);
    expect(layout!.bodyWidth).toBeGreaterThan(500);

    await page.getByRole("button", { name: `Collapse ${town} details`, exact: true }).click();
  }
});

test("town hashes open shareable expanded community links", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/cape-may-county#wildwood", { waitUntil: "domcontentloaded" });

  const wildwood = page.locator("#wildwood");
  const collapseButton = page.getByRole("button", { name: "Collapse Wildwood details", exact: true });
  await expect(collapseButton).toHaveAttribute("aria-expanded", "true");
  await expect(page).toHaveURL(/\/cape-may-county#wildwood$/);
  await expect.poll(async () => wildwood.evaluate((element) => {
    const rectangle = element.getBoundingClientRect();
    return rectangle.top >= 0 && rectangle.top < window.innerHeight;
  })).toBe(true);

  await collapseButton.click();
  await expect(page).toHaveURL(/\/cape-may-county$/);
  await expect(page.getByRole("button", { name: "Expand Wildwood details", exact: true })).toHaveAttribute("aria-expanded", "false");

  await page.goBack();
  await expect(page).toHaveURL(/\/cape-may-county#wildwood$/);
  await expect(page.getByRole("button", { name: "Collapse Wildwood details", exact: true })).toHaveAttribute("aria-expanded", "true");

  await page.goForward();
  await expect(page).toHaveURL(/\/cape-may-county$/);
  await expect(page.getByRole("button", { name: "Expand Wildwood details", exact: true })).toHaveAttribute("aria-expanded", "false");

  await page.getByRole("button", { name: "Expand Wildwood Crest details", exact: true }).click();
  await expect(page).toHaveURL(/\/cape-may-county#wildwood-crest$/);
});

test("partner resource links stack without overlap", async ({ page }) => {
  await page.setViewportSize({ width: 1640, height: 900 });
  await openHydratedRoute(page, "/partners");

  const panel = page.locator("#partners-and-vendors");
  await panel.locator("summary").click();
  const buttons = panel.locator(".resource-panel-content .button");
  await expect(buttons).toHaveCount(2);

  const rectangles = await buttons.evaluateAll((elements) => elements.map((element) => {
    const rectangle = element.getBoundingClientRect();
    return { top: rectangle.top, bottom: rectangle.bottom, width: rectangle.width };
  }));

  expect(rectangles[0].width).toBeGreaterThan(100);
  expect(rectangles[1].top).toBeGreaterThanOrEqual(rectangles[0].bottom);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

const countyTownCounts = {
  "/atlantic-county": 23,
  "/burlington-county": 40,
  "/camden-county": 34,
  "/cape-may-county": 16,
  "/cumberland-county": 14,
  "/gloucester-county": 24,
  "/salem-county": 15,
} as const;

for (const [route, expectedCount] of Object.entries(countyTownCounts)) {
  test(`${route} loads credited community images`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openHydratedRoute(page, route);

    const cards = page.locator(".town-card");
    const images = cards.locator(".town-card-media img");
    const credits = cards.locator(".town-card-image-credit");
    await expect(cards).toHaveCount(expectedCount);
    await expect(images).toHaveCount(expectedCount);
    await expect(credits).toHaveCount(expectedCount);

    await images.evaluateAll(async (elements) => {
      for (const image of elements) {
        image.scrollIntoView({ block: "center" });
        await new Promise((resolve) => window.setTimeout(resolve, 15));
      }
      await Promise.all(elements.map((element) => {
        const image = element as HTMLImageElement;
        if (image.complete) return Promise.resolve();
        return new Promise<void>((resolve) => {
          image.addEventListener("load", () => resolve(), { once: true });
          image.addEventListener("error", () => resolve(), { once: true });
        });
      }));
      window.scrollTo(0, 0);
    });

    const imageState = await images.evaluateAll((elements) => elements.map((element) => {
      const image = element as HTMLImageElement;
      return {
        alt: image.alt,
        loaded: image.complete && image.naturalWidth > 0,
        src: image.getAttribute("src"),
      };
    }));
    expect(imageState.every(({ alt, loaded, src }) =>
      Boolean(alt.trim()) && loaded && src?.startsWith("/assets/community/"),
    )).toBe(true);

    const attributionState = await credits.evaluateAll((elements) => elements.map((element) => {
      const links = Array.from(element.querySelectorAll<HTMLAnchorElement>("a"));
      return {
        commonsSource: links[0]?.href.startsWith("https://commons.wikimedia.org/wiki/File:"),
        licenseSource: links[1]?.href.startsWith("https://"),
      };
    }));
    expect(attributionState.every(({ commonsSource, licenseSource }) => commonsSource && licenseSource)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  });
}

test("representative desktop and mobile screenshots render without overflow", async ({ page }) => {
  for (const route of ["/", "/counties", "/connect", "/atlantic-county", "/contact", "/partners"]) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await openHydratedRoute(page, route);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator(".brokerage-disclosure-header")).toHaveCount(0);
    await expect(page.locator(".brokerage-disclosure-footer")).toHaveCount(1);
    await page.screenshot({ path: `${screenshotDir}/desktop-${route === "/" ? "home" : route.slice(1)}.png` });
  }

  for (const route of ["/", "/counties", "/connect", "/contact", "/partners"]) {
    await page.setViewportSize({ width: 320, height: 900 });
    await openHydratedRoute(page, route);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator(".brokerage-disclosure-header")).toHaveCount(0);
    await expect(page.locator(".brokerage-disclosure-footer")).toHaveCount(1);
    await expect(page.locator("#page h1")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `${screenshotDir}/mobile-${route === "/" ? "home" : route.slice(1)}.png` });
  }
});
