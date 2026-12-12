import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compliance } from "./compliance";
import { buildStructuredData, defaultImage, getSeoForPath, siteUrl } from "./seo";
import { insightArticles } from "./insights";
import { normalizeManagedContent, seedPublicSiteContent, type ManagedPageDocument } from "./siteEditor";
import type { SitePage } from "./types";

const page = (path: string, title: string): SitePage => ({ path, title, sections: [] });

describe("SEO metadata", () => {
  it("upgrades old sharing defaults once while keeping user-selected images", () => {
    const pages = seedPublicSiteContent().pages;
    for (const path of Object.keys(insightArticles)) {
      const value = structuredClone(pages.get(path)!);
      const previous = path.endsWith("/preparing-to-sell-a-new-jersey-home")
        ? "/assets/live/pitman-gloucester-jpg.webp" : defaultImage;
      delete value.seoVersion;
      value.seo.image = previous;
      const normalize = (doc: ManagedPageDocument) => normalizeManagedContent(path, doc) as ManagedPageDocument;
      const updated = normalize(value);
      expect(updated.seo.image).not.toBe(previous);
      expect(updated.seo.image).toBe(pages.get(path)!.seo.image);
      updated.seo.image = previous;
      expect(normalize(updated).seo.image).toBe(previous);
      value.seo.image = "/assets/custom.webp";
      expect(normalize(value).seo.image).toBe(value.seo.image);
    }
  });

  it("matches the guide index and gives the municipal guide a local description", () => {
    const index = getSeoForPath("/insights");
    expect(index.title).toContain("Guides & Local Stories");
    expect(index.description).toContain("local");
    const path = "/insights/municipal-records-permits-and-zoning";
    expect(getSeoForPath(path).description).toContain("Cherry Hill");
    const entry = structuredClone(seedPublicSiteContent().pages.get(path)!);
    delete entry.seoVersion;
    entry.seo.description = "Use municipal records, permits, certificates, and zoning information to research a New Jersey property before relying on an intended use.";
    entry.seo.title = "Owner's custom municipal guide";
    const normalized = normalizeManagedContent(path, entry) as ManagedPageDocument;
    expect(normalized.seo.description).toBe(getSeoForPath(path).description);
    expect(normalized.seo.title).toBe(entry.seo.title);
    entry.insightArticle!.sections = entry.insightArticle!.sections.filter(({ heading }) => !heading.includes("Cherry Hill"));
    expect((normalizeManagedContent(path, entry) as ManagedPageDocument).seo.description).toBe(entry.seo.description);
  });

  it("updates old index metadata without replacing an edited title or description", () => {
    const entry = structuredClone(seedPublicSiteContent().pages.get("/insights")!);
    delete entry.seoVersion;
    entry.seo.title = "Insights | South Jersey Real Estate Guides";
    entry.seo.description = "Read sourced, evergreen guides to buying, selling, and researching property in New Jersey and across South Jersey.";
    const normalized = normalizeManagedContent("/insights", entry) as ManagedPageDocument;
    expect(normalized.seo.title).toContain("Guides & Local Stories");
    expect(normalized.seo.description).toContain("local");
    entry.seo.title = "New custom index";
    entry.seo.description = "My selected collection of articles.";
    expect((normalizeManagedContent("/insights", entry) as ManagedPageDocument).seo).toEqual(entry.seo);
  });

  it("identifies the actual publisher and supplies a distinct wide sharing image for every article", () => {
    const images = new Set<string>();
    const captions = new Set<string>();
    for (const [path, article] of Object.entries(insightArticles)) {
      const graph = buildStructuredData(path, undefined, undefined, undefined, article)["@graph"];
      const post = graph.find((item) => item["@type"] === "Article");
      expect(post?.publisher).toEqual({
        "@type": "Person", "@id": `${siteUrl}/#agent`, name: compliance.agentLicensedName, url: `${siteUrl}/about`,
      });
      const seo = getSeoForPath(path);
      expect(seo).toMatchObject({ imageWidth: 1200, imageHeight: 630, imageType: "image/png" });
      expect(post?.image).toMatchObject({ url: seo.imageUrl, caption: seo.imageAlt, width: 1200, height: 630 });
      const asset = readFileSync(`public${new URL(seo.imageUrl).pathname}`);
      expect(asset.readUInt32BE(16)).toBe(1200);
      expect(asset.readUInt32BE(20)).toBe(630);
      expect(asset.length).toBeLessThan(200_000);
      images.add(seo.imageUrl);
      captions.add(seo.imageAlt);
    }
    expect(images.size).toBe(11);
    expect(captions.size).toBe(images.size);
  });

  it("keeps a custom article preview without stale dimensions or alt text", () => {
    const path = "/insights/before-deptford-mall";
    const image = "https://example.org/edited.webp";
    const seo = getSeoForPath(path, page(path, "Edited title"), { image, title: "Edited", description: "Edited" });
    expect(seo).toMatchObject({ imageUrl: image, imageAlt: "Edited title page image." });
    expect(seo.imageWidth).toBeUndefined();
    expect(seo.imageType).toBeUndefined();
  });

  it("omits a one-item breadcrumb list on the home page", () => {
    const graph = buildStructuredData("/", page("/", "South Jersey Real Estate"))["@graph"];
    expect(graph.some((item) => item["@type"] === "BreadcrumbList")).toBe(false);
  });

  it("builds county breadcrumbs through the Counties hub", () => {
    const graph = buildStructuredData(
      "/atlantic-county",
      page("/atlantic-county", "Atlantic County, New Jersey Community Guide"),
    )["@graph"];
    const breadcrumbs = graph.find((item) => item["@type"] === "BreadcrumbList");

    expect(breadcrumbs?.itemListElement).toEqual([
      expect.objectContaining({ position: 1, name: "Home", item: `${siteUrl}/` }),
      expect.objectContaining({ position: 2, name: "Counties", item: `${siteUrl}/counties` }),
      expect.objectContaining({ position: 3, item: `${siteUrl}/atlantic-county` }),
    ]);
  });

  it("uses the active site name and known social-image metadata", () => {
    const seo = getSeoForPath(
      "/atlantic-county",
      page("/atlantic-county", "Atlantic County, New Jersey Community Guide"),
    );
    const graph = buildStructuredData(
      "/atlantic-county",
      page("/atlantic-county", "Atlantic County, New Jersey Community Guide"),
      undefined,
      "South Jersey Property Guide",
    )["@graph"];
    const website = graph.find((item) => item["@type"] === "WebSite");

    expect(website?.name).toBe("South Jersey Property Guide");
    expect(seo).toMatchObject({
      imageAlt: "Map highlighting Atlantic County, New Jersey.",
      imageHeight: 2047,
      imageType: "image/webp",
      imageWidth: 1081,
    });
  });

  it("uses professional identity markup on the homepage, About, and Contact only", () => {
    const homeGraph = buildStructuredData(
      "/",
      page("/", "South Jersey Real Estate"),
    )["@graph"];
    const countyGraph = buildStructuredData(
      "/atlantic-county",
      page("/atlantic-county", "Atlantic County, New Jersey Community Guide"),
    )["@graph"];
    const aboutGraph = buildStructuredData(
      "/about",
      page("/about", "About Arthur Pisko Jr."),
    )["@graph"];

    expect(countyGraph.some((item) => item["@id"] === `${siteUrl}/#agent`)).toBe(false);
    expect(countyGraph.some((item) => item["@id"] === `${siteUrl}/#brokerage`)).toBe(false);
    expect(homeGraph.some((item) => item["@id"] === `${siteUrl}/#agent`)).toBe(true);
    expect(homeGraph.some((item) => item["@id"] === `${siteUrl}/#brokerage`)).toBe(true);
    expect(aboutGraph.some((item) => item["@id"] === `${siteUrl}/#agent`)).toBe(true);
    expect(aboutGraph.some((item) => item["@id"] === `${siteUrl}/#brokerage`)).toBe(true);
  });

  it("adds article schema and Insights breadcrumbs to evergreen guides", () => {
    const path = "/insights/new-jersey-homebuying-process";
    const article = insightArticles[path];
    const graph = buildStructuredData(
      path,
      page(path, article.title),
      undefined,
      "South Jersey Real Estate",
      article,
    )["@graph"];
    const articleSchema = graph.find((item) => item["@type"] === "Article");
    const breadcrumbs = graph.find((item) => item["@type"] === "BreadcrumbList");

    expect(articleSchema).toMatchObject({
      headline: article.title,
      datePublished: "2026-07-25",
      dateModified: "2026-10-19",
      author: expect.objectContaining({ name: "Arthur Pisko Jr." }),
    });
    expect(breadcrumbs?.itemListElement).toEqual([
      expect.objectContaining({ position: 1, name: "Home", item: `${siteUrl}/` }),
      expect.objectContaining({ position: 2, name: "Connect", item: `${siteUrl}/connect` }),
      expect.objectContaining({ position: 3, name: "Guides & Local Stories", item: `${siteUrl}/insights` }),
      expect.objectContaining({ position: 4, item: `${siteUrl}${path}` }),
    ]);
  });
});
