import { expect, test } from "@playwright/test";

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

test("visitors choose reminders alone and can turn everything off", async ({ page }) => {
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
        getSubscription: () => Promise.resolve(subscribed ? subscription : null),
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
