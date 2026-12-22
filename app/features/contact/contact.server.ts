import type { Prisma } from "#generated/prisma/client";

import { toPublicCommunityInfo, type CommunityInfoRecord } from "#app/features/contact/contact";
import type { ContactSectionValues } from "#app/features/contact/contact-schema";
import { MINUTE_MS } from "#app/lib/time";
import { prisma } from "#app/server/db.server";

/**
   Singleton community contact / about record, together with the contacts.

   Public pages read through a short in-process cache with explicit
   invalidation on admin save — same contract as the announcement strip.
   Safe under our single-instance Fly topology.
 */

export const COMMUNITY_INFO_ID = "default";

const EMPTY_COMMUNITY_INFO: Omit<CommunityInfoRecord, "contacts"> = {
  showAbout: true,
  showContact: true,
  showBank: true,
  showLocation: true,
  aboutText: null,
  contactEmail: null,
  officeHours: null,
  bankAccount: null,
  bankBeneficiary: null,
  bankName: null,
  bankSwift: null,
  bankNote: null,
  updatedAt: new Date(0),
};

const communityInfoSelect = {
  showAbout: true,
  showContact: true,
  showBank: true,
  showLocation: true,
  aboutText: true,
  contactEmail: true,
  officeHours: true,
  bankAccount: true,
  bankBeneficiary: true,
  bankName: true,
  bankSwift: true,
  bankNote: true,
  updatedAt: true,
} satisfies Prisma.CommunityInfoSelect;

export const contactSelect = {
  id: true,
  role: true,
  name: true,
  phone: true,
  email: true,
  note: true,
  onContactPage: true,
} satisfies Prisma.ContactSelect;

export const contactsInOrder = [
  { position: "asc" },
  { createdAt: "asc" },
] satisfies Prisma.ContactOrderByWithRelationInput[];

type CacheEntry = {
  value: CommunityInfoRecord;
  expiresAt: number;
};

const TTL_MS = 5 * MINUTE_MS;
let cache: CacheEntry | null = null;

async function fetchCommunityInfo(): Promise<CommunityInfoRecord> {
  const [row, contacts] = await Promise.all([
    prisma.communityInfo.findUnique({
      where: { id: COMMUNITY_INFO_ID },
      select: communityInfoSelect,
    }),
    prisma.contact.findMany({ orderBy: contactsInOrder, select: contactSelect }),
  ]);

  return { ...(row ?? EMPTY_COMMUNITY_INFO), contacts };
}

export async function getCommunityInfo(): Promise<CommunityInfoRecord> {
  const now = Date.now();

  if (cache && cache.expiresAt > now) {
    return cache.value;
  }

  const value = await fetchCommunityInfo();

  cache = { value, expiresAt: now + TTL_MS };

  return value;
}

export async function getPublicCommunityInfo(): Promise<CommunityInfoRecord> {
  return toPublicCommunityInfo(await getCommunityInfo());
}

export function invalidateCommunityInfo(): void {
  cache = null;
}

/** Saves one part of the contact page and leaves the others as they are. */
export async function saveContactSection(values: ContactSectionValues): Promise<void> {
  await prisma.communityInfo.upsert({
    where: { id: COMMUNITY_INFO_ID },
    create: { id: COMMUNITY_INFO_ID, ...values },
    update: values,
  });
  invalidateCommunityInfo();
}

export { type CommunityInfoRecord } from "#app/features/contact/contact";
