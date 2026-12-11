import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { WeeklyEditionSchema } from "@/lib/schema";

/**
 * Local-only endpoint for saving curator drag-nudge pill offsets back to
 * data/editions/<slug>.json. Strictly disabled in production.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Drag-nudge saving is only available in local development mode." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      slug?: string;
      offsets?: Record<string, { dx: number; dy: number }>;
    };

    if (!body.slug || !/^\d{4}-\d{2}-\d{2}$/.test(body.slug)) {
      return NextResponse.json({ error: "Invalid edition slug." }, { status: 400 });
    }

    const filePath = path.join(process.cwd(), "data", "editions", `${body.slug}.json`);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "Edition file not found." }, { status: 404 });
    }

    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const edition = WeeklyEditionSchema.parse(raw);

    const offsets = body.offsets ?? {};
    const updatedEvents = edition.events.map((ev) => {
      const nextOffset = offsets[ev.id];
      if (nextOffset && (nextOffset.dx !== 0 || nextOffset.dy !== 0)) {
        return { ...ev, cardOffset: { dx: Math.round(nextOffset.dx), dy: Math.round(nextOffset.dy) } };
      }
      const { cardOffset: _removed, ...rest } = ev;
      void _removed;
      return rest;
    });

    const updated = WeeklyEditionSchema.parse({
      ...edition,
      events: updatedEvents,
    });

    fs.writeFileSync(filePath, JSON.stringify(updated, null, 2) + "\n", "utf8");
    return NextResponse.json({ ok: true, slug: body.slug });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save offsets" },
      { status: 500 }
    );
  }
}
