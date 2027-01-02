import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { QrPoster as Poster } from "#app/components/admin/qr-poster";
import { ContactPicker } from "#app/features/contact/admin/components/contact-picker";
import { AmountForm } from "#app/features/projects/admin/components/amount-form";
import { ContributionsForm } from "#app/features/projects/admin/components/contributions-form";
import { DeleteProject } from "#app/features/projects/admin/components/delete-project";
import { DraftChecklist } from "#app/features/projects/admin/components/draft-checklist";
import { FundingOverview } from "#app/features/projects/admin/components/funding-overview";
import {
  FundraisingOff,
  FundraisingStatus,
} from "#app/features/projects/admin/components/fundraising-status";
import { PhaseForm, PhasesEditor } from "#app/features/projects/admin/components/phases-editor";
import { PhotosEditor } from "#app/features/projects/admin/components/photos-editor";
import { ProjectForm } from "#app/features/projects/admin/components/project-form";
import {
  LinkedPosts,
  PostSearch,
} from "#app/features/projects/admin/components/project-posts-editor";
import { ProjectsAdminList } from "#app/features/projects/admin/components/projects-admin-list";
import { VisibilityButton } from "#app/features/projects/admin/components/visibility-button";
import { WorkStatus } from "#app/features/projects/admin/components/work-status";
import { projectImageHref } from "#app/features/projects/project-routes";

import { contacts } from "../fixtures/content";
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
  typeBadge: "Obavijest",
  thumbnailSrc: projectImageHref("demo"),
  isPublished: true,
  publishedAt: new Date("2026-09-01T12:00:00Z"),
  postHref: "/admin/objave/demo-post",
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
          coverSrc: null,
          activePhases: [],
          showOnHome: false,
          lastNewsOn: null,
        },
      ]}
      newPostHref={() => "/admin/objave/nova"}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole("button", { name: 'Više radnji za "Izgradnja divanhane"' }),
    );
    await expect(
      page.getByRole("menuitemcheckbox", { name: "Na početnoj stranici" }),
    ).toHaveAttribute("aria-checked", "true");
    await userEvent.click(page.getByRole("menuitem", { name: "Sakrij" }));
    await expect(page.getByRole("alertdialog")).toHaveTextContent("Sakriti projekat?");
    await userEvent.click(page.getByRole("button", { name: "Odustani" }));
  },
};
export const FirstPublication: StoryObj = {
  render: () => <VisibilityButton id="draft" slug="uredjenje-parka" visibility="draft" isReady />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);

    await userEvent.click(canvas.getByRole("button", { name: "Objavi" }));
    await expect(page.getByRole("alertdialog")).toHaveTextContent(
      "adresa /projekti/uredjenje-parka više se ne mijenja",
    );
    await userEvent.click(page.getByRole("button", { name: "Odustani" }));
  },
};
export const EmptyList: StoryObj = {
  render: () => <ProjectsAdminList projects={[]} newPostHref={() => ""} />,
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
export const DraftNeeds: StoryObj = {
  render: () => (
    <DraftChecklist projectId="draft" has={{ summary: true, body: false, cover: false }} />
  ),
};
export const Delete: StoryObj = {
  render: () => (
    <div className="space-y-6">
      <DeleteProject project={{ id: "draft", name: "Uređenje parka" }} hasConfirmedAmount={false} />
      <DeleteProject project={project} hasConfirmedAmount />
    </div>
  ),
};
export const Phases: StoryObj = {
  render: () => (
    <PhasesEditor phases={phases} newHref="/admin/projekti" editHref={() => "/admin/projekti"} />
  ),
};
export const ReorderPhases: StoryObj = {
  ...Phases,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Promijeni redoslijed" }));
    await expect(
      canvas.getByRole("button", { name: 'Pomjeri "Projekat i dozvole" gore' }),
    ).toHaveAttribute("aria-disabled", "true");
    await expect(canvas.getByRole("button", { name: 'Pomjeri "Temelji" gore' })).toHaveAttribute(
      "aria-disabled",
      "false",
    );
  },
};
export const NoPhases: StoryObj = {
  render: () => (
    <PhasesEditor phases={[]} newHref="/admin/projekti" editHref={() => "/admin/projekti"} />
  ),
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

    await expect(canvas.getByLabelText("Stanje na dan")).toHaveValue("2026-09-01");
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
      onCancel={fn()}
    />
  ),
};
const communityAccount = {
  account: "1290079401028494",
  recipient: "Džemat Primjer",
  bank: "Izmišljena banka",
  swift: null,
};

