import { useRef, useState } from "react";
import { Link, useSubmit } from "react-router";

import { Ellipsis, ExternalLink, Eye, EyeOff, Pencil, Send, Trash2 } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { ConfirmDialog } from "#app/components/ui/confirm-action";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#app/components/ui/dropdown-menu";
import {
  PostVisibility,
  useVisibilityQuestion,
  type VisibilityPost,
} from "#app/features/posts/admin/components/post-visibility";
import type { AdminEvent } from "#app/features/posts/admin/event-admin.server";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import { adminPostHref, adminPostPreviewHref, postHref } from "#app/features/posts/post-routes";
import { peopleLabel } from "#app/features/posts/signups/signup";

type EventActionsProps = {
  event: AdminEvent;
  /** Publishing it now would notify subscribers. */
  notifiesOnPublish: boolean;
};

/** What an editor does with the event itself, the next step first. */
export function EventActions({ event, notifiesOnPublish }: EventActionsProps) {
  const published = event.status === "published";
  const post = { ...event, type: "dogadjaj", notifiesOnPublish } as const;

  return (
    <div className="flex flex-wrap gap-2 *:max-w-full *:whitespace-normal">
      {published || event.dates.length === 0 ? null : (
        <PostVisibility post={post}>
          <Button type="button" className="min-h-11">
            <Send aria-hidden="true" />
            Objavi
          </Button>
        </PostVisibility>
      )}
      <Button asChild variant="outline" className="min-h-11">
        <Link to={adminPostHref(event.id)}>
          <Pencil aria-hidden="true" />
          Uredi
        </Link>
      </Button>
      <Button asChild variant="outline" className="min-h-11">
        {published ? (
          <Link to={postHref(event.slug)}>
            <ExternalLink aria-hidden="true" />
            Javna stranica
          </Link>
        ) : (
          <Link to={adminPostPreviewHref(event.id)}>
            <Eye aria-hidden="true" />
            Pregled
          </Link>
        )}
      </Button>
      <MoreActions post={post} people={event.signups?.people ?? 0} />
    </div>
  );
}

function MoreActions({ post, people }: { post: VisibilityPost; people: number }) {
  const submit = useSubmit();
  const hideQuestion = useVisibilityQuestion(post);
  const [asking, setAsking] = useState<"hide" | "delete" | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialog = (question: typeof asking) => ({
    open: asking === question,
    onOpenChange: (open: boolean) => setAsking(open ? question : null),
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={triggerRef}
            type="button"
            variant="outline"
            className="size-11"
            aria-label="Više radnji za događaj"
          >
            <Ellipsis aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {post.status === "published" ? (
            <DropdownMenuItem onSelect={() => setAsking("hide")}>
              <EyeOff aria-hidden="true" />
              Sakrij događaj
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem className="text-destructive" onSelect={() => setAsking("delete")}>
            <Trash2 aria-hidden="true" />
            Obriši događaj
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {post.status === "published" ? (
        <ConfirmDialog {...hideQuestion} {...dialog("hide")} returnFocusRef={triggerRef} />
      ) : null}
      <ConfirmDialog
        {...dialog("delete")}
        returnFocusRef={triggerRef}
        title="Obrisati događaj?"
        description={
          <>
            Događaj <strong className="text-foreground">"{post.title}"</strong> bit će trajno
            obrisan{people > 0 ? `, zajedno s prijavama (${peopleLabel(people)})` : null}. Ovu
            radnju nije moguće vratiti.
          </>
        }
        confirmLabel="Obriši događaj"
        onConfirm={() =>
          void submit({ intent: PostAdminIntents.Delete, id: post.id }, { method: "post" })
        }
      />
    </>
  );
}
