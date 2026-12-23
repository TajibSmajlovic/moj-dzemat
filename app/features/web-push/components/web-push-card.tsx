import { useId, useState } from "react";

import {
  Bell,
  BellOff,
  CircleAlert,
  LoaderCircle,
  Smartphone,
  type LucideIcon,
} from "lucide-react";

import { Button } from "#app/components/ui/button";
import { Checkbox } from "#app/components/ui/checkbox";
import {
  categories,
  CATEGORY_TEXT,
  defaultPreferences,
  type Category,
  type Preferences,
} from "#app/features/web-push/preferences";
import { useWebPush, type WebPushState } from "#app/features/web-push/web-push";

type PushControls = ReturnType<typeof useWebPush>;

const BUSY_STATES = new Set<WebPushState>([
  "initializing",
  "enabling",
  "synchronizing",
  "disabling",
]);
// States in which a visitor picks categories before turning notifications on.
const CHOOSING_STATES = new Set<WebPushState>(["ready", "enable-failed"]);
const DISABLE_STATES = new Set<WebPushState>(["enabled", "paused", "retry"]);

/** Everything a visitor can do about notifications on this device. */
export function WebPushCard({
  requested = null,
}: {
  /** The choice an offer elsewhere on the site led here for. */
  requested?: Category | null;
}) {
  const push = useWebPush();
  const choices = useChoices(push, requested);
  const { state } = push;
  const content = STATE_CONTENT[state];

  return (
    <section
      aria-labelledby="web-push-card-title"
      className="border-border bg-card rounded-2xl border p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-start gap-3">
        <div className="bg-primary/10 text-primary mt-0.5 grid size-10 shrink-0 place-items-center rounded-full">
          <StateIcon state={state} />
        </div>
        <div className="min-w-0 flex-1">
          <h2
            id="web-push-card-title"
            className="font-display text-foreground text-base font-semibold sm:text-lg"
          >
            {content.title}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
            {cardDescription(push, choices.editing)}
          </p>

          {choices.visible ? (
            <ChoiceList
              offered={choices.offered}
              choices={choices.current}
              onChange={choices.change}
            />
          ) : null}
          {state === "install-required" ? <IosInstallHelp /> : null}

          <CardActions push={push} choices={choices} />

          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {content.title}. {content.description}
          </p>
        </div>
      </div>
    </section>
  );
}

function cardDescription(push: PushControls, editing: boolean): string {
  if (editing) {
    return "Odaberite obavijesti koje želite primati.";
  }

  if (push.state !== "enabled") {
    return STATE_CONTENT[push.state].description;
  }

  // The enabled card names what this device receives.
  return categories
    .filter((key) => push.preferences[key])
    .map((key) => CATEGORY_TEXT[key].label)
    .join(" · ");
}

/**
   The categories a visitor is choosing, before they are saved. A requested
   category starts ticked: alone on a new device, or added to what a device
   already receives, which opens the editor right away.
 */
function useChoices(
  { state, preferences, categoriesEnabled, remindersEnabled, enable, disable }: PushControls,
  requested: Category | null,
) {
  const [editingRequested, setEditingRequested] = useState(false);
  const [draft, setDraft] = useState<Preferences | null>(null);
  const [suggested, setSuggested] = useState(requested);
  const offered = categories.filter(
    (key) => key !== "reminders" || remindersEnabled || preferences.reminders,
  );
  const suggestion =
    categoriesEnabled && suggested && offered.includes(suggested) ? suggested : null;
  const current = draft ?? startingChoices(state, preferences, suggestion);
  const anySelected = categories.some((key) => current[key]);
  // Opening the editor first re-synchronizes, so it shows once the device is enabled again.
  const editing =
    state === "enabled" && (editingRequested || (suggestion !== null && !preferences[suggestion]));

  const close = () => {
    setEditingRequested(false);
    setSuggested(null);
    setDraft(null);
  };

  return {
    offered,
    current,
    anySelected,
    editing,
    visible: categoriesEnabled && (CHOOSING_STATES.has(state) || editing),
    change: (key: Category, checked: boolean) => setDraft({ ...current, [key]: checked }),
    open: () => {
      close();
      setEditingRequested(true);
    },
    close,
    save: async () => {
      close();

      if (!anySelected) return disable();

      // Kept in case the visitor closes the permission question and tries again.
      setDraft(current);

      return enable(current);
    },
  };
}

