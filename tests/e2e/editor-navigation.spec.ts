import { expect } from "@playwright/test";

import { ensurePosts, POSTS_TITLES } from "./fixtures/seed-posts";
import { loginAsAdmin } from "./utils/admin";
import { test } from "./utils/test";

test.use({ viewport: { width: 1440, height: 900 } });

test.beforeEach(async ({ page }) => {
  await loginAsAdmin(page);
});

test("untouched contact settings open and close without a warning, even after toggling back", async ({
  page,
}) => {
  const nav = page.getByRole("navigation", { name: "Admin sekcije" });
  const open = nav.getByRole("link", { name: "Kontakt" });
  const leave = nav.getByRole("link", { name: "Objave" });

  await open.click();
  const field = page.getByRole("checkbox", { name: /Prikaži sekciju/ }).first();

  await expect(field).toBeVisible();
  await leave.click();
  await expect(page).toHaveURL(/\/admin\/objave$/);
  await expect(page.getByRole("link", { name: "Nova objava", exact: true })).toBeVisible();
  await open.click();
  await expect(page).toHaveURL(/\/admin\/kontakt$/);
  await expect(field).toBeChecked();
  await field.click();
  await expect(field).not.toBeChecked();
  // Re-opening this sidebar entry must not make the edited value the saved value.
  const reselected = page.waitForEvent("framenavigated");

  await open.click();
  await reselected;
  await expect(field).not.toBeChecked();
  await leave.click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Nastavi uređivati" }).click();
  await field.click();
  await expect(field).toBeChecked();
  await leave.click();
  await expect(page).toHaveURL(/\/admin\/objave$/);
});

test("all five new post templates can be left unchanged", async ({ page }) => {
  await page.goto("/admin/objave");

  for (const [label, type] of [
    ["Obavijest", "obavijest"],
    ["Hutba", "hutba"],
    ["Sergija", "sergija"],
    ["Priča", "price"],
    ["Smrtovnica", "smrtovnica"],
  ] as const) {
    await page.getByRole("link", { name: "Nova objava", exact: true }).click();
    await page.getByRole("link", { name: new RegExp("^" + label) }).click();
    await expect(page.getByLabel("Vrsta")).toHaveValue(type);
    await page.getByRole("link", { name: "Odustani" }).click();
    await expect(page.getByRole("link", { name: "Nova objava", exact: true })).toBeVisible();
  }
});

test("an empty video row and cleared text leave a new post unchanged", async ({ page }) => {
  await page.goto("/admin/objave/nova?vrsta=obavijest");
  await page.getByRole("button", { name: "Dodaj video" }).click();
  await expect(page.getByRole("textbox", { name: "YouTube link 2" })).toHaveValue("");

  const body = page.getByRole("textbox", { name: "Tekst", exact: true });

  await body.fill("Probni tekst");
  await expect(body).toHaveText("Probni tekst");

  // fill("") can send Delete before Tiptap sees the browser's selection.
  await body.press("ControlOrMeta+a");
  await body.press("Backspace");
  await expect(body).toHaveText("");

  await page.getByRole("link", { name: "Odustani" }).click();
  await expect(page).toHaveURL(/\/admin\/objave$/);
});

test("an invalid mobile post focuses the editor and keeps the user's input", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/objave/nova?vrsta=obavijest");
  const title = page.getByRole("textbox", { name: "Naslov" });
  const body = page.getByRole("textbox", { name: "Tekst", exact: true });

  await title.fill("Važna obavijest");
  await page.getByRole("button", { name: "Sačuvaj", exact: true }).click();
  await expect(body).toBeFocused();
  await expect(body).toHaveAccessibleDescription("Tekst je obavezan.");
  await expect(page.getByText("Tekst je obavezan.")).toBeInViewport();

  const cancel = page.getByRole("link", { name: "Odustani" });

  await cancel.press("Enter");
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cancel).toBeFocused();
  await expect(title).toHaveValue("Važna obavijest");
});

test("opening an existing post does not mark its saved values as edits", async ({ page }) => {
  await ensurePosts();
  await page.goto("/admin/objave");
  await page.getByRole("link", { name: POSTS_TITLES[0], exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Naslov" })).toHaveValue(POSTS_TITLES[0]);
  await page.getByRole("link", { name: "Odustani" }).click();
  await expect(page).toHaveURL(/\/admin\/objave$/);
});

test("new message and date sheets close without a warning before editing", async ({ page }) => {
  await page.goto("/admin/obavijesna-traka");
  await page.getByRole("button", { name: "Nova poruka" }).click();
  await page.getByRole("dialog").getByText("Odustani").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(/\/admin\/obavijesna-traka$/);
  await page.goto("/admin/vazni-datumi");
  await page.getByRole("link", { name: "Novi datum" }).click();
  await page.getByRole("dialog").getByText("Odustani").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(/\/admin\/vazni-datumi$/);
});

test("a question can be inspected without discarding an answer", async ({ page }) => {
  await page.goto("/admin/pitanja");
  await page.getByRole("link", { name: "Odgovori", exact: true }).first().click();
  await page.getByRole("link", { name: "Odustani" }).click();
  await expect(page.getByRole("link", { name: "Odgovori", exact: true }).first()).toBeVisible();
});
