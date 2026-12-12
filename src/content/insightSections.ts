export const revisedHeadings = new Map([
  ["Address disclosures as a document project", "What records should I gather before selling?"],
  ["Treat an offer as a package of terms", "What goes into an offer besides price?"],
  ["Use due diligence to test your assumptions", "What should I check after my offer is accepted?"],
  ["Choose repairs deliberately", "Which repairs are worth making before I list?"],
  ["Reconcile recurring costs with the property's condition", "What will it cost to own and maintain this home?"],
  ["Evaluate repair and credit choices on their actual terms", "Should I ask for repairs or a credit?"],
  ["Read zoning information as a prompt for questions", "What should I ask the zoning office?"],
  ["Match the ownership plan to the property's realities", "Can I rent out the home or use it seasonally?"],
  ["Treat private wells as a water-quality question", "What do the well water tests show?"],
  ["Screen land-use and environmental questions without assuming the answer", "What restrictions might affect my plans for the land?"],
]);

const originalHeadings = new Map([...revisedHeadings].map(([original, revised]) => [revised, original]));

/** Keep published guide anchors stable, including headings without ASCII letters. */
export const insightSectionId = (heading: string, index: number) => {
  const slug = (originalHeadings.get(heading) ?? heading)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || `section-${index + 1}`;
};
