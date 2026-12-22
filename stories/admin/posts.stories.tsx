import { useNavigation } from "react-router";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";

import { PostForm } from "#app/features/posts/admin/components/post-form";
import { PostTypePicker } from "#app/features/posts/admin/components/post-type-picker";
import { PostsAdminTable } from "#app/features/posts/admin/components/posts-admin-table";
import type { TemplateContext } from "#app/features/posts/admin/post-templates";
import { adminNewPostHref } from "#app/features/posts/post-routes";
import type { PostTypeValue } from "#app/features/posts/post-type";

import { post, pagination } from "../fixtures/content";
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
          pinned: true,
          featured: true,
          images: [],
        },
      ]}
      pagination={pagination}
      deletingId={null}
      getPageHref={(page) => "/admin/objave?page=" + page}
    />
  ),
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
    await userEvent.click(canvas.getByRole("checkbox", { name: "Na vrhu" }));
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
export const EventRows: StoryObj = {
  ...Create,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Dodaj termin" }));
    const first = within(await canvas.findByRole("group", { name: "Termin 1" }));

    await fireEvent.change(first.getByLabelText("Datum"), { target: { value: "2026-12-31" } });
    await fireEvent.change(first.getByLabelText("Od"), { target: { value: "09:00" } });
    await userEvent.click(canvas.getByRole("button", { name: "Dodaj još jedan termin" }));
    const second = within(await canvas.findByRole("group", { name: "Termin 2" }));

    await expect(second.getByLabelText("Datum")).toHaveValue("2027-01-01");
    await expect(second.getByLabelText("Od")).toHaveValue("09:00");
    await userEvent.selectOptions(second.getByLabelText("Vrijeme"), "Poslije jacije");
    await waitFor(() => expect(second.queryByLabelText("Od")).not.toBeInTheDocument());
    await expect(first.getByLabelText("Od")).toHaveValue("09:00");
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
