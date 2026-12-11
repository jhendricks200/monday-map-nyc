import fs from "node:fs";
import path from "node:path";
import { WeeklyEditionSchema } from "../src/lib/schema";

interface AccuracyCheck {
  eventId: string;
  dateCorrect: boolean;
  timeCorrect: boolean;
  addressCorrect: boolean;
  privacyFlagCorrect: boolean;
  notes?: string;
}

interface HumanGoldFile {
  slug: string;
  pickedUrls: string[];
  cardUrls?: string[];
}

function normalizeUrl(url: string): string {
  try {
    const u = new URL(url.trim());
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}`.toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

function main() {
  const slug = process.argv[2];
  if (!slug || !/^\d{4}-\d{2}-\d{2}$/.test(slug)) {
    console.error("Usage: npm run eval-edition -- YYYY-MM-DD");
    process.exit(1);
  }

  const editionPath = path.join(process.cwd(), "data", "editions", `${slug}.json`);
  const accuracyPath = path.join(process.cwd(), "data", "evals", `${slug}.accuracy.json`);
  const humanPath = path.join(process.cwd(), "data", "evals", `${slug}.human.json`);

  if (!fs.existsSync(editionPath)) {
    console.error(`Edition not found: ${editionPath}`);
    process.exit(1);
  }

  const edition = WeeklyEditionSchema.parse(
    JSON.parse(fs.readFileSync(editionPath, "utf8"))
  );

  console.log(`\n=== Monday Map NYC Eval Report (${slug}) ===\n`);

  // 1. Primary Eval: Factual Accuracy
  if (fs.existsSync(accuracyPath)) {
    const checks = JSON.parse(fs.readFileSync(accuracyPath, "utf8")) as AccuracyCheck[];
    const totalFields = checks.length * 4;
    let passedFields = 0;
    let privacyViolations = 0;

    for (const c of checks) {
      if (c.dateCorrect) passedFields++;
      if (c.timeCorrect) passedFields++;
      if (c.addressCorrect) passedFields++;
      if (c.privacyFlagCorrect) passedFields++;
      else privacyViolations++;
    }

    const pct = totalFields > 0 ? ((passedFields / totalFields) * 100).toFixed(1) : "0.0";
    console.log(`1. PRIMARY EVAL — Factual Accuracy (n=${checks.length} events, ${totalFields} fields)`);
    console.log(`   Field accuracy:     ${passedFields}/${totalFields} (${pct}%)`);
    console.log(`   Privacy violations: ${privacyViolations} (target: 0)\n`);
  } else {
    console.log(`1. PRIMARY EVAL — Factual Accuracy`);
    console.log(`   No audit file yet. Create ${path.relative(process.cwd(), accuracyPath)} during Sunday review.\n`);
  }

  // 2. Secondary Eval: Human-vs-Agent Curation Overlap (with sample size)
  if (fs.existsSync(humanPath)) {
    const human = JSON.parse(fs.readFileSync(humanPath, "utf8")) as HumanGoldFile;
    const humanSet = new Set(human.pickedUrls.map(normalizeUrl));
    const agentSet = new Set(edition.events.map((e) => normalizeUrl(e.sourceUrl)));

    let overlap = 0;
    for (const url of agentSet) {
      if (humanSet.has(url)) overlap++;
    }

    const precision = agentSet.size > 0 ? ((overlap / agentSet.size) * 100).toFixed(1) : "0.0";
    const recall = humanSet.size > 0 ? ((overlap / humanSet.size) * 100).toFixed(1) : "0.0";

    console.log(`2. SECONDARY EVAL — Curation Overlap`);
    console.log(
      `   Full week overlap:  ${overlap}/${agentSet.size} agent picks matched ${humanSet.size} human picks (precision ${precision}%, recall ${recall}%)`
    );

    if (human.cardUrls && human.cardUrls.length > 0) {
      const humanCardSet = new Set(human.cardUrls.map(normalizeUrl));
      const agentCardSet = new Set(
        edition.events.filter((e) => e.includeOnCard).map((e) => normalizeUrl(e.sourceUrl))
      );
      let cardOverlap = 0;
      for (const url of agentCardSet) {
        if (humanCardSet.has(url)) cardOverlap++;
      }
      console.log(
        `   Card picks overlap: ${cardOverlap}/${agentCardSet.size} agent card picks matched ${humanCardSet.size} human card picks\n`
      );
    }
  } else {
    console.log(`2. SECONDARY EVAL — Curation Overlap`);
    console.log(`   No human gold list yet. Save your independent picks to ${path.relative(process.cwd(), humanPath)} before reviewing the draft.\n`);
  }
}

main();
