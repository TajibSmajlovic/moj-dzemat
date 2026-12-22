import { href } from "react-router";

import type { AdminQuestionTab } from "#app/features/qa/qa.server";

export function adminQaHref({
  tab,
  page = 1,
}: {
  tab?: AdminQuestionTab;
  page?: number;
} = {}): string {
  const params = new URLSearchParams();

  if (tab && tab !== "neodgovorena") {
    params.set("tab", tab);
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const query = params.toString();
  const pathname = href("/admin/pitanja");

  return query ? `${pathname}?${query}` : pathname;
}

export function adminQaAnswerHref(
  id: string,
  {
    from,
  }: {
    from?: AdminQuestionTab;
  } = {},
): string {
  const params = new URLSearchParams();

  if (from) {
    params.set("from", from);
  }

  const query = params.toString();

  const pathname = href("/admin/pitanja/:id", { id });

  return query ? `${pathname}?${query}` : pathname;
}

export function qaQuestionHref(id: string): string {
  return href("/pitanja-i-odgovori/:id", { id });
}

/** Opens the question form, also when it is behind a button on a phone. */
export const ASK_QUESTION_HASH = "postavi-pitanje";

export const QUESTIONS_HASH = "pitanja";

/** The answered questions, which can stand below the guides. */
export function questionsHref(): string {
  return `${href("/vodic")}#${QUESTIONS_HASH}`;
}

export function askQuestionHref(): string {
  return `${href("/vodic")}#${ASK_QUESTION_HASH}`;
}

export function qaListHref({ page = 1 }: { page?: number } = {}): string {
  const pathname = href("/vodic");

  return page > 1 ? `${pathname}?page=${page}` : pathname;
}
