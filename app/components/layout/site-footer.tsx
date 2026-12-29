import { Fragment, type ReactNode } from "react";

import { SocialLinks } from "#app/components/layout/social-links";
import { ORGANIZATION_EMBLEM_URL } from "#app/lib/brand-assets";
import { dzemat, PRODUCT_NAME } from "#app/lib/branding";

const GITHUB_REPOSITORY_URL = "https://github.com/TajibSmajlovic/moj-dzemat";

const CONTRIBUTION_CONTACTS = [
  {
    name: "Tajib",
    href: "https://www.linkedin.com/in/tajibsmajlovic/",
  },
  {
    name: "Hasan",
    href: "https://www.linkedin.com/in/hasan-smajlovi%C4%87/",
  },
  {
    name: "Mustafa",
    href: "https://www.linkedin.com/in/mustafa-omerbegovi%C4%87-341015284/",
  },
] as const;

export function SiteFooter({
  notificationSettings,
}: {
  /** Left out on pages without notification controls. */
  notificationSettings?: ReactNode;
}) {
  return (
    <footer className="border-border/60 mt-6 border-t sm:mt-8">
      <div className="mx-auto max-w-5xl px-4 py-5 sm:py-7">
        <SocialLinks />
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:justify-start">
          <img
            src={ORGANIZATION_EMBLEM_URL}
            alt={dzemat.organizationEmblemAlt}
            width={58}
            height={56}
            loading="lazy"
            className="h-14 w-auto shrink-0 sm:h-12"
          />

          <div className="min-w-0 space-y-1.5 text-center sm:text-left">
            <p className="font-display text-foreground text-sm leading-tight sm:text-base">
              <span className="font-bold">&copy; {PRODUCT_NAME}</span>
              <span className="text-muted-foreground mx-1.5 font-medium" aria-hidden="true">
                ·
              </span>
              <span className="text-primary font-semibold">{dzemat.name}</span>
            </p>

            <p className="text-muted-foreground max-w-full text-xs leading-relaxed text-pretty">
              Džemat <span className="text-foreground/80 font-medium">{dzemat.name}</span> djeluje u
              okviru{" "}
              {dzemat.organizations.map((organization, index) => (
                <Fragment key={organization.name}>
                  {index > 0 ? (
                    <>
                      {" "}
                      <span className="text-primary/50" aria-hidden="true">
                        /
                      </span>{" "}
                    </>
                  ) : null}
                  {organization.url ? (
                    <FooterLink href={organization.url}>{organization.nameGenitive}</FooterLink>
                  ) : (
                    <span className="text-foreground/80 font-medium">
                      {organization.nameGenitive}
                    </span>
                  )}
                </Fragment>
              ))}
            </p>
          </div>

          <div className="shrink-0 empty:hidden sm:ml-auto">{notificationSettings}</div>
        </div>

        <Contribution />
      </div>
    </footer>
  );
}

/** The visitor came for the džemat, so the app itself gets one quiet sentence at the end. */
function Contribution() {
  return (
    <p className="border-border/60 text-muted-foreground mt-5 border-t pt-4 text-center text-xs leading-6 text-pretty sm:text-left">
      Aplikacija je otvorenog koda. Prijavite grešku ili predložite poboljšanje{" "}
      <FooterLink href={GITHUB_REPOSITORY_URL}>na GitHubu</FooterLink>. Za pitanja ili dogovor
      možete se javiti:{" "}
      {CONTRIBUTION_CONTACTS.map((contact, index) => (
        <Fragment key={contact.href}>
          {index > 0 ? ", " : null}
          <FooterLink href={contact.href}>{contact.name}</FooterLink>
        </Fragment>
      ))}
      .
    </p>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="text-primary hover:text-primary/80 focus-visible:ring-ring rounded-sm font-medium underline-offset-4 transition-colors hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
    >
      {children}
    </a>
  );
}
