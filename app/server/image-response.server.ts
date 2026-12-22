import { DAY_SECONDS } from "#app/lib/time";

const ONE_YEAR_SECONDS = 365 * DAY_SECONDS;

type StoredImage = { data: Uint8Array | Buffer; contentType: string };

/**
   Serves a stored image blob. An existing image id always resolves to the
   same bytes; edits insert a new row rather than replacing image data. That
   makes a long immutable cache safe for public images, while deleting the
   row still makes future uncached requests return 404.

   The body is copied into a plain `Uint8Array` backed by a single
   `ArrayBuffer` so every runtime (Node + undici) streams the exact byte
   length browsers expect — some Buffer subclasses have tripped
   `Content-Length` / body mismatches in the past.
 */
export function imageResponse(image: StoredImage, { isPublic }: { isPublic: boolean }): Response {
  const body = new Uint8Array(image.data.byteLength);

  body.set(image.data);

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": image.contentType.startsWith("image/") ? image.contentType : "image/webp",
      "Cache-Control": isPublic
        ? `public, max-age=${ONE_YEAR_SECONDS}, immutable`
        : "private, no-store",
    },
  });
}
