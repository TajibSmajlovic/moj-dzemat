import type { ReactNode } from "react";

import { Mail, Navigation, Phone } from "lucide-react";
import { motion } from "motion/react";

import { CopyButton } from "#app/components/copy-button";
import { Button } from "#app/components/ui/button";
import type { CommunityInfoRecord, ContactRecord } from "#app/features/contact/contact";
import { bankAccountLabel, formatBankAccount } from "#app/lib/bank-account";
import { cn } from "#app/lib/cn";
import { DZEMAT_LOCATION } from "#app/lib/maps";
import { sectionReveal, softFade, useEntranceMotion } from "#app/lib/motion";
import { telHref } from "#app/lib/phone";
import { useSuppressPublicRouteMotion } from "#app/platform/view-transitions/public-view-transition-provider";

type ContactPageContentProps = {
  info: CommunityInfoRecord;
};

export function ContactPageContent({ info }: ContactPageContentProps) {
  const suppressRouteMotion = useSuppressPublicRouteMotion();
  const softFadeMotion = useEntranceMotion(softFade, suppressRouteMotion);
  const sectionRevealMotion = useEntranceMotion(sectionReveal, suppressRouteMotion);

  const hasContact = info.showContact && hasValue(info.contactEmail, info.officeHours);
  const hasPeople = info.contacts.length > 0;
  const hasBank =
    info.showBank &&
    hasValue(info.bankAccount, info.bankBeneficiary, info.bankName, info.bankSwift, info.bankNote);

  return (
    <div className="space-y-10 sm:space-y-12">
      <motion.header {...softFadeMotion}>
        <h1 className="font-display text-foreground text-2xl font-semibold text-balance sm:text-3xl">
          O džematu i kontakt
        </h1>
        {info.showAbout && info.aboutText ? (
          <p className="text-foreground/85 mt-3 max-w-3xl text-base leading-7 text-pretty wrap-anywhere whitespace-pre-line">
            {info.aboutText}
          </p>
        ) : null}
        <ContactShortcuts info={info} />
      </motion.header>

      {hasContact || hasPeople ? (
        <DetailsSection
          id="contact-details-heading"
          title="Kontaktirajte nas"
          motionProps={sectionRevealMotion}
        >
          {info.contacts.map((contact) => (
            <Person key={contact.id} contact={contact} />
          ))}
          {info.showContact && info.contactEmail ? (
            <Detail label="E-mail">
              <a href={`mailto:${info.contactEmail}`} className={contactLinkClass}>
                {info.contactEmail}
              </a>
            </Detail>
          ) : null}
          {info.showContact && info.officeHours ? (
            <Detail label="Prijemno vrijeme">
              <p className="font-medium whitespace-pre-line">{info.officeHours}</p>
            </Detail>
          ) : null}
        </DetailsSection>
      ) : null}

      {hasBank ? <BankDetails info={info} motionProps={sectionRevealMotion} /> : null}
    </div>
  );
}

const shortcutClass =
  "group/shortcut min-h-11 max-sm:h-auto max-sm:whitespace-normal max-sm:wrap-anywhere max-sm:not-only:min-h-16 max-sm:not-only:flex-col max-sm:not-only:gap-1 max-sm:has-[>svg]:px-1";

function ContactShortcuts({ info }: ContactPageContentProps) {
  const firstWithPhone = info.contacts.find(({ phone }) => phone);
  const email = info.showContact ? info.contactEmail : null;
  const directions = info.showLocation ? DZEMAT_LOCATION?.directionsUrl : null;

  if (!firstWithPhone && !hasValue(email, directions ?? null)) return null;

  return (
    <div className="mt-4 grid auto-cols-fr grid-flow-col gap-2 sm:flex sm:flex-wrap">
      {firstWithPhone?.phone && (
        <PhoneShortcut role={firstWithPhone.role} phone={firstWithPhone.phone} />
      )}
      {email && <EmailShortcut email={email} />}
      {directions && <DirectionsShortcut url={directions} />}
    </div>
  );
}

function PhoneShortcut({ role, phone }: { role: string; phone: string }) {
  return (
    <Button asChild variant="outline" className={shortcutClass}>
      <a href={telHref(phone)} aria-label={`Pozovi: ${role}`}>
        <Phone aria-hidden="true" className="size-5 sm:size-4" />
        Pozovi
      </a>
    </Button>
  );
}

function EmailShortcut({ email }: { email: string }) {
  return (
    <Button asChild variant="outline" className={shortcutClass}>
      <a href={`mailto:${email}`}>
        <Mail aria-hidden="true" className="size-5 sm:size-4" />
        <span aria-hidden="true" className="group-only/shortcut:hidden sm:hidden">
          E-mail
        </span>
        <span className="max-sm:group-not-only/shortcut:sr-only">Pošalji e-mail</span>
      </a>
    </Button>
  );
}

