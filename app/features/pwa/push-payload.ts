type WebPushPayload = {
  v: 1 | 2;
  title: string;
  body: string;
  url: string;
  tag: string;
};

export function isSafePushPath(value: string, origin: string): boolean {
  if (
    /^\/\?(?:obavijest=[A-Za-z0-9_-]{1,80}|datum=[A-Za-z0-9_-]{1,80}&dan=\d{4}-\d{2}-\d{2})$/.test(
      value,
    )
  ) {
    return true;
  }

  if (!value.startsWith("/objave/") || value.startsWith("//")) return false;

  try {
    const url = new URL(value, origin);

    return url.origin === origin && `${url.pathname}${url.search}` === value;
  } catch {
    return false;
  }
}

export function parsePushPayload(raw: string, origin: string): WebPushPayload | null {
  if (new TextEncoder().encode(raw).byteLength > 4096) return null;

  try {
    const value: unknown = JSON.parse(raw);

    if (!value || typeof value !== "object") return null;
    if (!("v" in value)) return null;
    if (!("title" in value) || !isPushText(value.title, 160)) return null;
    if (!("body" in value) || !isPushText(value.body, 240)) return null;
    if (!("tag" in value) || !isPushText(value.tag, 80)) return null;

    if (
      value.v === 2 &&
      "kind" in value &&
      "id" in value &&
      typeof value.id === "string" &&
      /^[A-Za-z0-9_-]{1,80}$/.test(value.id)
    ) {
      const url =
        value.kind === "announcements"
          ? "/?obavijest=" + value.id
          : value.kind === "dates" && "day" in value && typeof value.day === "string"
            ? "/?datum=" + value.id + "&dan=" + value.day
            : "";

      if ("url" in value || !isSafePushPath(url, origin)) return null;

      return { v: 2, title: value.title, body: value.body, tag: value.tag, url };
    }

    if (value.v !== 1) return null;
    if (!("url" in value) || typeof value.url !== "string") return null;
    if (!value.url.startsWith("/objave/") || !isSafePushPath(value.url, origin)) return null;

    return { v: value.v, title: value.title, body: value.body, tag: value.tag, url: value.url };
  } catch {
    return null;
  }
}

function isPushText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length <= maxLength;
}
