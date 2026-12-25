import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { EventActions } from "#app/features/posts/admin/components/event-actions";
import { EventsAdminList } from "#app/features/posts/admin/components/events-admin-list";
import { SignupEditorForm } from "#app/features/posts/admin/components/signup-editor-form";
import { SignupRow } from "#app/features/posts/admin/components/signup-row";
import { SignupSettingsForm } from "#app/features/posts/admin/components/signup-settings-form";
import { SignupSummary } from "#app/features/posts/admin/components/signup-summary";
import { WaitingNames } from "#app/features/posts/admin/components/waiting-names";
import type {
  AdminEventRow,
  AdminEventSignups,
} from "#app/features/posts/admin/event-admin.server";

import { adminEvent, adminSignups, signupEvent } from "../fixtures/event-signups";

const meta = {
  title: "Admin/Events",
  parameters: { demo: { path: "/admin/dogadjaji/iftar" } },
} satisfies Meta;

export default meta;

const SEEN_AT = Date.parse("2026-09-09T10:00:00Z");

const eventRow: AdminEventRow = {
  id: "iftar",
  title: "Zajednički iftar",
  status: "published",
  dates: [signupEvent],
  signups: { people: 19, capacity: 60 },
  waitingNames: 2,
};
const on = (day: string) => [{ ...signupEvent, id: day, day }];

export const List: StoryObj = {
  render: () => (
    <EventsAdminList
      todayYmd="2026-09-09"
      events={[
        eventRow,
        {
          ...eventRow,
          id: "draft",
          title: "Izlet u Primjerovo",
          status: "draft",
          dates: [],
          signups: null,
          waitingNames: 0,
        },
        {
          ...eventRow,
          id: "course",
          title: "Kurs prve pomoći za sve koji žele naučiti kako pomoći",
          dates: [...on("2026-10-02"), ...on("2026-10-03"), ...on("2026-10-09")],
          signups: { people: 7, capacity: null },
          waitingNames: 0,
        },
        { ...eventRow, id: "past", title: "Mevlud", dates: on("2026-08-12"), waitingNames: 0 },
        { ...eventRow, id: "older", title: "Tribina", dates: on("2025-11-12"), waitingNames: 0 },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText("2 imena čekaju")).toBeVisible();
    await expect(canvas.getByText("Datum još nije upisan")).toBeVisible();
    await userEvent.click(canvas.getByText("Prikaži još (1)"));
    await expect(canvas.getByRole("heading", { name: "2025." })).toBeVisible();
  },
};
export const EmptyList: StoryObj = {
  render: () => <EventsAdminList todayYmd="2026-09-09" events={[]} />,
};
export const Actions: StoryObj = {
  render: () => <EventActions event={adminEvent} notifiesOnPublish={false} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Više radnji za događaj" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Obriši događaj" }));
    await expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "zajedno s prijavama (19 osoba)",
    );
    await userEvent.click(screen.getByRole("button", { name: "Odustani" }));
  },
};
export const DraftActions: StoryObj = {
  render: () => <EventActions event={{ ...adminEvent, status: "draft" }} notifiesOnPublish />,
};

function Summary(props: Partial<AdminEventSignups>) {
  return (
    <SignupSummary
      event={adminEvent}
      signups={{ ...adminSignups, ...props }}
      newHref="?new=1"
      settingsHref="?postavke=1"
    />
  );
}

