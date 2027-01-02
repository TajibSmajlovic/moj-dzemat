import type { EventPrayer, Prisma } from "#generated/prisma/client";
import bcrypt from "bcryptjs";

import { ADMIN_ROLE } from "#app/features/auth/access";
import { COMMUNITY_INFO_ID } from "#app/features/contact/contact.server";
import type { PostStatusValue } from "#app/features/posts/post-status";
import type { PostTypeValue } from "#app/features/posts/post-type";
import { addDaysToYmd, getTodayYmd, storedDay } from "#app/lib/date";
import { prisma } from "#app/server/db.server";

let seq = 0;

function unique(prefix: string) {
  seq += 1;

  return `${prefix}-${Date.now()}-${seq}`;
}

/**
   Test factories. Each returns the inserted row (or the row + extras we
   produced along the way, like the plaintext password). Values are
   realistic enough to satisfy Zod validation on any shared code paths.
 */

type CreateUserOptions = {
  email?: string;
  name?: string;
  password?: string | null;
  roleIds?: string[];
};

export async function createUser(options: CreateUserOptions = {}) {
  const email = options.email ?? `${unique("admin")}@dzemat.ba`;
  const name = options.name ?? "Admin";
  const user = await prisma.user.create({
    data: {
      email,
      name,
      disabled: false,
      roles: options.roleIds
        ? { connect: options.roleIds.map((id) => ({ id })) }
        : { connectOrCreate: { where: { id: ADMIN_ROLE.id }, create: ADMIN_ROLE } },
    },
    include: { roles: { include: { permissions: true } } },
  });

  const password = options.password === undefined ? "testtest123" : options.password;

  if (password !== null) {
    const hash = await bcrypt.hash(password, 4);

    await prisma.password.create({ data: { userId: user.id, hash } });
  }

  return { user, password };
}

type CreatePostOptions = {
  authorId?: string;
  title?: string;
  slug?: string;
  body?: string;
  type?: PostTypeValue;
  status?: PostStatusValue;
  featured?: boolean;
  featuredUntil?: Date;
  pinned?: boolean;
  pinnedUntil?: Date;
  publishedAt?: Date;
  createdAt?: Date;
  projectId?: string;
};

export async function createPost(options: CreatePostOptions = {}) {
  const title = options.title ?? `Objava ${unique("p")}`;
  const slug = options.slug ?? unique("post").toLowerCase();

  return prisma.post.create({
    data: {
      title,
      slug,
      body: options.body ?? "Tijelo objave.\n\nDrugi paragraf.",
      type: options.type ?? "obavijest",
      status: options.status,
      authorId: options.authorId,
      featured: options.featured,
      featuredUntil: options.featuredUntil,
      pinned: options.pinned,
      pinnedUntil: options.pinnedUntil,
      publishedAt: options.publishedAt,
      createdAt: options.createdAt,
      projectId: options.projectId,
    },
  });
}

type CreatePostEventOptions = {
  postId: string;
  day: string; // "YYYY-MM-DD"
  startMinute?: number;
  endMinute?: number;
  afterPrayer?: EventPrayer;
  location?: string;
};

export async function createPostEvent({ day, ...options }: CreatePostEventOptions) {
  return prisma.postEvent.create({ data: { ...options, day: storedDay(day) } });
}

type CreatePostSignupsOptions = {
  postId: string;
  lastDay: string; // "YYYY-MM-DD"
  capacity?: number;
  namesPublic?: boolean;
  closedAt?: Date;
};

export async function createPostSignups({ lastDay, ...options }: CreatePostSignupsOptions) {
  return prisma.postSignups.create({ data: { ...options, lastDay: storedDay(lastDay) } });
}

type CreateOpenEventOptions = Partial<Omit<CreatePostSignupsOptions, "postId">> & {
  post?: Omit<CreatePostOptions, "type">;
  days?: string[];
};

/** An event tomorrow that takes sign-ups through today. Returns its post. */
export async function createOpenEvent({
  post: values,
  days = [addDaysToYmd(getTodayYmd(), 1)],
  ...signups
}: CreateOpenEventOptions = {}) {
  const post = await createPost({ title: "Iftar u džematu", ...values, type: "dogadjaj" });

  for (const day of days) await createPostEvent({ postId: post.id, day });

  await createPostSignups({ postId: post.id, lastDay: getTodayYmd(), ...signups });

  return post;
}

export async function createEventSignup({
  name = "Ahmed Hodžić",
  people = 1,
  token = unique("token"),
  ...options
}: Partial<Prisma.EventSignupUncheckedCreateInput> & { postId: string }) {
  return prisma.eventSignup.create({ data: { name, people, token, ...options } });
}

type CreateSiteAnnouncementOptions = {
  message?: string;
  isActive?: boolean;
};

