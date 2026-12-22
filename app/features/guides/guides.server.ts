import type { Prisma } from "#generated/prisma/client";

import { prisma } from "#app/server/db.server";

const inOrder = [
  { position: "asc" },
  { createdAt: "asc" },
] satisfies Prisma.GuideOrderByWithRelationInput[];

const guidePage = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  body: true,
  reviewedOn: true,
  contacts: {
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, role: true, name: true, phone: true },
  },
} satisfies Prisma.GuideSelect;

export async function getPublicGuides() {
  return prisma.guide.findMany({
    where: { visibility: "published" },
    orderBy: inOrder,
    select: { slug: true, title: true, summary: true, updatedAt: true },
  });
}

export type GuideLink = Pick<
  Awaited<ReturnType<typeof getPublicGuides>>[number],
  "slug" | "title" | "summary"
>;

export async function hasPublicGuides(): Promise<boolean> {
  const guide = await prisma.guide.findFirst({
    where: { visibility: "published" },
    select: { id: true },
  });

  return guide !== null;
}

export async function getPublicGuide(slug: string) {
  return prisma.guide.findFirst({ where: { slug, visibility: "published" }, select: guidePage });
}

export type GuidePageData = NonNullable<Awaited<ReturnType<typeof getPublicGuide>>>;

export async function getAdminGuides() {
  return prisma.guide.findMany({
    orderBy: inOrder,
    select: { id: true, title: true, visibility: true, reviewedOn: true, topic: true },
  });
}

export type AdminGuideRow = Awaited<ReturnType<typeof getAdminGuides>>[number];

export async function getAdminGuide(id: string) {
  return prisma.guide.findUnique({ where: { id }, select: { ...guidePage, visibility: true } });
}

export type AdminGuide = NonNullable<Awaited<ReturnType<typeof getAdminGuide>>>;
