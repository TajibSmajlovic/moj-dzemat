import type { DzematConfig } from "#app/lib/dzemat-config";

/**
   A džemat with only the required fields: no map, no social links and no
   organization URL. CI copies this file over `app/dzemat.config.ts` to check
   that the tests also pass in a fork.
 */
export const dzematConfig = {
  name: "Primjer",
  tagline: "Islamska zajednica u Bosni i Hercegovini",
  organizationEmblemAlt: "Logo Islamske zajednice",
  organizations: [
    {
      name: "Medžlis Islamske zajednice Primjer",
      nameGenitive: "Medžlisa Islamske zajednice Primjer",
    },
  ],
  socialLinks: {},
} satisfies DzematConfig;
