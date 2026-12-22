import type { AdminProjectRow } from "#app/features/projects/admin/project-admin.server";
import type { ContributionMethod } from "#app/features/projects/project-contributions";
import { projectImageHref } from "#app/features/projects/project-routes";
import type { ContributionSettings } from "#app/features/projects/project-schema";
import type {
  ProjectCardData,
  ProjectPageData,
} from "#app/features/projects/public-projects.server";

const day = (value: string) => new Date(`${value}T00:00:00Z`);

/** Fictional details. The number satisfies the control digits and belongs to no one. */
export const contributions: ContributionMethod[] = [
  {
    kind: "domestic",
    recipient: "Džemat Primjer",
    account: "1290079401028494",
    bank: "Izmišljena banka",
    purpose: "Donacija za divanhanu",
  },
  {
    kind: "foreign",
    recipient: "Džemat Primjer",
    recipientAddress: "Izmišljena ulica 1, 71300 Visoko",
    iban: "BA391290079401028494",
    swift: "PRIMBA22",
    bank: "Izmišljena banka",
    bankAddress: null,
    purpose: "Donacija za divanhanu",
  },
  {
    kind: "personal",
    contact: "Primjer Osoba",
    phone: "+387 00 000 000",
    instructions: "Poslije džuma-namaza u džamiji.",
  },
];

export const contributionSettings: ContributionSettings = {
  accountSource: "dedicated",
  domesticEnabled: true,
  domesticRecipient: "Džemat Primjer",
  domesticAccount: "1290079401028494",
  domesticBank: "Izmišljena banka",
  domesticPurpose: "Donacija za divanhanu",
  foreignEnabled: false,
  foreignRecipient: null,
  foreignRecipientAddress: null,
  foreignIban: null,
  foreignSwift: null,
  foreignBank: null,
  foreignBankAddress: null,
  foreignPurpose: null,
  personalEnabled: true,
  personalContact: "Primjer Osoba",
  personalPhone: "+387 00 000 000",
  personalInstructions: null,
};

export const phases: ProjectPageData["phases"] = [
  {
    id: "phase-permits",
    name: "Projekat i dozvole",
    description: null,
    status: "completed",
    endsOn: day("2026-05-12"),
  },
  {
    id: "phase-foundations",
    name: "Temelji",
    description: "Iskop je gotov, slijedi betoniranje.",
    status: "active",
    endsOn: null,
  },
  {
    id: "phase-roof",
    name: "Krov",
    description: null,
    status: "planned",
    endsOn: day("2027-06-01"),
  },
];

export const project: ProjectPageData = {
  id: "demo-project",
  slug: "izgradnja-divanhane",
  name: "Izgradnja divanhane",
  summary: "Gradimo prostor za druženje, učenje i zajedničke aktivnosti džematlija.",
  body: "<p>Divanhana će biti uz džamiju, sa salom, kuhinjom i učionicom.</p><h2>Kako trošimo sredstva</h2><p>Najprije temelji i krov, a zatim uređenje prostora.</p>",
  status: "active",
  fundraising: "active",
  startsOn: day("2026-04-01"),
  plannedEndOn: day("2027-09-01"),
  cover: { id: "cover", altText: "Ilustracija divanhane za primjer", width: 1200, height: 800 },
  photos: [{ id: "photo", altText: "Ilustracija gradilišta", width: 1200, height: 800 }],
  funding: { raised: 1_250_000, asOf: day("2026-09-01"), goal: 5_000_000 },
  contributions,
  phases,
};

export const projectCard: ProjectCardData = {
  slug: project.slug,
  name: project.name,
  summary: project.summary,
  status: "active",
  createdAt: day("2026-04-01"),
  coverSrc: projectImageHref("cover"),
  funding: project.funding,
  lastNewsOn: day("2026-09-01"),
};

export const adminProject: AdminProjectRow = {
  id: project.id,
  name: project.name,
  slug: project.slug,
  visibility: "published",
  status: "active",
  fundraising: "active",
  showOnHome: true,
  createdAt: day("2026-04-01"),
  funding: { id: 2, raised: 1_250_000, asOf: day("2026-09-01"), goal: 5_000_000 },
  coverSrc: projectImageHref("cover"),
  isReady: true,
  activePhases: ["Temelji", "Priključak na vodu"],
  lastNewsOn: day("2026-09-01"),
};
