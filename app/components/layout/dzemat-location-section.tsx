import { ExternalLink, Navigation } from "lucide-react";
import { motion } from "motion/react";

import { Button } from "#app/components/ui/button";
import { SITE_NAME } from "#app/lib/branding";
import type { DzematLocation } from "#app/lib/maps";
import { scrollReveal, useEntranceMotion } from "#app/lib/motion";

type DzematLocationSectionProps = {
  location: DzematLocation;
};

export function DzematLocationSection({ location }: DzematLocationSectionProps) {
  const entrance = useEntranceMotion(scrollReveal);

  return (
    <motion.section aria-label="Lokacija džemata" {...entrance} className="mt-8 sm:mt-12">
      <div className="border-border bg-card overflow-hidden rounded-2xl border shadow-sm">
        <div className="grid lg:grid-cols-[0.95fr_1.25fr]">
          <div className="flex flex-col justify-center p-5 sm:p-7">
            <h2 className="font-display text-foreground text-xl font-semibold text-balance sm:text-2xl">
              Gdje se nalazimo
            </h2>
            <p className="text-muted-foreground mt-2 leading-relaxed text-pretty">
              {location.address}
            </p>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button size="sm" className="min-h-11 flex-1 gap-2 sm:px-4" asChild>
                <a href={location.mapsUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Otvori u Google Maps
                </a>
              </Button>

              <Button variant="outline" size="sm" className="min-h-11 flex-1 gap-2 sm:px-4" asChild>
                <a href={location.directionsUrl} target="_blank" rel="noreferrer">
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  Upute do džemata
                </a>
              </Button>
            </div>
          </div>

          <div className="border-border/70 bg-muted/30 relative min-h-80 border-t lg:min-h-full lg:border-t-0 lg:border-l">
            <iframe
              title={`Google mapa za ${SITE_NAME}`}
              src={location.embedUrl}
              loading="lazy"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              // Maps scripts its own child frames and throws without its real origin.
              // It keeps a cross-origin origin, so it still cannot reach this page.
              // eslint-disable-next-line @eslint-react/dom-no-unsafe-iframe-sandbox -- cross-origin embed, see above
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              className="h-full min-h-80 w-full border-0"
            />
          </div>
        </div>
      </div>
    </motion.section>
  );
}
