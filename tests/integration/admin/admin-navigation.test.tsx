// @vitest-environment happy-dom
import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";

import { onTestFinished, expect, it, vi } from "vitest";

import AdminLayout, { loader } from "#app/routes/admin";

import { createQuestion } from "../../factories";
import { createAdminSession } from "../../helpers/auth";
import { callLoader, testUrl } from "../../helpers/route";

async function openLayout(path: string, roleIds?: string[]) {
  const { context } = await createAdminSession({ roleIds });
  const loaderData = await callLoader(loader, { context, url: testUrl(path) });
  const router = createMemoryRouter(
    [{ path: "/admin/*", element: <AdminLayout loaderData={loaderData} /> }],
    { initialEntries: [path] },
  );
  const container = document.createElement("div");

  document.body.append(container);
  const root = createRoot(container);

  root.render(<RouterProvider router={router} />);
  onTestFinished(() => {
    root.unmount();
    router.dispose();
    container.remove();
  });
  await vi.waitFor(() => expect(container.querySelector(":scope aside nav")).toBeTruthy());

  return container;
}

function groups(menu: Element) {
  return [...menu.querySelectorAll("ul")].map((list) => ({
    group: list.getAttribute("aria-label"),
    pages: [...list.querySelectorAll("a")].map((link) => link.getAttribute("href")),
  }));
}

it("groups all eleven links in the sidebar and mobile menu with the current page and counts intact", async () => {
  await createQuestion({ question: "Kada?" });
  const page = await openLayout("/admin/korisnici");
  const sidebar = page.querySelector(":scope aside nav")!;
  const expected = [
    {
      group: "Sadržaj",
      pages: [
        "/admin/objave",
        "/admin/dogadjaji",
        "/admin/vazni-datumi",
        "/admin/vodic",
        "/admin/obavijesna-traka",
      ],
    },
    {
      group: "Džemat",
      pages: ["/admin/projekti", "/admin/pitanja", "/admin/namazi", "/admin/kontakt"],
    },
    { group: "Upravljanje korisnicima", pages: ["/admin/korisnici", "/admin/uloge"] },
  ];

  expect(groups(sidebar)).toEqual(expected);
  expect(sidebar.querySelector('[aria-current="page"]')?.textContent).toBe("Korisnici");
  expect(sidebar.querySelector('[href="/admin/pitanja"]')?.getAttribute("aria-label")).toContain(
    "neodgovorenih pitanja: 1",
  );
  page.querySelector<HTMLButtonElement>('button[aria-label^="Admin meni"]')!.click();
  await vi.waitFor(() => expect(document.querySelector('[role="dialog"] nav')).toBeTruthy());
  const mobile = document.querySelector('[role="dialog"] nav')!;

  expect(groups(mobile)).toEqual(expected);
  mobile.querySelector<HTMLAnchorElement>('a[href="/admin/uloge"]')!.click();
  await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
});

it("omits empty groups and redundant headings for a manager", async () => {
  const page = await openLayout("/admin/projekti/plan/novosti", ["manager"]);
  const sidebar = page.querySelector(":scope aside nav")!;

  expect(groups(sidebar)).toEqual([{ group: null, pages: ["/admin/projekti"] }]);
  expect(sidebar.textContent).toBe("Projekti");
  expect(sidebar.querySelector('[aria-current="page"]')?.textContent).toBe("Projekti");
});

it("keeps mixed grants in their sections without exposing user management", async () => {
  const page = await openLayout("/admin/namazi", ["editor", "imam"]);
  const sidebar = page.querySelector(":scope aside nav")!;

  expect(groups(sidebar).map((group) => group.group)).toEqual(["Sadržaj", "Džemat"]);
  expect(groups(sidebar)[1]?.pages).toEqual(["/admin/pitanja", "/admin/namazi"]);
});
