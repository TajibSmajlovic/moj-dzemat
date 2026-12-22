export type PostStatusValue = "draft" | "published";

export const POST_STATUS_LABEL: Record<PostStatusValue, string> = {
  draft: "Neobjavljeno",
  published: "Objavljeno",
};
