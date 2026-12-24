import type { ComponentProps } from "react";
import { useLocation } from "react-router";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { EventList } from "#app/features/posts/components/event-list";
import { FeaturedPosts } from "#app/features/posts/components/featured-posts";
import { NoPosts } from "#app/features/posts/components/no-posts";
import { PostDetailArticle } from "#app/features/posts/components/post-detail-article";
import { PostFilter } from "#app/features/posts/components/post-filter";
import { PostTypeBadge } from "#app/features/posts/components/post-type-badge";
import { YouTubeFacade } from "#app/features/posts/components/youtube-facade";
import { POST_TYPES, isPostType } from "#app/features/posts/post-type";
import { NotificationOffer } from "#app/features/web-push/components/notification-offer";

import { post } from "../fixtures/content";
import { signupEvent } from "../fixtures/event-signups";

const calendar = {
  google: "https://calendar.google.com/",
  file: "/resources/dogadjaji/upcoming/termin.ics",
};
const shownEvent = { ...signupEvent, past: false, reminderAhead: false, calendar };
const listedEvent = {
  excerpt: "Pozivamo vas na druženje i razgovor. Svi su dobrodošli.",
  dates: [signupEvent],
  signupHref: null,
};

const meta = { title: "Public/Posts" } satisfies Meta;

export default meta;
export const Types: StoryObj = {
  render: () => (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        {POST_TYPES.map((type) => (
          <PostTypeBadge key={type} type={type} />
        ))}
      </div>
      <div className="bg-featured-background flex flex-wrap gap-3 rounded-xl p-8">
        {POST_TYPES.map((type) => (
          <PostTypeBadge key={type} type={type} variant="overlay" />
        ))}
      </div>
    </div>
  ),
};
export const Featured: StoryObj = {
  render: () => (
    <div className="max-w-3xl">
      <FeaturedPosts posts={[post]} />
    </div>
  ),
};

export const FeaturedCarousel: StoryObj = {
  render: () => (
    <FeaturedPosts
      posts={[
        post,
        {
          ...post,
          slug: "uredjenje-dvorista",
          title: "Uređenje džamijskog dvorišta",
          excerpt: "U subotu od devet sati sadimo cvijeće i uređujemo staze.",
        },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const next = canvas.getByRole("button", { name: "Sljedeći slajd" });

    await waitFor(() => expect(next).toBeEnabled());
    await userEvent.click(next);
    await expect(await canvas.findByText("2 / 2")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Pokreni automatsku izmjenu" })).toBeVisible();
  },
};

function FiltersDemo() {
  const location = useLocation();
  const value = new URLSearchParams(location.search).get("vrsta");

  return (
    <>
      <PostFilter active={isPostType(value) ? value : "all"} destination="archive" />
      <output className="sr-only">{location.search}</output>
    </>
  );
}

export const Filters: StoryObj = {
  render: () => <FiltersDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("link", { name: "Hutbe" }));
    await waitFor(() =>
      expect(canvas.getByRole("link", { name: "Hutbe" })).toHaveAttribute("aria-current", "page"),
    );
  },
};
export const Events: StoryObj = {
  render: () => (
    <EventList
      todayYmd="2026-09-09"
      upcoming={[
        {
          ...listedEvent,
          id: "iftar",
          slug: "zajednicki-iftar",
          title: "Zajednički iftar",
          signupHref: "/dolazim/iftar",
        },
        {
          ...listedEvent,
          id: "course",
          slug: "kurs",
          title: "Kurs prve pomoći",
          dates: ["2026-10-02", "2026-10-03"].map((day) => ({ ...signupEvent, id: day, day })),
        },
      ]}
      past={Array.from({ length: 7 }, (_, index) => ({
        ...listedEvent,
        id: `past-${index}`,
        slug: `mevlud-${index}`,
        title: "Mevlud",
        dates: [{ ...signupEvent, day: `2026-08-0${7 - index}` }],
      }))}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByRole("link", { name: "Prijavite dolazak : Zajednički iftar" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByText("Prikaži još (1)"));
    await expect(canvas.getAllByRole("link", { name: "Mevlud" })).toHaveLength(7);
  },
};
export const NothingAnnounced: StoryObj = {
  render: () => <EventList todayYmd="2026-09-09" upcoming={[]} past={[]} />,
};
export const Article: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-3xl">
      <PostDetailArticle post={post} />
    </div>
  ),
};
export const PinnedWithoutMedia: StoryObj = {
  render: () => (
    <div className="max-w-3xl">
      <PostDetailArticle post={{ ...post, images: [], pinned: true }} showPinnedBadge />
    </div>
  ),
};

