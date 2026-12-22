import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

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
const meta = { title: "Admin/Community", parameters: { demo: { path: "/admin" } } } satisfies Meta;

export default meta;
export const Announcements: StoryObj = {
  render: () => (
    <AnnouncementList
      announcements={[announcement, { ...announcement, id: "inactive", isActive: false }]}
      deletingId={null}
      onEdit={fn()}
    />
  ),
};
export const EmptyAnnouncements: StoryObj = {
  render: () => <AnnouncementList announcements={[]} deletingId={null} onEdit={fn()} />,
};
export const NewAnnouncement: StoryObj = {
  render: () => (
    <AnnouncementForm announcement={null} lastResult={null} submitting={false} onCancel={fn()} />
  ),
};
export const EditAnnouncement: StoryObj = {
  render: () => (
    <AnnouncementForm
      announcement={announcement}
      lastResult={null}
      submitting={false}
      onCancel={fn()}
    />
  ),
};
export const Dates: StoryObj = {
  render: () => (
    <ImportantDateList
      importantDates={[
        importantDate,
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
  render: () => (
    <ImportantDateForm importantDate={null} lastResult={null} submitting={false} onCancel={fn()} />
  ),
};
export const EditDate: StoryObj = {
  render: () => (
    <ImportantDateForm
      importantDate={importantDate}
      lastResult={null}
      submitting={false}
      onCancel={fn()}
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
      canvas.getByText("Unesite broj. Posjetioci ga zovu direktno iz upute."),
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
  },
};
