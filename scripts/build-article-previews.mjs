import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import entries from "../src/content/seoEntries.json" with { type: "json" };

// Original editorial illustrations. No third-party photos, fonts, maps or icons.
// Rebuild the checked-in PNGs offline with node scripts/build-article-previews.mjs.
const house = `
  <path d="M68 235 178 148 288 235V350H68Z" fill="white"/>
  <path d="M68 235 178 148 288 235 310 214 178 110 46 214Z"/>
  <path d="M102 248h44v48h-44zm106 0h44v48h-44zm-52 28h43v74h-43z"/>
  <circle cx="178" cy="202" r="14" fill="var(--accent)"/>`;
const waves = [0, 33, 66, 99].map((offset) => `
  <path d="M-10 ${310 + offset}q30-20 60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0" fill="none" stroke="currentColor" stroke-width="17"/>`).join("");
const tree = `<path d="M0 0l-45 83h21l-44 77h30l-43 76h69v61h24v-61h69l-43-76h30L24 83h21Z"/>`;
const checklist = `
  <rect x="111" y="75" width="205" height="272" rx="8" fill="white" stroke="currentColor" stroke-width="12"/>
  <rect x="164" y="54" width="99" height="49" rx="8"/>
  ${[139, 209, 279].map((y) => `
    <path d="M143 ${y}l12 12 22-26" fill="none" stroke="var(--accent)" stroke-width="10"/>
    <path d="M197 ${y - 7}h88v11h-88z"/>`).join("")}`;

const art = {
  "homebuying": `
    <g transform="translate(28 0)">${house}</g>
    <path d="M0 343H420V420H0Z"/>
    <g transform="rotate(34 266 272)" fill="var(--accent)" stroke="white" stroke-width="8">
      <path d="M245 188h44v168h-81v-39h20v-27h17Z"/>
      <circle cx="267" cy="162" r="68"/>
      <circle cx="267" cy="162" r="29" fill="white" stroke="none"/>
    </g>`,
  "selling": `
    <g transform="translate(-5 100) scale(.8)">${house}</g>
    <path d="M0 354h420v66H0ZM208 70h21v309h-21ZM175 96h215v18H175Z"/>
    <path d="M267 111v48m81-48v48" stroke="currentColor" stroke-width="7"/>
    <path fill="var(--accent)" d="M243 145h130v89H243Z"/>
    <path fill="white" d="M264 166h88v10h-88zm0 23h64v10h-64z"/>`,
  "property-research": `
    <path d="M71 108l105-43 97 42 82-31v231l-85 35-98-40-101 43Z" fill="white"/>
    <path d="M175 65v236l97 41V107Z" opacity=".15"/>
    <path d="M69 222l106-43 97 38 82-29M98 96l39 99-31 135" stroke="currentColor" stroke-width="9" fill="none"/>
    <circle cx="226" cy="186" r="88" fill="var(--sky)" stroke="currentColor" stroke-width="22"/>
    <path d="M289 246l87 91" stroke="currentColor" stroke-width="34"/>
    <g transform="translate(150 82) scale(.43)">${house}</g>`,
  "inspections": `
    <g transform="translate(20 0) rotate(-9 210 210)">${checklist}</g>
    <g transform="rotate(28 93 233)">
      <path d="M74 123h40v200l-20 40-20-40Z" fill="var(--accent)"/>
      <path d="M74 137h40v17H74ZM74 319h40l-20 44Z"/>
    </g>`,
  "municipal-records": `
    <path d="M210 56 34 163h352Z"/>
    <circle cx="210" cy="116" r="23" fill="white"/>
    <path d="M210 97v20h12" stroke="var(--accent)" stroke-width="7" fill="none"/>
    <path d="M74 173h272v139H74Z" fill="white"/>
    <path d="M64 173h292v14H64zm0 129h292v14H64zM40 326h340v18H40zM0 354h420v66H0Z"/>
    ${[80, 152, 224, 296].map((x) => `<path d="M${x} 182h42v122h-42Z"/>`).join("")}`,
  "communities": `
    <g transform="translate(-45 94) scale(.72)">${house}</g>
    <g transform="translate(191 94) scale(.72)">${house}</g>
    <path d="M0 346h420v74H0Z"/>
    <path d="M210 315Q103 201 103 147a107 107 0 0 1 214 0q0 57-107 168Z" fill="var(--accent)" stroke="white" stroke-width="8"/>
    <circle cx="210" cy="147" r="44" fill="white"/>`,
  "coastal-property": `
    <path d="M178 133h64l29 176H149Z" fill="white"/>
    <path d="M170 177h80l8 52h-96Z" fill="var(--accent)"/>
    <path d="M151 130h118v14H151zm22-49h74v51h-74zm-12-8 49-36 49 36Z"/>
    <path d="M187 93h46v25h-46Z" fill="white"/>
    ${waves}`,
  "wells-septic": `
    <g transform="translate(124 66) scale(.94)">${tree}</g>
    <g transform="translate(264 27) scale(1.12)">${tree}</g>
    <path d="M0 333h420v87H0Z"/>
    <path d="M193 365a70 70 0 0 1-70-70q0-33 70-128 70 95 70 128a70 70 0 0 1-70 70Z" fill="var(--accent)" stroke="white" stroke-width="9"/>`,
  "deptford": `
    <rect x="259" y="97" width="74" height="179" rx="37" fill="white"/>
    <path d="M259 133a37 37 0 0 1 74 0Z"/>
    <path d="M86 264V161l33-41 65-26 65 26 33 41v103Z" fill="var(--accent)"/>
    <path d="M72 171l41-56 71-30 71 30 41 56" stroke="currentColor" stroke-width="15" fill="none"/>
    <path d="M138 257v-75h92v75zm32-130h28v26h-28Z" fill="white"/>
    <path d="M141 185l86 72m0-72-86 72" stroke="currentColor" stroke-width="7"/>
    <path d="M0 255h420v165H0Z"/>
    <path d="M82 260 0 370 0 310ZM161 260 92 420H39ZM238 260 267 420H207ZM307 260 420 367V420Z" fill="var(--sky)"/>`,
  "glassboro-camden": `
    <path d="M155 282 62 411M265 282l93 129M104 354h212M78 387h264" stroke="currentColor" stroke-width="20"/>
    <rect x="91" y="58" width="238" height="255" rx="63"/>
    <rect x="110" y="116" width="200" height="91" rx="14" fill="white"/>
    <path d="M204 106h12v110h-12Z"/>
    <path fill="var(--accent)" d="M91 219h238v17H91Z"/>
    <rect x="156" y="78" width="108" height="18" rx="9" fill="var(--sky)"/>
    <circle cx="142" cy="268" r="15" fill="white"/><circle cx="278" cy="268" r="15" fill="white"/>`,
  "agent": `
    <rect x="51" y="111" width="318" height="211" rx="13" fill="white" stroke="currentColor" stroke-width="10"/>
    <circle cx="144" cy="191" r="38" fill="var(--accent)"/>
    <path d="M85 284a59 47 0 0 1 118 0ZM223 175h112v15H223zm0 31h80v15h-80zm0 31h92v15h-92Z"/>`,
};

