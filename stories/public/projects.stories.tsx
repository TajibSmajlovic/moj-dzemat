import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { ProjectPage } from "#app/components/layout/project-page";
import { ShareButton } from "#app/components/share-button";
import { FundingSummary } from "#app/features/projects/components/funding-summary";
import { PostProjectPanel } from "#app/features/projects/components/post-project-panel";
import { ProjectCard } from "#app/features/projects/components/project-card";
import { ProjectFilter } from "#app/features/projects/components/project-filter";
import { ProjectsHomeSection } from "#app/features/projects/components/projects-home-section";

import { post } from "../fixtures/content";
import { contributions, project, projectCard } from "../fixtures/projects";

const meta = { title: "Public/Projects" } satisfies Meta;

export default meta;

const noPosts = { cards: [], photos: [] };

export const Complete: StoryObj = {
  render: () => (
    <ProjectPage
      project={project}
      posts={{
        cards: [post],
        photos: [{ id: "news-photo", altText: null, postTitle: post.title }],
      }}
    />
  ),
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

    await userEvent.click(canvas.getByRole("button", { name: "Kopiraj broj računa" }));
    await expect(await canvas.findByRole("button", { name: "Kopirano" })).toBeVisible();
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
            coverId: null,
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
            coverId: null,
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
export const Share: StoryObj = {
  render: () => <ShareButton title={project.name} />,
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: "Podijeli" });
    const page = within(document.body);

    await userEvent.click(button);
    const menu = await page.findByRole("dialog", { name: "Podijeli stranicu" });

    await expect(within(menu).getByRole("link", { name: "Viber" })).toHaveAttribute(
      "href",
      expect.stringContaining("viber://forward?text="),
    );
    await userEvent.click(within(menu).getByRole("button", { name: "Kopiraj link" }));
    await waitFor(() => expect(within(menu).getByText("Link je kopiran")).toBeVisible());
  },
};
