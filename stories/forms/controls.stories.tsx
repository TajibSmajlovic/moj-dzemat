import type { Meta, StoryObj } from "@storybook/react-vite";
import { toast } from "sonner";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { CheckboxField } from "#app/components/forms/checkbox-field";
import { FormActions } from "#app/components/forms/form-actions";
import { PasswordField } from "#app/components/forms/password-field";
import { SelectField } from "#app/components/forms/select-field";
import { TextareaField } from "#app/components/forms/textarea-field";
import { PageMain } from "#app/components/layout/page-main";
import { Button } from "#app/components/ui/button";
const meta = { title: "Forms/Controls" } satisfies Meta;

export default meta;
export const Password: StoryObj = {
  render: () => (
    <PasswordField
      label="Lozinka"
      hint="Najmanje 12 znakova."
      inputProps={{ defaultValue: "PrimjerLozinke123" }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText("Lozinka");

    await expect(input).toHaveAttribute("type", "password");
    await userEvent.click(canvas.getByRole("button", { name: "Prikaži lozinku" }));
    await expect(input).toHaveAttribute("type", "text");
    await expect(input).toHaveValue("PrimjerLozinke123");
  },
};
export const Selection: StoryObj = {
  render: () => (
    <SelectField
      label="Vrsta objave"
      placeholder="Odaberite vrstu"
      selectProps={{ defaultValue: "" }}
    >
      <option value="obavijest">Obavijest</option>
      <option value="hutba">Hutba</option>
    </SelectField>
  ),
  play: async ({ canvasElement }) => {
    const select = within(canvasElement).getByRole("combobox", { name: "Vrsta objave" });

    await userEvent.selectOptions(select, "hutba");
    await expect(select).toHaveValue("hutba");
  },
};
export const Textarea: StoryObj = {
  render: () => (
    <TextareaField
      label="Vaša poruka"
      hint="Pišite jasno i sažeto."
      errors={["Poruka mora sadržavati najmanje 10 znakova."]}
      textareaProps={{ defaultValue: "Pozdrav", rows: 4 }}
    />
  ),
};
export const Checkbox: StoryObj = {
  render: () => (
    <CheckboxField
      id="demo-checkbox"
      label="Istakni objavu na početnoj"
      description="Istaknute objave prikazuju se iznad ostalih."
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByRole("checkbox", { name: "Istakni objavu na početnoj" });

    await userEvent.click(canvas.getByText("Istakni objavu na početnoj"));
    await expect(box).toBeChecked();
    await expect(box).toHaveAccessibleDescription("Istaknute objave prikazuju se iznad ostalih.");
  },
};
export const CheckboxWithError: StoryObj = {
  render: () => (
    <CheckboxField
      id="demo-checkbox-error"
      label="Pošalji obavijest pretplatnicima"
      errors={["Obavijest se može poslati samo uz aktivnu poruku."]}
      defaultChecked
    />
  ),
};
export const StickyActions: StoryObj = {
  render: () => (
    <div className="max-w-xl">
      <p className="mb-8">Akcije ostaju dostupne na dnu obrasca.</p>
      <FormActions>
        <Button variant="outline">Odustani</Button>
        <Button disabled>Čuvanje…</Button>
      </FormActions>
    </div>
  ),
};

export const StickyActionsOnPhone: StoryObj = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  render: () => (
    <FormActions>
      <Button variant="ghost">Odustani</Button>
      <Button>Sačuvaj bez objave</Button>
      <Button variant="outline">Sačuvaj i objavi</Button>
    </FormActions>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = (name: string) => canvas.getByRole("button", { name }).getBoundingClientRect();
    const cancel = box("Odustani");
    const save = box("Sačuvaj bez objave");
    const publish = box("Sačuvaj i objavi");

    // The second row starts and ends where the first one does.
    await expect(publish.top).toBeGreaterThan(save.bottom);
    await expect(publish.left).toBeCloseTo(cancel.left);
    await expect(publish.right).toBeCloseTo(save.right);
  },
};

export const MessageAboveActions: StoryObj = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  render: () => (
    <div className="pb-20">
      <p className="min-h-svh">Poruka ostavlja slobodna dugmad na dnu obrasca.</p>
      <FormActions>
        <Button variant="ghost">Odustani</Button>
        <Button onClick={() => toast.success("Nacrt je sačuvan.")}>Sačuvaj nacrt</Button>
        <Button variant="outline">Sačuvaj i objavi</Button>
      </FormActions>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const save = canvas.getByRole("button", { name: "Sačuvaj nacrt" });

    await userEvent.click(save);

    const text = await canvas.findByText("Nacrt je sačuvan.");
    const message = text.closest("li");

    const expectMessageAboveSave = () =>
      waitFor(() =>
        expect(message?.getBoundingClientRect().bottom).toBeLessThan(
          save.getBoundingClientRect().top,
        ),
      );

    await expectMessageAboveSave();

    // At the end of the page the buttons leave the bottom of the screen.
    window.scrollTo(0, document.documentElement.scrollHeight);

    await expectMessageAboveSave();
  },
};

export const MessageBesideForm: StoryObj = {
  globals: { viewport: { value: "desktop", isRotated: false } },
  render: () => (
    <div className="admin-shell grid grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="border-border border-r p-4">Admin meni</aside>
      <PageMain>
        <p className="min-h-svh">Poruka stoji pored obrasca.</p>
        <FormActions>
          <Button
            onClick={() =>
              toast.success(
                "Nacrt je sačuvan. Sada možete dodati faze, fotografije i način uplate.",
              )
            }
          >
            Sačuvaj nacrt
          </Button>
        </FormActions>
      </PageMain>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const save = canvas.getByRole("button", { name: "Sačuvaj nacrt" });

    await userEvent.click(save);

    const text = await canvas.findByText(/^Nacrt je sačuvan/);
    const message = text.closest("li");

    await expect(message?.getBoundingClientRect().right).toBeLessThan(
      save.parentElement!.getBoundingClientRect().left,
    );
  },
};
