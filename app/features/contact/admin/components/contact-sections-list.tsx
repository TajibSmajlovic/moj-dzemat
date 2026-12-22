import { AdminPanel } from "#app/components/admin/admin-panel";
import { AdminRow } from "#app/components/admin/admin-row";
import { VisibilityBadge } from "#app/features/contact/admin/components/visibility-badge";
import {
  CONTACT_SECTION_TITLE,
  ContactSections,
  type ContactSection,
} from "#app/features/contact/admin/contact-intents";
import type { CommunityInfoRecord } from "#app/features/contact/contact";
import { formatBankAccount } from "#app/lib/bank-account";
import { DZEMAT_LOCATION } from "#app/lib/maps";

type ContactSectionsListProps = {
  info: CommunityInfoRecord;
  editHref: (section: ContactSection) => string;
};

/** What the contact page shows besides the contacts, each part with its own form. */
export function ContactSectionsList({ info, editHref }: ContactSectionsListProps) {
  const sections: Record<ContactSection, { value: string | null; shown: boolean }> = {
    about: { value: info.aboutText, shown: info.showAbout },
    reach: {
      value: [info.contactEmail, info.officeHours].filter(Boolean).join(" · ") || null,
      shown: info.showContact,
    },
    bank: {
      value: info.bankAccount ? formatBankAccount(info.bankAccount) : null,
      shown: info.showBank,
    },
    location: { value: DZEMAT_LOCATION?.address ?? null, shown: info.showLocation },
  };

  return (
    <section aria-labelledby="contact-sections-heading">
      <h2 id="contact-sections-heading" className="font-display mb-3 text-xl font-semibold">
        Ostalo na stranici Kontakt
      </h2>
      <AdminPanel>
        <ul className="divide-border divide-y">
          {Object.values(ContactSections).map((section) => {
            const { value, shown } = sections[section];
            const visible = shown && value !== null;

            return (
              <AdminRow
                key={section}
                to={editHref(section)}
                title={CONTACT_SECTION_TITLE[section]}
                status={
                  <VisibilityBadge visible={visible}>
                    {visible ? "Prikazano" : "Skriveno"}
                  </VisibilityBadge>
                }
              >
                <p className="text-muted-foreground mt-0.5 line-clamp-2 text-sm wrap-anywhere">
                  {value ?? "Nije uneseno"}
                </p>
              </AdminRow>
            );
          })}
        </ul>
      </AdminPanel>
    </section>
  );
}
