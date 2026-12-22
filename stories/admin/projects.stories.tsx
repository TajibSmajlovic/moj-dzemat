import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { AmountForm } from "#app/features/projects/admin/components/amount-form";
import { ContributionsForm } from "#app/features/projects/admin/components/contributions-form";
import { FundingHistory } from "#app/features/projects/admin/components/funding-history";
import { PhaseForm, PhaseList } from "#app/features/projects/admin/components/phases-editor";
import { PhotosEditor } from "#app/features/projects/admin/components/photos-editor";
import { ProjectForm } from "#app/features/projects/admin/components/project-form";
import {
  LinkedPosts,
  PostSearch,
} from "#app/features/projects/admin/components/project-posts-editor";
import { ProjectQrPoster } from "#app/features/projects/admin/components/project-qr-poster";
import { ProjectsAdminList } from "#app/features/projects/admin/components/projects-admin-list";

import { adminProject, contributionSettings, phases, project } from "../fixtures/projects";

const meta = {
  title: "Admin/Projects",
  parameters: { demo: { path: "/admin/projekti" } },
} satisfies Meta;

export default meta;

const current = adminProject.funding;
const listedPost = {
  id: "demo-post",
  title: "Prvi planovi divanhane",
  typeLabel: "Obavijest",
  isPublished: true,
  publishedAt: new Date("2026-09-01T12:00:00Z"),
  editHref: "/admin/objave/demo-post",
};

export const List: StoryObj = {
  render: () => (
    <ProjectsAdminList
      projects={[
        adminProject,
        {
          ...adminProject,
          id: "draft",
          name: "Uređenje parka",
          visibility: "draft",
          status: "preparing",
          fundraising: "none",
          funding: null,
          hasConfirmedAmount: false,
          showOnHome: false,
          lastNewsOn: null,
        },
      ]}
      deletingId={null}
      newPostHref={() => "/admin/objave/nova"}
    />
  ),
};
export const EmptyList: StoryObj = {
  render: () => <ProjectsAdminList projects={[]} deletingId={null} newPostHref={() => ""} />,
};
export const NewProject: StoryObj = {
  render: () => <ProjectForm lastResult={null} submitting={false} cancelTo="/admin/projekti" />,
};
export const EditPublished: StoryObj = {
  render: () => (
    <ProjectForm
      project={{ ...project, visibility: "published" }}
      lastResult={null}
      submitting={false}
      cancelTo="/admin/projekti"
    />
  ),
};
export const Phases: StoryObj = {
  render: () => <PhaseList phases={phases} editHref={() => "/admin/projekti"} />,
};
export const NoPhases: StoryObj = {
  render: () => <PhaseList phases={[]} editHref={() => "/admin/projekti"} />,
};
export const EditPhase: StoryObj = {
  render: () => (
    <PhaseForm phase={phases[2] ?? null} lastResult={null} submitting={false} onCancel={fn()} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.selectOptions(canvas.getByLabelText("Status"), "completed");
    await expect(canvas.getByLabelText("Datum završetka")).toHaveValue("2026-09-09");
  },
};
export const LowerAmount: StoryObj = {
  render: () => (
    <AmountForm
      projectId="demo-project"
      current={current}
      lastResult={null}
      stale={false}
      submitting={false}
      onCancel={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const amount = canvas.getByLabelText("Ukupno prikupljeno (KM)");

    await userEvent.clear(amount);
    await userEvent.type(amount, "12.000");
    await expect(canvas.getByLabelText("Pregled izmjene")).toHaveTextContent("−500 KM");
    await expect(canvas.queryByRole("checkbox")).not.toBeInTheDocument();
    await userEvent.tab();
    await expect(canvas.getByRole("checkbox")).toBeVisible();
    await expect(canvas.getByLabelText("Stanje na dan")).toHaveValue("2026-09-09");
  },
};
export const StaleAmount: StoryObj = {
  render: () => (
    <AmountForm
      projectId="demo-project"
      current={current}
      lastResult={null}
      stale
      submitting={false}
    />
  ),
};
export const Contributions: StoryObj = {
  render: () => (
    <ContributionsForm
      fundraising="active"
      settings={contributionSettings}
      communityAccount={null}
      lastResult={null}
      submitting={false}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Upiši IBAN domaćeg računa" }));
    await expect(canvas.getByLabelText("IBAN")).toHaveValue("BA391290079401028494");
    await userEvent.selectOptions(canvas.getByLabelText("Račun za uplate"), "community");
    await expect(canvas.getByRole("alert")).toHaveTextContent("nema javnog računa");
    await expect(
      canvas.getByRole("checkbox", { name: "Novi račun je provjeren i potvrđujem izmjenu" }),
    ).toBeVisible();
  },
};
export const History: StoryObj = {
  render: () => (
    <FundingHistory
      entries={[
        {
          id: 2,
          raised: 1_250_000,
          goal: 5_000_000,
          asOf: new Date("2026-09-01T00:00:00Z"),
          createdAt: new Date("2026-09-01T12:00:00Z"),
          editor: { name: "Primjer urednika", email: "urednik@example.invalid" },
        },
        {
          id: 1,
          raised: 1_000_000,
          goal: 5_000_000,
          asOf: new Date("2026-08-01T00:00:00Z"),
          createdAt: new Date("2026-08-01T12:00:00Z"),
          editor: null,
        },
      ]}
    />
  ),
};
export const Posts: StoryObj = {
  render: () => (
    <div className="space-y-8">
      <LinkedPosts
        posts={[
          { ...listedPost, hasTypedAccount: false },
          {
            ...listedPost,
            id: "appeal",
            title: "Sergija za temelje",
            typeLabel: "Sergija",
            isPublished: false,
            hasTypedAccount: true,
          },
        ]}
      />
      <PostSearch
        action="/admin/projekti"
        query="parking"
        results={[
          { ...listedPost, id: "found", title: "Akcija za parking", otherProject: "Parking" },
        ]}
      />
    </div>
  ),
};
export const Photos: StoryObj = {
  render: () => (
    <PhotosEditor
      photos={[
        { id: "cover", altText: "Ilustracija divanhane za primjer" },
        { id: "photo", altText: null },
      ]}
    />
  ),
};
export const QrPoster: StoryObj = {
  render: () => (
    <ProjectQrPoster
      name={project.name}
      slug={project.slug}
      url="https://primjer.invalid/projekti/izgradnja-divanhane"
      // A stand-in: the real code is generated on the server.
      svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 3"><path d="M0 0h1v1H0zM2 0h1v1H2zM1 1h1v1H1zM0 2h1v1H0z"/></svg>'
    />
  ),
};
