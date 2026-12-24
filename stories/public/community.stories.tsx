import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { AnnouncementBar } from "#app/features/announcements/components/announcement-bar";
import { ContactHomeTeaser } from "#app/features/contact/components/contact-home-teaser";
import { ContactPageContent } from "#app/features/contact/components/contact-page-content";
import { UpcomingHomeSection } from "#app/features/important-dates/components/upcoming-home-section";
import type { UpcomingEntry } from "#app/features/important-dates/upcoming";

import { announcement, communityInfo } from "../fixtures/content";
const meta = { title: "Public/Community" } satisfies Meta;

export default meta;
export const Announcement: StoryObj = {
  render: () => <AnnouncementBar announcement={announcement} />,
};
export const LongAnnouncement: StoryObj = {
  render: () => (
    <AnnouncementBar
      announcement={{
        message:
          "Pozivamo sve džematlije, njihove porodice i prijatelje da nam se pridruže na zajedničkom druženju i razgovoru o budućim aktivnostima našeg džemata.",
      }}
    />
  ),
};
const standaloneDate = {
  key: "standalone",
  day: "2026-10-10",
  dayPosition: -1,
  title: "Dan zajednice",
  description: "Druženje i razgovor o novim aktivnostima.",
  timeLabel: null,
  location: null,
  laterDays: [],
  announcement: null,
} satisfies UpcomingEntry;
const announcedEvent = {
  key: "announced",
  day: "2026-10-17",
  dayPosition: 540,
  title: "Upis u novu mektebsku godinu",
  description: null,
  timeLabel: "09:00–13:00",
  location: "Mekteb, prizemlje",
  laterDays: ["2026-10-18"],
  announcement: {
    href: "/objave/upis-u-mekteb",
    calendar: { google: "https://calendar.google.com/", file: "/resources/termin.ics" },
    signupHref: "/dolazim/upis",
  },
} satisfies UpcomingEntry;
const afterPrayer = {
  ...announcedEvent,
  key: "after-prayer",
  day: "2026-10-23",
  title: "Predavanje: odgoj u porodici",
  timeLabel: "poslije jacije",
  location: null,
  laterDays: [],
  announcement: { ...announcedEvent.announcement, signupHref: null },
} satisfies UpcomingEntry;

export const Upcoming: StoryObj = {
  render: () => (
    <UpcomingHomeSection
      todayYmd="2026-10-09"
      entries={[standaloneDate, announcedEvent, afterPrayer]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const [link] = canvas.getAllByText("Google kalendar");
    const [menu] = canvas.getAllByRole("button", { name: /^U kalendar/ });

    await expect(link).not.toBeVisible();
    await userEvent.click(menu!);
    await expect(link).toBeVisible();
  },
};
export const ManyUpcoming: StoryObj = {
  render: () => (
    <UpcomingHomeSection
      todayYmd="2026-10-09"
      entries={Array.from({ length: 8 }, (_, index) => ({
        ...standaloneDate,
        key: `date-${index}`,
        title: `Važan datum ${index + 1}`,
        description: null,
      }))}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText("Važan datum 5")).not.toBeVisible();
    await userEvent.click(canvas.getByText("Prikaži još (4)"));
    await expect(canvas.getByText("Važan datum 8")).toBeVisible();
  },
};
export const ContactPreview: StoryObj = {
  render: () => <ContactHomeTeaser info={communityInfo} />,
};
export const ContactDetails: StoryObj = {
  render: () => <ContactPageContent info={{ ...communityInfo, showLocation: true }} />,
};
export const MinimalContact: StoryObj = {
  render: () => (
    <ContactPageContent
      info={{ ...communityInfo, showAbout: false, showBank: false, contacts: [] }}
    />
  ),
};
