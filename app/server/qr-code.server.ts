import encodeQR from "qr";

/** Light modules the standard asks for around the code. */
const QUIET_ZONE = 4;

/**
   A QR code for a printed poster. Medium error correction survives a
   crease or a smudge without making the modules too small to print.
 */
export function qrCodeSvg(text: string): string {
  return encodeQR(text, "svg", { ecc: "medium", border: QUIET_ZONE });
}
