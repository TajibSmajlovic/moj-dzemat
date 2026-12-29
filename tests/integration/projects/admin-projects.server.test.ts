import { href } from "react-router";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { action as listAction, loader as listLoader } from "#app/routes/admin.projekti._index";
import { loader as headerLoader } from "#app/routes/admin.projekti.$id";
import { action as basicsAction } from "#app/routes/admin.projekti.$id._index";
import {
  action as phasesAction,
  loader as phasesLoader,
} from "#app/routes/admin.projekti.$id.faze";
import {
  action as photosAction,
  loader as photosLoader,
} from "#app/routes/admin.projekti.$id.fotografije";
import {
  action as fundingAction,
  loader as fundingLoader,
} from "#app/routes/admin.projekti.$id.prikupljanje";
import { action as createAction } from "#app/routes/admin.projekti.novi";
import { prisma } from "#app/server/db.server";
import { getToast } from "#app/server/toast.server";

import {
  createContact,
  createPost,
  createProject,
  FICTIONAL_ACCOUNT,
  OTHER_FICTIONAL_ACCOUNT,
} from "../../factories";
import { expectData, statusOf } from "../../helpers/action-result";
import { createAdminSession, type AdminRouteContext } from "../../helpers/auth";
import { tinyPngFile } from "../../helpers/png";
import { callAction, callLoader, testUrl } from "../../helpers/route";

let context: AdminRouteContext;

beforeEach(async () => {
  ({ context } = await createAdminSession({ name: "Urednik Primjer" }));
});

afterEach(() => {
  vi.useRealTimers();
});

function form(values: Record<string, string>) {
  const formData = new FormData();

  for (const [name, value] of Object.entries(values)) formData.set(name, value);

  return formData;
}

const onList = (values: Record<string, string>) =>
  callAction(listAction, {
    url: testUrl("/admin/projekti?index"),
    formData: form(values),
    context,
  });

const onProject = <F extends Parameters<typeof callAction>[0]>(
  action: F,
  id: string,
  values: Record<string, string> | FormData,
) =>
  callAction(action, {
    url: testUrl(href("/admin/projekti/:id", { id })),
    params: { id },
    formData: values instanceof FormData ? values : form(values),
    context,
  });

const savedProject = (id: string) => prisma.project.findUniqueOrThrow({ where: { id } });

const amountsOf = (projectId: string) =>
  prisma.projectFundingEntry.findMany({
    where: { projectId },
    orderBy: { id: "asc" },
    select: { raised: true, goal: true },
  });

describe("project basics", () => {
  const texts = {
    summary: "Kratko o projektu.",
    body: "<p>Opis.</p><script>alert(1)</script>",
  };

  it("saves a draft with only a name and numbers a taken address", async () => {
    await createProject({ slug: "izgradnja-divanhane" });
    await callAction(createAction, {
      url: testUrl("/admin/projekti/novi"),
      formData: form({ name: "Izgradnja divanhane" }),
      context,
    });

    expect(await prisma.project.findFirst({ where: { visibility: "draft" } })).toMatchObject({
      slug: "izgradnja-divanhane-2",
      summary: "",
      body: "",
    });
  });

  it("follows the name with the address until first publication, then keeps it", async () => {
    const { id } = await createProject({ slug: "staro", visibility: "draft" });
    const save = (name: string, extra = {}) =>
      onProject(basicsAction, id, { ...texts, name, ...extra });

    await save("Novi parking");
    expect(await savedProject(id)).toMatchObject({ slug: "novi-parking", visibility: "draft" });

    await save("Parking kod džamije", { publish: "on" });
    expect(await savedProject(id)).toMatchObject({
      slug: "parking-kod-dzamije",
      visibility: "published",
      body: "<p>Opis.</p>",
    });

    await save("Parking i prilaz");
    expect(await savedProject(id)).toMatchObject({
      name: "Parking i prilaz",
      slug: "parking-kod-dzamije",
    });
  });

  it("keeps the texts of a project visitors have seen", async () => {
    const { id } = await createProject({ visibility: "hidden" });
    const result = await onProject(basicsAction, id, { ...texts, name: "Divanhana", summary: "" });

    expect(statusOf(result)).toBe(400);
    expect(await savedProject(id)).toMatchObject({
      summary: "Gradimo prostor za druženje džematlija.",
    });
  });
});

