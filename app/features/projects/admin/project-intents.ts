/** Actions on a project as a whole, handled by the project list. */
export const ProjectListIntents = {
  Publish: "publish",
  Hide: "hide",
  ToggleHome: "toggle-home",
  Delete: "delete",
  SaveAmount: "save-amount",
} as const;

export const PhaseIntents = {
  Save: "save",
  Delete: "delete",
  Reorder: "reorder",
} as const;

export const FundingIntents = {
  SaveAmount: "save-amount",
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
