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
import { categories, postsOnly, type Preferences } from "#app/features/web-push/preferences";
import { useWebPush, type WebPushState } from "#app/features/web-push/web-push";
import { cn } from "#app/lib/cn";

type Category = (typeof categories)[number];
type PushControls = ReturnType<typeof useWebPush>;

const CATEGORY_LABEL: Record<Category, string> = {
  posts: "Nove objave",
  dates: "Važni datumi",
  announcements: "Važna obavještenja",
};
const BUSY_STATES = new Set<WebPushState>(["enabling", "synchronizing", "disabling"]);
// States in which a visitor picks categories before turning notifications on.
const CHOOSING_STATES = new Set<WebPushState>(["ready", "enable-failed"]);
const DISABLE_STATES = new Set<WebPushState>(["enabled", "paused", "retry"]);

type CardProps = {
  compact?: boolean;
  onPrimaryAction?: (state: WebPushState) => void;
  onDismiss?: () => void;
};

export function WebPushCard({ compact = false, onPrimaryAction, onDismiss }: CardProps) {
  const push = useWebPush();
  const choices = useChoices(push);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const { state } = push;

  if (state === "initializing" || state === "hidden") {
    return null;
  }

  const titleId = compact ? "web-push-prompt-title" : "web-push-card-title";
  const content = STATE_CONTENT[state];

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "border-border bg-card shadow-sm",
        compact
          ? "max-h-[80dvh] overflow-y-auto rounded-2xl border p-4 pr-14"
          : "rounded-2xl border p-4 sm:p-5",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="bg-primary/10 text-primary mt-0.5 grid size-10 shrink-0 place-items-center rounded-full">
          <StateIcon state={state} />
        </div>
        <div className="min-w-0 flex-1">
          <h2
            id={titleId}
            className="font-display text-foreground text-base font-semibold sm:text-lg"
          >
            {content.title}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
            {cardDescription(push, choices.editing)}
          </p>

          {choices.visible ? (
            <ChoiceList
              choices={choices.current}
              showDates={push.datesEnabled || push.preferences.dates}
              onChange={choices.change}
            />
          ) : null}
          {showIosHelp && state === "install-required" ? <IosInstallHelp /> : null}

          <CardActions
            push={push}
            choices={choices}
            compact={compact}
            onShowHelp={() => setShowIosHelp((value) => !value)}
            onPrimaryAction={onPrimaryAction}
            onDismiss={onDismiss}
          />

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
    .map((key) => CATEGORY_LABEL[key])
    .join(" · ");
}

/** The categories a visitor is choosing, before they are saved. */
function useChoices({ state, preferences, categoriesEnabled, enable, disable }: PushControls) {
  const [editingRequested, setEditingRequested] = useState(false);
  const [draft, setDraft] = useState<Preferences | null>(null);
  const current = draft ?? (state === "ready" ? postsOnly : preferences);
  const anySelected = categories.some((key) => current[key]);
  // Opening the editor first re-synchronizes, so it shows once the device is enabled again.
  const editing = editingRequested && state === "enabled";

  const close = () => {
    setEditingRequested(false);
    setDraft(null);
  };

  return {
    current,
    anySelected,
    editing,
    visible: categoriesEnabled && (CHOOSING_STATES.has(state) || editing),
    change: (key: Category, checked: boolean) => setDraft({ ...current, [key]: checked }),
    open: () => {
      setDraft(null);
      setEditingRequested(true);
    },
    close,
    save: async () => {
      await (anySelected ? enable(current) : disable());
      close();
    },
  };
}

type Choices = ReturnType<typeof useChoices>;

