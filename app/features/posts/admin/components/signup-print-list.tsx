import type { AdminSignup } from "#app/features/posts/admin/signup-admin.server";
import { eventLine, type PostEvent } from "#app/features/posts/post-event";
import { peopleLabel } from "#app/features/posts/signups/signup";

type SignupPrintListProps = {
  title: string;
  dates: PostEvent[];
  people: number;
  entries: AdminSignup[];
};

/** The list for the door, with a box to tick for who came. */
export function SignupPrintList({ title, dates, people, entries }: SignupPrintListProps) {
  return (
    <section className="hidden print:block">
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      {dates.map((date) => (
        <p key={date.id} className="first-letter:uppercase">
          {eventLine(date)}
        </p>
      ))}
      <p className="mt-1 mb-4 font-semibold">Ukupno: {peopleLabel(people)}</p>
      <table className="w-full border-collapse text-left">
        <thead className="border-foreground border-b-2">
          <tr>
            <th className="w-10 py-1.5">Br.</th>
            <th className="py-1.5">Ime i prezime</th>
            <th className="w-24 py-1.5">Osoba</th>
            <th className="w-24 py-1.5">Došli</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(({ id, name, people: count }, index) => (
            <tr key={id} className="break-inside-avoid border-b">
              <td className="py-2 tabular-nums">{index + 1}.</td>
              <td className="py-2 pr-4 wrap-anywhere">{name}</td>
              <td className="py-2 tabular-nums">{count}</td>
              <td className="py-2">
                <span className="border-foreground block size-6 border-2" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-sm">Na papiru su lična imena. Uništite ga poslije događaja.</p>
    </section>
  );
}
