import type { InsightSection } from "./insights";
import type { ContentBlock } from "./types";

export const municipalGuidePath = "/insights/municipal-records-permits-and-zoning";
export const municipalExample: InsightSection = {
  heading: "A local example: researching a Cherry Hill home",
  paragraphs: [
    "Suppose you are considering a Cherry Hill home with an existing deck and would like to add a shed. This is an illustrative research exercise, not a report on a particular property or a determination that either improvement is approved. Resources checked October 30, 2026.",
    "First, confirm the municipality, block, and lot. Cherry Hill's GIS Mapping page links to its public information and zoning maps. Record the zoning district as a starting point, then use the township's Zoning page to find the ordinance and guidance for decks and sheds. Describe the proposed shed's size and location when asking the zoning office what needs review.",
    "Next, follow Check a Building Permit on the township website. Its permit portal requires a login; a map result alone will not answer the permit-history question. Compare any available deck records with the seller's documents, and ask the responsible office about missing records, final inspections, or unresolved work. Do not interpret an empty search as approval.",
    "Keep two questions separate: what records explain the existing deck, and what approvals would be needed for the proposed shed? Bring the unanswered questions and any transaction deadlines to the appropriate professionals before relying on either assumption. The official starting pages are linked in Sources and review record below.",
  ],
  checklist: [
    "Record the parcel identifiers and the date each source was checked.",
    "Compare the existing deck's documents with available permit records.",
    "Ask the zoning office about the proposed shed before assuming it can be added.",
  ],
};

export const municipalExampleSources: ContentBlock[] = [
  { tag: "SOURCE", text: "Cherry Hill Township — GIS Mapping", href: "https://www.chnj.gov/1027/GIS-Mapping", accessed: "2026-10-30" },
  { tag: "SOURCE", text: "Cherry Hill Township — Zoning and project guidance", href: "https://www.chnj.gov/203/Zoning", accessed: "2026-10-30" },
  { tag: "SOURCE", text: "Cherry Hill Township — Check a Building Permit (portal login required)", href: "https://www.chnj.gov/1023/Check-a-Building-Permit", accessed: "2026-10-30" },
];

export const zoningDirectorySource: ContentBlock = {
  tag: "SOURCE",
  text: "New Jersey Department of Community Affairs — Zoning Map and Ordinance Directory (Excel download)",
  href: "https://www.nj.gov/dca/library/home/Zoning_Information_Directory.xlsx",
  accessed: "2026-10-30",
};

// Exact excerpt from the October 20 Drive issue. No private handoff or reader data.
export const octoberNewsletterSample = {
  visible: true,
  heading: "A taste of the newsletter",
  dateLabel: "Excerpt · October 20, 2026",
  paragraphs: [
    "For buyers, compare the full payment and the terms available on the specific home. For sellers, look closely at nearby competing listings and recent sales before setting a price.",
    "A little more flexibility can help both sides reach a workable agreement. The best starting point is still the property, the neighborhood, and the numbers that fit your situation.",
  ],
};

// From the December 8 issue, retaining attribution and the status at publication.
export const newsletterSample = {
  visible: true,
  heading: "Glassboro approves a new Heritage’s store near Route 55",
  dateLabel: "Excerpt · December 8, 2026",
  sourceLabel: "42 Freeway",
  sourceUrl: "https://42freeway.com/news/heritages-dairy-store-approved-for-glassboro-at-aura-road/",
  paragraphs: [
    "42 Freeway reported that Glassboro’s Planning Board gave final borough approval on December 1 for a Heritage’s Dairy Store at Aura and Ellis Mill Roads, near Route 55.",
    "Additional county or state approvals related to roadway access may still be needed, and no development timeline has been announced. For nearby residents, the practical items to watch are driveway access, traffic movement, stormwater work, and when construction actually begins.",
  ],
};

export const newsletterSeed = {
  sample: newsletterSample,
  eyebrow: "Free newsletter",
  heading: "Weekly South Jersey real estate news",
  introduction: "Follow local development, home prices and news from South Jersey towns.",
  topics: ["Local housing trends", "County and town notes", "Buyer and seller tips", "New county and town pages"],
  note: "One email a week. Unsubscribe anytime.",
  confirmationMessage: "Thanks for following the confirmation link. You can close this page.",
  submitLabel: "Sign Up",
  submittingLabel: "Signing up...",
  followupHeading: "Have a question?",
  followupCopy: "Use the contact page for a property-specific or real estate question.",
  followupLabel: "Contact",
  followupPath: "/contact",
};

export function matchesExcerpt(sample: typeof newsletterSample, original: typeof octoberNewsletterSample) {
  return sample.heading === original.heading && sample.dateLabel === original.dateLabel
    && JSON.stringify(sample.paragraphs) === JSON.stringify(original.paragraphs);
}

export function hasValidSampleSource(sample: typeof newsletterSample) {
  if (!sample.sourceLabel?.trim() || !sample.sourceUrl?.trim()) return false;
  if (sample.sourceUrl.trim() === newsletterSample.sourceUrl && !matchesExcerpt(sample, newsletterSample)) return false;
  try {
    const url = new URL(sample.sourceUrl);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
