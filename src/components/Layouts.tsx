import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Search } from "lucide-react";
import { hasValidSampleSource, municipalExample, municipalGuidePath, newsletterSeed } from "../content/auditContent";
import { trackCommunityProfileOpen, trackFormSuccess, trackLinkClick } from "../analytics";
import { shouldHandleInternalNavigation } from "../internalNavigation";
import { getCommunityAnalyticsId } from "../content/communityAnalytics";
import { communityMasterPlanLink } from "../content/communityMasterPlanLink";
import { isActionSection, isTownSection, townSectionAnchor, townSectionKey } from "../content/countySections";
import {
  areCloudFormsConfigured,
  CONTACT_TURNSTILE_ACTION,
  contactErrorMessage,
  contactReplyError,
  NEWSLETTER_TURNSTILE_ACTION,
  newsletterErrorMessage,
  submitContactInquiry,
  subscribeToNewsletter,
  turnstileSiteKey,
} from "../cloudForms";
import type { ComparisonGuide } from "../content/comparisonGuides";
import { compliance } from "../content/compliance";
import { contactTopics, inquiryHref } from "../content/contactTopics";
import type { InsightArticleContent, InsightIndexContent } from "../content/insights";
import { localStoriesForTown, populationFigures } from "../content/localStories";
import { siteUrl } from "../content/seo";
import type { ResourcePage } from "../content/resourcePages";
import type { NewsletterContent } from "../content/siteEditor";
import type { ContentBlock, CountyMasterPlans, ImageAsset, PageSection, SitePage } from "../content/types";
import { Blocks } from "./Blocks";
import { InsightContents } from "./InsightContents";
import { GclMap } from "./GclMap";
import {
  CommunityInformationDisclaimer,
  ContactConsent,
  NewsletterConsent,
  ProviderChoiceDisclosure,
} from "./Compliance";
import { TurnstileWidget } from "./TurnstileWidget";
import { AboutReviewsSection } from "./Reviews";
import { getResponsiveImageProps } from "../content/responsiveImages";
import type { TownFinderEntry } from "../content/townFinder";
import { TownFinder } from "./TownFinder";
import { findGuideFinderEntries, getGuideFinderMatch, type GuideFinderEntry } from "../content/guideFinder";
import { insightSectionId } from "../content/insightSections";
import { isHistoryScrollRestoration, pushHistoryEntry, rememberTownExpansions, restoredTownExpansions } from "../scrollRestoration";

type SiteTheme = "dark" | "light";

type PageProps = {
  page: SitePage;
  navigate: (path: string) => void;
};

const LIGHT_MODE_HOME_HERO_IMAGE: ImageAsset = {
  src: "/assets/home-light-hero-beach-sunrise.jpg",
  alt: "Sunrise over a South Jersey beach with ocean waves, glowing sky, and shoreline in the foreground.",
};

const CONTACT_FORM_PLACEHOLDER_TEXT = new Set(["I am looking to...", "Choose a topic"]);

const TOWN_GRID_COLUMNS = 3;
const isInteractiveTarget = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest("a, button, input, select, textarea, label"));
const readTownHash = () => {
  if (typeof window === "undefined") return "";
  try {
    return decodeURIComponent(window.location.hash.slice(1)).toLowerCase();
  } catch {
    return "";
  }
};
const scrollTownCardIntoView = (key: string, { focus = false, block = "nearest" }: { focus?: boolean; block?: ScrollLogicalPosition } = {}) => {
  window.requestAnimationFrame(() => {
    const card = Array.from(document.querySelectorAll<HTMLElement>("[data-town-card-key]")).find((element) => element.dataset.townCardKey === key);
    if (focus) card?.focus({ preventScroll: true });
    if (!isHistoryScrollRestoration()) card?.scrollIntoView({ block });
  });
};

function ActionSection({ section, navigate }: { section: PageSection; navigate: (path: string) => void }) {
  const isHomeGuidance = section.id === "home-action";
  return (
    <section className={`section section-actions section-actions-combined ${isHomeGuidance ? "section-actions-home-guidance" : ""}`.trim()}>
      <div>
        <Blocks
          blocks={section.blocks}
          navigate={navigate}
          headingLevel="compact"
        />
      </div>
    </section>
  );
}

const corridorTowns = new Set(["camden-city", "gloucester-city", "woodbury", "woodbury-heights-borough", "mantua-township", "pitman", "glassboro"]);

export function TownResources({ townId, navigate }: { townId?: string; navigate?: PageProps["navigate"] }) {
  if (!townId) return null;
  const link = (href: string, label: string) => navigate
    ? <InsightLink key={href} href={href} label={label} navigate={navigate} source="town_resources" />
    : <a key={href} href={href}>{label}</a>;
  if (townId === "millville") return (
    <div className="town-resources">
      <p>Buying or selling a home in Millville? Arthur Pisko Jr. can help you compare recent sales or look into a specific property.</p>
      {link("/contact?topic=question", "Contact Arthur about a Millville home")}
      {link(municipalGuidePath, "How to check local permits and zoning")}
      {link("/insights/working-with-a-real-estate-agent-in-new-jersey", "Working with a real estate agent in New Jersey")}
    </div>
  );
  if (townId === "deptford-township") return <p className="town-resources">
    {link("/insights/before-deptford-mall", "Before Deptford Mall, There Was Farmland")}
  </p>;
  if (townId === "cherry-hill") return <p className="town-resources">
    {link(`${municipalGuidePath}#${insightSectionId(municipalExample.heading, 0)}`, "Check deck permits and shed zoning in Cherry Hill")}
  </p>;
  const stories = localStoriesForTown(townId);
  const onCorridor = corridorTowns.has(townId);
  if (!stories.length && !onCorridor) return null;
  return <p className="town-resources">
    {stories.map(({ href, title }) => link(href, title))}
    {onCorridor && link("/insights/glassboro-camden-line", "See proposed Glassboro–Camden Line stations and route map")}
  </p>;
}

export function TownMasterPlan({ plan }: { plan: NonNullable<ReturnType<typeof communityMasterPlanLink>> }) {
  return <>
    <p className="town-card-master-plan">
      <a href={plan.href} aria-label={plan.accessibleLabel}>{plan.label}</a>
    </p>
    {plan.pageHref && <p className="town-resources">
      <a href={plan.pageHref}>{plan.town}’s master plan page</a>
    </p>}
  </>;
}

