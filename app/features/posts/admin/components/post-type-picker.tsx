import { ChoiceCard } from "#app/components/admin/choice-card";
import { POST_TEMPLATES } from "#app/features/posts/admin/post-templates";
import {
  POST_TYPES,
  POST_TYPE_ICON,
  POST_TYPE_LABEL,
  type PostTypeValue,
} from "#app/features/posts/post-type";

/** First step of a new post: what is being published. */
export function PostTypePicker({ typeHref }: { typeHref: (type: PostTypeValue) => string }) {
  return (
    <section aria-labelledby="post-type-picker-heading" className="space-y-4">
      <h2
        id="post-type-picker-heading"
        className="font-display text-foreground text-lg font-semibold"
      >
        Šta objavljujete?
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {POST_TYPES.map((type) => (
          <ChoiceCard
            key={type}
            to={typeHref(type)}
            icon={POST_TYPE_ICON[type]}
            title={POST_TYPE_LABEL[type]}
            description={POST_TEMPLATES[type].pickerDescription}
          />
        ))}
      </ul>
    </section>
  );
}
