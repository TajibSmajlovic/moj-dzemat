import { useState, type ReactNode } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { EditorDialog } from "#app/components/admin/editor-dialog";
import { PanelForm } from "#app/components/forms/panel-form";
import { Button } from "#app/components/ui/button";
import { PERMISSIONS, permissionSchema } from "#app/features/auth/access";
import { AccessChoices } from "#app/features/auth/components/access-choices";

function AccessDialog({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const close = () => setOpen(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>{title}</Button>
      <EditorDialog open={open} onClose={close} title={title}>
        <PanelForm submitting={false} onCancel={close} onSubmit={close}>
          {children}
        </PanelForm>
      </EditorDialog>
    </>
  );
}

const meta = {
  title: "Admin/Staff access",
  component: AccessChoices,
  parameters: { demo: { path: "/admin/korisnici" } },
  decorators: [
    (Story, { args }) => (
      <AccessDialog title={args.name === "roles" ? "Uredi uloge" : "Uredi dozvole"}>
        <Story />
      </AccessDialog>
    ),
  ],
} satisfies Meta<typeof AccessChoices>;

export default meta;

export const Roles: StoryObj<typeof meta> = {
  args: {
    name: "roles",
    legend: "Uloge",
    choices: [
      { id: "editor", name: "Urednik sadržaja", description: "Sadržaj" },
      { id: "manager", name: "Voditelj projekata", description: "Projekti" },
      { id: "imam", name: "Imam", description: "Pitanja i odgovori, Namazi" },
    ],
    selected: ["manager"],
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const dialog = within(await page.findByRole("dialog", { name: "Uredi uloge" }));

    await userEvent.click(dialog.getByText("Urednik sadržaja"));
    await expect(dialog.getByRole("checkbox", { name: /Urednik sadržaja/ })).toBeChecked();
    await expect(dialog.getByRole("checkbox", { name: /Voditelj projekata/ })).toBeChecked();
  },
};

export const Permissions: StoryObj<typeof meta> = {
  args: {
    name: "permissions",
    legend: "Dozvole",
    choices: permissionSchema.options.map((id) => ({ id, ...PERMISSIONS[id] })),
    selected: ["questions", "prayer-times"],
  },
};
