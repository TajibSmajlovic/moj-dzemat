// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";

import { afterEach, expect, it, vi } from "vitest";

import { PublicTransitionLink } from "#app/platform/view-transitions/public-transition-link";

afterEach(() => vi.unstubAllGlobals());

it("shows loading only on the pressed link when another one leads to the same page", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  const homeRequest = new EventTarget();
  const homeData = new Promise<null>((resolve) =>
    homeRequest.addEventListener("answer", () => resolve(null)),
  );
  const router = createMemoryRouter(
    [
      {
        path: "/kontakt",
        element: (
          <>
            <PublicTransitionLink to="/">Logo</PublicTransitionLink>
            <PublicTransitionLink to="/">Početna</PublicTransitionLink>
          </>
        ),
      },
      { path: "/", loader: () => homeData, element: <h1>Najnovije objave</h1> },
    ],
    { initialEntries: ["/kontakt"] },
  );
  const container = document.createElement("div");

  document.body.append(container);

  const root = createRoot(container);
  const busyLinks = () =>
    [...container.querySelectorAll('[aria-busy="true"]')].map((link) => link.textContent);

  act(() => root.render(<RouterProvider router={router} />));
  act(() => container.querySelectorAll("a")[1]?.click());
  expect(busyLinks()).toEqual(["Početna"]);

  await act(async () => {
    homeRequest.dispatchEvent(new Event("answer"));
    await homeData;
  });
  expect(container.textContent).toBe("Najnovije objave");

  act(() => root.unmount());
  router.dispose();
  container.remove();
});
