import { CuratedEvent, formatDayHeading, getNycDayKey } from "./schema";

export interface VenuePinGroup {
  key: string;
  lat: number;
  lng: number;
  venueName: string;
  neighborhood?: string;
  address?: string;
  locationVisibility: "public_venue" | "neighborhood_only";
  events: CuratedEvent[];
}

/**
 * Collapses mappable events that share the same venue/coordinates into a single grouped dot.
 * Strictly excludes `hidden_until_approved` events from the map.
 */
export function groupEventsByVenue(events: CuratedEvent[]): VenuePinGroup[] {
  const groups = new Map<string, VenuePinGroup>();

  for (const ev of events) {
    if (
      ev.locationVisibility === "hidden_until_approved" ||
      ev.lat === undefined ||
      ev.lng === undefined
    ) {
      continue;
    }

    const key = ev.venueId || `${ev.lat.toFixed(4)},${ev.lng.toFixed(4)}`;
    const existing = groups.get(key);
    if (existing) {
      existing.events.push(ev);
    } else {
      groups.set(key, {
        key,
        lat: ev.lat,
        lng: ev.lng,
        venueName: ev.venueName || ev.neighborhood || "NYC Venue",
        neighborhood: ev.neighborhood,
        address: ev.address,
        locationVisibility: ev.locationVisibility,
        events: [ev],
      });
    }
  }

  for (const group of groups.values()) {
    group.events.sort(
      (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
    );
  }

  return Array.from(groups.values());
}

export interface DayGroup {
  dayKey: string;
  heading: string;
  events: CuratedEvent[];
}

export function groupEventsByDay(events: CuratedEvent[]): DayGroup[] {
  const sorted = [...events].sort(
    (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
  );
  const map = new Map<string, DayGroup>();

  for (const ev of sorted) {
    const dayKey = getNycDayKey(ev.startAt);
    const existing = map.get(dayKey);
    if (existing) {
      existing.events.push(ev);
    } else {
      map.set(dayKey, {
        dayKey,
        heading: formatDayHeading(ev.startAt),
        events: [ev],
      });
    }
  }

  return Array.from(map.values());
}
