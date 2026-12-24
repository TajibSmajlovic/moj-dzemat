import { Download, Printer } from "lucide-react";

import { Button } from "#app/components/ui/button";
import { SITE_NAME } from "#app/lib/branding";

type QrPosterProps = {
  title: string;
  /** A line under the title, such as when an event takes place. */
  details?: string;
  /** What scanning the code is for. */
  callToAction: string;
  url: string;
  /** The code for `url`. */
  svg: string;
  /** Names the downloaded code. */
  fileName: string;
};

/** On screen a preview with actions; on paper only the poster, filling the page. */
export function QrPoster({ title, details, callToAction, url, svg, fileName }: QrPosterProps) {
  const source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Button type="button" className="min-h-11 gap-2" onClick={() => print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Odštampaj
        </Button>
        <Button asChild variant="outline" className="min-h-11 gap-2">
          <a href={source} download={`qr-${fileName}.svg`}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Preuzmi QR kod (SVG)
          </a>
        </Button>
      </div>
      <p className="text-muted-foreground text-sm print:hidden">
        Prije dijeljenja skenirajte odštampan kod telefonom. Kod treba biti širok barem desetinu
        udaljenosti s koje se skenira, npr. 10 cm za jedan metar.
      </p>

      <section
        aria-label="Plakat s QR kodom"
        // eslint-disable-next-line no-restricted-syntax -- dark ink on white paper in both themes, or scanners fail
        className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-2xl border bg-white p-8 text-center text-black print:max-w-none print:gap-10 print:rounded-none print:border-0 print:p-0 print:pt-16"
      >
        <p className="text-sm font-medium print:text-xl">{SITE_NAME}</p>
        <h2 className="font-display text-2xl leading-tight font-bold text-balance wrap-anywhere print:text-5xl">
          {title}
        </h2>
        {details ? (
          <p className="text-base text-balance wrap-anywhere first-letter:uppercase print:text-2xl">
            {details}
          </p>
        ) : null}
        <img src={source} alt={`QR kod za ${url}`} className="w-full max-w-xs print:max-w-[12cm]" />
        <p className="text-base font-medium print:text-2xl">{callToAction}</p>
        <p className="text-sm break-all print:text-lg">{url}</p>
      </section>
    </div>
  );
}
