import { describe, expect, it } from "vitest";
import {
  buyerAgencyParagraph,
  buyerAgencyReviewDate,
  buyerAgencySource,
  buyerGuidePath,
  legacyBuyerAgencyParagraph,
  legacyBuyerAgencySource,
  previousBuyerReviewDate,
} from "./buyerAgencyRevision";
import legacySummaries from "./legacyCommunitySummaries.json";
import { countyNav } from "./navigation";
import { siteUrl } from "./seo";
import { localStoryCards } from "./localStories";
import { workingWithAgentGuidePath } from "./workingWithAgentGuide";
import {
  managedContentSeeds,
  normalizeManagedContent,
  SITEWIDE_CONTENT_KEY,
  validateManagedContentForPublish,
  type ManagedPageDocument,
  type SitewideContent,
} from "./siteEditor";

describe("published site review updates", () => {
  it("validates optional story dates before publishing the featured links", () => {
    const index = structuredClone(managedContentSeeds.get("/insights")) as ManagedPageDocument;
    const card = index.insightIndex!.articles.at(-1)!;
    card.storyDate = "2026-13-11";
    expect(() => validateManagedContentForPublish("/insights", index)).toThrow(/date/i);
    card.storyDate = "";
    expect(() => validateManagedContentForPublish("/insights", index)).not.toThrow();
  });

  it("keeps published section destinations stable when guide questions are simplified", async () => {
    const { insightSectionId } = await import("./insightSections");
    const path = "/insights/home-inspections-and-repair-questions";
    const saved = structuredClone(managedContentSeeds.get(path)) as ManagedPageDocument;
    const sections = saved.insightArticle!.sections;
    sections[0].heading = "My inspection notes";
    sections[3].heading = "Evaluate repair and credit choices on their actual terms";
    const current = (normalizeManagedContent(path, saved) as ManagedPageDocument).insightArticle!.sections;
    expect(current[0].heading).toBe("My inspection notes");
    expect(current[3].heading).toBe("Should I ask for repairs or a credit?");
    expect(insightSectionId(current[3].heading, 3)).toBe("evaluate-repair-and-credit-choices-on-their-actual-terms");
  });

  it("updates old navigation while preserving custom links", () => {
    const old = structuredClone(managedContentSeeds.get(SITEWIDE_CONTENT_KEY)) as SitewideContent;
    old.header.connectLinks = [{ label: "Insights", path: "/insights" }, { label: "My guides", path: "/insights" }];
    const updated = normalizeManagedContent(SITEWIDE_CONTENT_KEY, old) as SitewideContent;
    expect(updated.header.connectLinks.map(link => link.label)).toEqual(["Guides & Local Stories", "My guides"]);
  });

  it("upgrades the old dated sample while respecting hidden samples and edits", () => {
    const saved = structuredClone(managedContentSeeds.get("/newsletter")) as ManagedPageDocument;
    const sample = saved.newsletter!.sample!;
    Reflect.deleteProperty(sample, "sourceLabel");
    Reflect.deleteProperty(sample, "sourceUrl");
    Object.assign(sample, {
      visible: false,
      heading: "A taste of the newsletter",
      dateLabel: "Excerpt · October 20, 2026",
      paragraphs: [
        "For buyers, compare the full payment and the terms available on the specific home. For sellers, look closely at nearby competing listings and recent sales before setting a price.",
        "A little more flexibility can help both sides reach a workable agreement. The best starting point is still the property, the neighborhood, and the numbers that fit your situation.",
      ],
    });
    const normalize = () => (normalizeManagedContent("/newsletter", saved) as ManagedPageDocument).newsletter!.sample!;
    expect(normalize()).toMatchObject({ visible: false, dateLabel: "Excerpt · December 8, 2026", sourceLabel: "42 Freeway" });
    sample.paragraphs[0] = "An edited sample";
    expect(normalize()).toEqual({ ...sample, sourceLabel: "", sourceUrl: "" });
  });

  it("links only the original excerpt, preserves editor choices and rejects incomplete or unsafe citations", () => {
    const saved = structuredClone(managedContentSeeds.get("/newsletter")) as ManagedPageDocument;
    const newsletter = saved.newsletter!;
    newsletter.heading = "Newsletter";
    newsletter.introduction = "Get one email a week about South Jersey homes, local development and the housing market.";
    newsletter.note = "No spam. No daily blast. Just useful local notes focused on South Jersey once a week.";
    newsletter.confirmationMessage = "Your email is confirmed. Welcome to the newsletter.";
    const sample = newsletter.sample!;
    const normalize = () => (normalizeManagedContent("/newsletter", saved) as ManagedPageDocument).newsletter!;
    Reflect.deleteProperty(sample, "sourceLabel");
    Reflect.deleteProperty(sample, "sourceUrl");
    expect.soft(normalize()).toMatchObject({
      heading: "Weekly South Jersey real estate news",
      introduction: "Follow local development, home prices and news from South Jersey towns.",
      note: "One email a week. Unsubscribe anytime.",
      confirmationMessage: "Thanks for following the confirmation link. You can close this page.",
      sample: { sourceLabel: "42 Freeway", sourceUrl: expect.stringContaining("https://42freeway.com/") },
    });
    newsletter.heading = "My weekly email";
    sample.heading = "New local project";
    expect(normalize()).toMatchObject({ heading: newsletter.heading, sample: { sourceLabel: "", sourceUrl: "" } });
    sample.sourceUrl = "https://example.org/report";
    expect(normalize().sample?.sourceLabel).toBe("");
    expect(() => validateManagedContentForPublish("/newsletter", saved)).toThrow(/sample source/i);
    sample.sourceLabel = "Township report";
    expect(normalize().sample).toEqual(sample);
    expect(() => validateManagedContentForPublish("/newsletter", saved)).not.toThrow();
    for (const url of ["", "javascript:alert(1)", "https://user@example.org/", "http://example.org/"]) {
      sample.sourceUrl = url;
      expect(() => validateManagedContentForPublish("/newsletter", saved)).toThrow(/sample source/i);
    }
    sample.sourceLabel = sample.sourceUrl = "";
    expect(() => validateManagedContentForPublish("/newsletter", saved)).not.toThrow();
  });

  it("drops a stale source on an edited excerpt without restoring one removed by the owner", () => {
    const saved = structuredClone(managedContentSeeds.get("/newsletter")) as ManagedPageDocument;
    const sample = saved.newsletter!.sample!;
    const normalize = () => (normalizeManagedContent("/newsletter", saved) as ManagedPageDocument).newsletter!.sample!;
    const heading = sample.heading;
    sample.heading = "A different story";
    expect(() => validateManagedContentForPublish("/newsletter", saved)).toThrow(/sample source/i);
    expect(normalize()).toMatchObject({ sourceLabel: "", sourceUrl: "" });
    sample.heading = heading;
    sample.sourceLabel = sample.sourceUrl = "";
    expect(normalize()).toEqual(sample);
  });

  it.each(["before-deptford-mall", "glassboro-camden-line", "municipal-records-permits-and-zoning"])("adds a single editable newsletter link on %s", slug => {
    const path = "/insights/" + slug;
    const saved = structuredClone(managedContentSeeds.get(path)) as ManagedPageDocument;
    const links = saved.insightArticle!.relatedLinks;
    const normalize = (value: ManagedPageDocument) => normalizeManagedContent(path, value) as ManagedPageDocument;
    const newsletterLink = links.find(link => link.href === "/newsletter");
    expect(newsletterLink?.label).toMatch(/weekly/i);
    links.splice(links.indexOf(newsletterLink!), 1);
    delete saved.insightNewsletterLinksVersion;
    const updated = normalize(saved);
    expect(updated.insightArticle!.relatedLinks).toContainEqual(newsletterLink);
    updated.insightArticle!.relatedLinks = structuredClone(links);
    expect(normalize(updated).insightArticle!.relatedLinks).toEqual(links);
    links.push({ label: "My newsletter", href: siteUrl + "/newsletter/#newsletter-sample" });
    expect(normalize(saved).insightArticle!.relatedLinks).toEqual(links);
  });
});

