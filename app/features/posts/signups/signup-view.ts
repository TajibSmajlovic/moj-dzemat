import type { SignupNameDisplay } from "#generated/prisma/client";

import { signupLinkHref } from "#app/features/posts/post-routes";
import type { SignupState } from "#app/features/posts/signups/signup";
import type { OwnSignup } from "#app/features/posts/signups/signups.server";

/** One of the visitor's own sign-ups, as their page shows it. */
export type SignupCard = {
  id: string;
  name: string;
  people: number;
  nameDisplay: SignupNameDisplay;
  nameApproved: boolean;
  /** Opens this sign-up in another browser. Whoever has it can change the sign-up. */
  linkPath: string | null;
};

export function toSignupCard({ token, nameApprovedAt, ...signup }: OwnSignup): SignupCard {
  return {
    ...signup,
    nameApproved: nameApprovedAt !== null,
    linkPath: token && signupLinkHref(token),
  };
}

/** A view with an address of its own. */
type LinkedView = { kind: "overview" | "new" } | { kind: "edit" | "cancel"; id: string };

/** What the visitor asked to see, from the address or from what they just did. */
export type RequestedView = LinkedView | { kind: "cancelled" };

export type SignupView =
  /** `lost` is a sign-up that was cancelled elsewhere, or that this browser forgot. */
  | { kind: "overview" | "new" | "cancelled" | "lost" }
  | { kind: "edit" | "cancel"; signup: SignupCard };

const VIEW_PARAM = { edit: "izmijeni", cancel: "otkazi", new: "novi" } as const;

/** The part of the page about signing up; every view inside it links here. */
export const SIGNUP_SECTION_ID = "prijava";
export const ATTENDEES_SECTION_ID = "ko-dolazi";

export function requestedView(params: URLSearchParams): LinkedView {
  for (const kind of ["edit", "cancel"] as const) {
    const id = params.get(VIEW_PARAM[kind]);

    if (id) return { kind, id };
  }

  return { kind: params.has(VIEW_PARAM.new) ? "new" : "overview" };
}

/** A link to one view. The views live in the address, so they also work without JavaScript. */
export function viewHref(view: LinkedView): string {
  const params = new URLSearchParams();

  if (view.kind !== "overview") params.set(VIEW_PARAM[view.kind], "id" in view ? view.id : "1");

  return `?${params.toString()}#${SIGNUP_SECTION_ID}`;
}

/** What the page can really show now: sign-ups close and disappear while people read it. */
export function resolveView(
  requested: RequestedView,
  own: SignupCard[],
  state: SignupState,
): SignupView {
  if (state.kind === "finished") return { kind: "overview" };

  if (requested.kind === "edit" || requested.kind === "cancel") {
    const signup = own.find(({ id }) => id === requested.id);

    return signup ? { kind: requested.kind, signup } : { kind: "lost" };
  }

  if (requested.kind === "cancelled") return { kind: "cancelled" };

  return state.kind === "open" && (own.length === 0 || requested.kind === "new")
    ? { kind: "new" }
    : { kind: "overview" };
}
