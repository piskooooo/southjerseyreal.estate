import type { InsightArticleContent } from "./insights";

export const deptfordMallArticlePath = "/insights/before-deptford-mall";
const reviewedDate = "2026-12-10";
const trafficStudyUrl = "https://www.dvrpc.org/reports/06027.pdf";

export const deptfordMallArticle: InsightArticleContent = {
  author: "Arthur Pisko Jr.",
  category: "South Jersey history",
  eyebrow: "Gloucester County",
  title: "Before Deptford Mall, There Was Farmland",
  summary: "A 1970 aerial photo shows the fields where Deptford Mall now stands. Three later photos show how the shopping district took shape around it.",
  notice: "Start with the 1970 aerial under Sources below. Look for the area marked 1, which outlines the future mall site.",
  publishedDate: "2026-12-10",
  reviewedDate,
  readingTime: "2 minute read",
  sections: [
    {
      heading: "What the 1970 photo shows",
      paragraphs: [
        "If you’re used to seeing stores and parking lots along Clements Bridge and Almonesson roads, the 1970 aerial takes a second to place. The Delaware Valley Regional Planning Commission outlines the future Deptford Mall site in the photo. Inside that outline are fields. Look west toward Cooper Street and you can already see a neighborhood.",
        "Deptford Township dates the mall’s opening to August 1975. The three original anchors were Sears, Bamberger’s and Wanamaker’s. In the 1980 aerial, the mall is in place and businesses have begun to spread along Clements Bridge Road, Almonesson Road and the newly built Deptford Center Road.",
      ],
      checklist: [],
    },
    {
      heading: "How the shopping district filled in",
      paragraphs: [
        "The 1990 photo adds another familiar landmark. Route 55 was in place by then, and retail development continued along Clements Bridge and Almonesson roads. By 2000, most of the land immediately around the mall had been developed. The wetlands to its east still show up as a break in the development.",
        "I’d start with the 1970 and 1980 photos and look for the same roads in both. It’s easy to recognize the mall in the second photo. It takes a little longer to find where it will go in the first one.",
      ],
      checklist: [],
    },
  ],
  sources: [
    { tag: "SOURCE", text: "1970 aerial of the future Deptford Mall site", href: `${trafficStudyUrl}#page=14`, accessed: reviewedDate },
    { tag: "SOURCE", text: "1980 aerial of Deptford Mall and nearby development", href: `${trafficStudyUrl}#page=15`, accessed: reviewedDate },
    { tag: "SOURCE", text: "1990 aerial showing Route 55 and the mall area", href: `${trafficStudyUrl}#page=16`, accessed: reviewedDate },
    { tag: "SOURCE", text: "2000 aerial of the shopping district", href: `${trafficStudyUrl}#page=17`, accessed: reviewedDate },
    { tag: "SOURCE", text: "Deptford Township history and the mall’s original anchor stores", href: "https://www.deptford-nj.org/about-us/history", accessed: reviewedDate },
    { tag: "SOURCE", text: "Deptford Township master plan and the mall’s opening date", href: "https://www.deptford-nj.org/filestorage/15956/37192/Adopted_Master_Plan_1.11.17.pdf#page=155", accessed: reviewedDate },
  ],
  relatedLinks: [
    { label: "Explore Deptford Township", href: "/gloucester-county#deptford-township" },
    { label: "Browse Guides & Local Stories", href: "/insights" },
    { label: "Get local stories in the weekly newsletter", href: "/newsletter" },
  ],
};
