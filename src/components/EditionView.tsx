"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CATEGORY_META,
  CuratedEvent,
  EventCategory,
  WeeklyEdition,
  formatLastChecked,
  formatTimeRange,
  getDayBullet,
} from "@/lib/schema";
import { groupEventsByDay, groupEventsByVenue } from "@/lib/grouping";
import { SITE_CONFIG } from "@/config/site";
import { InteractiveMap } from "./InteractiveMap";
import {
  Check,
  Clock,
  Download,
  ExternalLink,
  List,
  Lock,
  Map as MapIcon,
  MapPin,
  Share2,
  SlidersHorizontal,
} from "lucide-react";

interface EditionViewProps {
  edition: WeeklyEdition;
  isDev: boolean;
}

const ALL_CATEGORIES: Array<EventCategory | "all"> = [
  "all",
  "ai",
  "founders",
  "demo_day",
  "vc",
  "hackathon",
  "social",
];

export function EditionView({ edition, isDev }: EditionViewProps) {
  const [category, setCategory] = useState<EventCategory | "all">("all");
  const [mobileTab, setMobileTab] = useState<"map" | "list">("map");
  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const filteredEvents = useMemo(() => {
    if (category === "all") return edition.events;
    return edition.events.filter((e) => e.category === category);
  }, [edition.events, category]);

  const venueGroups = useMemo(
    () => groupEventsByVenue(filteredEvents),
    [filteredEvents]
  );

  const dayGroups = useMemo(
    () => groupEventsByDay(filteredEvents),
    [filteredEvents]
  );

  const hiddenCount = useMemo(
    () =>
      filteredEvents.filter((e) => e.locationVisibility === "hidden_until_approved")
        .length,
    [filteredEvents]
  );

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareText = `${SITE_CONFIG.fullName} (${edition.dateRangeLabel}) — Pick a NYC tech event for the week:`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${SITE_CONFIG.fullName} · ${edition.dateRangeLabel}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSelectEventFromList = (ev: CuratedEvent) => {
    if (
      ev.locationVisibility === "hidden_until_approved" ||
      ev.lat === undefined ||
      ev.lng === undefined
    ) {
      return;
    }
    const key = ev.venueId || `${ev.lat.toFixed(4)},${ev.lng.toFixed(4)}`;
    setSelectedGroupKey(key);
    setMobileTab("map");
  };

  return (
    <div className="flex h-dvh flex-col bg-[#F6F3EC] text-[#111111]">
      {/* MTA Station-Sign Header Bar */}
      <header className="shrink-0 border-b-2 border-[#111111] bg-[#111111] px-4 py-3 text-white sm:px-6">
        <div className="mb-2.5 h-[2px] w-full bg-white/90" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
              {SITE_CONFIG.fullName}
            </h1>
            <span className="bg-[#FCCC0A] px-2.5 py-0.5 text-xs font-black tracking-wide text-[#111111]">
              {edition.dateRangeLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isDev && (
              <Link
                href={`/w/${edition.slug}/card?curator=1`}
                className="hidden items-center gap-1.5 border border-[#FF6319] bg-[#FF6319]/15 px-3 py-1.5 text-xs font-bold text-[#FF6319] transition hover:bg-[#FF6319]/25 sm:inline-flex"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Curator Card
              </Link>
            )}
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 border border-neutral-600 bg-neutral-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-neutral-800"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Link copied
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Share this week
                </>
              )}
            </button>
            <a
              href={`/cards/${edition.slug}.png`}
              download={`monday-map-nyc-${edition.slug}.png`}
              className="inline-flex items-center gap-1.5 bg-[#FCCC0A] px-3 py-1.5 text-xs font-black text-[#111111] transition hover:bg-[#ffd633]"
            >
              <Download className="h-3.5 w-3.5" />
              Download map
            </a>
          </div>
        </div>

        {/* Category Filters + Last Checked */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {ALL_CATEGORIES.map((cat) => {
              const active = category === cat;
              const label =
                cat === "all" ? `All (${edition.events.length})` : CATEGORY_META[cat].label;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setSelectedGroupKey(null);
                  }}
                  className={`px-2.5 py-1 text-xs font-bold transition ${
                    active
                      ? "bg-white text-[#111111]"
                      : "bg-neutral-900 text-neutral-300 hover:bg-neutral-800"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
            <Clock className="h-3 w-3" />
            <span>Last checked {formatLastChecked(edition.lastCheckedAt)}</span>
          </div>
        </div>
      </header>

      {/* Mobile Map / List Switcher */}
      <div className="flex shrink-0 border-b-2 border-[#111111] bg-[#EAE5DA] p-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("map")}
          className={`flex flex-1 items-center justify-center gap-1.5 py-1.5 text-xs font-extrabold transition ${
            mobileTab === "map"
              ? "bg-[#111111] text-[#FCCC0A]"
              : "text-neutral-700 hover:text-[#111111]"
          }`}
        >
          <MapIcon className="h-3.5 w-3.5" />
          Map ({venueGroups.length} venues)
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("list")}
          className={`flex flex-1 items-center justify-center gap-1.5 py-1.5 text-xs font-extrabold transition ${
            mobileTab === "list"
              ? "bg-[#111111] text-[#FCCC0A]"
              : "text-neutral-700 hover:text-[#111111]"
          }`}
        >
          <List className="h-3.5 w-3.5" />
          List ({filteredEvents.length} events)
        </button>
      </div>

      {/* Main Split Workspace */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Map Pane */}
        <section
          className={`relative flex-1 ${
            mobileTab === "map" ? "block" : "hidden lg:block"
          }`}
        >
          <InteractiveMap
            center={edition.mapViewport.center}
            zoom={edition.mapViewport.zoom}
            venueGroups={venueGroups}
            selectedGroupKey={selectedGroupKey}
            onSelectGroup={setSelectedGroupKey}
          />
        </section>

        {/* Day-Ordered Event List Pane */}
        <aside
          className={`w-full shrink-0 overflow-y-auto border-l-2 border-[#111111] bg-[#FAF8F4] lg:w-[420px] ${
            mobileTab === "list" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="sticky top-0 z-10 border-b border-neutral-300 bg-[#FAF8F4]/95 px-4 py-3 backdrop-blur">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#111111]">
                Full Week · Ordered by Day
              </h2>
              {hiddenCount > 0 && (
                <span className="text-[11px] font-semibold text-neutral-600">
                  +{hiddenCount} approval-only{" "}
                  {hiddenCount === 1 ? "location" : "locations"}
                </span>
              )}
            </div>
          </div>

          <div className="divide-y divide-neutral-300/80">
            {dayGroups.map((day) => {
              const bullet = getDayBullet(day.events[0].startAt);
              return (
                <div key={day.dayKey} className="px-4 py-4">
                  <div className="mb-3 flex items-center gap-2">
                    <span
                      style={{ backgroundColor: bullet.bg, color: bullet.fg }}
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black"
                    >
                      {bullet.code}
                    </span>
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#111111]">
                      {day.heading}
                    </h3>
                  </div>

                  <div className="space-y-3">
                    {day.events.map((ev) => {
                      const cat = CATEGORY_META[ev.category];
                      const isHidden = ev.locationVisibility === "hidden_until_approved";
                      const groupKey =
                        !isHidden && ev.lat !== undefined && ev.lng !== undefined
                          ? ev.venueId || `${ev.lat.toFixed(4)},${ev.lng.toFixed(4)}`
                          : null;
                      const isSelected = groupKey !== null && groupKey === selectedGroupKey;

                      return (
                        <article
                          key={ev.id}
                          onClick={() => handleSelectEventFromList(ev)}
                          style={isSelected ? { boxShadow: "3px 3px 0px #111111" } : undefined}
                          className={`rounded-[4px] border p-3.5 transition ${
                            isSelected
                              ? "border-2 border-[#111111] bg-white"
                              : "border-neutral-300 bg-white hover:border-[#111111]"
                          } ${isHidden ? "" : "cursor-pointer"}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-neutral-600">
                              {formatTimeRange(ev.startAt, ev.endAt)}
                            </span>
                            <span
                              className="rounded-[2px] px-2 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: cat.bg, color: cat.text }}
                            >
                              {cat.label}
                            </span>
                          </div>

                          <h4 className="mt-1 text-sm font-extrabold text-[#111111]">
                            {ev.title}
                          </h4>
                          <p className="mt-0.5 text-xs text-neutral-600">{ev.hostName}</p>

                          {/* Location Row */}
                          <div className="mt-2 flex items-start gap-1.5 text-xs">
                            {isHidden ? (
                              <>
                                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                                <span className="font-semibold text-amber-900">
                                  Location shared after approval
                                  {ev.neighborhood ? ` · ${ev.neighborhood}` : ""}
                                </span>
                              </>
                            ) : (
                              <>
                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111]" />
                                <span className="font-medium text-neutral-800">
                                  {ev.venueName}
                                  {ev.neighborhood ? ` · ${ev.neighborhood}` : ""}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Footer Badges & RSVP */}
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="border border-neutral-300 bg-[#FAF8F4] px-2 py-0.5 font-semibold text-neutral-700">
                                {ev.price === "free"
                                  ? "Free"
                                  : ev.price === "paid"
                                    ? ev.priceLabel || "Paid"
                                    : "Price TBD"}
                              </span>
                              {ev.admission === "approval_required" && (
                                <span className="border border-neutral-300 bg-[#FAF8F4] px-2 py-0.5 font-semibold text-neutral-700">
                                  Approval req.
                                </span>
                              )}
                              {ev.admission === "invite_only" && (
                                <span className="bg-purple-100 px-2 py-0.5 font-bold text-purple-900">
                                  Invite only
                                </span>
                              )}
                            </div>

                            <a
                              href={ev.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 bg-[#111111] px-2.5 py-1 text-xs font-bold text-white hover:bg-neutral-800"
                            >
                              RSVP <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <footer className="border-t border-neutral-300 px-4 py-4 text-[11px] text-neutral-500">
            Map data: {SITE_CONFIG.mapAttribution}
          </footer>
        </aside>
      </main>
    </div>
  );
}
