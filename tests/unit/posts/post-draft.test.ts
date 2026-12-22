import { describe, expect, it } from "vitest";

import {
  draftSlug,
  newPostDraft,
  postDraftReducer,
  savedPostDraft,
  type NewImage,
  type PostDraft,
  type PostDraftAction,
} from "#app/features/posts/admin/post-draft";

const context = {
  bankDetails: { account: "1234567890123456", recipient: "Džemat Primjer", bank: "Banka" },
  webPushEnabled: true,
};

const AYAH_START = '<h2 style="text-align:right">';

const name = {
  surname: "Kadrić",
  fatherName: "Murat",
  hadzi: false,
  givenName: "Emina",
  nickname: null,
  maidenName: "Hodžić",
};

function image(key: string): NewImage {
  return {
    key,
    file: new File(["x"], `${key}.jpg`, { type: "image/jpeg" }),
    previewUrl: `blob:${key}`,
    description: { value: "", origin: "template" },
  };
}

function apply(draft: PostDraft, ...actions: PostDraftAction[]): PostDraft {
  let next = draft;

  for (const action of actions) next = postDraftReducer(next, action);

  return next;
}

describe("post draft", () => {
  it("starts an obituary with its title start, ayah, and publish with notification", () => {
    const draft = newPostDraft("smrtovnica", context);

    expect(draft.title.value).toBe("Rahmetli ");
    expect(draft.body.value.startsWith(AYAH_START)).toBe(true);
    expect([draft.publish.value, draft.notify.value]).toEqual([true, true]);
    expect(newPostDraft("smrtovnica", { ...context, webPushEnabled: false }).notify.value).toBe(
      false,
    );
  });

  it("starts a sergija with the bank block only when bank details are shown", () => {
    expect(newPostDraft("sergija", context).body.value).toBe(
      "<h3>Uplate</h3><p>Primalac: Džemat Primjer<br>Banka: Banka<br>Broj računa: 1234567890123456</p>",
    );
    expect(newPostDraft("sergija", { ...context, bankDetails: null }).body.value).toBe("");
  });

  it("leaves bank details out of a project's sergija while its text is untouched", () => {
    const bankBlock = newPostDraft("sergija", context).body.value;
    const inProject = apply(newPostDraft("sergija", context), {
      kind: "project-changed",
      projectId: "divanhana",
      context,
    });

    expect(newPostDraft("sergija", context, "divanhana").body.value).toBe("");
    expect(inProject.body.value).toBe("");
    expect(apply(inProject, { kind: "project-changed", projectId: null, context }).body.value).toBe(
      bankBlock,
    );

    const typed = apply(
      newPostDraft("sergija", context),
      { kind: "body-edited", value: "<p>Pomozimo.</p>" },
      { kind: "project-changed", projectId: "divanhana", context },
    );

    expect(typed.body.value).toBe("<p>Pomozimo.</p>");
    expect(typed.projectId).toBe("divanhana");
  });

  it("follows the title with the slug until the editor types a slug", () => {
    const typed = apply(newPostDraft("hutba", context), {
      kind: "title-edited",
      value: "Hutba - Čovjekov trud (1. dio)",
    });

    expect(draftSlug(typed)).toBe("hutba-covjekov-trud");

    const manual = apply(
      typed,
      { kind: "slug-edited", value: "moja-hutba" },
      { kind: "title-edited", value: "Hutba - Drugi naslov" },
    );

    expect(draftSlug(manual)).toBe("moja-hutba");
    expect(draftSlug(apply(manual, { kind: "slug-follows-title" }))).toBe("hutba-drugi-naslov");
  });

  it("replaces only untouched template values when the type changes", () => {
    const draft = apply(
      newPostDraft("smrtovnica", context),
      { kind: "flag-edited", flag: "notify", value: false },
      { kind: "type-changed", type: "obavijest", context },
    );

    expect(draft.title.value).toBe("");
    expect(draft.body.value).toBe("");
    expect(draft.publish.value).toBe(false);
    expect(draft.notify.value).toBe(false);

    const typed = apply(
      newPostDraft("obavijest", context),
      { kind: "title-edited", value: "Mevlud u petak" },
      { kind: "body-edited", value: "<p>Pozivamo vas.</p>" },
      { kind: "type-changed", type: "smrtovnica", context },
    );

    expect(typed.title.value).toBe("Mevlud u petak");
    expect(typed.body.value).toBe("<p>Pozivamo vas.</p>");
    expect(typed.publish.value).toBe(true);
  });

  it("fills the title and the first image's description from an obituary", () => {
    const draft = apply(
      newPostDraft("smrtovnica", context),
      { kind: "images-added", images: [image("first")] },
      { kind: "obituary-read", imageKey: "first", name },
    );

    expect(draft.title).toEqual({
      value: "Rahmetli Kadrić (Murat) Emina rođ. Hodžić",
      origin: "image",
    });
    expect(draftSlug(draft)).toBe("rahmetli-kadric-emina-rod-hodzic");
    expect(draft.newImages[0]?.description).toEqual({
      value: "Smrtovnica – rahmetli Kadrić (Murat) Emina rođ. Hodžić",
      origin: "image",
    });
  });

  it("keeps what the editor typed and ignores a read of a replaced photo", () => {
    const typed = apply(
      newPostDraft("smrtovnica", context),
      { kind: "images-added", images: [image("first")] },
      { kind: "title-edited", value: "Rahmetli Mujić (Hamid) Salko" },
      { kind: "image-description-edited", key: "first", value: "Moj opis" },
      { kind: "obituary-read", imageKey: "first", name },
    );

    expect(typed.title.value).toBe("Rahmetli Mujić (Hamid) Salko");
    expect(typed.newImages[0]?.description.value).toBe("Moj opis");

    const replaced = apply(
      newPostDraft("smrtovnica", context),
      { kind: "images-added", images: [image("first")] },
      { kind: "image-removed", key: "first" },
      { kind: "images-added", images: [image("second")] },
      { kind: "obituary-read", imageKey: "first", name },
    );

    expect(replaced.title.value).toBe("Rahmetli ");
  });

  it("refills a title the previous read filled when the photo is replaced", () => {
    const draft = apply(
      newPostDraft("smrtovnica", context),
      { kind: "images-added", images: [image("first")] },
      { kind: "obituary-read", imageKey: "first", name },
      { kind: "image-removed", key: "first" },
      { kind: "images-added", images: [image("second")] },
      { kind: "obituary-read", imageKey: "second", name: { ...name, givenName: "Amra" } },
    );

    expect(draft.title.value).toBe("Rahmetli Kadrić (Murat) Amra rođ. Hodžić");
  });

  it("appends transcribed text and suggests the tallest line as an empty title", () => {
    const draft = apply(
      newPostDraft("obavijest", context),
      { kind: "body-edited", value: "<p>Uvod.</p>" },
      {
        kind: "text-transcribed",
        text: {
          text: "MEVLUD U DŽEMATU\nPetak, 19 sati\n\nSvi su dobrodošli & pozvani.",
          lines: [
            { text: "MEVLUD U DŽEMATU", height: 80 },
            { text: "Petak, 19 sati", height: 30 },
            { text: "Svi su dobrodošli & pozvani.", height: 30 },
          ],
        },
      },
    );

    expect(draft.body.value).toBe(
      "<p>Uvod.</p><p>MEVLUD U DŽEMATU<br>Petak, 19 sati</p><p>Svi su dobrodošli &amp; pozvani.</p>",
    );
    expect(draft.title).toEqual({ value: "Mevlud u džematu", origin: "image" });

    const withTitle = apply(newPostDraft("hutba", context), {
      kind: "text-transcribed",
      text: { text: "VELIKI NASLOV", lines: [{ text: "VELIKI NASLOV", height: 80 }] },
    });

    expect(withTitle.title.value).toBe("Hutba - ");
  });

  it("treats a saved post's values as the editor's own", () => {
    const draft = apply(
      savedPostDraft({
        type: "obavijest",
        title: "Stari naslov",
        slug: "stari-naslov",
        body: "<p>Tekst.</p>",
        published: true,
        notifyOnPublish: false,
        projectId: null,
      }),
      { kind: "type-changed", type: "smrtovnica", context },
    );

    expect(draft.title.value).toBe("Stari naslov");
    expect(draftSlug(draft)).toBe("stari-naslov");
    expect(draft.body.value).toBe("<p>Tekst.</p>");
    expect(draft.notify.value).toBe(false);
  });

  it("appends text read from a photo to a saved plain-text body as paragraphs", () => {
    const draft = apply(
      savedPostDraft({
        type: "obavijest",
        title: "Stari naslov",
        slug: "stari-naslov",
        body: "Prvi red.\n\nDrugi <red>.",
        published: true,
        notifyOnPublish: false,
        projectId: null,
      }),
      {
        kind: "text-transcribed",
        text: { text: "MEKTEB", lines: [{ text: "MEKTEB", height: 80 }] },
      },
    );

    expect(draft.body.value).toBe("<p>Prvi red.</p><p>Drugi &lt;red&gt;.</p><p>MEKTEB</p>");
  });
});
