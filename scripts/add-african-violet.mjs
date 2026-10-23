// Adds (or updates) African violet in the app's plant catalog.
//   node scripts/add-african-violet.mjs
// Run from the Expo project root. Safe to run twice.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const FILE = "src/data/plants.json";
const entry = JSON.parse(readFileSync(join(here, "african-violet.entry.json"), "utf8"));

const plants = JSON.parse(readFileSync(FILE, "utf8"));
const i = plants.findIndex((p) => p.species.toLowerCase() === entry.species.toLowerCase());
if (i >= 0) plants[i] = entry;
else plants.push(entry);
writeFileSync(FILE, JSON.stringify(plants, null, 2));
console.log(`${i >= 0 ? "Updated" : "Added"} ${entry.common_name}. Catalog now has ${plants.length} plants.`);
