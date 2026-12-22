import { prisma } from "../../../app/server/db.server";
import { createContact, createGuide } from "../../factories";

export const DEATH_GUIDE = { title: "E2E kad neko umre", slug: "e2e-kad-neko-umre" };

/** Builds the seeded guides and their contacts again. The details are fictional. */
export async function resetGuides() {
  await removeGuides();

  const imam = await createContact({
    id: "e2e-imam",
    role: "Imam",
    name: "Primjer Osoba",
    onContactPage: false,
  });
  const board = await createContact({
    id: "e2e-odbor",
    role: "Odbor džemata",
    phone: "+387 61 000 001",
    onContactPage: false,
    position: 1,
  });

  await createGuide({
    ...DEATH_GUIDE,
    topic: "smrtni-slucaj",
    summary: "Koga prvo nazvati i šta pripremiti za dženazu.",
    body: "<ol><li><p><strong>Neka doktor potvrdi smrt.</strong></p></li><li><p><strong>Nazovite imama ili odbor džemata.</strong> Ako se jedan ne javi, nazovite drugi.</p></li><li><p><strong>Dogovorite dan, vrijeme i mjesto dženaze.</strong></p></li></ol><h2>Podaci za smrtovnicu</h2><ul><li><p>ime, ime oca i prezime</p></li><li><p>dan, vrijeme i mjesto dženaze</p></li></ul>",
    contacts: { connect: [{ id: imam.id }, { id: board.id }] },
  });
  await createGuide({
    title: "E2E kako zakazati šerijatsko vjenčanje",
    slug: "e2e-vjencanje",
    topic: "vjencanje",
    summary: "Kome se javiti, koje dokumente ponijeti i koliko ranije.",
    position: 1,
  });
  await createGuide({
    title: "E2E kako upisati dijete u mekteb",
    slug: "e2e-mekteb",
    topic: "mekteb",
    summary: "Ko se može upisati, kad je nastava i kome se javiti.",
    position: 2,
  });
  await createGuide({
    title: "E2E kako organizovati akiku",
    slug: "e2e-akika",
    topic: "akika",
    visibility: "draft",
    reviewedOn: null,
    position: 3,
  });
}

/** The first published guide renames the navigation link, so other specs run without them. */
export async function removeGuides() {
  await prisma.guide.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
  await removeContacts();
}

export async function removeContacts() {
  await prisma.contact.deleteMany({
    where: { OR: [{ id: { startsWith: "e2e-" } }, { role: { startsWith: "E2E" } }] },
  });
}
