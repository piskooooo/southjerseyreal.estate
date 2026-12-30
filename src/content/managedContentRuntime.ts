import { comparisonGuides, type ComparisonGuide } from "./comparisonGuides";
import { compliance } from "./compliance";
import {
  connectNav,
  countyNav,
  footerLinkGroups,
  socialLinks,
} from "./navigation";
import { pageOverrides } from "./pageOverrides";
import { inquiryNewsletterAnswer, legacyInquiryNewsletterAnswer, resourcePages, type ResourcePage } from "./resourcePages";
import { defaultImage, normalizeRoutePath, seoEntries, siteUrl } from "./seo";
import {
  insightArticles,
  insightIndex,
  type InsightArticleContent,
  type InsightIndexContent,
} from "./insights";
import type { CommunityMasterPlans, ContentBlock, ImageAsset, PageSection, SitePage } from "./types";
import { workingWithAgentGuidePath } from "./workingWithAgentGuide";
import { gclGuidePath, googleMapsDisclosure, legacyGoogleMapsDisclosure } from "./gclGuide";
import { deptfordMallArticlePath } from "./deptfordMallArticle";
import { localStoryCards, populationFigures, populationStoryPath } from "./localStories";
import { buyerAgencyReviewDate, buyerGuidePath, previousBuyerReviewDate, upgradeBuyerAgencyParagraph } from "./buyerAgencyRevision";
import { revisedHeadings } from "./insightSections";
import {
  hasValidSampleSource, matchesExcerpt, municipalExample, municipalExampleSources, municipalGuidePath,
  newsletterSample, newsletterSeed, octoberNewsletterSample, zoningDirectorySource,
} from "./auditContent";

export const SITEWIDE_CONTENT_KEY = "__sitewide__";
const INSIGHT_INDEX_VERSION = 6;
const INSIGHT_CONTACT_LINKS_VERSION = 1;
const INSIGHT_NEWSLETTER_LINKS_VERSION = 1;
const INSIGHT_AGENT_GUIDE_LINKS_VERSION = 1;
const COUNTY_GUIDE_LINKS_VERSION = 1;
const insightAgentGuideLinkPaths = new Set([
  buyerGuidePath,
  "/insights/preparing-to-sell-a-new-jersey-home",
]);
const insightContactLinkPaths = new Set([
  "/insights/researching-a-south-jersey-property",
  "/insights/home-inspections-and-repair-questions",
  "/insights/municipal-records-permits-and-zoning",
  "/insights/questions-before-choosing-a-community",
  "/insights/coastal-property-due-diligence",
  "/insights/wells-septic-acreage-and-environmental-constraints",
]);

export type SiteLink = {
  label: string;
  path: string;
};

export type SocialLink = {
  label: string;
  icon: string;
  href: string;
};

export type SitewideContent = {
  brandName: string;
  header: {
    countiesLabel: string;
    countiesPath: string;
    connectLabel: string;
    connectPath: string;
    contactLabel: string;
    countyLinks: SiteLink[];
    connectLinks: SiteLink[];
    socialLinks: SocialLink[];
  };
  footer: {
    brandName: string;
    copyright: string;
    creatorCredit: string;
    creatorHref: string;
    supportLabel: string;
    supportHref: string;
    supportNote: string;
    cookieSettingsLabel: string;
    linkGroups: Array<{ label: string; links: SiteLink[] }>;
  };
  privacyBanner: {
    message: string;
    policyLabel: string;
    declineLabel: string;
    acceptLabel: string;
  };
};

export type NewsletterContent = {
  sample?: typeof newsletterSample;
  eyebrow: string;
  heading: string;
  introduction: string;
  topics: string[];
  note: string;
  confirmationMessage: string;
  submitLabel: string;
  submittingLabel: string;
  followupHeading: string;
  followupCopy: string;
  followupLabel: string;
  followupPath: string;
};

export type ManagedPageDocument = {
  page: SitePage;
  seo: {
    title: string;
    description: string;
    image: string;
  };
  comparisonGuide?: ComparisonGuide;
  insightArticle?: InsightArticleContent;
  insightIndex?: InsightIndexContent;
  insightIndexVersion?: number;
  seoVersion?: number;
  insightContactLinksVersion?: number;
  insightNewsletterLinksVersion?: number;
  insightAgentGuideLinksVersion?: number;
  countyGuideLinksVersion?: number;
  communitySummariesVersion?: number;
  communityDetailsVersion?: number;
  municipalExampleVersion?: number;
  resourcePage?: ResourcePage;
  newsletter?: NewsletterContent;
};

export type ManagedContent = SitewideContent | ManagedPageDocument;

export type ManagedContentRecord = {
  pageKey: string;
  draft: ManagedContent;
  savedDraft: ManagedContent;
  published: ManagedContent;
  publishedAt: string;
  updatedAt: string;
  exists: boolean;
};

export type PublicSiteContent = {
  sitewide: SitewideContent;
  pages: Map<string, ManagedPageDocument>;
  communityMasterPlans?: CommunityMasterPlans;
};

export type CountySiteContent = {
  pages: readonly SitePage[];
  communitySummariesVersion: number;
  upgradeCommunitySummaries: (page: SitePage, seed: SitePage) => void;
  communityDetailsVersion: number;
  upgradeCommunityDetails: (page: SitePage, seed: SitePage) => void;
  communityMasterPlans: CommunityMasterPlans;
};

export const sitewideSeed: SitewideContent = {
  brandName: "South Jersey Real Estate",
  header: {
    countiesLabel: "Counties",
    countiesPath: "/counties",
    connectLabel: "Connect",
    connectPath: "/connect",
    contactLabel: "Contact",
    countyLinks: countyNav.map((item) => ({ ...item })),
    connectLinks: connectNav.map((item) => ({ ...item })),
    socialLinks: socialLinks.map((item) => ({ ...item })),
  },
  footer: {
    brandName: "South Jersey Real Estate",
    copyright: "© 2026 South Jersey Real Estate",
    creatorCredit: "Website created and maintained by Fat Cat Finance, LLC.",
    creatorHref: "https://fatcat.finance",
    supportLabel: "Support SJRE",
    supportHref: "https://ko-fi.com/southjerseyrealestate?utm_source=southjerseyreal.estate&utm_medium=website&utm_campaign=sjre_support",
    supportNote: "Optional support. The newsletter remains free.",
    cookieSettingsLabel: "Cookie Settings",
    linkGroups: footerLinkGroups.map((group) => ({
      label: group.label,
      links: group.links.map((item) => ({ ...item })),
    })),
  },
  privacyBanner: {
    message: "This site uses optional analytics cookies to understand visits and improve local real estate content.",
    policyLabel: "Privacy Policy",
    declineLabel: "Decline",
    acceptLabel: "Accept Analytics",
  },
};

const defaultActionBlocks: ContentBlock[] = [
  { tag: "H2", text: "Have a real estate question?" },
  {
    tag: "P",
    text: "Get in touch about a property, a move, or the market.",
  },
  { tag: "A", text: "Contact", href: "/contact" },
];

const selectedSeoCountyPaths = new Set([
  "/atlantic-county",
  "/burlington-county",
  "/camden-county",
  "/cape-may-county",
  "/cumberland-county",
]);

