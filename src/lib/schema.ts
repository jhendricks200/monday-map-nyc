import { z } from "zod";

export const PriceTypeSchema = z.enum(["unknown", "free", "paid"]);
export const AdmissionTypeSchema = z.enum(["open", "approval_required", "invite_only"]);
export const LocationVisibilitySchema = z.enum([
  "public_venue",
  "neighborhood_only",
  "hidden_until_approved",
]);
export const EventCategorySchema = z.enum([
  "ai",
  "founders",
  "vc",
  "demo_day",
  "social",
  "hackathon",
]);
export const SourcePlatformSchema = z.enum(["luma", "partiful", "other"]);

export const CuratedEventSchema = z
  .object({
    id: z.string().min(1),
    lumaApiId: z.string().optional(),
    title: z.string().min(1),
    shortLabel: z.string().min(1).max(26),
    hostName: z.string().min(1),
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }).optional(),
    category: EventCategorySchema,
    price: PriceTypeSchema.default("unknown"),
    priceLabel: z.string().optional(),
    admission: AdmissionTypeSchema,
    sourceUrl: z.string().url(),
    sourcePlatform: SourcePlatformSchema.default("luma"),

    locationVisibility: LocationVisibilitySchema,
    venueId: z.string().optional(),
    venueName: z.string().optional(),
    address: z.string().optional(),
    neighborhood: z.string().optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    needsPinConfirmation: z.boolean().optional(),

    includeOnCard: z.boolean().default(false),
    cardOffset: z
      .object({
        dx: z.number(),
        dy: z.number(),
      })
      .optional(),
    agentRationale: z.string().optional(),
  })
  .superRefine((event, ctx) => {
    // Hard privacy invariant: NEVER plot coordinates or expose street address when hidden_until_approved
    if (event.locationVisibility === "hidden_until_approved") {
      if (event.lat !== undefined || event.lng !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Privacy violation on "${event.id}": hidden_until_approved event must NOT have lat/lng coordinates.`,
          path: ["lat"],
        });
      }
      if (event.address !== undefined && event.address.trim().length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Privacy violation on "${event.id}": hidden_until_approved event must NOT include a street address.`,
          path: ["address"],
        });
      }
      if (event.includeOnCard) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Privacy violation on "${event.id}": hidden_until_approved event cannot be plotted on the PNG card.`,
          path: ["includeOnCard"],
        });
      }
    }
    if (event.locationVisibility === "public_venue" && event.includeOnCard) {
      if (event.lat === undefined || event.lng === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Card event "${event.id}" requires resolved lat/lng coordinates.`,
          path: ["lat"],
        });
      }
    }
  });

export const WeeklyEditionSchema = z.object({
  slug: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Slug must be YYYY-MM-DD"),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  dateRangeLabel: z.string().min(1),
  shortUrl: z.string().min(1),
  lastCheckedAt: z.string().datetime({ offset: true }),
  mapViewport: z.object({
    center: z.tuple([z.number(), z.number()]),
    zoom: z.number().min(9).max(16),
  }),
  events: z.array(CuratedEventSchema),
});

export const VenueSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  address: z.string().min(1),
  neighborhood: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
  verified: z.boolean().default(true),
  verifiedAt: z.string().optional(),
});

export type PriceType = z.infer<typeof PriceTypeSchema>;
export type AdmissionType = z.infer<typeof AdmissionTypeSchema>;
export type LocationVisibility = z.infer<typeof LocationVisibilitySchema>;
export type EventCategory = z.infer<typeof EventCategorySchema>;
export type CuratedEvent = z.infer<typeof CuratedEventSchema>;
export type WeeklyEdition = z.infer<typeof WeeklyEditionSchema>;
export type Venue = z.infer<typeof VenueSchema>;

export const CATEGORY_META: Record<
  EventCategory,
  { label: string; color: string; bg: string; text: string }
> = {
  ai: { label: "AI & ML", color: "#38BDF8", bg: "#E0F2FE", text: "#0369A1" },
  founders: { label: "Founders", color: "#F59E0B", bg: "#FEF3C7", text: "#B45309" },
  vc: { label: "VC & Pitch", color: "#8B5CF6", bg: "#EDE9FE", text: "#6D28D9" },
  demo_day: { label: "Demo Day", color: "#10B981", bg: "#D1FAE5", text: "#047857" },
  hackathon: { label: "Hackathon", color: "#F43F5E", bg: "#FFE4E6", text: "#BE123C" },
  social: { label: "Mixer", color: "#64748B", bg: "#F1F5F9", text: "#334155" },
};

export interface DayBulletMeta {
  code: string;
  label: string;
  bg: string;
  fg: string;
}

/** Iconic NYC subway-line palette mapped to days of the week */
export const DAY_BULLET_META: Record<string, DayBulletMeta> = {
  Mon: { code: "M", label: "Mon", bg: "#2850AD", fg: "#FFFFFF" },
  Tue: { code: "T", label: "Tue", bg: "#FF6319", fg: "#FFFFFF" },
  Wed: { code: "W", label: "Wed", bg: "#00933C", fg: "#FFFFFF" },
  Thu: { code: "Th", label: "Thu", bg: "#B933AD", fg: "#FFFFFF" },
  Fri: { code: "F", label: "Fri", bg: "#EE352E", fg: "#FFFFFF" },
  Sat: { code: "Sa", label: "Sat", bg: "#FCCC0A", fg: "#111111" },
  Sun: { code: "Su", label: "Sun", bg: "#996633", fg: "#FFFFFF" },
};

export function getDayBullet(iso: string): DayBulletMeta {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
  }).format(new Date(iso));
  return DAY_BULLET_META[weekday] ?? DAY_BULLET_META.Mon;
}

/** Format an ISO timestamp in America/New_York as compact time only, e.g. "6 PM" or "6:30 PM" */
export function formatPillTime(iso: string): string {
  const date = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  const period = (parts.find((p) => p.type === "dayPeriod")?.value ?? "").toUpperCase();
  return minute === "00" ? `${hour} ${period}` : `${hour}:${minute} ${period}`;
}

/** Format an ISO timestamp in America/New_York as compact pill prefix, e.g. "Thu 6 PM" or "Tue 6:30 PM" */
export function formatPillDayTime(iso: string): string {
  const date = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  const period = (parts.find((p) => p.type === "dayPeriod")?.value ?? "").toUpperCase();

  const timeStr = minute === "00" ? `${hour} ${period}` : `${hour}:${minute} ${period}`;
  return `${weekday} ${timeStr}`;
}

/** Format an ISO timestamp in America/New_York as day heading, e.g. "Monday, Dec 14" */
export function formatDayHeading(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date(iso));
}

/** Format a YYYY-MM-DD local NYC date key for grouping events by day */
export function getNycDayKey(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  return `${y}-${m}-${d}`;
}

export function formatTimeRange(startIso: string, endIso?: string): string {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const start = fmt.format(new Date(startIso));
  if (!endIso) return start;
  return `${start} – ${fmt.format(new Date(endIso))}`;
}

export function formatLastChecked(iso: string): string {
  return (
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso)) + " ET"
  );
}
