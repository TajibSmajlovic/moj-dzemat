import { href } from "react-router";

import { expect, type Page } from "@playwright/test";

import { adminNewPostHref, postHref } from "../../../app/features/posts/post-routes";
import type { PostTypeValue } from "../../../app/features/posts/post-type";
import { fillPostForm } from "./post-form";

export const ADMIN_POSTS_URL = new RegExp(`${href("/admin/objave")}$`);
export const ADMIN_POSTS_PAGE_TWO_URL = new RegExp(String.raw`${href("/admin/objave")}\?page=2$`);
export const ADMIN_POSTS_INDEX_PAGE_TWO_URL = new RegExp(
  String.raw`${href("/admin/objave")}\?index&page=2$`,
);
export const ADMIN_POST_NEW_URL = new RegExp(
  String.raw`${href("/admin/objave/nova")}(\?vrsta=[a-z]+)?$`,
);
export const ADMIN_POST_EDIT_URL = new RegExp(`${href("/admin/objave")}/[^/]+$`);
export const ADMIN_POST_PREVIEW_URL = new RegExp(`${href("/admin/objave")}/[^/]+/pregled$`);

export function adminPostItem(page: Page, title: string) {
  const postLink = page.getByRole("link", { name: title, exact: true });

  return page.getByRole("row").or(page.getByRole("article")).filter({ has: postLink });
}

export async function openDeleteDialogForPost(page: Page, title: string) {
  await adminPostItem(page, title)
    .getByRole("button", { name: `Obriši "${title}"`, exact: true })
    .click();
}

export async function createPostThroughAdmin(
  page: Page,
  options: {
    title: string;
    slug: string;
    body?: string;
    type?: PostTypeValue;
  },
) {
  await page.goto(adminNewPostHref({ type: options.type ?? "obavijest" }));
  await expect(page).toHaveURL(ADMIN_POST_NEW_URL);

  await fillPostForm(page, {
    title: options.title,
    slug: options.slug,
    body: options.body ?? "Ovo je jednostavan E2E test sadržaj objave.",
    publish: true,
  });

  await page.getByRole("button", { name: "Objavi", exact: true }).click();

  // Ensure the create action completed and we left the admin form route.
  await expect(page).toHaveURL(new RegExp(`${postHref(options.slug)}$`));
}
