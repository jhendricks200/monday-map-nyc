# Monday Map NYC

> **"One map you can drop into a group chat on Monday so everyone can pick a tech event for the week."**

An AI-curated weekly map of NYC tech & AI events powered by **Luma's official MCP**, **Next.js**, **MapLibre GL + OpenFreeMap**, and **Playwright** `1080×1350` static PNG card generation.

---

## Weekly Workflow (Local Antigravity → Vercel)

1. **Sunday PM — Run the AI Curation Agent:**
   In local Antigravity (with `luma` MCP connected in `~/.gemini/config/mcp_config.json`), invoke the `.agents/skills/curate-weekly-edition/SKILL.md` workflow to sweep Luma's `search_events` across 6 NYC tech queries and draft `data/editions/YYYY-MM-DD.draft.json`.
2. **Sunday Night — Review, Confirm New Venues & Eval:**
   - Verify every event's date, time, address, and privacy flag against its source page (**Primary Eval: Factual Accuracy**).
   - For Editions 1–3, save your independent picks to `data/evals/YYYY-MM-DD.human.json` first, then run:
     ```bash
     npm run eval-edition -- 2026-12-14
     ```
   - Resolve any unknown public venues (1 req/sec cached Nominatim) and confirm pins:
     ```bash
     npm run resolve-venues -- 2026-12-14
     npm run resolve-venues -- 2026-12-14 --confirm
     npm run validate-edition -- 2026-12-14
     ```
3. **Optional Local Drag-Nudge:**
   Start `npm run dev`, open `http://localhost:3000/w/2026-12-14/card?curator=1`, drag any overlapping pill, and click **Save offsets to JSON**.
4. **Export the Static `1080×1350` PNG Card:**
   ```bash
   npm run export-card -- 2026-12-14
   ```
   This saves `public/cards/2026-12-14.png` with baked-in edition URL and OpenFreeMap/OSM attribution.
5. **Monday AM — Publish:**
   Commit and push to GitHub → Vercel deploys `/w/2026-12-14` automatically. Post the PNG on LinkedIn (with the edition link in the first comment) and X.

## Pilot Stop Rule
By **Edition 3**, require at least **2 host reshares or 1 unprompted host inclusion request** (alongside repeat weekly visits/clicks in Vercel Web Analytics) — otherwise stop.
