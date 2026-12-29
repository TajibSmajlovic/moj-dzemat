import type { IntentOf } from "#app/lib/intent";

export const ContactIntents = {
  SaveSection: "save-section",
  SaveContact: "save-contact",
  /** Answers without leaving the page where the contact is chosen. */
  SaveFromPicker: "save-contact-from-picker",
  DeleteContact: "delete-contact",
  Reorder: "reorder",
} as const;

/** The parts of the contact page besides the contacts. */
export const ContactSections = {
  About: "about",
  Reach: "reach",
  Bank: "bank",
  Location: "location",
} as const;

export type ContactSection = IntentOf<typeof ContactSections>;

export const CONTACT_SECTION_TITLE: Record<ContactSection, string> = {
  about: "O džematu",
  reach: "E-mail i prijemno vrijeme",
  bank: "Žiro račun",
  location: "Lokacija",
};
