import { useOwnField } from "#app/components/forms/use-own-field";
import {
  ListedAsField,
  type SignupFields,
} from "#app/features/posts/signups/components/listed-as-field";

/**
   Whether the visitor is on the public list and how it names them. Plain
   inputs and CSS, so the choice also works before the page has loaded.
 */
export function PublicListField({ fields }: { fields: SignupFields }) {
  const onPublicList = useOwnField(fields.onPublicList);
  const listedAs = useOwnField(fields.listedAs);
  const descriptionId = `${onPublicList.id}-description`;
  const errors = onPublicList.errors ?? listedAs.errors;

  return (
    <div className="group/list min-w-0">
      <div className="flex items-start gap-3">
        <input
          id={onPublicList.id}
          type="checkbox"
          name={onPublicList.name}
          value="on"
          defaultChecked={onPublicList.initialValue === "on"}
          aria-describedby={descriptionId}
          className="accent-primary focus-visible:ring-ring mt-0.5 size-5 shrink-0 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        />
        <div className="min-w-0">
          <label
            htmlFor={onPublicList.id}
            className="-my-2.5 block cursor-pointer py-2.5 text-sm font-medium"
          >
            Stavite me na javni spisak
          </label>
          <p id={descriptionId} className="text-muted-foreground mt-1 text-xs leading-5">
            Spisak vidi svako ko otvori ovu stranicu.
          </p>
        </div>
      </div>
      {errors?.length ? <p className="text-destructive mt-1 text-xs">{errors[0]}</p> : null}

      <div className="mt-2 hidden pl-8 group-has-[input[type=checkbox]:checked]/list:block">
        <ListedAsField fields={fields} />
        <p className="text-muted-foreground mt-1 text-xs leading-5">
          Puno ime prvo odobri odbor. Dotad pišu inicijali.
        </p>
      </div>
    </div>
  );
}
