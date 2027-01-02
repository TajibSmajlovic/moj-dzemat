import { href, Link, useNavigate, useNavigation, useSearchParams } from "react-router";

import { Plus } from "lucide-react";

import { AdminPageHeader } from "#app/components/admin/admin-page-header";
import { AdminPanel } from "#app/components/admin/admin-panel";
import { AdminRow } from "#app/components/admin/admin-row";
import { EditorDialog } from "#app/components/admin/editor-dialog";
import { Field } from "#app/components/forms/field";
import { PanelForm } from "#app/components/forms/panel-form";
import { Button } from "#app/components/ui/button";
import { PERMISSIONS, permissionSchema } from "#app/features/auth/access";
import { adminUserContext } from "#app/features/auth/auth-context";
import { AccessChoices } from "#app/features/auth/components/access-choices";
import { listRoles, manageRole } from "#app/features/auth/management.server";
import { buildNoindexMeta, ROBOTS_NOINDEX_NOFOLLOW } from "#app/lib/seo";

import type { Route } from "./+types/admin.uloge";

export function meta() {
  return buildNoindexMeta("Uloge · Admin", ROBOTS_NOINDEX_NOFOLLOW);
}

export function loader({ context }: Route.LoaderArgs) {
  context.get(adminUserContext);

  return listRoles();
}

export async function action({ context, request }: Route.ActionArgs) {
  return manageRole(context.get(adminUserContext), await request.formData());
}

const choices = permissionSchema.options.map((id) => ({ id, ...PERMISSIONS[id] }));

export default function Roles({ loaderData: roles, actionData }: Route.ComponentProps) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const navigation = useNavigation();
  const close = () => void navigate(href("/admin/uloge"), { preventScrollReset: true });
  const role = roles.find((r) => r.id === params.get("id"));
  const remove = !!role && !role.users.length && params.has("obrisi");
  const members = role?.users.length ? (
    <section>
      <h2 className="mb-1 text-sm font-medium">Korisnici s ovom ulogom</h2>
      <ul>
        {role.users.map((user) => (
          <li key={user.id}>
            <Link
              className="text-primary inline-flex min-h-11 items-center text-sm wrap-anywhere hover:underline"
              to={href("/admin/korisnici") + "?id=" + user.id}
            >
              {user.email}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ) : null;

  return (
    <main className="mx-auto max-w-4xl px-3 py-6 sm:px-4 sm:py-8">
      <AdminPageHeader
        title="Uloge"
        description="Korisnik dobija sve dozvole svojih uloga."
        actions={
          <Button asChild className="min-h-11">
            <Link to="?nova">
              <Plus aria-hidden="true" />
              Nova uloga
            </Link>
          </Button>
        }
      />
      <AdminPanel>
        <ul className="divide-border divide-y">
          {roles.map((item) => (
            <AdminRow
              key={item.id}
              to={"?id=" + item.id}
              title={item.name}
              figure={<span className="text-muted-foreground">Korisnika: {item.users.length}</span>}
            >
              <p className="text-muted-foreground mt-1 text-sm">
                {item.administrator
                  ? "Puni pristup, uključujući korisnike, uloge i kontakt."
                  : item.permissions.map((key) => PERMISSIONS[key].name).join(", ")}
              </p>
            </AdminRow>
          ))}
        </ul>
      </AdminPanel>
      <EditorDialog
        compact={remove || role?.administrator}
        open={!!role || params.has("nova")}
        onClose={close}
        title={
          role?.administrator
            ? role.name
            : remove
              ? "Obrisati ulogu?"
              : role
                ? "Uredi ulogu"
                : "Nova uloga"
        }
      >
        {role?.administrator ? (
          <div className="space-y-5 overflow-y-auto p-5">
            <p className="text-sm">
              Ova uloga je zaštićena. Administratorski pristup možete dodijeliti korisniku nakon što
              postavi lozinku.
            </p>
            {members}
          </div>
        ) : (
          <PanelForm
            key={remove ? "delete" : (role?.id ?? "new")}
            onCancel={close}
            submitting={navigation.state !== "idle"}
            refusal={actionData?.error}
            submitVariant={remove ? "destructive" : "default"}
            submitLabel={remove ? "Obriši ulogu" : "Sačuvaj"}
          >
            <input name="intent" type="hidden" value={remove ? "delete" : "save"} />
            {role ? <input name="id" type="hidden" value={role.id} /> : null}
            {remove ? (
              <p className="wrap-anywhere">Uloga „{role.name}” bit će trajno obrisana.</p>
            ) : (
              <>
                <Field
                  label="Naziv uloge"
                  inputProps={{
                    name: "name",
                    id: "role-name",
                    defaultValue: role?.name,
                    required: true,
                    maxLength: 60,
                  }}
                />
                <AccessChoices
                  name="permissions"
                  legend="Dozvole"
                  choices={choices}
                  selected={role?.permissions ?? []}
                />
                {members ? (
                  <>
                    <p className="text-muted-foreground text-sm">
                      Korisnici kojima se promijene dozvole morat će se ponovo prijaviti.
                    </p>
                    {members}
                  </>
                ) : role ? (
                  <Button asChild variant="ghost" className="text-destructive min-h-11">
                    <Link to={"?id=" + role.id + "&obrisi"}>Obriši ulogu</Link>
                  </Button>
                ) : null}
              </>
            )}
          </PanelForm>
        )}
      </EditorDialog>
    </main>
  );
}