export const Contributions: StoryObj = {
  render: () => (
    <ContributionsForm
      canEditContacts
      settings={contributionSettings}
      communityAccount={null}
      contacts={contacts}
      contactPicker={
        <ContactPicker
          canEdit
          name="personalContactId"
          single
          contacts={contacts}
          chosen={["imam"]}
        />
      }
      lastResult={null}
      submitting={false}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Uredi: Uplata iz inostranstva" }));
    await userEvent.click(canvas.getByRole("button", { name: "Upiši IBAN domaćeg računa" }));
    await expect(canvas.getByLabelText("IBAN")).toHaveValue("BA391290079401028494");
    await userEvent.click(canvas.getByRole("radio", { name: "Račun džemata" }));
    await expect(canvas.queryByLabelText("IBAN")).not.toBeInTheDocument();
    await expect(
      canvas.getByRole("checkbox", { name: "Novi račun je provjeren i potvrđujem izmjenu" }),
    ).toBeVisible();

    const personal = within(canvas.getByRole("region", { name: "Lična donacija" }));

    await expect(personal.getByText("Primjer Osoba, +387 61 000 000")).toBeVisible();
    await userEvent.click(personal.getByRole("button", { name: "Uredi: Lična donacija" }));
    await userEvent.click(personal.getByRole("radio", { name: /^Gasalka/ }));
    await expect(personal.getByRole("radio", { name: /^Imam/ })).not.toBeChecked();
    await expect(personal.getByText("Gasalka, +387 61 000 002")).toBeVisible();
  },
};
export const FirstContributions: StoryObj = {
  render: () => (
    <ContributionsForm
      canEditContacts
      settings={null}
      communityAccount={communityAccount}
      contacts={contacts}
      contactPicker={<ContactPicker canEdit name="personalContactId" single contacts={contacts} />}
      lastResult={null}
      submitting={false}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole("radio", { name: "Račun džemata" })).toBeChecked();
    await userEvent.click(canvas.getByRole("radio", { name: "Poseban račun za ovaj projekat" }));
    await userEvent.click(canvas.getByRole("checkbox", { name: "Prikaži: Uplata iz BiH" }));
    await expect(canvas.getByLabelText("Broj računa")).toBeVisible();
    await userEvent.click(canvas.getByRole("checkbox", { name: "Prikaži: Lična donacija" }));
    await userEvent.click(canvas.getByRole("button", { name: "Sačuvaj način uplate" }));
    await expect(
      canvas.getByRole("group", { name: "Ko prima donaciju?" }),
    ).toHaveAccessibleDescription("Odaberite osobu.");
    await expect(canvas.getByRole("button", { name: "Dodaj broj: Odbor džemata" })).toBeVisible();
  },
};
export const ChangeWorkStatus: StoryObj = {
  render: () => <WorkStatus id="demo-project" status="active" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);

    await userEvent.click(canvas.getByRole("button", { name: "Status radova: U toku. Promijeni" }));
    await expect(page.getByRole("menuitemradio", { name: /^U toku/ })).toBeChecked();
    await expect(page.getByRole("menuitemradio", { name: /^Završen/ })).toHaveTextContent(
      "Projekat prelazi među završene.",
    );
    await userEvent.keyboard("{Escape}");
  },
};
export const StopFundraising: StoryObj = {
  render: () => <FundraisingStatus fundraising="active" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole("button", { name: "Status prikupljanja: Aktivno. Promijeni" }),
    );
    await userEvent.click(page.getByRole("menuitemradio", { name: /^Obustavljeno/ }));
    await expect(page.getByRole("alertdialog")).toHaveTextContent(
      "Podaci za uplatu nestaju sa stranice projekta",
    );
    await userEvent.click(page.getByRole("button", { name: "Odustani" }));
    // The page stays hidden from assistive technology until the closing dialog is gone.
    await expect(
      await canvas.findByRole("button", { name: "Status prikupljanja: Aktivno. Promijeni" }),
    ).toHaveFocus();
  },
};
export const NoFundraising: StoryObj = {
  render: () => <FundraisingOff hasEarlierData={false} />,
};

