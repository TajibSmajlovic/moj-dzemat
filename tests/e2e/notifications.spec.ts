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
  await page.goto("/objave");
  const posts = page.getByRole("checkbox", { name: "Nove objave" });
  const dates = page.getByRole("checkbox", { name: "Važni datumi" });

  await expect(posts).toBeChecked();
  await expect(dates).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Važna obavještenja" })).not.toBeChecked();
  await posts.uncheck();
  await dates.check();
  await page.getByRole("button", { name: "Uključi obavijesti" }).click();
  await page.getByRole("button", { name: "Pokušaj ponovo" }).click();
  const edit = page.getByRole("button", { name: "Uredi postavke" });

  await expect(edit).toBeVisible();
  // Simulate the browser replacing its endpoint between visits.
  await page.evaluate(() => sessionStorage.setItem("rotated", "true"));
  await page.reload();
  await edit.click();
  await expect(dates).toBeChecked();
  expect(saves).toEqual(
    Array.from({ length: 3 }, () => ({ posts: false, dates: true, announcements: false })),
  );
  await dates.uncheck();
  await page.getByRole("button", { name: "Isključi sve" }).click();
  await expect(posts).toBeChecked();
});

test("keeps settings locked until a change from another tab has loaded", async ({ page }) => {
  await setupBrowser(page);
  const postsOnly = { posts: true, dates: false, announcements: false };
  const datesOnly = { posts: false, dates: true, announcements: false };
  let current = postsOnly;

  await page.route("**/resources/web-push/subscription", async (route) => {
    await route.fulfill({ json: current });
  });
  await page.goto("/objave");
  await page.getByRole("button", { name: "Uključi obavijesti" }).click();
  await expect(page.getByText("Nove objave", { exact: true })).toBeVisible();
  current = datesOnly;
  await page.evaluate(() => sessionStorage.setItem("holdSubscription", "true"));
  await page.getByRole("button", { name: "Uredi postavke" }).click();
  const announcements = page.getByRole("checkbox", { name: "Važna obavještenja" });

  await expect(page.getByRole("heading", { name: "Povezivanje uređaja…" })).toBeVisible();
  await expect(announcements).toBeHidden();
  await page.evaluate(() => {
    sessionStorage.removeItem("holdSubscription");
    globalThis.dispatchEvent(new Event("resume-subscription"));
  });
  await announcements.check();
  await expect(announcements).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Važni datumi" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Nove objave" })).not.toBeChecked();
});

test("explains a failed opt-out and lets the visitor retry it", async ({ page }) => {
  await setupBrowser(page);
  let offline = true;

  await page.route("**/resources/web-push/subscription", async (route) => {
    if (route.request().method() === "DELETE") {
      await route.fulfill({ status: offline ? 503 : 204 });
    } else {
      await route.fulfill({ json: { posts: false, dates: true, announcements: false } });
    }
  });
  await page.goto("/objave");
  await page.getByRole("checkbox", { name: "Nove objave" }).uncheck();
  await page.getByRole("checkbox", { name: "Važni datumi" }).check();
  await page.getByRole("button", { name: "Uključi obavijesti" }).click();
  await page.evaluate(() => sessionStorage.setItem("offline", "true"));
  await page.getByRole("button", { name: "Isključi", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Isključivanje obavijesti nije uspjelo" }),
  ).toBeVisible();
  offline = false;
  await page.evaluate(() => sessionStorage.removeItem("offline"));
  await page.getByRole("button", { name: "Pokušaj ponovo" }).click();
  await expect(page.getByRole("heading", { name: "Primajte obavijesti džemata" })).toBeVisible();
});
