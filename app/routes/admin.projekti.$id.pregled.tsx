import { ProjectPage } from "#app/components/layout/project-page";
import { adminUserContext } from "#app/features/auth/auth-context";
import { publicBankAccount } from "#app/features/contact/contact";
import { getCommunityInfo } from "#app/features/contact/contact.server";
import { getProjectPosts } from "#app/features/posts/public-posts.server";
import { getProjectPreview } from "#app/features/projects/public-projects.server";
import { invariantResponse } from "#app/lib/invariant";

import type { Route } from "./+types/admin.projekti.$id.pregled";

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  const communityAccount = publicBankAccount(await getCommunityInfo());
  const [project, posts] = await Promise.all([
    getProjectPreview(params.id, communityAccount),
    getProjectPosts(params.id),
  ]);

  invariantResponse(project, "Projekat nije pronađen.", { status: 404 });

  return { project, posts };
}

export default function AdminProjectPreview({ loaderData }: Route.ComponentProps) {
  return (
    <section aria-label="Pregled stranice projekta" className="mx-auto max-w-3xl">
      <p className="text-muted-foreground mb-6 text-sm">
        Ovako posjetioci vide sačuvanu verziju kad je projekat objavljen.
      </p>
      <ProjectPage {...loaderData} />
    </section>
  );
}
