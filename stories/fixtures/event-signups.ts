import type { AdminEvent, AdminEventSignups } from "#app/features/posts/admin/event-admin.server";
import type { AdminSignup } from "#app/features/posts/admin/signup-admin.server";
import type { SignupCard } from "#app/features/posts/signups/signup-view";

/** The catalogue's day is 9 September 2026. */
export const signupEvent = {
  id: "iftar",
  day: "2026-09-19",
  time: { kind: "prayer", prayer: "aksam" },
  location: "Džamija, prizemlje",
} as const;

export const signupSettings = { lastDay: "2026-09-18", capacity: 60, namesPublic: true };

export const ownSignup: SignupCard = {
  id: "own",
  name: "Primjer Primjerić",
  people: 3,
  nameDisplay: "initials",
  nameApproved: false,
  linkPath: "/dolazim/link/primjer",
};

const adminSignup: AdminSignup = {
  id: "first",
  name: "Primjer Primjerić",
  people: 3,
  nameDisplay: "initials",
  createdAt: new Date("2026-09-08T18:30:00Z"),
  enteredByEditor: false,
  nameApproved: false,
  possibleDuplicate: false,
};

export const adminSignups: AdminEventSignups = {
  settings: signupSettings,
  state: { kind: "open", placesLeft: 41 },
  closedByEditor: false,
  people: 19,
  endsOn: "2026-09-19",
  deletedOn: "2026-09-26",
  namesDeleted: false,
  entries: [
    adminSignup,
    {
      ...adminSignup,
      id: "second",
      name: "Uzorka Uzorković",
      people: 1,
      nameDisplay: "full",
      nameApproved: true,
      possibleDuplicate: true,
    },
    {
      ...adminSignup,
      id: "third",
      name: "Uzorka Uzorković",
      people: 1,
      nameDisplay: "hidden",
      possibleDuplicate: true,
    },
    {
      ...adminSignup,
      id: "fourth",
      name: "Zamišljena porodica s veoma dugim prezimenom Izmišljenović-Zamišljenović",
      people: 12,
      nameDisplay: "hidden",
      enteredByEditor: true,
    },
    { ...adminSignup, id: "fifth", name: "Znanac Primjerić", people: 2, nameDisplay: "full" },
  ],
};

export const adminEvent: AdminEvent = {
  id: "iftar",
  slug: "zajednicki-iftar",
  title: "Zajednički iftar",
  status: "published",
  notifyOnPublish: false,
  dates: [signupEvent],
  signups: adminSignups,
};