export const Signups: StoryObj = {
  render: () => <Summary />,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Više radnji za prijave" }),
    );
    await expect(await screen.findByRole("menuitem", { name: "Zatvori prijave" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
  },
};
export const NobodyYet: StoryObj = {
  render: () => <Summary people={0} entries={[]} state={{ kind: "open", placesLeft: 60 }} />,
};
export const Closed: StoryObj = {
  render: () => <Summary closedByEditor state={{ kind: "closed" }} />,
};
export const WithoutDate: StoryObj = {
  render: () => <Summary deletedOn={null} state={{ kind: "closed" }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.queryByRole("link", { name: "Postavke" })).toBeNull();
    await expect(canvas.getByRole("link", { name: "Dodaj prijavu" })).toBeVisible();
  },
};
export const NamesDeleted: StoryObj = {
  render: () => (
    <Summary deletedOn="2026-09-01" namesDeleted entries={[]} state={{ kind: "finished" }} />
  ),
};
export const NamesWaiting: StoryObj = {
  render: () => <WaitingNames signups={adminSignups.entries} seenAt={SEEN_AT} />,
};
export const ManyNamesWaiting: StoryObj = {
  render: () => (
    <WaitingNames
      seenAt={SEEN_AT}
      signups={Array.from({ length: 8 }, (_, index) => ({
        ...adminSignups.entries[0]!,
        id: `waiting-${index}`,
        nameDisplay: "full",
      }))}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByText("Prikaži još (3)"));
    await expect(
      canvas.getAllByRole("button", { name: /^Odobri.*Primjer Primjerić$/ }),
    ).toHaveLength(8);
    await userEvent.click(canvas.getByRole("button", { name: "Odobri sve" }));
    await expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "Prikazati ova puna imena?",
    );
    await userEvent.click(screen.getByRole("button", { name: "Odustani" }));
  },
};
export const People: StoryObj = {
  render: () => (
    <AdminPanel>
      <ul className="divide-border divide-y">
        {adminSignups.entries.map((signup) => (
          <SignupRow key={signup.id} signup={signup} editHref={`?edit=${signup.id}`} namesPublic />
        ))}
      </ul>
    </AdminPanel>
  ),
};

const form = { lastResult: null, submitting: false, onCancel: fn() };
const days = { startsOn: signupEvent.day, endsOn: signupEvent.day };

export const TurnOn: StoryObj = {
  render: () => <SignupSettingsForm {...form} days={days} signups={null} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByLabelText("Prijave traju do")).toHaveValue(
      "2026-09-18",
    );
  },
};
export const LastDayCleared: StoryObj = {
  render: () => (
    <div className="max-w-sm">
      <SignupSettingsForm {...form} days={days} signups={null} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const lastDay = canvas.getByLabelText("Prijave traju do");
    const places = canvas.getByLabelText("Broj mjesta (nije obavezno)");

    await userEvent.click(lastDay);
    await userEvent.tab();
    const { top } = places.getBoundingClientRect();

    await userEvent.clear(lastDay);
    await expect(await canvas.findByText("Upišite do kada traju prijave.")).toBeVisible();
    await expect(places.getBoundingClientRect().top).toBe(top);
  },
};
export const Settings: StoryObj = {
  render: () => <SignupSettingsForm {...form} days={days} signups={adminSignups} />,
};

const editor = {
  ...form,
  namesPublic: true,
  createId: "bed2c4a0-eab4-46c2-a650-3dad55cf64c2",
  seenAt: SEEN_AT,
};

export const EnterSomeone: StoryObj = {
  render: () => <SignupEditorForm {...editor} signup={null} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("checkbox", { name: "Stavi na javni spisak" }));
    await expect(canvas.getByRole("radio", { name: /^Samo inicijali/ })).toBeChecked();
  },
};
export const EditSomeone: StoryObj = {
  render: () => <SignupEditorForm {...editor} signup={adminSignups.entries.at(-1)!} />,
};
export const ChangedMeanwhile: StoryObj = {
  render: () => (
    <SignupEditorForm
      {...editor}
      signup={adminSignups.entries.at(-1)!}
      lastResult={{
        status: "error",
        initialValue: { name: "Znanac Primjerić", people: "2" },
        error: {
          "": [
            "Prijava se u međuvremenu promijenila, pa vaša izmjena nije sačuvana. Zatvorite je i otvorite ponovo da vidite novo stanje.",
          ],
        },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("alert")).toBeVisible();
  },
};
