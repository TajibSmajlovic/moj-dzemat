import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { PostCard } from "#app/features/posts/components/post-card";

const meta = {
  title: "Public/Post Card",
  component: PostCard,
  decorators: [
    (Story) => (
      <div className="max-w-xl">
        <Story />
      </div>
    ),
  ],
  args: {
    post: {
      slug: "susret-zajednice",
      title: "Poziv na zajedničko druženje",
      excerpt:
        "U subotu se okupljamo uz razgovor, čaj i aktivnosti za najmlađe. Svi su dobrodošli.",
      type: "obavijest",
      publishedAt: "2026-09-01T12:00:00Z",
      thumbnailId: "fictional-image",
    },
  },
} satisfies Meta<typeof PostCard>;

export default meta;
type Story = StoryObj<typeof meta>;
export const WithImage: Story = {};
export const PinnedWithoutImage: Story = {
  args: { post: { ...meta.args.post, pinned: true, thumbnailId: null } },
};
export const Obituary: Story = {
  args: {
    post: {
      ...meta.args.post,
      slug: "rahmetli-ime-prezime",
      title: "Rahmetli Prezime (Ime oca) Ime",
      excerpt: "Mi smo svi Allahovi i mi ćemo se Njemu vratiti. (El-Bekare; 156.)",
      type: "smrtovnica",
      thumbnailId: "fictional-obituary-poster",
    },
  },
};
export const UpcomingEvent: Story = {
  args: {
    post: {
      ...meta.args.post,
      type: "dogadjaj",
      thumbnailId: null,
      event: { day: "2026-09-19", passed: false },
    },
  },
};
export const PastEvent: Story = {
  args: {
    post: {
      ...meta.args.post,
      type: "dogadjaj",
      event: { day: "2026-08-19", passed: true },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Završeno")).toBeVisible();
  },
};
export const PinnedPastEvent: Story = {
  args: {
    post: {
      ...meta.args.post,
      type: "dogadjaj",
      thumbnailId: null,
      pinned: true,
      event: { day: "2026-08-19", passed: true },
    },
  },
};
