import type { ReactNode } from "react";
import { useFetcher } from "react-router";

import { ConfirmAction } from "#app/components/ui/confirm-action";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import type { PostStatusValue } from "#app/features/posts/post-status";

type PostVisibilityProps = {
  post: {
    id: string;
    title: string;
    status: PostStatusValue;
    /** Publishing it now would notify subscribers. */
    notifiesOnPublish: boolean;
  };
  /** The button that asks. */
  children: ReactNode;
};

/**
   Asks before both directions, because neither is simply undone: a sent
   notification stays on phones, and publishing again gives a new date.
 */
export function PostVisibility({ post, children }: PostVisibilityProps) {
  const fetcher = useFetcher();
  const title = <strong className="text-foreground">"{post.title}"</strong>;

  return (
    <ConfirmAction
      {...(post.status === "published"
        ? {
            title: "Sakriti objavu?",
            description: (
              <>
                Posjetioci više neće vidjeti objavu {title}. Ako je ponovo objavite, dobit će novi
                datum objave.
              </>
            ),
            confirmLabel: "Sakrij objavu",
          }
        : {
            tone: "default",
            title: post.notifiesOnPublish ? "Objaviti i poslati obavijest?" : "Objaviti objavu?",
            description: (
              <>
                Objava {title} odmah postaje vidljiva svima, s današnjim datumom.
                {post.notifiesOnPublish
                  ? " Pretplatnici dobijaju obavijest, a poslana obavijest se ne može povući."
                  : null}
              </>
            ),
            confirmLabel: "Objavi",
          })}
      onConfirm={() =>
        void fetcher.submit(
          {
            intent: post.status === "published" ? PostAdminIntents.Hide : PostAdminIntents.Publish,
            id: post.id,
          },
          { method: "post" },
        )
      }
    >
      {children}
    </ConfirmAction>
  );
}
