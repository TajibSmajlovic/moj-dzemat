import { describe, expect, it } from "vitest";

import {
  obituaryImageDescription,
  obituaryTitle,
  readObituaryName,
} from "#app/features/posts/admin/obituary-name";

// Fictional people. The line noise copies what Tesseract produced on real
// posters: stray "|", a space inside the parentheses, a maiden name glued to
// "rođ." or pushed to a later line, and crumbs before the death line.
function poster(
  nameBlock: string,
  opening = "DUBOKO OŽALOŠĆENI OBAVJEŠTAVAMO RODBINU, KOMŠIJE | PRIJATELJE DA JE NAŠ DRAGI |",
) {
  return [
    opening,
    "",
    nameBlock,
    "",
    "o PRESELIO NA AHIRET DANA 07.10,2026. GODINE U 79. GODINI ŽIVOTA.",
    "DŽZENAZA ĆE SE KLANJATI U PETAK 09.10.2026. GODINE U 13:30 SATI.",
    "OŽALOŠĆENI: Supruga, sinovi i kćeri",
  ].join("\n");
}

function titleFrom(ocrText: string): string | null {
  const name = readObituaryName(ocrText);

  return name ? obituaryTitle(name) : null;
}

describe("readObituaryName", () => {
  it("reads a man's name and turns poster capitals into normal case", () => {
    expect(titleFrom(poster("BEĆIREVIĆ (Salih) ADEM"))).toBe("Rahmetli Bećirević (Salih) Adem");
  });

  it("reads a woman's name with a maiden name glued to rođ.", () => {
    const text = poster(
      "KADRIĆ ( Murat) EMINA rođ.Hodžić",
      "OBAVJEŠTAVAMO RODBINU KOMŠIJE I PRIJATELJE DA JE NAŠA DRAGA",
    );

    expect(titleFrom(text)).toBe("Rahmetli Kadrić (Murat) Emina rođ. Hodžić");
  });

  it("keeps hadži and finds a maiden name printed on a later line", () => {
    const text = [
      "OBAVJEŠTAVAMO RODBINU, KOMŠIJE I PRIJATELJE DA JE NAŠA DRAGA",
      "",
      "HALILOVIĆ (Rasim) hadži MERIMA",
      "",
      ". vs",
      "rođ.Sejdić",
      "PRESELILA NA AHIRET DANA 09.12.2026.GODINE U 84. GODINI ŽIVOTA.",
    ].join("\n");

    expect(titleFrom(text)).toBe("Rahmetli Halilović (Rasim) hadži Merima rođ. Sejdić");
  });

  it("keeps a nickname and a hyphenated surname", () => {
    expect(titleFrom(poster("o BEGIĆ-HADŽIĆ (Omer) MUHAMED - Hamo"))).toBe(
      "Rahmetli Begić-Hadžić (Omer) Muhamed - Hamo",
    );
  });

  it("does not take a maiden name from the death notice below the name", () => {
    const text = poster("DEDIĆ (Hamid) SALKO").replace(
      "GODINI ŽIVOTA.",
      "GODINI ŽIVOTA. rođ. Mujić",
    );

    expect(titleFrom(text)).toBe("Rahmetli Dedić (Hamid) Salko");
  });

  it("refuses a poster without the announcement or without a father's name", () => {
    expect(readObituaryName("MEVLUD U NAŠEM DŽEMATU\nPETAK 19:00")).toBeNull();
    expect(readObituaryName(poster("Ze Resrroko"))).toBeNull();
  });

  it("describes the photo for screen readers and the lightbox", () => {
    const name = readObituaryName(poster("BEĆIREVIĆ (Salih) ADEM"));

    expect(name && obituaryImageDescription(name)).toBe(
      "Smrtovnica – rahmetli Bećirević (Salih) Adem",
    );
  });
});
