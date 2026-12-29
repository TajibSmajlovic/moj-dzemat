import { href, Link } from "react-router";

import {
  Eye,
  EyeOff,
  ImageIcon,
  Newspaper,
  Pencil,
  Pin,
  Plus,
  Star,
  type LucideIcon,
} from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { DeleteRecordButton } from "#app/components/admin/delete-record-button";
import { IconActionButton } from "#app/components/admin/icon-action-button";
import { PaginationControls } from "#app/components/admin/pagination-controls";
import { EmptyState } from "#app/components/empty-state";
import { Button } from "#app/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "#app/components/ui/table";
import { HighlightButton } from "#app/features/posts/admin/components/highlight-button";
import { PostStatusBadge } from "#app/features/posts/admin/components/post-status-badge";
import { PostVisibility } from "#app/features/posts/admin/components/post-visibility";
import { PostAdminIntents } from "#app/features/posts/admin/post-intents";
import { PostTypeBadge } from "#app/features/posts/components/post-type-badge";
import {
  HIGHLIGHT_KINDS,
  HIGHLIGHT_LABEL,
  highlightPeriod,
  type Highlight,
  type HighlightKind,
} from "#app/features/posts/post-highlight";
import { adminPostHref, adminRecordHref } from "#app/features/posts/post-routes";
import type { PostStatusValue } from "#app/features/posts/post-status";
import type { PostTypeValue } from "#app/features/posts/post-type";
import { peopleLabel } from "#app/features/posts/signups/signup";
import { cn } from "#app/lib/cn";
import { formatDateShort } from "#app/lib/date";
import type { PaginationState } from "#app/lib/pagination";

type PostRow = {
  id: string;
  slug: string;
  title: string;
  type: PostTypeValue;
  status: PostStatusValue;
  /** Publishing it now would notify subscribers. */
  notifiesOnPublish: boolean;
  publishedAt: Date;
  featured: Highlight | null;
  pinned: Highlight | null;
  images: { id: string }[];
  /** People coming to the event. */
  signedUp: number;
};

const HIGHLIGHT_ICON = {
  featured: { icon: Star, className: "text-secondary" },
  pinned: { icon: Pin, className: "text-primary" },
} as const satisfies Record<HighlightKind, { icon: LucideIcon; className: string }>;

/** The same size as the status badge beside it. */
const LIST_TYPE_BADGE = "px-2.5 text-xs font-semibold";

type Props = {
  posts: PostRow[];
  pagination: PaginationState;
  deletingId: string | null;
  getPageHref: (page: number) => string;
};

