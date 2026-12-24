import { peopleLabel } from "#app/features/posts/signups/signup";
import { ATTENDEES_SECTION_ID } from "#app/features/posts/signups/signup-view";
import type { Attendee } from "#app/features/posts/signups/signups.server";
import { countLabel } from "#app/lib/plural";

const UNLISTED = {
  one: "osoba koja nije na spisku",
  few: "osobe koje nisu na spisku",
  other: "osoba koje nisu na spisku",
};

/** How many people come, and who of them agreed to be seen. */
export function AttendeeList({ listed, people }: { listed: Attendee[]; people: number }) {
  const unlisted = people - listed.reduce((sum, attendee) => sum + attendee.people, 0);

  return (
    <section
      id={ATTENDEES_SECTION_ID}
      aria-labelledby="attendees-heading"
      className="border-border/70 bg-card scroll-mt-32 space-y-3 rounded-xl border p-4 wrap-anywhere shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="attendees-heading" className="font-display text-xl font-semibold">
          Ko dolazi
        </h2>
        <p className="text-primary text-sm font-semibold">{peopleLabel(people)}</p>
      </div>
      {listed.length > 0 ? (
        <ul className="flex flex-wrap gap-2 text-sm">
          {listed.map(({ name, people: coming }, index) => (
            // eslint-disable-next-line @eslint-react/no-array-index-key -- two people can look the same
            <li key={index} className="bg-primary/10 rounded-2xl px-3 py-1.5">
              {name}
              {coming > 1 ? (
                <span className="text-primary font-semibold"> + {coming - 1}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {listed.length === 0 ? (
        <p className="text-muted-foreground text-sm">Na spisku još nema imena.</p>
      ) : unlisted > 0 ? (
        <p className="text-muted-foreground text-sm">i još {countLabel(unlisted, UNLISTED)}</p>
      ) : null}
    </section>
  );
}