function ChoiceList({
  choices,
  showDates,
  onChange,
}: {
  choices: Preferences;
  showDates: boolean;
  onChange: (key: Category, checked: boolean) => void;
}) {
  const id = useId();
  const shown = categories.filter((key) => key !== "dates" || showDates);

  return (
    <fieldset className="mt-3 space-y-1">
      <legend className="sr-only">Vrste obavijesti</legend>
      {shown.map((key) => (
        <div key={key} className="flex min-h-11 items-center">
          <Checkbox
            id={`${id}-${key}`}
            checked={choices[key]}
            onCheckedChange={(value) => onChange(key, value === true)}
          />
          <label
            htmlFor={`${id}-${key}`}
            className="flex min-h-11 flex-1 cursor-pointer items-center pl-3 text-sm font-medium"
          >
            {CATEGORY_LABEL[key]}
          </label>
        </div>
      ))}
    </fieldset>
  );
}

function IosInstallHelp() {
  return (
    <div className="bg-muted/60 text-foreground mt-3 rounded-xl p-3 text-sm leading-relaxed">
      U Safariju dodirnite <strong>Dijeli</strong>, zatim <strong>Dodaj na početni ekran</strong>.
      Otvorite Moj Džemat s početnog ekrana i ovdje uključite obavijesti.
    </div>
  );
}

function CardActions({
  push,
  choices,
  compact,
  onShowHelp,
  onPrimaryAction,
  onDismiss,
}: {
  push: PushControls;
  choices: Choices;
  compact: boolean;
  onShowHelp: () => void;
  onPrimaryAction?: (state: WebPushState) => void;
  onDismiss?: () => void;
}) {
  const size = compact ? "sm" : "default";
  const primaryAction = primaryActionFor(push.state, {
    enable: choices.save,
    retry: push.retry,
    disable: push.disable,
    showHelp: onShowHelp,
  });

  return (
    <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
      {primaryAction ? (
        <Button
          type="button"
          size={size}
          onClick={() => {
            onPrimaryAction?.(push.state);
            void primaryAction.run();
          }}
          disabled={BUSY_STATES.has(push.state) || (choices.visible && !choices.anySelected)}
          className="min-h-11 rounded-full px-5"
        >
          {primaryAction.label}
        </Button>
      ) : null}
      <SubscriptionButtons push={push} choices={choices} size={size} />
      {onDismiss ? (
        <Button
          type="button"
          variant="ghost"
          size={size}
          onClick={onDismiss}
          className="min-h-11 rounded-full px-4"
        >
          Ne sada
        </Button>
      ) : null}
    </div>
  );
}

/** Editing the chosen categories and turning an existing subscription off. */
function SubscriptionButtons({
  push,
  choices,
  size,
}: {
  push: PushControls;
  choices: Choices;
  size: "sm" | "default";
}) {
  if (choices.editing) {
    return (
      <>
        <Button
          type="button"
          size={size}
          className="min-h-11 rounded-full px-5"
          onClick={() => void choices.save()}
        >
          {choices.anySelected ? "Sačuvaj izmjene" : "Isključi sve"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size={size}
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
          size={size}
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
          size={size}
          onClick={() => {
            choices.close();
            void push.disable();
          }}
          disabled={BUSY_STATES.has(push.state)}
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
    title: "Primajte obavijesti džemata",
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
    description: "Ovaj preglednik ili aktivna verzija aplikacije još ne podržava Web Push.",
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
  initializing: { title: "Obavijesti", description: "" },
  hidden: { title: "Obavijesti", description: "" },
} satisfies Record<WebPushState, { title: string; description: string }>;

const STATE_ICON: Partial<Record<WebPushState, LucideIcon>> = {
  "install-required": Smartphone,
  denied: CircleAlert,
  unsupported: CircleAlert,
  "enable-failed": CircleAlert,
  "disable-failed": CircleAlert,
  paused: BellOff,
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
    showHelp: () => void;
  },
) {
  const choices: Partial<Record<WebPushState, { label: string; run: () => void | Promise<void> }>> =
    {
      ready: { label: "Uključi obavijesti", run: actions.enable },
      "enable-failed": { label: "Pokušaj ponovo", run: actions.enable },
      "disable-failed": { label: "Pokušaj ponovo", run: actions.disable },
      retry: { label: "Pokušaj ponovo", run: actions.retry },
      "install-required": { label: "Kako uključiti", run: actions.showHelp },
    };

  return choices[state];
}
