import { Form, Link, useFetcher } from "react-router";

import { Link2, Link2Off, Search, TriangleAlert } from "lucide-react";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { Badge } from "#app/components/ui/badge";
import { Button } from "#app/components/ui/button";
import { ConfirmAction } from "#app/components/ui/confirm-action";
import { Input } from "#app/components/ui/input";
import { useFetcherToast } from "#app/components/ui/sonner";
import { ProjectPostIntents } from "#app/features/projects/admin/project-intents";
import { formatDateShort } from "#app/lib/date";
import { IntentInput } from "#app/lib/intent";

type ListedPost = {
  id: string;
  title: string;
  typeLabel: string;
  isPublished: boolean;
  publishedAt: Date;
  editHref: string;
};

export type LinkedPost = ListedPost & { hasTypedAccount: boolean };
export type FoundPost = ListedPost & { otherProject: string | null };

export const POST_SEARCH_PARAM = "trazi";

export function LinkedPosts({ posts }: { posts: LinkedPost[] }) {
  if (posts.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Još nema povezanih objava. Dodajte novost ili povežite postojeću objavu.
      </p>
    );
  }

  return (
    <AdminPanel>
      <ul className="divide-border divide-y" aria-label="Povezane objave">
        {posts.map((post) => (
          <li key={post.id} className="space-y-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <PostSummary post={post} />
              <PostLinkButton post={post} intent={ProjectPostIntents.Unlink} />
            </div>
            {post.hasTypedAccount ? (
              <p className="text-destructive flex items-start gap-2 text-xs">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />U tekstu
                ove sergije je ručno upisan račun. Provjerite da li je još ispravan ili ga uklonite,
                jer se trenutni podaci prikazuju sami.
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </AdminPanel>
  );
}

export function PostSearch({
  action,
  query,
  results,
}: {
  action: string;
  query: string;
  results: FoundPost[];
}) {
  return (
    <section aria-labelledby="link-post-heading" className="space-y-4">
      <h2 id="link-post-heading" className="font-display text-lg font-semibold">
        Poveži postojeću objavu
      </h2>
      <Form role="search" action={action} preventScrollReset className="flex gap-2">
        <Input
          type="search"
          name={POST_SEARCH_PARAM}
          defaultValue={query}
          aria-label="Naslov objave"
          placeholder="Upišite dio naslova…"
          className="min-h-11"
        />
        <Button type="submit" variant="outline" className="min-h-11 gap-2">
          <Search className="h-4 w-4" aria-hidden="true" />
          Traži
        </Button>
      </Form>

      {query && results.length === 0 ? (
        <p role="status" className="text-muted-foreground text-sm">
          Nema drugih objava s tim naslovom.
        </p>
      ) : null}

      {results.length > 0 ? (
        <AdminPanel>
          <ul className="divide-border divide-y" aria-label="Pronađene objave">
            {results.map((post) => (
              <li key={post.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <PostSummary post={post} />
                <PostLinkButton
                  post={post}
                  intent={ProjectPostIntents.Link}
                  otherProject={post.otherProject}
                />
              </li>
            ))}
          </ul>
        </AdminPanel>
      ) : null}
    </section>
  );
}

function PostSummary({ post }: { post: ListedPost }) {
  return (
    <div className="min-w-0 flex-1 basis-56">
      <Link
        to={post.editHref}
        className="hover:text-primary font-medium wrap-anywhere transition-colors"
      >
        {post.title}
      </Link>
      <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-xs">
        {post.typeLabel} · {formatDateShort(post.publishedAt)}
        {post.isPublished ? null : (
          <Badge className="bg-muted text-muted-foreground">Nije objavljeno</Badge>
        )}
      </p>
    </div>
  );
}

function PostLinkButton({
  post,
  intent,
  otherProject = null,
}: {
  post: ListedPost;
  intent: (typeof ProjectPostIntents)[keyof typeof ProjectPostIntents];
  otherProject?: string | null;
}) {
  const fetcher = useFetcher();
  const linking = intent === ProjectPostIntents.Link;
  const Icon = linking ? Link2 : Link2Off;

  useFetcherToast(fetcher);

  const button = (
    <Button
      type={otherProject ? "button" : "submit"}
      variant="outline"
      className="min-h-11 gap-2"
      disabled={fetcher.state !== "idle"}
      aria-label={linking ? `Poveži "${post.title}"` : `Ukloni vezu s "${post.title}"`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {linking ? "Poveži" : "Ukloni vezu"}
    </Button>
  );

  if (otherProject) {
    return (
      <ConfirmAction
        title="Premjestiti objavu?"
        description={`Objava je već u projektu "${otherProject}". Objava može pripadati samo jednom projektu, pa će nestati s te stranice.`}
        confirmLabel="Premjesti objavu"
        onConfirm={() => void fetcher.submit({ intent, id: post.id }, { method: "post" })}
      >
        {button}
      </ConfirmAction>
    );
  }

  return (
    <fetcher.Form method="post">
      <IntentInput intent={intent} />
      <input type="hidden" name="id" value={post.id} />
      {button}
    </fetcher.Form>
  );
}
