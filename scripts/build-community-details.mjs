import { readFile, writeFile } from "node:fs/promises";

// Use the reviewed state tables. Never import the retired site narratives as live data.
const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const ledger = JSON.parse(await read("../src/content/communityImageSources.json"));
const sections = new Map(Object.entries(ledger).map(([id, entry]) => [entry.county + "/" + entry.name, id]));
const rows = (await read("../docs/community-figures.tsv")).trimEnd().split(/\r?\n/).slice(1);
const figures = {};
const censusIds = new Set();
const taxIds = new Set();

for (const row of rows) {
  const [county, title, municipality, fips, censusPage, population, code, taxPage, items, bill, sales, price] = row.split("\t");
  const id = sections.get(county + "/" + title);
  const name = municipality.match(/^(.+) (borough|township|city|town)$/);
  if (!id || !name || !/^34\d{8}$/.test(fips) || censusIds.has(fips)
    || ![population, censusPage].every((value) => /^[1-9]\d*$/.test(value))) {
    throw new Error("Invalid or duplicate Census row: " + row);
  }
  censusIds.add(fips);
  const entry = { name: name[1], government: name[2], population: Number(population), censusPage: Number(censusPage) };
  if (municipality !== "Pine Valley borough") {
    if (!/^\d{4}$/.test(code) || taxIds.has(code) || !/^[1-9]\d*$/.test(taxPage)
      || ![items, bill, sales].every((value) => /^\d+(?:\.00)?$/.test(value))
      || !/^\d+\.\d{2}$/.test(price) || Boolean(Number(price)) !== Boolean(Number(sales))
      || Boolean(Number(items)) !== Boolean(Number(bill))) {
      throw new Error("Invalid or duplicate residential statistics row: " + row);
    }
    taxIds.add(code);
    entry.residential = {
      page: Number(taxPage),
      averageTax: Number(items) ? Number(bill) : null,
      sales: Number(sales),
      averagePrice: Number(sales) ? Math.round(Number(price)) : null,
    };
  }
  (figures[id] ??= []).push(entry);
}

if (censusIds.size !== 169 || taxIds.size !== 168 || Object.keys(figures).length !== 166
  || Object.keys(ledger).some((id) => !figures[id])) {
  throw new Error("Expected 169 Census rows and 168 residential records across 166 community cards.");
}

const output = new URL("../src/content/communityFigures.json", import.meta.url);
const lines = Object.entries(figures).map(([id, entries]) => '  "' + id + '": ' + JSON.stringify(entries));
await writeFile(output, "{\n" + lines.join(",\n") + "\n}\n");
console.log("Prepared 169 Census rows and 168 residential records for 166 community cards.");
