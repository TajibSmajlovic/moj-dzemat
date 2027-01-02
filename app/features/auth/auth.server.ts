import { href, redirect } from "react-router";

import bcrypt from "bcryptjs";
import crypto from "node:crypto";

import type { CurrentUser } from "#app/features/auth/auth-context";
import { MAX_PASSWORD_BYTES_MESSAGE, MIN_PASSWORD_LENGTH } from "#app/features/auth/auth-policy";
import { commitSession, destroySession, getSession } from "#app/features/auth/session.server";
import { staffMember, staffSelect } from "#app/features/auth/staff.server";
import { prisma } from "#app/server/db.server";
import { logger } from "#app/server/logger.server";

/**
  Always discards the inbound session id and starts a new one for the
  authenticated user. Used on every authentication boundary (login,
  password-reset completion) so a pre-auth cookie cannot survive into
  the authenticated context — defends against session fixation.
 */
export async function startSessionFor(request: Request, user: CurrentUser): Promise<Headers> {
  const oldSession = await getSession(request.headers.get("Cookie"));
  const expiredSessionCookie = await destroySession(oldSession);

  const newSession = await getSession();

  newSession.set("userId", user.id);
  newSession.set("accessVersion", user.accessVersion);
  const newSessionCookie = await commitSession(newSession);

  const headers = new Headers();

  headers.append("Set-Cookie", expiredSessionCookie);
  headers.append("Set-Cookie", newSessionCookie);

  return headers;
}

const BCRYPT_COST = 10;
// A valid precomputed hash keeps unknown-account checks at the real password cost.
const DUMMY_PASSWORD_HASH = "$2b$10$xLxKKuZF82nR5F4Shfs5bu9HpjqWhjA1vZ0MH3fVEuJsXyLxPzYiW";
const HIBP_URL = "https://api.pwnedpasswords.com/range/";
const HIBP_TIMEOUT_MS = 2000;

// ---- Password hashing / validation -------------------------------------

export async function hashPassword(plain: string): Promise<string> {
  if (bcrypt.truncates(plain)) throw new Error(MAX_PASSWORD_BYTES_MESSAGE);

  return bcrypt.hash(plain, BCRYPT_COST);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

type PasswordProblem = { kind: "too-short" } | { kind: "too-long" } | { kind: "breached" };

/**
   Enforces password length limits and checks HIBP k-anonymity. We never send
   the full password to HIBP - only the first 5 chars of the SHA-1 hash.
 */
export async function validateNewPassword(password: string): Promise<PasswordProblem | null> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { kind: "too-short" };
  }

  if (bcrypt.truncates(password)) {
    return { kind: "too-long" };
  }

  try {
    // HIBP's k-anonymity API mandates a SHA-1 digest; we only send the
    // first 5 chars and never store the value. Stored password hashes
    // use bcrypt (see `hashPassword` above).
    const sha1 = crypto.createHash("sha1").update(password).digest("hex").toUpperCase();
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);
    const response = await fetch(`${HIBP_URL}${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(HIBP_TIMEOUT_MS),
    });

    if (!response.ok) {
      // HIBP unreachable - fail open (length check still applied).
      logger.warn({ status: response.status }, "HIBP lookup failed");

      return null;
    }

    const body = await response.text();
    const breached = body.split(/\r?\n/).some((line) => line.split(":", 1)[0]?.trim() === suffix);

    return breached ? { kind: "breached" } : null;
  } catch (error) {
    logger.warn({ err: error }, "HIBP lookup threw");

    return null;
  }
}

// ---- Session / current user -------------------------------------------

/**
   Per-request memo for the current user lookup. Keyed by the Request
   object so repeated callers during one React Router request share a
   single DB hit. WeakMap entries are released when the request object is
   garbage-collected, which lines up with the request lifecycle.
 */
const currentUserMemo = new WeakMap<Request, Promise<CurrentUser | null>>();

async function loadCurrentUser(request: Request): Promise<CurrentUser | null> {
  const session = await getSession(request.headers.get("Cookie"));
  const userId = session.get("userId");
  const accessVersion = session.get("accessVersion");

  if (!userId || accessVersion === undefined) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId, accessVersion },
    select: staffSelect,
  });

  if (!user) {
    logger.warn({ userId }, "session no longer matches staff access");
  }

  return user ? staffMember(user) : null;
}

export function getCurrentUser(request: Request): Promise<CurrentUser | null> {
  const cached = currentUserMemo.get(request);

  if (cached) return cached;

  const promise = loadCurrentUser(request);

  currentUserMemo.set(request, promise);

  return promise;
}

/**
   Guard used by the `/admin` route middleware. Redirects to
   `/prijava?redirectTo=<current>` if there is no valid session.
 */
export async function requireStaff(request: Request, routeUrl: URL): Promise<CurrentUser> {
  const user = await getCurrentUser(request);

  if (!user) {
    const params = new URLSearchParams({
      redirectTo: routeUrl.pathname + routeUrl.search,
    });

    logger.warn({ path: routeUrl.pathname }, "admin access denied");

    throw redirect(`${href("/prijava")}?${params.toString()}`);
  }

  return user;
}

// ---- Login / logout ---------------------------------------------------

type LoginResult =
  { ok: true; headers: Headers; user: CurrentUser } | { ok: false; reason: "invalid-credentials" };

export async function login({
  request,
  email,
  password,
}: {
  request: Request;
  email: string;
  password: string;
}): Promise<LoginResult> {
  const normalizedEmail = email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { ...staffSelect, password: { select: { hash: true } } },
  });

  const match = await verifyPassword(password, user?.password?.hash ?? DUMMY_PASSWORD_HASH);

  const member = user && staffMember(user);

  if (!match || !member || !user?.password) {
    logger.warn({ userId: user?.id }, "login failed");

    return { ok: false, reason: "invalid-credentials" };
  }

  const headers = await startSessionFor(request, member);

  logger.info({ userId: user.id }, "login succeeded");

  return { ok: true, headers, user: member };
}

export async function logout(request: Request): Promise<Headers> {
  const cookieSession = await getSession(request.headers.get("Cookie"));

  const headers = new Headers();

  headers.append("Set-Cookie", await destroySession(cookieSession));

  logger.info({ userId: cookieSession.get("userId") }, "logout succeeded");

  return headers;
}
