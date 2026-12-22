const MAX_PUSH_PAYLOAD_BYTES = 4096;

/** The homepage opened at an urgent message or at an important date. */
const HOME_TARGET_RE =
  /^\/\?(?:obavijest=[\w-]{1,80}|datum=[\w-]{1,80}&dan=\d{4}-\d{2}-\d{2}#vazan-datum)$/;

type WebPushPayload = {
  v: 1;
  title: string;
  body: string;
  url: string;
  tag: string;
};

export function isSafePushPath(value: string, origin: string): boolean {
  if (HOME_TARGET_RE.test(value)) return true;
  if (!value.startsWith("/objave/") || value.startsWith("//")) return false;

  try {
    const url = new URL(value, origin);

    return url.origin === origin && `${url.pathname}${url.search}` === value;
  } catch {
    return false;
  }
}

export function parsePushPayload(raw: string, origin: string): WebPushPayload | null {
  if (new TextEncoder().encode(raw).byteLength > MAX_PUSH_PAYLOAD_BYTES) return null;

  try {
    const value: unknown = JSON.parse(raw);

    if (!value || typeof value !== "object") return null;
    if (!("v" in value) || value.v !== 1) return null;
    if (!("title" in value) || !isPushText(value.title, 160)) return null;
    if (!("body" in value) || !isPushText(value.body, 240)) return null;
    if (!("tag" in value) || !isPushText(value.tag, 80)) return null;
    if (!("url" in value) || typeof value.url !== "string") return null;
    if (!isSafePushPath(value.url, origin)) return null;

    return { v: value.v, title: value.title, body: value.body, tag: value.tag, url: value.url };
  } catch {
    return null;
  }
}

function isPushText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length <= maxLength;
}
