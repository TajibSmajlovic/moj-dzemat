import type { SubmittedPostEvent } from "#app/features/posts/post-event-schema";

type NewPostEvent = Omit<SubmittedPostEvent, "id">;

export type PostEventPlan =
  | {
      kind: "ok";
      create: NewPostEvent[];
      update: { id: string; event: NewPostEvent }[];
      deleteIds: string[];
    }
  | { kind: "past"; rows: number[] };

/**
   What saving the submitted rows does to the stored ones. A row that keeps
   its id is updated in place, because visitors' calendars know the event by
   it. An id the post does not have, such as one another editor just removed,
   becomes a new row, so it can never reach another post's event.

   A past day is refused only when the editor sets it now. It is almost
   always a wrong year, while old events must not block editing their post.
 */
export function planPostEvents({
  stored,
  submitted,
  todayYmd,
}: {
  stored: { id: string; day: string }[];
  submitted: SubmittedPostEvent[];
  todayYmd: string;
}): PostEventPlan {
  const storedDays = new Map(stored.map(({ id, day }) => [id, day]));
  const pastRows = submitted.flatMap(({ id, day }, row) =>
    day < todayYmd && (id === null || storedDays.get(id) !== day) ? row : [],
  );

  if (pastRows.length > 0) return { kind: "past", rows: pastRows };

  const create: NewPostEvent[] = [];
  const update = new Map<string, NewPostEvent>();

  for (const { id, ...event } of submitted) {
    if (id !== null && storedDays.has(id) && !update.has(id)) {
      update.set(id, event);
    } else {
      create.push(event);
    }
  }

  return {
    kind: "ok",
    create,
    update: [...update].map(([id, event]) => ({ id, event })),
    deleteIds: stored.flatMap(({ id }) => (update.has(id) ? [] : id)),
  };
}
