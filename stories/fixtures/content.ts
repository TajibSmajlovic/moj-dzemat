import type { AdminContact } from "#app/features/contact/admin/contact-admin.server";
import type { CommunityInfoRecord } from "#app/features/contact/contact";
import type { PostCardData } from "#app/features/posts/post-card-data";
import { getPaginationState } from "#app/lib/pagination";

const date = new Date("2026-09-01T12:00:00Z");

export const post = {
  id: "demo-post",
  slug: "susret-zajednice",
  title: "Poziv na zajedničko druženje",
  excerpt: "U subotu se okupljamo uz razgovor, čaj i aktivnosti za najmlađe. Svi su dobrodošli.",
  type: "obavijest",
  publishedAt: date,
  updatedAt: date,
  createdAt: date,
  status: "published" as const,
  body: "<p>Drage džematlije, pozivamo vas na druženje u našem dvorištu.</p><h2>Program susreta</h2><p>Razgovor o novim aktivnostima, radionica za djecu i zajedničko uređenje prostora.</p>",
  featured: false,
  pinned: false,
  notifyOnPublish: false,
  projectId: null,
  images: [
    { id: "fictional-image", altText: "Ilustracija džamije za primjer", width: 1200, height: 800 },
  ],
  thumbnailId: "fictional-image",
  videos: [],
  events: [],
  signup: null,
} satisfies PostCardData & Record<string, unknown>;
export const question = {
  id: "demo-question",
  question: "Kako se mogu uključiti u aktivnosti džemata?",
  answer:
    "Javite se tokom prijemnog vremena. Dobrodošli su svi koji žele podijeliti svoje vrijeme i znanje.",
  createdAt: date,
  answeredAt: date,
  isHidden: false,
};
export const announcement = {
  id: "demo-announcement",
  message: "Dobro došli! Sve informacije u ovom prikazu su izmišljeni primjeri.",
  isActive: true,
  createdAt: date,
  updatedAt: date,
  notified: false,
  canNotify: false,
};
export const importantDate = {
  id: "demo-date",
  title: "Dan zajednice",
  date: new Date("2026-10-10T00:00:00Z"),
  description: "Druženje i razgovor o novim aktivnostima.",
  recursYearly: true,
  reminder: "none" as const,
  reminderMessage: null,
  nextReminderAt: null,
  createdAt: date,
};
/** The numbers belong to no one. */
export const contacts = [
  {
    id: "imam",
    role: "Imam",
    name: "Primjer Osoba",
    phone: "+387 61 000 000",
    email: "imam@example.invalid",
    note: null,
    onContactPage: true,
    guides: [{ title: "Kad neko umre" }, { title: "Kako zakazati šerijatsko vjenčanje" }],
    donations: [{ project: { name: "Izgradnja divanhane" } }],
  },
  {
    id: "odbor",
    role: "Odbor džemata",
    name: null,
    phone: null,
    email: null,
    note: "- Primjer predsjednika\n- Primjer blagajnika",
    onContactPage: true,
    guides: [],
    donations: [],
  },
  {
    id: "gasalka",
    role: "Gasalka",
    name: null,
    phone: "+387 61 000 002",
    email: null,
    note: null,
    onContactPage: false,
    guides: [{ title: "Kad neko umre" }],
    donations: [],
  },
] satisfies AdminContact[];
export const communityInfo = {
  showAbout: true,
  showContact: true,
  showBank: true,
  showLocation: false,
  aboutText:
    "Ovo je izmišljeni džemat za prikaz komponenti. Zajedno učimo, pomažemo komšijama i brinemo o mjestu u kojem živimo.",
  contactEmail: "kontakt@example.invalid",
  officeHours: "Radnim danima od 9 do 14 sati",
  bankAccount: "0000000000000000",
  bankBeneficiary: "Džemat Primjer",
  bankName: "Izmišljena banka",
  bankSwift: null,
  bankNote: "Račun služi samo za prikaz. Nije namijenjen uplatama.",
  updatedAt: date,
  contacts: contacts.filter(({ onContactPage }) => onContactPage),
} satisfies CommunityInfoRecord;
export const pagination = getPaginationState({ page: 1, pageSize: 10, totalItems: 24 });
export const honeypot = { website__hp: "", website__hp_ts: "fictional-token" } as const;
