import { describe, expect, it } from "vitest";

import {
  requestedView,
  resolveView,
  viewHref,
  type SignupCard,
} from "#app/features/posts/signups/signup-view";

const signup: SignupCard = {
  id: "moja",
  name: "Amar",
  people: 1,
  nameDisplay: "hidden",
  nameApproved: false,
  linkPath: null,
};
const OPEN = { kind: "open", placesLeft: null } as const;

describe("the view of the sign-up page", () => {
  it.each<Parameters<typeof viewHref>[0]>([
    { kind: "overview" },
    { kind: "new" },
    { kind: "edit", id: "moja" },
    { kind: "cancel", id: "moja" },
  ])("reads back the view that a link opens: $kind", (view) => {
    const { searchParams, hash } = new URL(viewHref(view), "https://primjer.invalid/dolazim/1");

    expect(requestedView(searchParams)).toEqual(view);
    expect(hash).toBe("#prijava");
  });

  it("starts with the form and returns to the visitor's sign-ups", () => {
    expect(resolveView({ kind: "overview" }, [], OPEN)).toEqual({ kind: "new" });
    expect(resolveView({ kind: "overview" }, [signup], OPEN)).toEqual({ kind: "overview" });
    expect(resolveView({ kind: "new" }, [signup], OPEN)).toEqual({ kind: "new" });
  });

  it("offers no form when nobody can sign up, but still lets people cancel", () => {
    expect(resolveView({ kind: "new" }, [], { kind: "full" })).toEqual({ kind: "overview" });
    expect(resolveView({ kind: "cancel", id: "moja" }, [signup], { kind: "closed" })).toEqual({
      kind: "cancel",
      signup,
    });
    expect(resolveView({ kind: "edit", id: "moja" }, [signup], { kind: "finished" })).toEqual({
      kind: "overview",
    });
  });

  it("says when a sign-up is gone instead of offering an empty form", () => {
    expect(resolveView({ kind: "edit", id: "tudja" }, [signup], OPEN)).toEqual({ kind: "lost" });
  });
});
