import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { AnnouncementForm } from "#app/features/announcements/admin/components/announcement-form";
import { AnnouncementList } from "#app/features/announcements/admin/components/announcement-list";
import {
  ContactForm,
  DeleteContactButton,
} from "#app/features/contact/admin/components/contact-form";
import { ContactSectionForm } from "#app/features/contact/admin/components/contact-section-forms";
import { ContactSectionsList } from "#app/features/contact/admin/components/contact-sections-list";
import { ContactsList } from "#app/features/contact/admin/components/contacts-list";
import { ImportantDateForm } from "#app/features/important-dates/admin/components/important-date-form";
import { ImportantDateList } from "#app/features/important-dates/admin/components/important-date-list";

import { announcement, communityInfo, contacts, importantDate } from "../fixtures/content";

const newId = "00000000-0000-4000-8000-000000000001";
const inactiveAnnouncement = { ...announcement, id: "inactive", isActive: false, canNotify: true };
const remindedDate = {
  ...importantDate,
  id: "reminded",
  title: "Iftar u džamiji",
  reminder: "previous" as const,
  reminderMessage: "Sutra je zajednički iftar u 16:30.",
  nextReminderAt: new Date("2027-10-09T16:00:00Z"),
};

const announcementPanel = {
  createId: newId,
  pushEnabled: true,
  announcement,
  lastResult: null,
  submitting: false,
  onCancel: fn(),
};
const datePanel = {
  canSchedule: true,
  createId: newId,
  importantDate: remindedDate,
  lastResult: null,
  submitting: false,
  onCancel: fn(),
};

const meta = { title: "Admin/Community", parameters: { demo: { path: "/admin" } } } satisfies Meta;

export default meta;
export const Announcements: StoryObj = {
  render: () => (
    <AnnouncementList
      announcements={[announcement, inactiveAnnouncement]}
      deletingId={null}
      onEdit={fn()}
    />
  ),
};
export const EmptyAnnouncements: StoryObj = {
  render: () => <AnnouncementList announcements={[]} deletingId={null} onEdit={fn()} />,
};
export const NewAnnouncement: StoryObj = {
  render: () => <AnnouncementForm {...announcementPanel} pushEnabled={false} announcement={null} />,
};
export const EditAnnouncement: StoryObj = {
  render: () => <AnnouncementForm {...announcementPanel} />,
};
export const ActivateWithAlert: StoryObj = {
  render: () => (
    <AnnouncementForm {...announcementPanel} activate announcement={inactiveAnnouncement} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("checkbox", { name: "Aktivna" }));
    await expect(canvas.queryByRole("checkbox", { name: /Pošalji obavijest/ })).toBeNull();
    await userEvent.click(canvas.getByRole("checkbox", { name: "Aktivna" }));
    await expect(canvas.getByRole("checkbox", { name: /Pošalji obavijest/ })).toBeVisible();
  },
};
export const AlertAlreadyRequested: StoryObj = {
  render: () => (
    <AnnouncementForm
      {...announcementPanel}
      announcement={{ ...inactiveAnnouncement, notified: true, canNotify: false }}
    />
  ),
};
export const StaleAnnouncementEdit: StoryObj = {
  render: () => (
    <AnnouncementForm
      {...announcementPanel}
      lastResult={{
        status: "error",
        initialValue: { message: announcement.message },
        error: {
          "": ["Poruka je u međuvremenu izmijenjena. Osvježite stranicu i pokušajte ponovo."],
        },
      }}
    />
  ),
};
export const Dates: StoryObj = {
  render: () => (
    <ImportantDateList
      importantDates={[
        importantDate,
        remindedDate,
        {
          ...importantDate,
          id: "past",
          title: "Završeno druženje",
          date: new Date("2025-01-01T00:00:00Z"),
          recursYearly: false,
        },
      ]}
      deletingId={null}
      getEditHref={(id) => "/admin/vazni-datumi/" + id}
    />
  ),
};
export const EmptyDates: StoryObj = {
  render: () => (
    <ImportantDateList
      importantDates={[]}
      deletingId={null}
      getEditHref={(id) => "/admin/vazni-datumi/" + id}
    />
  ),
};
export const NewDate: StoryObj = {
  render: () => <ImportantDateForm {...datePanel} canSchedule={false} importantDate={null} />,
};
export const EditDate: StoryObj = {
  render: () => <ImportantDateForm {...datePanel} importantDate={importantDate} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.queryByLabelText(/Poruka podsjetnika/)).toBeNull();
    await userEvent.selectOptions(canvas.getByLabelText("Kada poslati"), "previous");
    await expect(canvas.getByLabelText(/Poruka podsjetnika/)).toBeVisible();
  },
};
export const DateWithReminder: StoryObj = {
  render: () => <ImportantDateForm {...datePanel} />,
};
export const ReminderSlotPassed: StoryObj = {
  render: () => (
    <ImportantDateForm
      {...datePanel}
      importantDate={{
        ...remindedDate,
        recursYearly: false,
        date: new Date("2026-09-01T00:00:00Z"),
      }}
      lastResult={{
        status: "error",
        initialValue: { reminder: "same", title: remindedDate.title, date: "2026-09-01" },
        error: { reminder: ["Vrijeme podsjetnika je prošlo. Odaberite drugi termin."] },
      }}
    />
  ),
};
const contactPanel = { lastResult: null, submitting: false, onCancel: fn() };
const contactHref = (edited: string) => `/admin/kontakt?uredi=${edited}`;

export const ContactPage: StoryObj = {
  render: () => (
    <div className="space-y-8">
      <ContactsList contacts={contacts} newHref={contactHref("novi")} editHref={contactHref} />
      <ContactSectionsList info={communityInfo} editHref={contactHref} />
    </div>
  ),
};
export const EmptyContacts: StoryObj = {
  render: () => <ContactsList contacts={[]} newHref={contactHref("novi")} editHref={contactHref} />,
};
export const EditContact: StoryObj = {
  render: () => (
    <ContactForm
      {...contactPanel}
      contact={contacts[0]}
      intent="save-contact"
      phoneRequired
      removal={<DeleteContactButton contact={contacts[0]!} />}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.clear(canvas.getByLabelText("Telefon"));
    await userEvent.click(canvas.getByRole("button", { name: "Sačuvaj" }));
    await expect(
      canvas.getByText("Unesite broj. Posjetioci ga zovu iz upute ili s projekta."),
    ).toBeVisible();
  },
};
export const DifferentAccount: StoryObj = {
  render: () => <ContactSectionForm {...contactPanel} section="bank" info={communityInfo} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const account = canvas.getByLabelText("IBAN / broj računa");
    const question = "Novi račun je provjeren i potvrđujem izmjenu";

    await expect(canvas.queryByLabelText(question)).not.toBeInTheDocument();
    await userEvent.clear(account);
    await userEvent.type(account, "1290079401028591");
    await expect(canvas.getByLabelText(question)).toBeVisible();

    const problem = "Mijenjate račun za uplate. Provjerite broj i potvrdite izmjenu.";

    const next = canvas.getByLabelText("Primalac");
    const space = () => next.getBoundingClientRect().top - account.getBoundingClientRect().top;
    const before = space();

    await userEvent.click(canvas.getByRole("button", { name: "Sačuvaj" }));
    await expect(await canvas.findByText(problem)).toBeVisible();
    await expect(space()).toBe(before);
    await expect(canvas.getByLabelText(question)).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(canvas.getByLabelText(question)).toBeChecked();
    await waitFor(() => expect(canvas.queryByText(problem)).not.toBeInTheDocument());
  },
};
