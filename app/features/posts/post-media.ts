import type { LightboxItem } from "#app/components/media/media-lightbox";
import { postImageHref } from "#app/features/posts/post-routes";
import { youtubeEmbedUrl } from "#app/features/posts/post-video";

export type PostImage = {
  id: string;
  altText: string | null;
  width: number | null;
  height: number | null;
};

export type PostVideo = {
  id: string;
  providerId: string;
};

export type MediaItem =
  | { kind: "image"; key: string; image: PostImage }
  | { kind: "video"; key: string; videoId: string };

export function buildMedia(post: { images: PostImage[]; videos: PostVideo[] }): MediaItem[] {
  return [
    ...post.videos.map((video) => ({
      kind: "video" as const,
      key: video.id,
      videoId: video.providerId,
    })),
    ...post.images.map((image) => ({ kind: "image" as const, key: image.id, image })),
  ];
}

export function toLightboxItem(item: MediaItem, index: number, fallbackAlt: string): LightboxItem {
  return item.kind === "image"
    ? {
        kind: "image",
        key: item.key,
        src: postImageHref(item.image.id),
        alt: formatImageAlt(item.image, index, fallbackAlt),
        caption: item.image.altText,
      }
    : {
        kind: "video",
        key: item.key,
        embedUrl: youtubeEmbedUrl(item.videoId, { autoplay: true }),
        title: fallbackAlt,
      };
}

export function formatImageAlt(image: PostImage, index: number, fallbackAlt: string) {
  const normalizedAlt = image.altText?.trim();

  if (normalizedAlt) return normalizedAlt;

  const normalizedFallback = fallbackAlt.trim();

  return normalizedFallback ? `${normalizedFallback} - slika ${index + 1}` : "";
}