type ArticleProps = ComponentProps<typeof PostDetailArticle>;

function EventArticle({
  reminderOffer,
  ...event
}: Partial<ArticleProps["post"]> & Pick<ArticleProps, "reminderOffer">) {
  return (
    <div className="mx-auto max-w-3xl">
      <PostDetailArticle
        post={{ ...post, type: "dogadjaj", ...event }}
        reminderOffer={reminderOffer}
      />
    </div>
  );
}

export const ArticleWithOneEvent: StoryObj = {
  render: () => (
    <EventArticle
      events={[shownEvent]}
      signup={{
        state: { kind: "open", placesLeft: 1 },
        lastDay: "2026-09-18",
        attending: 19,
        href: "/dolazim/iftar",
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText("Prijavljeno: 19 osoba · Još 1 mjesto")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Dolazim" })).toBeVisible();
  },
};
export const ArticleWithSharedPlace: StoryObj = {
  render: () => (
    <EventArticle
      images={[]}
      events={["2026-10-03", "2026-10-10", "2026-10-17"].map((day) => ({
        ...shownEvent,
        id: day,
        day,
      }))}
      signup={null}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getAllByRole("button", { name: /^U kalendar/ })).toHaveLength(3);
    await expect(canvas.getAllByText("Džamija, prizemlje")).toHaveLength(1);
  },
};
export const ArticleWithEvents: StoryObj = {
  render: () => (
    <EventArticle
      images={[]}
      events={[
        {
          ...shownEvent,
          id: "past",
          day: "2026-09-05",
          location: "Mekteb, prizemlje",
          past: true,
          calendar: null,
        },
        {
          ...shownEvent,
          id: "next",
          day: "2026-09-12",
          time: { kind: "prayer", prayer: "jacija" },
          location: "Džamija",
          reminderAhead: true,
        },
      ]}
      signup={{
        state: { kind: "open", placesLeft: 12 },
        lastDay: "2026-09-11",
        attending: 28,
        href: "/dolazim/next",
      }}
      reminderOffer={<NotificationOffer category="reminders" label="Podsjeti me" />}
    />
  ),
  parameters: { demo: { pushState: "ready" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText("Završeno")).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "Podsjeti me: Podsjetnici na događaje" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /^U kalendar/ }));
    await expect(canvas.getByRole("link", { name: "iPhone i drugi kalendari" })).toBeVisible();
  },
};
export const Video: StoryObj = {
  render: () => (
    <div className="max-w-2xl">
      <YouTubeFacade videoId="fictional-video" title="Susret zajednice" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Reprodukuj video: Susret zajednice" }),
    );
    await expect(canvasElement.querySelector("iframe")).toHaveAttribute(
      "title",
      "Susret zajednice",
    );
  },
};

export const OpenLightbox: StoryObj = {
  ...Article,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /Otvori sliku 1/ }));
    const dialog = await within(document.body).findByRole("dialog", {
      name: "Pregled slike preko cijelog ekrana",
    });

    await waitFor(() => expect(dialog).toBeVisible());
    // Zoom waits for the image to load, which takes over a second on a busy computer.
    await waitFor(
      () => expect(within(dialog).getByRole("button", { name: "Povećaj sliku" })).toBeEnabled(),
      { timeout: 5000 },
    );
  },
};

export const NoPostsYet: StoryObj = { render: () => <NoPosts activeType="all" /> };
export const NoPostsOfType: StoryObj = {
  render: () => <NoPosts activeType="hutba" action={<a href="/objave">Sve objave</a>} />,
};