const legacySeoDescriptions = new Map<string, string>([
  ["/atlantic-county", "Explore shore communities, inland municipalities, and places across the mainland in Atlantic County, New Jersey."],
  ["/burlington-county", "Explore Delaware River communities, suburban towns, and Pinelands municipalities across Burlington County, New Jersey."],
  ["/camden-county", "Explore Delaware River communities, established suburbs, and eastern townships across Camden County, New Jersey."],
  ["/cape-may-county", "Explore barrier-island shore towns and mainland communities across Cape May County, New Jersey."],
  ["/cumberland-county", "Explore cities and smaller communities across Cumberland County's agricultural, woodland, and Delaware Bay landscapes."],
]);

const countyGuideLinks = new Map<string, ContentBlock[]>([
  ["/counties", [
    { tag: "A", text: "How to compare towns", href: "/insights/questions-before-choosing-a-community" },
  ]],
  ["/camden-county", [
    { tag: "A", text: "Preparing to sell a New Jersey home", href: "/insights/preparing-to-sell-a-new-jersey-home" },
    { tag: "A", text: "Researching municipal records, permits, and zoning", href: "/insights/municipal-records-permits-and-zoning" },
  ]],
  ["/atlantic-county", [
    { tag: "A", text: "Coastal property due diligence for a shore home", href: "/insights/coastal-property-due-diligence" },
  ]],
  ["/burlington-county", [
    { tag: "A", text: "Researching a property beyond the listing", href: "/insights/researching-a-south-jersey-property" },
    { tag: "A", text: "Researching municipal records, permits, and zoning", href: "/insights/municipal-records-permits-and-zoning" },
  ]],
  ["/cape-may-county", [
    { tag: "A", text: "Coastal property due diligence for a shore home", href: "/insights/coastal-property-due-diligence" },
  ]],
  ["/cumberland-county", [
    { tag: "A", text: "Researching a property beyond the listing", href: "/insights/researching-a-south-jersey-property" },
    { tag: "A", text: "Researching a home with wells, septic, or acreage", href: "/insights/wells-septic-acreage-and-environmental-constraints" },
  ]],
  ["/gloucester-county", [
    { tag: "A", text: "Researching a property beyond the listing", href: "/insights/researching-a-south-jersey-property" },
    { tag: "A", text: "Researching municipal records, permits, and zoning", href: "/insights/municipal-records-permits-and-zoning" },
  ]],
  ["/salem-county", [
    { tag: "A", text: "Researching a property beyond the listing", href: "/insights/researching-a-south-jersey-property" },
    { tag: "A", text: "Researching a home with wells, septic, or acreage", href: "/insights/wells-septic-acreage-and-environmental-constraints" },
  ]],
]);

const countyGuidanceSection = (page: SitePage): PageSection => ({
  id: "county-buyer-seller-guidance",
  kind: "support",
  blocks: [
    { tag: "H2", text: `Buying or selling in ${page.title.split(",")[0]}?` },
    {
      tag: "P",
      text: "Use these community profiles as a starting point. I can help you compare recent sales, look into a property’s history or decide which repairs to discuss before listing.",
    },
    { tag: "A", text: "Read Buyer and Seller Guides", href: "/insights" },
    { tag: "A", text: "Contact Arthur", href: "/contact" },
  ],
  images: [],
});

const withSelectedCountyGuidance = (page: SitePage): SitePage => {
  if (!selectedSeoCountyPaths.has(page.path)) return page;
  if (page.sections.some((section) => section.id === "county-buyer-seller-guidance")) return page;
  return {
    ...page,
    sections: [page.sections[0], countyGuidanceSection(page), ...page.sections.slice(1)],
  };
};

const aboutProfileCta: ContentBlock = {
  tag: "A",
  text: "Contact",
  href: "/contact",
};

const homeLightHeroImage: ImageAsset = {
  src: "/assets/home-light-hero-beach-sunrise.jpg",
  alt: "Sunrise over a South Jersey beach with ocean waves, glowing sky, and shoreline in the foreground.",
};

const isLegacyActionSection = (section: PageSection) => {
  const headings = section.blocks
    .filter((block) => block.tag === "H2")
    .map((block) => block.text);
  return headings.includes("Thinking of Selling?") && headings.includes("Looking to Buy?");
};

const withImageMetadata = (page: SitePage): SitePage => ({
  ...page,
  sections: page.sections.map((section, index) => {
    let kind: PageSection["kind"] = section.kind || "standard";
    if (!section.kind) {
      if (isLegacyActionSection(section)) kind = "action";
      else if (page.path === "/" && index === 0) kind = "hero";
      else if (page.path === "/" && index === 1) kind = "profile";
      else if (page.path === "/about" && index === 0) kind = "profile";
      else if (page.path === "/contact" && index === 0) kind = "intro";
      else if (page.path === "/contact") kind = "promo";
      else if (page.path.endsWith("-county") && index === 0) kind = "intro";
      else if (page.path.endsWith("-county") && section.images.length > 0) kind = "town";
      else if (page.path.endsWith("-county") && section.images.length === 0) kind = "support";
    }

    const sourceBlocks = kind === "action" && section.id !== "home-action"
      ? defaultActionBlocks
      : section.blocks;
    const blocks = sourceBlocks.map((block) => ({ ...block }));
    if (page.path === "/about" && index === 0 && !blocks.some((block) => block.tag === "A")) {
      const firstDetailHeading = blocks.findIndex((block) => block.tag === "H3");
      blocks.splice(firstDetailHeading < 0 ? blocks.length : firstDetailHeading, 0, { ...aboutProfileCta });
    }

    const sourceImages: ImageAsset[] = page.path === "/" && index === 0 && section.images.length < 2
      ? [...section.images, homeLightHeroImage]
      : section.images;

    return {
      ...section,
      kind,
      blocks,
      images: sourceImages.map((image) => ({
        ...image,
        storagePath: image.storagePath || "",
        thumbnail: image.thumbnail || image.src,
        thumbnailPath: image.thumbnailPath || "",
      })),
    };
  }),
});