function TownCard({
  className = "",
  townId,
  expanded,
  index,
  masterPlans,
  navigate,
  onToggle,
  section,
}: {
  className?: string;
  townId?: string;
  expanded: boolean;
  index: number;
  masterPlans?: CountyMasterPlans;
  navigate: (path: string) => void;
  onToggle: () => void;
  section: PageSection;
}) {
  const [headingBlock, summaryBlock, ...detailBlocks] = section.blocks;
  const detailsId = `town-card-details-${section.id || index}`;
  const cardKey = townSectionKey(section, index);
  const cardAnchor = townSectionAnchor(section, index);
  const hasDetails = detailBlocks.length > 0;
  const visibleBlocks = [headingBlock, summaryBlock].filter(Boolean);
  const image = section.images[0];
  const title = headingBlock?.text || "community";
  const masterPlan = communityMasterPlanLink(masterPlans, section.id, title);
  const masterPlanLink = masterPlan ? <TownMasterPlan plan={masterPlan} /> : null;
  const resources = <TownResources townId={townId} navigate={navigate} />;
  const sourceBlocks = masterPlan ? detailBlocks.filter((block) => block.tag === "SOURCE") : [];
  const profileBlocks = masterPlan ? detailBlocks.filter((block) => block.tag !== "SOURCE") : detailBlocks;
  const profileDetails = profileBlocks.length > 0
    ? <Blocks blocks={profileBlocks} navigate={navigate} headingLevel="compact" />
    : null;
  const sourceDetails = sourceBlocks.length > 0
    ? <Blocks blocks={sourceBlocks} navigate={navigate} headingLevel="compact" />
    : null;
  const toggleCard = (event: MouseEvent<HTMLElement>) => {
    if (!hasDetails || isInteractiveTarget(event.target)) return;
    onToggle();
  };
  return (
    <article
      id={cardAnchor}
      className={`town-card ${hasDetails ? "has-details" : "is-summary-only"} ${expanded ? "is-expanded" : ""} ${className}`.trim()}
      data-town-card-key={cardKey}
      tabIndex={-1}
      aria-label={title}
      onClick={toggleCard}
    >
      {image && (
        <div className="town-card-media">
          <img src={image.src} alt={image.alt} loading="lazy" decoding="async" />
        </div>
      )}
      <div className="town-card-body">
        <div className="town-card-summary">
          <Blocks blocks={visibleBlocks} navigate={navigate} headingLevel="compact" />
        </div>
        {image?.credit ? (
          <p className="town-card-image-credit">
            Photo: {image.sourceUrl ? (
              <a href={image.sourceUrl} target="_blank" rel="noreferrer">{image.credit}</a>
            ) : image.credit}
            {image.license ? (
              <>
                <span aria-hidden="true"> · </span>
                {image.licenseUrl ? (
                  <a href={image.licenseUrl} target="_blank" rel="noreferrer">{image.license}</a>
                ) : image.license}
              </>
            ) : null}
          </p>
        ) : null}
        {hasDetails ? (
          <>
            <button
              type="button"
              className="town-card-indicator"
              aria-controls={detailsId}
              aria-expanded={expanded}
              aria-label={`${expanded ? "Collapse" : "Expand"} ${title} details`}
              onClick={(event) => {
                event.stopPropagation();
                onToggle();
              }}
            >
              {expanded ? "Collapse" : "Expand"}
            </button>
            <div id={detailsId} className="town-card-details" hidden={!expanded}>
              {masterPlanLink}
              {resources}
              {masterPlanLink ? (
                <div className="town-card-detail-grid">
                  {profileDetails}
                  {sourceDetails}
                </div>
              ) : profileDetails}
            </div>
          </>
        ) : <>{masterPlanLink}{resources}</>}
      </div>
    </article>
  );
}

