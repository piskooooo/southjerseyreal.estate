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

const guides = {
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
  "agent": `
    <rect x="51" y="111" width="318" height="211" rx="13" fill="white" stroke="currentColor" stroke-width="10"/>
    <circle cx="144" cy="191" r="38" fill="var(--accent)"/>
    <path d="M85 284a59 47 0 0 1 118 0ZM223 175h112v15H223zm0 31h80v15h-80zm0 31h92v15h-92Z"/>`,
};

const stories = {
  "woolwich-swedesboro-population": `
    <g transform="translate(36 172) scale(.57)">${house}</g>
    <g transform="translate(186 133) scale(.68)">${house}</g>
    <path d="M0 362h420v58H0Z"/>
    <path d="M52 63h178v75h-70l-25 28v-28H52Z" fill="white"/>
    <text x="141" y="116" font-size="46" font-weight="bold" text-anchor="middle">08085</text>`,
  "pitman-grove": `
    <circle cx="210" cy="210" r="163" stroke="currentColor" stroke-width="12" fill="none"/>
    ${Array.from({ length: 12 }, (_, i) => `
      <g transform="rotate(${30 * i} 210 210)">
        <path d="M204 48h12v104h-12Z"/>
        <g transform="rotate(15 210 210)">
          <path d="M192 102V73h36v29l-18 14Z" fill="white"/>
          <path d="M205 73h10v16h-10ZM188 101l5-7 17 13 17-13 5 7-22 17Z"/>
        </g>
      </g>`).join("")}
    <circle cx="210" cy="210" r="72"/>
    <circle cx="210" cy="210" r="59" fill="white"/>
    <path d="M157 204l53-36 53 36Zm13 8h12v32h-12zm34 0h12v32h-12zm34 0h12v32h-12Z" fill="var(--accent)"/>`,
  "paulsboro-lighthouse": `
    <path d="M193 89 0 43v86Zm34 0 193-46v86Z" fill="white"/>
    <path d="M163 65l47-29 47 29Zm9 5h76v40h-76Zm-19 43h114v15H153Z"/>
    <path d="M185 78h50v24h-50Z" fill="var(--accent)"/>
    <circle cx="210" cy="90" r="9" fill="white"/>
    <path d="M190 123h40v208h-40Z"/>
    <path d="M174 125l-62 211m134-211 62 211M156 192h108m-128 68h148" stroke="currentColor" stroke-width="12"/>
    <path d="M174 127l90 65-128 68 166 69M246 127l-90 65 128 68-166 69" stroke="currentColor" stroke-width="7" fill="none"/>
    <path d="M0 328h420v92H0Z"/>
    <path d="M88 353h123v9H88Zm147 0h70v9h-70Zm-72 26h95v9h-95Z" fill="var(--sky)"/>`,
  "patco-first-ride": `
    <path d="M152 291 54 427m214-136 98 136M87 373h246m-213-40h180" fill="none" stroke="currentColor" stroke-width="16"/>
    <rect x="89" y="60" width="242" height="252" rx="43"/>
    <rect x="101" y="72" width="218" height="213" rx="32" fill="white"/>
    <path d="M101 112h218v109H101Z" fill="var(--accent)"/>
    <rect x="169" y="87" width="82" height="198" rx="10" fill="currentColor"/>
    <rect x="180" y="98" width="60" height="179" rx="5" fill="var(--accent)"/>
    ${[111, 186, 261].map(x => `<rect x="${x}" y="125" width="48" height="78" rx="7" fill="currentColor"/>`).join("")}
    <path d="M119 138h32l-32 45Zm75 0h32l-32 45Zm75 0h32l-32 45Z" fill="var(--sky)"/>
    <circle cx="135" cy="252" r="16"/><circle cx="285" cy="252" r="16"/>
    <circle cx="135" cy="252" r="8" fill="#f6c061"/><circle cx="285" cy="252" r="8" fill="#f6c061"/>`,
  "haddonfield-dinosaur": `
    <path d="M134 196q-23 37-14 69l-32 42v17h48l-20-15 34-42 32-48Zm106 6 47 64 37 8-22-17-44-60Z" fill="var(--accent)"/>
    <path d="M16 218C82 211 112 153 177 153c48 0 58 19 94-25 12-15 28-42 55-31 17 6 23 21 49 19 19 0 16 22-3 26l-49 6c-26 8-24 43-54 66l7 65 21 16h-36l-22-63q-22 8-45 5l-15 40 27 34 22 16h-51l-34-55 12-48C104 217 55 231 16 218Z"/>
    <path d="M95 206q107-78 154-18-74-18-154 18Z" fill="var(--accent)"/>
    <circle cx="318" cy="114" r="6" fill="white"/>
    <path d="M0 327h420v93H0Z"/>`,
  "camden-nipper": `
    <path d="M294 168c72 80-7 72-60 72l-29 35" stroke="currentColor" stroke-width="17" fill="none"/>
    <path d="M178 47q30 70 129 112l-23 45q-85-48-186 16Z" fill="var(--accent)"/>
    <ellipse cx="138" cy="133" rx="56" ry="99" transform="rotate(25 138 133)" stroke="white" stroke-width="9"/>
    <path d="M107 173q-14-55 44-95-31 38-44 95Z" fill="var(--sky)"/>
    <ellipse cx="193" cy="285" rx="101" ry="12"/>
    <path d="M273 317h59v-38h34" stroke="currentColor" stroke-linecap="round" stroke-width="13" fill="none"/>
    <path d="M73 288h242v16H73Zm10 58h222v14H83Z"/>
    <path d="M93 304h202v42H93Z" fill="var(--accent)"/>
    <path d="M163 320h62v10h-62Z" fill="white"/>`,
  "glassboro-name": `
    <path d="M0 340h420v80H0Z"/>
    <path d="M77 137h42v37q0 15 21 36v130H56V210q21-21 21-36Zm-6-23h54v16H71Z" fill="white"/>
    <path d="M70 220h12v95H70Z" fill="var(--sky)"/>
    <path d="M182 90h44v62c0 32 33 25 33 70v118H149V222c0-45 33-38 33-70Zm-7-27h58v20h-58Z"/>
    <path d="M203 187q-31 21-31 41v82" stroke="white" stroke-width="11" fill="none"/>
    <path d="M298 192h39v34c48 23 38 114 4 114h-47c-34 0-44-91 4-114Zm-6-24h51v17h-51Z" fill="var(--accent)"/>
    <path d="M307 246q-24 15-17 49" stroke="white" stroke-linecap="round" stroke-width="10" fill="none"/>`,
  "woodbury-master-plan": `
    <path d="M68 170l87-31 97 31 92-31v171l-92 31-97-31-87 31Z" fill="white"/>
    <path d="M155 139v171l97 31V170Z" opacity=".15"/>
    <path d="M68 248l87-31 97 31 92-31M95 161l34 65-21 101M171 222l27 102M305 230l22 84" stroke="var(--accent)" stroke-width="10" fill="none"/>
    <path d="M209 179h26v170h-26Zm-18 157h62v21h-62Zm-13 21h88v15h-88Z"/>
    <circle cx="222" cy="132" r="90"/>
    <circle cx="222" cy="132" r="73" fill="white"/>
    ${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 222 132)" d="M219 68h6v12h-6Z"/>`).join("")}
    <path d="M193 115l29 17 35-23" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round"/>
    <circle cx="222" cy="132" r="10" fill="var(--accent)"/>`,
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
};

const output = new URL("../public/assets/social/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const { image, shareHeading } of entries.filter((entry) => entry.shareHeading)) {
    const name = image.split("/").pop().replace(".png", "");
    const story = Object.hasOwn(stories, name);
    const illustration = story ? stories[name] : guides[name];
    if (!illustration) throw new Error(`Missing article illustration for ${image}`);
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
        <circle cx="300" cy="118" r="76" fill="#f6c061"/>${illustration}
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
