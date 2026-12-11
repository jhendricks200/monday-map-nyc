import fs from "node:fs";
import path from "node:path";
import { WeeklyEditionSchema } from "../src/lib/schema";

const slug = process.argv[2];
if (!slug || !/^\d{4}-\d{2}-\d{2}$/.test(slug)) {
  console.error("Usage: npm run validate-edition -- YYYY-MM-DD");
  process.exit(1);
}

const filePath = path.join(process.cwd(), "data", "editions", `${slug}.json`);
if (!fs.existsSync(filePath)) {
  console.error(`Edition file not found: ${filePath}`);
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
const parsed = WeeklyEditionSchema.safeParse(raw);

if (!parsed.success) {
  console.error("Schema / privacy validation FAILED:");
  for (const issue of parsed.error.issues) {
    console.error(`  - [${issue.path.join(".")}] ${issue.message}`);
  }
  process.exit(1);
}

const edition = parsed.data;
const cardCount = edition.events.filter((e) => e.includeOnCard).length;
const hiddenCount = edition.events.filter(
  (e) => e.locationVisibility === "hidden_until_approved"
).length;
const pendingPins = edition.events.filter((e) => e.needsPinConfirmation).length;

console.log(`Edition ${edition.slug} PASSED all schema & privacy checks.`);
console.log(`  Total events:   ${edition.events.length}`);
console.log(`  Card picks:     ${cardCount} (recommended: 8–12)`);
console.log(`  Hidden venues:  ${hiddenCount} (list-only, 0 coordinates)`);
console.log(`  Pending pins:   ${pendingPins}`);

if (cardCount < 8 || cardCount > 12) {
  console.warn(`  Warning: Card picks (${cardCount}) is outside the 8–12 phone-readability target.`);
}
if (pendingPins > 0) {
  console.warn(`  Warning: ${pendingPins} event(s) still need pin confirmation before publishing.`);
}