function DirectionsShortcut({ url }: { url: string }) {
  return (
    <Button asChild className={shortcutClass}>
      <a href={url} target="_blank" rel="noopener noreferrer">
        <Navigation aria-hidden="true" className="size-5 sm:size-4" />
        <span>
          Upute<span className="max-sm:group-not-only/shortcut:sr-only"> do džamije</span>
        </span>
      </a>
    </Button>
  );
}

function hasValue(...values: (string | null)[]): boolean {
  return values.some(Boolean);
}

type EntranceMotion = ReturnType<typeof useEntranceMotion>;

type DetailsSectionProps = {
  id: string;
  title: string;
  motionProps: EntranceMotion;
  children: ReactNode;
};

/** People, times and bank details share one list, so it stays even however little is filled in. */
function DetailsSection({ id, title, motionProps, children }: DetailsSectionProps) {
  return (
    <motion.section aria-labelledby={id} {...motionProps}>
      <h2 id={id} className="font-display text-foreground mb-4 text-xl font-semibold sm:text-2xl">
        {title}
      </h2>
      <dl className="border-border bg-card divide-border divide-y rounded-2xl border shadow-sm">
        {children}
      </dl>
    </motion.section>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-x-6 gap-y-1 p-4 wrap-anywhere sm:grid-cols-[12rem_minmax(0,1fr)] sm:px-6">
      <dt className="text-muted-foreground text-sm leading-6">{label}</dt>
      <dd className="text-foreground min-w-0 leading-6">{children}</dd>
    </div>
  );
}

const contactLinkClass =
  "text-primary hover:text-primary/80 focus-visible:ring-ring inline-flex min-h-11 max-w-full items-center gap-2 rounded-sm font-medium focus:outline-none focus-visible:ring-2 max-sm:-my-1.5 sm:min-h-0";

const LONG_NOTE_LINES = 4;

function Person({ contact }: { contact: ContactRecord }) {
  const { role, name, phone, email, note } = contact;
  // The members of a board are one name per line, which would leave most of a wide row empty.
  const isLongNote = note !== null && note.split("\n").length >= LONG_NOTE_LINES;

  return (
    <Detail label={role}>
      <div className="grid gap-x-6 sm:grid-cols-2">
        {name ? <p className="font-medium">{name}</p> : null}
        {phone || email ? (
          <div className="flex min-w-0 flex-col items-start sm:gap-1">
            {phone ? (
              <a href={telHref(phone)} className={cn(contactLinkClass, "tabular-nums")}>
                <Phone className="size-4 shrink-0" aria-hidden="true" />
                {phone}
              </a>
            ) : null}
            {email ? (
              <a href={`mailto:${email}`} className={contactLinkClass}>
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                {email}
              </a>
            ) : null}
          </div>
        ) : null}
        {note ? (
          <p
            className={cn(
              "text-pretty whitespace-pre-line sm:col-span-2",
              isLongNote && "sm:columns-2 sm:gap-6",
            )}
          >
            {note}
          </p>
        ) : null}
      </div>
    </Detail>
  );
}

function BankDetails({
  info,
  motionProps,
}: ContactPageContentProps & { motionProps: EntranceMotion }) {
  return (
    <DetailsSection id="contact-bank-heading" title="Podaci za uplatu" motionProps={motionProps}>
      {info.bankBeneficiary ? (
        <Detail label="Primalac">
          <p className="font-medium">{info.bankBeneficiary}</p>
        </Detail>
      ) : null}
      {info.bankName ? (
        <Detail label="Banka">
          <p className="font-medium">{info.bankName}</p>
        </Detail>
      ) : null}
      {info.bankAccount ? <BankAccount account={info.bankAccount} /> : null}
      {info.bankSwift ? (
        <Detail label="SWIFT / BIC">
          <p className="font-medium tabular-nums">{info.bankSwift}</p>
        </Detail>
      ) : null}
      {info.bankNote ? (
        <Detail label="Napomena">
          <p className="whitespace-pre-line">{info.bankNote}</p>
        </Detail>
      ) : null}
    </DetailsSection>
  );
}

function BankAccount({ account }: { account: string }) {
  const label = bankAccountLabel(account);

  return (
    <Detail label={label}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <span className="min-w-0 font-medium tabular-nums">{formatBankAccount(account)}</span>
        <CopyButton value={account} what={label === "IBAN" ? label : "broj računa"} />
      </div>
    </Detail>
  );
}
