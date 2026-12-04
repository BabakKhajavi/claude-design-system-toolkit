import type { StorybookConfig } from "@storybook/nextjs";

const config = {
  framework: "@storybook/nextjs",
  stories: ["../src/**/*.stories.@(ts|tsx)"],
  webpackFinal(config) {
    const resolve = config.resolve ??= {};
    const aliases = resolve.extensionAlias ??= {};
    // Shared token templates use explicit .js imports in TypeScript source.
    aliases[".js"] ??= [".js", ".ts", ".tsx"];
    return config;
  },
} satisfies StorybookConfig;

export default config;
