import { createCookie } from "react-router";

import { z } from "zod";

import { DAY_SECONDS } from "#app/lib/time";
import { env } from "#app/server/env.server";

/** Enough for a family and a few events. The oldest is forgotten first. */
const MAX_REMEMBERED = 20;

/**
   The sign-ups this browser made, as their secret tokens. A visitor has no
   account, so the cookie is what lets them see and change their own.
 */
const cookie = createCookie("mdz_dolazim", {
  httpOnly: true,
  sameSite: "lax",
  path: "/dolazim",
  secure: env().NODE_ENV === "production",
  secrets: env().SESSION_SECRET,
  maxAge: 365 * DAY_SECONDS,
});

const TokensSchema = z.array(z.string()).catch([]);

export async function rememberedTokens(request: Request): Promise<string[]> {
  return TokensSchema.parse(await cookie.parse(request.headers.get("Cookie")));
}

/** The `Set-Cookie` value that adds a sign-up to the ones this browser remembers. */
export async function rememberToken(request: Request, token: string): Promise<string> {
  const remembered = await rememberedTokens(request);
  const others = remembered.filter((other) => other !== token);

  return cookie.serialize([...others, token].slice(-MAX_REMEMBERED));
}
