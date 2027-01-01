import type { ContentBlock } from "./types";
import type { InsightArticleContent, InsightCard } from "./insights";

const date = "2026-12-11";
const populationDate = "2026-12-30";
export const populationStoryPath = "/insights/woolwich-swedesboro-population";
export const populationFigures = new Map([
  ["population-08085", {
    src: "/assets/insights/population-08085.png",
    alt: "Woolwich Township surrounds Swedesboro Borough. From the April 2020 estimates base to July 2025, Woolwich grew from 12,589 to 14,858 residents, up 18.0%. Swedesboro grew from 2,710 to 2,766, up 2.1%. The map shows municipal boundaries. Both use ZIP code 08085.",
  }],
  ["population-seven-counties", {
    src: "/assets/insights/population-seven-counties.png",
    alt: "Population change from April 2020 to July 2025 across seven South Jersey counties, a net gain of 48,933. Burlington +19,566 (+4.2%), Camden +12,299 (+2.3%), Gloucester +10,356 (+3.4%), Atlantic +4,116 (+1.5%), Cumberland +3,003 (+1.9%), Salem +1,457 (+2.2%), Cape May −1,864 (−2.0%).",
  }],
]);
const byline = {
  author: "Arthur Pisko Jr.",
  category: "South Jersey history",
  publishedDate: date,
  reviewedDate: date,
  readingTime: "2 minute read",
};

function source(text: string, href: string, accessed = date): ContentBlock {
  return { tag: "SOURCE", text, href, accessed };
}

function related(town: string, href: string) {
  return [
    { label: "Explore " + town, href },
    { label: "Browse Guides & Local Stories", href: "/insights" },
    { label: "Get local stories in the weekly newsletter", href: "/newsletter" },
  ];
}

