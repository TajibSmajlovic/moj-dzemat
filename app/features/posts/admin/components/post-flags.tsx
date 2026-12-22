import { useState, type Dispatch, type ReactNode } from "react";

import { Bell, Eye, Pin, Star } from "lucide-react";

import { Checkbox } from "#app/components/ui/checkbox";
import type { PostDraft, PostDraftAction } from "#app/features/posts/admin/post-draft";
import type { PostStatusValue } from "#app/features/posts/post-status";

type SavedFlags = {
  status: PostStatusValue;
  featured: boolean;
  pinned: boolean;
  notifyOnPublish: boolean;
};

type PostFlagsProps = {
  post: SavedFlags | undefined;
  draft: PostDraft;
  dispatch: Dispatch<PostDraftAction>;
  webPushEnabled: boolean;
  notificationDecisionRecorded: boolean;
};

export function PostFlags({
  post,
  draft,
  dispatch,
  webPushEnabled,
  notificationDecisionRecorded,
}: PostFlagsProps) {
  const [featured, setFeatured] = useState(post?.featured ?? false);
  const [pinned, setPinned] = useState(post?.pinned ?? false);

  return (
    <div className="space-y-3 pt-1">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-x-4 gap-y-1">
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
        <FlagToggle
          id="post-featured"
          name="featured"
          checked={featured}
          onCheckedChange={setFeatured}
          icon={<Star className="text-secondary h-4 w-4" aria-hidden="true" />}
          label="Istaknuto"
        />
        <FlagToggle
          id="post-pinned"
          name="pinned"
          checked={pinned}
          onCheckedChange={setPinned}
          icon={<Pin className="text-primary h-4 w-4" aria-hidden="true" />}
          label="Na vrhu"
        />
      </div>

      {featured && pinned && (
        <p role="status" className="text-primary text-sm font-medium">
          Objava će imati obje oznake. Među objavama na vrhu novije se prikazuju prve.
        </p>
      )}
      <p id={NOTIFY_HELP_ID} className="text-muted-foreground text-xs">
        {webPushEnabled
          ? "Obavijest se šalje samo pri prvoj objavi."
          : "Slanje obavijesti nije uključeno."}
      </p>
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
}: PostFlagsProps) {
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

type FlagToggleProps = {
  id: string;
  name?: string;
  icon: ReactNode;
  label: string;
  disabled?: boolean;
  describedBy?: string;
} & (
  | { defaultChecked: boolean; checked?: never; onCheckedChange?: never }
  | { checked: boolean; onCheckedChange: (checked: boolean) => void; defaultChecked?: never }
);

function FlagToggle({
  id,
  name,
  icon,
  label,
  disabled,
  describedBy,
  ...checkedState
}: FlagToggleProps) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium has-disabled:cursor-not-allowed has-disabled:opacity-70"
    >
      <Checkbox
        id={id}
        name={name}
        {...("checked" in checkedState && checkedState.onCheckedChange
          ? {
              checked: checkedState.checked,
              onCheckedChange: (value) => checkedState.onCheckedChange(value === true),
            }
          : { defaultChecked: checkedState.defaultChecked })}
        disabled={disabled}
        aria-describedby={describedBy}
      />
      {icon}
      <span className="text-nowrap">{label}</span>
    </label>
  );
}