export async function createSiteAnnouncement(options: CreateSiteAnnouncementOptions = {}) {
  return prisma.siteAnnouncement.create({
    data: {
      message: options.message ?? "Džuma namaz u 13:00",
      isActive: options.isActive ?? true,
    },
  });
}

type CreateImportantDateOptions = {
  title?: string;
  date?: string; // "YYYY-MM-DD"
  description?: string | null;
  recursYearly?: boolean;
};

export async function createImportantDate(options: CreateImportantDateOptions = {}) {
  return prisma.importantDate.create({
    data: {
      title: options.title ?? "Bajram namaz",
      date: storedDay(options.date ?? "2026-06-16"),
      description: options.description === undefined ? "Test opis." : options.description,
      recursYearly: options.recursYearly,
    },
  });
}

type CreateQuestionOptions = {
  question?: string;
  answer?: string | null;
  isHidden?: boolean;
  answeredAt?: Date | null;
  createdAt?: Date;
};

export async function createQuestion(options: CreateQuestionOptions = {}) {
  const question = options.question ?? `Pitanje ${unique("q")}?`;
  const answer = options.answer === undefined ? null : options.answer;
  const answeredAt =
    options.answeredAt === undefined ? (answer ? new Date() : null) : options.answeredAt;

  return prisma.question.create({
    data: {
      question,
      answer: answer ?? undefined,
      isHidden: options.isHidden ?? false,
      answeredAt,
      createdAt: options.createdAt,
    },
  });
}

type CreateCommunityInfoOptions = {
  showAbout?: boolean;
  showContact?: boolean;
  showBank?: boolean;
  showLocation?: boolean;
  aboutText?: string | null;
  contactEmail?: string | null;
  officeHours?: string | null;
  bankAccount?: string | null;
  bankBeneficiary?: string | null;
  bankName?: string | null;
  bankSwift?: string | null;
  bankNote?: string | null;
};

export async function createCommunityInfo(options: CreateCommunityInfoOptions = {}) {
  const data = {
    showAbout: options.showAbout ?? true,
    showContact: options.showContact ?? true,
    showBank: options.showBank ?? true,
    showLocation: options.showLocation ?? true,
    aboutText: options.aboutText === undefined ? "Test džemat." : options.aboutText,
    contactEmail: options.contactEmail === undefined ? "kontakt@example.com" : options.contactEmail,
    officeHours: options.officeHours === undefined ? "Radnim danima 9-14h" : options.officeHours,
    bankAccount: options.bankAccount === undefined ? "BA391290079401028494" : options.bankAccount,
    bankBeneficiary:
      options.bankBeneficiary === undefined ? "Džemat Test" : options.bankBeneficiary,
    bankName: options.bankName === undefined ? "Test banka" : options.bankName,
    bankSwift: options.bankSwift === undefined ? "TESTBA22" : options.bankSwift,
    bankNote: options.bankNote === undefined ? "Svrha: članarina" : options.bankNote,
  };

  return prisma.communityInfo.upsert({
    where: { id: COMMUNITY_INFO_ID },
    create: { id: COMMUNITY_INFO_ID, ...data },
    update: data,
  });
}

/** Fictional details; the numbers only satisfy the control digits. */
export const FICTIONAL_ACCOUNT = "1290079401028494";
export const OTHER_FICTIONAL_ACCOUNT = "1011320053423595";

/** A complete published project that collects money, unless options say otherwise. */
export async function createProject(options: Partial<Prisma.ProjectUncheckedCreateInput> = {}) {
  return prisma.project.create({
    data: {
      name: "Izgradnja divanhane",
      slug: unique("projekat").toLowerCase(),
      summary: "Gradimo prostor za druženje džematlija.",
      body: "<p>Divanhana će biti uz džamiju.</p>",
      visibility: "published",
      status: "active",
      fundraising: "active",
      contributions: {
        create: {
          domesticEnabled: true,
          domesticRecipient: "Džemat Primjer",
          domesticAccount: FICTIONAL_ACCOUNT,
          domesticPurpose: "Donacija za divanhanu",
        },
      },
      ...options,
    },
  });
}

/** Someone on the contact page. The number belongs to no one. */
export async function createContact(options: Partial<Prisma.ContactUncheckedCreateInput> = {}) {
  return prisma.contact.create({
    data: { role: "Imam", phone: "+387 61 000 000", position: 0, ...options },
  });
}

/** A published guide someone has checked, unless options say otherwise. */
export async function createGuide(options: Partial<Prisma.GuideUncheckedCreateInput> = {}) {
  return prisma.guide.create({
    data: {
      title: "Kako upisati dijete u mekteb",
      slug: unique("uputa").toLowerCase(),
      summary: "Kratko o uputi.",
      body: "<p>Javite se imamu.</p>",
      visibility: "published",
      reviewedOn: new Date("2026-01-15T00:00:00Z"),
      position: 0,
      ...options,
    },
  });
}
