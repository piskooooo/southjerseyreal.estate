// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { compliance } from "./compliance";
import { renderLatestStories, renderStaticPage } from "./prerenderPages";
import { seedPublicSiteContent, type ManagedPageDocument } from "./siteEditor";

const pages = seedPublicSiteContent().pages;
const seed = (path: string) => structuredClone(pages.get(path)!);
const parse = (value: ManagedPageDocument) => {
  const main = document.createElement("main");
  main.innerHTML = renderStaticPage(value);
  expect(main.querySelectorAll("h1")).toHaveLength(1);
  return main;
};

describe("public content before JavaScript", () => {
  it("includes published stories and respects removed cards on the home page", () => {
    const entries = seed("/insights").insightIndex!.articles;
    const deptford = entries.find(({ href }) => href === "/insights/before-deptford-mall")!;
    const main = document.createElement("main");
    main.innerHTML = renderLatestStories([{ ...deptford, title: "Edited local story" }]);
    expect(main.querySelector(`a[href="${deptford.href}"]`)?.textContent).toContain("Edited local story");
    expect(renderLatestStories([])).toBe("");
  });

  it("renders all FAQ answers in native disclosures, including edits and omissions", () => {
    const value = seed("/faq");
    const { panels } = value.resourcePage!;
    const removed = panels.shift()!;
    panels.at(-1)!.blocks.push({ tag: "P", text: "Updated answer <script>bad()</script>." });
    const main = parse(value);
    expect(main.querySelectorAll("details > summary")).toHaveLength(panels.length);
    expect(main.querySelector("script")).toBeNull();
    expect(main.textContent).not.toContain(removed.title);
    for (const panel of panels) {
      const details = main.querySelector(`details[id="${panel.id}"]`);
      expect(details?.querySelector("summary")?.textContent).toContain(panel.title);
      for (const block of panel.blocks) expect(details?.textContent).toContain(block.text);
    }
  });

  it.each(["/privacy-policy", "/disclaimer", "/terms-of-service"])("includes every accepted block on %s", (path) => {
    const value = seed(path);
    value.page.sections[0].blocks.push({ tag: "P", text: "Updated policy copy." });
    const main = parse(value);
    for (const section of value.page.sections) {
      for (const block of section.blocks) expect(main.textContent).toContain(block.text);
    }
  });

  it("provides real contact links when the protected form is unavailable", () => {
    const main = parse(seed("/contact"));
    expect(main.querySelector('a[href^="tel:"]')?.textContent).toContain(compliance.agentPhone);
    expect(main.querySelector(`a[href="mailto:${compliance.agentEmail}"]`)).toBeTruthy();
    expect(main.textContent).toContain("JavaScript");
    expect(main.querySelector("form, input, button")).toBeNull();
  });

  it("explains newsletter signup and respects the published sample visibility", () => {
    const value = seed("/newsletter");
    const sample = value.newsletter!.sample!;
    const main = parse(value);
    expect(main.textContent).toContain(sample.paragraphs[0]);
    expect(main.textContent).toContain("JavaScript");
    expect(main.querySelector('a[href="/contact"]')).toBeTruthy();
    expect(main.querySelector("form, input, button")).toBeNull();
    sample.visible = false;
    expect(parse(value).textContent).not.toContain(sample.paragraphs[0]);
  });
});