describe("project list", () => {
  it("publishes only a project with its texts", async () => {
    const empty = await createProject({ visibility: "draft", summary: "", body: "" });
    const ready = await createProject({ visibility: "draft" });

    expect(statusOf(await onList({ intent: "publish", id: empty.id }))).toBe(302);
    expect(await onList({ intent: "publish", id: ready.id })).toMatchObject({ ok: true });

    expect(await savedProject(empty.id)).toMatchObject({ visibility: "draft" });
    expect(await savedProject(ready.id)).toMatchObject({ visibility: "published" });
  });

  it("changes only the status of the work", async () => {
    const { id } = await createProject({ status: "active", fundraising: "active" });

    await onList({ intent: "set-status", id, status: "completed" });
    expect(await savedProject(id)).toMatchObject({
      status: "completed",
      visibility: "published",
      fundraising: "active",
    });

    await expect(onList({ intent: "set-status", id, status: "sutra" })).rejects.toMatchObject({
      status: 400,
    });
    expect(await savedProject(id)).toMatchObject({ status: "completed" });
  });

  it("keeps the homepage choice when a second editor makes it too", async () => {
    const { id } = await createProject({ showOnHome: true });

    for (const [intent, showOnHome] of [
      ["remove-from-home", false],
      ["remove-from-home", false],
      ["show-on-home", true],
    ] as const) {
      await onList({ intent, id });
      expect(await savedProject(id)).toMatchObject({ showOnHome });
    }
  });

  it("hides a project and leaves its posts published", async () => {
    const project = await createProject();
    const post = await createPost({ projectId: project.id, status: "published" });

    await onList({ intent: "hide", id: project.id });

    expect(await savedProject(project.id)).toMatchObject({ visibility: "hidden" });
    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({
      status: "published",
      projectId: project.id,
    });
  });

  it("deletes a project with only a goal, but never one with a confirmed amount", async () => {
    const withGoal = await createProject({ fundingEntries: { create: { goal: 5_000_000 } } });
    const withAmount = await createProject({
      fundingEntries: {
        create: [
          { raised: 100_000, asOf: new Date("2027-01-01") },
          // Removing the total later does not remove the history.
          { raised: null, asOf: null },
        ],
      },
    });
    const post = await createPost({ projectId: withGoal.id });

    await onList({ intent: "delete", id: withGoal.id });
    await onList({ intent: "delete", id: withAmount.id });

    expect(await prisma.project.findMany({ select: { id: true } })).toEqual([
      { id: withAmount.id },
    ]);
    expect(await amountsOf(withAmount.id)).toHaveLength(2);
    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({
      projectId: null,
    });
  });

  it("confirms the deletion also when someone else already deleted the project", async () => {
    const project = await createProject();

    await prisma.project.delete({ where: { id: project.id } });

    const { headers } = (await onList({ intent: "delete", id: project.id })) as Response;
    const { toast } = await getToast(
      new Request(testUrl("/admin/projekti"), {
        headers: { Cookie: headers.get("Set-Cookie") ?? "" },
      }),
    );

    expect(headers.get("Location")).toBe("/admin/projekti");
    expect(toast?.description).toBe("Projekat je obrisan. Povezane objave su ostale.");
  });
});

const saveAmount = (id: string, values: Record<string, string>) =>
  onList({ intent: "save-amount", id, asOf: "2026-01-15", ...values });

async function latestEntryId(projectId: string) {
  const { id } = await prisma.projectFundingEntry.findFirstOrThrow({
    where: { projectId },
    orderBy: { id: "desc" },
  });

  return String(id);
}

async function phasesOf(id: string) {
  const { phases } = expectData(
    await callLoader(phasesLoader, { url: testUrl("/"), params: { id }, context }),
  );

  return phases;
}

async function phaseNames(id: string) {
  const phases = await phasesOf(id);

  return phases.map(({ name }) => name);
}

async function photosOf(id: string) {
  const { photos } = expectData(
    await callLoader(photosLoader, { url: testUrl("/"), params: { id }, context }),
  );

  return photos;
}