describe("inquiry newsletter FAQ", () => {
  it("updates the earlier answer and preserves owner edits", () => {
    const legacy = structuredClone(managedContentSeeds.get("/faq")) as ManagedPageDocument;
    const answer = legacy.resourcePage!.panels.find((panel) => panel.id === "communications")!.blocks[1];
    answer.text = "No. The contact form only authorizes a response to your inquiry. Newsletter signup is separate and includes an email confirmation.";
    const normalize = () => (normalizeManagedContent("/faq", legacy) as ManagedPageDocument)
      .resourcePage!.panels.find((panel) => panel.id === "communications")!.blocks[1].text;
    expect(normalize()).toContain("Select the newsletter checkbox on the contact form");
    answer.text = "Owner-written newsletter guidance.";
    expect(normalize()).toBe(answer.text);
  });
});

describe("reviewed town introduction upgrades", () => {
  const legacyCounties = legacySummaries.counties as Record<string, Array<{
    id: string;
    summary: string;
    sources: Array<{ tag: string; text: string; href: string; accessed: string }>;
  }>>;

  it("upgrades all 166 unchanged published summaries and sources without changing historical details", () => {
    let upgraded = 0;
    for (const [path, entries] of Object.entries(legacyCounties)) {
      const seed = managedContentSeeds.get(path) as ManagedPageDocument;
      const legacy = structuredClone(seed);
      delete legacy.communitySummariesVersion;
      for (const entry of entries) {
        const town = legacy.page.sections.find((section) => section.id === entry.id)!;
        town.blocks[1].text = entry.summary;
        town.blocks = town.blocks.filter((block) => block.tag !== "SOURCE");
        town.blocks.push(...structuredClone(entry.sources));
      }
      const original = structuredClone(legacy);
      const normalized = normalizeManagedContent(path, legacy) as ManagedPageDocument;
      expect(legacy).toEqual(original);
      expect(normalized.communitySummariesVersion).toBe(1);
      for (const entry of entries) {
        const town = normalized.page.sections.find((section) => section.id === entry.id)!;
        const seedTown = seed.page.sections.find((section) => section.id === entry.id)!;
        const originalTown = original.page.sections.find((section) => section.id === entry.id)!;
        expect(town.blocks[1]).toEqual(seedTown.blocks[1]);
        expect(town.blocks[1].text).not.toBe(entry.summary);
        expect(town.blocks.slice(2).filter((block) => block.tag !== "SOURCE"))
          .toEqual(originalTown.blocks.slice(2).filter((block) => block.tag !== "SOURCE"));
        expect(town.blocks.filter((block) => block.tag === "SOURCE"))
          .toEqual(seedTown.blocks.filter((block) => block.tag === "SOURCE"));
        expect(town.images).toEqual(originalTown.images);
        upgraded++;
      }
      expect(normalizeManagedContent(path, structuredClone(normalized))).toEqual(normalized);
      expect(() => validateManagedContentForPublish(path, normalized)).not.toThrow();
    }
    expect(upgraded).toBe(166);
  });

  it("preserves custom summaries, source edits, card removals, and ordering during an older-version upgrade", () => {
    const path = "/camden-county";
    const draft = structuredClone(managedContentSeeds.get(path)) as ManagedPageDocument;
    draft.communitySummariesVersion = 0;
    const [first, second, removed] = legacyCounties[path];
    const firstTown = draft.page.sections.find((section) => section.id === first.id)!;
    firstTown.blocks[1].text = "The owner's introduction has its own local observations and wording.";
    const customFirst = structuredClone(firstTown);
    const secondTown = draft.page.sections.find((section) => section.id === second.id)!;
    secondTown.blocks[1].text = second.summary;
    const source = { ...second.sources[0], text: "Owner's source label", accessed: "2026-09-01" };
    secondTown.blocks = secondTown.blocks.filter((block) => block.tag !== "SOURCE");
    secondTown.blocks.push(source);
    const customDetail = { tag: "P", text: "Owner's additional expanded detail." };
    secondTown.blocks.push(customDetail);
    draft.page.sections = draft.page.sections.filter((section) => section.id !== removed.id).reverse();
    const normalized = normalizeManagedContent(path, draft) as ManagedPageDocument;
    expect(normalized.page.sections.map((section) => section.id)).toEqual(draft.page.sections.map((section) => section.id));
    expect(normalized.page.sections.find((section) => section.id === first.id)).toEqual(customFirst);
    const upgraded = normalized.page.sections.find((section) => section.id === second.id)!;
    expect(upgraded.blocks).toContainEqual(source);
    expect(upgraded.blocks).toContainEqual(customDetail);
    expect(upgraded.blocks[1].text).not.toBe(second.summary);
    const hrefs = upgraded.blocks.filter((block) => block.tag === "SOURCE").map((block) => block.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(normalized.page.sections.some((section) => section.id === removed.id)).toBe(false);
  });

  it("preserves intentional later reverts and edits in a versioned document", () => {
    const path = "/burlington-county";
    const draft = structuredClone(managedContentSeeds.get(path)) as ManagedPageDocument;
    draft.communitySummariesVersion = 1;
    const first = legacyCounties[path][0];
    const town = draft.page.sections.find((section) => section.id === first.id)!;
    town.blocks[1].text = first.summary;
    town.blocks = town.blocks.filter((block) => block.tag !== "SOURCE");
    const intro = draft.page.sections.find((section) => section.kind === "intro")!;
    const date = intro.blocks.find((block) => block.text.startsWith("Community introductions updated "))!;
    date.text = "Owner's preferred revision note.";
    expect(normalizeManagedContent(path, draft)).toEqual(draft);
  });
});

const selectedCountyGuides = {
  "/counties": [
    { tag: "A", text: "How to compare towns", href: "/insights/questions-before-choosing-a-community" },
  ],
  "/camden-county": [
    { tag: "A", text: "Preparing to sell a New Jersey home", href: "/insights/preparing-to-sell-a-new-jersey-home" },
    { tag: "A", text: "Researching municipal records, permits, and zoning", href: "/insights/municipal-records-permits-and-zoning" },
  ],
  "/atlantic-county": [
    { tag: "A", text: "Coastal property due diligence for a shore home", href: "/insights/coastal-property-due-diligence" },
  ],
  "/burlington-county": [
    { tag: "A", text: "Researching a property beyond the listing", href: "/insights/researching-a-south-jersey-property" },
    { tag: "A", text: "Researching municipal records, permits, and zoning", href: "/insights/municipal-records-permits-and-zoning" },
  ],
  "/cape-may-county": [
    { tag: "A", text: "Coastal property due diligence for a shore home", href: "/insights/coastal-property-due-diligence" },
  ],
  "/cumberland-county": [
    { tag: "A", text: "Researching a property beyond the listing", href: "/insights/researching-a-south-jersey-property" },
    { tag: "A", text: "Researching a home with wells, septic, or acreage", href: "/insights/wells-septic-acreage-and-environmental-constraints" },
  ],
  "/gloucester-county": [
    { tag: "A", text: "Researching a property beyond the listing", href: "/insights/researching-a-south-jersey-property" },
    { tag: "A", text: "Researching municipal records, permits, and zoning", href: "/insights/municipal-records-permits-and-zoning" },
  ],
  "/salem-county": [
    { tag: "A", text: "Researching a property beyond the listing", href: "/insights/researching-a-south-jersey-property" },
    { tag: "A", text: "Researching a home with wells, septic, or acreage", href: "/insights/wells-septic-acreage-and-environmental-constraints" },
  ],
} as const;

describe("selected county contextual guide links", () => {
  const guideHrefs = new Set<string>(Object.values(selectedCountyGuides).flat().map((link) => link.href));

  it("seeds the selected links on the Counties hub and in all seven county introductions", () => {
    expect(Object.keys(selectedCountyGuides).sort()).toEqual(["/counties", ...countyNav.map((county) => county.path)].sort());
    for (const [pageKey, expected] of Object.entries(selectedCountyGuides)) {
      const document = managedContentSeeds.get(pageKey) as ManagedPageDocument;
      const intro = document.page.sections[0];
      expect(intro.blocks.filter((block) => guideHrefs.has(block.href || ""))).toEqual(expected);
      expect(document.page.sections.slice(1).flatMap((section) => section.blocks)
        .filter((block) => guideHrefs.has(block.href || ""))).toEqual([]);
      expect(document.countyGuideLinksVersion).toBe(1);
      expect(normalizeManagedContent(pageKey, structuredClone(document))).toEqual(document);
      expect(() => validateManagedContentForPublish(pageKey, document)).not.toThrow();
    }
  });

  it("upgrades raw missing and older versions once, appending only missing destinations", () => {
    for (const [pageKey, guides] of Object.entries(selectedCountyGuides)) {
      for (const previousVersion of [undefined, 0]) {
        const legacy = structuredClone(managedContentSeeds.get(pageKey)) as ManagedPageDocument;
        if (previousVersion === undefined) delete legacy.countyGuideLinksVersion;
        else legacy.countyGuideLinksVersion = previousVersion;
        const intro = legacy.page.sections[0];
        intro.blocks = intro.blocks.filter((block) => !guideHrefs.has(block.href || ""));
        intro.blocks.splice(1, 0, { tag: "P", text: "Owner-managed introduction retained as written." });
        if (previousVersion === 0) {
          intro.blocks.push({ ...guides[0], text: "Owner's existing guide label" });
        }
        const existingBlocks = structuredClone(intro.blocks);
        const existingHrefs = new Set(existingBlocks.filter((block) => block.tag === "A").map((block) => block.href));
        const normalized = normalizeManagedContent(pageKey, legacy) as ManagedPageDocument;
        expect(normalized.page.sections.find((section) => section.id === intro.id)?.blocks).toEqual([
          ...existingBlocks,
          ...guides.filter((guide) => !existingHrefs.has(guide.href)),
        ]);
        expect(normalized.page.sections.filter((section) => section.id !== intro.id))
          .toEqual(legacy.page.sections.filter((section) => section.id !== intro.id));
        expect(normalized.countyGuideLinksVersion).toBe(1);
        expect(normalizeManagedContent(pageKey, structuredClone(normalized))).toEqual(normalized);
        expect(() => validateManagedContentForPublish(pageKey, normalized)).not.toThrow();
      }
    }
  });

  it("preserves versioned owner copy, changed links, removals, and section order", () => {
    for (const pageKey of Object.keys(selectedCountyGuides)) {
      const draft = structuredClone(managedContentSeeds.get(pageKey)) as ManagedPageDocument;
      const intro = draft.page.sections[0];
      intro.blocks = [
        { tag: "P", text: "Owner's introduction remains in this position." },
        { tag: "A", text: "Owner's chosen research guide", href: "/insights/researching-a-south-jersey-property" },
        { tag: "H2", text: "Owner's county introduction" },
      ];
      draft.page.sections = [draft.page.sections[1], intro, ...draft.page.sections.slice(2).reverse()];
      draft.seo.title = "Owner's reviewed county title";
      draft.countyGuideLinksVersion = 1;
      const normalized = normalizeManagedContent(pageKey, draft) as ManagedPageDocument;
      expect(normalized).toEqual(draft);
      expect(normalizeManagedContent(pageKey, structuredClone(normalized))).toEqual(normalized);
    }
  });

  it("does not recreate a removed introduction while upgrading an old document", () => {
    for (const pageKey of Object.keys(selectedCountyGuides)) {
      const legacy = structuredClone(managedContentSeeds.get(pageKey)) as ManagedPageDocument;
      const introId = legacy.page.sections[0].id;
      legacy.page.sections = legacy.page.sections.filter((section) => section.id !== introId);
      delete legacy.countyGuideLinksVersion;
      const normalized = normalizeManagedContent(pageKey, legacy) as ManagedPageDocument;
      expect(normalized.page.sections).toEqual(legacy.page.sections);
      expect(normalized.page.sections.some((section) => section.id === introId)).toBe(false);
      expect(normalized.page.sections.flatMap((section) => section.blocks)
        .filter((block) => guideHrefs.has(block.href || ""))).toEqual([]);
    }
  });
});

describe("website editor content normalization", () => {
  const selectedCountyPaths = [
    "/atlantic-county",
    "/burlington-county",
    "/camden-county",
    "/cape-may-county",
    "/cumberland-county",
  ];

  it("is idempotent for every compiled content document", () => {
    for (const [pageKey, seed] of managedContentSeeds) {
      expect(normalizeManagedContent(pageKey, structuredClone(seed))).toEqual(seed);
    }
  });

  it("preserves optional links in heterogeneous content-block arrays", () => {
    const seed = structuredClone(managedContentSeeds.get("/partners")) as ManagedPageDocument;
    const expectedLinks = seed.resourcePage?.panels
      .flatMap((panel) => panel.blocks)
      .filter((block) => block.tag === "A")
      .map((block) => block.href);
    const normalized = normalizeManagedContent("/partners", seed) as ManagedPageDocument;
    const actualLinks = normalized.resourcePage?.panels
      .flatMap((panel) => panel.blocks)
      .filter((block) => block.tag === "A")
      .map((block) => block.href);

    expect(actualLinks).toEqual(expectedLinks);
    expect(actualLinks?.every(Boolean)).toBe(true);
  });

  it("preserves dated source notes in content-block arrays", () => {
    const draft = structuredClone(managedContentSeeds.get("/gloucester-county")) as ManagedPageDocument;
    draft.page.sections[1].blocks.push({
      tag: "SOURCE",
      text: "New Jersey Municipalities",
      href: "https://www.nj.gov/infobank/revmuni.htm",
      accessed: "2026-07-18",
    });

    const normalized = normalizeManagedContent("/gloucester-county", draft) as ManagedPageDocument;
    expect(normalized.page.sections[1].blocks.at(-1)).toEqual({
      tag: "SOURCE",
      text: "New Jersey Municipalities",
      href: "https://www.nj.gov/infobank/revmuni.htm",
      accessed: "2026-07-18",
    });
  });

  it("does not expose duplicate legacy sections that public structured layouts ignore", () => {
    const home = managedContentSeeds.get("/") as ManagedPageDocument;
    expect(home.page.sections.map((section) => section.kind)).toEqual(["hero", "profile", "action"]);

    for (const pageKey of ["/why-new-jersey", "/why-south-jersey", "/faq", "/partners", "/advertise"]) {
      const document = managedContentSeeds.get(pageKey) as ManagedPageDocument;
      expect(document.page.sections.every((section) => section.kind === "action")).toBe(true);
    }
  });

  it("positions the homepage around Arthur's South Jersey buyer and seller guidance", () => {
    const home = managedContentSeeds.get("/") as ManagedPageDocument;
    const heroText = home.page.sections[0].blocks.map((block) => block.text);
    const actionBlocks = home.page.sections.find((section) => section.kind === "action")?.blocks || [];

    expect(home.seo).toMatchObject({
      title: "South Jersey Real Estate & REALTOR® Guidance | Arthur Pisko Jr.",
      description: "Explore South Jersey counties and get practical buyer and seller guidance from Arthur Pisko Jr., a South Jersey REALTOR® with local roots.",
    });
    expect(heroText).toContain(
      "Explore the towns of South Jersey, research a property, or get ready to buy or sell a home.",
    );
    expect(actionBlocks.map((block) => block.text)).toEqual([
      "Buying or selling in South Jersey?",
      "Which nearby sales help you price your home? What should you ask before making an offer? I can help you compare properties, prepare for a sale or work through a specific address.",
      "Read Buyer and Seller Guides",
      "Ask about a property",
    ]);
    expect(actionBlocks.filter((block) => block.tag === "A").map((block) => block.href)).toEqual([
      "/insights",
      "/contact",
    ]);
  });

  it("adds one concise guidance section only to the five owner-selected county pages", () => {
    for (const pageKey of selectedCountyPaths) {
      const document = managedContentSeeds.get(pageKey) as ManagedPageDocument;
      const countyName = document.page.title.split(",")[0];
      const guidance = document.page.sections.find((section) => section.id === "county-buyer-seller-guidance");

      expect(guidance?.kind).toBe("support");
      expect(guidance?.blocks.map((block) => block.text)).toEqual([
        `Buying or selling in ${countyName}?`,
        "Use these community profiles as a starting point. I can help you compare recent sales, look into a property’s history or decide which repairs to discuss before listing.",
        "Read Buyer and Seller Guides",
        "Contact Arthur",
      ]);
      expect(guidance?.blocks.filter((block) => block.tag === "A").map((block) => block.href)).toEqual([
        "/insights",
        "/contact",
      ]);
      expect(document.page.sections.indexOf(guidance!)).toBe(1);
    }

    for (const pageKey of ["/gloucester-county", "/salem-county"]) {
      const document = managedContentSeeds.get(pageKey) as ManagedPageDocument;
      expect(document.page.sections.some((section) => section.id === "county-buyer-seller-guidance")).toBe(false);
    }
  });

  it("upgrades exact legacy SEO copy and missing guidance without overwriting owner customizations", () => {
    const legacyHome = structuredClone(managedContentSeeds.get("/")) as ManagedPageDocument;
    legacyHome.seo.title = "South Jersey Real Estate | Counties, Towns & Local Information";
    legacyHome.seo.description = "Explore South Jersey real estate and local information across Atlantic, Burlington, Camden, Cape May, Cumberland, Gloucester, and Salem Counties.";
    legacyHome.page.sections[0].blocks[1].text = "Welcome to South Jersey Real Estate, a hub for real estate and local information throughout South Jersey. Use the county menu to explore each part of the region.";
    legacyHome.page.sections.find((section) => section.kind === "action")!.blocks = [
      { tag: "H2", text: "Have a real estate question?" },
      { tag: "P", text: "Get in touch about a property, a move, or the market." },
      { tag: "A", text: "Contact", href: "/contact" },
    ];

    const normalizedHome = normalizeManagedContent("/", legacyHome) as ManagedPageDocument;
    expect(normalizedHome.seo.title).toBe("South Jersey Real Estate & REALTOR® Guidance | Arthur Pisko Jr.");
    expect(normalizedHome.page.sections[0].blocks[1].text).toContain("Explore the towns of South Jersey");
    expect(normalizedHome.page.sections.find((section) => section.kind === "action")?.blocks).toHaveLength(4);

    const customHome = structuredClone(legacyHome);
    customHome.seo.title = "Owner-customized homepage title";
    customHome.seo.description = "Owner-customized homepage description.";
    customHome.page.sections[0].blocks[1].text = "Owner-customized homepage introduction.";
    const normalizedCustomHome = normalizeManagedContent("/", customHome) as ManagedPageDocument;
    expect(normalizedCustomHome.seo.title).toBe("Owner-customized homepage title");
    expect(normalizedCustomHome.seo.description).toBe("Owner-customized homepage description.");
    expect(normalizedCustomHome.page.sections[0].blocks[1].text).toBe("Owner-customized homepage introduction.");

    const legacyCounty = structuredClone(managedContentSeeds.get("/atlantic-county")) as ManagedPageDocument;
    legacyCounty.seo.description = "Explore shore communities, inland municipalities, and places across the mainland in Atlantic County, New Jersey.";
    legacyCounty.page.sections = legacyCounty.page.sections.filter(
      (section) => section.id !== "county-buyer-seller-guidance",
    );
    const normalizedCounty = normalizeManagedContent("/atlantic-county", legacyCounty) as ManagedPageDocument;
    expect(normalizedCounty.seo.description).toContain("guidance from REALTOR® Arthur Pisko Jr.");
    expect(normalizedCounty.page.sections[1].id).toBe("county-buyer-seller-guidance");

    const customCounty = structuredClone(legacyCounty);
    customCounty.seo.description = "Owner-customized Atlantic County description.";
    const normalizedCustom = normalizeManagedContent("/atlantic-county", customCounty) as ManagedPageDocument;
    expect(normalizedCustom.seo.description).toBe("Owner-customized Atlantic County description.");
  });

  it("upgrades only unchanged county hub descriptions while preserving owner card changes", () => {
    const seed = managedContentSeeds.get("/counties") as ManagedPageDocument;
    const legacy = structuredClone(seed);
    const cards = countyNav.map((county) => {
      const card = legacy.page.sections.find((section) => (
        section.blocks.some((block) => block.tag === "A" && block.href === county.path)
      ))!;
      card.blocks.find((block) => block.tag === "P")!.text =
        `Explore towns, cities, and local real estate information across ${county.label} County.`;
      return card;
    });
    cards[0].blocks.find((block) => block.tag === "H2")!.text = "Owner's Atlantic heading";
    cards[0].images[0].alt = "Owner's map description.";
    cards[0].blocks.reverse();
    cards[1].blocks.find((block) => block.tag === "P")!.text = "Owner's Burlington description.";
    cards[3].blocks.find((block) => block.tag === "A")!.href = "/contact";
    cards[4].id = "owner-custom-county-card";
    cards[5].blocks = cards[5].blocks.filter((block) => block.tag !== "P");
    legacy.page.sections = legacy.page.sections.filter((section) => section !== cards[2]).reverse();
    const original = structuredClone(legacy);
    const expected = structuredClone(legacy);
    for (const id of [cards[0].id, cards[6].id]) {
      const seedCard = seed.page.sections.find((section) => section.id === id)!;
      expected.page.sections.find((section) => section.id === id)!
        .blocks.find((block) => block.tag === "P")!.text =
        seedCard.blocks.find((block) => block.tag === "P")!.text;
    }

    const normalized = normalizeManagedContent("/counties", legacy) as ManagedPageDocument;
    expect(normalized).toEqual(expected);
    expect(legacy).toEqual(original);
    expect(normalizeManagedContent("/counties", normalized)).toEqual(normalized);
  });

  it("keeps both navigation hubs editable with their complete destination sets", () => {
    const counties = managedContentSeeds.get("/counties") as ManagedPageDocument;
    const connect = managedContentSeeds.get("/connect") as ManagedPageDocument;
    const countyLinks = counties.page.sections
      .flatMap((section) => section.blocks)
      .filter((block) => block.tag === "A")
      .map((block) => block.href);
    const connectLinks = connect.page.sections
      .flatMap((section) => section.blocks)
      .filter((block) => block.tag === "A")
      .map((block) => block.href);

    expect(countyLinks).toEqual([
      "/insights/questions-before-choosing-a-community",
      "/atlantic-county",
      "/burlington-county",
      "/camden-county",
      "/cape-may-county",
      "/cumberland-county",
      "/gloucester-county",
      "/salem-county",
      "/contact",
    ]);
    expect(connectLinks).toEqual(expect.arrayContaining([
      "/about",
      "/contact",
      "/insights",
      "/newsletter",
      "/faq",
      "/partners",
      "/advertise",
    ]));
  });

  it("keeps the Insights hub and sourced articles editable", () => {
    const hub = managedContentSeeds.get("/insights") as ManagedPageDocument;
    const article = managedContentSeeds.get(
      "/insights/new-jersey-homebuying-process",
    ) as ManagedPageDocument;

    expect(hub.insightIndex?.articles).toHaveLength(18);
    expect(article.insightArticle?.sections.length).toBeGreaterThanOrEqual(5);
    expect(article.insightArticle?.author).toBe("Arthur Pisko Jr.");
    expect(article.insightArticle?.sources.every((source) => source.tag === "SOURCE")).toBe(true);
    expect(() => validateManagedContentForPublish(
      "/insights/new-jersey-homebuying-process",
      structuredClone(article),
    )).not.toThrow();

    const stale = structuredClone(article);
    stale.insightArticle!.reviewedDate = "July 25, 2026";
    expect(() => validateManagedContentForPublish(
      "/insights/new-jersey-homebuying-process",
      stale,
    )).toThrow(/YYYY-MM-DD/i);
  });

  it("keeps the approved guide library visible when an older published index is loaded", () => {
    const olderIndex = structuredClone(managedContentSeeds.get("/insights")) as ManagedPageDocument;
    delete olderIndex.insightIndexVersion;
    olderIndex.insightIndex!.articles = olderIndex.insightIndex!.articles.slice(0, 2);
    olderIndex.insightIndex!.articles.reverse();
    olderIndex.insightIndex!.articles[0].title = "Owner's guide title";

    const normalized = normalizeManagedContent("/insights", olderIndex) as ManagedPageDocument;
    expect(normalized.insightIndex?.articles).toHaveLength(18);
    expect(normalized.insightIndex?.articles.map((article) => article.href)).toContain(
      "/insights/coastal-property-due-diligence",
    );
    expect(normalized.insightIndex?.articles[0].title).toBe("Owner's guide title");
  });

  it("registers the Deptford article with direct aerial links and upgrades the library once", () => {
    const path = "/insights/before-deptford-mall";
    const article = managedContentSeeds.get(path) as ManagedPageDocument;
    expect(article?.insightArticle?.sources.slice(0, 2).map((source) => source.href)).toEqual([
      "https://www.dvrpc.org/reports/06027.pdf#page=14",
      "https://www.dvrpc.org/reports/06027.pdf#page=15",
    ]);
    expect(() => validateManagedContentForPublish(path, structuredClone(article))).not.toThrow();

    const legacy = structuredClone(managedContentSeeds.get("/insights")) as ManagedPageDocument;
    legacy.insightIndexVersion = 3;
    const firstCard = { ...legacy.insightIndex!.articles[1], title: "Owner's guide title" };
    legacy.insightIndex!.articles = [firstCard];

    const upgraded = normalizeManagedContent("/insights", legacy) as ManagedPageDocument;
    expect(upgraded.insightIndexVersion).toBe(5);
    expect(upgraded.insightIndex!.articles).toEqual([firstCard, expect.objectContaining({ href: path }), ...localStoryCards]);
    upgraded.insightIndex!.articles.splice(1, 1);
    expect(normalizeManagedContent("/insights", upgraded)).toEqual(upgraded);
  });

  it("adds the newer guides to the complete version-one library and updates its legacy buyer review date", () => {
    const seed = managedContentSeeds.get("/insights") as ManagedPageDocument;
    const legacy = structuredClone(seed);
    legacy.insightIndexVersion = 1;
    legacy.insightIndex!.articles = legacy.insightIndex!.articles.filter((card) => (
      card.href !== "/insights/working-with-a-real-estate-agent-in-new-jersey"
      && card.href !== "/insights/glassboro-camden-line"
      && card.href !== "/insights/before-deptford-mall"
      && !localStoryCards.some(story => story.href === card.href)
    ));
    legacy.insightIndex!.articles.find((card) => card.href === buyerGuidePath)!.reviewedDate = previousBuyerReviewDate;
    expect(legacy.insightIndex!.articles).toHaveLength(8);
    const original = structuredClone(legacy);

    const normalized = normalizeManagedContent("/insights", legacy) as ManagedPageDocument;
    expect(normalized.insightIndex).toEqual(seed.insightIndex);
    expect(normalized.insightIndexVersion).toBe(5);
    expect(legacy).toEqual(original);
    expect(normalizeManagedContent("/insights", structuredClone(normalized))).toEqual(normalized);
  });

  it("appends only the newer cards while retaining version-one custom cards, order, and old-guide removals", () => {
    const legacy = structuredClone(managedContentSeeds.get("/insights")) as ManagedPageDocument;
    legacy.insightIndexVersion = 1;
    const cards = legacy.insightIndex!.articles;
    const newCard = structuredClone(cards.find((card) => (
      card.href === "/insights/working-with-a-real-estate-agent-in-new-jersey"
    ))!);
    legacy.insightIndex!.title = "Owner's selected reading library";
    legacy.insightIndex!.articles = [
      { ...cards[6], title: "Owner's coastal questions", summary: "Owner-reviewed coastal reading notes." },
      { ...cards[1], reviewedDate: "2026-09-04" },
      { ...cards[2], href: "/contact", title: "Ask about a property" },
    ];
    const original = structuredClone(legacy);

    const normalized = normalizeManagedContent("/insights", legacy) as ManagedPageDocument;
    expect(normalized.insightIndex).toEqual({
      ...original.insightIndex,
      articles: [...original.insightIndex!.articles, newCard,
        ...cards.filter((card) => ["/insights/glassboro-camden-line", "/insights/before-deptford-mall"].includes(card.href)),
        ...localStoryCards],
    });
    expect(normalized.insightIndexVersion).toBe(5);
    expect(legacy).toEqual(original);
    expect(normalizeManagedContent("/insights", structuredClone(normalized))).toEqual(normalized);
  });

  it("keeps a version-one owner's existing ninth card without duplicating or replacing it", () => {
    const legacy = structuredClone(managedContentSeeds.get("/insights")) as ManagedPageDocument;
    legacy.insightIndexVersion = 1;
    const cards = legacy.insightIndex!.articles;
    const newCard = cards.find((card) => card.href === "/insights/working-with-a-real-estate-agent-in-new-jersey")!;
    legacy.insightIndex!.articles = [
      { ...newCard, title: "Owner's representation guide", reviewedDate: "2026-10-20" },
      cards[3],
    ];
    const original = structuredClone(legacy);

    const normalized = normalizeManagedContent("/insights", legacy) as ManagedPageDocument;
    expect(normalized).toEqual({ ...original, insightIndexVersion: 5, insightIndex: {
      ...original.insightIndex,
      articles: [...original.insightIndex!.articles,
        ...cards.filter((card) => ["/insights/glassboro-camden-line", "/insights/before-deptford-mall"].includes(card.href)),
        ...localStoryCards],
    } });
    expect(legacy).toEqual(original);
    expect(normalizeManagedContent("/insights", structuredClone(normalized))).toEqual(normalized);
  });

  it.each(["ninth card", "entire library"])("preserves a current-version removal of the %s", (removal) => {
    const draft = structuredClone(managedContentSeeds.get("/insights")) as ManagedPageDocument;
    draft.insightIndexVersion = 5;
    draft.insightIndex!.articles = removal === "entire library" ? [] : draft.insightIndex!.articles.filter((card) => (
      card.href !== "/insights/working-with-a-real-estate-agent-in-new-jersey"
    ));
    const original = structuredClone(draft);

    const normalized = normalizeManagedContent("/insights", draft) as ManagedPageDocument;
    expect(normalized).toEqual(original);
    expect(draft).toEqual(original);
    expect(normalizeManagedContent("/insights", structuredClone(normalized))).toEqual(normalized);
  });

  it("makes the ninth sourced article publishable and keeps its contact link owner-editable", () => {
    const path = "/insights/working-with-a-real-estate-agent-in-new-jersey";
    const document = structuredClone(managedContentSeeds.get(path)) as ManagedPageDocument;
    expect(document.page.path).toBe(path);
    expect(document.insightArticle!.sections.length).toBeGreaterThanOrEqual(5);
    expect(document.insightArticle!.sources.length).toBeGreaterThanOrEqual(2);
    expect(document.insightArticle!.relatedLinks).toContainEqual(expect.objectContaining({ href: "/contact" }));
    expect(() => validateManagedContentForPublish(path, document)).not.toThrow();
    expect(normalizeManagedContent(path, structuredClone(document))).toEqual(document);

    document.insightArticle!.relatedLinks = document.insightArticle!.relatedLinks.filter((link) => link.href !== "/contact");
    expect(normalizeManagedContent(path, structuredClone(document))).toEqual(document);
  });

  it("adds contact links once to the six research guides while preserving owner reading links and later removals", () => {
    const paths = [
      "/insights/researching-a-south-jersey-property",
      "/insights/home-inspections-and-repair-questions",
      "/insights/municipal-records-permits-and-zoning",
      "/insights/questions-before-choosing-a-community",
      "/insights/coastal-property-due-diligence",
      "/insights/wells-septic-acreage-and-environmental-constraints",
    ];
    expect([...managedContentSeeds]
      .filter(([, value]) => (value as ManagedPageDocument).insightContactLinksVersion !== undefined)
      .map(([path]) => path).sort()).toEqual([...paths].sort());

    for (const path of paths) {
      const seed = managedContentSeeds.get(path) as ManagedPageDocument;
      const contactLink = seed.insightArticle!.relatedLinks.find((link) => link.href === "/contact")!;
      const legacy = structuredClone(seed);
      delete legacy.insightContactLinksVersion;
      legacy.insightArticle!.relatedLinks = legacy.insightArticle!.relatedLinks
        .filter((link) => link.href !== "/contact").reverse();
      legacy.insightArticle!.relatedLinks[0].label = "Owner's reading recommendation";
      const original = structuredClone(legacy);
      const expected = structuredClone(legacy);
      expected.insightContactLinksVersion = 1;
      expected.insightArticle!.relatedLinks.push(structuredClone(contactLink));

      const normalized = normalizeManagedContent(path, legacy) as ManagedPageDocument;
      expect(normalized).toEqual(expected);
      expect(legacy).toEqual(original);
      expect(normalizeManagedContent(path, normalized)).toEqual(normalized);

      for (const href of ["/contact", "/contact#property-question", "/contact/?topic=home-search"]) {
        const custom = structuredClone(legacy);
        custom.insightContactLinksVersion = 0;
        custom.insightArticle!.relatedLinks.splice(1, 0, { label: "Owner's contact invitation", href });
        const preserved = normalizeManagedContent(path, custom) as ManagedPageDocument;
        expect(preserved.insightArticle!.relatedLinks).toEqual(custom.insightArticle!.relatedLinks);
        expect(preserved.insightContactLinksVersion).toBe(1);
      }

      normalized.insightArticle!.relatedLinks.reverse();
      normalized.insightArticle!.relatedLinks = normalized.insightArticle!.relatedLinks
        .filter((link) => link.href !== "/contact");
      expect(normalizeManagedContent(path, normalized)).toEqual(normalized);
      normalized.insightArticle!.relatedLinks = [];
      expect(normalizeManagedContent(path, normalized)).toEqual(normalized);
    }
  });

  it("adds the agent-guide reading link only to the buyer and seller seeds, immediately before Contact", () => {
    const paths = [buyerGuidePath, "/insights/preparing-to-sell-a-new-jersey-home"];
    expect([...managedContentSeeds]
      .filter(([, value]) => (value as ManagedPageDocument).insightAgentGuideLinksVersion !== undefined)
      .map(([path]) => path).sort()).toEqual([...paths].sort());
    for (const path of paths) {
      const seed = managedContentSeeds.get(path) as ManagedPageDocument;
      const links = seed.insightArticle!.relatedLinks;
      expect(seed.insightAgentGuideLinksVersion).toBe(1);
      expect(links).toHaveLength(3);
      expect(links[1]).toEqual({ label: "Working with a real estate agent", href: workingWithAgentGuidePath });
      expect(links[2].href).toBe("/contact");
    }
  });

  it.each([buyerGuidePath, "/insights/preparing-to-sell-a-new-jersey-home"])("upgrades only the new reading link on %s while retaining owner content and link order", (path) => {
    for (const version of [undefined, 0]) {
      const legacy = structuredClone(managedContentSeeds.get(path)) as ManagedPageDocument;
      if (version === undefined) delete legacy.insightAgentGuideLinksVersion;
      else legacy.insightAgentGuideLinksVersion = version;
      legacy.insightArticle!.title = "Owner's selected property notes";
      legacy.insightArticle!.reviewedDate = "2026-09-10";
      legacy.insightArticle!.sections[0].paragraphs[0] = "Owner's retained introduction.";
      legacy.insightArticle!.relatedLinks = [
        { label: "Owner's first reading", href: "/faq#planning" },
        { label: "Owner's contact invitation", href: "/contact/?topic=planning#question" },
        { label: "Owner's final reading", href: "/about" },
      ];
      const original = structuredClone(legacy);
      const expected = structuredClone(legacy);
      expected.insightAgentGuideLinksVersion = 1;
      expected.insightArticle!.relatedLinks.splice(1, 0, { label: "Working with a real estate agent", href: workingWithAgentGuidePath });

      const normalized = normalizeManagedContent(path, legacy) as ManagedPageDocument;
      expect(normalized).toEqual(expected);
      expect(legacy).toEqual(original);
      expect(normalizeManagedContent(path, normalized)).toEqual(normalized);
    }
  });

  it.each([
    workingWithAgentGuidePath,
    `${workingWithAgentGuidePath}/?from=owner#agreements`,
    `${siteUrl}${workingWithAgentGuidePath}`,
    `${siteUrl}${workingWithAgentGuidePath}/?from=owner#agreements`,
  ])("retains an existing same-site agent-guide destination exactly: %s", (href) => {
    for (const path of [buyerGuidePath, "/insights/preparing-to-sell-a-new-jersey-home"]) {
      const legacy = structuredClone(managedContentSeeds.get(path)) as ManagedPageDocument;
      delete legacy.insightAgentGuideLinksVersion;
      legacy.insightArticle!.relatedLinks = [
        { label: "Owner's contact invitation", href: "/contact" },
        { label: "Owner's representation reading", href },
        { label: "Owner's remaining reading", href: "/faq" },
      ];
      const original = structuredClone(legacy);
      const normalized = normalizeManagedContent(path, legacy) as ManagedPageDocument;
      expect(normalized).toEqual({ ...original, insightAgentGuideLinksVersion: 1 });
      expect(legacy).toEqual(original);
      expect(normalizeManagedContent(path, normalized)).toEqual(normalized);
    }
  });

  it.each(["/contact#question", `${siteUrl}/contact/?from=guide#question`])("inserts before the first valid same-site Contact link: %s", (contactHref) => {
    const legacy = structuredClone(managedContentSeeds.get(buyerGuidePath)) as ManagedPageDocument;
    delete legacy.insightAgentGuideLinksVersion;
    legacy.insightArticle!.relatedLinks = [
      { label: "An outside contact page", href: "https://elsewhere.example/contact" },
      { label: "A different local page", href: "/contact-details" },
      { label: "Owner's first Contact", href: contactHref },
      { label: "Owner's second Contact", href: "/contact" },
    ];
    const expected = structuredClone(legacy.insightArticle!.relatedLinks);
    expected.splice(2, 0, { label: "Working with a real estate agent", href: workingWithAgentGuidePath });
    expect((normalizeManagedContent(buyerGuidePath, legacy) as ManagedPageDocument).insightArticle!.relatedLinks).toEqual(expected);
  });

  it.each(["removed Contact", "removed all next steps"])("appends only the selected new link when the owner %s", (removal) => {
    const legacy = structuredClone(managedContentSeeds.get(buyerGuidePath)) as ManagedPageDocument;
    delete legacy.insightAgentGuideLinksVersion;
    legacy.insightArticle!.relatedLinks = removal === "removed all next steps" ? [] : [
      { label: "Owner's only next step", href: "/faq" },
    ];
    const original = structuredClone(legacy);
    const normalized = normalizeManagedContent(buyerGuidePath, legacy) as ManagedPageDocument;
    expect(normalized.insightArticle!.relatedLinks).toEqual([
      ...original.insightArticle!.relatedLinks,
      { label: "Working with a real estate agent", href: workingWithAgentGuidePath },
    ]);
    expect(normalized.insightArticle!.relatedLinks.some((link) => link.href === "/contact")).toBe(false);
    expect(legacy).toEqual(original);
  });

  it.each([buyerGuidePath, "/insights/preparing-to-sell-a-new-jersey-home"])("honors current-version edits and removals on %s", (path) => {
    const draft = structuredClone(managedContentSeeds.get(path)) as ManagedPageDocument;
    draft.insightArticle!.relatedLinks = [
      { label: "Owner's alternative representation reading", href: "/faq" },
    ];
    expect(normalizeManagedContent(path, draft)).toEqual(draft);
    draft.insightArticle!.relatedLinks = [];
    expect(normalizeManagedContent(path, draft)).toEqual(draft);
  });

  it.each([
    `https://elsewhere.example${workingWithAgentGuidePath}`,
    `https://reader@southjerseyreal.estate${workingWithAgentGuidePath}`,
    `//southjerseyreal.estate${workingWithAgentGuidePath}`,
    `${workingWithAgentGuidePath}-other`,
    `${workingWithAgentGuidePath}\\`,
    `${workingWithAgentGuidePath}\n`,
  ])("does not confuse an external, unsafe, or different guide destination with the selected guide: %s", (href) => {
    const legacy = structuredClone(managedContentSeeds.get(buyerGuidePath)) as ManagedPageDocument;
    delete legacy.insightAgentGuideLinksVersion;
    legacy.insightArticle!.relatedLinks = [{ label: "Owner's separate resource", href }];
    const normalized = normalizeManagedContent(buyerGuidePath, legacy) as ManagedPageDocument;
    expect(normalized.insightArticle!.relatedLinks).toEqual([
      ...legacy.insightArticle!.relatedLinks,
      { label: "Working with a real estate agent", href: workingWithAgentGuidePath },
    ]);
  });

  it("preserves intentional guide order, removals, and additions after legacy migration", () => {
    const legacy = structuredClone(managedContentSeeds.get("/insights")) as ManagedPageDocument;
    delete legacy.insightIndexVersion;
    legacy.insightIndex!.articles = legacy.insightIndex!.articles.slice(0, 3);
    const editable = normalizeManagedContent("/insights", legacy) as ManagedPageDocument;
    editable.insightIndex!.articles.reverse();
    editable.insightIndex!.articles.pop();
    editable.insightIndex!.articles.push({
      title: "Additional property research",
      href: "/contact",
      category: "Next steps",
      summary: "Contact Arthur about a property question.",
      reviewedDate: "2026-09-04",
    });

    const saved = normalizeManagedContent("/insights", editable) as ManagedPageDocument;
    const reloaded = normalizeManagedContent("/insights", JSON.parse(JSON.stringify(saved))) as ManagedPageDocument;
    expect(reloaded.insightIndex?.articles).toEqual(editable.insightIndex?.articles);

    editable.insightIndex!.articles = [];
    expect((normalizeManagedContent("/insights", editable) as ManagedPageDocument).insightIndex?.articles).toEqual([]);
  });

  it("does not let stored document content change the page identity", () => {
    const draft = structuredClone(managedContentSeeds.get("/about")) as ManagedPageDocument;
    draft.page.path = "/contact";
    expect((normalizeManagedContent("/about", draft) as ManagedPageDocument).page.path).toBe("/about");
  });

  it.each(["", "   ", "javascript:alert(1)", "//example.com", "/\\example.com"])(
    "rejects the invalid navigation destination %j before publishing",
    (path) => {
      const draft = structuredClone(managedContentSeeds.get(SITEWIDE_CONTENT_KEY)) as SitewideContent;
      draft.header.countyLinks.push({ label: "New destination", path });
      expect(() => validateManagedContentForPublish(SITEWIDE_CONTENT_KEY, draft)).toThrow(/destination|allowed/i);
    },
  );

  it("preserves valid edited header and footer destinations", () => {
    const draft = structuredClone(managedContentSeeds.get(SITEWIDE_CONTENT_KEY)) as SitewideContent;
    draft.header.countyLinks.push({ label: "Guides", path: "/insights" });
    draft.footer.linkGroups[0].links.push({ label: "Official resources", path: "https://www.nj.gov/" });
    expect(() => validateManagedContentForPublish(SITEWIDE_CONTENT_KEY, draft)).not.toThrow();
    expect(normalizeManagedContent(SITEWIDE_CONTENT_KEY, draft)).toEqual(draft);
  });

  it.each(["countiesPath", "connectPath", "followupPath"])(
    "requires the directly routed %s destination to remain on this site",
    (key) => {
      const pageKey = key === "followupPath" ? "/newsletter" : SITEWIDE_CONTENT_KEY;
      const draft = structuredClone(managedContentSeeds.get(pageKey))!;
      const fields = key === "followupPath"
        ? (draft as ManagedPageDocument).newsletter!
        : (draft as SitewideContent).header;
      for (const destination of ["", "https://example.com/", "//example.com", "/\\example.com", "/about\n"]) {
        Object.assign(fields, { [key]: destination });
        expect(() => validateManagedContentForPublish(pageKey, draft)).toThrow(/internal path|destination/i);
      }
      Object.assign(fields, { [key]: "/contact?topic=property#page" });
      expect(() => validateManagedContentForPublish(pageKey, draft)).not.toThrow();
    },
  );

  it("adds the fixed hub paths when normalizing older sitewide content", () => {
    const legacy = structuredClone(managedContentSeeds.get(SITEWIDE_CONTENT_KEY)) as SitewideContent;
    const legacyHeader = legacy.header as Partial<SitewideContent["header"]>;
    delete legacyHeader.countiesPath;
    delete legacyHeader.connectPath;

    const normalized = normalizeManagedContent(SITEWIDE_CONTENT_KEY, legacy) as SitewideContent;
    expect(normalized.header.countiesPath).toBe("/counties");
    expect(normalized.header.connectPath).toBe("/connect");
  });

  it("adds the optional support link when normalizing older sitewide content", () => {
    const legacy = structuredClone(managedContentSeeds.get(SITEWIDE_CONTENT_KEY)) as SitewideContent;
    const legacyFooter = legacy.footer as Partial<SitewideContent["footer"]>;
    delete legacyFooter.supportLabel;
    delete legacyFooter.supportHref;
    delete legacyFooter.supportNote;

    const normalized = normalizeManagedContent(SITEWIDE_CONTENT_KEY, legacy) as SitewideContent;
    expect(normalized.footer.supportLabel).toBe("Support SJRE");
    expect(normalized.footer.supportHref).toBe(
      "https://ko-fi.com/southjerseyrealestate?utm_source=southjerseyreal.estate&utm_medium=website&utm_campaign=sjre_support",
    );
    expect(normalized.footer.supportNote).toBe("Optional support. The newsletter remains free.");
  });

  it("updates the retired About portrait description in stored content", () => {
    const legacy = structuredClone(managedContentSeeds.get("/about")) as ManagedPageDocument;
    legacy.page.sections[0].images[0].alt = "Portrait of Arthur Pisko Jr. wearing glasses, a black shirt, and a plaid tie against a plain background.";

    const normalized = normalizeManagedContent("/about", legacy) as ManagedPageDocument;

    expect(normalized.page.sections[0].images[0].alt).toBe(
      "Portrait of Arthur Pisko Jr. wearing glasses and a black suit jacket.",
    );
  });

  it("migrates legacy county photos to curated credited images without replacing editor uploads", () => {
    const legacy = structuredClone(managedContentSeeds.get("/atlantic-county")) as ManagedPageDocument;
    const abseconSection = legacy.page.sections.find((section) => (
      section.images[0]?.src === "/assets/community/atlantic-absecon.webp"
    ));
    expect(abseconSection).toBeDefined();
    const legacyImage = abseconSection!.images[0];
    legacyImage.src = "/assets/live/absecon-webp.webp";
    legacyImage.alt = "Legacy image.";
    legacyImage.thumbnail = legacyImage.src;
    legacyImage.storagePath = "";
    delete legacyImage.credit;
    delete legacyImage.sourceUrl;
    delete legacyImage.license;
    delete legacyImage.licenseUrl;

    const migrated = normalizeManagedContent("/atlantic-county", legacy) as ManagedPageDocument;
    const migratedAbsecon = migrated.page.sections.find((section) => section.id === abseconSection!.id);
    expect(migratedAbsecon?.images[0]).toMatchObject({
      src: "/assets/community/atlantic-absecon.webp",
      credit: "LaetusStudiis",
      license: "CC BY-SA 4.0",
    });

    const uploaded = structuredClone(legacy);
    const uploadedAbsecon = uploaded.page.sections.find((section) => section.id === abseconSection!.id);
    uploadedAbsecon!.images[0] = {
      src: "https://example.supabase.co/storage/v1/object/public/site-images/absecon.webp",
      alt: "Owner-uploaded Absecon photograph.",
      storagePath: "community/absecon.webp",
      thumbnail: "https://example.supabase.co/storage/v1/object/public/site-images/absecon-thumb.webp",
      thumbnailPath: "community/absecon-thumb.webp",
    };
    const preserved = normalizeManagedContent("/atlantic-county", uploaded) as ManagedPageDocument;
    const preservedAbsecon = preserved.page.sections.find((section) => section.id === abseconSection!.id);
    expect(preservedAbsecon?.images[0].storagePath).toBe("community/absecon.webp");
    expect(preservedAbsecon?.images[0].src).toContain("example.supabase.co");
  });

  it("rejects unsafe links and missing image descriptions before publish", () => {
    const unsafe = structuredClone(managedContentSeeds.get("/")) as ManagedPageDocument;
    const actionLink = unsafe.page.sections
      .flatMap((section) => section.blocks)
      .find((block) => block.tag === "A");
    expect(actionLink).toBeDefined();
    actionLink!.href = "javascript:alert(1)";
    expect(() => validateManagedContentForPublish("/", unsafe)).toThrow(/allowed/i);

    const unsafeFooter = structuredClone(
      managedContentSeeds.get(SITEWIDE_CONTENT_KEY),
    ) as SitewideContent;
    unsafeFooter.footer.creatorHref = "javascript:alert(1)";
    expect(() => validateManagedContentForPublish(SITEWIDE_CONTENT_KEY, unsafeFooter)).toThrow(/allowed/i);

    const unsafeSupport = structuredClone(
      managedContentSeeds.get(SITEWIDE_CONTENT_KEY),
    ) as SitewideContent;
    unsafeSupport.footer.supportHref = "javascript:alert(1)";
    expect(() => validateManagedContentForPublish(SITEWIDE_CONTENT_KEY, unsafeSupport)).toThrow(/allowed/i);

    const missingAlt = structuredClone(managedContentSeeds.get("/")) as ManagedPageDocument;
    missingAlt.page.sections[0].images[0].alt = "";
    expect(() => validateManagedContentForPublish("/", missingAlt)).toThrow(/alt text/i);
  });

  it.each(["Average sale price", "Average tax bill"])("requires a dated source for %s after editing a current card", (field) => {
    const path = "/camden-county";
    const current = structuredClone(managedContentSeeds.get(path)) as ManagedPageDocument;
    const town = current.page.sections.find(section => section.blocks[0]?.text === "Cherry Hill")!;
    town.blocks = [town.blocks[0], town.blocks[1], town.blocks.find(block => block.text.startsWith(field + ":"))!];
    expect(() => validateManagedContentForPublish(path, normalizeManagedContent(path, current))).toThrow(/dated authoritative source/i);
  });

  it("requires complete HTTPS source notes and keeps volatile community facts beside a source", () => {
    const sourced = structuredClone(managedContentSeeds.get("/gloucester-county")) as ManagedPageDocument;
    sourced.page.sections[1].blocks[1].text = "The municipality reports that preserved land covers 25% of this example area.";
    sourced.page.sections[1].blocks.push({
      tag: "SOURCE",
      text: "Official municipal open-space plan",
      href: "https://example.nj.gov/open-space",
      accessed: "2026-07-18",
    });
    expect(() => validateManagedContentForPublish("/gloucester-county", sourced)).not.toThrow();

    const unsourced = structuredClone(sourced);
    unsourced.page.sections[1].blocks = unsourced.page.sections[1].blocks
      .filter((block) => block.tag !== "SOURCE");
    expect(() => validateManagedContentForPublish("/gloucester-county", unsourced)).toThrow(/dated authoritative source/i);

    const insecure = structuredClone(sourced);
    insecure.page.sections[1].blocks.at(-1)!.href = "http://example.nj.gov/open-space";
    expect(() => validateManagedContentForPublish("/gloucester-county", insecure)).toThrow(/credential-free HTTPS link/i);

    const invalidDate = structuredClone(sourced);
    invalidDate.page.sections[1].blocks.at(-1)!.accessed = "2026-02-30";
    expect(() => validateManagedContentForPublish("/gloucester-county", invalidDate)).toThrow(/valid accessed date/i);
  });
});

describe("buyer-guide agency correction", () => {
  const legacyBuyerDocument = () => {
    const document = structuredClone(managedContentSeeds.get(buyerGuidePath)) as ManagedPageDocument;
    const article = document.insightArticle!;
    const section = article.sections.find((section) => section.heading === "Understand who represents whom")!;
    section.paragraphs[0] = legacyBuyerAgencyParagraph;
    article.sources = article.sources.map((source) => source.href === buyerAgencySource.href
      ? structuredClone(legacyBuyerAgencySource)
      : source);
    article.reviewedDate = previousBuyerReviewDate;
    return document;
  };

  it("corrects exact legacy agency copy, source and review date while preserving the publication date and other details", () => {
    const legacy = legacyBuyerDocument();
    legacy.insightArticle!.sections[0].checklist.push("Owner's additional budget research detail.");
    const original = structuredClone(legacy);
    const expected = structuredClone(original);
    const article = expected.insightArticle!;
    article.sections.find((section) => section.heading === "Understand who represents whom")!.paragraphs[0] = buyerAgencyParagraph;
    article.sources[article.sources.findIndex((source) => source.href === legacyBuyerAgencySource.href)] = structuredClone(buyerAgencySource);
    article.reviewedDate = buyerAgencyReviewDate;

    const normalized = normalizeManagedContent(buyerGuidePath, legacy) as ManagedPageDocument;
    expect(normalized).toEqual(expected);
    expect(normalized.insightArticle!.publishedDate).toBe(original.insightArticle!.publishedDate);
    expect(legacy).toEqual(original);
    expect(normalizeManagedContent(buyerGuidePath, structuredClone(normalized))).toEqual(normalized);
  });

  it("preserves custom agency prose, source labels and dates without relabeling them as newly reviewed", () => {
    const draft = legacyBuyerDocument();
    const article = draft.insightArticle!;
    article.sections.find((section) => section.heading === "Understand who represents whom")!.paragraphs[0] =
      "Owner's explanation of brokerage relationships and questions to discuss.";
    const source = article.sources.find((source) => source.href === legacyBuyerAgencySource.href)!;
    source.text = "Owner's selected agency reference";
    source.accessed = "2026-09-04";
    const original = structuredClone(draft);

    expect(normalizeManagedContent(buyerGuidePath, draft)).toEqual(original);
    expect(draft).toEqual(original);
  });

  it.each([
    { field: "label", source: { ...legacyBuyerAgencySource, text: "Owner's agency source label" } },
    { field: "access date", source: { ...legacyBuyerAgencySource, accessed: "2026-09-04" } },
  ])("preserves a changed source $field when correcting otherwise exact legacy prose", ({ source }) => {
    const draft = legacyBuyerDocument();
    draft.insightArticle!.sources = draft.insightArticle!.sources.map((note) => note.href === legacyBuyerAgencySource.href
      ? structuredClone(source)
      : note);
    const original = structuredClone(draft);

    const normalized = normalizeManagedContent(buyerGuidePath, draft) as ManagedPageDocument;
    expect(normalized.insightArticle!.sections.flatMap((section) => section.paragraphs)).toContain(buyerAgencyParagraph);
    expect(normalized.insightArticle!.sources).toEqual(original.insightArticle!.sources);
    expect(normalized.insightArticle!.reviewedDate).toBe(buyerAgencyReviewDate);
    expect(draft).toEqual(original);
  });

  it("does not recreate an owner-removed agency section or change its remaining source notes", () => {
    const draft = legacyBuyerDocument();
    draft.insightArticle!.sections = draft.insightArticle!.sections.filter((section) => section.heading !== "Understand who represents whom");
    const original = structuredClone(draft);

    expect(normalizeManagedContent(buyerGuidePath, draft)).toEqual(original);
    expect(draft).toEqual(original);
  });

  it("does not restore removed sources while correcting exact legacy agency prose", () => {
    const draft = legacyBuyerDocument();
    draft.insightArticle!.sources = [];
    const original = structuredClone(draft);

    const normalized = normalizeManagedContent(buyerGuidePath, draft) as ManagedPageDocument;
    expect(normalized.insightArticle!.sections.flatMap((section) => section.paragraphs)).toContain(buyerAgencyParagraph);
    expect(normalized.insightArticle!.sources).toEqual([]);
    expect(draft).toEqual(original);
    expect(normalizeManagedContent(buyerGuidePath, structuredClone(normalized))).toEqual(normalized);
  });

  it("preserves a custom review date when correcting the exact legacy paragraph and source", () => {
    const draft = legacyBuyerDocument();
    draft.insightArticle!.reviewedDate = "2026-10-20";
    const original = structuredClone(draft);

    const normalized = normalizeManagedContent(buyerGuidePath, draft) as ManagedPageDocument;
    expect(normalized.insightArticle!.sections.flatMap((section) => section.paragraphs)).toContain(buyerAgencyParagraph);
    expect(normalized.insightArticle!.sources).toContainEqual(buyerAgencySource);
    expect(normalized.insightArticle!.reviewedDate).toBe("2026-10-20");
    expect(normalized.insightArticle!.publishedDate).toBe(original.insightArticle!.publishedDate);
    expect(draft).toEqual(original);
  });
});
