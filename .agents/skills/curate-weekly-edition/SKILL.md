---
name: curate-weekly-edition
description: Run the weekly Sunday NYC tech & AI event curation pipeline using Luma's official MCP, enforce strict location privacy rules, resolve venues against data/venues.json, and draft data/editions/YYYY-MM-DD.draft.json for human approval.
---

# Weekly NYC Tech Events Curation Agent

Use this skill every Sunday afternoon/evening in local Antigravity (where `luma` MCP is authenticated) to draft next week's edition of **Monday Map NYC**.

## Hard Rules (Never Violate)
1. **Official MCP only — zero scraping:** Use `luma/search_events` only. Never fetch or scrape Luma HTML pages or pull third-party host logos.
2. **Partiful links only when host-sent:** Include Partiful events only if the user explicitly provides the link in the prompt.
3. **Fail-closed location privacy:**
   - If `geo_address_info.mode === "shown"` → set `locationVisibility: "public_venue"`, keep `full_address`, and match against `data/venues.json`.
   - If `geo_address_info.mode === "obfuscated"` (or missing) → set `locationVisibility: "hidden_until_approved"`, store `sublocality` as `neighborhood`, **omit `address`, `lat`, and `lng`**, and set `includeOnCard: false`.
   - **Strip `guest_info`** completely—never expose the user's personal registration status.
4. **Separate price & admission:** Map `ticket_info.is_free` → `"free"` / `"paid"` (default `"unknown"` if absent), and `ticket_info.require_approval` → `"approval_required"` / `"open"`.
5. **Phone-readable card picks:** Select **8–12** high-signal `public_venue` events (`includeOnCard: true`) with `shortLabel` ≤ 22 characters (the UI prepends `Thu 6 PM · ` automatically). Avoid putting multiple events from the exact same venue on the PNG card unless intentional—keep all of them in the edition list so they group cleanly on the live map.

## Procedure
1. **Multi-query sweep (workaround for Luma's 10-result cap):**
   Call `luma/search_events` with `location: "New York City"` for the upcoming Monday–Sunday window across 6 targeted queries:
   - `"AI"`
   - `"startup"`
   - `"tech"`
   - `"hackathon"`
   - `"founders"`
   - `"demo day"`
   Deduplicate all entries by `api_id`.
2. **Filter & rank:**
   Keep genuine NYC AI, engineering, founder, VC, demo-day, and hackathon events. Drop generic promos, virtual-only events (`location_type !== "offline"`), and unrelated listings.
3. **Map to `WeeklyEdition` schema:**
   Write `data/editions/<MONDAY_YYYY-MM-DD>.draft.json` conforming to `src/lib/schema.ts`, matching known venues from `data/venues.json` and including a 1-line `agentRationale` per event.
4. **Resolve new venues (if any):**
   Remind the curator to run:
   - `npm run resolve-venues -- <slug>` (1 req/sec cached Nominatim lookup, sets `needsPinConfirmation: true`)
   - `npm run validate-edition -- <slug>`
5. **Stop for Sunday-night human approval:**
   Present a concise summary table of the drafted events, highlight any `needsPinConfirmation: true` venues, and wait for the curator's factual accuracy check, local drag-nudge (`/w/<slug>/card?curator=1`), and Playwright PNG export (`npm run export-card -- <slug>`).
