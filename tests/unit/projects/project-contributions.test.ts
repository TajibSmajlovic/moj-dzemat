import { describe, expect, it } from "vitest";

import {
  configuredMethods,
  publicContributions,
  type CommunityAccount,
  type SavedContributions,
} from "#app/features/projects/project-contributions";

const settings: SavedContributions = {
  accountSource: "dedicated",
  domesticEnabled: true,
  domesticRecipient: "Džemat Primjer",
  domesticAccount: "1290079401028494",
  domesticBank: "Primjer banka",
  domesticPurpose: "Donacija za parking",
  foreignEnabled: false,
  foreignRecipient: null,
  foreignRecipientAddress: null,
  foreignIban: null,
  foreignSwift: null,
  foreignBank: null,
  foreignBankAddress: null,
  foreignPurpose: null,
  personalEnabled: true,
  personalContactId: "blagajnik",
  personalContact: { role: "Blagajnik", name: "Primjer Osoba", phone: "+387 61 000 000" },
  personalInstructions: null,
};

const communityAccount: CommunityAccount = {
  account: "1011320053423595",
  recipient: "Džemat Primjer",
  bank: "Druga banka",
  swift: "PRIMBA22",
};

describe("publicContributions", () => {
  const project = {
    visibility: "published",
    fundraising: "active",
    contributions: settings,
  } as const;

  it("shows only enabled methods while a published project collects", () => {
    expect(publicContributions(project, null)).toEqual([
      {
        kind: "domestic",
        recipient: "Džemat Primjer",
        account: "1290079401028494",
        bank: "Primjer banka",
        purpose: "Donacija za parking",
      },
      {
        kind: "personal",
        role: "Blagajnik",
        name: "Primjer Osoba",
        phone: "+387 61 000 000",
        instructions: null,
      },
    ]);
  });

  it.each([
    ["draft", "active"],
    ["hidden", "active"],
    ["published", "none"],
    ["published", "paused"],
    ["published", "ended"],
  ] as const)("shows nothing for a %s project with %s fundraising", (visibility, fundraising) => {
    expect(publicContributions(project, null)).toHaveLength(2);
    expect(publicContributions({ ...project, visibility, fundraising }, null)).toEqual([]);
  });
});

describe("configuredMethods with the community account", () => {
  const shared: SavedContributions = {
    ...settings,
    accountSource: "community",
    foreignEnabled: true,
    foreignRecipientAddress: "Ulica 1, 71300 Visoko",
    personalEnabled: false,
  };

  it("takes bank details from the contact settings for both methods", () => {
    const { methods, incomplete } = configuredMethods(shared, communityAccount);

    expect(methods).toMatchObject([
      { kind: "domestic", account: "1011320053423595", bank: "Druga banka" },
      { kind: "foreign", iban: "BA391011320053423595", swift: "PRIMBA22" },
    ]);
    expect(incomplete).toEqual([]);
  });

  it("reports methods the contact settings cannot fill", () => {
    expect(configuredMethods(shared, { ...communityAccount, swift: null }).incomplete).toEqual([
      "foreign",
    ]);
    expect(configuredMethods(shared, null)).toEqual({
      methods: [],
      incomplete: ["domestic", "foreign"],
    });
  });

  it("reports a personal donation whose contact was deleted", () => {
    const { methods, incomplete } = configuredMethods({ ...settings, personalContact: null }, null);

    expect(methods).toMatchObject([{ kind: "domestic" }]);
    expect(incomplete).toEqual(["personal"]);
  });
});