function startingChoices(
  state: WebPushState,
  preferences: Preferences,
  suggestion: Category | null,
): Preferences {
  if (state !== "ready") {
    return suggestion ? { ...preferences, [suggestion]: true } : preferences;
  }

  return suggestion ? { ...NOTHING, [suggestion]: true } : defaultPreferences;
}

const NOTHING: Preferences = {
  obituaries: false,
  news: false,
  reminders: false,
  announcements: false,
};

type Choices = ReturnType<typeof useChoices>;

function ChoiceList({
  offered,
  choices,
  onChange,
}: {
  offered: Category[];
  choices: Preferences;
  onChange: (key: Category, checked: boolean) => void;
}) {
  const id = useId();

  return (
    <fieldset className="mt-3 space-y-1">
      <legend className="sr-only">Vrste obavijesti</legend>
      {offered.map((key) => {
        const { label, description } = CATEGORY_TEXT[key];
        const inputId = `${id}-${key}`;

        return (
          <div key={key} className="flex items-start">
            <Checkbox
              id={inputId}
              aria-labelledby={`${inputId}-label`}
              aria-describedby={`${inputId}-description`}
              checked={choices[key]}
              onCheckedChange={(value) => onChange(key, value === true)}
              className="mt-2.5"
            />
            <label htmlFor={inputId} className="min-h-11 flex-1 cursor-pointer py-2 pl-3">
              <span id={`${inputId}-label`} className="block text-sm font-medium">
                {label}
              </span>
              <span
                id={`${inputId}-description`}
                className="text-muted-foreground block text-sm leading-snug"
              >
                {description}
              </span>
            </label>
          </div>
        );
      })}
    </fieldset>
  );
}

function IosInstallHelp() {
  return (
    <div className="bg-muted/60 text-foreground mt-3 rounded-xl p-3 text-sm leading-relaxed">
      U Safariju dodirnite <strong>Dijeli</strong>, zatim <strong>Dodaj na početni ekran</strong>.
      Otvorite Moj Džemat s početnog ekrana i na dnu stranice dodirnite{" "}
      <strong>Postavke obavijesti</strong>.
    </div>
  );
}

function CardActions({ push, choices }: { push: PushControls; choices: Choices }) {
  const primaryAction = primaryActionFor(push.state, {
    enable: choices.save,
    retry: push.retry,
    disable: push.disable,
  });

  return (
    <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
      {primaryAction ? (
        <Button
          type="button"
          onClick={() => void primaryAction.run()}
          disabled={choices.visible && !choices.anySelected}
          className="min-h-11 rounded-full px-5"
        >
          {primaryAction.label}
        </Button>
      ) : null}
      <SubscriptionButtons push={push} choices={choices} />
    </div>
  );
}

/** Editing the chosen categories and turning an existing subscription off. */
function SubscriptionButtons({ push, choices }: { push: PushControls; choices: Choices }) {
  if (choices.editing) {
    return (
      <>
        <Button
          type="button"
          className="min-h-11 rounded-full px-5"
          onClick={() => void choices.save()}
        >
          {choices.anySelected ? "Sačuvaj izmjene" : "Isključi sve"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-full px-5"
          onClick={choices.close}
        >
          Odustani
        </Button>
      </>
    );
  }

  return (
    <>
      {push.state === "enabled" && push.categoriesEnabled ? (
        <Button
          type="button"
          className="min-h-11 rounded-full px-5"
          onClick={() => {
            choices.open();
            // Re-synchronize first so the editor starts from the server's choices.
            void push.retry();
          }}
        >
          Uredi postavke
        </Button>
      ) : null}
      {DISABLE_STATES.has(push.state) ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            choices.close();
            void push.disable();
          }}
          className="min-h-11 rounded-full px-5"
        >
          Isključi
        </Button>
      ) : null}
    </>
  );
}