export function PostsAdminTable({ posts, pagination, deletingId, getPageHref }: Props) {
  if (posts.length === 0) {
    return (
      <EmptyState
        icon={Newspaper}
        heading="Još nema objava"
        description="Događaji, obavijesti, hutbe, sergije, priče i smrtovnice prikazuju se na početnoj stranici i u arhivi. Svaka vrsta ima pripremljen početni tekst."
        action={
          <Button asChild size="lg">
            <Link to={href("/admin/objave/nova")}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              Nova objava
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <AdminPanel className="@container overflow-visible rounded-none border-0 bg-transparent shadow-none">
      <div className="@admin-table:hidden grid gap-3 @2xl:grid-cols-2">
        {posts.map((post) => (
          <PostMobileCard key={post.id} post={post} deleting={deletingId === post.id} />
        ))}
      </div>

      <div className="bg-card @admin-table:block hidden overflow-hidden rounded-2xl border shadow-sm">
        <Table className="table-fixed">
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Objava</TableHead>
              <TableHead className="w-31">Vrsta</TableHead>
              <TableHead className="w-33">Status</TableHead>
              <TableHead className="w-44">Isticanje</TableHead>
              <TableHead className="w-23">Datum</TableHead>
              <TableHead className="w-12 text-center">Slike</TableHead>
              <TableHead className="w-48 text-right">Akcije</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {posts.map((post) => (
              // Room for two lines in every row, so a long title or two highlights keep the rows even.
              <TableRow
                key={post.id}
                className={cn("h-15", deletingId === post.id && "opacity-50")}
              >
                <TableCell className="whitespace-normal">
                  <Link
                    to={adminRecordHref(post)}
                    title={post.title}
                    className="hover:text-primary line-clamp-2 font-medium text-pretty wrap-anywhere transition-colors"
                  >
                    {post.title}
                  </Link>
                </TableCell>

                <TableCell>
                  <PostTypeBadge type={post.type} className={LIST_TYPE_BADGE} />
                </TableCell>

                <TableCell>
                  <PostStatusBadge status={post.status} />
                </TableCell>

                <TableCell>
                  {isHighlighted(post) ? (
                    <PostHighlights post={post} className="flex-col" />
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>

                <TableCell className="text-muted-foreground text-sm">
                  {formatDateShort(post.publishedAt)}
                </TableCell>

                <TableCell className="text-center text-sm">{post.images.length}</TableCell>

                <TableCell>
                  <PostRowActions post={post} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <PaginationControls
        page={pagination.page}
        totalPages={pagination.totalPages}
        summary={`Prikaz ${pagination.rangeStart}-${pagination.rangeEnd} od ${pagination.totalItems} objava`}
        previousHref={getPageHref(pagination.page - 1)}
        nextHref={getPageHref(pagination.page + 1)}
        ariaLabel="Paginacija objava"
      />
    </AdminPanel>
  );
}

function PostMobileCard({ post, deleting }: { post: PostRow; deleting: boolean }) {
  return (
    <article
      className={cn(
        "border-border/70 bg-card flex min-w-0 flex-col rounded-2xl border p-4 shadow-sm",
        post.pinned && "ring-primary/10 ring-1",
        deleting && "opacity-50",
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <PostTypeBadge type={post.type} className={LIST_TYPE_BADGE} />
        <PostStatusBadge status={post.status} />
      </div>

      <Link
        to={adminRecordHref(post)}
        className="font-display hover:text-primary mt-3 block min-w-0 text-lg leading-tight font-semibold text-pretty transition-colors"
      >
        <span className="wrap-anywhere">{post.title}</span>
      </Link>
      <p className="text-muted-foreground mt-1 truncate text-xs">/{post.slug}</p>

      {isHighlighted(post) ? <PostHighlights post={post} className="mt-1.5 flex-wrap" /> : null}

      <p className="text-muted-foreground mt-3 mb-4 flex items-center gap-3 text-xs">
        {formatDateShort(post.publishedAt)}
        <span className="inline-flex items-center gap-1">
          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only">Broj slika:</span>
          {post.images.length}
        </span>
      </p>

      <div className="border-border/60 mt-auto border-t pt-3">
        <PostRowActions post={post} mobile />
      </div>
    </article>
  );
}

function isHighlighted(post: PostRow): boolean {
  return post.featured !== null || post.pinned !== null;
}

/** Plain text, so the type and status badges stay the only pills in a row. */
function PostHighlights({ post, className }: { post: PostRow; className: string }) {
  return (
    <p className={cn("text-foreground/80 flex gap-x-3 gap-y-1 text-xs font-medium", className)}>
      {HIGHLIGHT_KINDS.map((kind) => {
        const highlight = post[kind];
        const { icon: Icon, className } = HIGHLIGHT_ICON[kind];

        return highlight ? (
          <span key={kind} className="inline-flex items-center gap-1 whitespace-nowrap">
            <Icon
              className={cn("h-3.5 w-3.5 shrink-0 fill-current", className)}
              aria-hidden="true"
            />
            {HIGHLIGHT_LABEL[kind]}
            {highlight.lastDay ? ` ${highlightPeriod(highlight)}` : null}
          </span>
        ) : null;
      })}
    </p>
  );
}

function PostRowActions({ post, mobile = false }: { post: PostRow; mobile?: boolean }) {
  const actionClassName = mobile ? "size-10 rounded-full" : undefined;
  const published = post.status === "published";
  const VisibilityIcon = published ? Eye : EyeOff;

  return (
    <div
      className={
        mobile
          ? "grid w-full grid-cols-5 place-items-center gap-2"
          : "flex items-center justify-end gap-1"
      }
    >
      {HIGHLIGHT_KINDS.map((kind) => (
        <HighlightButton
          key={kind}
          kind={kind}
          post={post}
          active={post[kind] !== null}
          className={actionClassName}
        />
      ))}

      <PostVisibility post={post}>
        <IconActionButton
          label={published ? "Sakrij objavu" : "Objavi"}
          tone="primary"
          active={published}
          className={actionClassName}
        >
          <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
        </IconActionButton>
      </PostVisibility>

      <IconActionButton label="Uredi" tone="primary" className={actionClassName} asChild>
        <Link to={adminPostHref(post.id)}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </Link>
      </IconActionButton>

      <DeleteRecordButton
        id={post.id}
        formIdPrefix={mobile ? "delete-post-card" : "delete-post"}
        intent={PostAdminIntents.Delete}
        title="Obrisati objavu?"
        description={
          <>
            Objava <strong className="text-foreground">"{post.title}"</strong> bit će trajno
            uklonjena s javne stranice i iz admin panela
            {post.signedUp ? `, zajedno s prijavama (${peopleLabel(post.signedUp)})` : null}. Ovu
            radnju nije moguće vratiti.
          </>
        }
        confirmLabel="Obriši objavu"
        iconLabel={`Obriši "${post.title}"`}
        className={actionClassName}
      />
    </div>
  );
}