describe("confirmed amounts", () => {
  it("adds each amount to the history with its editor", async () => {
    const { id } = await createProject();

    await saveAmount(id, { raised: "10.000", goal: "50.000", basedOn: "" });
    await saveAmount(id, { raised: "12.500", goal: "50.000", basedOn: await latestEntryId(id) });

    expect(await amountsOf(id)).toEqual([
      { raised: 1_000_000, goal: 5_000_000 },
      { raised: 1_250_000, goal: 5_000_000 },
    ]);

    const { history } = expectData(
      await callLoader(fundingLoader, { url: testUrl("/"), params: { id }, context }),
    );

    expect(history[0]?.editor?.name).toBe("Urednik Primjer");
  });

  it("changes nothing when the same form is sent twice", async () => {
    const { id } = await createProject();
    const values = { raised: "10.000", basedOn: "" };

    expect(statusOf(await saveAmount(id, values))).toBe(302);
    expect(statusOf(await saveAmount(id, values))).toBe(302);
    expect(await amountsOf(id)).toHaveLength(1);
  });

  it("refuses a form opened before another editor saved", async () => {
    const { id } = await createProject();

    await saveAmount(id, { raised: "10.000", basedOn: "" });

    expect(await saveAmount(id, { raised: "11.000", basedOn: "" })).toEqual({ kind: "stale" });
    expect(await amountsOf(id)).toEqual([{ raised: 1_000_000, goal: null }]);
  });

  it("lowers the total only with a confirmation", async () => {
    const { id } = await createProject();

    await saveAmount(id, { raised: "10.000", basedOn: "" });
    const lower = { raised: "9.500", basedOn: await latestEntryId(id) };

    expect(await saveAmount(id, lower)).toMatchObject({
      kind: "invalid",
      result: { error: { confirmDecrease: [expect.stringContaining("10.000 KM")] } },
    });
    await saveAmount(id, { ...lower, confirmDecrease: "on" });
    expect(await amountsOf(id)).toHaveLength(2);
  });
});

describe("contribution methods", () => {
  it("changes a saved account only with a confirmation", async () => {
    const { id } = await createProject();
    const values = {
      intent: "save-contributions",
      accountSource: "dedicated",
      domesticEnabled: "on",
      domesticRecipient: "Džemat Primjer",
      domesticAccount: OTHER_FICTIONAL_ACCOUNT,
    };
    const savedAccount = () =>
      prisma.projectContributions.findUniqueOrThrow({
        where: { projectId: id },
        select: { domesticAccount: true },
      });

    expect(await onProject(fundingAction, id, values)).toMatchObject({ kind: "invalid" });
    expect(await savedAccount()).toEqual({ domesticAccount: FICTIONAL_ACCOUNT });

    await onProject(fundingAction, id, { ...values, confirmAccountChange: "on" });
    expect(await savedAccount()).toEqual({ domesticAccount: OTHER_FICTIONAL_ACCOUNT });
  });

  it("asks for another person when the chosen contact was deleted meanwhile", async () => {
    const { id } = await createProject();
    const contact = await createContact();
    const values = {
      intent: "save-contributions",
      accountSource: "community",
      confirmAccountChange: "on",
      personalEnabled: "on",
      personalContactId: contact.id,
    };
    const chosen = () =>
      prisma.projectContributions.findUniqueOrThrow({
        where: { projectId: id },
        select: { personalEnabled: true, personalContactId: true },
      });

    await onProject(fundingAction, id, values);
    expect(await chosen()).toEqual({ personalEnabled: true, personalContactId: contact.id });

    await prisma.contact.delete({ where: { id: contact.id } });

    expect(await onProject(fundingAction, id, values)).toMatchObject({
      result: {
        error: { personalContactId: ["Kontakt više nije dostupan. Odaberite drugu osobu."] },
      },
    });
    expect(await chosen()).toEqual({ personalEnabled: true, personalContactId: null });
  });

  it("changes the fundraising status without touching the account", async () => {
    const { id } = await createProject();

    await onProject(fundingAction, id, { intent: "set-fundraising", fundraising: "ended" });

    expect(
      await prisma.project.findUniqueOrThrow({
        where: { id },
        select: { fundraising: true, contributions: { select: { domesticAccount: true } } },
      }),
    ).toEqual({ fundraising: "ended", contributions: { domesticAccount: FICTIONAL_ACCOUNT } });
  });

  it("refuses an unknown fundraising status", async () => {
    const { id } = await createProject();

    await expect(
      onProject(fundingAction, id, { intent: "set-fundraising", fundraising: "sutra" }),
    ).rejects.toMatchObject({ status: 400 });
    expect(await savedProject(id)).toMatchObject({ fundraising: "active" });
  });
});

