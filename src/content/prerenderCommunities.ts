import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TownResources } from "../components/Layouts";
import { getCommunityAnalyticsId } from "./communityAnalytics";
import { communityInformationNote } from "./compliance";
import { communityMasterPlanLink } from "./communityMasterPlanLink";
import masterPlans from "./communityMasterPlans.json";
import { isTownSection, townSectionAnchor, townSectionKey } from "./countySections";
import { cleanSourceHref } from "./sourceNotes";
import type { CommunityMasterPlans, ContentBlock, SitePage } from "./types";

const htmlEscape = (value: string) => value
  .replaceAll("&", "&amp;")
  .replaceAll('"', "&quot;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;");

const renderSourceNote = (block: ContentBlock) => {
  const href = cleanSourceHref(block.href);
  const title = htmlEscape(block.text);
  return `<p class="content-source-note"><strong>Source:</strong> ${href
    ? `<a href="${htmlEscape(href)}" target="_blank" rel="noreferrer">${title}</a>`
    : title}${block.accessed ? `<span>Accessed ${htmlEscape(block.accessed)}.</span>` : ""}</p>`;
};

// The build supplies the accepted published document, not a separate town list.
// Keep this text readable without JavaScript; interactive cards replace it on startup.
export const renderCountyCommunities = (page: SitePage) => {
  if (!page.path.endsWith("-county")) return "";
  const countyPlans: CommunityMasterPlans = masterPlans;
  const towns = page.sections.flatMap((section, index) => isTownSection(section, index) ? [{ section, index }] : []);
  const profiles = towns.map(({ section, index }) => {
    const [heading, summary] = section.blocks;
    const headingTag = heading?.tag === "H2" ? "h2" : "h3";
    const sources = section.blocks.filter((block) => block.tag === "SOURCE");
    const details = section.blocks.slice(2).filter(block => block.tag === "P" && block.text.trim());
    const plan = communityMasterPlanLink(countyPlans[page.path], section.id, heading?.text || "Community");
    const townId = getCommunityAnalyticsId(page.path, section.id);
    return `<article class="prerendered-community-profile" id="${htmlEscape(townSectionAnchor(section, index))}" data-town-card-key="${htmlEscape(townSectionKey(section, index))}">
        <div class="town-card-summary">
          <${headingTag}>${htmlEscape(heading?.text || "Community")}</${headingTag}>
          ${summary && summary.tag !== "SOURCE" ? `<p>${htmlEscape(summary.text)}</p>` : ""}
        </div>
        ${plan ? `<p class="town-card-master-plan"><a href="${htmlEscape(plan.href)}" aria-label="${htmlEscape(plan.accessibleLabel)}">${htmlEscape(plan.label)}</a></p>` : ""}
        ${townId ? renderToStaticMarkup(createElement(TownResources, { townId })) : ""}
        ${details.length ? `<details><summary>More about ${htmlEscape(heading?.text || "this community")}</summary>
          ${details.map(block => `<p>${htmlEscape(block.text)}</p>`).join("\n          ")}
        </details>` : ""}
        ${sources.map(renderSourceNote).join("\n        ")}
      </article>`;
  });
  if (!profiles.length) return "";
  return `<section class="section text-section" aria-label="Community profiles">
      <div>
        <h2>Community profiles</h2>
        <details class="town-directory">
          <summary>Jump to a town</summary>
          <nav aria-label="Town directory"><ul>${towns.map(({ section, index }) => `<li><a href="#${htmlEscape(townSectionAnchor(section, index))}">${htmlEscape(section.blocks[0]?.text || "Community")}</a></li>`).join("")}</ul></nav>
        </details>
        ${profiles.join("\n        ")}
      </div>
    </section>
    <aside class="section community-information-disclaimer" aria-label="Community information note">
      <p>${htmlEscape(communityInformationNote)} <a href="/disclaimer">Website disclosures</a>.</p>
    </aside>`;
};
