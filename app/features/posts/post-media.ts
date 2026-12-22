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

export function formatImageAlt(image: PostImage, index: number, fallbackAlt: string) {
  const normalizedAlt = image.altText?.trim();

  if (normalizedAlt) return normalizedAlt;

  const normalizedFallback = fallbackAlt.trim();

  return normalizedFallback ? `${normalizedFallback} - slika ${index + 1}` : "";
}
