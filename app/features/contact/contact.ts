/**
   Shared contact types and pure helpers safe for both server and client.
   Keep Prisma / caching / env in `contact.server.ts`.
 */

/** Someone people can call or write to. */
export type ContactRecord = {
  id: string;
  role: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  note: string | null;
  onContactPage: boolean;
};

export type CommunityInfoRecord = {
  showAbout: boolean;
  showContact: boolean;
  showBank: boolean;
  showLocation: boolean;
  aboutText: string | null;
  contactEmail: string | null;
  officeHours: string | null;
  bankAccount: string | null;
  bankBeneficiary: string | null;
  bankName: string | null;
  bankSwift: string | null;
  bankNote: string | null;
  updatedAt: Date;
  contacts: ContactRecord[];
};

export function toPublicCommunityInfo(info: CommunityInfoRecord): CommunityInfoRecord {
  return {
    ...info,
    aboutText: info.showAbout ? info.aboutText : null,
    contactEmail: info.showContact ? info.contactEmail : null,
    officeHours: info.showContact ? info.officeHours : null,
    bankAccount: info.showBank ? info.bankAccount : null,
    bankBeneficiary: info.showBank ? info.bankBeneficiary : null,
    bankName: info.showBank ? info.bankName : null,
    bankSwift: info.showBank ? info.bankSwift : null,
    bankNote: info.showBank ? info.bankNote : null,
    contacts: info.contacts.filter(({ onContactPage }) => onContactPage),
  };
}

/** Whether visitors would find anything about the džemat on the contact page. */
export function communityInfoHasContent(saved: CommunityInfoRecord): boolean {
  const info = toPublicCommunityInfo(saved);

  return (
    info.contacts.length > 0 ||
    [
      info.aboutText,
      info.contactEmail,
      info.officeHours,
      info.bankAccount,
      info.bankBeneficiary,
      info.bankName,
      info.bankSwift,
      info.bankNote,
    ].some(Boolean)
  );
}

export type PublicBankAccount = {
  account: string;
  recipient: string;
  bank: string | null;
  swift: string | null;
};

/** The džemat's account, only when the contact page shows it. */
export function publicBankAccount(info: CommunityInfoRecord): PublicBankAccount | null {
  if (!info.showBank || !info.bankAccount || !info.bankBeneficiary) return null;

  return {
    account: info.bankAccount,
    recipient: info.bankBeneficiary,
    bank: info.bankName,
    swift: info.bankSwift,
  };
}
