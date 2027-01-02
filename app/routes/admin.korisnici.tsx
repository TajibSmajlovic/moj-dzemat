import { href, Link, useNavigate, useNavigation, useSearchParams } from "react-router";

import { UserPlus } from "lucide-react";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { AdminPanel } from "#app/components/admin/admin-panel";
import { AdminRow } from "#app/components/admin/admin-row";
import { EditorDialog } from "#app/components/admin/editor-dialog";
import { Field } from "#app/components/forms/field";
import { PanelForm } from "#app/components/forms/panel-form";
import { PasswordField } from "#app/components/forms/password-field";
import { Badge } from "#app/components/ui/badge";
import { Button } from "#app/components/ui/button";
import { PERMISSIONS } from "#app/features/auth/access";
import { adminUserContext } from "#app/features/auth/auth-context";
import { PASSWORD_RESET_TOKEN_TTL_LABEL } from "#app/features/auth/auth-policy";
import { AccessChoices } from "#app/features/auth/components/access-choices";
import { listUsers, manageUser } from "#app/features/auth/management.server";
import { buildNoindexMeta, ROBOTS_NOINDEX_NOFOLLOW } from "#app/lib/seo";

import type { Route } from "./+types/admin.korisnici";

export function meta() {
  return buildNoindexMeta("Korisnici · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export function loader({ context }: Route.LoaderArgs) {
  context.get(adminUserContext);

  return listUsers();
}

export async function action({ context, request }: Route.ActionArgs) {
  return manageUser(context.get(adminUserContext), await request.formData());
}

const actions = {
  invite: "Pozovi korisnika",
  assign: "Uredi uloge",
  promote: "Dodijeli administratorski pristup",
  demote: "Ukloni administratorski pristup",
  disable: "Onemogući pristup",
  restore: "Omogući pristup",
  resend: "Ponovi poziv",
};

type User = Route.ComponentProps["loaderData"]["users"][number];

function operation(user: User, requested: string | null): keyof typeof actions {
  if (user.disabled) return "restore";
  if (requested === "disable") return "disable";
  if (requested === "resend" && !user.activated) return "resend";
  if (requested === "promote" && user.activated && !user.administrator) return "promote";

  return user.administrator ? "demote" : "assign";
}

export default function Users({ loaderData: { users, roles }, actionData }: Route.ComponentProps) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const navigation = useNavigation();
  const close = () => void navigate(href("/admin/korisnici"), { preventScrollReset: true });
  const selected = users.find((user) => user.id === params.get("id"));
  const mode = selected ? operation(selected, params.get("radnja")) : "invite";
  const assign = ["invite", "assign", "demote", "restore"].includes(mode);
  const choices = roles.map((role) => ({
    ...role,
    description: role.permissions.map((key) => PERMISSIONS[key].name).join(", "),
  }));
  const submitting = navigation.state !== "idle";

  return (
    <main className="mx-auto max-w-4xl px-3 py-6 sm:px-4 sm:py-8">
      <AdminPageHeader
        title="Korisnici"
        actions={
          <Button asChild className="min-h-11">
            <Link to="?poziv">
              <UserPlus aria-hidden="true" />
              {actions.invite}
            </Link>
          </Button>
        }
      />
      <AdminPanel>
        <ul className="divide-border divide-y">
          {users.map((user) => (
            <AdminRow
              key={user.id}
              title={user.email}
              to={"?id=" + user.id}
              status={
                <Badge
                  className={
                    user.disabled
                      ? "bg-muted text-muted-foreground"
                      : user.activated
                        ? "bg-primary/10 text-primary"
                        : "bg-secondary/15 text-foreground"
                  }
                >
                  {user.disabled ? "Onemogućen" : user.activated ? "Aktivan" : "Pozvan"}
                </Badge>
              }
            >
              <p className="text-muted-foreground mt-1 text-sm wrap-anywhere">
                {[user.name, ...user.roles.map((role) => role.name)].filter(Boolean).join(" · ")}
              </p>
            </AdminRow>
          ))}
        </ul>
      </AdminPanel>
      <EditorDialog
        compact={!assign && mode !== "promote"}
        open={!!selected || params.has("poziv")}
        onClose={close}
        title={mode === "demote" ? "Administratorski pristup" : actions[mode]}
        description={selected?.email}
      >
        <PanelForm
          key={mode + selected?.id}
          onCancel={close}
          submitting={submitting}
          refusal={actionData?.error}
          submitVariant={mode === "disable" || mode === "demote" ? "destructive" : "default"}
          submitLabel={
            mode === "assign" ? "Sačuvaj" : mode === "invite" ? "Pošalji poziv" : actions[mode]
          }
        >
          <input type="hidden" name="intent" value={mode} />
          {selected ? (
            <input type="hidden" name="id" value={selected.id} />
          ) : (
            <Field
              label="E-mail"
              inputProps={{
                id: "email",
                name: "email",
                type: "email",
                autoComplete: "off",
                required: true,
                maxLength: 254,
              }}
            />
          )}
          {mode === "demote" ? (
            <p className="text-sm">
              Administrator ima puni pristup. Ako ga želite ukloniti, odaberite nove uloge.
            </p>
          ) : null}
          {assign ? (
            roles.length ? (
              <AccessChoices
                name="roles"
                legend="Uloge"
                choices={choices}
                selected={selected?.roles.map((r) => r.id) ?? []}
              />
            ) : (
              <Link className="text-primary underline" to={href("/admin/uloge")}>
                Prvo dodajte ulogu.
              </Link>
            )
          ) : null}
          {mode === "invite" || mode === "resend" ? (
            <p className="text-muted-foreground text-sm">
              Link za postavljanje lozinke vrijedi {PASSWORD_RESET_TOKEN_TTL_LABEL}. Nakon isteka
              korisnik može zatražiti novi link na stranici za prijavu.
            </p>
          ) : null}
          {mode === "disable" ? (
            <p className="text-sm">
              Korisnik će biti odjavljen i sve uloge će biti uklonjene. Njegove objave ostaju
              sačuvane.
            </p>
          ) : null}
          {mode === "promote" ? (
            <>
              <p className="text-sm">
                Administrator može uređivati sve sadržaje, kontakte i račune za uplatu te dodavati
                druge administratore.
              </p>
              <PasswordField
                label="Vaša lozinka"
                inputProps={{
                  id: "password",
                  name: "password",
                  autoComplete: "current-password",
                  required: true,
                }}
              />
            </>
          ) : null}
          {mode === "assign" || mode === "demote" ? (
            <>
              <p className="text-muted-foreground text-sm">
                Promjena dozvola odjavljuje korisnika i poništava prethodne linkove za lozinku.
                {selected?.activated ? null : " Nakon promjene pošaljite novi poziv."}
              </p>
              <div className="flex flex-col items-start gap-1 border-t pt-3">
                {selected?.activated ? (
                  mode === "assign" ? (
                    <Button asChild variant="ghost" className="min-h-11 whitespace-normal">
                      <Link to={"?id=" + selected.id + "&radnja=promote"}>{actions.promote}</Link>
                    </Button>
                  ) : null
                ) : (
                  <Button asChild variant="ghost" className="min-h-11">
                    <Link to={"?id=" + selected?.id + "&radnja=resend"}>{actions.resend}</Link>
                  </Button>
                )}
                <Button asChild variant="ghost" className="text-destructive min-h-11">
                  <Link to={"?id=" + selected?.id + "&radnja=disable"}>{actions.disable}</Link>
                </Button>
              </div>
            </>
          ) : null}
        </PanelForm>
      </EditorDialog>
    </main>
  );
}
