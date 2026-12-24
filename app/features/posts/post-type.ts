import {
  BookOpenText,
  CalendarCheck,
  HandHeart,
  Megaphone,
  Moon,
  ScrollText,
  type LucideIcon,
} from "lucide-react";

/**
   Human-facing labels for the public post kinds. Kept here (not in the
   schema) because localisation is a presentation-layer concern - the DB
   only knows the canonical enum identifier.
 */
export const POST_TYPES = [
  "dogadjaj",
  "obavijest",
  "hutba",
  "sergija",
  "price",
  "smrtovnica",
] as const;

export type PostTypeValue = (typeof POST_TYPES)[number];

export const POST_TYPE_LABEL: Record<PostTypeValue, string> = {
  dogadjaj: "Događaj",
  obavijest: "Obavijest",
  smrtovnica: "Smrtovnica",
  sergija: "Sergija",
  hutba: "Hutba",
  price: "Priča",
};

export const POST_TYPE_LABEL_PLURAL: Record<PostTypeValue, string> = {
  dogadjaj: "Događaji",
  obavijest: "Obavijesti",
  smrtovnica: "Smrtovnice",
  sergija: "Sergije",
  hutba: "Hutbe",
  price: "Priče",
};

/**
   Lucide glyph that fronts each category badge and filter chip. Using
   real SVG icons instead of emoji so rendering is identical across
   browsers/OSes, stroke/colour follow the current text colour, and we
   never ship Unicode surprises.
 */
export const POST_TYPE_ICON: Record<PostTypeValue, LucideIcon> = {
  dogadjaj: CalendarCheck,
  obavijest: Megaphone,
  smrtovnica: Moon,
  sergija: HandHeart,
  hutba: BookOpenText,
  price: ScrollText,
};

/**
   How many dates a post of each type can have, and whether it needs one to be
   published. People come on a day only to an event, so only an event takes sign-ups.
 */
export const POST_TYPE_DATES = {
  dogadjaj: { most: 10, required: true },
  // The dženaza.
  smrtovnica: { most: 1, required: false },
  obavijest: { most: 0, required: false },
  hutba: { most: 0, required: false },
  sergija: { most: 0, required: false },
  price: { most: 0, required: false },
} as const satisfies Record<PostTypeValue, { most: number; required: boolean }>;

export function formatPostArchiveTitle(type: PostTypeValue | "all"): string {
  if (type === "all") return "Sve objave";
  if (type === "dogadjaj") return POST_TYPE_LABEL_PLURAL[type];

  return `Sve ${POST_TYPE_LABEL_PLURAL[type].toLocaleLowerCase("bs-BA")}`;
}

export function formatLatestPostsTitle(type: PostTypeValue | "all"): string {
  if (type === "all") return "Najnovije objave";
  // Events come in the order they take place, not the newest first.
  if (type === "dogadjaj") return POST_TYPE_LABEL_PLURAL[type];

  return `Najnovije ${POST_TYPE_LABEL_PLURAL[type].toLocaleLowerCase("bs-BA")}`;
}

export function isPostType(value: unknown): value is PostTypeValue {
  return typeof value === "string" && (POST_TYPES as readonly string[]).includes(value);
}