export const localStories: Record<string, InsightArticleContent> = {
  "/insights/pitman-grove": {
    ...byline,
    eyebrow: "Gloucester County",
    title: "Why Pitman Grove Is Shaped Like a Wheel",
    summary: "Twelve narrow streets lead to a single spot in Pitman Grove. A map of the neighborhood makes a lot more sense once you know what stood in the middle.",
    notice: "Open the historic map under Sources and look in the upper right. Pick a street on the edge of the square and trace it inward.",
    sections: [
      {
        heading: "A meeting place in the middle",
        paragraphs: [
          "On Joseph B. Livezey’s map, the blocks around the Grove look much like the ones you’d find in any number of South Jersey towns. Then the lines start to turn. Inside the square bounded by North, East, South and West avenues, lots fan out around a circle.",
          "In 1871, Methodist ministers chose a shady grove outside Glassboro for a summer camp meeting. They put a tabernacle at the center and laid out twelve streets like spokes. Whichever street you stayed on, you could follow it straight to the gathering place. The meeting took its name from the Rev. Charles Pitman.",
        ],
        checklist: [],
      },
      {
        heading: "From tents to front porches",
        paragraphs: [
          "The first campers pitched more than 600 tents. Within two years, people were building summer cottages. By 1886 there were a hundred. Look up at the older cottages and you may spot a feature the borough’s preservation commission calls out. The second-floor front room extends over the porch.",
          "People began staying through the winter. A small business district grew up along what’s now Broadway, and Pitman became a borough in 1905. The street plan still gives away the original purpose of the place. You can find the center of the camp meeting without reading a single street name.",
        ],
        checklist: [],
      },
    ],
    sources: [
      source("Joseph B. Livezey’s map of Pitman Grove, Historic American Buildings Survey", "https://commons.wikimedia.org/wiki/File:Historic_American_Buildings_Survey_MAP_OF_AREA_-_SURVEYED_AND_PLOTTED_BY_JOSEPH_B._LIVEZEY_%28no_date%29_-_Pitman_Grove_Camp_Meeting%2C_North%2C_South%2C_East%2C_and_West_Avenues%2C_Pitman%2C_HABS_NJ%2C8-PIT%2C1-21.tif"),
      source("Pitman Historic Preservation Commission, history of the Grove and its cottages, page 3", "https://cms5.revize.com/revize/pitman/Historic%20guidelines.pdf#page=3"),
      source("A view down one of the Grove’s streets, photographed by Smallbones", "https://commons.wikimedia.org/wiki/File:Pitman_Grove_Street.JPG"),
    ],
    relatedLinks: related("Pitman", "/gloucester-county#pitman"),
  },
  "/insights/paulsboro-lighthouse": {
    ...byline,
    eyebrow: "Gloucester County",
    title: "Why Paulsboro Has a Lighthouse",
    summary: "A black steel lighthouse stands next to the sports fields on Second Street in Paulsboro. To understand why it’s there, picture the view from a ship on the Delaware River.",
    notice: "The borough’s historic tour lists the lighthouse as stop 12, at 70 Second Street. The old Coast Guard photo below shows the buildings that once stood beside it.",
    sections: [
      {
        heading: "One light behind another",
        paragraphs: [
          "From the sidelines of a ball field, the Tinicum Rear Range Lighthouse looks a long way from the water. That distance was part of the design. The tower stood five-eighths of a mile behind its original partner, a lower light near the riverbank.",
          "A pilot heading upriver could look toward the two lights. When the higher light appeared directly above the lower one, the ship was lined up with that stretch of the channel. A shift to either side made the lights appear to separate. From Second Street you’re looking at just half of that arrangement.",
        ],
        checklist: [],
      },
      {
        heading: "New Year’s Eve in 1880",
        paragraphs: [
          "The borough dates the first lighting to the evening of December 31, 1880. Benjamin Hannold was the first keeper. For decades, the light ran on oil. Electricity came to the tower in 1917.",
          "Look closely at the old photo and you can see a narrow cylinder running up the middle of the open steel frame. That’s where the spiral staircase goes. The borough counts 112 steps from the little pavilion at the bottom of the 85-foot tower to the lantern room.",
        ],
        checklist: [],
      },
    ],
    sources: [
      source("Historic Coast Guard photograph of the tower and surrounding buildings", "https://commons.wikimedia.org/wiki/File:Tinicum_island_rear_light.JPG"),
      source("Borough of Paulsboro historic tour, stop 12 and the first lighting", "https://paulsboronj.org/historic-tour/"),
      source("Lighthouse Friends, the two Tinicum lights and their location along the river", "https://www.lighthousefriends.com/light.asp?ID=373"),
      source("Princeton Magazine, how a pair of range lights works", "https://www.princetonmagazine.com/towering-lighthouses-harbor-the-history-of-maritime-new-jersey/"),
    ],
    relatedLinks: related("Paulsboro", "/gloucester-county#paulsboro"),
  },
  "/insights/patco-first-ride": {
    ...byline,
    eyebrow: "Camden County",
    category: "South Jersey transportation",
    title: "PATCO’s First Ride From Lindenwold to Camden",
    summary: "If you’d boarded a PATCO train at Lindenwold on opening day, your ride would have ended in Camden. The first trip across the river was still six weeks away.",
    notice: "In the January 4, 1969 photo under Sources, look just above the front window of the silver train. You can make out car number 125.",
    sections: [
      {
        heading: "A Saturday at Lindenwold",
        paragraphs: [
          "David Wilson’s opening-day photograph catches a train with its door open under the Lindenwold sign. A smaller sign points out a detail that might seem odd at the end of the line. It reads “Eastbound Lindenwold.”",
          "On Saturday, January 4, 1969, the first PATCO Speedline train ran between Lindenwold and Camden. The Delaware River Port Authority had started building the new line in June 1964. The system opened with a single operator on each train and machines selling tickets at every station.",
        ],
        checklist: [],
      },
      {
        heading: "The part of the ride that came later",
        paragraphs: [
          "The rails across the Benjamin Franklin Bridge were already there. The Bridge Line had carried passengers between Camden and Philadelphia for decades. On February 15, 1969, PATCO began using those tracks to take riders all the way into Center City.",
          "Those two Saturdays explain why you’ll see two dates in accounts of PATCO’s opening. January 4 marks the first ride in South Jersey. February 15 marks the day a rider could board in Lindenwold and stay on the train into Philadelphia.",
        ],
        checklist: [],
      },
    ],
    sources: [
      source("David Wilson’s photograph at Lindenwold station on January 4, 1969", "https://commons.wikimedia.org/wiki/File:PATCO_train_at_Lindenwold_station%2C_January_1969.jpg"),
      source("Delaware River Port Authority timeline, Bridge Line and PATCO service dates", "https://www.drpa.org/about/history.html"),
    ],
    relatedLinks: related("Lindenwold", "/camden-county#lindenwold"),
  },
  "/insights/haddonfield-dinosaur": {
    ...byline,
    eyebrow: "Camden County",
    title: "Why Haddonfield Has a Dinosaur Downtown",
    summary: "Haddy stands at Kings Highway and Lantern Lane. The bones that inspired the bronze dinosaur turned up in another part of Haddonfield, in an old marl pit.",
    notice: "The Historical Society’s bulletin shows where to find the discovery site at the wooded end of Maple Avenue. See page 9 under Sources.",
    sections: [
      {
        heading: "An unusual umbrella stand",
        paragraphs: [
          "The Historical Society of Haddonfield tells a great story about a dinner at Birdwood, the home of John Estaugh Hopkins. In 1858, a visitor named William Parker Foulke noticed what the family was using as an umbrella stand. It was a large fossil bone.",
          "Foulke learned that more bones had turned up years earlier in a marl pit on the property. He got permission to dig there. The fossils he helped uncover gave the dinosaur its scientific name, Hadrosaurus foulkii. The Academy of Natural Sciences in Philadelphia still holds the original fossils.",
        ],
        checklist: [],
      },
      {
        heading: "The dinosaur that cost a dime to see",
        paragraphs: [
          "The skeleton was incomplete. Artist Benjamin Waterhouse Hawkins reconstructed the missing parts, and in 1868 the Academy put a full mount on display. The Academy describes it as the first mounted dinosaur the public could see anywhere in the world. So many people came that the museum began charging ten cents to get in.",
          "It took another 135 years for Haddy to take up a spot downtown. The Haddonfield Garden Club started the project, and sculptor John Giannotti’s bronze arrived in October 2003. To see how differently people pictured the dinosaur in 1868, compare the tail on the old mount with the one on Kings Highway.",
        ],
        checklist: [],
      },
    ],
    sources: [
      source("Photograph of the early Hadrosaurus reconstruction, published in 1904", "https://commons.wikimedia.org/wiki/File:Hadrosaurus_mount.jpg"),
      source("Historical Society of Haddonfield, the dinner at Birdwood and the marl pit", "https://haddonfieldhistory.org/about/history-of-the-town-of-haddonfield/"),
      source("Historical Society bulletin, the Maple Avenue discovery site, page 9", "https://haddonfieldhistory.org/wp-content/uploads/2024/10/FINAL_HSHBULLETIN_Nov.2024.pdf#page=9"),
      source("Academy of Natural Sciences, the fossils and the admission fee", "https://ansp.org/press-room/press-releases/2025/haddy-returns"),
      source("Haddonfield Outdoor Sculpture Trust, Haddy on Kings Highway", "https://haddonfieldsculpture.org/sculptures/haddy/"),
    ],
    relatedLinks: related("Haddonfield", "/camden-county#haddonfield"),
  },
  "/insights/camden-nipper": {
    ...byline,
    eyebrow: "Camden County",
    title: "Why There’s a Dog in a Camden Tower",
    summary: "That white dog with his head tilted toward a gramophone has a name. Nipper came to Camden by way of a painting, a record company and a Philadelphia stained-glass studio.",
    notice: "The first two links under Sources let you compare the view from the street in Camden with a close-up of one of the original windows.",
    sections: [
      {
        heading: "The dog stayed and the machine changed",
        paragraphs: [
          "In Francis Barraud’s 1898 painting, Nipper listened to an Edison machine that played cylinders. If you look closely at the glass in the museum photo, there’s a flat disc under the horn. How did the record get there?",
          "According to the Smithsonian, Barraud reworked the painting for Emile Berliner, replacing the Edison machine with a gramophone. The dog listening to “His Master’s Voice” became a trademark of the Victor Talking Machine Company, which had its headquarters in Camden.",
        ],
        checklist: [],
      },
      {
        heading: "Four windows and a trip back to South Jersey",
        paragraphs: [
          "In 1915, Nicola D’Ascenzo designed four stained-glass windows for the company’s tower. His Philadelphia studio made them. It’s hard to judge their size from the ground, but the Smithsonian’s original measures 14 feet across.",
          "All four originals survived replacement. One made a particularly roundabout trip home. Penn State kept it in storage until a museum director there read about Rowan University’s RCA museum. In 2013, Rowan welcomed that window back to South Jersey, this time in Glassboro.",
        ],
        checklist: [],
      },
    ],
    sources: [
      source("The Victor tower seen from Camden, photographed by Smallbones", "https://commons.wikimedia.org/wiki/File:RCA_Nipper_Camden_NJ_A.JPG"),
      source("Close-up of the original window at the Smithsonian, photographed by Crawdad Blues", "https://commons.wikimedia.org/wiki/File:Nipper_stained_glass_window_from_the_RCA_Victor_building%2C_Camden%2C_NJ_%28NMAH_ME.330390%29.jpg"),
      source("Smithsonian Institution, the painting, trademark and original windows", "https://www.si.edu/object/stained-glass-window-rca-nipper%3Anmah_1413940"),
      source("Rowan University, how a Nipper window came back to South Jersey", "https://today.rowan.edu/news/2013/12/rowan-universitys-rca-museum-welcomes-original-nipper-window.html"),
    ],
    relatedLinks: related("Camden", "/camden-county#camden-city"),
  },
  "/insights/glassboro-name": {
    ...byline,
    eyebrow: "Gloucester County",
    title: "How Glassboro Got Its Name",
    summary: "The clue is in the first five letters. You can still trace the glass business from the block where the Heritage Glass Museum stands to a mansion on Rowan’s campus.",
    notice: "Look for the stone on the tower at Hollybush Mansion. Glass manufacturer Thomas Whitney had his name and the year 1849 inscribed on it.",
    sections: [
      {
        heading: "Why build a glassworks in the woods?",
        paragraphs: [
          "In 1779, Solomon Stanger bought 200 acres for a glassworks. He had sand and clay nearby, along with plenty of oak to fuel the furnaces. Moving finished glass was another matter. The Heritage Glass Museum notes that the area lacked good roads and navigable streams.",
          "Thomas Heston and Thomas Carpenter later took over the business. A local story recounted by historian Robert Bole credits the town’s name to a fox hunting club dinner. Friends told Heston that the growing village deserved a name and suggested “Glassborough.” As Bole tells it, Heston agreed.",
        ],
        checklist: [],
      },
      {
        heading: "A factory block and a family home",
        paragraphs: [
          "The Heritage Glass Museum occupies part of the old Whitney Brothers Glassworks site. Picture the block between High Street, College Avenue, Main Street and Academy Street. The works covered about five acres. One order in 1885 called for 7.5 million bottles of a single kind.",
          "You can find another piece of the story at Hollybush Mansion, the home Thomas Whitney built in 1849. Decades later, 107 residents helped raise the money to buy 25 acres of the Whitney estate for a school. That’s how a glassmaker’s home ended up on the campus of Rowan University.",
        ],
        checklist: [],
      },
    ],
    sources: [
      source("Hollybush Mansion, photographed by Smallbones", "https://commons.wikimedia.org/wiki/File:Whitney_Mansion_NJ.JPG"),
      source("Heritage Glass Museum, the Stanger purchase, Whitney factory and museum site", "https://www.heritageglassmuseum.org/history"),
      source("Rowan University, Robert Bole’s account of the name Glassborough", "https://sites.rowan.edu/centennial/stories/2023/the-town-that-glass-built.html"),
      source("Rowan University, Thomas Whitney’s tower and the purchase of the estate", "https://sites.rowan.edu/hollybush/mansion.html"),
    ],
    relatedLinks: related("Glassboro", "/gloucester-county#glassboro"),
  },
  "/insights/woodbury-master-plan": {
    ...byline,
    eyebrow: "Gloucester County",
    category: "Local planning",
    title: "Where to Find Out What Woodbury Is Planning",
    summary: "Wondering what might change on Broad Street? Woodbury’s master plan lays out long-term ideas. Board records help you follow a proposal for a particular address.",
    notice: "The city links its master plan and its Planning / Zoning Board records on separate pages. Both are under Sources below.",
    sections: [
      {
        heading: "What did the city have in mind for Broad Street?",
        paragraphs: [
          "Take a walk past the clock at Broad and Cooper and look at the space between the sidewalk and traffic. What separates people on foot from passing cars? It’s the kind of small detail you can actually look up in Woodbury’s master plan.",
          "Open the city’s 2006 comprehensive plan to PDF page 29. The authors discuss how parked cars can buffer the sidewalk. Where there’s a gap, they suggest options such as planters, short posts called bollards or decorative fencing. That passage tells you what the planners recommended in 2006. It leaves open which improvements the city later funded or built.",
        ],
        checklist: [],
      },
      {
        heading: "What’s happening at a particular address?",
        paragraphs: [
          "For a storefront you pass every day, I’d start with the city’s Planning / Zoning Board page. Follow “View Most Recent Agendas and Minutes” and search the documents for the street name. If you know the applicant’s name, try that too.",
          "An agenda tells you what the board expected to hear. If you find the address, check the approved minutes for that date to see what happened. If the board carried the hearing to another meeting, follow the new date. An item on an agenda alone can’t tell you whether a project was approved or when work might start.",
        ],
        checklist: [],
      },
    ],
    sources: [
      source("Woodbury’s master plan library, including the 2019 re-examination", "https://woodbury.nj.us/1272/Woodbury-Master-Plan"),
      source("2006 comprehensive plan, the Broad Street sidewalk example on PDF page 29", "https://woodbury.nj.us/DocumentCenter/View/493/Comprehensive-Master-Plan-of-the-City-of-Woodbury---December-4-2006-PDF#page=29"),
      source("Woodbury Planning / Zoning Board, meeting agendas and minutes", "https://woodbury.nj.us/1267/Planning-Zoning-Board"),
    ],
    relatedLinks: related("Woodbury", "/gloucester-county#woodbury"),
  },
  [populationStoryPath]: {
    ...byline,
    publishedDate: populationDate,
    reviewedDate: populationDate,
    eyebrow: "Gloucester County",
    category: "South Jersey population",
    title: "How Much Did Woolwich and Swedesboro Grow?",
    summary: "Find Swedesboro on a map and trace the borough line all the way around. On the other side, in every direction, you’re in Woolwich Township.",
    notice: "The Census Bureau’s 2025 estimates compare the April 1, 2020 population base with July 1, 2025. The map shows municipal boundaries.",
    sections: [
      {
        heading: "Two towns in 08085",
        paragraphs: [
          "Both towns use 08085. A home search by ZIP code can bring up listings on either side of that line.",
          "Between April 2020 and July 2025, Woolwich gained an estimated 2,269 residents, up 18%. Swedesboro gained 56, up 2.1%. For comparison, Gloucester County as a whole grew 3.4%.",
        ],
        figure: "population-08085",
        checklist: [],
      },
      {
        heading: "Where the region grew",
        paragraphs: [
          "Across the seven South Jersey counties shown here, the estimated population rose from 1,876,418 to 1,925,351. Burlington, Camden and Gloucester accounted for 42,221 of the 48,933 additional residents.",
          "Look at Camden and Gloucester. Camden added 1,943 more people, yet Gloucester grew faster. The difference comes down to where they started. Camden County had about 523,500 residents in April 2020, compared with about 302,300 in Gloucester.",
          "The figures include births, deaths and moves. They can’t tell you how many homes sold or what a house on your street is worth.",
        ],
        figure: "population-seven-counties",
        checklist: [],
      },
      {
        heading: "Which town is the house in?",
        paragraphs: [
          "If two listings both say 08085, start with the municipality listed on each property’s tax record. You can use Gloucester County’s tax maps to look up an address, then keep the town, block and lot together when you check permit or zoning records.",
        ],
        checklist: [],
      },
    ],
    sources: [
      source("U.S. Census Bureau, New Jersey municipal estimates", "https://www.census.gov/data/tables/time-series/demo/popest/2020s-total-cities-and-towns.html", populationDate),
      source("Gloucester County, municipal tax collector directory", "https://gloucestercountynj.gov/257/Find-Your-Tax-Collector", populationDate),
      source("U.S. Census Bureau, 2025 municipal boundaries", "https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.2025.html", populationDate),
      source("U.S. Census Bureau, county population estimates and components of change", "https://www.census.gov/data/datasets/time-series/demo/popest/2020s-counties-total.html", populationDate),
      source("Gloucester County, search tax maps by address or block and lot", "https://www.gloucestercountynj.gov/279/Search-Tax-Maps", populationDate),
    ],
    relatedLinks: [
      ...related("Gloucester County", "/gloucester-county"),
      { label: "Check permits and zoning records", href: "/insights/municipal-records-permits-and-zoning" },
    ],
  },
};

export const localStoryCards: InsightCard[] = Object.entries(localStories).map(
  ([href, { category, publishedDate, reviewedDate, summary, title }]) =>
    ({ href, category, storyDate: publishedDate, reviewedDate, summary, title }),
);

// Use the reviewed town IDs so edits to a card's heading or location keep its links intact.
const storyTowns = new Map<string, string[]>([
  ["/insights/patco-first-ride", ["lindenwold", "camden-city"]],
  ["/insights/haddonfield-dinosaur", ["haddonfield"]],
  ["/insights/camden-nipper", ["camden-city"]],
  ["/insights/glassboro-name", ["glassboro"]],
  ["/insights/woodbury-master-plan", ["woodbury"]],
  [populationStoryPath, ["woolwich-township", "swedesboro"]],
]);

export const localStoriesForTown = (townId: string) =>
  localStoryCards.filter(({ href }) => storyTowns.get(href)?.includes(townId));
