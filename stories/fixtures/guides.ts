import type { AdminGuide, AdminGuideRow } from "#app/features/guides/guides.server";

/** Fictional details. The numbers belong to no one. */
export const guide: AdminGuide & AdminGuideRow = {
  id: "demo-guide",
  slug: "kad-neko-umre",
  title: "Kad neko umre",
  summary: "Koga prvo nazvati i šta pripremiti za dženazu.",
  body: "<ol><li><p><strong>Neka doktor potvrdi smrt.</strong></p></li><li><p><strong>Nazovite imama ili odbor džemata.</strong> Ako se jedan ne javi, nazovite drugi.</p></li></ol><h2>Podaci za smrtovnicu</h2><ul><li><p>ime, ime oca i prezime</p></li></ul>",
  visibility: "published",
  topic: "smrtni-slucaj",
  reviewedOn: new Date("2026-09-01T00:00:00Z"),
  contacts: [
    { id: "imam", role: "Imam", name: "Primjer Osoba", phone: "+387 61 000 000" },
    { id: "odbor", role: "Odbor džemata", name: null, phone: "+387 61 000 001" },
  ],
};

export const guides = [
  guide,
  {
    ...guide,
    id: "demo-wedding",
    slug: "kako-zakazati-vjencanje",
    topic: "vjencanje",
    title: "Kako zakazati šerijatsko vjenčanje",
    summary: "Kome se javiti, koje dokumente ponijeti i koliko ranije.",
  },
  {
    ...guide,
    id: "demo-mekteb",
    slug: "kako-upisati-dijete-u-mekteb",
    topic: "mekteb",
    title: "Kako upisati dijete u mekteb",
    summary: "Ko se može upisati, kad je nastava i kome se javiti.",
  },
];
