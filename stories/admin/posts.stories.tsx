import { useNavigation } from "react-router";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, screen, userEvent, waitFor, within } from "storybook/test";

import { PostForm } from "#app/features/posts/admin/components/post-form";
import { PostTypePicker } from "#app/features/posts/admin/components/post-type-picker";
import { PostsAdminTable } from "#app/features/posts/admin/components/posts-admin-table";
import type { TemplateContext } from "#app/features/posts/admin/post-templates";
import { adminNewPostHref } from "#app/features/posts/post-routes";
import type { PostTypeValue } from "#app/features/posts/post-type";

import { pagination, post as publicPost } from "../fixtures/content";
import { signupEvent } from "../fixtures/event-signups";

const post = { ...publicPost, featured: null, pinned: null, signups: null };
const meta = {
  title: "Admin/Posts",
  parameters: {
    demo: { path: "/admin/objave/nova" },
    docs: {
      description: {
        component:
          "The real post list, type picker and Conform/Tiptap form. Create starts from the chosen type's template, validates in the browser and submits to a local action. Edit uses fixed record/media fixtures. No database, upload endpoint, photo reader or notification is contacted.",
      },
    },
  },
} satisfies Meta;

export default meta;

/** The list draws every post as a row and as a card, and shows one of them. */
function visibleButton(canvasElement: HTMLElement, name: string) {
  const button = within(canvasElement)
    .getAllByRole("button", { name })
    .find((candidate) => candidate.checkVisibility());

  if (!button) throw new Error(`The list must show the button "${name}".`);

  return button;
}

