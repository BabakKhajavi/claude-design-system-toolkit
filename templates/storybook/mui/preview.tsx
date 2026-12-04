import * as React from "react";
import type { Theme } from "@mui/material/styles";
import { DesignSystemThemeProvider } from "../src/design-system/themes";
import { createThemePreview, type ThemeMode } from "./themePreview";

interface ThemeVariants {
  readonly base?: Theme;
  readonly modes?: Readonly<Partial<Record<ThemeMode, Theme>>>;
}

// Populate this registry with existing token-backed themes before enabling toolbar options.
const themes: ThemeVariants & { readonly brands?: Readonly<Record<string, ThemeVariants>> } = {};

const withMuiTheme = createThemePreview(({ children, theme: mode, brand }) => {
  const brandThemes = brand === undefined ? undefined : themes.brands?.[brand];
  const theme = (mode && brandThemes?.modes?.[mode]) ?? brandThemes?.base
    ?? (mode && themes.modes?.[mode]) ?? themes.base;

  return (
    <DesignSystemThemeProvider {...(theme === undefined ? {} : { theme })}>
      {children}
    </DesignSystemThemeProvider>
  );
});

const preview = { ...withMuiTheme };
export default preview;
