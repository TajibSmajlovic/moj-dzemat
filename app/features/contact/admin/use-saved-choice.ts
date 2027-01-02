import { useState } from "react";

import type { ContactRecord } from "#app/features/contact/contact";

/**
   The saved choice of contacts, for the key that starts a fresh form after a save.
   Moving or deleting a contact on the contact page is not a new choice, so it
   must not take away text that is not saved yet.
 */
export function useSavedChoice(contacts: Pick<ContactRecord, "id">[], chosen: string[]): string[] {
  const [savedChoice, setSavedChoice] = useState(chosen);
  const stillListed = savedChoice.filter((id) => contacts.some((contact) => contact.id === id));

  if (stillListed.length !== chosen.length || stillListed.some((id) => !chosen.includes(id))) {
    setSavedChoice(chosen);
  }

  return savedChoice;
}
