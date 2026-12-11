import fs from "node:fs";
import path from "node:path";
import { Venue, VenueSchema, WeeklyEditionSchema } from "../src/lib/schema";

const VENUES_PATH = path.join(process.cwd(), "data", "venues.json");
const CACHE_PATH = path.join(process.cwd(), "data", "nominatim-cache.json");

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

async function geocodeNominatim(
  address: string,
  cache: Record<string, { lat: number; lng: number; displayName: string }>
): Promise<{ lat: number; lng: number; displayName: string } | null> {
  const key = address.trim().toLowerCase();
  if (cache[key]) return cache[key];

  // Respect Nominatim usage policy: max 1 req/sec + descriptive User-Agent
  await sleep(1100);
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", address);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");

  const res = await fetch(url.toString(), {
    headers: {
      "User-Agent": "MondayMapNYC/0.1 (weekly curated NYC tech map; contact@mondaymap.nyc)",
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    console.warn(`Nominatim HTTP ${res.status} for "${address}"`);
    return null;
  }

  const results = (await res.json()) as Array<{
    lat: string;
    lon: string;
    display_name: string;
  }>;

  if (!results.length) return null;
  const match = {
    lat: Number(results[0].lat),
    lng: Number(results[0].lon),
    displayName: results[0].display_name,
  };
  cache[key] = match;
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2) + "\n", "utf8");
  return match;
}

async function main() {
  const slug = process.argv[2];
  const confirmFlag = process.argv.includes("--confirm");
  if (!slug || !/^\d{4}-\d{2}-\d{2}$/.test(slug)) {
    console.error("Usage: npm run resolve-venues -- YYYY-MM-DD [--confirm]");
    process.exit(1);
  }

  const editionPath = path.join(process.cwd(), "data", "editions", `${slug}.json`);
  if (!fs.existsSync(editionPath)) {
    console.error(`Edition not found: ${editionPath}`);
    process.exit(1);
  }

  const venues: Venue[] = fs.existsSync(VENUES_PATH)
    ? (JSON.parse(fs.readFileSync(VENUES_PATH, "utf8")) as unknown[]).map((v) =>
        VenueSchema.parse(v)
      )
    : [];

  const cache: Record<string, { lat: number; lng: number; displayName: string }> =
    fs.existsSync(CACHE_PATH) ? JSON.parse(fs.readFileSync(CACHE_PATH, "utf8")) : {};

  const rawEdition = JSON.parse(fs.readFileSync(editionPath, "utf8"));
  const edition = WeeklyEditionSchema.parse(rawEdition);

  let updatedCount = 0;
  let newVenuesAdded = 0;

  for (const ev of edition.events) {
    // Hard privacy rule: never geocode hidden_until_approved events
    if (ev.locationVisibility !== "public_venue") continue;

    // 1. Try matching existing venues.json by venueId or normalized address
    const existing = venues.find(
      (v) =>
        (ev.venueId && v.id === ev.venueId) ||
        (ev.address && v.address.toLowerCase() === ev.address.toLowerCase())
    );

    if (existing) {
      ev.venueId = existing.id;
      ev.lat = existing.lat;
      ev.lng = existing.lng;
      ev.needsPinConfirmation = false;
      continue;
    }

    // 2. If --confirm was passed and event already has coordinates, save permanently to venues.json
    if (confirmFlag && ev.needsPinConfirmation && ev.lat !== undefined && ev.lng !== undefined && ev.address) {
      const newVenue: Venue = VenueSchema.parse({
        id: ev.venueId || slugify(ev.venueName || ev.address),
        name: ev.venueName || ev.address.split(",")[0],
        address: ev.address,
        neighborhood: ev.neighborhood || "NYC",
        lat: ev.lat,
        lng: ev.lng,
        verified: true,
        verifiedAt: new Date().toISOString().slice(0, 10),
      });
      venues.push(newVenue);
      ev.venueId = newVenue.id;
      ev.needsPinConfirmation = false;
      newVenuesAdded++;
      updatedCount++;
      console.log(`Confirmed & saved venue -> ${newVenue.id} (${newVenue.lat}, ${newVenue.lng})`);
      continue;
    }

    // 3. Otherwise look up once via cached Nominatim and flag for Sunday-night human confirmation
    if (ev.address && (ev.lat === undefined || ev.lng === undefined)) {
      console.log(`Looking up unknown venue via Nominatim (1 req/s): "${ev.address}"`);
      const geo = await geocodeNominatim(ev.address, cache);
      if (geo) {
        ev.lat = geo.lat;
        ev.lng = geo.lng;
        ev.needsPinConfirmation = true;
        updatedCount++;
        console.log(
          `  -> Found (${geo.lat}, ${geo.lng}) [needsPinConfirmation: true]. Review pin, then re-run with --confirm.`
        );
      } else {
        console.warn(`  -> No Nominatim match for "${ev.address}". Add manually to data/venues.json.`);
      }
    }
  }

  if (updatedCount > 0) {
    fs.writeFileSync(editionPath, JSON.stringify(edition, null, 2) + "\n", "utf8");
  }
  if (newVenuesAdded > 0) {
    fs.writeFileSync(VENUES_PATH, JSON.stringify(venues, null, 2) + "\n", "utf8");
  }

  const pending = edition.events.filter((e) => e.needsPinConfirmation).length;
  console.log(
    `Done. Updated ${updatedCount} event(s), saved ${newVenuesAdded} new venue(s). Pending pin confirmations: ${pending}.`
  );
}

main().catch((err) => {
  console.error("Venue resolution failed:", err);
  process.exit(1);
});
