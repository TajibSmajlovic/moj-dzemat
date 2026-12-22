import { fn } from "storybook/test";

export { viberShareHref, whatsAppShareHref } from "../../app/lib/share";

export const pageUrl = (path = "/"): string => `https://primjer.invalid${path}`;

export const shareOnFacebook = fn<(path?: string) => void>().mockName("shareOnFacebook");

/** The catalogue always shows the menu the page offers on a computer. */
export const shareWithSystemMenu = fn((_url: string, _title?: string): Promise<boolean> =>
  Promise.resolve(false),
).mockName("shareWithSystemMenu");
