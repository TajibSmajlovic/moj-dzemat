import image from "../fixtures/community.svg?url&no-inline";

export * from "../../app/features/projects/project-routes";

export function projectImageHref(_id: string): string {
  return image;
}
