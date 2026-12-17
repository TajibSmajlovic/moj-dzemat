import { createContext, use, useState, type ReactNode } from "react";

import { postsOnly, type Preferences } from "../../app/features/web-push/preferences";
import type { WebPushState } from "../../app/features/web-push/web-push";

export type { WebPushState } from "../../app/features/web-push/web-push";

type DemoPush = {
  state: WebPushState;
  enable: (choices: Preferences) => Promise<void>;
  preferences: Preferences;
  categoriesEnabled: boolean;
  datesEnabled: boolean;
  disable: () => Promise<void>;
  retry: () => Promise<void>;
};
const PushContext = createContext<DemoPush | null>(null);

export function DemoPushProvider({
  children,
  initialState = "ready",
}: {
  children: ReactNode;
  initialState?: WebPushState;
}) {
  const [state, setState] = useState(initialState);
  const [preferences, setPreferences] = useState(postsOnly);

  async function change(busy: WebPushState, result: WebPushState) {
    setState(busy);
    await new Promise((resolve) => setTimeout(resolve, 400));
    setState(result);
  }

  return (
    <PushContext
      value={{
        state,
        preferences,
        categoriesEnabled: true,
        datesEnabled: true,
        enable: (choices) => {
          setPreferences(choices);

          return change("enabling", "enabled");
        },
        disable: () => change("disabling", "ready"),
        retry: () => change("synchronizing", "enabled"),
      }}
    >
      {children}
    </PushContext>
  );
}

export function useWebPush() {
  const value = use(PushContext);

  if (!value) throw new Error("Wrap notification stories in DemoPushProvider.");

  return value;
}
