import fs from "node:fs";
import path from "node:path";
import { WeeklyEdition, WeeklyEditionSchema } from "./schema";

const EDITIONS_DIR = path.join(process.cwd(), "data", "editions");

export function listEditionSlugs(): string[] {
  if (!fs.existsSync(EDITIONS_DIR)) return [];
  return fs
    .readdirSync(EDITIONS_DIR)
    .filter((file) => /^\d{4}-\d{2}-\d{2}\.json$/.test(file))
    .map((file) => file.replace(/\.json$/, ""))
    .sort()
    .reverse();
}

export function getEditionBySlug(slug: string): WeeklyEdition | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slug)) return null;
  const filePath = path.join(EDITIONS_DIR, `${slug}.json`);
  if (!fs.existsSync(filePath)) return null;
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return WeeklyEditionSchema.parse(raw);
}

export function getLatestEdition(): WeeklyEdition | null {
  const slugs = listEditionSlugs();
  if (slugs.length === 0) return null;
  return getEditionBySlug(slugs[0]);
}
