import type { StorybookConfig } from "@storybook/nextjs-vite";

const config = {
  framework: "@storybook/nextjs-vite",
  stories: ["../src/**/*.stories.@(ts|tsx)"],
} satisfies StorybookConfig;

export default config;
