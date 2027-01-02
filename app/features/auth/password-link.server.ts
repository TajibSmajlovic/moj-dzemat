import { passwordResetHref } from "#app/features/auth/auth-routes";
import { buildPasswordResetEmail } from "#app/features/auth/password-reset-email.server";
import { signResetToken } from "#app/features/auth/reset-token.server";
import { SITE_NAME } from "#app/lib/branding";
import { absoluteUrl } from "#app/lib/url";
import { sendEmail } from "#app/server/email.server";
import { env } from "#app/server/env.server";
import { logger } from "#app/server/logger.server";

type Recipient = {
  id: string;
  email: string;
  accessVersion: number;
  password: { updatedAt: Date } | null;
};

export async function sendPasswordLink(user: Recipient, purpose: "reset" | "invite") {
  const token = await signResetToken({
    userId: user.id,
    accessVersion: user.accessVersion,
    passwordUpdatedAt: user.password?.updatedAt ?? null,
  });
  const resetUrl = absoluteUrl(env().APP_URL, passwordResetHref(token));
  const mail = buildPasswordResetEmail({
    resetUrl,
    siteName: SITE_NAME,
    invite: purpose === "invite",
  });

  try {
    await sendEmail({ to: user.email, ...mail });
    logger.info({ userId: user.id, purpose }, "password link sent");

    return true;
  } catch {
    logger.error({ userId: user.id, purpose }, "password link delivery failed");

    return false;
  }
}
