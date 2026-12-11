"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { NYC_EDITORIAL_MAP_STYLE } from "@/lib/mapStyle";
import { computePillLayout, PlacedPill } from "@/lib/layout";
import {
  CuratedEvent,
  DAY_BULLET_META,
  WeeklyEdition,
  formatPillTime,
  getDayBullet,
} from "@/lib/schema";
import { SITE_CONFIG } from "@/config/site";

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1350;
const TAG_HEIGHT = 50;

interface CardCanvasProps {
  edition: WeeklyEdition;
  curatorMode: boolean;
}

function estimateTagWidth(timeStr: string, shortLabel: string, extraCount: number): number {
  const charCount = timeStr.length + shortLabel.length;
  const extraPx = extraCount > 0 ? 44 : 0;
  return Math.max(220, Math.min(365, Math.round(charCount * 9.5 + 88 + extraPx)));
}

const LEGEND_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function CardCanvas({ edition, curatorMode }: CardCanvasProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  // Card events: strictly public/neighborhood events marked includeOnCard
  const cardEvents = useMemo(
    () =>
      edition.events.filter(
        (ev) =>
          ev.includeOnCard &&
          ev.locationVisibility !== "hidden_until_approved" &&
          ev.lat !== undefined &&
          ev.lng !== undefined
      ),
    [edition.events]
  );

  // Count how many total events exist at each venue so we can show "+4" on multi-event venues
  const venueTotalCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of edition.events) {
      if (ev.locationVisibility === "hidden_until_approved" || !ev.lat || !ev.lng) continue;
      const key = ev.venueId || `${ev.lat.toFixed(4)},${ev.lng.toFixed(4)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [edition.events]);

  // Local drag-nudge offsets keyed by event id
  const [offsets, setOffsets] = useState<Record<string, { dx: number; dy: number }>>(() => {
    const init: Record<string, { dx: number; dy: number }> = {};
    for (const ev of edition.events) {
      if (ev.cardOffset) {
        init[ev.id] = { ...ev.cardOffset };
      }
    }
    return init;
  });

  const [anchors, setAnchors] = useState<
    Array<{ id: string; anchorX: number; anchorY: number; width: number; height: number }>
  >([]);

  const syncAnchors = useCallback(
    (map: maplibregl.Map) => {
      const next = cardEvents.map((ev) => {
        const pt = map.project([ev.lng!, ev.lat!]);
        const key = ev.venueId || `${ev.lat!.toFixed(4)},${ev.lng!.toFixed(4)}`;
        const extraCount = Math.max(0, (venueTotalCounts.get(key) ?? 1) - 1);
        const timeStr = formatPillTime(ev.startAt);
        return {
          id: ev.id,
          anchorX: pt.x,
          anchorY: pt.y,
          width: estimateTagWidth(timeStr, ev.shortLabel, extraCount),
          height: TAG_HEIGHT,
        };
      });
      setAnchors(next);
    },
    [cardEvents, venueTotalCounts]
  );

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: NYC_EDITORIAL_MAP_STYLE,
      center: edition.mapViewport.center,
      zoom: edition.mapViewport.zoom,
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
    });

    mapRef.current = map;

    map.on("load", () => {
      syncAnchors(map);
    });

    map.on("idle", () => {
      syncAnchors(map);
      setMapReady(true);
    });

    const fallbackTimer = setTimeout(() => {
      syncAnchors(map);
      setMapReady(true);
    }, 6000);

    return () => {
      clearTimeout(fallbackTimer);
      map.remove();
      mapRef.current = null;
    };
  }, [edition.mapViewport.center, edition.mapViewport.zoom, syncAnchors]);

  const placedPills: PlacedPill[] = useMemo(() => {
    return computePillLayout(
      anchors.map((a) => ({ ...a, offset: offsets[a.id] })),
      {
        viewportWidth: CARD_WIDTH,
        viewportHeight: CARD_HEIGHT,
        topSafeMargin: 215,
        bottomSafeMargin: 105,
        sideMargin: 28,
        verticalGap: 18,
        horizontalClearance: 36,
      }
    );
  }, [anchors, offsets]);

  const eventById = useMemo(() => {
    const map = new Map<string, CuratedEvent>();
    for (const ev of cardEvents) map.set(ev.id, ev);
    return map;
  }, [cardEvents]);

  // Drag-nudge handler (local curator mode only)
  const dragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origDx: number;
    origDy: number;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent, id: string) => {
    if (!curatorMode) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const current = offsets[id] ?? { dx: 0, dy: 0 };
    dragRef.current = {
      id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origDx: current.dx,
      origDy: current.dy,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!curatorMode || !dragRef.current) return;
    const { id, startClientX, startClientY, origDx, origDy } = dragRef.current;
    const dx = Math.round(origDx + (e.clientX - startClientX));
    const dy = Math.round(origDy + (e.clientY - startClientY));
    setOffsets((prev) => ({ ...prev, [id]: { dx, dy } }));
    setSaveState("idle");
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSaveOffsets = async () => {
    setSaveState("saving");
    try {
      const res = await fetch("/api/dev/save-offsets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: edition.slug, offsets }),
      });
      if (!res.ok) throw new Error("Save failed");
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  };

  return (
    <div className={curatorMode ? "min-h-screen bg-[#1B1B1B] p-6" : "m-0 p-0 bg-[#F6F3EC]"}>
      {/* Curator-Only Floating Toolbar (never appears in Playwright PNG capture) */}
      {curatorMode && (
        <div className="mb-4 flex w-[1080px] items-center justify-between border-2 border-[#111111] bg-white px-4 py-3 text-sm text-[#111111]">
          <div>
            <span className="font-extrabold uppercase tracking-wide">Local Curator Mode</span>
            <span className="ml-2 text-xs text-neutral-600">
              Drag any ticket tag to adjust its position. Offsets save locally to{" "}
              <code className="font-mono text-[#111111]">data/editions/{edition.slug}.json</code>.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOffsets({});
                setSaveState("idle");
              }}
              className="border border-neutral-400 px-3 py-1.5 text-xs font-bold text-neutral-800 hover:bg-neutral-100"
            >
              Reset offsets
            </button>
            <button
              type="button"
              onClick={handleSaveOffsets}
              disabled={saveState === "saving"}
              className="bg-[#111111] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-neutral-800 disabled:opacity-60"
            >
              {saveState === "saving"
                ? "Saving..."
                : saveState === "saved"
                  ? "Saved to JSON ✓"
                  : saveState === "error"
                    ? "Save failed"
                    : "Save offsets to JSON"}
            </button>
          </div>
        </div>
      )}

      {/* Fixed 1080×1350 Export Card Root */}
      <div
        data-card-root="true"
        data-map-ready={mapReady ? "true" : "false"}
        style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}
        className="relative overflow-hidden bg-[#F6F3EC] select-none"
      >
        {/* Base MapLibre Canvas */}
        <div ref={mapContainerRef} className="absolute inset-0 h-full w-full" />

        {/* Top NYC MTA Station-Sign Header */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 bg-[#111111] px-9 pb-5 pt-6 text-white shadow-lg">
          {/* Iconic Vignelli top white rule */}
          <div className="mb-4 h-[2.5px] w-full bg-white" />

          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 className="text-[54px] font-extrabold leading-[0.98] tracking-[-0.03em] text-white">
                {SITE_CONFIG.fullName}
              </h1>
              <p className="mt-1.5 text-[16px] font-semibold tracking-[0.04em] text-neutral-300">
                WEEKLY TECH &amp; AI EVENTS · DROP IN THE GROUP CHAT
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <div className="bg-[#FCCC0A] px-4 py-1.5 text-[19px] font-black tracking-[0.06em] text-[#111111]">
                {edition.dateRangeLabel}
              </div>
              {/* Subway-bullet day legend */}
              <div className="flex items-center gap-2">
                {LEGEND_DAYS.map((day) => {
                  const meta = DAY_BULLET_META[day];
                  return (
                    <div key={day} className="flex items-center gap-1">
                      <span
                        style={{ backgroundColor: meta.bg, color: meta.fg }}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black leading-none"
                      >
                        {meta.code}
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                        {meta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </header>

        {/* SVG Leader Lines & Subway Express-Stop Dots */}
        <svg
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          viewBox={`0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`}
          className="pointer-events-none absolute inset-0 z-10"
        >
          {placedPills.map((pill) => (
            <g key={pill.id}>
              {/* Paper-tone halo so leader line reads crisply over streets and water */}
              <line
                x1={pill.anchorX}
                y1={pill.anchorY}
                x2={pill.attachX}
                y2={pill.attachY}
                stroke="#F6F3EC"
                strokeWidth={5}
                strokeLinecap="square"
              />
              {/* Crisp jet-black transit line */}
              <line
                x1={pill.anchorX}
                y1={pill.anchorY}
                x2={pill.attachX}
                y2={pill.attachY}
                stroke="#111111"
                strokeWidth={2.2}
                strokeLinecap="square"
              />
              {/* Iconic white-center / black-ring express station dot */}
              <circle
                cx={pill.anchorX}
                cy={pill.anchorY}
                r={7}
                fill="#FFFFFF"
                stroke="#111111"
                strokeWidth={3}
              />
            </g>
          ))}
        </svg>

        {/* Crisp Ticket-Style Event Tags */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {placedPills.map((pill) => {
            const ev = eventById.get(pill.id);
            if (!ev) return null;
            const dayBullet = getDayBullet(ev.startAt);
            const timeStr = formatPillTime(ev.startAt);
            const key = ev.venueId || `${ev.lat!.toFixed(4)},${ev.lng!.toFixed(4)}`;
            const extraCount = Math.max(0, (venueTotalCounts.get(key) ?? 1) - 1);

            return (
              <div
                key={pill.id}
                onPointerDown={(e) => handlePointerDown(e, pill.id)}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                style={{
                  left: pill.x,
                  top: pill.y,
                  width: pill.width,
                  height: pill.height,
                  boxShadow: "4px 4px 0px #111111",
                }}
                className={`absolute flex items-center gap-2.5 rounded-[4px] border-2 border-[#111111] bg-white px-3 text-[#111111] ${
                  curatorMode
                    ? "pointer-events-auto cursor-grab active:cursor-grabbing ring-2 ring-[#FF6319]"
                    : "pointer-events-none"
                }`}
              >
                {/* Subway-line day bullet */}
                <span
                  style={{ backgroundColor: dayBullet.bg, color: dayBullet.fg }}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-black leading-none"
                >
                  {dayBullet.code}
                </span>

                <span className="shrink-0 text-[14.5px] font-extrabold tracking-[-0.01em] text-neutral-500">
                  {timeStr}
                </span>
                <span className="font-bold text-neutral-300">|</span>
                <span className="truncate text-[15.5px] font-extrabold tracking-[-0.02em] text-[#111111]">
                  {ev.shortLabel}
                </span>

                {extraCount > 0 && (
                  <span className="ml-auto shrink-0 rounded-[2px] bg-[#111111] px-1.5 py-0.5 text-[12px] font-black text-[#FCCC0A]">
                    +{extraCount}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Transit Sign Footer (Baked Into PNG) */}
        <footer className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between border-t-2 border-white/25 bg-[#111111] px-9 py-5 text-white">
          <div className="flex items-center gap-3.5">
            <span className="bg-[#FCCC0A] px-3 py-1 text-[15px] font-black tracking-tight text-[#111111]">
              {edition.shortUrl}
            </span>
            <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-neutral-300">
              Public venues · Full list + RSVPs online
            </span>
          </div>
          <div className="text-[12px] font-medium text-neutral-400">
            {SITE_CONFIG.mapAttribution}
          </div>
        </footer>
      </div>
    </div>
  );
}
