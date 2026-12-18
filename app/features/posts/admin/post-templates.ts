import { OBITUARY_TITLE_START } from "#app/features/posts/admin/obituary-name";
import { escapeHtml } from "#app/features/posts/plain-text-html";
import type { PostTypeValue } from "#app/features/posts/post-type";

/**
   What a new post of each type starts with. Templates only prefill the
   ordinary form fields; nothing about them is stored with the post.
 */

export type BankDetails = { account: string; beneficiary: string | null; bankName: string | null };

export type TemplateContext = {
  /** Present only when the community shows its bank account publicly. */
  bankDetails: BankDetails | null;
  webPushEnabled: boolean;
};

/** How photos added to a new post of this type are read. */
type ImageReading = "obituary-name" | "transcribe";

type PostTemplate = {
  heading: string;
  pickerDescription: string;
  titleStart: string;
  body: (context: TemplateContext) => string;
  publish: boolean;
  notify: boolean;
  imageReading: ImageReading;
};

/** The ayah every obituary opens with, in the format most existing obituaries use. */
const OBITUARY_BODY =
  '<h2 style="text-align:right">إِنَّا لِلَّهِ وَإِنَّآ إِلَيۡهِ رَٰجِعُونَ</h2>' +
  "<p><em>Mi smo svi Allahovi i mi ćemo se Njemu vratiti.</em> <strong>(El-Bekare; 156.)</strong></p>";

const empty = () => "";

export const POST_TEMPLATES: Record<PostTypeValue, PostTemplate> = {
  obavijest: {
    heading: "Nova obavijest",
    pickerDescription: "Događaji, termini i pozivi za džemat.",
    titleStart: "",
    body: empty,
    publish: false,
    notify: false,
    imageReading: "transcribe",
  },
  hutba: {
    heading: "Nova hutba",
    pickerDescription: "Tekst petkove ili bajramske hutbe.",
    titleStart: "Hutba - ",
    body: empty,
    publish: false,
    notify: false,
    imageReading: "transcribe",
  },
  sergija: {
    heading: "Nova sergija",
    pickerDescription: "Poziv na pomoć, s podacima za uplatu.",
    titleStart: "",
    body: ({ bankDetails }) => (bankDetails ? bankBlock(bankDetails) : ""),
    publish: false,
    notify: false,
    imageReading: "transcribe",
  },
  price: {
    heading: "Nova priča",
    pickerDescription: "Duži tekst, priča ili osvrt.",
    titleStart: "",
    body: empty,
    publish: false,
    notify: false,
    imageReading: "transcribe",
  },
  smrtovnica: {
    heading: "Nova smrtovnica",
    pickerDescription: "Dodajte fotografiju smrtovnice, ime se popuni samo.",
    titleStart: OBITUARY_TITLE_START,
    body: () => OBITUARY_BODY,
    publish: true,
    notify: true,
    imageReading: "obituary-name",
  },
};

export type TemplateValues = { title: string; body: string; publish: boolean; notify: boolean };

export function templateValues(type: PostTypeValue, context: TemplateContext): TemplateValues {
  const template = POST_TEMPLATES[type];

  return {
    title: template.titleStart,
    body: template.body(context),
    publish: template.publish,
    notify: template.notify && context.webPushEnabled,
  };
}

/** "Rahmetli" or "Hutba -" alone is the template, not a title. */
export function isBareTitleStart(type: PostTypeValue, title: string): boolean {
  const start = POST_TEMPLATES[type].titleStart.trim();

  return start.length > 0 && title.trim() === start;
}

function bankBlock({ account, beneficiary, bankName }: BankDetails): string {
  const lines = [
    beneficiary ? `Primalac: ${beneficiary}` : null,
    bankName ? `Banka: ${bankName}` : null,
    `Broj računa: ${account}`,
  ].filter((line) => line !== null);

  return `<h3>Uplate</h3><p>${lines.map((line) => escapeHtml(line)).join("<br>")}</p>`;
}
