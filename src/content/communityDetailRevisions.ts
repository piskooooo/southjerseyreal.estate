import { communityDetailNote, communityDetailReview } from "./communityDetails";
import imageLedger from "./communityImageSources.json";
import previousDetails from "./legacyCommunityDetails.json";
import type { ContentBlock, SitePage } from "./types";

export const COMMUNITY_DETAILS_VERSION = 1;

// The image ledger retains the original card names keyed by permanent section ID.
// Use it only to identify the historical text, never to match an edited heading.
const originalNames: Record<string, { name: string }> = imageLedger;
const byCounty: Record<string, { title: string; details: string[] }[]> = previousDetails.counties;
const previousNote = "Expanded profiles retain the original site's detailed community snapshot. Population is labeled from the 2020 Census; price, tax, and school fields are labeled as 2025 snapshots rather than current figures.";
const plain = (block: ContentBlock) => block.tag === "P" && !block.href && !block.type && !block.placeholder && !block.accessed;
const oldPrice = "Median sold price (2025 site snapshot)";
const labels: Record<string, string> = {
  Population: "Population",
  Government: "Government",
  [oldPrice]: "Average sale price",
  "Average property tax (2025 site snapshot)": "Average tax bill",
  "Schools (2025 site snapshot)": "Schools",
};

export function upgradeCommunityDetails(page: SitePage, seed: SitePage) {
  const previous = byCounty[page.path];
  if (!previous) return;
  const seeds = new Map(seed.sections.map((section) => [section.id, section]));
  for (const section of page.sections) {
    const replacement = seeds.get(section.id);
    if (section.kind === "intro" && replacement?.kind === "intro") {
      const previousDate = section.blocks.find(block => plain(block) && block.text === "Community profiles updated October 17, 2026.");
      const currentDate = replacement.blocks.find(block => block.tag === "P" && block.text.startsWith("Community introductions updated "));
      if (previousDate && currentDate) previousDate.text = currentDate.text;
      const note = section.blocks.find((block) => plain(block) && block.text === previousNote);
      if (note) note.text = communityDetailNote;
    }
    if (section.kind !== "town" || replacement?.kind !== "town") continue;
    const original = previous.find((entry) => entry.title === originalNames[section.id]?.name);
    if (!original) continue;
    const matched = new Set<string>();
    const missingOriginally = (label: string) => !original.details.some((row) => row.startsWith(label + ":"));
    section.blocks = section.blocks.flatMap((block) => {
      if (!plain(block) || !original.details.includes(block.text)) return [block];
      const label = block.text.split(":")[0];
      matched.add(label);
      // A missing price in the original import can now be filled. A price
      // removed or rewritten by an editor must stay removed or rewritten.
      const fields = [labels[label]];
      if (labels[label] === "Average tax bill" && missingOriginally(oldPrice)) fields.push("Average sale price");
      return replacement.blocks.filter((candidate) => candidate.tag === "P" && fields.includes(candidate.text.split(":")[0]))
        .map((candidate) => ({ ...block, text: candidate.text }));
    });
    if (!matched.size) continue;
    const existing = new Set(section.blocks.filter((block) => block.tag === "SOURCE").map((block) => block.href));
    for (const source of replacement.blocks) {
      if (source.tag !== "SOURCE" || source.accessed !== communityDetailReview || existing.has(source.href)) continue;
      const field = source.text.split(":")[0];
      if (["Parks & Recreation", "Transportation"].includes(field) && !matched.has(field) && !missingOriginally(field)) continue;
      section.blocks.push({ ...source });
    }
  }
}
