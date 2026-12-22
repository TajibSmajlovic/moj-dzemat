import { describe, expect, it } from "vitest";

import { checkNewImages } from "#app/lib/image-checks";

const MB = 1024 * 1024;

function file(name: string, type: string, megabytes = 1): File {
  const fakeFile = new File(["x"], name, { type });

  // Real multi-megabyte buffers would slow the suite; only the size matters here.
  Object.defineProperty(fakeFile, "size", { value: megabytes * MB });

  return fakeFile;
}

describe("checkNewImages", () => {
  it("keeps supported photos and explains every refusal", () => {
    const result = checkNewImages(
      [
        file("smrtovnica.jpg", "image/jpeg"),
        file("IMG_0001.HEIC", "image/heic"),
        file("velika.png", "image/png", 16),
      ],
      { kept: [], slots: 3, fullMessage: "Nema mjesta." },
    );

    expect(result.accepted.map((accepted) => accepted.name)).toEqual(["smrtovnica.jpg"]);
    expect(result.refusals).toEqual([
      "IMG_0001.HEIC: Ovaj format nije podržan. Koristite JPEG, PNG ili WebP.",
      "velika.png: Slika je veća od 15 MB.",
    ]);
  });

  it("refuses photos beyond the free slots", () => {
    const result = checkNewImages([file("a.jpg", "image/jpeg"), file("b.webp", "image/webp")], {
      kept: [file("vec-dodana.jpg", "image/jpeg")],
      slots: 2,
      fullMessage: "Nema mjesta.",
    });

    expect(result.accepted.map((accepted) => accepted.name)).toEqual(["a.jpg"]);
    expect(result.refusals).toEqual(["b.webp: Nema mjesta."]);
  });

  it("refuses a photo that would make the request too large", () => {
    const result = checkNewImages([file("treca.jpg", "image/jpeg", 6)], {
      kept: [file("prva.jpg", "image/jpeg", 7), file("druga.jpg", "image/jpeg", 7)],
      slots: 3,
      fullMessage: "Nema mjesta.",
    });

    expect(result.accepted).toEqual([]);
    expect(result.refusals).toEqual([
      "treca.jpg: Nove slike zajedno mogu imati najviše 19 MB. Dodajte manju sliku.",
    ]);
  });
});
