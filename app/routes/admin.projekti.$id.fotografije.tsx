import { useNavigate, useNavigation, useSearchParams } from "react-router";

import { parseFormData } from "@mjackson/form-data-parser";

import { useActionToast, withActionToast } from "#app/components/ui/sonner";
import { adminUserContext } from "#app/features/auth/auth-context";
import { PhotosEditor } from "#app/features/projects/admin/components/photos-editor";
import { PhotoIntents } from "#app/features/projects/admin/project-intents";
import {
  addProjectPhotos,
  deleteProjectPhoto,
  describeProjectPhoto,
  getProjectPhotos,
  makeProjectCover,
} from "#app/features/projects/admin/project-photos.server";
import { adminProjectPhotosHref } from "#app/features/projects/project-routes";
import { requireId } from "#app/lib/id";
import { assertUnreachable, isSubmittingIntent, parseIntent } from "#app/lib/intent";
import { createActionToast, toastResult } from "#app/lib/toast";
import { MAX_UPLOAD_BYTES } from "#app/lib/upload-limits";
import { FormError } from "#app/server/form-error.server";
import {
  existingImageAltTextUpdates,
  processUploadedImages,
} from "#app/server/image-upload.server";
import { redirectWithToast } from "#app/server/toast.server";

import type { Route } from "./+types/admin.projekti.$id.fotografije";

export async function loader({ context, params }: Route.LoaderArgs) {
  context.get(adminUserContext);

  return { photos: await getProjectPhotos(params.id) };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const user = context.get(adminUserContext);
  const formData = await parseFormData(request, { maxFileSize: MAX_UPLOAD_BYTES });
  const intent = parseIntent(formData, PhotoIntents);

  try {
    switch (intent) {
      case PhotoIntents.Add: {
        await addProjectPhotos(params.id, await processUploadedImages(formData), user.id);

        return toastResult({ action: "create", description: "Fotografije su dodane." });
      }
      case PhotoIntents.Describe: {
        for (const update of existingImageAltTextUpdates(formData)) {
          await describeProjectPhoto(params.id, update);
        }

        return await redirectWithToast(
          adminProjectPhotosHref(params.id),
          createActionToast({ action: "update", description: "Opis je sačuvan." }),
        );
      }
      case PhotoIntents.MakeCover: {
        await makeProjectCover(params.id, requireId(formData.get("id")));

        return toastResult({
          action: "update",
          description: "Naslovna fotografija je promijenjena.",
        });
      }
      case PhotoIntents.Delete: {
        await deleteProjectPhoto(params.id, requireId(formData.get("id")), user.id);

        return toastResult({ action: "delete", description: "Fotografija je obrisana." });
      }
      default: {
        assertUnreachable(intent);
      }
    }
  } catch (error) {
    if (error instanceof FormError) return { error: error.message };

    throw error;
  }
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  return withActionToast(serverAction());
}

const EDIT_PARAM = "uredi";

export default function AdminProjectPhotos({
  actionData,
  loaderData,
  params,
}: Route.ComponentProps) {
  const navigation = useNavigation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pageHref = adminProjectPhotosHref(params.id);

  useActionToast(actionData);

  return (
    <PhotosEditor
      photos={loaderData.photos}
      editedId={searchParams.get(EDIT_PARAM)}
      editHref={(id) => `${pageHref}?${new URLSearchParams({ [EDIT_PARAM]: id }).toString()}`}
      onClose={() => void navigate(pageHref, { preventScrollReset: true })}
      submitting={isSubmittingIntent(navigation, PhotoIntents.Describe)}
    />
  );
}
