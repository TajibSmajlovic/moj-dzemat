import image from "../fixtures/community.svg?url&no-inline";
import obituaryPoster from "../fixtures/obituary-poster.svg?url&no-inline";

export * from "../../app/features/posts/post-routes";

export function postImageHref(id: string): string {
  return id === "fictional-obituary-poster" ? obituaryPoster : image;
}