describe("phases", () => {
  it("adds phases at the end and stores the order the editor chose", async () => {
    const { id } = await createProject();

    for (const name of ["Temelji", "Zidovi", "Krov"]) {
      await onProject(phasesAction, id, { intent: "save", name, status: "active" });
    }

    const [first, second, third] = await phasesOf(id);
    const order = [second?.id, first?.id, third?.id].join(",");

    await onProject(phasesAction, id, { intent: "reorder", order });
    await onProject(phasesAction, id, { intent: "reorder", order });
    expect(await phaseNames(id)).toEqual(["Zidovi", "Temelji", "Krov"]);
  });

  it("refuses an order that no longer matches the phases", async () => {
    const { id } = await createProject({
      phases: {
        create: [
          { name: "Temelji", position: 0 },
          { name: "Krov", position: 1 },
        ],
      },
    });
    const [first] = await phasesOf(id);
    const result = await onProject(phasesAction, id, { intent: "reorder", order: first?.id ?? "" });

    expect(statusOf(result)).toBe(302);
    expect(await phaseNames(id)).toEqual(["Temelji", "Krov"]);
  });
});

describe("a phase another editor deleted", () => {
  it("is saved again at the end, with what this editor typed", async () => {
    const { id } = await createProject({
      phases: {
        create: [
          { name: "Krov", position: 0 },
          { name: "Fasada", position: 1 },
        ],
      },
    });
    const [roof] = await phasesOf(id);

    await onProject(phasesAction, id, { intent: "delete", id: roof?.id ?? "" });
    await onProject(phasesAction, id, {
      intent: "save",
      id: roof?.id ?? "",
      name: "Krov i oluci",
      status: "planned",
    });
    expect(await phaseNames(id)).toEqual(["Fasada", "Krov i oluci"]);
  });
});

describe("next step of a phase", () => {
  const phaseIn = async (status: "planned" | "active" | "completed", endsOn: Date) => {
    const { id } = await createProject({
      phases: { create: [{ name: "Krov", position: 0, status, endsOn }] },
    });
    const [phase] = await phasesOf(id);

    return {
      take: async (intent: "start" | "finish") => {
        await onProject(phasesAction, id, { intent, id: phase?.id ?? "" });
        const [saved] = await phasesOf(id);

        return saved;
      },
    };
  };

  const plannedEnd = new Date("2099-06-01T00:00:00Z");

  it("starts a planned phase and keeps its planned end", async () => {
    const { take } = await phaseIn("planned", plannedEnd);

    expect(await take("start")).toMatchObject({ status: "active", endsOn: plannedEnd });
  });

  it("finishes an active phase on the current day in Sarajevo", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-03-10T23:30:00Z") });
    const { take } = await phaseIn("active", plannedEnd);

    expect(await take("finish")).toMatchObject({
      status: "completed",
      endsOn: new Date("2027-03-11T00:00:00Z"),
    });
  });

  it("keeps the day a phase ended when the request repeats", async () => {
    const ended = new Date("2026-05-12T00:00:00Z");
    const { take } = await phaseIn("completed", ended);

    expect(await take("finish")).toMatchObject({ status: "completed", endsOn: ended });
    expect(await take("start")).toMatchObject({ status: "completed", endsOn: ended });
  });
});

describe("photos", () => {
  it("stores photos, moves the cover, and stops at the limit", async () => {
    const { id } = await createProject();

    const upload = (count: number) => {
      const formData = form({ intent: "add" });

      for (let index = 0; index < count; index += 1) {
        formData.append("images", tinyPngFile(`${index}.png`));
      }

      return onProject(photosAction, id, formData);
    };

    await upload(3);
    const uploaded = await photosOf(id);
    const last = uploaded.at(-1);

    await onProject(photosAction, id, { intent: "make-cover", id: last?.id ?? "" });
    const [cover] = await photosOf(id);

    expect(cover?.id).toBe(last?.id);

    expect(await upload(8)).toEqual({ error: "Projekat može imati najviše 10 fotografija." });
    expect(await photosOf(id)).toHaveLength(3);
  });
});

describe("list loader", () => {
  it("names the phases under way in their order", async () => {
    await createProject({
      phases: {
        create: [
          { name: "Krov", position: 2, status: "active" },
          { name: "Temelji", position: 1, status: "active" },
          { name: "Dozvole", position: 0, status: "completed" },
        ],
      },
    });

    const { projects } = expectData(
      await callLoader(listLoader, { url: testUrl("/admin/projekti"), context }),
    );

    expect(projects).toMatchObject([{ activePhases: ["Temelji", "Krov"] }]);
  });
});

describe("project header", () => {
  it("says what a draft still needs", async () => {
    const { id } = await createProject({ visibility: "draft", body: "" });
    const { project } = expectData(
      await callLoader(headerLoader, { url: testUrl("/"), params: { id }, context }),
    );

    expect(project.has).toEqual({ summary: true, body: false, cover: false });
  });
});
