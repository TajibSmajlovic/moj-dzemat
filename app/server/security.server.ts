import { DAY_SECONDS } from "#app/lib/time";

/**
   Baseline HTTP security headers. Applied as Express middleware so every
   response - static assets, SSR HTML, admin JSON - gets them.
 */

const HSTS_MAX_AGE_SECONDS = 180 * DAY_SECONDS;

const SCRIPT_SRC = "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com";

function productionCsp(scriptSrc: string): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "img-src 'self' data: blob: https://i.ytimg.com",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    scriptSrc,
    "connect-src 'self' https://cloudflareinsights.com",
    "frame-src https://www.youtube-nocookie.com https://www.google.com",
    "upgrade-insecure-requests",
  ].join("; ");
}

const PUBLIC_CSP = productionCsp(SCRIPT_SRC);
/**
   Admin pages read text from photos with WebAssembly OCR, which needs
   `'wasm-unsafe-eval'` (WebAssembly compilation, not JavaScript `eval`).
   The OCR worker is served under `/admin` too, because a dedicated worker
   takes its policy from its own response in Chrome and Firefox.
 */
const ADMIN_CSP = productionCsp(`${SCRIPT_SRC} 'wasm-unsafe-eval'`);

function isAdminPath(path: string): boolean {
  return path === "/admin" || path.startsWith("/admin/");
}

export function securityHeaders(options: {
  isProd: boolean;
  path: string;
}): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
  };

  if (options.isProd) {
    // Enforce HTTPS for 180 days, including subdomains. This is intentionally
    // not an HSTS preload policy. Localhost HTTP remains usable outside prod.
    headers["Strict-Transport-Security"] = `max-age=${HSTS_MAX_AGE_SECONDS}; includeSubDomains`;
    headers["Content-Security-Policy"] = isAdminPath(options.path) ? ADMIN_CSP : PUBLIC_CSP;
  }

  return headers;
}