export const List: StoryObj = {
  render: () => (
    <PostsAdminTable
      posts={[
        { ...post, notifiesOnPublish: false, signedUp: 47 },
        {
          ...post,
          notifiesOnPublish: true,
          signedUp: 0,
          id: "second",
          title: "Radionica za djecu",
          status: "draft",
          featured: { lastDay: new Date("2026-09-13T00:00:00Z") },
          pinned: { lastDay: null },
          images: [],
        },
      ]}
      pagination={pagination}
      deletingId={null}
      getPageHref={(page) => "/admin/objave?page=" + page}
    />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(visibleButton(canvasElement, "Sakrij objavu"));
    await expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "dobit će novi datum objave",
    );
    await userEvent.click(screen.getByRole("button", { name: "Odustani" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());

    await userEvent.click(visibleButton(canvasElement, "Objavi"));
    await expect(
      await screen.findByRole("alertdialog", { name: "Objaviti i poslati obavijest?" }),
    ).toHaveTextContent("poslana obavijest se ne može povući");
    await userEvent.click(screen.getByRole("button", { name: "Odustani" }));
  },
};
export const HighlightFromList: StoryObj = {
  ...List,
  play: async ({ canvasElement }) => {
    await userEvent.click(visibleButton(canvasElement, "Istakni"));

    const alertDialog = await screen.findByRole("alertdialog", { name: "Istakni objavu" });

    await waitFor(() => expect(alertDialog).toBeVisible());

    const dialog = within(alertDialog);
    const duration = dialog.getByRole("combobox", { name: "Koliko dugo" });

    await expect(duration).toHaveValue("30");
    await expect(dialog.getByText(/^Posljednji dan: /)).toBeVisible();

    await userEvent.selectOptions(duration, "Do određenog datuma");
    const lastDay = dialog.getByLabelText("Posljednji dan");
    const turnOn = dialog.getByRole("button", { name: "Istakni" });

    await userEvent.clear(lastDay);
    await userEvent.click(turnOn);
    await expect(await dialog.findByText("Odaberite posljednji dan.")).toBeVisible();
    // The dialog may still be growing into place, and `offsetTop` leaves that out.
    const place = turnOn.offsetTop;

    await userEvent.type(lastDay, "2030-09-13");
    await expect(dialog.getByText("petak, 13. septembar 2030.")).toBeVisible();
    await expect(dialog.queryByText("Odaberite posljednji dan.")).not.toBeInTheDocument();
    await expect(turnOn.offsetTop).toBe(place);
  },
};
export const Empty: StoryObj = {
  render: () => (
    <PostsAdminTable
      posts={[]}
      pagination={{ ...pagination, totalItems: 0, totalPages: 0 }}
      deletingId={null}
      getPageHref={(page) => "/admin/objave?page=" + page}
    />
  ),
};

const templateContext: TemplateContext = { bankDetails: null, webPushEnabled: true };
const contextWithAccount: TemplateContext = {
  ...templateContext,
  bankDetails: {
    account: "1234567890123456",
    recipient: "Medžlis Islamske zajednice",
    bank: "Primjer banka d.d.",
  },
};

export const TypePicker: StoryObj = {
  render: () => <PostTypePicker typeHref={(type) => adminNewPostHref({ type })} />,
};

function CreateDemo({
  type = "obavijest",
  context = templateContext,
}: {
  type?: PostTypeValue;
  context?: TemplateContext;
}) {
  const navigation = useNavigation();

  return (
    <PostForm
      newPost={{
        createId: "bed2c4a0-eab4-46c2-a650-3dad55cf64c2",
        type,
        templateContext: context,
        projectId: null,
      }}
      projects={[]}
      webPushEnabled={context.webPushEnabled}
      canScheduleReminders={context.webPushEnabled}
      submitting={navigation.state !== "idle"}
      cancelTo="/admin/objave"
    />
  );
}

export const Create: StoryObj = { render: () => <CreateDemo /> };
export const PublicationFeedback: StoryObj = {
  ...Create,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const publish = canvas.getByRole("checkbox", { name: "Objavi odmah" });

    await expect(canvas.getByText("Obavijest se šalje kad objavite.")).toBeVisible();
    await userEvent.click(publish);
    await expect(canvas.getByText("Pretplatnici će dobiti obavijest.")).toBeVisible();
    await userEvent.click(canvas.getByRole("checkbox", { name: "Pošalji obavijest" }));
    await expect(canvas.getByText("Obavijest se neće poslati.")).toBeVisible();
    await userEvent.click(canvas.getByRole("checkbox", { name: "Istaknuto" }));
    await userEvent.selectOptions(
      canvas.getByRole("combobox", { name: "Koliko dugo je istaknuto" }),
      "7 dana",
    );
    await userEvent.click(canvas.getByRole("checkbox", { name: "Na vrhu" }));
    await expect(canvas.getByRole("combobox", { name: "Koliko dugo je na vrhu" })).toHaveValue("7");
    await expect(
      canvas.getByText(
        "Objava će imati obje oznake. Među objavama na vrhu novije se prikazuju prve.",
      ),
    ).toBeVisible();
  },
};
export const NotificationsDisabled: StoryObj = {
  render: () => <CreateDemo context={{ ...templateContext, webPushEnabled: false }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("checkbox", { name: "Objavi odmah" }));
    await expect(canvas.getByRole("checkbox", { name: "Pošalji obavijest" })).toBeDisabled();
    await expect(canvas.getByText("Obavijest se neće poslati.")).toBeVisible();
  },
};
// The obituary form preloads the photo reader from the admin server, so it has no story.
export const CreateSergija: StoryObj = {
  render: () => <CreateDemo type="sergija" context={contextWithAccount} />,
};
export const TextFromAnotherType: StoryObj = {
  render: () => <CreateDemo context={contextWithAccount} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const text = canvas.getByRole("textbox", { name: "Tekst" });

    await userEvent.click(canvas.getByRole("button", { name: "Sačuvaj" }));
    await expect(text).toHaveAttribute("aria-invalid", "true");

    await userEvent.selectOptions(canvas.getByLabelText("Vrsta"), "Sergija");
    await expect(text).toHaveTextContent("Primalac: Medžlis Islamske zajednice");
    await waitFor(() => expect(text).not.toHaveAttribute("aria-invalid"));
    await expect(canvas.queryByText("Tekst je obavezan.")).not.toBeInTheDocument();
  },
};
export const VideoRows: StoryObj = {
  ...Create,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const add = canvas.getByRole("button", { name: "Dodaj video" });
    const first = canvas.getByRole("textbox", { name: "YouTube link 1" });
    const spaceBelow = () => add.getBoundingClientRect().top - first.getBoundingClientRect().top;
    const space = spaceBelow();

    // Editors paste links, and typing them here redraws the whole form for every character.
    await userEvent.click(first);
    await userEvent.paste("nije link");
    await expect(canvas.getByText("Unesite ispravan YouTube link.")).toBeVisible();
    await expect(spaceBelow()).toBe(space);

    await userEvent.clear(first);
    await userEvent.paste("https://youtu.be/first-video");
    await userEvent.click(add);
    await userEvent.click(canvas.getByRole("textbox", { name: "YouTube link 2" }));
    await userEvent.paste("https://youtu.be/secondvideo");
    await userEvent.click(add);
    const third = canvas.getByRole("textbox", { name: "YouTube link 3" });

    await userEvent.click(third);
    await userEvent.paste("https://youtu.be/third-video");
    await userEvent.click(canvas.getByRole("button", { name: "Ukloni video 2" }));
    const remaining = canvas.getByRole("textbox", { name: "YouTube link 2" });

    await expect(remaining).toHaveValue("https://youtu.be/third-video");
    await expect(remaining).toBe(third);
    await expect(canvas.getByRole("textbox", { name: "YouTube link 1" })).toHaveValue(
      "https://youtu.be/first-video",
    );

    await userEvent.click(canvas.getByRole("button", { name: "Dodaj video" }));
    await expect(canvas.getByRole("textbox", { name: "YouTube link 3" })).toHaveValue("");
    await expect(remaining).toHaveValue("https://youtu.be/third-video");
  },
};
export const TurnedIntoEvent: StoryObj = {
  ...Create,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const type = canvas.getByLabelText("Vrsta");

    await userEvent.click(canvas.getByRole("button", { name: "Pretvori u događaj" }));
    await expect(type).toHaveValue("dogadjaj");
    await userEvent.selectOptions(type, "Obavijest");
    await userEvent.click(canvas.getByRole("button", { name: "Pretvori u događaj" }));
    const day = canvas.getByLabelText("Datum");

    await waitFor(() => expect(day).toHaveFocus());
    await fireEvent.change(day, { target: { value: "2098-12-31" } });
    await fireEvent.change(canvas.getByLabelText("Od"), { target: { value: "09:00" } });
    await userEvent.selectOptions(
      canvas.getByLabelText("Podsjetnik pretplatnicima"),
      "Dan ranije u 18:00",
    );
    await expect(await canvas.findByText(/^Šalje se 30\. decembar 2098\. u 18:00/)).toBeVisible();

    await userEvent.click(canvas.getByRole("switch", { name: "Primaj prijave" }));
    await waitFor(() =>
      expect(canvas.getByLabelText("Prijave traju do")).toHaveValue("2098-12-30"),
    );

    await userEvent.click(canvas.getByRole("button", { name: "Još jedan termin" }));
    const second = within(await canvas.findByRole("group", { name: "Termin 2" }));

    await expect(second.getByLabelText("Datum")).toHaveValue("2099-01-01");
    await expect(second.getByLabelText("Od")).toHaveValue("09:00");
    await expect(second.getByLabelText("Podsjetnik pretplatnicima")).toHaveValue("none");
    await userEvent.selectOptions(second.getByLabelText("Vrijeme"), "Poslije jacije");
    await waitFor(() => expect(second.queryByLabelText("Od")).not.toBeInTheDocument());
  },
};
export const DateLeftBehind: StoryObj = {
  render: () => <CreateDemo type="dogadjaj" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const day = canvas.getByLabelText("Datum");

    await userEvent.type(canvas.getByLabelText("Naslov"), "Druženje");
    await userEvent.type(canvas.getByRole("textbox", { name: "Tekst" }), "Dobro došli.");
    await fireEvent.change(day, { target: { value: "2098-12-31" } });
    await fireEvent.change(canvas.getByLabelText("Od"), { target: { value: "09:00" } });
    await userEvent.selectOptions(canvas.getByLabelText("Vrsta"), "Obavijest");

    const remove = canvas.getByRole("button", { name: "Ukloni termin" });
    const space = () => remove.getBoundingClientRect().top - day.getBoundingClientRect().top;
    const before = space();

    const problem = "Uklonite termin ili odaberite vrstu „Događaj“.";

    await userEvent.click(canvas.getByRole("button", { name: "Sačuvaj" }));
    await expect(await canvas.findByText(problem)).toHaveFocus();
    await expect(space()).toBe(before);

    await userEvent.click(remove);
    await expect(canvas.queryByText(problem)).not.toBeInTheDocument();
  },
};
export const MovedEvent: StoryObj = {
  render: () => (
    <PostForm
      post={{
        ...post,
        type: "dogadjaj",
        events: [{ ...signupEvent, day: "2098-12-20", reminder: "none" }],
        signups: { people: 16, lastDay: "2098-12-19" },
      }}
      projects={[]}
      webPushEnabled
      canScheduleReminders
      cancelTo="/admin/dogadjaji/iftar"
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const day = canvas.getByLabelText("Datum");

    // Typing 2098 passes through this year, and then nothing has moved yet.
    await fireEvent.change(day, { target: { value: "0209-12-27" } });
    await expect(await canvas.findByText("Promijenili ste termin")).toBeVisible();
    await expect(canvas.queryByText(/^Novi rok za prijave/)).not.toBeInTheDocument();
    await fireEvent.change(day, { target: { value: "2098-12-27" } });
    await expect(
      await canvas.findByText("Novi rok za prijave: petak, 26. decembar 2098."),
    ).toBeVisible();
    await expect(canvas.getByText(/^Prijavljeno: 16 osoba\./)).toBeVisible();
  },
};
export const Edit: StoryObj = {
  render: () => (
    <PostForm
      post={{
        ...post,
        featured: { lastDay: new Date("2030-09-13T00:00:00Z") },
        pinned: { lastDay: null },
      }}
      projects={[]}
      webPushEnabled
      canScheduleReminders
      cancelTo="/admin/objave"
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText("petak, 13. septembar 2030.")).toBeVisible();
    await expect(canvas.getByText("Ostaje dok je sami ne uklonite.")).toBeVisible();
    await expect(canvas.getByRole("checkbox", { name: "Pošalji obavijest" })).toBeDisabled();
    await expect(canvas.getByText("Obavijest se neće poslati.")).toBeVisible();
  },
};

export const Validation: StoryObj = {
  ...Create,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Sačuvaj" }));
    await expect(canvas.getByRole("textbox", { name: "Naslov" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await userEvent.type(canvas.getByRole("textbox", { name: "Naslov" }), "Susret zajednice");
    await expect(canvas.getByRole("textbox", { name: "Naslov" })).not.toHaveAttribute(
      "aria-invalid",
      "true",
    );

    const text = canvas.getByRole("textbox", { name: "Tekst" });

    await expect(text).toHaveAttribute("aria-invalid", "true");
    await userEvent.click(text);
    await userEvent.type(text, "Pozivamo vas na druženje.");
    await expect(text).not.toHaveAttribute("aria-invalid");
    await expect(canvas.queryByText("Tekst je obavezan.")).not.toBeInTheDocument();
  },
};
