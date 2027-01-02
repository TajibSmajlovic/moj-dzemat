import type { ReactNode } from "react";
import { Form, Link, useFetcher, useSubmit } from "react-router";

import { Link2, Link2Off, Newspaper, Plus, Search, TriangleAlert } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { IconActionButton } from "#app/components/admin/icon-action-button";
import { EmptyState } from "#app/components/empty-state";
import { Badge } from "#app/components/ui/badge";
import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { Input } from "#app/components/ui/input";
import { ProjectPostIntents } from "#app/features/projects/admin/project-intents";
import { formatDateShort } from "#app/lib/date";

type ListedPost = {
  id: string;
  title: string;
  /** Posts are another feature, so the route draws their type and names their photo. */
  typeBadge: ReactNode;
  thumbnailSrc: string | null;
  isPublished: boolean;
  publishedAt: Date;
  postHref: string;
};

type LinkedPost = ListedPost & {
  hasTypedAccount: boolean;
  /** A sergija, which shows the payment details of its project. */
  isAppeal: boolean;
};
type FoundPost = ListedPost & { otherProject: string | null };

/** Opens the list of posts to link; its value narrows that list. */
export const POST_SEARCH_PARAM = "trazi";

type LinkedPostsProps = { posts: LinkedPost[]; newPostHref: string | null; linkHref: string };

export function LinkedPosts({ posts, newPostHref, linkHref }: LinkedPostsProps) {
  return (
    <section aria-labelledby="linked-posts-heading">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="linked-posts-heading" className="font-display text-xl font-semibold">
          Novosti
          {posts.length > 0 ? (
            <span className="text-muted-foreground ml-2 font-sans text-sm font-normal">
              {posts.length}
            </span>
          ) : null}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="min-h-11">
            <Link to={linkHref} preventScrollReset>
              <Link2 className="h-4 w-4" aria-hidden="true" />
              Poveži postojeću
            </Link>
          </Button>
          {newPostHref ? (
            <Button asChild className="min-h-11">
              <Link to={newPostHref}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Nova objava
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      {posts.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          heading="Još nema novosti"
          description="Objave i sergije povezane s projektom prikazuju se na njegovoj stranici."
        />
      ) : (
        <AdminPanel>
          <ul className="divide-border divide-y" aria-label="Povezane objave">
            {posts.map((post) => (
              <li key={post.id} className="space-y-2 p-3 sm:p-4">
                <PostRow post={post}>
                  <UnlinkButton post={post} />
                </PostRow>
                {post.hasTypedAccount ? (
                  <p className="text-destructive flex items-start gap-2 text-xs">
                    <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />U
                    tekstu ove sergije je ručno upisan račun. Provjerite da li je još ispravan ili
                    ga uklonite, jer se trenutni podaci prikazuju sami.
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </AdminPanel>
      )}
    </section>
  );
}

/** The newest posts come first, so the one to link is often there before any typing. */
export function PostSearch({
  action,
  query,
  results,
}: {
  action: string;
  query: string;
  results: FoundPost[];
}) {
  const submit = useSubmit();

  // Keep the search box still as results change the height of the list.
  return (
    <div className="flex min-h-0 flex-1 flex-col sm:h-144 sm:max-h-full">
      <Form
        role="search"
        action={action}
        replace
        preventScrollReset
        className="relative p-4"
        onChange={(event) =>
          void submit(event.currentTarget, { replace: true, preventScrollReset: true })
        }
      >
        <Search
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-7 h-4 w-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <Input
          type="search"
          name={POST_SEARCH_PARAM}
          defaultValue={query}
          autoComplete="off"
          aria-label="Naslov objave"
          placeholder="Pretraži po naslovu…"
          className="min-h-11 pl-9"
        />
      </Form>

      <div className="border-border flex-1 overflow-y-auto border-t">
        <p role="status" className="text-muted-foreground px-4 pt-4 pb-1 text-xs font-medium">
          {results.length === 0
            ? query
              ? "Nema drugih objava s tim naslovom."
              : "Nema objava za povezivanje."
            : query
              ? "Pronađene objave"
              : "Najnovije objave"}
        </p>
        <ul className="divide-border divide-y" aria-label="Objave za povezivanje">
          {results.map((post) => (
            <li key={post.id} className="px-4 py-3">
              <PostRow
                post={post}
                note={post.otherProject ? `U projektu "${post.otherProject}"` : null}
              >
                <LinkButton post={post} />
              </PostRow>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PostRow({
  post,
  note = null,
  children,
}: {
  post: ListedPost;
  note?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 sm:gap-4">
      {post.thumbnailSrc ? (
        <img
          src={post.thumbnailSrc}
          alt=""
          loading="lazy"
          className="bg-muted h-12 w-16 shrink-0 rounded-md object-cover"
        />
      ) : (
        <span className="bg-muted text-muted-foreground flex h-12 w-16 shrink-0 items-center justify-center rounded-md">
          <Newspaper className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <Link
          to={post.postHref}
          className="hover:text-primary line-clamp-2 font-medium wrap-anywhere transition-colors"
        >
          {post.title}
        </Link>
        <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {post.typeBadge}
          <span>{formatDateShort(post.publishedAt)}</span>
          {post.isPublished ? null : (
            <Badge className="bg-muted text-muted-foreground">Nije objavljeno</Badge>
          )}
          {note ? <span>{note}</span> : null}
        </div>
      </div>
      {children}
    </div>
  );
}

/** Asks first: the change shows on public pages, away from the editor's eyes. */
function UnlinkButton({ post }: { post: LinkedPost }) {
  const fetcher = useFetcher();

  return (
    <ConfirmAction
      title="Ukloniti vezu s projektom?"
      description={
        <>
          Objava <strong className="text-foreground">"{post.title}"</strong> ostaje, ali nestaje iz
          novosti projekta, a njene slike iz galerije.
          {post.isAppeal ? " Uz ovu sergiju više se neće prikazivati podaci za uplatu." : null}{" "}
          Možete je ponovo povezati.
        </>
      }
      confirmLabel="Ukloni vezu"
      onConfirm={() =>
        void fetcher.submit({ intent: ProjectPostIntents.Unlink, id: post.id }, { method: "post" })
      }
    >
      <IconActionButton
        label={`Ukloni vezu s "${post.title}"`}
        className="size-11"
        disabled={fetcher.state !== "idle"}
      >
        <Link2Off className="h-4 w-4" aria-hidden="true" />
      </IconActionButton>
    </ConfirmAction>
  );
}

function LinkButton({ post }: { post: FoundPost }) {
  const fetcher = useFetcher();
  const link = () =>
    void fetcher.submit({ intent: ProjectPostIntents.Link, id: post.id }, { method: "post" });
  const button = (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={fetcher.state !== "idle"}
      aria-label={`Poveži "${post.title}"`}
      onClick={post.otherProject ? undefined : link}
    >
      Poveži
    </Button>
  );

  if (!post.otherProject) return button;

  return (
    <ConfirmAction
      title="Premjestiti objavu?"
      description={`Objava je već u projektu "${post.otherProject}". Objava može pripadati samo jednom projektu, pa će nestati s te stranice.`}
      confirmLabel="Premjesti objavu"
      onConfirm={link}
    >
      {button}
    </ConfirmAction>
  );
}
