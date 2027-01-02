import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, within } from "storybook/test";

import { ContactPicker } from "#app/features/contact/admin/components/contact-picker";
import { GuideForm } from "#app/features/guides/admin/components/guide-form";
import { GuideTopicPicker } from "#app/features/guides/admin/components/guide-topic-picker";
import { GuidesAdminList } from "#app/features/guides/admin/components/guides-admin-list";
import { GUIDE_TOPICS } from "#app/features/guides/admin/guide-topics";
import { PrayerTimesForm } from "#app/features/prayer-times/admin/components/prayer-times-form";

import { contacts } from "../fixtures/content";
import { guide, guides } from "../fixtures/guides";

const meta = {
  title: "Admin/Guides and prayer times",
  parameters: { demo: { path: "/admin/vodic" } },
} satisfies Meta;

export default meta;

const form = { lastResult: null, submitting: false, cancelTo: "/admin/vodic" };

export const List: StoryObj = {
  render: () => (
    <GuidesAdminList
      guides={[...guides, { ...guide, id: "draft", visibility: "draft", reviewedOn: null }]}
    />
  ),
};
export const EmptyList: StoryObj = { render: () => <GuidesAdminList guides={[]} /> };
export const Topics: StoryObj = {
  render: () => (
    <GuideTopicPicker
      guides={[guide, { ...guide, id: "draft", topic: "akika", visibility: "draft" }]}
    />
  ),
};
export const EditGuide: StoryObj = {
  render: () => (
    <GuideForm
      canEditContacts
      {...form}
      guide={guide}
      contactPicker={
        <ContactPicker canEdit name="contacts" contacts={contacts} chosen={["imam"]} />
      }
    />
  ),
};
export const PreparedText: StoryObj = {
  render: () => (
    <GuideForm
      canEditContacts
      {...form}
      template={GUIDE_TOPICS.vjencanje.text}
      contactPicker={
        <ContactPicker
          canEdit
          name="contacts"
          contacts={contacts}
          suggestedRoles={GUIDE_TOPICS.vjencanje.roles}
        />
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole("checkbox", { name: /^Imam/ })).toBeChecked();
    await expect(canvas.getByRole("checkbox", { name: /^Gasalka/ })).not.toBeChecked();
    await expect(canvas.getByRole("button", { name: "Dodaj broj: Odbor džemata" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Dodaj: Medžlis" }));
    await expect(await screen.findByLabelText("Ko je to")).toHaveValue("Medžlis");
    await userEvent.click(screen.getByRole("button", { name: "Odustani" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Sačuvaj i objavi" }));
    await expect(canvas.getByText(/Dopunite ili obrišite mjesta/)).toBeVisible();
  },
};
export const PrayerTimes: StoryObj = {
  render: () => (
    <PrayerTimesForm
      times={{
        sabahMinute: 375,
        dzumaWinterMinute: 720,
        dzumaSummerMinute: 780,
        teravijaMinute: null,
        teravijaFrom: null,
        teravijaUntil: null,
        bajramMinute: null,
        bajramOn: null,
      }}
      lastResult={null}
      submitting={false}
    />
  ),
};