function TownGrid({
  sections,
  navigate,
  countyPath,
  masterPlans,
}: {
  sections: Array<{ section: PageSection; index: number }>;
  navigate: (path: string) => void;
  countyPath: string;
  masterPlans?: CountyMasterPlans;
}) {
  const townGrid = useRef<HTMLElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const directory = useRef<HTMLDetailsElement>(null);
  useLayoutEffect(() => {
    const section = townGrid.current;
    const controls = toolbar.current;
    if (!section || !controls) return;
    const header = document.querySelector<HTMLElement>(".site-header");
    const updateOffsets = () => {
      const headerHeight = header?.getBoundingClientRect().height || 0;
      const toolbarHeight = controls.getBoundingClientRect().height;
      section.style.setProperty("--site-header-height", `${headerHeight}px`);
      section.style.setProperty("--town-toolbar-height", `${toolbarHeight}px`);
    };
    updateOffsets();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateOffsets);
      return () => window.removeEventListener("resize", updateOffsets);
    }
    const observer = new ResizeObserver(updateOffsets);
    if (header) observer.observe(header);
    observer.observe(controls);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const closeOutsideDirectory = (event: PointerEvent) => {
      if (directory.current?.open && event.target instanceof Node && !directory.current.contains(event.target)) {
        directory.current.open = false;
      }
    };
    document.addEventListener("pointerdown", closeOutsideDirectory);
    return () => document.removeEventListener("pointerdown", closeOutsideDirectory);
  }, []);
  const expandableSections = sections.filter(({ section }) => section.blocks.length > 2);
  const rows = sections.reduce<Array<Array<{ anchor: string; key: string; section: PageSection; index: number }>>>((groups, item, itemIndex) => {
    const rowIndex = Math.floor(itemIndex / TOWN_GRID_COLUMNS);

    if (!groups[rowIndex]) groups[rowIndex] = [];
    groups[rowIndex].push({
      ...item,
      key: townSectionKey(item.section, item.index),
      anchor: townSectionAnchor(item.section, item.index),
    });

    return groups;
  }, []);
  const initialHash = readTownHash();
  const linkedTown = rows.flat().find(({ anchor, key }) => initialHash === anchor || initialHash === key.toLowerCase());
  const [expandedCards, setExpandedCards] = useState<Set<string>>(() => (
    new Set(restoredTownExpansions(countyPath)
      ?? (linkedTown && linkedTown.section.blocks.length > 2 ? [linkedTown.key] : []))
  ));
  useLayoutEffect(() => {
    rememberTownExpansions(countyPath, expandedCards);
  }, [countyPath, expandedCards]);
  const allExpanded = expandableSections.length > 0 && expandableSections.every(({ section, index }) => (
    expandedCards.has(townSectionKey(section, index))
  ));
  const appliedHash = useRef<{ hash: string; targetKey?: string } | null>(null);
  useEffect(() => {
    const findHashTarget = () => {
      const hash = readTownHash();
      const target = rows.flat().find(({ anchor, key }) => (
        hash === anchor || hash === key.toLowerCase()
      ));
      return { hash, target };
    };
    const syncTownFromHash = () => {
      const { hash, target } = findHashTarget();
      if (target && target.section.blocks.length > 2 && (appliedHash.current?.hash !== hash || appliedHash.current.targetKey !== target.key)) {
        const communityId = getCommunityAnalyticsId(countyPath, target.section.id);
        if (communityId) trackCommunityProfileOpen(countyPath, communityId, "anchor");
      }
      appliedHash.current = { hash, targetKey: target?.key };
      setExpandedCards(new Set(restoredTownExpansions(countyPath)
        ?? (target && target.section.blocks.length > 2 ? [target.key] : [])));
      if (target) scrollTownCardIntoView(target.key, { focus: true, block: "start" });
    };

    const { hash, target } = findHashTarget();
    if (appliedHash.current?.hash !== hash || appliedHash.current?.targetKey !== target?.key) {
      syncTownFromHash();
    }
    window.addEventListener("hashchange", syncTownFromHash);
    window.addEventListener("popstate", syncTownFromHash);
    return () => {
      window.removeEventListener("hashchange", syncTownFromHash);
      window.removeEventListener("popstate", syncTownFromHash);
    };
  }, [countyPath, sections]);
  const expandAll = () => setExpandedCards(new Set(expandableSections.map(({ section, index }) => townSectionKey(section, index))));
  const jumpToTown = (event: MouseEvent<HTMLAnchorElement>, key: string, anchor: string, section: PageSection) => {
    if (!shouldHandleInternalNavigation(event)) return;
    event.preventDefault();
    if (directory.current) directory.current.open = false;
    if (section.blocks.length > 2) {
      const communityId = getCommunityAnalyticsId(countyPath, section.id);
      if (communityId) trackCommunityProfileOpen(countyPath, communityId, "anchor");
    }
    setExpandedCards(section.blocks.length > 2 ? new Set([key]) : new Set());
    if (readTownHash() !== anchor) {
      pushHistoryEntry(`${window.location.pathname}${window.location.search}#${anchor}`);
    }
    appliedHash.current = { hash: anchor, targetKey: key };
    scrollTownCardIntoView(key, { focus: true, block: "start" });
  };
  const collapseAll = () => {
    setExpandedCards(new Set());
    appliedHash.current = { hash: "" };
    if (window.location.hash) {
      pushHistoryEntry(`${window.location.pathname}${window.location.search}`);
    }
  };
  const toggleCard = (key: string, anchor: string) => {
    const rowKeys = rows.find((row) => row.some((item) => item.key === key))?.map((item) => item.key) || [];
    const isOpening = !expandedCards.has(key);

    setExpandedCards((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        rowKeys.forEach((rowKey) => next.delete(rowKey));
        next.add(key);
      }
      return next;
    });

    if (isOpening) {
      const section = sections.find((item) => townSectionKey(item.section, item.index) === key)?.section;
      const communityId = section && getCommunityAnalyticsId(countyPath, section.id);
      if (communityId) trackCommunityProfileOpen(countyPath, communityId, "manual");
      pushHistoryEntry(`${window.location.pathname}${window.location.search}#${anchor}`);
      appliedHash.current = { hash: anchor, targetKey: key };
      scrollTownCardIntoView(key);
    } else if (readTownHash() === anchor) {
      pushHistoryEntry(`${window.location.pathname}${window.location.search}`);
      appliedHash.current = { hash: "" };
    }
  };

  return (
    <section className="section town-grid-section" ref={townGrid}>
      <div className="town-grid-toolbar" ref={toolbar}>
        <p>{sections.length} communities</p>
        <details
          className="town-directory"
          ref={directory}
          onKeyDown={(event) => {
            if (event.key === "Escape" && directory.current?.open) {
              event.preventDefault();
              directory.current.open = false;
              directory.current.querySelector("summary")?.focus();
            }
          }}
        >
          <summary>Jump to a town</summary>
          <nav aria-label="Town directory">
            <ul>
              {rows.flat().map(({ key, anchor, section }) => (
                <li key={key}>
                  <a href={`#${anchor}`} onClick={(event) => jumpToTown(event, key, anchor, section)}>
                    {section.blocks[0]?.text || "Community"}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </details>
        {expandableSections.length > 0 && (
          <div className="town-grid-bulk-controls">
            <button type="button" onClick={expandAll} disabled={allExpanded}>Expand all</button>
            <button type="button" onClick={collapseAll} disabled={!expandedCards.size}>Collapse all</button>
          </div>
        )}
      </div>
      <div className="town-card-grid" onFocus={event => {
        const target = event.target;
        if (!target.matches("a, button")) return;
        // Browsers may regard a control behind the sticky bars as already visible.
        if (target.getBoundingClientRect().top < (toolbar.current?.getBoundingClientRect().bottom ?? 0)) {
          target.scrollIntoView({ block: "start", behavior: "instant" });
        }
      }}>
        {rows.map((row, rowIndex) => {
          const expandedInRow = row.filter(({ key }) => expandedCards.has(key));
          const singleExpanded = expandedInRow.length === 1 ? expandedInRow[0] : undefined;
          const rowClassName = [
            "town-card-row",
            singleExpanded ? "has-single-expanded" : "",
            expandedInRow.length > 1 ? "has-multiple-expanded" : "",
          ].filter(Boolean).join(" ");

          return (
            <div key={`town-row-${rowIndex}`} className={rowClassName}>
              {row.map(({ anchor, key, section, index }) => {
                const expanded = expandedCards.has(key);
                return (
                  <TownCard
                    key={key}
                    townId={getCommunityAnalyticsId(countyPath, section.id)}
                    expanded={expanded}
                    section={section}
                    index={index}
                    masterPlans={masterPlans}
                    navigate={navigate}
                    onToggle={() => toggleCard(key, anchor)}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function CountySupportSections({ sections, navigate }: { sections: PageSection[]; navigate: (path: string) => void }) {
  const isGuidanceSection = sections.length === 1 && sections[0].id === "county-buyer-seller-guidance";
  return (
    <section className={`section county-support-section ${isGuidanceSection ? "county-support-section-guidance" : ""}`.trim()}>
      <div className="county-support-grid">
        {sections.map((section, index) => (
          <div key={section.id || index} className={`county-support-card ${index === 0 ? "county-support-primary" : ""} ${section.id === "county-buyer-seller-guidance" ? "county-support-guidance" : ""}`.trim()}>
            <Blocks blocks={section.blocks} navigate={navigate} headingLevel="compact" />
          </div>
        ))}
      </div>
    </section>
  );
}

const splitBlocksIntoCards = (blocks: ContentBlock[]) => {
  return blocks.reduce<ContentBlock[][]>((groups, block) => {
    const startsNewCard = ["H2", "H3"].includes(block.tag);
    if (startsNewCard || !groups.length) {
      groups.push([block]);
    } else {
      groups[groups.length - 1].push(block);
    }
    return groups;
  }, []);
};

const formatInsightDate = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(date);
};

function InsightLink({
  ariaLabel,
  className,
  href,
  label,
  navigate,
  source,
}: {
  ariaLabel?: string;
  className?: string;
  href: string;
  label: string;
  navigate: (path: string) => void;
  source: string;
}) {
  return (
    <a
      aria-label={ariaLabel}
      className={className}
      href={href}
      onClick={(event) => {
        trackLinkClick(href, label, source);
        if (href.startsWith("/") && shouldHandleInternalNavigation(event)) {
          event.preventDefault();
          navigate(href);
        }
      }}
    >
      {label}
    </a>
  );
}

export function LatestStories({ entries, navigate }: { entries: InsightIndexContent["articles"]; navigate?: PageProps["navigate"] }) {
  const latest = entries.filter(card => card.storyDate && /^\d{4}-\d{2}-\d{2}$/.test(card.storyDate))
    .sort((a, b) => b.storyDate!.localeCompare(a.storyDate!)).slice(0, 2);
  if (!latest.length) return null;
  return (
    <section className="section latest-stories" aria-labelledby="latest-stories-heading">
      <h2 id="latest-stories-heading">Latest from South Jersey</h2>
      <div>
        {latest.map(story => (
          <article key={story.href}>
            <time dateTime={story.storyDate}>{formatInsightDate(story.storyDate!)}</time>
            <h3>{navigate
              ? <InsightLink href={story.href} label={story.title} navigate={navigate} source="latest_stories" />
              : <a href={story.href}>{story.title}</a>}</h3>
          </article>
        ))}
      </div>
    </section>
  );
}

const GUIDE_QUERY_KEY = "sjreGuideFinderQuery";
const readGuideQuery = () => {
  try {
    const query = window.history.state?.[GUIDE_QUERY_KEY];
    return typeof query === "string" ? query : "";
  } catch {
    return "";
  }
};

export function InsightsIndexPage({
  content,
  navigate,
  searchEntries,
  contentResolved = false,
}: {
  content?: InsightIndexContent;
  navigate: (path: string) => void;
  searchEntries?: readonly GuideFinderEntry[];
  contentResolved?: boolean;
}) {
  const [query, setQuery] = useState(readGuideQuery);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const restoreQuery = () => setQuery(readGuideQuery());
    window.addEventListener("popstate", restoreQuery);
    return () => window.removeEventListener("popstate", restoreQuery);
  }, []);
  const updateQuery = (value: string) => {
    setQuery(value);
    try {
      window.history.replaceState({ ...window.history.state, [GUIDE_QUERY_KEY]: value }, "");
    } catch {
      // Filtering remains available when the browser cannot update history state.
    }
  };
  const clearSearch = () => {
    updateQuery("");
    input.current?.focus();
  };
  if (!content) return <NotFoundPage navigate={navigate} />;
  const visibleEntries = searchEntries && contentResolved
    ? findGuideFinderEntries(searchEntries, query).map((entry) => ({
      card: entry.card,
      index: entry.index,
      match: getGuideFinderMatch(entry, query),
    }))
    : content.articles.map((card, index) => ({ card, index, match: undefined }));
  const status = !contentResolved
    ? "Loading guides…"
    : !query.trim()
      ? "Search titles and full article text."
      : visibleEntries.length === 0
        ? "No guides found. Try another topic or clear your search."
        : `${visibleEntries.length} ${visibleEntries.length === 1 ? "guide" : "guides"} found.`;

  return (
    <div className="insights-index-page">
      <section className="section insights-index-hero">
        <p className="section-eyebrow">{content.eyebrow}</p>
        <h1>{content.title}</h1>
        <p>{content.introduction}</p>
      </section>

      {!query.trim() && <LatestStories entries={content.articles} navigate={navigate} />}
      <section className="section insights-directory" aria-label="Guides and stories">
        {searchEntries && (
          <div className="guide-finder" role="search" aria-label="Guide library">
            <label htmlFor="guide-finder-query">Find a guide</label>
            <div className="town-finder-field">
              <Search size={20} aria-hidden="true" />
              <input
                ref={input}
                id="guide-finder-query"
                type="search"
                aria-describedby="guide-finder-status"
                aria-controls="guide-finder-results"
                placeholder="Enter a topic or keyword"
                autoComplete="off"
                spellCheck={false}
                maxLength={200}
                disabled={!contentResolved}
                value={query}
                onChange={(event) => updateQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && query) {
                    event.preventDefault();
                    clearSearch();
                  } else if (event.key === "ArrowDown" || event.key === "Enter") {
                    const first = results.current?.querySelector<HTMLAnchorElement>(".insight-card h2 a");
                    if (first) {
                      event.preventDefault();
                      first.focus();
                    }
                  }
                }}
              />
              {query && <button type="button" onClick={clearSearch}>Clear</button>}
            </div>
            <p id="guide-finder-status" className="town-finder-status" role="status" aria-atomic="true">{status}</p>
          </div>
        )}
        <div id="guide-finder-results" ref={results} data-result-count={visibleEntries.length} className={visibleEntries.length ? "insight-card-grid" : undefined}>
          {visibleEntries.map(({ card: article, index, match }) => (
            <article className="insight-card" key={article.href}>
              <div className="insight-card-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</div>
              <div className="insight-card-body">
                <p className="insight-category">{article.category}</p>
                <h2>
                  <InsightLink
                    href={article.href}
                    label={article.title}
                    navigate={navigate}
                    source="insights_index"
                  />
                </h2>
                <p>{article.summary}</p>
                {match && (
                  <div className="insight-search-match">
                    <p className="insight-match-excerpt">{match.excerpt}</p>
                    {match.sectionHref && (
                      <InsightLink
                        ariaLabel={`Read matching section: ${match.sectionHeading} — ${article.title}`}
                        className="insight-match-link"
                        href={match.sectionHref}
                        label="Read matching section"
                        navigate={navigate}
                        source="insights_search_match"
                      />
                    )}
                  </div>
                )}
                <p className="insight-reviewed">
                  Reviewed <time dateTime={article.reviewedDate}>{formatInsightDate(article.reviewedDate)}</time>
                </p>
                <InsightLink
                  className="insight-read-link"
                  href={article.href}
                  label="Read guide"
                  navigate={navigate}
                  source="insights_index"
                />
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function PopulationFigure({ name }: { name: string }) {
  const figure = populationFigures.get(name);
  if (!figure) return null;
  return (
    <a className="insight-population-figure" href={figure.src}>
      <img src={figure.src} alt={figure.alt} width={1080} height={1080} loading="lazy" />
    </a>
  );
}

export function InsightArticlePage({
  article,
  navigate,
  onPrint,
}: {
  article?: InsightArticleContent;
  navigate: (path: string) => void;
  onPrint?: () => void;
}) {
  if (!article) return <NotFoundPage navigate={navigate} />;
  const exampleIndex = article.sections.findIndex(section => section.heading === municipalExample.heading
    && section.paragraphs.includes(municipalExample.paragraphs[0]));

  return (
    <article className="insight-article-page">
      <header className="section insight-article-hero">
        <a className="insight-print-site" href={siteUrl}>{new URL(siteUrl).hostname}</a>
        <InsightLink
          className="insight-back-link"
          href="/insights"
          label="Guides & Local Stories"
          navigate={navigate}
          source="insight_article"
        />
        <p className="section-eyebrow">{article.eyebrow}</p>
        <h1>{article.title}</h1>
        <p className="insight-article-summary">{article.summary}</p>
        <div className="insight-article-meta" aria-label="Article details">
          <span>By {article.author}</span>
          <span>{article.category}</span>
          <span>{article.readingTime}</span>
          <span>{exampleIndex >= 0 ? "Full guide reviewed" : "Reviewed"} <time dateTime={article.reviewedDate}>{formatInsightDate(article.reviewedDate)}</time></span>
          {exampleIndex >= 0 && <a href={`#${insightSectionId(municipalExample.heading, exampleIndex)}`}>Cherry Hill example checked October 30, 2026</a>}
          {onPrint && (
            <button className="insight-print-action" type="button" onClick={onPrint}>
              Print / save PDF
            </button>
          )}
        </div>
      </header>

      <div className="section insight-article-layout">
        <InsightContents entries={article.sections.map((section, index) => ({
          id: insightSectionId(section.heading, index),
          heading: section.heading,
        }))} />

        <div className="insight-article-body">
          <p className="insight-article-notice">{article.notice}</p>
          {article.sections.map((section, index) => (
            <section id={insightSectionId(section.heading, index)} key={section.heading} tabIndex={-1}>
              <p className="insight-section-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</p>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((paragraph, paragraphIndex) => (
                <p key={`${section.heading}-paragraph-${paragraphIndex}`}>{paragraph}</p>
              ))}
              {section.map === "gcl" ? <GclMap key={`${index}-${section.heading}`} /> : null}
              {section.figure && <PopulationFigure name={section.figure} />}
              {section.orderedList && section.orderedList.length > 0 ? (
                <ol className="insight-ordered-list">
                  {section.orderedList.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}
                </ol>
              ) : null}
              {section.checklist.length > 0 ? (
                <div className="insight-checklist">
                  <h3>Working checklist</h3>
                  <ul>
                    {section.checklist.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </div>
              ) : null}
            </section>
          ))}

          <section className="insight-sources" aria-labelledby="insight-sources-heading">
            <h2 id="insight-sources-heading">Sources and review record</h2>
            <p>
              Published <time dateTime={article.publishedDate}>{formatInsightDate(article.publishedDate)}</time>.
              {" "}Last reviewed <time dateTime={article.reviewedDate}>{formatInsightDate(article.reviewedDate)}</time>.
            </p>
            <Blocks blocks={article.sources} navigate={navigate} />
          </section>
        </div>
      </div>

      <section className="section insight-related-section" aria-labelledby="insight-related-heading">
        <div>
          <p className="section-eyebrow">Keep exploring</p>
          <h2 id="insight-related-heading">Related next steps</h2>
          <div className="insight-related-links">
            {article.relatedLinks.map((link) => (
              <InsightLink
                className="button"
                  href={inquiryHref(link.href, link.label, article.category)}
                key={link.href}
                label={link.label}
                navigate={navigate}
                source="insight_related"
              />
            ))}
          </div>
        </div>
      </section>
    </article>
  );
}

function SplitCardSection({ className = "", section, navigate }: { className?: string; section: PageSection; navigate: (path: string) => void }) {
  return (
    <section className={`section split-card-section ${className}`}>
      <div className="split-card-grid">
        {splitBlocksIntoCards(section.blocks).map((blocks, index) => (
          <div key={`${section.id || "split"}-${index}`} className="split-card">
            <Blocks blocks={blocks} navigate={navigate} headingLevel="compact" />
          </div>
        ))}
      </div>
    </section>
  );
}

function GuideInternalLink({ guide, navigate }: { guide: ComparisonGuide; navigate: (path: string) => void }) {
  return (
    <a
      href={guide.closingLink.href}
      className="button"
      onClick={(event) => {
        trackLinkClick(guide.closingLink.href, guide.closingLink.label, "comparison_guide");
        if (!shouldHandleInternalNavigation(event)) return;
        event.preventDefault();
        navigate(guide.closingLink.href);
      }}
    >
      {guide.closingLink.label}
    </a>
  );
}

export function ComparisonGuidePage({ page, guide, navigate }: PageProps & { guide?: ComparisonGuide }) {
  const actionSection = page.sections.find(isActionSection);

  if (!guide) return <StandardPage page={page} navigate={navigate} />;

  return (
    <div className="comparison-guide-page">
      <section className="section guide-hero-section">
        <div>
          <h1>{guide.title}</h1>
          <p>{guide.intro}</p>
        </div>
        <p>{guide.supportText}</p>
      </section>

      <section className="section guide-accordion-section">
        <div className="guide-accordion">
          {guide.panels.map((panel) => (
            <details key={panel.id} className="guide-panel" data-scroll-panel={panel.id}>
              <summary>
                <span className="guide-panel-title">{panel.title}</span>
                <span className="guide-panel-summary">{panel.summary}</span>
                <span className="guide-panel-icon" aria-hidden="true" />
              </summary>
              <div className="guide-panel-content">
                {panel.topics.map((topic) => (
                  <article key={topic.heading} className="guide-topic">
                    <h2>{topic.heading}</h2>
                    <div className="guide-topic-grid">
                      <div>
                        <h3>{panel.primaryLabel}</h3>
                        <p>{topic.primary}</p>
                      </div>
                      <div>
                        <h3>{panel.secondaryLabel}</h3>
                        <p>{topic.secondary}</p>
                      </div>
                    </div>
                    <p className="guide-topic-takeaway">
                      <strong>Takeaway:</strong> {topic.takeaway}
                    </p>
                  </article>
                ))}
                <p className="guide-bottom-line">{panel.bottomLine}</p>
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="section guide-closing-section">
        <div>
          <h2>{guide.closingTitle}</h2>
          <p>{guide.closingText}</p>
          <GuideInternalLink guide={guide} navigate={navigate} />
        </div>
      </section>

      <CommunityInformationDisclaimer navigate={navigate} />

      {actionSection && <ActionSection section={actionSection} navigate={navigate} />}
    </div>
  );
}

function ResourceInternalLink({ resource, navigate }: { resource: ResourcePage; navigate: (path: string) => void }) {
  const link = resource.closingLink;
  if (!link) return null;
  const href = inquiryHref(link.href, link.label);

  return (
    <a
      href={href}
      className="button"
      onClick={(event) => {
        trackLinkClick(href, link.label, "resource_page");
        if (href.startsWith("/") && shouldHandleInternalNavigation(event)) {
          event.preventDefault();
          navigate(href);
        }
      }}
    >
      {link.label}
    </a>
  );
}

export function ResourceAccordionPage({ page, resource, navigate }: PageProps & { resource?: ResourcePage }) {
  const actionSection = page.sections.find(isActionSection);

  if (!resource) return <StandardPage page={page} navigate={navigate} />;

  return (
    <div className="comparison-guide-page resource-page">
      <section className="section guide-hero-section">
        <div>
          <h1>{resource.title}</h1>
          <p>{resource.intro}</p>
        </div>
        <p>{resource.supportText}</p>
      </section>

      {page.path === "/partners" && <ProviderChoiceDisclosure />}

      <section className="section guide-accordion-section">
        <div className="guide-accordion">
          {resource.panels.map((panel) => (
            <details key={panel.id} id={panel.id} className="guide-panel resource-panel" data-scroll-panel={panel.id}>
              <summary>
                <span className="guide-panel-title">{panel.title}</span>
                <span className="guide-panel-summary">{panel.summary}</span>
                <span className="guide-panel-icon" aria-hidden="true" />
              </summary>
              <div className="guide-panel-content resource-panel-content">
                <Blocks blocks={panel.blocks.map(block => block.tag === "A" && block.href
                  ? { ...block, href: inquiryHref(block.href, block.text) } : block)} navigate={navigate} headingLevel="compact" />
              </div>
            </details>
          ))}
        </div>
      </section>

      {(resource.closingTitle || resource.closingText || resource.closingLink) && (
        <section className="section guide-closing-section">
          <div>
            {resource.closingTitle && <h2>{resource.closingTitle}</h2>}
            {resource.closingText && <p>{resource.closingText}</p>}
            <ResourceInternalLink resource={resource} navigate={navigate} />
          </div>
        </section>
      )}

      {actionSection && <ActionSection section={actionSection} navigate={navigate} />}
    </div>
  );
}

const splitAboutGroups = (blocks: ContentBlock[]) => {
  const firstDetailHeading = blocks.findIndex((block, index) => index > 0 && block.tag === "H3");
  const introEnd = firstDetailHeading < 0 ? blocks.length : firstDetailHeading;
  const intro = blocks.slice(0, introEnd);
  const groups = blocks.slice(introEnd).reduce<ContentBlock[][]>((result, block) => {
    if (["H2", "H3"].includes(block.tag) || !result.length) result.push([block]);
    else result[result.length - 1].push(block);
    return result;
  }, []);

  return {
    intro,
    details: groups.filter((group) => group[0]?.tag === "H3"),
    proof: groups.filter((group) => group[0]?.tag === "H2"),
  };
};

export function AboutPage({
  page,
  navigate,
  contentResolved = true,
}: PageProps & { contentResolved?: boolean }) {
  const profileSection = page.sections.find((section) => section.kind === "profile") || page.sections[0];
  const reviewsSection = page.sections.find((section) => section.kind === "promo");
  const actionSection = page.sections.find(isActionSection);
  const { details, intro, proof } = splitAboutGroups(profileSection?.blocks || []);
  const profileImage = profileSection?.images[0];

  return (
    <div className="about-page">
      <section className="section about-hero-section">
        {profileImage && (
          <div
            className={`about-portrait ${contentResolved ? "is-ready" : "is-loading"}`}
            aria-busy={!contentResolved}
          >
            <img key={profileImage.src} src={profileImage.src} alt={profileImage.alt} />
          </div>
        )}
        <div className="about-hero-copy">
          <Blocks blocks={intro} navigate={navigate} promoteFirstHeading />
        </div>
      </section>

      {details.length > 0 && (
        <section className="section about-details-section">
          {details.map((blocks, index) => (
            <div key={`${blocks[0]?.text || "detail"}-${index}`} className="about-detail-card">
              <Blocks blocks={blocks} navigate={navigate} headingLevel="compact" />
            </div>
          ))}
        </section>
      )}

      {proof.length > 0 && (
        <section className="section about-proof-section">
          {proof.map((blocks, index) => (
            <div key={`${blocks[0]?.text || "proof"}-${index}`} className="about-proof-card">
              <Blocks blocks={blocks} navigate={navigate} headingLevel="compact" demoteHeadings />
            </div>
          ))}
        </section>
      )}

      {reviewsSection && <AboutReviewsSection section={reviewsSection} navigate={navigate} />}

      {actionSection && <ActionSection section={actionSection} navigate={navigate} />}
    </div>
  );
}

export function HomePage({ page, navigate, theme = "dark", entries = [] }: PageProps & { theme?: SiteTheme; entries?: InsightIndexContent["articles"] }) {
  const hero = page.sections.find((section) => section.kind === "hero") || page.sections[0];
  const about = page.sections.find((section) => section.kind === "profile") || page.sections[1];
  const actions = page.sections.find(isActionSection);
  const regionalBlocks = about?.blocks.filter((block) => block.tag !== "H2") || [];
  const welcomeBlocks = [...(hero?.blocks || []), ...regionalBlocks];
  const guidanceBlocks = actions?.blocks || about?.blocks || [];
  const heroImage = theme === "light"
    ? hero?.images[1] || LIGHT_MODE_HOME_HERO_IMAGE
    : hero?.images[0];

  return (
    <>
      <section className="section hero-section home-welcome-hero">
        <div className="hero-copy">
          <div>
            <Blocks blocks={welcomeBlocks.filter(block => block.tag !== "A")} navigate={navigate} promoteFirstHeading />
            <Blocks className="home-actions" blocks={welcomeBlocks.filter(block => block.tag === "A")} navigate={navigate} />
          </div>
        </div>
        {heroImage && <div className="hero-photo"><img className="hero-image" {...getResponsiveImageProps(heroImage.src, "hero")} alt={heroImage.alt} decoding="async" /></div>}
      </section>

      <LatestStories entries={entries} navigate={navigate} />
      {about && (
        <section className="section image-copy-section about-teaser home-guidance-teaser">
          {about.images[0] && <img {...getResponsiveImageProps(about.images[0].src, "guidance")} alt={about.images[0].alt} loading="lazy" decoding="async" />}
          <Blocks blocks={guidanceBlocks} navigate={navigate} headingLevel="compact" />
        </section>
      )}
    </>
  );
}

export function CountyPage({ page, navigate, masterPlans }: PageProps & { masterPlans?: CountyMasterPlans }) {
  const towns = page.sections.map((section, index) => ({ section, index })).filter(({ section, index }) => isTownSection(section, index));
  const townLinks = towns.length > 0 && (
    <details className="county-town-links" onKeyDown={event => {
      if (event.key === "Escape") {
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }
    }}>
      <summary>Browse all {towns.length} communities</summary>
      <nav aria-label="Jump to a community">
        {towns.map(({ section, index }) => {
          const anchor = townSectionAnchor(section, index);
          return <a href={`#${anchor}`} key={townSectionKey(section, index)} onClick={event => {
            if (!shouldHandleInternalNavigation(event)) return;
            const details = event.currentTarget.closest("details");
            if (details) details.open = false;
            if (readTownHash() === anchor) window.dispatchEvent(new Event("hashchange"));
          }}>{section.blocks[0]?.text}</a>;
        })}
      </nav>
    </details>
  );
  const renderedSections: ReactNode[] = [];
  let townSections: Array<{ section: PageSection; index: number }> = [];
  let supportSections: PageSection[] = [];

  const flushTownSections = () => {
    if (!townSections.length) return;
    renderedSections.push(
      <TownGrid key={`${page.path}-town-grid-${townSections[0].section.id || townSections[0].index}`} countyPath={page.path} sections={townSections} navigate={navigate} masterPlans={masterPlans} />,
    );
    townSections = [];
  };
  const flushSupportSections = () => {
    if (!supportSections.length) return;
    renderedSections.push(<CountySupportSections key={`support-${supportSections[0].id}`} sections={supportSections} navigate={navigate} />);
    supportSections = [];
  };

  page.sections.forEach((section, index) => {
    if (isTownSection(section, index)) {
      flushSupportSections();
      townSections.push({ section, index });
      return;
    }

    flushTownSections();

    if (isActionSection(section)) {
      renderedSections.push(<ActionSection key={section.id || index} section={section} navigate={navigate} />);
      return;
    }

    if (!section.images.length) {
      supportSections.push(section);
      return;
    }

    flushSupportSections();

    renderedSections.push(
      <section key={section.id || index} className={`section county-section ${index === 0 ? "county-intro" : ""}`}>
        <div className="county-media">
          <img src={section.images[0].src} alt={section.images[0].alt} />
        </div>
        <Blocks blocks={section.blocks} navigate={navigate} headingLevel="compact" promoteFirstHeading={index === 0} afterPageHeading={index === 0 ? townLinks : null} />
      </section>,
    );
  });

  flushTownSections();
  flushSupportSections();

  return (
    <div className="county-page">
      {renderedSections}
      <CommunityInformationDisclaimer navigate={navigate} />
    </div>
  );
}

export function StandardPage({ page, navigate }: PageProps) {
  return (
    <div className="standard-page">
      {page.sections.map((section, index) => {
        if (isActionSection(section)) {
          return <ActionSection key={section.id || index} section={section} navigate={navigate} />;
        }

        const hasImage = section.images.length > 0;
        return (
          <section key={section.id || index} className={`section ${hasImage ? "image-copy-section profile-section" : "text-section"}`}>
            {hasImage && <img src={section.images[0].src} alt={section.images[0].alt} />}
            <Blocks
              blocks={section.blocks}
              navigate={navigate}
              headingLevel={index === 0 ? "default" : "compact"}
              promoteFirstHeading={index === 0}
              demoteHeadings={index > 0}
            />
          </section>
        );
      })}
    </div>
  );
}

export function HubPage({ page, navigate, townEntries = [], contentResolved = false }: PageProps & {
  townEntries?: readonly TownFinderEntry[];
  contentResolved?: boolean;
}) {
  const intro = page.sections.find((section) => section.kind === "intro") || page.sections[0];
  const cards = page.sections.filter((section) => section !== intro && !isActionSection(section));
  const actions = page.sections.filter(isActionSection);

  return (
    <div className={`hub-page hub-page-${page.path.slice(1)}`}>
      {intro && (
        <section className="section hub-hero-section">
          <Blocks blocks={intro.blocks} navigate={navigate} promoteFirstHeading />
        </section>
      )}

      {page.path === "/counties" && <TownFinder entries={townEntries} ready={contentResolved} navigate={navigate} />}

      <section className="section hub-directory-section" aria-label={`${page.title} destinations`}>
        <div className="hub-card-grid">
          {cards.map((section, index) => (
            <article key={section.id || index} className={`hub-card ${section.images.length ? "has-image" : ""}`}>
              {section.images[0] && (
                <div className="hub-card-media">
                  <img {...getResponsiveImageProps(section.images[0].src, "county-map")} alt={section.images[0].alt} loading="lazy" decoding="async" />
                </div>
              )}
              <Blocks blocks={section.blocks} navigate={navigate} headingLevel="compact" className="hub-card-body" />
            </article>
          ))}
        </div>
      </section>

      {page.path === "/counties" && <CommunityInformationDisclaimer navigate={navigate} />}
      {actions.map((section, index) => (
        <ActionSection key={section.id || index} section={section} navigate={navigate} />
      ))}
    </div>
  );
}

export function NotFoundPage({ navigate }: { navigate: (path: string) => void }) {
  return (
    <div className="standard-page not-found-page">
      <section className="section text-section">
        <div>
          <p className="section-eyebrow">Page not found</p>
          <h1>This page is not available.</h1>
          <p>The address may have changed, or the page may no longer exist.</p>
          <a
            href="/"
            className="button"
            onClick={(event) => {
              trackLinkClick("/", "Return Home", "not_found");
              if (!shouldHandleInternalNavigation(event)) return;
              event.preventDefault();
              navigate("/");
            }}
          >
            Return Home
          </a>
        </div>
      </section>
    </div>
  );
}

export function NewsletterCopy({ content, isConfirmed = false, detailsOnly = false }: {
  content: NewsletterContent; isConfirmed?: boolean; detailsOnly?: boolean;
}) {
  if (!detailsOnly) return (
    <div className="newsletter-copy">
      <p className="section-eyebrow">{content.eyebrow}</p>
      <h1>{content.heading}</h1>
      <p>{content.introduction}{content.sample?.visible && <> <a href="#newsletter-sample">Read a sample</a></>}</p>
      {isConfirmed && (
        <p className="newsletter-confirmed" role="status">
          {content.confirmationMessage}
        </p>
      )}
    </div>
  );
  return (
    <div className="newsletter-copy newsletter-details">
      <div className="newsletter-feature-list" aria-label="Newsletter topics">
        {content.topics.map((topic, index) => <span key={`${topic}-${index}`}>{topic}</span>)}
      </div>
      <p className="newsletter-note">{content.note}</p>
      {content.sample?.visible && (
        <section id="newsletter-sample" className="newsletter-sample" tabIndex={-1} aria-labelledby="newsletter-sample-heading">
          <p className="newsletter-note">{content.sample.dateLabel}</p>
          <h2 id="newsletter-sample-heading">{content.sample.heading}</h2>
          <blockquote>
            {content.sample.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </blockquote>
          {hasValidSampleSource(content.sample) && (
            <p>Source: <a href={content.sample.sourceUrl}>{content.sample.sourceLabel}</a></p>
          )}
        </section>
      )}
    </div>
  );
}

export function NewsletterPage({ content = newsletterSeed, navigate }: { content?: NewsletterContent; navigate: (path: string) => void }) {
  const [submitState, setSubmitState] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [submitMessage, setSubmitMessage] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const [isConfirmed] = useState(
    () => new URLSearchParams(window.location.search).get("confirmed") === "1",
  );
  const isSubmitting = submitState === "submitting";

  return (
    <div className="newsletter-page">
      <section className="section newsletter-section">
        <NewsletterCopy content={content} isConfirmed={isConfirmed} />

        <form
          className="contact-form newsletter-form"
          aria-busy={isSubmitting}
          onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const formData = new FormData(form);
            const interest = String(formData.get("interest") || "market updates");

            setSubmitState("submitting");
            setSubmitMessage("");

            try {
              const result = await subscribeToNewsletter({
                email: formData.get("email"),
                name: formData.get("name"),
                county: formData.get("county"),
                interest: formData.get("interest"),
                company: formData.get("company"),
                consent: formData.get("consent") === "yes",
                turnstileToken,
              });

              trackFormSuccess("newsletter", interest);
              form.reset();
              setSubmitState("success");
              setSubmitMessage(result.message);
            } catch (error) {
              setSubmitState("error");
              setSubmitMessage(newsletterErrorMessage(error));
            } finally {
              setTurnstileToken("");
              setTurnstileResetSignal((value) => value + 1);
            }
          }}
        >
          <label className="lead-honeypot">
            Company
            <input name="company" tabIndex={-1} autoComplete="off" />
          </label>

          <label>
            Email <span>(required)</span>
            <input required name="email" type="email" autoComplete="email" maxLength={320} disabled={isSubmitting} aria-describedby="newsletter-confirmation" />
          </label>
          <p id="newsletter-confirmation">We’ll send a confirmation email. Click the link inside to finish signing up.</p>
          <details className="newsletter-preferences">
            <summary>Name and preferences (optional)</summary>
            <label>
              Name
              <input name="name" autoComplete="name" maxLength={120} disabled={isSubmitting} />
            </label>
            <label>
              County of interest
              <select name="county" defaultValue="" disabled={isSubmitting}>
                <option value="">Anywhere in South Jersey</option>
                <option>Atlantic County</option>
                <option>Burlington County</option>
                <option>Camden County</option>
                <option>Cape May County</option>
                <option>Cumberland County</option>
                <option>Gloucester County</option>
                <option>Salem County</option>
              </select>
            </label>

            <label>
              Main interest
              <select name="interest" defaultValue="Market updates" disabled={isSubmitting}>
                <option>Market updates</option>
                <option>Buying in South Jersey</option>
                <option>Selling in South Jersey</option>
                <option>Local community information</option>
              </select>
            </label>
          </details>

          {areCloudFormsConfigured ? (
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              action={NEWSLETTER_TURNSTILE_ACTION}
              onTokenChange={setTurnstileToken}
              resetSignal={turnstileResetSignal}
            />
          ) : (
            <p className="form-status form-status-error" role="alert">
              Newsletter signup is temporarily unavailable. Please try again later.
            </p>
          )}

          <label className="newsletter-consent-checkbox">
            <input name="consent" type="checkbox" value="yes" required disabled={isSubmitting} />
            <NewsletterConsent navigate={navigate} />
          </label>

          <button
            className="button"
            type="submit"
            disabled={isSubmitting || !areCloudFormsConfigured || !turnstileToken}
          >
            {isSubmitting ? content.submittingLabel : content.submitLabel}
          </button>
          {submitMessage && (
            <p
              className={`form-status ${submitState === "error" ? "form-status-error" : ""}`}
              role={submitState === "error" ? "alert" : "status"}
            >
              {submitMessage}
            </p>
          )}
        </form>
        <NewsletterCopy content={content} detailsOnly />
      </section>

      <section className="section newsletter-followup-section">
        <div>
          <h2>{content.followupHeading}</h2>
          <p>{content.followupCopy}</p>
          <a
            href={content.followupPath}
            className="button"
            onClick={(event) => {
              trackLinkClick(content.followupPath, content.followupLabel, "newsletter_page");
              if (!shouldHandleInternalNavigation(event)) return;
              event.preventDefault();
              navigate(content.followupPath);
            }}
          >
            {content.followupLabel}
          </a>
        </div>
      </section>
    </div>
  );
}

export function ContactIntro({ page, navigate }: PageProps) {
  const blocks = page.sections[0].blocks
    .filter((block) => !["LABEL", "BUTTON"].includes(block.tag) && !CONTACT_FORM_PLACEHOLDER_TEXT.has(block.text))
    .map((block) => (block.tag === "H2" ? { ...block, text: block.text.replace("📬 ", "") } : block));
  return (
    <div className="contact-copy">
      <Blocks blocks={blocks} className="contact-copy-content" navigate={navigate} promoteFirstHeading />
    </div>
  );
}

function suggestedContactTopic() {
  if (typeof window === "undefined") return "";
  const topic = new URLSearchParams(window.location.search).get("topic");
  return contactTopics.get(topic ?? "") ?? "";
}

export function ContactPage({ page, navigate }: PageProps) {
  const [, promos] = page.sections;
  const [suggestedTopic, setSuggestedTopic] = useState(suggestedContactTopic);
  const [wantsNewsletter, setWantsNewsletter] = useState(false);
  const [replyError, setReplyError] = useState<ReturnType<typeof contactReplyError>>(null);
  useEffect(() => {
    const restoreTopic = () => setSuggestedTopic(suggestedContactTopic());
    window.addEventListener("popstate", restoreTopic);
    return () => window.removeEventListener("popstate", restoreTopic);
  }, []);
  const [submitState, setSubmitState] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [submitMessage, setSubmitMessage] = useState("");
  const contactAttempt = useRef<{ requestId: string; payload: string; sourcePath: string } | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const isSubmitting = submitState === "submitting";

  return (
    <>
      <section className="section contact-section">
        <ContactIntro page={page} navigate={navigate} />
        <form
          className="contact-form"
          aria-busy={isSubmitting}
          onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const formData = new FormData(form);
            const interest = String(formData.get("interest") || "unknown");
            const newsletterOptIn = formData.get("newsletterOptIn") === "on";
            const inquiry = {
              firstName: formData.get("firstName"),
              lastName: formData.get("lastName"),
              email: formData.get("email"),
              phone: formData.get("phone"),
              interest: formData.get("interest"),
              message: formData.get("message"),
              company: formData.get("company"),
            };
            const error = contactReplyError(inquiry, newsletterOptIn);
            if (error) {
              setSubmitMessage("");
              setReplyError(error);
              const field = form.elements.namedItem(error.field);
              if (field instanceof HTMLInputElement) field.focus();
              return;
            }
            setReplyError(null);
            const payload = JSON.stringify(inquiry);
            if (!contactAttempt.current || contactAttempt.current.payload !== payload) {
              contactAttempt.current = {
                requestId: window.crypto.randomUUID(),
                payload,
                sourcePath: `${window.location.pathname}${window.location.search}`,
              };
            }
            const attempt = contactAttempt.current;

            setSubmitState("submitting");
            setSubmitMessage("");

            try {
              const result = await submitContactInquiry({
                ...inquiry,
                newsletterOptIn,
                requestId: attempt.requestId,
                turnstileToken,
                sourcePath: attempt.sourcePath,
              });

              trackFormSuccess("contact", interest);
              form.reset();
              setWantsNewsletter(false);
              contactAttempt.current = null;
              setSubmitState("success");
              const newsletterMessage = result.newsletterConfirmation === "requested"
                ? " Check your email to confirm your newsletter signup."
                : newsletterOptIn
                  ? " If you don’t receive a confirmation email, you can sign up on the Newsletter page."
                  : "";
              setSubmitMessage(result.message + newsletterMessage);
            } catch (error) {
              setSubmitState("error");
              setSubmitMessage(contactErrorMessage(error));
            } finally {
              setTurnstileToken("");
              setTurnstileResetSignal((value) => value + 1);
            }
          }}
        >
          <label className="lead-honeypot">
            Company
            <input name="company" tabIndex={-1} autoComplete="off" />
          </label>

          <fieldset className="name-grid">
            <legend>Name</legend>
            <label>
              First Name <span>(required)</span>
              <input required name="firstName" autoComplete="given-name" maxLength={60} disabled={isSubmitting} />
            </label>
            <label>
              Last Name <span>(required)</span>
              <input required name="lastName" autoComplete="family-name" maxLength={60} disabled={isSubmitting} />
            </label>
          </fieldset>

          <fieldset className="contact-reply" onInput={() => setReplyError(null)}>
            <legend>How should I reply?</legend>
            <p className="contact-reply-hint" id="contact-reply-hint">
              Enter an email address or phone number so I can reply. Include your email if you want the newsletter.
            </p>
            <label>
              Email {wantsNewsletter && <span>(required for newsletter)</span>}
              <input
                required={wantsNewsletter} name="email" type="email" autoComplete="email"
                maxLength={320} disabled={isSubmitting}
                aria-describedby={replyError?.field === "email" ? "contact-reply-error" : "contact-reply-hint"}
                aria-invalid={replyError?.field === "email" || undefined}
              />
            </label>
            <label>
              Phone
              <input
                name="phone" type="tel" autoComplete="tel" maxLength={60} disabled={isSubmitting}
                aria-describedby={replyError?.field === "phone" ? "contact-reply-error" : "contact-reply-hint"}
                aria-invalid={replyError?.field === "phone" || undefined}
              />
            </label>
            {replyError && (
              <p className="form-status form-status-error" id="contact-reply-error" role="alert">
                {replyError.message}
              </p>
            )}
          </fieldset>

          <label>
            What can I help with? <span>(required)</span>
            <select key={suggestedTopic} required name="interest" defaultValue={suggestedTopic} disabled={isSubmitting}>
              <option value="" disabled>Choose a topic</option>
              {Array.from(contactTopics, ([topic, label]) => <option key={topic}>{label}</option>)}
            </select>
          </label>

          <label>
            Message <span>(required)</span>
            <textarea required name="message" rows={5} maxLength={5000} disabled={isSubmitting} />
          </label>

          {areCloudFormsConfigured ? (
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              action={CONTACT_TURNSTILE_ACTION}
              onTokenChange={setTurnstileToken}
              resetSignal={turnstileResetSignal}
            />
          ) : (
            <p className="form-status form-status-error" role="alert">
              The contact form is temporarily unavailable. Please call the licensed brokerage office at {compliance.licensedOfficePhone}.
            </p>
          )}

          <ContactConsent navigate={navigate} />

          <label className="newsletter-consent-checkbox inquiry-newsletter-checkbox">
            <input
              name="newsletterOptIn" type="checkbox" disabled={isSubmitting} checked={wantsNewsletter}
              onChange={(event) => setWantsNewsletter(event.currentTarget.checked)}
            />
            <span>Also send me the weekly South Jersey Real Estate newsletter.</span>
          </label>

          <button
            className="button"
            type="submit"
            disabled={isSubmitting || !areCloudFormsConfigured || !turnstileToken}
          >
            {isSubmitting ? "Sending..." : "Send Message"}
          </button>
          {submitMessage && (
            <p
              className={`form-status ${submitState === "error" ? "form-status-error" : ""}`}
              role={submitState === "error" ? "alert" : "status"}
            >
              {submitMessage}
            </p>
          )}
        </form>
      </section>

      {promos && <SplitCardSection section={promos} navigate={navigate} className="contact-promo-section" />}
    </>
  );
}
