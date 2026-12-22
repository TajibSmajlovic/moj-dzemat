import { beforeEach, describe, expect, it } from "vitest";

import { invalidateCommunityInfo } from "#app/features/contact/contact.server";
import { loader as contactLoader } from "#app/routes/_public.kontakt";

import { createCommunityInfo, createContact } from "../../factories";

describe("public contact route", () => {
  beforeEach(() => {
    invalidateCommunityInfo();
  });

  it("returns visible details and redacts hidden sections", async () => {
    await createCommunityInfo({
      aboutText: "Džemat Donje Moštre",
      contactEmail: "kontakt@example.com",
      bankAccount: "BA391290079401028494",
      showLocation: false,
    });
    await createContact({ role: "Blagajnik", onContactPage: false });
    await createContact({
      role: "Odbor džemata",
      phone: null,
      note: "- Prvi\n- Drugi",
      position: 2,
    });
    await createContact({ role: "Imam", position: 1 });

    const result = await contactLoader();

    expect(result.info).toMatchObject({
      aboutText: "Džemat Donje Moštre",
      contactEmail: "kontakt@example.com",
      bankAccount: "BA391290079401028494",
      bankName: "Test banka",
      bankSwift: "TESTBA22",
      showLocation: false,
      contacts: [
        { role: "Imam", phone: "+387 61 000 000" },
        { role: "Odbor džemata", phone: null, note: "- Prvi\n- Drugi" },
      ],
    });
  });
});
