import type { StorybookConfig } from "@storybook/react-vite";
import { mergeConfig } from "vite";

const config: StorybookConfig = {
  framework: {
    name: "@storybook/react-vite",
    options: { builder: { viteConfigPath: ".storybook/vite.config.ts" } },
  },
  staticDirs: ["../public"],
  stories: ["../stories/**/*.stories.tsx"],
  storySorts: [{ order: ["Welcome", "Foundations", "UI", "Forms", "Layout", "Public", "Admin"] }],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y", "@storybook/addon-vitest"],
  core: { disableTelemetry: true },
  // Storybook reads only `build.target` from the Vite config file.
  viteFinal: (config) =>
    mergeConfig(config, {
      build: {
        // Storybook's own axe and runtime chunks are larger than Vite's 500 kB limit.
        chunkSizeWarningLimit: 900,
        // Packages mark client components for React Server Components, which the catalogue does not use.
        rolldownOptions: { checks: { moduleLevelDirective: false } },
      },
    }),
};

export default config;
