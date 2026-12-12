import { renderToStaticMarkup } from "react-dom/server";
import {
  ComparisonGuidePage, ContactIntro, LatestStories, NewsletterCopy, ResourceAccordionPage, StandardPage,
} from "../components/Layouts";
import type { InsightIndexContent } from "./insights";
import { renderInsights } from "./prerenderInsights";
import type { ManagedPageDocument } from "./siteEditor";

// Native links and disclosures work without React. Keep protected forms client-only.
const navigate = () => {};

export const renderLatestStories = (entries: InsightIndexContent["articles"]) =>
  renderToStaticMarkup(<LatestStories entries={entries} />);

export function renderStaticPage(document: ManagedPageDocument): string {
  const { page, resourcePage, comparisonGuide, newsletter } = document;
  if (resourcePage) {
    return renderToStaticMarkup(<ResourceAccordionPage page={page} resource={resourcePage} navigate={navigate} />);
  }
  if (comparisonGuide) {
    return renderToStaticMarkup(<ComparisonGuidePage page={page} guide={comparisonGuide} navigate={navigate} />);
  }
  if (["/privacy-policy", "/disclaimer", "/terms-of-service"].includes(page.path)) {
    return renderToStaticMarkup(<StandardPage page={page} navigate={navigate} />);
  }
  if (page.path === "/contact") {
    return renderToStaticMarkup(
      <section className="section contact-section">
        <ContactIntro page={page} navigate={navigate} />
        <noscript><p>For the online contact form, enable JavaScript and reload this page.</p></noscript>
      </section>,
    );
  }
  if (newsletter) {
    return renderToStaticMarkup(
      <section className="section newsletter-section">
        <NewsletterCopy content={newsletter} />
        <div>
          <noscript><p>To subscribe, enable JavaScript and reload this page. Then enter your email address and follow the confirmation link in your inbox.</p></noscript>
          <p><a href={newsletter.followupPath}>{newsletter.followupLabel}</a></p>
        </div>
        <NewsletterCopy content={newsletter} detailsOnly />
      </section>,
    );
  }
  return renderInsights(document);
}
