import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { GuideArticle } from "#app/features/guides/components/guide-article";
import { GuideList } from "#app/features/guides/components/guide-list";
import { GuidesHomeSection } from "#app/features/guides/components/guides-home-section";
import { PrayerTimesStrip } from "#app/features/prayer-times/components/prayer-times-strip";
import { LatestAnswers } from "#app/features/qa/components/latest-answers";

import { question } from "../fixtures/content";
import { guide, guides } from "../fixtures/guides";

const meta = { title: "Public/Guides and prayer times" } satisfies Meta;

export default meta;

export const HomeSection: StoryObj = {
  render: () => (
    <GuidesHomeSection guides={guides} answers={<LatestAnswers questions={[question]} />} />
  ),
};
export const HomeSectionWithoutAnswers: StoryObj = {
  render: () => <GuidesHomeSection guides={guides} answers={<LatestAnswers questions={[]} />} />,
};
export const List: StoryObj = { render: () => <GuideList guides={guides} /> };
export const Article: StoryObj = {
  render: () => <GuideArticle guide={guide} />,
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("link", {
        name: "Nazovi: Imam · Primjer Osoba +387 61 000 000",
      }),
    ).toHaveAttribute("href", "tel:+38761000000");
  },
};
export const ArticleWithoutContacts: StoryObj = {
  render: () => <GuideArticle guide={{ ...guide, contacts: [], reviewedOn: null }} />,
};

const everyDay = [
  { name: "Sabah", when: "06:15" },
  { name: "Džuma", when: "12:00" },
];

export const PrayerTimes: StoryObj = { render: () => <PrayerTimesStrip prayers={everyDay} /> };
export const PrayerTimesBeforeBajram: StoryObj = {
  render: () => (
    <div className="max-w-80">
      <PrayerTimesStrip
        prayers={[
          ...everyDay,
          { name: "Teravija", when: "19:30" },
          { name: "Bajram-namaz", when: "9. mart u 06:50" },
        ]}
      />
    </div>
  ),
};
