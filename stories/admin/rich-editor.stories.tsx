import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, spyOn, userEvent, within } from "storybook/test";

import { RichEditor } from "#app/components/forms/rich-editor";

function EditorDemo({
  disabled = false,
  text = "<p>Dobro došli u našu zajednicu.</p>",
}: {
  disabled?: boolean;
  text?: string;
}) {
  const [value, setValue] = useState(text);

  return (
    <div className="max-w-3xl">
      <RichEditor
        disabled={disabled}
        value={value}
        onChange={setValue}
        id="story-editor"
        label="Tekst"
      />
      <output className="sr-only" aria-label="Sadržaj">
        {value}
      </output>
    </div>
  );
}

const meta = { title: "Admin/Rich Editor", component: EditorDemo } satisfies Meta<
  typeof EditorDemo
>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Editable: Story = {
  play: async ({ canvasElement }) => {
    const editor = await within(canvasElement).findByRole("textbox", { name: "Tekst" });

    await userEvent.click(editor);
    await userEvent.type(editor, "Pozivamo vas na druženje.");
    await expect(editor).toHaveTextContent("Pozivamo vas na druženje.");
    await expect(within(canvasElement).getByRole("status", { name: "Sadržaj" })).toHaveTextContent(
      "Pozivamo vas na druženje.",
    );
  },
};

export const Formatting: Story = {
  args: { text: "" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const editor = await canvas.findByRole("textbox", { name: "Tekst" });
    const bold = canvas.getByRole("button", { name: "Podebljano" });
    const list = canvas.getByRole("button", { name: "Nabrajanje" });
    const editorLostFocus = fn();

    await userEvent.click(editor);
    editor.addEventListener("blur", editorLostFocus);

    await userEvent.click(bold);
    await expect(bold).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(bold);
    await expect(bold).toHaveAttribute("aria-pressed", "false");

    // A list stays a list while its text is being rewritten.
    await userEvent.click(list);
    await userEvent.keyboard("D");
    await expect(editor).toHaveTextContent("D");
    await userEvent.keyboard("{Backspace}");
    await expect(editor).not.toHaveTextContent("D");
    await expect(list).toHaveAttribute("aria-pressed", "true");

    // Letters typed right after a click on the toolbar would otherwise be lost.
    await expect(editorLostFocus).not.toHaveBeenCalled();
  },
};

export const LinkFromAddress: Story = {
  args: { text: "" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    spyOn(globalThis, "prompt").mockReturnValue("www.example.ba");

    await userEvent.click(await canvas.findByRole("button", { name: "Link" }));

    await expect(canvas.getByRole("link", { name: "www.example.ba" })).toHaveAttribute(
      "href",
      "https://www.example.ba",
    );
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement }) => {
    const editor = await within(canvasElement).findByRole("textbox", { name: "Tekst" });

    await expect(editor).toHaveAttribute("contenteditable", "false");

    for (const button of within(canvasElement).getAllByRole("button")) {
      await expect(button).toBeDisabled();
    }
  },
};
