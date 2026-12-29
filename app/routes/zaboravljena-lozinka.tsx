import { Form, href, Link, data } from "react-router";

import { getFormProps, getInputProps, useForm } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";

import { Field } from "#app/components/forms/field";
import { HoneypotInputs } from "#app/components/forms/honeypot";
import { PublicAuthShell } from "#app/components/layout/auth-shell";
import { Alert, AlertDescription } from "#app/components/ui/alert";
import { Button } from "#app/components/ui/button";
import { getActiveAnnouncement } from "#app/features/announcements/site-announcement.server";
import { PASSWORD_RESET_TOKEN_TTL_LABEL } from "#app/features/auth/auth-policy";
import { passwordResetHref } from "#app/features/auth/auth-routes";
import { buildPasswordResetEmail } from "#app/features/auth/password-reset-email.server";
import { signResetToken } from "#app/features/auth/reset-token.server";
import { hasPublicGuides } from "#app/features/guides/guides.server";
import { hasPublicProjects } from "#app/features/projects/public-projects.server";
import { formatPageTitle, SITE_NAME } from "#app/lib/branding";
import { emailField } from "#app/lib/form-schema";
import { buildNoindexMeta } from "#app/lib/seo";
import { absoluteUrl } from "#app/lib/url";
import { prisma } from "#app/server/db.server";
import { sendEmail } from "#app/server/email.server";
import { env } from "#app/server/env.server";
import { assertHoneypot, honeypotToken } from "#app/server/honeypot.server";
import { logger } from "#app/server/logger.server";
import { forgotPasswordLimiter, getClientIp } from "#app/server/rate-limit.server";

import type { Route } from "./+types/zaboravljena-lozinka";

const ForgotSchema = z.object({
  email: emailField(),
});

export function meta() {
  return buildNoindexMeta(formatPageTitle("Zaboravljena lozinka"));
}

export async function loader() {
  return {
    honeypot: honeypotToken(),
    announcement: await getActiveAnnouncement(),
    navigation: { showProjects: await hasPublicProjects(), hasGuides: await hasPublicGuides() },
  };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();

  assertHoneypot(formData);

  const ip = getClientIp(request);
  const limit = forgotPasswordLimiter.check(ip);

  if (!limit.ok) {
    logger.warn("forgot-password rate limited");

    // Keep the user-facing message identical to the success case so
    // attackers can't differentiate rate-limiting from email lookup.
    return data({ result: null, sent: true } as const, { status: 429 });
  }

  const submission = parseWithZod(formData, { schema: ForgotSchema });

  if (submission.status !== "success") {
    return data({ result: submission.reply(), sent: false } as const, {
      status: 400,
    });
  }

  const { email } = submission.value;
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, email: true, password: { select: { updatedAt: true } } },
  });

  if (user) {
    const environment = env();
    const token = await signResetToken({
      userId: user.id,
      passwordUpdatedAt: user.password?.updatedAt ?? null,
    });
    const url = absoluteUrl(environment.APP_URL, passwordResetHref(token));
    const email = buildPasswordResetEmail({
      resetUrl: url,
      siteName: SITE_NAME,
    });

    try {
      await sendEmail({ to: user.email, ...email });
      logger.info({ email: user.email, userId: user.id }, "password reset email sent");
    } catch (error) {
      logger.error({ err: error, userId: user.id }, "password reset email delivery failed");
    }
  } else {
    logger.info({ email }, "forgot-password requested for unknown email");
  }

  return data({ result: submission.reply(), sent: true } as const);
}

export default function ForgotPasswordPage({ actionData, loaderData }: Route.ComponentProps) {
  const [form, fields] = useForm({
    id: "forgot-form",
    lastResult: actionData?.result ?? null,
    shouldValidate: "onBlur",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: ForgotSchema });
    },
  });

  if (actionData?.sent) {
    return (
      <PublicAuthShell
        announcement={loaderData.announcement}
        navigation={loaderData.navigation}
        title="Provjerite e-mail"
        description={`Ako navedena e-mail adresa postoji u sistemu, poslali smo link za novu lozinku. Vrijedi ${PASSWORD_RESET_TOKEN_TTL_LABEL}.`}
      >
        <div className="space-y-5">
          <p className="text-muted-foreground text-sm leading-6">
            Provjerite ulaznu poštu. Ako poruka ne stigne za nekoliko minuta, pogledajte neželjenu
            poštu ili ponovo pošaljite zahtjev.
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link to={href("/prijava")}>
              <ArrowLeft className="size-4" />
              Nazad na prijavu
            </Link>
          </Button>
        </div>
      </PublicAuthShell>
    );
  }

  return (
    <PublicAuthShell
      announcement={loaderData.announcement}
      navigation={loaderData.navigation}
      title="Zaboravljena lozinka"
      description={`Upišite e-mail adresu admin naloga. Poslat ćemo link za novu lozinku, koji vrijedi ${PASSWORD_RESET_TOKEN_TTL_LABEL}.`}
    >
      <Form method="post" {...getFormProps(form)} className="space-y-5">
        <HoneypotInputs token={loaderData.honeypot} />

        <Field
          label="E-mail"
          errors={fields.email.errors}
          inputProps={{
            ...getInputProps(fields.email, { type: "email" }),
            autoComplete: "email",
            placeholder: "admin@dzemat.ba",
          }}
        />

        {form.errors?.length ? (
          <Alert variant="destructive">
            <AlertDescription>{form.errors[0]}</AlertDescription>
          </Alert>
        ) : null}

        <Button type="submit" className="w-full">
          Pošalji link
        </Button>
      </Form>
    </PublicAuthShell>
  );
}
