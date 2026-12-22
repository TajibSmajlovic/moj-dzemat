import { fn } from "storybook/test";

// The implementation goes into `fn`, because the runner resets later mock values.
export const copyText = fn((_text: string): Promise<void> => Promise.resolve());
