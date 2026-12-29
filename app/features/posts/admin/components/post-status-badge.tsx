import { EyeOff } from "lucide-react";

import { VisibilityNote } from "#app/components/admin/visibility-note";
import { Badge } from "#app/components/ui/badge";
import { POST_STATUS_LABEL, type PostStatusValue } from "#app/features/posts/post-status";

/** Most posts are published, so only the ones visitors cannot see get a badge. */
export function PostStatusBadge({ status }: { status: PostStatusValue }) {
  if (status === "published") return <VisibilityNote visibility="published" />;

  return (
    <Badge className="bg-muted text-muted-foreground ring-border ring-1 ring-inset">
      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
      {POST_STATUS_LABEL[status]}
    </Badge>
  );
}