const historyEntry = (id: number, raised: number | null, goal: number | null) => ({
  id,
  raised,
  goal,
  asOf: raised === null ? null : new Date(`2026-0${id}-01T00:00:00Z`),
  createdAt: new Date(`2026-0${id}-01T12:00:00Z`),
  editor: { name: "Primjer urednika", email: "urednik@example.invalid" },
});

export const AmountAndHistory: StoryObj = {
  render: () => (
    <FundingOverview
      history={[
        historyEntry(5, 1_250_000, 5_000_000),
        historyEntry(4, 1_250_000, 4_000_000),
        historyEntry(3, 1_300_000, null),
        { ...historyEntry(2, 1_000_000, null), editor: null },
      ]}
      newAmountHref="/admin/projekti"
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const rows = () =>
      canvas
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.textContent);

    await expect(rows()).toHaveLength(3);
    await userEvent.click(canvas.getByRole("button", { name: "Prikaži sve (4)" }));
    const [goalOnly, lowered, raised, first] = rows();

    await expect(goalOnly).toContain("Cilj 50.000 KM");
    await expect(lowered).toContain("−500 KM · Cilj 40.000 KM");
    await expect(raised).toContain("+3.000 KM");
    await expect(first).toContain("Prvi iznos");
  },
};
export const NoAmount: StoryObj = {
  render: () => <FundingOverview history={[]} newAmountHref="/admin/projekti" />,
};
export const Posts: StoryObj = {
  render: () => (
    <div className="space-y-8">
      <LinkedPosts
        newPostHref="/admin/objave/nova"
        linkHref="/admin/projekti"
        posts={[
          { ...listedPost, hasTypedAccount: false, isAppeal: false },
          {
            ...listedPost,
            id: "appeal",
            title: "Sergija za temelje",
            typeBadge: "Sergija",
            thumbnailSrc: null,
            isPublished: false,
            hasTypedAccount: true,
            isAppeal: true,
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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole("button", { name: 'Ukloni vezu s "Sergija za temelje"' }),
    );
    await expect(page.getByRole("alertdialog")).toHaveTextContent(
      "Uz ovu sergiju više se neće prikazivati podaci za uplatu.",
    );
    await userEvent.click(page.getByRole("button", { name: "Odustani" }));
  },
};
const photosEditor = {
  photos: [
    { id: "cover", altText: "Ilustracija divanhane za primjer" },
    { id: "photo", altText: null },
  ],
  editedId: null,
  editHref: () => "/admin/projekti",
  onClose: fn(),
  submitting: false,
};

export const Photos: StoryObj = { render: () => <PhotosEditor {...photosEditor} /> };
export const EditPhoto: StoryObj = {
  render: () => <PhotosEditor {...photosEditor} editedId="photo" />,
};
export const NoPhotos: StoryObj = {
  render: () => <PhotosEditor {...photosEditor} photos={[]} />,
};
export const QrPoster: StoryObj = {
  render: () => (
    <Poster
      title={project.name}
      callToAction="Skenirajte i pratite projekat"
      fileName={project.slug}
      url="https://primjer.invalid/projekti/izgradnja-divanhane"
      // A stand-in: the real code is generated on the server.
      svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 3"><path d="M0 0h1v1H0zM2 0h1v1H2zM1 1h1v1H1zM0 2h1v1H0z"/></svg>'
    />
  ),
};
