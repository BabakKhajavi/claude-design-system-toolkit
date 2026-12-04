import type { StorybookConfig } from "@storybook/react-webpack5";

const config = {
  framework: "@storybook/react-webpack5",
  addons: ["@storybook/addon-webpack5-compiler-swc"],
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
