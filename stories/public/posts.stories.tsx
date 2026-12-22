import { useLocation } from "react-router";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { FeaturedPosts } from "#app/features/posts/components/featured-posts";
import { NoPosts } from "#app/features/posts/components/no-posts";
import { PostDetailArticle } from "#app/features/posts/components/post-detail-article";
import { PostFilter } from "#app/features/posts/components/post-filter";
import { PostTypeBadge } from "#app/features/posts/components/post-type-badge";
import { YouTubeFacade } from "#app/features/posts/components/youtube-facade";
import { POST_TYPES, isPostType } from "#app/features/posts/post-type";

import { post } from "../fixtures/content";
const meta = { title: "Public/Posts" } satisfies Meta;

export default meta;
export const Types: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {POST_TYPES.map((type) => (
        <PostTypeBadge key={type} type={type} />
      ))}
    </div>
  ),
};
export const OverlayBadges: StoryObj = {
  render: () => (
    <div className="bg-featured-background flex flex-wrap gap-3 rounded-xl p-8">
      {POST_TYPES.map((type) => (
        <PostTypeBadge key={type} type={type} variant="overlay" />
      ))}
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
export const Article: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-3xl">
      <PostDetailArticle post={post} />
    </div>
  ),
};
export const ArticleWithoutMedia: StoryObj = {
  render: () => (
    <div className="max-w-3xl">
      <PostDetailArticle post={{ ...post, images: [] }} />
    </div>
  ),
};
export const ArticleWithEvents: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-3xl">
      <PostDetailArticle
        post={{
          ...post,
          images: [],
          events: [
            {
              id: "past",
              day: "2026-09-05",
              time: { kind: "clock", start: 540, end: 780 },
              location: "Mekteb, prizemlje",
              past: true,
              calendar: null,
            },
            {
              id: "upcoming",
              day: "2026-09-12",
              time: { kind: "prayer", prayer: "jacija" },
              location: "Džamija",
              past: false,
              calendar: {
                google: "https://calendar.google.com/",
                file: "/resources/dogadjaji/upcoming/termin.ics",
              },
            },
          ],
        }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText("Završeno")).toBeVisible();
    await userEvent.click(canvas.getByText("Dodaj u kalendar"));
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

async function openLightbox(canvasElement: HTMLElement) {
  const opener = within(canvasElement).getByRole("button", { name: /Otvori sliku 1/ });

  await userEvent.click(opener);
  const dialog = await within(document.body).findByRole("dialog", {
    name: "Pregled slike preko cijelog ekrana",
  });

  await waitFor(() => expect(dialog).toBeVisible());
  // Zoom waits for the image to load, which takes over a second on a busy computer.
  await waitFor(
    () => expect(within(dialog).getByRole("button", { name: "Povećaj sliku" })).toBeEnabled(),
    { timeout: 5000 },
  );

  return opener;
}

export const OpenLightbox: StoryObj = {
  ...Article,
  play: async ({ canvasElement }) => {
    await openLightbox(canvasElement);
  },
};

export const Lightbox: StoryObj = {
  ...Article,
  play: async ({ canvasElement }) => {
    const opener = await openLightbox(canvasElement);

    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(opener).toHaveFocus());
  },
};

export const NoPostsYet: StoryObj = { render: () => <NoPosts activeType="all" /> };
export const NoPostsOfType: StoryObj = {
  render: () => <NoPosts activeType="hutba" action={<a href="/objave">Sve objave</a>} />,
};

export const PinnedArticle: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-3xl">
      <PostDetailArticle post={{ ...post, pinned: true }} showPinnedBadge />
    </div>
  ),
};
