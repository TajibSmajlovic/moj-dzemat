/**
   Sharing a public page. Everything here touches `window` or `navigator`
   only when called, so SSR renders stay inert; the caller is responsible
   for wiring it to a user-initiated click, because popup blockers and the
   share sheet refuse anything else.
 */

/** The address people share and QR codes carry. */
export function pageUrl(path?: string): string {
  return `${location.origin}${path ?? location.pathname}`;
}

function buildFacebookShareUrl(url: string): string {
  // Facebook excludes this fragment from its iOS universal links, keeping the
  // web share dialog in the browser instead of opening the app's home screen.
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}#no_universal_links`;
}

/** Pops a Facebook share dialog for the current (or provided) path. */
export function shareOnFacebook(path?: string): void {
  if (typeof globalThis === "undefined") return;

  window.open(
    buildFacebookShareUrl(pageUrl(path)),
    "_blank",
    "noopener,noreferrer,width=600,height=600",
  );
}

export function whatsAppShareHref(url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(url)}`;
}

/** Opens the installed Viber app; there is no web page to fall back to. */
export function viberShareHref(url: string): string {
  return `viber://forward?text=${encodeURIComponent(url)}`;
}

/**
   Opens the system share menu on touch devices, where it already lists the
   apps people use. Returns false when the page should offer its own menu:
   on a desktop, whose system menu rarely has them, and when sharing fails.
 */
export async function shareWithSystemMenu(url: string, title?: string): Promise<boolean> {
  if (!("share" in navigator) || !matchMedia("(pointer: coarse)").matches) return false;

  try {
    await navigator.share({ url, title });

    return true;
  } catch (error) {
    // Closing the menu without choosing an app is an answer, not a failure.
    return error instanceof DOMException && error.name === "AbortError";
  }
}
