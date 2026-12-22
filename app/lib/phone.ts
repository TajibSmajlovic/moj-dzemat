/**
   A link that opens the phone's dialer: "061 / 123-456" -> "tel:061123456".
   In "+387 (0)61 123 456" the zero is only for calls without the country code.
 */
export function telHref(phone: string): string {
  const dialed = /^(?:\+|00)/.test(phone) ? phone.replace("(0)", "") : phone;

  return `tel:${dialed.replaceAll(/[^\d+]/g, "")}`;
}