/** Shared behavior; the public runtime supplies county inputs only when needed. */
export function createManagedContentRuntime(countyContent?: CountySiteContent) {
  const canonicalSourcePages = new Map(
    [...(countyContent?.pages || []), ...pageOverrides]
      .map(withSelectedCountyGuidance)
      .map((page) => [page.path, page]),
  );

  const placeholderPage = (path: string, title: string): SitePage => ({
    path,
    title,
    sections: [],
  });

  const keepRenderedSections = (page: SitePage, hasStructuredBody: boolean): SitePage => {
    let allowedKinds: PageSection["kind"][] | undefined;
    if (page.path === "/") allowedKinds = ["hero", "profile", "action"];
    else if (page.path === "/about") allowedKinds = ["profile", "promo", "action"];
    else if (page.path === "/contact") allowedKinds = ["intro", "promo"];
    else if (page.path === "/newsletter") allowedKinds = [];
    else if (hasStructuredBody) allowedKinds = ["action"];
    if (!allowedKinds) return page;
    return {
      ...page,
      sections: page.sections.filter((section) => allowedKinds.includes(section.kind)),
    };
  };

  const countyPaths = new Set(countyNav.map((county) => county.path));
  const managedPageSeeds: ManagedPageDocument[] = seoEntries.filter((entry) => (
    !countyPaths.has(entry.path) || canonicalSourcePages.has(entry.path)
  )).map((entry) => {
    const insightArticle = insightArticles[entry.path];
    const isInsightIndex = entry.path === "/insights";
    const source = canonicalSourcePages.get(entry.path)
      || placeholderPage(
        entry.path,
        insightArticle?.title || (isInsightIndex ? insightIndex.title : entry.title),
      );
    const comparisonGuide = comparisonGuides[entry.path];
    const resourcePage = resourcePages[entry.path];
    const hasStructuredBody = Boolean(
      comparisonGuide || resourcePage || insightArticle || isInsightIndex,
    );
    const page = keepRenderedSections(withImageMetadata(source), hasStructuredBody);
    const guideLinks = countyGuideLinks.get(entry.path);
    const intro = page.sections.find((section) => section.kind === "intro");
    if (guideLinks && intro) intro.blocks.push(...structuredClone(guideLinks));
    return {
      page,
      seo: {
        title: entry.title,
        description: entry.description,
        image: entry.image || defaultImage,
      },
      ...(comparisonGuide
        ? { comparisonGuide: structuredClone(comparisonGuide) }
        : {}),
      ...(resourcePage
        ? { resourcePage: structuredClone(resourcePage) }
        : {}),
      ...(insightArticle
        ? { insightArticle: structuredClone(insightArticle) }
        : {}),
      ...(insightArticle || isInsightIndex ? { seoVersion: 1 } : {}),
      ...(entry.path === municipalGuidePath ? { municipalExampleVersion: 1 } : {}),
      ...(isInsightIndex
        ? { insightIndex: structuredClone(insightIndex), insightIndexVersion: INSIGHT_INDEX_VERSION }
        : {}),
      ...(insightContactLinkPaths.has(entry.path)
        ? { insightContactLinksVersion: INSIGHT_CONTACT_LINKS_VERSION }
        : {}),
      ...(insightArticle?.relatedLinks.some(link => link.href === "/newsletter")
        ? { insightNewsletterLinksVersion: INSIGHT_NEWSLETTER_LINKS_VERSION }
        : {}),
      ...(insightAgentGuideLinkPaths.has(entry.path)
        ? { insightAgentGuideLinksVersion: INSIGHT_AGENT_GUIDE_LINKS_VERSION }
        : {}),
      ...(guideLinks ? { countyGuideLinksVersion: COUNTY_GUIDE_LINKS_VERSION } : {}),
      ...(countyContent && entry.path.endsWith("-county") ? {
        communitySummariesVersion: countyContent.communitySummariesVersion,
        communityDetailsVersion: countyContent.communityDetailsVersion,
      } : {}),
      ...(entry.path === "/newsletter"
        ? { newsletter: structuredClone(newsletterSeed) }
        : {}),
    };
  });

  const managedPageSeedByPath = new Map(
    managedPageSeeds.map((document) => [document.page.path, document]),
  );

  const managedContentSeeds = new Map<string, ManagedContent>([
    [SITEWIDE_CONTENT_KEY, sitewideSeed],
    ...managedPageSeeds.map((document) => [document.page.path, document] as const),
  ]);

  const managedContentKeys = [...managedContentSeeds.keys()];

  const isObject = (value: unknown): value is Record<string, unknown> => (
    Boolean(value) && typeof value === "object" && !Array.isArray(value)
  );

  function sameSiteDestination(href: string): string | undefined {
    const candidate = href.trim();
    if (/[\\\u0000-\u001f\u007f]/.test(href)) return undefined;
    if ((!candidate.startsWith("/") || candidate.startsWith("//")) && !/^https?:\/\//i.test(candidate)) return undefined;
    try {
      const url = new URL(candidate, siteUrl);
      if (url.origin !== siteUrl || url.username || url.password) return undefined;
      return normalizeRoutePath(url.pathname);
    } catch {
      return undefined;
    }
  }

  function mergeSeedValues(values: unknown[]): unknown {
    const defined = values.filter((value) => value !== undefined);
    if (!defined.length) return undefined;
    if (defined.every(Array.isArray)) return defined.flatMap((value) => value as unknown[]);
    if (defined.every(isObject)) {
      const objects = defined as Array<Record<string, unknown>>;
      const keys = new Set(objects.flatMap((value) => Object.keys(value)));
      return Object.fromEntries([...keys].map((key) => [
        key,
        mergeSeedValues(objects.map((value) => value[key])),
      ]));
    }
    return structuredClone(defined[0]);
  }

  type ObjectArraySchema = {
    allowedKeys: string[];
    keySeeds: Map<string, unknown>;
    requiredKeys: Set<string>;
  };

  const objectArraySchemaCache = new WeakMap<unknown[], ObjectArraySchema>();

  function objectArraySchema(seed: unknown[], objectSeeds: Array<Record<string, unknown>>) {
    const cached = objectArraySchemaCache.get(seed);
    if (cached) return cached;
    const contentBlockKeys = ["href", "type", "placeholder", "accessed"];
    const isContentBlockArray = objectSeeds.every((item) => (
      typeof item.tag === "string" && typeof item.text === "string"
    ));
    const allowedKeys = [...new Set([
      ...objectSeeds.flatMap((item) => Object.keys(item)),
      ...(isContentBlockArray ? contentBlockKeys : []),
    ])];
    const schema = {
      allowedKeys,
      keySeeds: new Map(allowedKeys.map((key) => [
        key,
        mergeSeedValues(objectSeeds.map((candidate) => candidate[key]))
          ?? (isContentBlockArray && contentBlockKeys.includes(key) ? "" : undefined),
      ])),
      requiredKeys: new Set(allowedKeys.filter((key) => objectSeeds.every((item) => key in item))),
    };
    objectArraySchemaCache.set(seed, schema);
    return schema;
  }

  function normalizeAgainstSeed(value: unknown, seed: unknown): unknown {
    if (typeof seed === "string") return typeof value === "string" ? value : seed;
    if (typeof seed === "number") return typeof value === "number" && Number.isFinite(value) ? value : seed;
    if (typeof seed === "boolean") return typeof value === "boolean" ? value : seed;
    if (Array.isArray(seed)) {
      if (!Array.isArray(value)) return structuredClone(seed);
      if (!seed.length) return value.slice(0, 100);
      const objectSeeds = seed.filter(isObject);
      if (objectSeeds.length === seed.length) {
        const { allowedKeys, keySeeds, requiredKeys } = objectArraySchema(seed, objectSeeds);
        return value.slice(0, 100).map((item, index) => {
          if (!isObject(item)) {
            return normalizeAgainstSeed(item, seed[index] ?? seed[0]);
          }
          const samePosition = isObject(seed[index]) ? seed[index] : undefined;
          const result: Record<string, unknown> = {};
          for (const key of allowedKeys) {
            const hasValue = key in item;
            if (!hasValue && !requiredKeys.has(key)) continue;
            const keySeed = keySeeds.get(key);
            result[key] = hasValue
              ? normalizeAgainstSeed(item[key], keySeed)
              : structuredClone(samePosition?.[key] ?? keySeed);
          }
          return result;
        });
      }
      const itemSeed = mergeSeedValues(seed);
      return value.slice(0, 100).map((item) => normalizeAgainstSeed(item, itemSeed));
    }
    if (isObject(seed)) {
      if (!isObject(value)) return structuredClone(seed);
      return Object.fromEntries(
        Object.entries(seed).map(([key, child]) => [
          key,
          normalizeAgainstSeed(value[key], child),
        ]),
      );
    }
    return structuredClone(seed);
  }

  function normalizeManagedContent(pageKey: string, value: unknown): ManagedContent {
    const seed = managedContentSeeds.get(pageKey);
    if (!seed) throw new Error("The website database returned an unknown page.");
    const normalized = normalizeAgainstSeed(value, seed) as ManagedContent;
    if (pageKey !== SITEWIDE_CONTENT_KEY) {
      (normalized as ManagedPageDocument).page.path = pageKey;
    } else {
      const site = normalized as SitewideContent;
      for (const link of [...site.header.connectLinks, ...site.footer.linkGroups.flatMap(group => group.links)]) {
        if (link.path === "/insights" && link.label === "Insights") link.label = "Guides & Local Stories";
      }
    }
    if (pageKey === "/newsletter") {
      const newsletter = (normalized as ManagedPageDocument).newsletter!;
      if (newsletter.heading === "Newsletter") newsletter.heading = newsletterSeed.heading;
      if (newsletter.eyebrow === "South Jersey market updates") newsletter.eyebrow = newsletterSeed.eyebrow;
      if (newsletter.confirmationMessage === "Your email is confirmed. Welcome to the newsletter.") {
        newsletter.confirmationMessage = newsletterSeed.confirmationMessage;
      }
      if (newsletter.introduction === "A weekly real estate email for South Jersey homeowners, buyers, and locals who want to keep an eye on the market without digging through scattered reports."
        || newsletter.introduction === "Get one email a week about South Jersey homes, local development and the housing market.") {
        newsletter.introduction = newsletterSeed.introduction;
      }
      if (newsletter.note === "No spam. No daily blast. Just useful local notes focused on South Jersey once a week.") {
        newsletter.note = newsletterSeed.note;
      }
      const sample = newsletter.sample;
      const stored = isObject(value) && isObject(value.newsletter) ? value.newsletter.sample : undefined;
      const hasSourceFields = isObject(stored) && ("sourceLabel" in stored || "sourceUrl" in stored);
      if (sample && hasSourceFields) {
        // A partially filled citation should never borrow the default story's label or URL.
        sample.sourceLabel = typeof stored.sourceLabel === "string" ? stored.sourceLabel : "";
        sample.sourceUrl = typeof stored.sourceUrl === "string" ? stored.sourceUrl : "";
      }
      if (sample && !hasSourceFields && matchesExcerpt(sample, octoberNewsletterSample)) {
        newsletter.sample = { ...structuredClone(newsletterSample), visible: sample.visible };
      } else if (sample && sample.sourceUrl.trim() === newsletterSample.sourceUrl && !matchesExcerpt(sample, newsletterSample)) {
        // Legacy samples have no source fields. Never inherit another story's attribution.
        sample.sourceLabel = "";
        sample.sourceUrl = "";
      }
    }
    if (pageKey === "/connect") {
      const card = (normalized as ManagedPageDocument).page.sections.find(section => section.id === "connect-insights");
      for (const block of card?.blocks ?? []) {
        if (block.tag === "H2" && block.text === "Insights") block.text = "Guides & Local Stories";
        if (block.tag === "A" && block.href === "/insights" && block.text === "Browse Insights") block.text = "Browse Guides & Local Stories";
        if (block.tag === "P" && block.text === "Read sourced, evergreen guides to buying, selling, and researching property in New Jersey and South Jersey.") {
          block.text = "Read South Jersey stories and guides to buying, selling and researching a home.";
        }
      }
    }
    if (pageKey === "/faq") {
      const answer = (normalized as ManagedPageDocument).resourcePage?.panels
        .find((panel) => panel.id === "communications")?.blocks
        .find((block) => block.tag === "P" && block.text === legacyInquiryNewsletterAnswer);
      if (answer) answer.text = inquiryNewsletterAnswer;
    }
    if (pageKey === "/privacy-policy") {
      const document = normalized as ManagedPageDocument;
      let updated = false;
      for (const section of document.page.sections) {
        for (const block of section.blocks) {
          if (block.tag === "P" && block.text === legacyGoogleMapsDisclosure) {
            block.text = googleMapsDisclosure;
            updated = true;
          }
        }
      }
      if (updated) {
        for (const section of document.page.sections) {
          for (const block of section.blocks) {
            if (block.tag === "P" && block.text === "Last updated: July 19, 2026") {
              block.text = "Last updated: November 15, 2026";
            }
          }
        }
      }
    }
    if (pageKey.endsWith("-county") && countyContent) {
      const document = normalized as ManagedPageDocument;
      const seedDocument = seed as ManagedPageDocument;
      const summariesVersion = isObject(value) ? value.communitySummariesVersion : undefined;
      if (typeof summariesVersion !== "number" || summariesVersion < countyContent.communitySummariesVersion) {
        countyContent.upgradeCommunitySummaries(document.page, seedDocument.page);
      }
      document.communitySummariesVersion = countyContent.communitySummariesVersion;
      const detailsVersion = isObject(value) ? value.communityDetailsVersion : undefined;
      if (typeof detailsVersion !== "number" || detailsVersion < countyContent.communityDetailsVersion) {
        countyContent.upgradeCommunityDetails(document.page, seedDocument.page);
      }
      document.communityDetailsVersion = countyContent.communityDetailsVersion;
      const guidance = seedDocument.page.sections.find(
        (section) => section.id === "county-buyer-seller-guidance",
      );
      const guidanceCopy = document.page.sections.find(section => section.id === guidance?.id)?.blocks
        .find(block => block.tag === "P" && block.text === "Use these community profiles as a starting point, then narrow the research to the property, municipality, and transaction questions that matter to you. Arthur Pisko Jr., a South Jersey REALTOR®, helps New Jersey buyers and sellers plan their next steps.");
      if (guidanceCopy && guidance) guidanceCopy.text = guidance.blocks[1].text;
      if (guidance && !document.page.sections.some((section) => section.id === guidance.id)) {
        document.page.sections.splice(1, 0, structuredClone(guidance));
      }
      const seedSections = new Map(seedDocument.page.sections.map((section) => [section.id, section]));
      for (const section of document.page.sections) {
        const seedImage = seedSections.get(section.id)?.images[0];
        const image = section.images[0];
        if (!seedImage?.src.startsWith("/assets/community/") || !image || image.storagePath) continue;
        if (!image.src.startsWith("/assets/live/") && image.src !== seedImage.src) continue;
        section.images[0] = {
          ...image,
          ...seedImage,
          storagePath: "",
          thumbnail: seedImage.src,
          thumbnailPath: "",
        };
      }
    }
    const guideLinks = countyGuideLinks.get(pageKey);
    if (guideLinks) {
      const document = normalized as ManagedPageDocument;
      const storedVersion = isObject(value) ? value.countyGuideLinksVersion : undefined;
      // Add the selected reading links to older content once. Saved versions
      // preserve later owner edits, reordering, and intentional removals.
      if (typeof storedVersion !== "number" || storedVersion < COUNTY_GUIDE_LINKS_VERSION) {
        const seedIntro = (seed as ManagedPageDocument).page.sections.find((section) => section.kind === "intro");
        const intro = document.page.sections.find((section) => section.id === seedIntro?.id);
        if (intro) {
          const existingHrefs = new Set(intro.blocks.filter((block) => block.tag === "A").map((block) => block.href));
          intro.blocks.push(...structuredClone(guideLinks.filter((block) => !existingHrefs.has(block.href))));
        }
      }
      document.countyGuideLinksVersion = COUNTY_GUIDE_LINKS_VERSION;
    }
    if (pageKey === "/about") {
      const document = normalized as ManagedPageDocument;
      for (const section of document.page.sections) {
        for (const image of section.images) {
          if (image.alt === "Portrait of Arthur Pisko Jr. wearing glasses, a black shirt, and a plaid tie against a plain background.") {
            image.alt = "Portrait of Arthur Pisko Jr. wearing glasses and a black suit jacket.";
          }
        }
      }
    }
    if (pageKey === "/") {
      const document = normalized as ManagedPageDocument;
      const seedDocument = seed as ManagedPageDocument;
      if (document.seo.title === "South Jersey Real Estate | Counties, Towns & Local Information") {
        document.seo.title = seedDocument.seo.title;
      }
      if (document.seo.description === "Explore South Jersey real estate and local information across Atlantic, Burlington, Camden, Cape May, Cumberland, Gloucester, and Salem Counties.") {
        document.seo.description = seedDocument.seo.description;
      }

      const hero = document.page.sections.find((section) => section.id === "home-hero");
      const seedHero = seedDocument.page.sections.find((section) => section.id === "home-hero");
      const legacyHeroTexts = new Set([
        "Welcome to South Jersey Real Estate, a local guide to communities, real estate information, and practical buyer and seller resources across the region.",
        "Welcome to South Jersey Real Estate, a hub for real estate and local information throughout South Jersey. Use the county menu to explore each part of the region.",
        "Explore county-by-county local information and practical buyer and seller guidance from Arthur Pisko Jr., a South Jersey REALTOR® with local roots.",
      ]);
      const legacyHeroParagraph = hero?.blocks.find((block) => block.tag === "P" && legacyHeroTexts.has(block.text));
      const seedHeroParagraph = seedHero?.blocks.find((block) => block.tag === "P");
      if (legacyHeroParagraph && seedHeroParagraph) {
        legacyHeroParagraph.text = seedHeroParagraph.text;
      }

      const action = document.page.sections.find((section) => section.id === "home-action");
      const seedAction = seedDocument.page.sections.find((section) => section.id === "home-action");
      const about = document.page.sections.find(section => section.id === "home-about");
      const seedAbout = seedDocument.page.sections.find(section => section.id === "home-about")!;
      if (about) {
        about.blocks = about.blocks.flatMap(block => {
          if (block.tag === "P" && block.text === "From Delaware River towns and established suburbs to farmland, the Pine Barrens, Delaware Bay, and the Atlantic shore, South Jersey changes considerably from county to county.") {
            return [structuredClone(seedAbout.blocks[1])];
          }
          if (block.tag === "P" && block.text === "Explore local real estate, housing snapshots, schools, parks, transportation, shopping, dining, and the character of communities throughout the region.") return [];
          if (block.tag === "A" && block.href === "/counties" && block.text === "Explore Counties") {
            return structuredClone(seedAbout.blocks.filter(item => item.tag === "A"
              && (item.href === "/counties" || !about.blocks.some(existing => existing.href === item.href))));
          }
          return [block];
        });
      }
      for (const block of action?.blocks ?? []) {
        if (block.tag === "P" && block.text === "Arthur Pisko Jr., a South Jersey REALTOR® with local roots, helps residential buyers and sellers understand the process, organize property-specific questions, and plan their next steps.") block.text = seedAction!.blocks[1].text;
        if (block.tag === "A" && block.href === "/contact" && block.text === "Contact Arthur") block.text = "Ask about a property";
      }
      if (action && seedAction && JSON.stringify(action.blocks) === JSON.stringify(defaultActionBlocks)) {
        action.blocks = structuredClone(seedAction.blocks);
      }
    }
    if (pageKey === "/counties") {
      const document = normalized as ManagedPageDocument;
      const seedDocument = seed as ManagedPageDocument;
      for (const county of countyNav) {
        const seedCard = seedDocument.page.sections.find((section) => (
          section.blocks.some((block) => block.tag === "A" && block.href === county.path)
        ));
        const card = document.page.sections.find((section) => (
          section.id === seedCard?.id
          && section.blocks.some((block) => block.tag === "A" && block.href === county.path)
        ));
        const legacyParagraph = card?.blocks.find((block) => (
          block.tag === "P"
          && block.text === `Explore towns, cities, and local real estate information across ${county.label} County.`
        ));
        const seedParagraph = seedCard?.blocks.find((block) => block.tag === "P");
        if (legacyParagraph && seedParagraph) legacyParagraph.text = seedParagraph.text;
      }
    }
    const legacySeoDescription = legacySeoDescriptions.get(pageKey);
    if (legacySeoDescription) {
      const document = normalized as ManagedPageDocument;
      const seedDocument = seed as ManagedPageDocument;
      if (document.seo.description === legacySeoDescription) {
        document.seo.description = seedDocument.seo.description;
      }
    }
    if (pageKey === "/insights") {
      const document = normalized as ManagedPageDocument;
      const seedDocument = seed as ManagedPageDocument;
      const storedVersion = isObject(value) ? value.insightIndexVersion : undefined;
      // Keep the original three-guide expansion separate from later additions,
      // so a new guide never restores an owner's previously removed cards.
      if (typeof storedVersion !== "number" || storedVersion < 1) {
        const publishedCards = document.insightIndex?.articles || [];
        const seededCards = seedDocument.insightIndex?.articles || [];
        const publishedHrefs = new Set(publishedCards.map((card) => card.href));
        document.insightIndex = {
          ...document.insightIndex!,
          articles: [...publishedCards, ...seededCards.filter((card) => !publishedHrefs.has(card.href))],
        };
      } else if (storedVersion < 2) {
        const cards = document.insightIndex?.articles;
        const newCard = seedDocument.insightIndex?.articles.find((card) => card.href === workingWithAgentGuidePath);
        if (cards && newCard && !cards.some((card) => card.href === workingWithAgentGuidePath)) {
          cards.push(structuredClone(newCard));
        }
      }
      if (typeof storedVersion === "number" && storedVersion >= 1 && storedVersion < 3) {
        const cards = document.insightIndex?.articles;
        const newCard = seedDocument.insightIndex?.articles.find((card) => card.href === gclGuidePath);
        if (cards && newCard && !cards.some((card) => card.href === gclGuidePath)) {
          cards.push(structuredClone(newCard));
        }
      }
      if (typeof storedVersion === "number" && storedVersion >= 1 && storedVersion < 4) {
        const cards = document.insightIndex?.articles;
        const newCard = seedDocument.insightIndex?.articles.find((card) => card.href === deptfordMallArticlePath);
        if (cards && newCard && !cards.some((card) => card.href === deptfordMallArticlePath)) {
          cards.push(structuredClone(newCard));
        }
      }
      if (typeof storedVersion === "number" && storedVersion >= 1 && storedVersion < 6) {
        const cards = document.insightIndex!.articles;
        const existing = new Set(cards.map(card => card.href));
        // Version five already offered the original seven stories. Respect any removals.
        const additions = localStoryCards.filter(card =>
          (storedVersion < 5 || card.href === populationStoryPath) && !existing.has(card.href)
        );
        cards.push(...structuredClone(additions));
      }
      const buyerCard = document.insightIndex?.articles.find((card) => card.href === buyerGuidePath);
      const index = document.insightIndex!;
      if (index.title === "South Jersey Real Estate Guides") index.title = insightIndex.title;
      if (index.introduction === "Practical, sourced guides for buying, selling, and researching property. South Jersey is the focus, and Arthur works with clients throughout New Jersey. Each guide shows when its underlying information was last substantively reviewed.") index.introduction = insightIndex.introduction;
      for (const card of index.articles) {
        const original = insightIndex.articles.find(item => item.href === card.href);
        if (original?.storyDate && card.storyDate === undefined) card.storyDate = original.storyDate;
        if (original && card.href === municipalGuidePath && card.summary === "A practical way to use municipal records, permits, certificates, zoning information, and official contacts in a home search.") card.summary = original.summary;
      }
      if (buyerCard?.reviewedDate === previousBuyerReviewDate) buyerCard.reviewedDate = buyerAgencyReviewDate;
      document.insightIndexVersion = INSIGHT_INDEX_VERSION;
    }
    if (pageKey.startsWith("/insights/")) {
      const guide = (normalized as ManagedPageDocument).insightArticle;
      for (const section of guide?.sections ?? []) {
        const revised = revisedHeadings.get(section.heading);
        if (revised && insightArticles[pageKey]?.sections.some(original => original.heading === revised)) {
          section.heading = revised;
        }
      }
    }
    if (pageKey === deptfordMallArticlePath || pageKey === gclGuidePath) {
      const links = (normalized as ManagedPageDocument).insightArticle?.relatedLinks ?? [];
      for (const link of links) {
        const replacement = (seed as ManagedPageDocument).insightArticle!.relatedLinks.find(item => item.href.split("#")[0] === link.href);
        if (replacement && (
          (link.href === "/gloucester-county" && link.label === "Explore Gloucester County")
          || (link.href === "/camden-county" && link.label === "Explore Camden County")
          || (link.href === "/insights" && link.label === "Browse more Insights")
        )) Object.assign(link, replacement);
      }
    }
    if (pageKey === buyerGuidePath) {
      const article = (normalized as ManagedPageDocument).insightArticle;
      if (article) upgradeBuyerAgencyParagraph(article);
    }
    if (insightContactLinkPaths.has(pageKey)) {
      const document = normalized as ManagedPageDocument;
      const seedDocument = seed as ManagedPageDocument;
      const storedVersion = isObject(value) ? value.insightContactLinksVersion : undefined;
      if (typeof storedVersion !== "number" || storedVersion < INSIGHT_CONTACT_LINKS_VERSION) {
        const links = document.insightArticle?.relatedLinks;
        const contactLink = seedDocument.insightArticle?.relatedLinks.find((link) => link.href === "/contact");
        if (links && contactLink && !links.some((link) => /^\/contact\/?(?:[?#]|$)/.test(link.href))) {
          links.push(structuredClone(contactLink));
        }
      }
      document.insightContactLinksVersion = INSIGHT_CONTACT_LINKS_VERSION;
    }
    if ((seed as ManagedPageDocument).insightNewsletterLinksVersion) {
      const document = normalized as ManagedPageDocument;
      const storedVersion = isObject(value) ? value.insightNewsletterLinksVersion : undefined;
      if (typeof storedVersion !== "number" || !Number.isFinite(storedVersion) || storedVersion < INSIGHT_NEWSLETTER_LINKS_VERSION) {
        const links = document.insightArticle?.relatedLinks;
        const link = (seed as ManagedPageDocument).insightArticle?.relatedLinks.find(item => item.href === "/newsletter");
        if (links && link && !links.some(item => sameSiteDestination(item.href) === "/newsletter")) {
          const contactIndex = links.findIndex(item => sameSiteDestination(item.href) === "/contact");
          links.splice(contactIndex < 0 ? links.length : contactIndex, 0, structuredClone(link));
        }
      }
      document.insightNewsletterLinksVersion = INSIGHT_NEWSLETTER_LINKS_VERSION;
    }
    if (insightAgentGuideLinkPaths.has(pageKey)) {
      const document = normalized as ManagedPageDocument;
      const seedDocument = seed as ManagedPageDocument;
      const storedVersion = isObject(value) ? value.insightAgentGuideLinksVersion : undefined;
      if (typeof storedVersion !== "number" || !Number.isFinite(storedVersion) || storedVersion < INSIGHT_AGENT_GUIDE_LINKS_VERSION) {
        const links = document.insightArticle?.relatedLinks;
        const guideLink = seedDocument.insightArticle?.relatedLinks.find((link) => link.href === workingWithAgentGuidePath);
        if (links && guideLink && !links.some((link) => sameSiteDestination(link.href) === workingWithAgentGuidePath)) {
          const contactIndex = links.findIndex((link) => sameSiteDestination(link.href) === "/contact");
          links.splice(contactIndex < 0 ? links.length : contactIndex, 0, structuredClone(guideLink));
        }
      }
      document.insightAgentGuideLinksVersion = INSIGHT_AGENT_GUIDE_LINKS_VERSION;
    }
    if (pageKey === municipalGuidePath) {
      const document = normalized as ManagedPageDocument;
      const storedVersion = isObject(value) ? value.municipalExampleVersion : undefined;
      const article = document.insightArticle;
      if (article?.summary === "Municipal records can turn broad listing questions into focused parcel questions about permits, zoning, certificates, and intended uses.") article.summary = (seed as ManagedPageDocument).insightArticle!.summary;
      if (article && (typeof storedVersion !== "number" || !Number.isFinite(storedVersion) || storedVersion < 1)) {
        if (!article.sections.some(section => section.heading === municipalExample.heading)) {
          article.sections.push(structuredClone(municipalExample));
        }
        article.sources = article.sources.map(source => (
          source.tag === "SOURCE"
          && source.text === "New Jersey Department of Community Affairs — Zoning Map and Ordinance Directory"
          && source.href === "https://www.nj.gov/dca/"
          && source.accessed === "2026-08-10"
            ? structuredClone(zoningDirectorySource) : source
        ));
        for (const source of municipalExampleSources) {
          if (!article.sources.some(existing => existing.href === source.href)) article.sources.push(structuredClone(source));
        }
      }
      document.municipalExampleVersion = 1;
    }
    if (pageKey === "/insights" || pageKey.startsWith("/insights/")) {
      const document = normalized as ManagedPageDocument;
      const defaults = (seed as ManagedPageDocument).seo;
      const version = isObject(value) ? value.seoVersion : undefined;
      if (typeof version !== "number" || version < 1) {
        if (document.insightIndex) {
          if (document.seo.title === "Insights | South Jersey Real Estate Guides") {
            document.seo.title = defaults.title;
          }
          if (document.seo.description === "Read sourced, evergreen guides to buying, selling, and researching property in New Jersey and across South Jersey.") {
            document.seo.description = defaults.description;
          }
        }
        if (document.insightArticle) {
          const oldImage = pageKey === "/insights/preparing-to-sell-a-new-jersey-home"
            ? "/assets/live/pitman-gloucester-jpg.webp" : defaultImage;
          if (document.seo.image === oldImage) document.seo.image = defaults.image;
          if (pageKey === municipalGuidePath
            && document.insightArticle.sections.some(({ heading }) => heading === municipalExample.heading)
            && document.seo.description === "Use municipal records, permits, certificates, and zoning information to research a New Jersey property before relying on an intended use.") {
            document.seo.description = defaults.description;
          }
        }
      }
      document.seoVersion = 1;
    }
    return normalized;
  }

  const linkFieldNames = new Set([
    "countiesPath",
    "connectPath",
    "creatorHref",
    "supportHref",
    "followupPath",
    "href",
    "licenseUrl",
    "path",
    "phoneHref",
    "sourceUrl",
  ]);
  const imageFieldNames = new Set(["image", "src", "thumbnail"]);
  const internalLinkFieldNames = new Set(["countiesPath", "connectPath", "followupPath"]);

  function isAllowedInternalPath(value: string) {
    return value.startsWith("/") && !value.startsWith("//") && !/[\\\u0000-\u001f\u007f]/.test(value);
  }

  function isAllowedManagedUrl(value: string, imageOnly: boolean) {
    const candidate = value.trim();
    if (!candidate) return true;
    if (/[\\\u0000-\u001f\u007f]/.test(value)) return false;
    if (isAllowedInternalPath(candidate)) return true;
    try {
      const url = new URL(candidate);
      if (url.username || url.password) return false;
      if (imageOnly) return url.protocol === "https:";
      return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol);
    } catch {
      return false;
    }
  }

  const communityPageKeys = new Set([
    "/counties",
    "/atlantic-county",
    "/burlington-county",
    "/camden-county",
    "/cape-may-county",
    "/cumberland-county",
    "/gloucester-county",
    "/salem-county",
    "/why-new-jersey",
    "/why-south-jersey",
  ]);

  const prohibitedMarketingClaims = [
    /\bfamily[- ]friendly\b/i,
    /\b(?:perfect|ideal|great|best) (?:for|place|community|neighbou?rhood|town|schools?)\b/i,
    /\b(?:young professionals?|retirees?|empty nesters?)\b/i,
    /\b(?:safe(?:st)? neighbou?rhoods?|low crime|crime[- ]free)\b/i,
    /\b(?:top[- ]rated|excellent|good|strong) schools?\b/i,
    /\b(?:prestigious|exclusive|up[- ]and[- ]coming)\b/i,
    /\b(?:guaranteed|maximum exposure|winning offers?)\b/i,
  ];

  const unsupportedCommunityFacts = [
    /\bmedian (?:sale|sold|home|listing) price\b/i,
    /\baverage (?:property tax|sale price|tax bill)\b/i,
    /\b(?:crime|school) ratings?\b/i,
    /\b\d+(?:\.\d+)?%/,
  ];

  function isValidDateStamp(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }

  function isValidSourceBlock(value: unknown): value is ContentBlock {
    if (!isObject(value) || value.tag !== "SOURCE") return false;
    const text = typeof value.text === "string" ? value.text.trim() : "";
    const href = typeof value.href === "string" ? value.href.trim() : "";
    const accessed = typeof value.accessed === "string" ? value.accessed.trim() : "";
    if (!text || !isValidDateStamp(accessed)) return false;
    try {
      const url = new URL(href);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch {
      return false;
    }
  }

  const allTextValues = (value: unknown) => {
    const values: string[] = [];
    const visit = (current: unknown) => {
      if (typeof current === "string") {
        values.push(current);
        return;
      }
      if (Array.isArray(current)) {
        current.forEach(visit);
        return;
      }
      if (isObject(current)) Object.values(current).forEach(visit);
    };
    visit(value);
    return values;
  };

  function assertComplianceCopy(pageKey: string, value: ManagedContent) {
    const textValues = allTextValues(value);
    const combinedText = textValues.join("\n");

    if (!compliance.realtorMembershipVerified && textValues.some((text) => /REALTOR(?:®|\(R\))?/i.test(text))) {
      throw new Error("REALTOR membership has not been verified. Remove the REALTOR mark or document the credential before publishing.");
    }

    if (!compliance.idxListingsEnabled && /\b(?:homes? for sale|search homes?)\b/i.test(combinedText)) {
      throw new Error("Listing-search language cannot be published before an approved IDX integration is enabled.");
    }

    const prohibited = prohibitedMarketingClaims.find((pattern) => textValues.some((text) => pattern.test(text)));
    if (prohibited) {
      throw new Error(`Remove subjective, steering, or performance language matching ${prohibited} before publishing.`);
    }

    if (communityPageKeys.has(pageKey)) {
      const document = value as ManagedPageDocument;
      for (const section of document.page?.sections || []) {
        const sectionText = section.blocks
          .filter((block) => block.tag !== "SOURCE")
          .map((block) => block.text);
        const unsupported = unsupportedCommunityFacts.find((pattern) => (
          sectionText.some((text) => pattern.test(text))
        ));
        if (unsupported && !section.blocks.some(isValidSourceBlock)) {
          throw new Error(`Add a dated authoritative source to this section before publishing community data matching ${unsupported}.`);
        }
      }
    }

    if (pageKey === "/partners" && !compliance.providerDirectoryVerificationComplete) {
      const seedResource = (managedContentSeeds.get(pageKey) as ManagedPageDocument | undefined)?.resourcePage;
      const candidateResource = (value as ManagedPageDocument).resourcePage;
      if (JSON.stringify(candidateResource) !== JSON.stringify(seedResource)) {
        throw new Error("Provider-directory changes are locked until identity, credentials, material relationships, referral arrangements, and paid status are verified.");
      }
    }

    if (pageKey.startsWith("/insights/")) {
      const article = (value as ManagedPageDocument).insightArticle;
      if (!article || !article.title.trim() || !article.summary.trim() || !article.sections.length) {
        throw new Error("Insight articles need a title, summary, and at least one content section.");
      }
      if (!isValidDateStamp(article.publishedDate) || !isValidDateStamp(article.reviewedDate)) {
        throw new Error("Insight article publication and review dates must use YYYY-MM-DD.");
      }
      if (article.sources.length < 2 || !article.sources.every(isValidSourceBlock)) {
        throw new Error("Insight articles need at least two complete, dated HTTPS source notes.");
      }
      if (article.sections.some((section) => section.map && section.map !== "gcl")) {
        throw new Error("Only the approved GCL map can be embedded in an Insight article.");
      }
      if (article.sections.some(({ figure }) => figure && (pageKey !== populationStoryPath || !populationFigures.has(figure)))) {
        throw new Error("Choose a published population figure or clear the figure field.");
      }
    }

    const requiredMarkers: Partial<Record<string, string[]>> = {
      "/advertise": ["Paid advertisement", "material relationship", "real estate transaction"],
      "/faq": ["Broker compensation is not set by law and is fully negotiable", "You are free to choose any provider"],
      "/privacy-policy": ["Cloudflare", "Supabase", "Brevo", "Google Analytics", "not loaded until Analytics is accepted"],
      "/disclaimer": ["No agency relationship", "You are free to choose any provider", compliance.brokerLegalName],
      "/terms-of-service": ["appropriate written agreement", compliance.brokerLegalName],
    };
    const missingMarker = requiredMarkers[pageKey]?.find((marker) => !combinedText.includes(marker));
    if (missingMarker) {
      throw new Error(`Required compliance language is missing from ${pageKey}: ${missingMarker}`);
    }
  }

  function validateManagedContentForPublish(pageKey: string, value: ManagedContent) {
    if (pageKey === "/newsletter") {
      const sample = (value as ManagedPageDocument).newsletter?.sample;
      if (sample && (sample.sourceLabel?.trim() || sample.sourceUrl?.trim()) && !hasValidSampleSource(sample)) {
        throw new Error("Update the sample source with a label and a credential-free HTTPS link for this excerpt, or clear both fields.");
      }
    }
    const visit = (current: unknown, path: string[]) => {
      if (Array.isArray(current)) {
        current.forEach((item, index) => visit(item, [...path, String(index + 1)]));
        return;
      }
      if (!isObject(current)) return;

      const src = typeof current.src === "string" ? current.src.trim() : "";
      if (src && (typeof current.alt !== "string" || !current.alt.trim())) {
        throw new Error(`Add descriptive alt text before publishing the image at ${path.join(" → ") || "this page"}.`);
      }

      if (current.tag === "SOURCE" && !isValidSourceBlock(current)) {
        throw new Error(`Source note at ${path.join(" → ") || "this page"} needs a title, a credential-free HTTPS link, and a valid accessed date in YYYY-MM-DD format.`);
      }

      for (const [key, child] of Object.entries(current)) {
        if (typeof child === "string" && key === "path" && !child.trim()) {
          throw new Error(`Add a destination for the navigation link at ${path.join(" → ")}.`);
        }
        if (typeof child === "string" && internalLinkFieldNames.has(key) && !isAllowedInternalPath(child)) {
          throw new Error(`${fieldLabelForValidation(key)} must use a destination with an internal path on this site.`);
        }
        if (
          typeof child === "string"
          && (["publishedDate", "reviewedDate"].includes(key) || (key === "storyDate" && child !== ""))
          && !isValidDateStamp(child)
        ) {
          throw new Error(`${fieldLabelForValidation(key)} at ${[...path, key].join(" → ")} must use YYYY-MM-DD.`);
        }
        if (typeof child === "string" && (linkFieldNames.has(key) || imageFieldNames.has(key))) {
          const imageOnly = imageFieldNames.has(key);
          if (!isAllowedManagedUrl(child, imageOnly)) {
            throw new Error(`${fieldLabelForValidation(key)} at ${[...path, key].join(" → ")} must use an internal path or an allowed ${imageOnly ? "HTTPS image" : "HTTP(S), email, or phone"} link.`);
          }
        }
        visit(child, [...path, key]);
      }
    };

    visit(value, []);
    assertComplianceCopy(pageKey, value);
  }

  function fieldLabelForValidation(key: string) {
    return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase());
  }

  function contentRecordFromRow(row: Record<string, unknown>): ManagedContentRecord {
    const pageKey = String(row.page_key || row.pageKey || "");
    const seed = managedContentSeeds.get(pageKey);
    if (!seed) throw new Error("The website database returned an unknown page.");
    const draft = normalizeManagedContent(pageKey, row.draft_content ?? row.draft ?? seed);
    return {
      pageKey,
      draft,
      savedDraft: structuredClone(draft),
      published: normalizeManagedContent(pageKey, row.published_content ?? row.published ?? seed),
      publishedAt: String(row.published_at || row.publishedAt || ""),
      updatedAt: String(row.updated_at || row.updatedAt || ""),
      exists: true,
    };
  }

  function seedContentRecord(pageKey: string): ManagedContentRecord {
    const seed = managedContentSeeds.get(pageKey);
    if (!seed) throw new Error("This website page is not editable.");
    return {
      pageKey,
      draft: structuredClone(seed),
      savedDraft: structuredClone(seed),
      published: structuredClone(seed),
      publishedAt: "",
      updatedAt: "",
      exists: false,
    };
  }

  function seedPublicSiteContent(): PublicSiteContent {
    return {
      sitewide: sitewideSeed,
      communityMasterPlans: countyContent?.communityMasterPlans,
      pages: new Map(managedPageSeeds.map((document) => [
        document.page.path,
        document,
      ])),
    };
  }

  async function loadPublishedSiteContent(pageKey?: string): Promise<PublicSiteContent> {
    const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
    const publishableKey = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "").trim();
    const fallback = seedPublicSiteContent();
    if (!supabaseUrl || !publishableKey) return fallback;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const requestedKeys = pageKey && managedContentSeeds.has(pageKey)
        ? [
          SITEWIDE_CONTENT_KEY,
          pageKey,
          ...(pageKey === "/" ? ["/insights"] : []),
          ...(pageKey === "/counties" ? countyNav.map((county) => county.path) : []),
          ...(pageKey === "/insights" ? managedPageSeeds.filter((document) => document.insightArticle).map((document) => document.page.path) : []),
        ]
        : managedContentKeys;
      const query = new URLSearchParams({
        select: "page_key,published_content,published_at",
        published_at: "not.is.null",
        page_key: `in.(${requestedKeys.join(",")})`,
      });
      const response = await fetch(`${supabaseUrl}/rest/v1/site_pages?${query}`, {
        headers: { apikey: publishableKey },
        signal: controller.signal,
      });
      if (!response.ok) return fallback;
      const rows = await response.json() as Array<Record<string, unknown>>;
      for (const row of rows) {
        const pageKey = String(row.page_key || "");
        if (!managedContentSeeds.has(pageKey)) continue;
        const published = normalizeManagedContent(pageKey, row.published_content);
        try {
          assertComplianceCopy(pageKey, published);
        } catch {
          continue;
        }
        if (pageKey === SITEWIDE_CONTENT_KEY) {
          fallback.sitewide = published as SitewideContent;
        } else {
          fallback.pages.set(pageKey, published as ManagedPageDocument);
        }
      }
      return fallback;
    } catch {
      return fallback;
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    managedPageSeeds,
    managedPageSeedByPath,
    managedContentSeeds,
    managedContentKeys,
    normalizeManagedContent,
    validateManagedContentForPublish,
    contentRecordFromRow,
    seedContentRecord,
    seedPublicSiteContent,
    loadPublishedSiteContent,
  };
}
