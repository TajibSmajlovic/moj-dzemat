import type { ComponentProps } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { AttendeeList } from "#app/features/posts/signups/components/attendee-list";
import { SignupSection } from "#app/features/posts/signups/components/signup-section";

import { ownSignup, signupEvent, signupSettings } from "../fixtures/event-signups";

const meta = {
  title: "Public/Event sign-ups",
  parameters: { demo: { path: "/dolazim/iftar" } },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-2xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta;

export default meta;

type SectionProps = ComponentProps<typeof SignupSection>;

function Section(props: Partial<SectionProps>) {
  return (
    <SignupSection
      pagePath="/dolazim/iftar"
      event={{
        title: "Zajednički iftar",
        endsOn: signupEvent.day,
        calendar: { google: "https://calendar.google.com/", file: "/resources/termin.ics" },
      }}
      settings={signupSettings}
      state={{ kind: "open", placesLeft: 43 }}
      view={{ kind: "new" }}
      own={[]}
      notice={null}
      lastResult={null}
      newSignup={{
        createId: "bed2c4a0-eab4-46c2-a650-3dad55cf64c2",
        honeypot: { website__hp: "", website__hp_ts: "primjer" },
      }}
      reminderOffer={null}
      {...props}
    />
  );
}

export const NewSignup: StoryObj = {
  render: () => <Section />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const people = canvas.getByLabelText("Koliko vas dolazi?");

    await userEvent.click(canvas.getByRole("button", { name: "Jedna osoba više" }));
    await expect(people).toHaveValue("2");
    await userEvent.type(canvas.getByLabelText("Ime i prezime"), "Džemila Primjerić");
    await userEvent.click(canvas.getByRole("checkbox", { name: "Stavite me na javni spisak" }));
    await expect(canvas.getByRole("radio", { name: /^Samo inicijali/ })).toBeChecked();
    await expect(canvas.getByText("Džemila Primjerić + 1")).toBeVisible();
    await userEvent.clear(people);
    await userEvent.click(canvas.getByRole("button", { name: "Prijavi dolazak" }));
    await expect(await canvas.findByText("Upišite broj osoba.")).toBeVisible();
    await userEvent.click(canvas.getByText("Već ste prijavljeni s drugog uređaja?"));
    await expect(canvas.getByText(/preko linka koji ste poslali sebi/)).toBeVisible();
  },
};
export const WithoutPublicList: StoryObj = {
  render: () => <Section settings={{ ...signupSettings, namesPublic: false }} />,
};
export const SignedUp: StoryObj = {
  render: () => (
    <Section
      view={{ kind: "overview" }}
      own={[
        { ...ownSignup, nameDisplay: "full" },
        {
          ...ownSignup,
          id: "other",
          name: "Uzorka Uzorković",
          people: 1,
          nameDisplay: "full",
          nameApproved: true,
        },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByText(/čeka odobrenje/)).toHaveLength(1);
  },
};
export const Change: StoryObj = {
  render: () => <Section view={{ kind: "edit", signup: ownSignup }} own={[ownSignup]} />,
};
export const Cancel: StoryObj = {
  render: () => <Section view={{ kind: "cancel", signup: ownSignup }} own={[ownSignup]} />,
};
export const Cancelled: StoryObj = { render: () => <Section view={{ kind: "cancelled" }} /> };
export const Lost: StoryObj = { render: () => <Section view={{ kind: "lost" }} /> };
export const Full: StoryObj = {
  render: () => (
    <Section
      state={{ kind: "full" }}
      view={{ kind: "overview" }}
      notice="Prijava nije sačuvana, jer se stanje u međuvremenu promijenilo."
    />
  ),
};
export const Closed: StoryObj = {
  render: () => <Section state={{ kind: "closed" }} view={{ kind: "overview" }} />,
};
export const Finished: StoryObj = {
  render: () => (
    <Section state={{ kind: "finished" }} view={{ kind: "overview" }} own={[ownSignup]} />
  ),
};
export const Attendees: StoryObj = {
  render: () => (
    <AttendeeList
      people={17}
      listed={[
        { name: "Dž. P.", people: 4 },
        { name: "P. P.", people: 1 },
        { name: "P. P.", people: 2 },
        { name: "Uzorka Uzorković", people: 5 },
      ]}
    />
  ),
};
export const NobodyOnTheList: StoryObj = {
  render: () => <AttendeeList people={17} listed={[]} />,
};
