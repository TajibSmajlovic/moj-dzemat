/** What an editor can do with the sign-ups of an event. */
export const SignupAdminIntents = {
  Settings: "signup-settings",
  TurnOff: "signup-turn-off",
  Save: "signup-save",
  Delete: "signup-delete",
  Approve: "signup-approve",
  ApproveAll: "signup-approve-all",
  /** Refuses a full name, so the list keeps showing initials. */
  Refuse: "signup-refuse",
  Unlist: "signup-unlist",
  Close: "signup-close",
  Reopen: "signup-reopen",
} as const;
