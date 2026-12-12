import figures from "./communityFigures.json";
import type { ContentBlock } from "./types";

export const communityDetailSnapshotYear = 2025;
export const communityDetailReview = "2026-12-11";
export const communityDetailNote = "Population comes from the 2020 Census. New Jersey’s 2025 residential report gives municipal averages, rounded to the nearest dollar. Check the latest tax bill and recent comparable sales for a specific property.";

type Municipality = {
  name: string;
  government: string;
  population: number;
  censusPage: number;
  residential?: {
    page: number;
    averageTax: number | null;
    sales: number;
    averagePrice: number | null;
  };
};

const byId: Record<string, Municipality[]> = figures;
const number = new Intl.NumberFormat("en-US");
const capitalize = (value: string) => value[0].toUpperCase() + value.slice(1);
const censusTable = "https://www.nj.gov/labor/labormarketinformation/assets/PDFs/census/2020/2020%20pl94%20Tables/2020_Mun/MCD%200_All.pdf";
const residentialTable = "https://www.nj.gov/treasury/taxation/pdf/lpt/class4/2025AvgResStat.pdf";
const recreation: Record<string, [string, string]> = {
  "/atlantic-county": ["Atlantic County parks", "https://www.atlanticcountynj.gov/government/county-departments/department-of-public-works/division-of-parks-and-recreation"],
  "/burlington-county": ["Burlington County parks and trails", "https://www.burlingtoncountynj.gov/2139/Parks"],
  "/camden-county": ["Camden County parks", "https://www.camdencounty.com/service/parks/"],
  "/cape-may-county": ["Cape May County park locations", "https://capemaycountynj.gov/1021/Parks"],
  "/cumberland-county": ["Cumberland County’s East Point Lighthouse tours", "https://www.cumberlandcountynj.gov/parks"],
  "/gloucester-county": ["Gloucester County parks", "https://gloucestercountynj.gov/654/County-Parks-Golf-Course"],
  "/salem-county": ["Fort Mott State Park in Pennsville", "https://dep.nj.gov/parksandforests/state-park/fort-mott-state-park/"],
};

const source = (text: string, href: string): ContentBlock => ({
  tag: "SOURCE", text, href, accessed: communityDetailReview,
});

export function communityDetails(id: string, path: string): ContentBlock[] {
  const places = byId[id];
  if (!places || !recreation[path]) throw new Error(`Missing community data for ${id} on ${path}.`);
  const current = places.filter((place) => place.residential);
  const multiple = current.length > 1;
  const formalName = (place: Municipality) => `${place.name} ${capitalize(place.government)}`;
  const population = places.map((place) => {
    if (places.length === 1) return number.format(place.population);
    // Pine Hill and Pine Valley were separate municipalities on Census Day.
    return `${formalName(place)} ${number.format(place.population)}`;
  }).join(", ");
  const government = multiple ? current.map(formalName).join(" and ") : capitalize(current[0].government);
  const prices: string[] = [];
  const taxes: string[] = [];
  for (const place of current) {
    const { averagePrice, averageTax, sales } = place.residential!;
    const prefix = multiple ? formalName(place) + " " : "";
    if (averagePrice !== null) {
      prices.push(`${prefix}$${number.format(averagePrice)} (${number.format(sales)} ${sales === 1 ? "sale" : "sales"})`);
    }
    if (averageTax !== null) taxes.push(`${prefix}$${number.format(averageTax)}`);
  }
  const [parkLabel, parkUrl] = recreation[path];
  return [
    { tag: "P", text: `Population: ${population} (2020 Census)` },
    { tag: "P", text: `Government: ${government}` },
    ...(prices.length ? [{ tag: "P", text: `Average sale price: ${prices.join(", ")} in the 2025 state report` }] : []),
    ...(taxes.length ? [{ tag: "P", text: `Average tax bill: ${taxes.join(", ")} in the 2025 state report` }] : []),
    { tag: "P", text: "Schools: Ask the district to confirm the school for your address, grade and school year." },
    source("2020 Census municipal populations (PDF)", `${censusTable}#page=${places[0].censusPage}`),
    source("NJ Division of Taxation, 2025 residential statistics (PDF)", `${residentialTable}#page=${current[0].residential!.page}`),
    source("NJ Department of Education, School Directory and data", "https://www.nj.gov/education/doedata/"),
    source(`Parks & Recreation: ${parkLabel}`, parkUrl),
    source("Transportation: NJ TRANSIT trip planner", "https://www.njtransit.com/trip-planner-to"),
  ];
}
