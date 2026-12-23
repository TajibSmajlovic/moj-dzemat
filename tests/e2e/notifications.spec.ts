import { expect, type Page } from "@playwright/test";

import { test } from "./utils/test";

test("only authenticated empty requests may wake the sender", async ({ request }) => {
  const url = "/resources/web-push/reminders";
  const unauthorized = await request.post(url);

  expect(unauthorized.status()).toBe(401);
  const headers = { Authorization: "Bearer " + process.env.REMINDER_WAKE_SECRET };
  const invalid = await request.post(url, { headers, data: { day: "2026-12-10" } });

  expect(invalid.status()).toBe(400);
  const wake = await request.post(url, { headers });

  expect(wake.status()).toBe(204);
  expect(wake.headers()["cache-control"]).toBe("no-store");
});

const NO_CHOICES = { obituaries: false, news: false, reminders: false, announcements: false };

async function setupBrowser(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    let subscribed = sessionStorage.getItem("rotated") === "true";
    const endpoint = subscribed
      ? "https://push.example.org/replacement"
      : "https://push.example.org/device";
    const subscription = {
      endpoint,
      toJSON: () => ({ endpoint }),
      unsubscribe: () => {
        if (sessionStorage.getItem("offline")) return Promise.resolve(false);
        subscribed = false;

        return Promise.resolve(true);
      },
    };
    const registration = {
      active: {
        postMessage: (_message: unknown, ports: MessagePort[]) =>
          ports[0]?.postMessage({ supported: true, version: 1, categories: true }),
      },
      pushManager: {
        async getSubscription() {
          if (sessionStorage.getItem("holdSubscription")) {
            await new Promise<void>((resolve) => {
              globalThis.addEventListener("resume-subscription", () => resolve(), { once: true });
            });
          }

          return subscribed ? subscription : null;
        },
        subscribe: () => {
          subscribed = true;

          return Promise.resolve(subscription);
        },
      },
    };

    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        ready: Promise.resolve(registration),
        getRegistration: () => Promise.resolve(registration),
      },
    });
    Object.defineProperty(globalThis, "Notification", {
      configurable: true,
      value: { permission: "granted" },
    });
  });
}

test("visitors choose reminders alone and can turn everything off", async ({ page }) => {
  await setupBrowser(page);
  let unavailable = true;
  const saves: unknown[] = [];

  await page.route("**/resources/web-push/subscription", async (route) => {
    if (route.request().method() === "DELETE") {
      await route.fulfill({ status: 204 });

      return;
    }

    const data: unknown = route.request().postDataJSON();

    if (data && typeof data === "object" && "preferences" in data) saves.push(data.preferences);

    if (unavailable) {
      unavailable = false;
      await route.fulfill({ status: 503 });

      return;
    }

    await route.fulfill({ json: saves.at(-1) });
  });
  await page.goto("/obavijesti");
  const obituaries = page.getByRole("checkbox", { name: "Smrtovnice" });
  const news = page.getByRole("checkbox", { name: "Novosti iz džemata" });
  const reminders = page.getByRole("checkbox", { name: "Podsjetnici na događaje" });

  await expect(obituaries).toBeChecked();
  await expect(news).toBeChecked();
  await expect(reminders).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Hitne poruke" })).not.toBeChecked();
  await obituaries.uncheck();
  await news.uncheck();
  await reminders.check();
  await page.getByRole("button", { name: "Uključi obavijesti" }).click();
  await page.getByRole("button", { name: "Pokušaj ponovo" }).click();
  const edit = page.getByRole("button", { name: "Uredi postavke" });

  await expect(edit).toBeVisible();
  // Simulate the browser replacing its endpoint between visits.
  await page.evaluate(() => sessionStorage.setItem("rotated", "true"));
  await page.reload();
  await edit.click();
  await expect(reminders).toBeChecked();
  expect(saves).toEqual(Array.from({ length: 3 }, () => ({ ...NO_CHOICES, reminders: true })));
  await reminders.uncheck();
  await page.getByRole("button", { name: "Isključi sve" }).click();
  await expect(obituaries).toBeChecked();
});

