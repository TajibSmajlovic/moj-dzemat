import { z } from "zod";

export const categories = ["posts", "dates", "announcements"] as const;
export const preferenceSchema = z
  .strictObject({ posts: z.boolean(), dates: z.boolean(), announcements: z.boolean() })
  .refine((value) => categories.some((key) => value[key]));
export type Preferences = z.infer<typeof preferenceSchema>;
export const postsOnly: Preferences = { posts: true, dates: false, announcements: false };
