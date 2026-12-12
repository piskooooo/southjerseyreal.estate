// Public, fixed values only. Never accept a free-text subject in a URL.
export const contactTopics = new Map([
  ["sell", "Sell a home"],
  ["buy", "Buy a home"],
  ["both", "Buy and sell"],
  ["question", "Property or real estate question"],
  ["providers", "Provider directory inquiry"],
  ["advertising", "Advertising inquiry"],
]);

const topicByLink = new Map([
  ["Discuss selling a property", "sell"],
  ["Discuss your home search", "buy"],
  ["Discuss your real estate plans", "both"],
  ["Submit a Provider", "providers"],
  ["Submit Provider Information", "providers"],
  ["Contact About Advertising", "advertising"],
]);

export function inquiryHref(href: string, label: string, category?: string) {
  if (href !== "/contact") return href;
  const topic = label === "Contact Arthur"
    ? (category === "Buying" ? "buy" : "question")
    : topicByLink.get(label);
  return topic ? `/contact?topic=${topic}` : href;
}
