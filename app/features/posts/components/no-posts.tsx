import type { ReactNode } from "react";

import { Newspaper } from "lucide-react";

import { EmptyState } from "#app/components/empty-state";
import { POST_TYPE_ICON, type PostTypeValue } from "#app/features/posts/post-type";

/** Bosnian counts what is missing in the genitive plural. */
const MISSING_TYPE: Record<PostTypeValue, string> = {
  dogadjaj: "događaja",
  obavijest: "obavijesti",
  smrtovnica: "smrtovnica",
  sergija: "sergija",
  hutba: "hutbi",
  price: "priča",
};

type NoPostsProps = {
  activeType: PostTypeValue | "all";
  /** A way to the other posts, unless the page already shows one. */
  action?: ReactNode;
};

export function NoPosts({ activeType, action }: NoPostsProps) {
  if (activeType === "all") {
    return (
      <EmptyState
        icon={Newspaper}
        heading="Još nema objava"
        description="Događaji, obavijesti, hutbe i druge objave džemata pojavit će se ovdje."
      />
    );
  }

  return (
    <EmptyState
      icon={POST_TYPE_ICON[activeType]}
      heading={`Nema objavljenih ${MISSING_TYPE[activeType]}`}
      description="Pogledajte ostale objave džemata."
      action={action}
    />
  );
}
