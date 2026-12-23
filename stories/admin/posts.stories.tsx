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

const post = { ...publicPost, featured: null, pinned: null };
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
        { ...post, notifiesOnPublish: false },
        {
          ...post,
          notifiesOnPublish: true,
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
    await userEvent.clear(dialog.getByLabelText("Posljednji dan"));
    await userEvent.click(dialog.getByRole("button", { name: "Istakni" }));
    await expect(await dialog.findByText("Odaberite posljednji dan.")).toBeVisible();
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
  render: () => (
    <CreateDemo
      type="sergija"
      context={{
        ...templateContext,
        bankDetails: {
          account: "1234567890123456",
          recipient: "Medžlis Islamske zajednice",
          bank: "Primjer banka d.d.",
        },
      }}
    />
  ),
};
export const VideoRows: StoryObj = {
  ...Create,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const add = canvas.getByRole("button", { name: "Dodaj video" });

    // Editors paste links, and typing them here redraws the whole form for every character.
    await userEvent.click(canvas.getByRole("textbox", { name: "YouTube link 1" }));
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
export const EventRows: StoryObj = {
  ...Create,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Dodaj termin" }));
    const first = within(await canvas.findByRole("group", { name: "Termin 1" }));

    await fireEvent.change(first.getByLabelText("Datum"), { target: { value: "2098-12-31" } });
    await fireEvent.change(first.getByLabelText("Od"), { target: { value: "09:00" } });
    await userEvent.selectOptions(
      first.getByLabelText("Podsjetnik pretplatnicima"),
      "Dan ranije u 18:00",
    );
    await expect(await first.findByText(/^Šalje se 30\. decembar 2098\. u 18:00/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Dodaj još jedan termin" }));
    const second = within(await canvas.findByRole("group", { name: "Termin 2" }));

    await expect(second.getByLabelText("Datum")).toHaveValue("2099-01-01");
    await expect(second.getByLabelText("Od")).toHaveValue("09:00");
    await expect(second.getByLabelText("Podsjetnik pretplatnicima")).toHaveValue("none");
    await userEvent.selectOptions(second.getByLabelText("Vrijeme"), "Poslije jacije");
    await waitFor(() => expect(second.queryByLabelText("Od")).not.toBeInTheDocument());
    await expect(first.getByLabelText("Od")).toHaveValue("09:00");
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
  },
};
