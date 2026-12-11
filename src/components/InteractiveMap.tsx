"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { NYC_EDITORIAL_MAP_STYLE } from "@/lib/mapStyle";
import {
  CATEGORY_META,
  CuratedEvent,
  formatPillTime,
  formatTimeRange,
  getDayBullet,
} from "@/lib/schema";
import type { VenuePinGroup } from "@/lib/grouping";
import { ExternalLink, MapPin, X, Lock, Ticket } from "lucide-react";

interface InteractiveMapProps {
  center: [number, number];
  zoom: number;
  venueGroups: VenuePinGroup[];
  selectedGroupKey: string | null;
  onSelectGroup: (key: string | null) => void;
}

interface ProjectedPin {
  group: VenuePinGroup;
  x: number;
  y: number;
}

export function InteractiveMap({
  center,
  zoom,
  venueGroups,
  selectedGroupKey,
  onSelectGroup,
}: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [projected, setProjected] = useState<ProjectedPin[]>([]);

  const selectedGroup = useMemo(
    () => venueGroups.find((g) => g.key === selectedGroupKey) ?? null,
    [venueGroups, selectedGroupKey]
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: NYC_EDITORIAL_MAP_STYLE,
      center,
      zoom,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    mapRef.current = map;

    const syncPositions = () => {
      setProjected(
        venueGroups.map((group) => {
          const pt = map.project([group.lng, group.lat]);
          return { group, x: pt.x, y: pt.y };
        })
      );
    };

    map.on("load", syncPositions);
    map.on("move", syncPositions);
    map.on("resize", syncPositions);

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const sync = () => {
      setProjected(
        venueGroups.map((group) => {
          const pt = map.project([group.lng, group.lat]);
          return { group, x: pt.x, y: pt.y };
        })
      );
    };
    sync();
    map.on("move", sync);
    map.on("resize", sync);
    return () => {
      map.off("move", sync);
      map.off("resize", sync);
    };
  }, [venueGroups]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedGroup) return;
    map.easeTo({
      center: [selectedGroup.lng, selectedGroup.lat],
      duration: 450,
    });
  }, [selectedGroup]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#F6F3EC]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Interactive Transit Pin Layer */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {projected.map(({ group, x, y }) => {
          const isSelected = group.key === selectedGroupKey;
          const primaryEvent = group.events[0];
          const bullet = getDayBullet(primaryEvent.startAt);
          const count = group.events.length;

          return (
            <button
              key={group.key}
              type="button"
              onClick={() => onSelectGroup(isSelected ? null : group.key)}
              style={{
                transform: `translate(${x}px, ${y}px) translate(-50%, -50%)`,
                boxShadow: isSelected ? "3px 3px 0px #FCCC0A" : "2px 2px 0px #111111",
              }}
              className={`pointer-events-auto absolute left-0 top-0 flex items-center gap-1.5 rounded-[4px] border-2 border-[#111111] transition-transform duration-150 ${
                isSelected
                  ? "z-30 scale-105 bg-[#111111] text-white"
                  : "z-10 bg-white text-[#111111] hover:z-20 hover:scale-105"
              }`}
              title={`${group.venueName} (${count} ${count === 1 ? "event" : "events"})`}
            >
              {count > 1 ? (
                <span className="flex h-7 min-w-7 items-center justify-center px-2 text-xs font-black">
                  {count} events
                </span>
              ) : (
                <span className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold whitespace-nowrap">
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black leading-none"
                    style={{ backgroundColor: bullet.bg, color: bullet.fg }}
                  >
                    {bullet.code}
                  </span>
                  <span className={isSelected ? "text-[#FCCC0A]" : "text-neutral-500"}>
                    {formatPillTime(primaryEvent.startAt)}
                  </span>
                  <span className="max-w-[130px] truncate">{primaryEvent.shortLabel}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Venue Drawer */}
      {selectedGroup && (
        <div
          style={{ boxShadow: "6px 6px 0px #111111" }}
          className="absolute bottom-4 left-4 right-4 z-40 mx-auto max-w-md rounded-[4px] border-2 border-[#111111] bg-white p-4 text-[#111111]"
        >
          <div className="mb-3 flex items-start justify-between gap-3 border-b border-neutral-200 pb-2.5">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-600">
                <MapPin className="h-3.5 w-3.5 text-[#111111]" />
                <span>{selectedGroup.neighborhood || "NYC"}</span>
                {selectedGroup.events.length > 1 && (
                  <span className="bg-[#111111] px-2 py-0.5 text-[10px] font-black text-[#FCCC0A]">
                    {selectedGroup.events.length} EVENTS THIS WEEK
                  </span>
                )}
              </div>
              <h3 className="mt-0.5 text-sm font-extrabold text-[#111111]">
                {selectedGroup.venueName}
              </h3>
              {selectedGroup.address && (
                <p className="text-xs text-neutral-600">{selectedGroup.address}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelectGroup(null)}
              className="rounded p-1 text-neutral-500 hover:bg-neutral-100 hover:text-[#111111]"
              aria-label="Close venue details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
            {selectedGroup.events.map((ev: CuratedEvent) => {
              const cat = CATEGORY_META[ev.category];
              const bullet = getDayBullet(ev.startAt);
              return (
                <div
                  key={ev.id}
                  className="rounded-[4px] border border-neutral-300 bg-[#FAF8F4] p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#111111]">
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black"
                        style={{ backgroundColor: bullet.bg, color: bullet.fg }}
                      >
                        {bullet.code}
                      </span>
                      {bullet.label} · {formatTimeRange(ev.startAt, ev.endAt)}
                    </span>
                    <span
                      className="rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold"
                      style={{ backgroundColor: cat.bg, color: cat.text }}
                    >
                      {cat.label}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#111111]">{ev.title}</p>
                  <p className="text-xs text-neutral-600">Hosted by {ev.hostName}</p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 border border-neutral-300 bg-white px-2 py-0.5 font-semibold text-neutral-700">
                        <Ticket className="h-3 w-3 text-neutral-500" />
                        {ev.price === "free"
                          ? "Free"
                          : ev.price === "paid"
                            ? ev.priceLabel || "Paid"
                            : "Price TBD"}
                      </span>
                      {ev.admission !== "open" && (
                        <span className="inline-flex items-center gap-1 bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
                          <Lock className="h-3 w-3" />
                          {ev.admission === "approval_required"
                            ? "Approval req."
                            : "Invite only"}
                        </span>
                      )}
                    </div>
                    <a
                      href={ev.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 bg-[#111111] px-2.5 py-1 text-xs font-bold text-white transition hover:bg-neutral-800"
                    >
                      RSVP <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
