import { slugify } from "#app/lib/slugify";

/**
   The sign-ups that share a name with another one, so an editor can check
   whether someone signed up twice. Two people can also have the same name.
 */
export function possibleDuplicates(signups: { id: string; name: string }[]): Set<string> {
  const firstIds = new Map<string, string>();
  const duplicates = new Set<string>();

  for (const { id, name } of signups) {
    const key = nameKey(name);
    const firstId = firstIds.get(key);

    if (firstId === undefined) firstIds.set(key, id);
    else duplicates.add(firstId).add(id);
  }

  return duplicates;
}

/** Equal for "Ahmed Hodžić" and "hodzic ahmed". */
function nameKey(name: string): string {
  const words = slugify(name).split("-");

  words.sort((left, right) => left.localeCompare(right));

  // Letters that have no Latin form leave nothing to compare.
  return words.join("-") || name.toLowerCase();
}
