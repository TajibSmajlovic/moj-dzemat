import { href } from "react-router";

import { SectionHeader, SectionLink } from "#app/components/section-header";
import { communityInfoHasContent, type CommunityInfoRecord } from "#app/features/contact/contact";

type Props = {
  info: CommunityInfoRecord;
};

export function ContactHomeTeaser({ info }: Props) {
  if (!communityInfoHasContent(info)) {
    return null;
  }

  return (
    <section aria-labelledby="contact-home-heading" className="mt-10 wrap-anywhere sm:mt-14">
      <SectionHeader id="contact-home-heading" title="Informacije o džematu">
        <SectionLink to={href("/kontakt")}>Pogledaj kontakt</SectionLink>
      </SectionHeader>
      <p className="text-muted-foreground line-clamp-3 max-w-2xl leading-relaxed text-pretty">
        {info.aboutText ?? "Brojevi telefona, e-mail i prijemno vrijeme."}
      </p>
    </section>
  );
}