test("keeps settings locked until a change from another tab has loaded", async ({ page }) => {
  await setupBrowser(page);
  const newsOnly = { ...NO_CHOICES, news: true };
  const remindersOnly = { ...NO_CHOICES, reminders: true };
  let current = newsOnly;

  await page.route("**/resources/web-push/subscription", async (route) => {
    await route.fulfill({ json: current });
  });
  await page.goto("/obavijesti");
  await page.getByRole("button", { name: "Uključi obavijesti" }).click();
  await expect(page.getByText("Novosti iz džemata", { exact: true })).toBeVisible();
  current = remindersOnly;
  await page.evaluate(() => sessionStorage.setItem("holdSubscription", "true"));
  await page.getByRole("button", { name: "Uredi postavke" }).click();
  const announcements = page.getByRole("checkbox", { name: "Hitne poruke" });

  await expect(page.getByRole("heading", { name: "Povezivanje uređaja…" })).toBeVisible();
  await expect(announcements).toBeHidden();
  await page.evaluate(() => {
    sessionStorage.removeItem("holdSubscription");
    globalThis.dispatchEvent(new Event("resume-subscription"));
  });
  await announcements.check();
  await expect(announcements).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Podsjetnici na događaje" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Novosti iz džemata" })).not.toBeChecked();
});

test("explains a failed opt-out and lets the visitor retry it", async ({ page }) => {
  await setupBrowser(page);
  let offline = true;

  await page.route("**/resources/web-push/subscription", async (route) => {
    if (route.request().method() === "DELETE") {
      await route.fulfill({ status: offline ? 503 : 204 });
    } else {
      await route.fulfill({ json: { ...NO_CHOICES, reminders: true } });
    }
  });
  await page.goto("/obavijesti");
  await page.getByRole("checkbox", { name: "Novosti iz džemata" }).uncheck();
  await page.getByRole("checkbox", { name: "Podsjetnici na događaje" }).check();
  await page.getByRole("button", { name: "Uključi obavijesti" }).click();
  await page.evaluate(() => sessionStorage.setItem("offline", "true"));
  await page.getByRole("button", { name: "Isključi", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Isključivanje obavijesti nije uspjelo" }),
  ).toBeVisible();
  offline = false;
  await page.evaluate(() => sessionStorage.removeItem("offline"));
  await page.getByRole("button", { name: "Pokušaj ponovo" }).click();
  await expect(page.getByRole("heading", { name: "Odaberite šta želite primati" })).toBeVisible();
});

test("an offer leads to its own choice and disappears once the visitor has it", async ({
  page,
}) => {
  await setupBrowser(page);
  await page.route("**/resources/web-push/subscription", async (route) => {
    const { preferences } = route.request().postDataJSON() as { preferences: unknown };

    await route.fulfill({ json: preferences });
  });
  await page.goto("/objave?vrsta=smrtovnica");
  const offer = page.getByRole("link", { name: "Javi mi: Smrtovnice" });

  await offer.click();
  await expect(page).toHaveURL("/obavijesti?izbor=smrtovnice");
  await expect(page.getByRole("checkbox", { name: "Smrtovnice" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Novosti iz džemata" })).not.toBeChecked();
  await page.getByRole("button", { name: "Uključi obavijesti" }).click();
  await expect(page.getByText("Smrtovnice", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Nazad" }).click();
  await expect(page.getByRole("heading", { name: "Sve smrtovnice" })).toBeVisible();
  await expect(offer).toBeHidden();

  await page.getByRole("link", { name: "Sve", exact: true }).click();
  await page.getByRole("link", { name: "Javi mi: Novosti iz džemata" }).click();
  await expect(page.getByRole("checkbox", { name: "Smrtovnice" })).toBeChecked();
  await page.getByRole("button", { name: "Sačuvaj izmjene" }).click();
  await expect(page.getByText("Smrtovnice · Novosti iz džemata")).toBeVisible();
});

test("the settings stay reachable from every public page", async ({ page }) => {
  await setupBrowser(page);
  await page.goto("/kontakt");
  await page.getByRole("link", { name: "Postavke obavijesti" }).click();
  await expect(page.getByRole("heading", { name: "Obavijesti na ovom uređaju" })).toBeVisible();
});
