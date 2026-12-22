import type { GuideInput } from "#app/features/guides/guide-schema";

type GuideTopic = {
  label: string;
  /** Who people usually call about it, as named on the list of contacts. */
  roles: string[];
  text: GuideInput;
};

/**
   Prepared texts for the questions people ask most. They only prefill the form.
   Rules and prices differ between communities, so every such place is marked
   with "[Dopuniti: …]", and a guide that still has one cannot be published.
 */

export const GUIDE_TOPICS = {
  "smrtni-slucaj": {
    label: "Kad neko umre",
    roles: ["Imam", "Odbor džemata"],
    text: {
      title: "Kad neko umre",
      summary: "Koga prvo nazvati i šta pripremiti za dženazu.",
      body: `<ol>
<li><p><strong>Neka doktor potvrdi smrt.</strong> Dženaza ne može biti obavljena prije toga. Ako je osoba umrla kod kuće, nazovite [Dopuniti: koga i na koji broj].</p></li>
<li><p><strong>Nazovite imama ili odbor džemata.</strong> Brojevi su iznad ovog teksta. Ako se jedan ne javi, nazovite drugi.</p></li>
<li><p><strong>Dogovorite dan, vrijeme i mjesto dženaze.</strong></p></li>
<li><p><strong>Dogovorite mezar.</strong> [Dopuniti: s kim se dogovara, koliko košta i šta ako porodica već ima mezar]</p></li>
<li><p><strong>Dogovorite gasul, ćefine, tabut i prijevoz.</strong> [Dopuniti: ko to obavlja i šta porodica treba pripremiti]</p></li>
<li><p><strong>Pošaljite podatke za smrtovnicu.</strong> Objavit ćemo je i na ovoj stranici.</p></li>
</ol>
<h2>Podaci za smrtovnicu</h2>
<ul>
<li><p>ime, ime oca i prezime</p></li>
<li><p>godina rođenja i dan smrti</p></li>
<li><p>dan, vrijeme i mjesto dženaze</p></li>
<li><p>imena ožalošćenih</p></li>
<li><p>fotografija, ako je porodica želi</p></li>
</ul>
<h2>Dokumenti</h2>
<p>[Dopuniti: koji dokumenti trebaju i gdje se prijavljuje smrt]</p>`,
    },
  },
  vjencanje: {
    label: "Šerijatsko vjenčanje",
    roles: ["Imam", "Medžlis"],
    text: {
      title: "Kako zakazati šerijatsko vjenčanje",
      summary: "Kome se javiti, koje dokumente ponijeti i koliko ranije.",
      body: `<ol>
<li><p><strong>Javite se imamu.</strong> Najkasnije [Dopuniti: koliko dana] prije vjenčanja.</p></li>
<li><p><strong>Pripremite dokumente.</strong> Spisak je ispod.</p></li>
<li><p><strong>Odredite svjedoke.</strong> [Dopuniti: ko može biti svjedok]</p></li>
<li><p><strong>Dogovorite dan, vrijeme i mjesto.</strong> [Dopuniti: može li vjenčanje biti van džamije]</p></li>
<li><p><strong>Dogovorite mehr.</strong> Ako imate pitanja o mehru, imam će vam objasniti.</p></li>
</ol>
<h2>Dokumenti</h2>
<ul>
<li><p>[Dopuniti: lični dokumenti]</p></li>
<li><p>[Dopuniti: da li je potreban dokaz o općinskom vjenčanju]</p></li>
<li><p>[Dopuniti: da li je potrebna potvrda o članstvu u Islamskoj zajednici]</p></li>
</ul>
<h2>Naknada</h2>
<p>[Dopuniti: iznos u džamiji i van džamije]</p>`,
    },
  },
  akika: {
    label: "Akika",
    roles: ["Imam"],
    text: {
      title: "Kako organizovati akiku",
      summary: "Kome se javiti i šta dogovoriti kad se rodi dijete.",
      body: `<p>Akika je kurban koji se kolje kao zahvala Allahu za rođenje djeteta.</p>
<ol>
<li><p><strong>Javite se imamu.</strong> Objasnit će vam propise i odgovoriti na pitanja.</p></li>
<li><p><strong>Dogovorite dan i mjesto.</strong> [Dopuniti: može li se akika organizovati u prostorijama džemata]</p></li>
<li><p><strong>Dogovorite kurban.</strong> [Dopuniti: pomaže li džemat oko nabavke, klanja i podjele mesa]</p></li>
<li><p><strong>Dogovorite učenje.</strong> [Dopuniti: ko uči i koliko ranije se treba najaviti]</p></li>
</ol>`,
    },
  },
  mekteb: {
    label: "Upis u mekteb",
    roles: ["Imam"],
    text: {
      title: "Kako upisati dijete u mekteb",
      summary: "Ko se može upisati, kad je nastava i kome se javiti.",
      body: `<ol>
<li><p><strong>Javite se imamu.</strong> Upis traje [Dopuniti: od kada do kada, ili tokom cijele godine].</p></li>
<li><p><strong>Provjerite grupu i raspored.</strong> Dijete ide u grupu prema uzrastu.</p></li>
<li><p><strong>Pripremite šta je potrebno.</strong> [Dopuniti: udžbenici, pribor i da li se mekteb plaća]</p></li>
</ol>
<h2>Raspored</h2>
<p>[Dopuniti: grupe, dani i vrijeme]</p>`,
    },
  },
  clanarina: {
    label: "Članarina",
    roles: ["Odbor džemata"],
    text: {
      title: "Kako platiti članarinu",
      summary: "Koliko iznosi, kome se plaća i šta dobijate kao potvrdu.",
      body: `<ol>
<li><p><strong>Provjerite iznos.</strong> Članarina iznosi [Dopuniti: iznos i da li je po osobi ili domaćinstvu] godišnje.</p></li>
<li><p><strong>Platite.</strong> [Dopuniti: kome u džematu, kad, ili broj računa za uplatu]</p></li>
<li><p><strong>Sačuvajte potvrdu.</strong> [Dopuniti: šta se dobija i za šta je potrebna]</p></li>
</ol>
<h2>Ako još niste član</h2>
<p>[Dopuniti: kako se upisuje]</p>`,
    },
  },
} satisfies Record<string, GuideTopic>;

export type GuideTopicId = keyof typeof GUIDE_TOPICS;

export function isGuideTopic(value: unknown): value is GuideTopicId {
  return typeof value === "string" && Object.hasOwn(GUIDE_TOPICS, value);
}
