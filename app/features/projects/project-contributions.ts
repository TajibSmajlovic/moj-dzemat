import type { ContributionSettings } from "#app/features/projects/project-schema";
import type { ProjectFundraising, ProjectVisibility } from "#app/features/projects/project-status";
import { toDomesticAccount, toIban } from "#app/lib/bank-account";

/**
   The one place that decides which payment details visitors see. The
   project page and every linked sergija render what it returns, so a
   changed account or a closed collection takes effect everywhere at once.
 */

export type ContributionMethod =
  | {
      kind: "domestic";
      recipient: string;
      account: string;
      bank: string | null;
      purpose: string | null;
    }
  | {
      kind: "foreign";
      recipient: string;
      recipientAddress: string | null;
      iban: string;
      swift: string;
      bank: string;
      bankAddress: string | null;
      purpose: string | null;
    }
  | {
      kind: "personal";
      role: string;
      name: string | null;
      phone: string;
      instructions: string | null;
    };

export type ContributionKind = ContributionMethod["kind"];

export const CONTRIBUTION_LABEL: Record<ContributionKind, string> = {
  domestic: "Uplata iz BiH",
  foreign: "Uplata iz inostranstva",
  personal: "Lična donacija",
};

/** The džemat's own account, when the contact page shows it. */
export type CommunityAccount = {
  account: string;
  recipient: string;
  bank: string | null;
  swift: string | null;
};

/** The saved settings with the contact who takes a personal donation. */
export type SavedContributions = ContributionSettings & {
  personalContact: { role: string; name: string | null; phone: string | null } | null;
};

type Configured = {
  methods: ContributionMethod[];
  /** Enabled methods that lack something the contact page supplies. */
  incomplete: ContributionKind[];
};

export function configuredMethods(
  settings: SavedContributions | null,
  communityAccount: CommunityAccount | null,
): Configured {
  const configured: Configured = { methods: [], incomplete: [] };

  if (!settings) return configured;

  const add = (kind: ContributionKind, method: ContributionMethod | null) => {
    if (method) configured.methods.push(method);
    else configured.incomplete.push(kind);
  };

  if (settings.domesticEnabled) add("domestic", domesticMethod(settings, communityAccount));
  if (settings.foreignEnabled) add("foreign", foreignMethod(settings, communityAccount));
  if (settings.personalEnabled) add("personal", personalMethod(settings));

  return configured;
}

export function publicContributions(
  project: {
    visibility: ProjectVisibility;
    fundraising: ProjectFundraising;
    contributions: SavedContributions | null;
  },
  communityAccount: CommunityAccount | null,
): ContributionMethod[] {
  return project.visibility === "published" && project.fundraising === "active"
    ? configuredMethods(project.contributions, communityAccount).methods
    : [];
}

function domesticMethod(
  settings: ContributionSettings,
  communityAccount: CommunityAccount | null,
): ContributionMethod | null {
  const {
    recipient,
    account,
    bank = null,
  } = settings.accountSource === "community"
    ? {
        recipient: communityAccount?.recipient,
        account: communityAccount && toDomesticAccount(communityAccount.account),
        bank: communityAccount?.bank,
      }
    : {
        recipient: settings.domesticRecipient,
        account: settings.domesticAccount,
        bank: settings.domesticBank,
      };

  if (!recipient || !account) return null;

  return {
    kind: "domestic",
    recipient,
    account,
    bank,
    purpose: settings.domesticPurpose,
  };
}

function foreignMethod(
  settings: ContributionSettings,
  communityAccount: CommunityAccount | null,
): ContributionMethod | null {
  const { recipient, iban, swift, bank } =
    settings.accountSource === "community"
      ? {
          recipient: communityAccount?.recipient,
          iban: communityAccount && toIban(communityAccount.account),
          swift: communityAccount?.swift,
          bank: communityAccount?.bank,
        }
      : {
          recipient: settings.foreignRecipient,
          iban: settings.foreignIban,
          swift: settings.foreignSwift,
          bank: settings.foreignBank,
        };

  if (!recipient || !iban || !swift || !bank) return null;

  return {
    kind: "foreign",
    recipient,
    recipientAddress: settings.foreignRecipientAddress,
    iban,
    swift,
    bank,
    bankAddress: settings.foreignBankAddress,
    purpose: settings.foreignPurpose,
  };
}

function personalMethod({
  personalContact,
  personalInstructions,
}: SavedContributions): ContributionMethod | null {
  if (!personalContact?.phone) return null;

  const { role, name, phone } = personalContact;

  return { kind: "personal", role, name, phone, instructions: personalInstructions };
}
