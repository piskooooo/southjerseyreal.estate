import { describe, expect, it } from "vitest";
import previousDetails from "./legacyCommunityDetails.json";
import { managedContentSeeds, normalizeManagedContent, validateManagedContentForPublish, type ManagedPageDocument } from "./siteEditor";

const previousNote = "Expanded profiles retain the original site's detailed community snapshot. Population is labeled from the 2020 Census; price, tax, and school fields are labeled as 2025 snapshots rather than current figures.";
const oldDocument = (path: keyof typeof previousDetails.counties) => {
  const draft = structuredClone(managedContentSeeds.get(path)) as ManagedPageDocument;
  delete draft.communityDetailsVersion;
  const intro = draft.page.sections.find((section) => section.kind === "intro")!;
  intro.blocks[2].text = "Community profiles updated October 17, 2026.";
  intro.blocks[3].text = previousNote;
  const towns = draft.page.sections.filter((section) => section.kind === "town");
  previousDetails.counties[path].forEach(({ details }, index) => {
    const town = towns[index];
    town.blocks = [
      ...town.blocks.slice(0, 2),
      ...details.map((text) => ({ tag: "P", text })),
      ...town.blocks.filter((block) => block.tag === "SOURCE" && block.accessed !== "2026-12-11"),
    ];
  });
  return draft;
};

describe("reviewed community detail upgrades", () => {
  it("upgrades all 166 unchanged historical cards even with up-to-date summaries", () => {
    for (const path of Object.keys(previousDetails.counties) as (keyof typeof previousDetails.counties)[]) {
      const draft = oldDocument(path);
      const original = structuredClone(draft);
      const normalized = normalizeManagedContent(path, draft) as ManagedPageDocument;
      expect(draft).toEqual(original);
      expect(normalized.communityDetailsVersion).toBe(1);
      const seed = managedContentSeeds.get(path) as ManagedPageDocument;
      expect(normalized.page.sections[0].blocks[2].text).toBe("Community introductions updated October 17, 2026. Expanded details reviewed December 11, 2026.");
      expect(normalized.page.sections.find((section) => section.kind === "intro")?.blocks)
        .toEqual(seed.page.sections.find((section) => section.kind === "intro")?.blocks);
      for (const town of normalized.page.sections.filter((section) => section.kind === "town")) {
        expect(town.blocks).toEqual(seed.page.sections.find((section) => section.id === town.id)?.blocks);
      }
      expect(normalizeManagedContent(path, normalized)).toEqual(normalized);
      expect(() => validateManagedContentForPublish(path, normalized)).not.toThrow();
    }
  });

  it("preserves custom text, linked fields, custom sources, deleted rows, card order and later edits", () => {
    const path = "/camden-county";
    const draft = oldDocument(path);
    const intro = draft.page.sections.find((section) => section.kind === "intro")!;
    intro.blocks[2].text = "Owner’s custom date.";
    intro.blocks[3].text = "Owner's reference note.";
    const [removed, edited] = draft.page.sections.filter((section) => section.kind === "town");
    draft.page.sections = draft.page.sections.filter((section) => section !== removed).reverse();
    edited.blocks = edited.blocks.filter((block) => !block.text.startsWith("Schools"));
    edited.blocks.find((block) => block.text.startsWith("Population:"))!.text = "Population: owner value";
    const linked = edited.blocks.find((block) => block.text.startsWith("Government:"))!;
    linked.href = "https://example.org/municipality";
    const custom = { tag: "SOURCE", text: "Owner source", href: "https://example.org", accessed: "2026-09-01" };
    edited.blocks.push(custom);
    const normalized = normalizeManagedContent(path, draft) as ManagedPageDocument;
    expect(normalized.page.sections.map((section) => section.id)).toEqual(draft.page.sections.map((section) => section.id));
    expect(normalized.page.sections.find((section) => section.kind === "intro")?.blocks).toEqual(intro.blocks);
    const town = normalized.page.sections.find((section) => section.id === edited.id)!;
    expect(town.blocks).toContainEqual(custom);
    expect(town.blocks).toContainEqual(linked);
    expect(town.blocks.filter((block) => block.text.startsWith("Population:")).map((block) => block.text))
      .toEqual(["Population: owner value"]);
    expect(town.blocks.some((block) => block.text.startsWith("Schools"))).toBe(false);
    expect(town.blocks.some((block) => block.text.startsWith("Average tax bill:"))).toBe(true);
    town.blocks = structuredClone(edited.blocks);
    expect(normalizeManagedContent(path, normalized)).toEqual(normalized);
  });
});