const output = new URL("../public/assets/social/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const { image, shareHeading } of entries.filter((entry) => entry.shareHeading)) {
    const name = image.split("/").pop().replace(".png", "");
    if (!art[name]) throw new Error(`Missing article illustration for ${image}`);
    const story = name === "glassboro-camden" || name === "deptford";
    await page.setContent(`<!doctype html>
      <style>
        body { margin: 0; font-family: "Helvetica Neue", Arial, sans-serif;
          color: #0b2559; background: #f8f7f0; --accent: #c35027; --sky: #c5e1eb }
        header,footer { position: absolute; left: 74px; right: 74px;
          display: flex; align-items: center; gap: 18px; font-weight: bold }
        header { top: 61px; font-size: 32px; letter-spacing: -.03em }
        footer { bottom: 58px; border-top: 3px solid; padding-top: 22px;
          justify-content: space-between; font-size: 25px; letter-spacing: -.01em }
        footer span { text-transform: uppercase; letter-spacing: .14em; font-size: 20px }
        h1 { position: absolute; top: 305px; left: 70px; margin: 0; transform: translateY(-50%);
          white-space: pre; line-height: .99; letter-spacing: -.052em; font-size: 94px }
        .illustration { position: absolute; right: 74px; top: 111px; width: 396px;
          background: var(--sky); border-radius: 50%; fill: currentColor }
      </style>
      <header><svg width="50" height="36" viewBox="0 0 50 36" fill="currentColor">
        <path d="M0 20 25 0 50 20v12L25 12 0 32Z"/><path d="M19 24h12v12H19Z"/>
      </svg>South Jersey Real Estate</header>
      <h1></h1>
      <svg class="illustration" viewBox="0 0 420 420">
        <circle cx="300" cy="118" r="76" fill="#f6c061"/>${art[name]}
      </svg>
      <footer><span>${story ? "Local story" : "Real estate guide"}</span>southjerseyreal.estate</footer>`);
    await page.evaluate((heading) => {
      const title = document.querySelector("h1");
      title.textContent = heading;
      const width = title.getBoundingClientRect().width;
      if (width > 615) title.style.fontSize = `${Math.floor(94 * 615 / width)}px`;
      if (title.getBoundingClientRect().right > 692 || title.getBoundingClientRect().bottom > 489) {
        throw new Error(`Check title fit for ${heading}`);
      }
    }, shareHeading);
    await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, output)) });
  }
} finally {
  await browser.close();
}