const STATE_CONTENT = {
  ready: {
    title: "Odaberite šta želite primati",
    description: "Bez računa i bez praćenja otvaranja. Možete isključiti bilo kada.",
  },
  enabled: {
    title: "Obavijesti su uključene na ovom uređaju",
    description: "Primat ćete odabrane obavijesti.",
  },
  paused: {
    title: "Obavijesti su privremeno pauzirane",
    description: "Slanje je trenutno isključeno, ali ovu pretplatu i dalje možete ukloniti.",
  },
  "disable-failed": {
    title: "Isključivanje obavijesti nije uspjelo",
    description: "Možda ćete i dalje primati obavijesti. Provjerite vezu i pokušajte ponovo.",
  },
  "enable-failed": {
    title: "Obavijesti nisu uključene",
    description:
      "Preglednik nije uspio povezati push servis. Provjerite postavke obavijesti preglednika pa pokušajte ponovo.",
  },
  retry: {
    title: "Pretplatu treba ponovo povezati",
    description: "Obavijesti su uključene u pregledniku, ali povezivanje sa serverom nije uspjelo.",
  },
  denied: {
    title: "Obavijesti su blokirane",
    description:
      "Dozvolite ih u postavkama preglednika ili uređaja, zatim ponovo otvorite ovu stranicu.",
  },
  unsupported: {
    title: "Obavijesti nisu dostupne",
    description:
      "Ovaj preglednik ne može primati obavijesti. Osvježite stranicu ili pokušajte u drugom pregledniku.",
  },
  "install-required": {
    title: "Dodajte Moj Džemat na početni ekran",
    description: "Na iPhoneu i iPadu obavijesti rade kada aplikaciju otvorite s početnog ekrana.",
  },
  enabling: { title: "Uključivanje obavijesti…", description: "Potvrdite dozvolu u pregledniku." },
  synchronizing: { title: "Povezivanje uređaja…", description: "Ovo obično traje samo trenutak." },
  disabling: {
    title: "Isključivanje obavijesti…",
    description: "Uklanjamo pretplatu s ovog uređaja.",
  },
  initializing: { title: "Provjera uređaja…", description: "Ovo obično traje samo trenutak." },
  hidden: {
    title: "Obavijesti trenutno nisu dostupne",
    description: "Sve što džemat objavi i dalje možete pročitati na ovoj stranici.",
  },
} satisfies Record<WebPushState, { title: string; description: string }>;

const STATE_ICON: Partial<Record<WebPushState, LucideIcon>> = {
  "install-required": Smartphone,
  denied: CircleAlert,
  unsupported: CircleAlert,
  "enable-failed": CircleAlert,
  "disable-failed": CircleAlert,
  paused: BellOff,
  hidden: BellOff,
};

function StateIcon({ state }: { state: WebPushState }) {
  if (BUSY_STATES.has(state)) {
    return (
      <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
    );
  }

  const Icon = STATE_ICON[state] ?? Bell;

  return <Icon className="size-5" aria-hidden="true" />;
}

function primaryActionFor(
  state: WebPushState,
  actions: {
    disable: () => Promise<void>;
    enable: () => Promise<void>;
    retry: () => Promise<void>;
  },
) {
  const choices: Partial<Record<WebPushState, { label: string; run: () => Promise<void> }>> = {
    ready: { label: "Uključi obavijesti", run: actions.enable },
    "enable-failed": { label: "Pokušaj ponovo", run: actions.enable },
    "disable-failed": { label: "Pokušaj ponovo", run: actions.disable },
    retry: { label: "Pokušaj ponovo", run: actions.retry },
  };

  return choices[state];
}
