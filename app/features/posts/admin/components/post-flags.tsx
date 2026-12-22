import type { Dispatch } from "react";

import { Bell, Eye } from "lucide-react";

import { FlagGrid, FlagToggle } from "#app/features/posts/admin/components/flag-toggle";
import {
  HighlightFields,
  type HighlightErrors,
} from "#app/features/posts/admin/components/highlight-fields";
import type { PostDraft, PostDraftAction } from "#app/features/posts/admin/post-draft";
import type { Highlight } from "#app/features/posts/post-highlight";
import type { PostStatusValue } from "#app/features/posts/post-status";

type SavedFlags = {
  status: PostStatusValue;
  featured: Highlight | null;
  pinned: Highlight | null;
  notifyOnPublish: boolean;
};

type PostFlagsProps = {
  post: SavedFlags | undefined;
  draft: PostDraft;
  dispatch: Dispatch<PostDraftAction>;
  webPushEnabled: boolean;
  notificationDecisionRecorded: boolean;
  highlightErrors: HighlightErrors;
};

export function PostFlags({
  post,
  draft,
  dispatch,
  webPushEnabled,
  notificationDecisionRecorded,
  highlightErrors,
}: PostFlagsProps) {
  return (
    <div className="space-y-3 pt-1">
      <FlagGrid>
        <FlagToggle
          id="post-publish"
          name="publish"
          checked={draft.publish.value}
          onCheckedChange={(value) => dispatch({ kind: "flag-edited", flag: "publish", value })}
          icon={<Eye className="text-primary h-4 w-4" aria-hidden="true" />}
          label="Objavi odmah"
        />
        <PostNotificationFlag
          post={post}
          draft={draft}
          dispatch={dispatch}
          webPushEnabled={webPushEnabled}
          notificationDecisionRecorded={notificationDecisionRecorded}
        />
      </FlagGrid>

      <p id={NOTIFY_HELP_ID} className="text-muted-foreground text-xs">
        {webPushEnabled
          ? "Obavijest se šalje samo pri prvoj objavi."
          : "Slanje obavijesti nije uključeno."}
      </p>

      <HighlightFields
        saved={{ featured: post?.featured ?? null, pinned: post?.pinned ?? null }}
        errors={highlightErrors}
      />
    </div>
  );
}

const NOTIFY_HELP_ID = "post-notify-on-publish-help";

function PostNotificationFlag({
  post,
  draft,
  dispatch,
  webPushEnabled,
  notificationDecisionRecorded,
}: Omit<PostFlagsProps, "highlightErrors">) {
  const notificationDisabled =
    !webPushEnabled || post?.status === "published" || notificationDecisionRecorded;

  return (
    <>
      {notificationDisabled && post?.notifyOnPublish ? (
        <input type="hidden" name="notifyOnPublish" value="on" />
      ) : null}

      <FlagToggle
        id="post-notify-on-publish"
        name={notificationDisabled ? undefined : "notifyOnPublish"}
        checked={draft.notify.value}
        onCheckedChange={(value) => dispatch({ kind: "flag-edited", flag: "notify", value })}
        disabled={notificationDisabled}
        describedBy={NOTIFY_HELP_ID}
        icon={<Bell className="text-primary h-4 w-4" aria-hidden="true" />}
        label="Pošalji obavijest"
      />
    </>
  );
}
