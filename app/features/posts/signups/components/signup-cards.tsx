import { useState, type MouseEvent } from "react";
import { Link } from "react-router";

import { CheckCircle2, Link2 } from "lucide-react";

import { Button } from "#app/components/ui/button";
import {
  awaitsApproval,
  peopleLabel,
  shownName,
  withCompany,
} from "#app/features/posts/signups/signup";
import { viewHref, type SignupCard } from "#app/features/posts/signups/signup-view";
import { pageUrl, shareWithSystemMenu } from "#app/lib/share";
import { copyText } from "#app/platform/clipboard";

/** The sign-ups this browser remembers. */
export function SignupCards({
  signups,
  namesPublic,
}: {
  signups: SignupCard[];
  namesPublic: boolean;
}) {
  return (
    <ul className="divide-border/60 divide-y">
      {signups.map((signup) => (
        <li key={signup.id} className="py-3 first:pt-0 last:pb-0">
          <p className="flex items-start gap-2">
            <CheckCircle2 className="text-primary mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 wrap-anywhere">
              <span className="font-semibold">{signup.name}</span>
              <span className="text-muted-foreground">, {peopleLabel(signup.people)}</span>
            </span>
          </p>
          <p className="text-muted-foreground mt-1 pl-7 text-sm text-pretty">
            {listStatus(signup, namesPublic)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-1 pl-4">
            <Button asChild variant="ghost" className="text-primary min-h-11 px-3">
              <Link to={viewHref({ kind: "edit", id: signup.id })}>
                Izmijeni
                <span className="sr-only">: {signup.name}</span>
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="text-destructive hover:text-destructive min-h-11 px-3"
            >
              <Link to={viewHref({ kind: "cancel", id: signup.id })}>
                Otkaži
                <span className="sr-only">: {signup.name}</span>
              </Link>
            </Button>
            {signup.linkPath ? <SecretLink path={signup.linkPath} name={signup.name} /> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function listStatus(signup: SignupCard, namesPublic: boolean): string {
  if (!namesPublic) return "Ime vidi samo odbor džemata.";

  const shown = shownName(signup);

  if (shown === null) return "Niste na javnom spisku. Ime vidi samo odbor džemata.";

  const listed = withCompany(shown, signup.people);

  return awaitsApproval(signup)
    ? `Na javnom spisku zasad piše: ${listed}. Puno ime čeka odobrenje odbora.`
    : `Na javnom spisku piše: ${listed}`;
}

const LINK_TEXT = {
  idle: "Pošalji sebi link",
  copied: "Link je kopiran",
  failed: "Kopiranje nije uspjelo",
};

/** A plain link that can be kept by hand; with JavaScript it opens the share menu or copies. */
function SecretLink({ path, name }: { path: string; name: string }) {
  const [state, setState] = useState<keyof typeof LINK_TEXT>("idle");

  const share = async (event: MouseEvent) => {
    event.preventDefault();
    const url = pageUrl(path);

    if (await shareWithSystemMenu(url)) return;

    await copyText(url)
      .then(() => setState("copied"))
      .catch(() => setState("failed"));
  };

  return (
    <Button asChild variant="ghost" className="text-primary min-h-11 px-3">
      <a href={path} onClick={(event) => void share(event)}>
        <Link2 className="size-4" aria-hidden="true" />
        <span aria-live="polite">{LINK_TEXT[state]}</span>
        <span className="sr-only">: {name}</span>
      </a>
    </Button>
  );
}
