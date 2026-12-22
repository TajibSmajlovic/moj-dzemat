import { href, Link } from "react-router";

import { Eye, EyeOff, ImageIcon, Newspaper, Pencil, Pin, Plus, Star } from "lucide-react";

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
} from "#app/features/posts/post-highlight";
import { adminPostHref } from "#app/features/posts/post-routes";
import type { PostStatusValue } from "#app/features/posts/post-status";
import type { PostTypeValue } from "#app/features/posts/post-type";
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
};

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
        description="Obavijesti, hutbe, sergije, priče i smrtovnice prikazuju se na početnoj stranici i u arhivi. Svaka vrsta ima pripremljen početni tekst."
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
      <div className="grid gap-3 @2xl:grid-cols-2 @min-[62rem]:hidden">
        {posts.map((post) => (
          <PostMobileCard key={post.id} post={post} deleting={deletingId === post.id} />
        ))}
      </div>

      <div className="bg-card hidden overflow-hidden rounded-2xl border shadow-sm @min-[62rem]:block">
        <Table className="table-fixed">
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Objava</TableHead>
              <TableHead className="w-36">Vrsta</TableHead>
              <TableHead className="w-36">Status</TableHead>
              <TableHead className="w-32">Datum</TableHead>
              <TableHead className="w-16 text-center">Slike</TableHead>
              <TableHead className="w-60 text-right">Akcije</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {posts.map((post) => (
              <TableRow key={post.id} className={deletingId === post.id ? "opacity-50" : undefined}>
                <TableCell className="whitespace-normal">
                  <Link
                    to={adminPostHref(post.id)}
                    className="hover:text-primary font-medium text-pretty wrap-anywhere transition-colors"
                  >
                    {post.title}
                  </Link>

                  <div className="text-muted-foreground mt-0.5 truncate text-xs">/{post.slug}</div>

                  {post.featured || post.pinned ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <HighlightBadges post={post} />
                    </div>
                  ) : null}
                </TableCell>

                <TableCell>
                  <PostTypeBadge type={post.type} />
                </TableCell>

                <TableCell>
                  <PostStatusBadge status={post.status} />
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
        "border-border/70 bg-card flex min-w-0 flex-col rounded-xl border p-4 shadow-sm",
        post.pinned && "ring-primary/10 ring-1",
        deleting && "opacity-50",
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <HighlightBadges post={post} />
        <PostStatusBadge status={post.status} />
      </div>

      <Link
        to={adminPostHref(post.id)}
        className="font-display hover:text-primary mt-3 block min-w-0 text-lg leading-tight font-semibold text-pretty transition-colors"
      >
        <span className="wrap-anywhere">{post.title}</span>
      </Link>
      <p className="text-muted-foreground mt-1 truncate text-xs">/{post.slug}</p>

      <div className="my-4 flex min-w-0 flex-wrap items-center gap-2">
        <PostTypeBadge type={post.type} />
        <span className="bg-muted text-muted-foreground inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
          {formatDateShort(post.publishedAt)}
        </span>
        <span className="bg-muted text-muted-foreground inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {post.images.length}
        </span>
      </div>

      <div className="border-border/60 mt-auto border-t pt-3">
        <PostRowActions post={post} mobile />
      </div>
    </article>
  );
}

function HighlightBadges({ post: { featured, pinned } }: { post: PostRow }) {
  return (
    <>
      {featured ? (
        <span className="bg-secondary/10 text-gold-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold">
          <Star className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
          {HIGHLIGHT_LABEL.featured} {highlightPeriod(featured)}
        </span>
      ) : null}
      {pinned ? (
        <span className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold">
          <Pin className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
          {HIGHLIGHT_LABEL.pinned} {highlightPeriod(pinned)}
        </span>
      ) : null}
    </>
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
            uklonjena s javne stranice i iz admin panela. Ovu radnju nije moguće vratiti.
          </>
        }
        confirmLabel="Obriši objavu"
        iconLabel={`Obriši "${post.title}"`}
        className={actionClassName}
      />
    </div>
  );
}
