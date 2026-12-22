import type { ComponentProps } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { NotificationOffer } from "#app/features/web-push/components/notification-offer";
import { NotificationSettingsLink } from "#app/features/web-push/components/notification-settings-link";
import { WebPushCard } from "#app/features/web-push/components/web-push-card";
import { WebPushPromptView } from "#app/features/web-push/components/web-push-prompt";

type StoryArgs = ComponentProps<typeof WebPushCard> &
  Partial<ComponentProps<typeof WebPushPromptView>>;

const meta = {
  title: "Public/Notifications",
  component: WebPushCard,
  decorators: [
    (Story) => (
      <div className="max-w-xl">
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "The real card uses a simulated provider. Buttons demonstrate transitions without permission prompts, service workers or subscriptions.",
      },
    },
  },
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<StoryArgs>;
export const Ready: Story = {
  parameters: { demo: { pushState: "ready" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Uključi obavijesti" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Isključi" })).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Isključi" }));
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Uključi obavijesti" })).toBeVisible(),
    );
  },
};
export const Enabled: Story = { parameters: { demo: { pushState: "enabled" } } };
export const RequestedOnNewDevice: Story = {
  args: { requested: "reminders" },
  parameters: { demo: { pushState: "ready" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole("checkbox", { name: "Podsjetnici na događaje" })).toBeChecked();
    await expect(canvas.getByRole("checkbox", { name: "Smrtovnice" })).not.toBeChecked();
  },
};
export const RequestedOnSubscribedDevice: Story = {
  args: { requested: "reminders" },
  parameters: { demo: { pushState: "enabled" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole("checkbox", { name: "Podsjetnici na događaje" })).toBeChecked();
    await expect(canvas.getByRole("checkbox", { name: "Smrtovnice" })).toBeChecked();
    await userEvent.click(canvas.getByRole("button", { name: "Sačuvaj izmjene" }));
    await waitFor(() =>
      expect(
        canvas.getByText("Smrtovnice · Novosti iz džemata · Podsjetnici na događaje"),
      ).toBeVisible(),
    );
  },
};
export const Denied: Story = { parameters: { demo: { pushState: "denied" } } };
export const Unsupported: Story = { parameters: { demo: { pushState: "unsupported" } } };
export const InstallRequired: Story = {
  parameters: { demo: { pushState: "install-required" } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Dodaj na početni ekran")).toBeVisible();
  },
};
export const Checking: Story = { parameters: { demo: { pushState: "initializing" } } };
export const Unavailable: Story = { parameters: { demo: { pushState: "hidden" } } };
export const Retry: Story = { parameters: { demo: { pushState: "retry" } } };
export const Failed: Story = { parameters: { demo: { pushState: "enable-failed" } } };
export const DisableFailed: Story = { parameters: { demo: { pushState: "disable-failed" } } };
export const Paused: Story = { parameters: { demo: { pushState: "paused" } } };
export const Busy: Story = { parameters: { demo: { pushState: "synchronizing" } } };

export const Prompt: Story = {
  parameters: { demo: { pushState: "ready" }, layout: "fullscreen" },
  args: { onDismiss: fn() },
  // The prompt is fixed to the screen, so it needs a page with a height behind it.
  render: ({ onDismiss = fn() }) => (
    <div className="min-h-dvh">
      <WebPushPromptView onDismiss={onDismiss} />
    </div>
  ),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole("link", { name: "Odaberi obavijesti" })).toHaveAttribute(
      "href",
      "/obavijesti",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Ne sada" }));
    await expect(args.onDismiss).toHaveBeenCalledOnce();
  },
};

function Offers() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <NotificationOffer category="obituaries" label="Javi mi za smrtovnice" />
      <NotificationOffer category="news" label="Javi mi za novosti" />
      <NotificationOffer category="reminders" label="Podsjeti me" />
      <NotificationSettingsLink />
    </div>
  );
}

export const OffersToNewVisitor: Story = {
  parameters: { demo: { pushState: "ready" } },
  render: () => <Offers />,
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("link", { name: "Podsjeti me: Podsjetnici na događaje" }),
    ).toHaveAttribute("href", "/obavijesti?izbor=podsjetnici");
  },
};
export const OffersToSubscriber: Story = {
  parameters: { demo: { pushState: "enabled" } },
  render: () => <Offers />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Podsjeti me",
      "Postavke obavijesti",
    ]);
  },
};
