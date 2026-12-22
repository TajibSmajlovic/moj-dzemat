/** Actions on a project as a whole, handled by the project list. */
export const ProjectListIntents = {
  Publish: "publish",
  Hide: "hide",
  SetStatus: "set-status",
  ShowOnHome: "show-on-home",
  RemoveFromHome: "remove-from-home",
  Delete: "delete",
  SaveAmount: "save-amount",
} as const;

export const PhaseIntents = {
  Save: "save",
  Start: "start",
  Finish: "finish",
  Delete: "delete",
  Reorder: "reorder",
} as const;

export const FundingIntents = {
  // One amount form serves the project list and the project's own page.
  SaveAmount: ProjectListIntents.SaveAmount,
  SetFundraising: "set-fundraising",
  SaveContributions: "save-contributions",
} as const;

export const ProjectPostIntents = {
  Link: "link",
  Unlink: "unlink",
} as const;

export const PhotoIntents = {
  Add: "add",
  Describe: "describe",
  MakeCover: "make-cover",
  Delete: "delete",
} as const;
