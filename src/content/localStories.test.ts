import { describe, expect, it } from "vitest";
import { buildStructuredData, getSeoForPath, siteUrl } from "./seo";
import {
  normalizeManagedContent, seedPublicSiteContent, validateManagedContentForPublish, type ManagedPageDocument,
} from "./siteEditor";

const paths = [
  "pitman-grove", "paulsboro-lighthouse", "patco-first-ride", "haddonfield-dinosaur",
  "camden-nipper", "glassboro-name", "woodbury-master-plan",
].map(slug => "/insights/" + slug);
const pages = seedPublicSiteContent().pages;
const index = pages.get("/insights")!;

describe("South Jersey local stories", () => {
  it.each(paths)("registers a dated, sourced, editable article and sharing image for %s", path => {
    const doc = pages.get(path);
    expect(doc?.insightArticle).toBeDefined();
    const article = doc!.insightArticle!;
    expect(() => validateManagedContentForPublish(path, structuredClone(doc!))).not.toThrow();
    expect(article.sections.length).toBeGreaterThanOrEqual(2);
    expect(index.insightIndex!.articles.filter(card => card.href === path)).toEqual([
      expect.objectContaining({ title: article.title, storyDate: article.publishedDate }),
    ]);
    const seo = getSeoForPath(path);
    expect(seo.imageUrl).toBe(siteUrl + "/assets/social/" + path.split("/").pop() + ".png");
    const graph = buildStructuredData(path, doc!.page, doc!.seo, undefined, article)["@graph"];
    const trail = graph.find(node => node["@type"] === "BreadcrumbList");
    expect(trail?.itemListElement).toContainEqual(expect.objectContaining({ item: siteUrl + "/insights" }));
  });

  it("upgrades a customized version-four directory just once, preserving edits and removals", () => {
    const old = structuredClone(index);
    old.insightIndexVersion = 4;
    const edited = { ...old.insightIndex!.articles[1], title: "Selected reading" };
    const existing = { ...edited, href: paths[2], title: "My PATCO story", storyDate: "" };
    old.insightIndex!.articles = [existing, edited];
    const updated = normalizeManagedContent("/insights", old) as ManagedPageDocument;
    expect(updated.insightIndexVersion).toBe(5);
    expect(updated.insightIndex!.articles.slice(0, 2)).toEqual([existing, edited]);
    expect(updated.insightIndex!.articles.slice(2).map(card => card.href)).toEqual(paths.filter(p => p !== existing.href));
    updated.insightIndex!.articles.pop();
    expect(normalizeManagedContent("/insights", updated)).toEqual(updated);
    expect(old.insightIndex!.articles).toEqual([existing, edited]);
  });
});
