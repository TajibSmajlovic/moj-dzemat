import sharp from "sharp";

import { prisma } from "../../../app/server/db.server";
import { createPost, createProject } from "../../factories";

export const COMPLETE_PROJECT = { name: "E2E izgradnja divanhane", slug: "e2e-divanhana" };
export const MINIMAL_PROJECT = { name: "E2E uređenje parka", slug: "e2e-park" };
export const FINISHED_PROJECT = { name: "E2E završeni parking", slug: "e2e-parking" };

const TREASURER = {
  id: "e2e-blagajnik",
  role: "E2E blagajnik",
  name: "Primjer Osoba",
  phone: "+387 61 000 000",
};

const day = (value: string) => new Date(`${value}T00:00:00Z`);

/** A plain drawing, so no real photo is needed and every image is easy to tell apart. */
async function drawing(color: string) {
  const data = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="${color}"/><path d="M200 700V380L600 160l400 220v320z" fill="#fff" opacity=".85"/><path d="M520 700V480h160v220z" fill="${color}"/></svg>`,
    ),
  )
    .webp()
    .toBuffer();

  return {
    contentType: "image/webp",
    data: new Uint8Array(data),
    byteSize: data.byteLength,
    width: 1200,
    height: 800,
  };
}

/** Undoes every change to the seeded projects by building them again. */
export async function resetProjects() {
  await removeProjects();

  const complete = await createProject({
    ...COMPLETE_PROJECT,
    summary: "Gradimo prostor za druženje, učenje i zajedničke aktivnosti džematlija.",
    body: "<p>Divanhana će biti uz džamiju, sa salom, kuhinjom i učionicom.</p><h2>Kako trošimo sredstva</h2><p>Najprije temelji i krov, a zatim uređenje prostora.</p>",
    startsOn: day("2026-09-01"),
    plannedEndOn: day("2028-05-01"),
    showOnHome: true,
    images: {
      create: [
        { ...(await drawing("#1a4737")), altText: "Crtež buduće divanhane", position: 0 },
        { ...(await drawing("#b08d3c")), altText: "Gradilište", position: 1 },
      ],
    },
    phases: {
      create: [
        { name: "Projekat i dozvole", status: "completed", endsOn: day("2026-10-01"), position: 0 },
        {
          name: "Temelji",
          description: "Iskop je gotov, slijedi betoniranje.",
          status: "active",
          position: 1,
        },
        { name: "Priključak na vodu", status: "active", position: 2 },
        { name: "Krov", status: "planned", endsOn: day("2028-03-01"), position: 3 },
      ],
    },
    fundingEntries: {
      create: [
        { raised: 1_000_000, asOf: day("2026-10-01"), goal: 5_000_000 },
        { raised: 1_250_000, asOf: day("2026-11-15"), goal: 5_000_000 },
      ],
    },
    contributions: {
      create: {
        domesticEnabled: true,
        domesticRecipient: "Džemat Primjer",
        domesticAccount: "1290079401028494",
        domesticBank: "Primjer banka",
        domesticPurpose: "Donacija za divanhanu",
        foreignEnabled: true,
        foreignRecipient: "Džemat Primjer",
        foreignRecipientAddress: "Primjer ulica 1, 71300 Visoko",
        foreignIban: "BA391290079401028494",
        foreignSwift: "PRIMBA22",
        foreignBank: "Primjer banka",
        personalEnabled: true,
        personalContact: { create: { ...TREASURER, onContactPage: false, position: 0 } },
        personalInstructions: "Poslije džuma-namaza u džamiji.",
      },
    },
  });

  await createProject({
    ...MINIMAL_PROJECT,
    status: "preparing",
    fundraising: "none",
    summary: "Klupe i drveće ispred džamije.",
    contributions: undefined,
  });
  await createProject({
    ...FINISHED_PROJECT,
    status: "completed",
    fundraising: "ended",
    summary: "Parking uz džamiju je uređen i otvoren.",
    fundingEntries: { create: { raised: 2_100_000, asOf: day("2026-08-01"), goal: 2_000_000 } },
  });

  const plans = await createPost({
    title: "E2E prvi planovi divanhane",
    slug: "e2e-divanhana-planovi",
    body: "<p>Pogledajte prve planove.</p>",
    type: "obavijest",
    status: "published",
    publishedAt: new Date("2026-08-20T10:00:00Z"),
    projectId: complete.id,
  });

  await prisma.postImage.create({
    data: {
      ...(await drawing("#5b6f8f")),
      altText: "Tlocrt divanhane",
      position: 0,
      postId: plans.id,
    },
  });
  await createPost({
    title: "E2E sergija za divanhanu",
    slug: "e2e-divanhana-sergija",
    body: "<p>U petak prikupljamo pomoć za temelje.</p>",
    type: "sergija",
    status: "published",
    publishedAt: new Date("2026-11-20T10:00:00Z"),
    projectId: complete.id,
  });
}

/** The navigation shows projects only when one exists, so other specs run without them. */
export async function removeProjects() {
  const projects = { slug: { startsWith: "e2e-" } };

  await prisma.post.deleteMany({ where: { slug: { startsWith: "e2e-divanhana-" } } });
  await prisma.projectFundingEntry.deleteMany({ where: { project: projects } });
  await prisma.project.deleteMany({ where: projects });
  await prisma.contact.deleteMany({ where: { role: { startsWith: "E2E" } } });
}
