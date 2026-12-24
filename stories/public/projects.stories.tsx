import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { ProjectPage } from "#app/components/layout/project-page";
import { ShareButton } from "#app/components/share-button";
import { FundingSummary } from "#app/features/projects/components/funding-summary";
import { PostProjectPanel } from "#app/features/projects/components/post-project-panel";
import { ProjectCard } from "#app/features/projects/components/project-card";
import { ProjectFilter } from "#app/features/projects/components/project-filter";
import { ProjectsHomeSection } from "#app/features/projects/components/projects-home-section";

import { post } from "../fixtures/content";
import { contributions, phases, project, projectCard } from "../fixtures/projects";

const meta = { title: "Public/Projects" } satisfies Meta;

export default meta;

const noPosts = { news: [], photos: [] };
const newsRow = {
  slug: post.slug,
  title: post.title,
  type: post.type,
  publishedAt: new Date("2026-09-01T10:00:00Z"),
  event: null,
  thumbnailId: null,
};

export const Complete: StoryObj = {
  render: () => (
    <ProjectPage
      project={project}
      posts={{
        news: [newsRow],
        photos: [{ id: "news-photo", altText: null, postTitle: post.title }],
      }}
    />
  ),
};
export const Folded: StoryObj = {
  render: () => (
    <ProjectPage
      project={{
        ...project,
        body: `<p>Divanhana će biti uz džamiju.</p><h2>Kako trošimo sredstva</h2><p>${"Najprije temelji i krov, a zatim uređenje prostora. ".repeat(5)}</p>`,
        phases: [
          ...phases,
          { id: "interior", name: "Uređenje", description: null, status: "planned", endsOn: null },
        ],
      }}
      posts={{
        news: ["Prva", "Druga", "Treća", "Četvrta"].map((name) => ({
          ...newsRow,
          slug: name,
          title: `${name} novost`,
        })),
        photos: Array.from({ length: 7 }, (_, index) => ({
          id: `news-photo-${index}`,
          altText: `Gradilište ${index + 1}`,
          postTitle: post.title,
        })),
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const section = (name: string) => within(canvas.getByRole("region", { name }));
    const about = section("O projektu");
    const progress = section("Dokle smo stigli");
    const news = section("Novosti");
    const gallery = section("Galerija");

    await expect(about.getByText("Kako trošimo sredstva")).not.toBeVisible();
    await userEvent.click(about.getByText("Pročitaj cijeli opis"));
    await expect(about.getByText("Kako trošimo sredstva")).toBeVisible();

    await expect(progress.getByText("Uređenje")).not.toBeVisible();
    await userEvent.click(progress.getByText("Sve faze (4)"));
    await expect(progress.getByText("Uređenje")).toBeVisible();

    await expect(news.getByText("Četvrta novost")).not.toBeVisible();
    await userEvent.click(news.getByText("Prikaži još (1)"));
    await expect(news.getByText("Četvrta novost")).toBeVisible();

    const lastPhoto = gallery.getByRole("button", { name: "Otvori sliku 9: Gradilište 7" });

    await expect(lastPhoto).not.toBeVisible();
    await userEvent.click(gallery.getByText("Prikaži još (2)"));
    await expect(lastPhoto).toBeVisible();
  },
};
export const Minimal: StoryObj = {
  render: () => (
    <ProjectPage
      project={{
        ...project,
        cover: null,
        photos: [],
        funding: null,
        contributions: [],
        phases: [],
        startsOn: null,
        plannedEndOn: null,
        status: "preparing",
        fundraising: "none",
      }}
      posts={noPosts}
    />
  ),
};
export const CollectionEnded: StoryObj = {
  render: () => (
    <FundingSummary
      fundraising="ended"
      funding={{ raised: 5_250_000, goal: 5_000_000, asOf: new Date("2026-09-01T00:00:00Z") }}
    />
  ),
};
export const FundingWithoutGoal: StoryObj = {
  render: () => (
    <FundingSummary
      fundraising="active"
      funding={{ raised: 1_250_050, goal: null, asOf: new Date("2026-09-01T00:00:00Z") }}
    />
  ),
};
export const InsideAppeal: StoryObj = {
  render: () => (
    <PostProjectPanel project={{ name: project.name, slug: project.slug, contributions }} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const account = canvas.getByText("1290 0794 0102 8494");

    await expect(account).not.toBeVisible();
    await userEvent.click(canvas.getByText("Uplata iz BiH"));
    await expect(account).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Kopiraj broj računa" }));
    await expect(await canvas.findByRole("button", { name: "Kopirano" })).toBeVisible();
  },
};
export const OneWayToHelp: StoryObj = {
  render: () => (
    <PostProjectPanel
      project={{ name: project.name, slug: project.slug, contributions: contributions.slice(0, 1) }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("1290 0794 0102 8494")).toBeVisible();
  },
};
export const Cards: StoryObj = {
  render: () => (
    <div className="space-y-6">
      <ProjectFilter active="svi" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ProjectCard project={projectCard} />
        <ProjectCard
          project={{
            ...projectCard,
            slug: "uredjenje-parka",
            name: "Uređenje parka ispred džamije i sadnja drveća duž cijelog prilaza",
            status: "preparing",
            coverSrc: null,
            funding: null,
            lastNewsOn: null,
          }}
        />
        <ProjectCard
          project={{
            ...projectCard,
            slug: "parking",
            name: "Parking uz džamiju",
            status: "completed",
            coverSrc: null,
            funding: { raised: 2_100_000, goal: null, asOf: new Date("2026-08-01T00:00:00Z") },
          }}
        />
      </div>
    </div>
  ),
};
export const Homepage: StoryObj = {
  render: () => <ProjectsHomeSection projects={[projectCard]} />,
};
export const HomepageWithSeveral: StoryObj = {
  render: () => (
    <ProjectsHomeSection
      projects={[
        projectCard,
        {
          ...projectCard,
          slug: "grijanje",
          name: "Novo grijanje u mektebu",
          status: "paused",
          coverSrc: null,
          funding: null,
        },
      ]}
    />
  ),
};
export const Share: StoryObj = {
  render: () => <ShareButton />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Podijeli" }));
    await expect(
      await within(document.body).findByRole("dialog", { name: "Podijeli stranicu" }),
    ).toBeVisible();
  },
};
