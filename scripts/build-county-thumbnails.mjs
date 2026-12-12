import { chromium } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import entries from "../src/content/seoEntries.json" with { type: "json" };

// Derive the small directory maps offline. Keep the originals for sharing.
const assets = new URL("../public/assets/", import.meta.url);
await mkdir(new URL("responsive/", assets), { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const entry of entries.filter(({ path }) => path.endsWith("-county"))) {
    const source = await readFile(new URL(`../public${entry.image}`, import.meta.url), "base64");
    const variants = await page.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/webp;base64,${base64}`;
      await image.decode();
      return [64, 128, 256].map((width) => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = Math.round(width * image.naturalHeight / image.naturalWidth);
        const context = canvas.getContext("2d");
        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, width, canvas.height);
        const quality = width === 256 ? 0.63 : 0.8;
        return { width, data: canvas.toDataURL("image/webp", quality).split(",")[1] };
      });
    }, source);
    for (const { width, data } of variants) {
      await writeFile(new URL(`responsive${entry.path}-map-${width}.webp`, assets), data, "base64");
    }
  }
} finally {
  await browser.close();
}
