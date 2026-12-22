import { useLoaderData, useNavigation } from "react-router";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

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
          "The real post list, type picker and Conform/Tiptap form. Create starts from the chosen type's template, validates in the browser and submits to a local action. Edit uses fixed record/media fixtures; Saving demonstrates a pending route. No database, upload endpoint, photo reader or notification is contacted.",
      },
    },
  },
} satisfies Meta;

export default meta;
export const List: StoryObj = {
  render: () => (
    <PostsAdminTable
      posts={[
        post,
        {
          ...post,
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
};
export const HighlightFromList: StoryObj = {
  ...List,
  play: async ({ canvasElement }) => {
    const button = within(canvasElement)
      .getAllByRole("button", { name: "Istakni" })
      .find((candidate) => candidate.checkVisibility());

    if (!button) throw new Error("The list must show an Istakni button.");

    await userEvent.click(button);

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
  render: () => <PostTypePicker typeHref={adminNewPostHref} />,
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
      newPost={{ type, templateContext: context }}
      webPushEnabled={context.webPushEnabled}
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

    await expect(canvas.getByText("Obavijest se neće poslati.")).toBeVisible();
    await userEvent.click(publish);
    await userEvent.click(canvas.getByRole("checkbox", { name: "Pošalji obavijest" }));
    await expect(canvas.getByText("Pretplatnici će dobiti obavijest.")).toBeVisible();
    await userEvent.click(publish);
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
          beneficiary: "Medžlis Islamske zajednice",
          bankName: "Primjer banka d.d.",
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

    await userEvent.type(
      canvas.getByRole("textbox", { name: "YouTube link 1" }),
      "https://youtu.be/first-video",
    );
    await userEvent.click(add);
    await userEvent.type(
      canvas.getByRole("textbox", { name: "YouTube link 2" }),
      "https://youtu.be/secondvideo",
    );
    await userEvent.click(add);
    const third = canvas.getByRole("textbox", { name: "YouTube link 3" });

    await userEvent.type(third, "https://youtu.be/third-video");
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
export const Edit: StoryObj = {
  render: () => <PostForm post={post} webPushEnabled cancelTo="/admin/objave" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByRole("checkbox", { name: "Pošalji obavijest" })).toBeDisabled();
    await expect(canvas.getByText("Obavijest se neće poslati.")).toBeVisible();
  },
};
export const EditHighlighted: StoryObj = {
  render: () => (
    <PostForm
      post={{
        ...post,
        featured: { lastDay: new Date("2030-09-13T00:00:00Z") },
        pinned: { lastDay: null },
      }}
      webPushEnabled
      cancelTo="/admin/objave"
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText("petak, 13. septembar 2030.")).toBeVisible();
    await expect(canvas.getByText("Ostaje dok je sami ne uklonite.")).toBeVisible();
  },
};

function EditDemo() {
  // The demo loader returns the last action result, so the photo goes away with its deletion.
  const deleted = useLoaderData() !== null;

  return (
    <PostForm
      post={{ ...post, images: deleted ? [] : post.images }}
      webPushEnabled
      cancelTo="/admin/objave"
    />
  );
}

export const DeletePhoto: StoryObj = {
  parameters: {
    demo: {
      path: "/admin/objave/primjer",
      action: () => ({
        ok: true,
        toast: { id: "photo-deleted", type: "success", description: "Slika obrisana." },
      }),
    },
  },
  render: () => <EditDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Obriši" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Obrisati sliku?" });

    await waitFor(() => expect(dialog).toBeVisible());
    await userEvent.click(within(dialog).getByRole("button", { name: "Obriši sliku" }));
    await waitFor(() =>
      expect(canvas.queryByRole("textbox", { name: "Opis slike" })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(screen.getByText("Slika obrisana.")).toBeVisible());
  },
};
export const Saving: StoryObj = {
  render: () => <PostForm post={post} webPushEnabled submitting cancelTo="/admin/objave" />,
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
