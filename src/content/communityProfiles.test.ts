import { describe, expect, it } from "vitest";
import {
  applyCommunityProfiles,
  communityDetailSnapshotYear,
  communityProfileUpdated,
} from "./communityProfiles";
import { generatedPages } from "./generatedSiteData";
import legacySummaries from "./legacyCommunitySummaries.json";

describe("community profile restoration", () => {
  const pages = applyCommunityProfiles(generatedPages);
  const townSections = pages.flatMap((page) => page.sections.filter((section) => section.kind === "town"));

  it("restores every county and community profile from the sourced editorial draft", () => {
    expect(communityProfileUpdated).toBe("2026-10-17");
    expect(communityDetailSnapshotYear).toBe(2025);
    expect(pages).toHaveLength(7);
    expect(townSections).toHaveLength(166);
    expect(pages.every((page) => {
      const titles = page.sections
        .filter((section) => section.kind === "town")
        .map((section) => section.blocks[0]?.text);
      return new Set(titles).size === titles.length;
    })).toBe(true);
    expect(townSections.every((section) => section.blocks.some((block) => block.tag === "SOURCE"))).toBe(true);
    expect(townSections.every((section) => {
      const image = section.images[0];
      return image?.src.startsWith("/assets/community/")
        && image.alt.length > 10
        && Boolean(image.credit)
        && image.sourceUrl?.startsWith("https://commons.wikimedia.org/")
        && Boolean(image.license)
        && image.licenseUrl?.startsWith("https://");
    })).toBe(true);
    expect(townSections.every((section) => section.blocks[1]?.text.length > 60)).toBe(true);
    expect(townSections.every((section) => !/\b(?:official site|current source|cross-check|before publication|undated|future site content|website separates|should be used|use the official|unknown|award-winning|unbeatable|excellent access|highly rated|crown jewel|top-tier|storybook|great spot|great pick|strong sense of community|incredibly commuter-friendly|fast access|quick connections|easy drive|easy commute|quick drive|short drive|commuter.?s dream|\d+[- ]minute|minutes? (?:to|from))\b/i.test(section.blocks[1]?.text || ""))).toBe(true);
    const legacyById = new Map(Object.values(legacySummaries.counties).flat().map((entry) => [entry.id, entry.summary]));
    expect(townSections.every((section) => {
      const summary = section.blocks[1]?.text || "";
      const words = summary.trim().split(/\s+/).length;
      const sentences = summary.split(/(?<=[.!?])\s+/).filter((sentence) => sentence.length > 25);
      return !/\b(?:Outdoor highlights|Shopping and dining|Regional access|Local services):/.test(summary)
        && words >= 25 && words <= 85
        && new Set(sentences).size === sentences.length
        && summary !== legacyById.get(section.id);
    })).toBe(true);
    expect(new Set(townSections.map((section) => section.blocks[1]?.text)).size).toBe(166);
    expect(townSections.every((section) => section.blocks.some((block) => (
      block.tag === "SOURCE" && block.href?.startsWith("https:") && block.accessed === "2026-10-17"
    )))).toBe(true);
    expect(townSections.every((section) => section.blocks.length >= 10)).toBe(true);
    expect(townSections.every((section) => (
      section.blocks.some((block) => block.text.startsWith("Population:"))
      && section.blocks.some((block) => block.text.startsWith("Government:"))
      && section.blocks.some((block) => /^Schools: .*address.*grade.*school year/.test(block.text))
    ))).toBe(true);
    expect(townSections.filter((section) => (
      section.blocks.some((block) => block.text.startsWith("Parks & Recreation:"))
    )).length).toBeGreaterThan(145);
  });

  it("uses standard Census counts, distinct municipal figures and dated state averages", () => {
    const details = (name: string) => townSections.find((section) => section.blocks[0].text === name)!
      .blocks.filter((block) => block.tag === "P").slice(1).map((block) => block.text).join("\n");
    expect(details("New Hanover Township")).toContain("Population: 6,367 (2020 Census)");
    expect(details("Bridgeton")).toContain("Population: 27,263 (2020 Census)");
    expect(details("Maurice River Township")).toContain("Population: 6,218 (2020 Census)");
    expect(details("Cherry Hill")).toMatch(/Population: 74,553 .*2020 Census/);
    expect(details("Cherry Hill")).toMatch(/Average sale price: \$460,635.*719 sales.*2025/);
    expect(details("Cherry Hill")).toMatch(/Average tax bill: \$9,869.*2025/);
    expect(details("Corbin City")).not.toContain("Average sale price:");
    expect(details("Audubon and Audubon Park")).toMatch(/Audubon.*8,707.*Audubon Park.*991/);
    expect(details("Audubon and Audubon Park")).not.toContain("$0");
    expect(details("Berlin Borough and Berlin Township")).toMatch(/Berlin Borough.*7,489.*Berlin Township.*5,867/);
    expect(details("Berlin Borough and Berlin Township")).toMatch(/Berlin Borough.*\$413,823.*Berlin Township.*\$416,569/);
    expect(details("Pine Hill (including the former Pine Valley Borough)")).toMatch(/Pine Hill.*10,743.*Pine Valley.*21/);
  });

  it("backs all expanded cards with official sources and removes duplicated or unsupported snapshots", () => {
    for (const section of townSections) {
      const fields = section.blocks.slice(2).filter((block) => block.tag === "P").map((block) => block.text);
      const labels = fields.map((text) => text.split(":")[0]);
      const bodies = fields.map((text) => text.slice(text.indexOf(":") + 1).trim().toLowerCase());
      expect(new Set(labels).size).toBe(labels.length);
      expect(new Set(bodies).size).toBe(bodies.length);
      expect(fields.join(" ")).not.toMatch(/\b(?:unknown|top-rated|highly rated|hidden gem|best|ideal|charming|vibrant|easy access|minutes? (?:to|from)|site snapshot|median sold price)\b/i);
      const sources = section.blocks.filter((block) => block.tag === "SOURCE" && block.accessed === "2026-12-11");
      const links = sources.map((block) => block.href);
      expect(links).toContainEqual(expect.stringMatching(/\/MCD%200_All\.pdf#page=\d+$/));
      expect(links).toContainEqual(expect.stringMatching(/\/2025AvgResStat\.pdf#page=\d+$/));
      expect(links).toContain("https://www.nj.gov/education/doedata/");
    }
  });

  it("identifies the Absecon photo without a truncated description", () => {
    expect(townSections.find(s => s.blocks[0]?.text === "Absecon")?.images[0].alt).toContain("Jonathan Pitney House");
  });

  it("replaces the stale Pine Valley card title", () => {
    const camden = pages.find((page) => page.path === "/camden-county");
    const titles = camden?.sections.map((section) => section.blocks[0]?.text) || [];
    expect(titles).toContain("Pine Hill (including the former Pine Valley Borough)");
    expect(titles).not.toContain("Pine Hill & Pine Valley");
  });

  it("keeps similarly named municipality types distinct", () => {
    const atlantic = pages.find((page) => page.path === "/atlantic-county");
    const titles = atlantic?.sections
      .filter((section) => section.kind === "town")
      .map((section) => section.blocks[0]?.text) || [];

    expect(titles).toContain("Egg Harbor City");
    expect(titles).toContain("Egg Harbor Township");
  });
});
