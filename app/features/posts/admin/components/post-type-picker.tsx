import { Link } from "react-router";

import { ChevronRight } from "lucide-react";

import { POST_TEMPLATES } from "#app/features/posts/admin/post-templates";
import {
  POST_TYPES,
  POST_TYPE_ICON,
  POST_TYPE_LABEL,
  type PostTypeValue,
} from "#app/features/posts/post-type";

/**
   First step of a new post: what is being published. Plain links, so the
   choice works before JavaScript loads.
 */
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
        {POST_TYPES.map((type) => {
          const Icon = POST_TYPE_ICON[type];

          return (
            <li key={type}>
              <Link
                to={typeHref(type)}
                className="border-border bg-card hover:border-primary/50 hover:bg-primary/5 focus-visible:border-ring focus-visible:ring-ring/50 group flex h-full items-center gap-4 rounded-2xl border p-4 shadow-sm transition-colors outline-none focus-visible:ring-[3px]"
              >
                <span className="bg-primary/10 text-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-foreground block font-semibold">
                    {POST_TYPE_LABEL[type]}
                  </span>
                  <span className="text-muted-foreground block text-sm">
                    {POST_TEMPLATES[type].pickerDescription}
                  </span>
                </span>
                <ChevronRight
                  className="text-muted-foreground group-hover:text-primary h-5 w-5 shrink-0"
                  aria-hidden="true"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
