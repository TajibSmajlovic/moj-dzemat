import type { ReactNode } from "react";
import { useFetcher } from "react-router";

import { ConfirmAction, type ConfirmContentProps } from "#app/components/ui/confirm-action";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import type { PostStatusValue } from "#app/features/posts/post-status";
import type { PostTypeValue } from "#app/features/posts/post-type";

export type VisibilityPost = {
  id: string;
  title: string;
  type: PostTypeValue;
  status: PostStatusValue;
  /** Publishing it now would notify subscribers. */
  notifiesOnPublish: boolean;
};

export function PostVisibility({
  post,
  children,
}: {
  post: VisibilityPost;
  /** The button that asks. */
  children: ReactNode;
}) {
  return <ConfirmAction {...useVisibilityQuestion(post)}>{children}</ConfirmAction>;
}

/**
   Asks before both directions, because neither is simply undone: a sent
   notification stays on phones, and publishing again gives a new date.
 */
export function useVisibilityQuestion(post: VisibilityPost): ConfirmContentProps {
  const fetcher = useFetcher();
  const published = post.status === "published";
  const question = (post.type === "dogadjaj" ? eventQuestion : postQuestion)(post);

  return {
    ...question,
    tone: published ? "destructive" : "default",
    onConfirm: () =>
      void fetcher.submit(
        { intent: published ? PostAdminIntents.Hide : PostAdminIntents.Publish, id: post.id },
        { method: "post" },
      ),
  };
}

type Question = Pick<ConfirmContentProps, "title" | "description" | "confirmLabel">;

const SENT_FOR_GOOD = " Pretplatnici dobijaju obavijest, a poslana obavijest se ne može povući.";

function postQuestion({ title, status, notifiesOnPublish }: VisibilityPost): Question {
  const name = <strong className="text-foreground">"{title}"</strong>;

  if (status === "published") {
    return {
      title: "Sakriti objavu?",
      description: (
        <>
          Posjetioci više neće vidjeti objavu {name}. Ako je ponovo objavite, dobit će novi datum
          objave.
        </>
      ),
      confirmLabel: "Sakrij objavu",
    };
  }

  return {
    title: notifiesOnPublish ? "Objaviti i poslati obavijest?" : "Objaviti objavu?",
    description: (
      <>
        Objava {name} odmah postaje vidljiva svima, s današnjim datumom.
        {notifiesOnPublish ? SENT_FOR_GOOD : null}
      </>
    ),
    confirmLabel: "Objavi",
  };
}

function eventQuestion({ title, status, notifiesOnPublish }: VisibilityPost): Question {
  const name = <strong className="text-foreground">"{title}"</strong>;

  if (status === "published") {
    return {
      title: "Sakriti događaj?",
      description: (
        <>
          Posjetioci više neće vidjeti događaj {name} ni stranicu za prijavu. Prijave koje već imate
          ostaju sačuvane.
        </>
      ),
      confirmLabel: "Sakrij događaj",
    };
  }

  return {
    title: notifiesOnPublish ? "Objaviti i poslati obavijest?" : "Objaviti događaj?",
    description: (
      <>
        Događaj {name} odmah postaje vidljiv svima.
        {notifiesOnPublish ? SENT_FOR_GOOD : null}
      </>
    ),
    confirmLabel: "Objavi",
  };
}
