// @vitest-environment happy-dom

import { startTransition, useState, type ComponentProps, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";

import { setImmediate } from "node:timers/promises";
import { afterEach, expect, test, vi } from "vitest";

import { ContactSectionForm } from "#app/features/contact/admin/components/contact-section-forms";
import { PostForm } from "#app/features/posts/admin/components/post-form";
import { PrayerTimesForm } from "#app/features/prayer-times/admin/components/prayer-times-form";
import { AmountForm } from "#app/features/projects/admin/components/amount-form";
import { ContributionsForm } from "#app/features/projects/admin/components/contributions-form";

/** Every tenth step is enough to type at least once between each form and its fields. */
const PAUSE_STEP = 10;

const form = { lastResult: null, submitting: false };

const post: ComponentProps<typeof PostForm>["post"] = {
  id: "post",
  title: "Predavanje",
  slug: "predavanje",
  type: "dogadjaj",
  body: "<p>Tekst</p>",
  status: "draft",
  createdAt: new Date("2030-01-01T00:00:00Z"),
  featured: null,
  pinned: null,
  notifyOnPublish: false,
  projectId: null,
  images: [],
  events: [
    {
      id: "event",
      day: "2030-01-10",
      time: { kind: "clock", start: 1080, end: null },
      location: "Džamija",
      reminder: "none",
    },
  ],
  signups: null,
};

type Draw = {
  form: () => ReactNode;
  /** What was done before the page draws again. */
  before: () => void;
  typed: [name: string, value: string];
  afterwards: () => void;
  expected: () => void;
};

let root: Root | undefined;

function clear() {
  root?.unmount();
  document.body.replaceChildren();
}

afterEach(() => {
  vi.restoreAllMocks();
  clear();
});

test.each<[string, Draw]>([
  [
    "prayer times say which day is missing",
    {
      form: () => (
        <PrayerTimesForm
          times={{
            sabahMinute: 375,
            dzumaWinterMinute: 720,
            dzumaSummerMinute: 780,
            teravijaMinute: null,
            teravijaFrom: null,
            teravijaUntil: null,
            bajramMinute: null,
            bajramOn: null,
          }}
          {...form}
        />
      ),
      before: () => type("teravijaMinute", "19:00"),
      typed: ["teravijaMinute", "19:30"],
      afterwards: save,
      expected: () => expect(errorOf("teravijaFrom")).toBe("Unesite dan prve teravije."),
    },
  ],
  [
    "a project opens the payment details that miss something",
    {
      form: () => (
        <ContributionsForm
          canEditContacts
          settings={{
            accountSource: "dedicated",
            domesticEnabled: true,
            domesticRecipient: null,
            domesticAccount: "1290079401028494",
            domesticBank: null,
            domesticPurpose: null,
            foreignEnabled: false,
            foreignRecipient: null,
            foreignRecipientAddress: null,
            foreignIban: null,
            foreignSwift: null,
            foreignBank: null,
            foreignBankAddress: null,
            foreignPurpose: null,
            personalEnabled: false,
            personalContactId: null,
            personalInstructions: null,
          }}
          communityAccount={null}
          contacts={[]}
          contactPicker={null}
          {...form}
        />
      ),
      before: () => type("domesticPurpose", "Za"),
      typed: ["domesticPurpose", "Za divanhanu"],
      afterwards: save,
      expected: () => {
        expect(errorOf("domesticRecipient")).toBe("Unesite naziv primaoca.");
        expect(control("domesticRecipient").closest("[hidden]")).toBeNull();
      },
    },
  ],
  [
    "a lower amount asks to be confirmed",
    {
      form: () => (
        <AmountForm
          projectId="project"
          current={{
            id: 1,
            raised: 1_250_000,
            goal: 2_000_000,
            asOf: new Date("2026-09-01T00:00:00Z"),
          }}
          stale={false}
          onCancel={vi.fn()}
          {...form}
        />
      ),
      before: () => {
        type("raised", "100");
        control("raised").focus();
        control("raised").blur();
      },
      typed: ["goal", "30.000"],
      afterwards: save,
      expected: () => expect(errorOf("confirmDecrease")).toBeTruthy(),
    },
  ],
  [
    "a changed account asks to be confirmed",
    {
      form: () => (
        <ContactSectionForm
          section="bank"
          info={{
            showAbout: false,
            aboutText: null,
            showContact: false,
            contactEmail: null,
            officeHours: null,
            showBank: true,
            bankAccount: "BA391290079401028494",
            bankBeneficiary: "Džemat Primjer",
            bankName: null,
            bankSwift: null,
            bankNote: null,
            showLocation: false,
            updatedAt: new Date("2026-09-01T00:00:00Z"),
            contacts: [],
          }}
          onCancel={vi.fn()}
          {...form}
        />
      ),
      before: () => type("bankAccount", "1011320053423595"),
      typed: ["bankName", "Izmišljena banka"],
      afterwards: save,
      expected: () => expect(errorOf("confirmAccountChange")).toBeTruthy(),
    },
  ],
  [
    "a post says that its title is missing",
    {
      form: () => <PostForm post={post} projects={[]} webPushEnabled canScheduleReminders />,
      before: () => {
        type("title", "");
        type("events[0].location", "Sala");
      },
      typed: ["events[0].location", "Velika sala"],
      afterwards: save,
      expected: () => expect(errorOf("title")).toBeTruthy(),
    },
  ],
  [
    "an event without a stated time hides its hours",
    {
      form: () => <PostForm post={post} projects={[]} webPushEnabled canScheduleReminders />,
      before: () => type("events[0].location", "Sala"),
      typed: ["events[0].location", "Velika sala"],
      afterwards: () => type("events[0].time", "unstated"),
      expected: () => expect(document.querySelector('[name="events[0].start"]')).toBeNull(),
    },
  ],
  [
    "an event says when its reminder is sent",
    {
      form: () => <PostForm post={post} projects={[]} webPushEnabled canScheduleReminders />,
      before: () => type("events[0].location", "Sala"),
      typed: ["events[0].location", "Velika sala"],
      afterwards: () => type("events[0].reminder", "previous"),
      expected: () => expect(document.body.textContent).toContain("Šalje se 9. januar 2030."),
    },
  ],
])("%s after typing while the page was drawing", { timeout: 60_000 }, async (_name, draw) => {
  let typedWhileDrawing = 0;

  while (await typeAtPause(typedWhileDrawing * PAUSE_STEP, draw)) typedWhileDrawing += 1;

  expect(typedWhileDrawing).toBeGreaterThan(5);
});

/** Draws the form again, types after `pause` steps, and tells whether it was still drawing. */
async function typeAtPause(pause: number, draw: Draw): Promise<boolean> {
  let redraw!: (version: string) => void;

  function Page() {
    const [version, setVersion] = useState("first");

    redraw = setVersion;

    return (
      <>
        {draw.form()}
        <output>{version}</output>
      </>
    );
  }

  const container = document.createElement("div");

  root = createRoot(container);
  const drawn = (version: string) =>
    vi.waitUntil(() => document.querySelector("output")?.textContent === version, {
      interval: 1,
      timeout: 10_000,
    });

  document.body.append(container);
  root.render(<RouterProvider router={createMemoryRouter([{ path: "*", element: <Page /> }])} />);
  await drawn("first");
  draw.before();
  redraw("second");
  await drawn("second");
  await settled();

  // React stops after 5 ms to let the browser handle input. A clock that moves at every
  // look makes it stop after each small step.
  let now = performance.now();
  const clock = vi.spyOn(performance, "now").mockImplementation(() => (now += 1));

  startTransition(() => redraw("third"));

  for (let step = 0; step < pause; step += 1) await setImmediate();

  const stillDrawing = document.querySelector("output")?.textContent !== "third";

  if (stillDrawing) type(...draw.typed);

  clock.mockRestore();
  await drawn("third");
  await settled();
  draw.afterwards();
  await settled();
  draw.expected();
  clear();

  return stillDrawing;
}

/** Lets React and the form react to what was just done. */
async function settled() {
  for (let step = 0; step < 3; step += 1) await setImmediate();
}

function control(name: string): HTMLInputElement | HTMLSelectElement {
  const found = document.querySelector(`[name="${CSS.escape(name)}"]`);

  if (found instanceof HTMLInputElement || found instanceof HTMLSelectElement) return found;

  throw new Error(`The form has no field "${name}".`);
}

/** Changes the field as a person does, past React's own record of its value. */
function type(name: string, value: string) {
  const field = control(name);

  Reflect.set(Object.getPrototypeOf(field), "value", value, field);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

function save() {
  document.querySelector<HTMLButtonElement>('form button[type="submit"]')?.click();
}

function errorOf(name: string): string | undefined {
  return document.querySelector(`[id$="-${CSS.escape(name)}-error"]`)?.textContent;
}
