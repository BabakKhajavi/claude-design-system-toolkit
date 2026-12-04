import { createTheme, type Theme } from "@mui/material/styles";
import type { SemanticTokens } from "../tokens/index.js";
import { createMuiPalette, createMuiThemeOptions } from "./createMuiTheme.js";

export interface MuiColorSchemeTokens {
  readonly light: SemanticTokens;
  readonly dark: SemanticTokens;
}

// Optional template for MUI releases that support native color schemes in createTheme.
export function createMuiColorSchemes({ light, dark }: MuiColorSchemeTokens): Theme {
  return createTheme({
    ...createMuiThemeOptions(light),
    cssVariables: { colorSchemeSelector: "class" },
    colorSchemes: {
      light: { palette: createMuiPalette(light, "light") },
      dark: { palette: createMuiPalette(dark, "dark") },
    },
  });
}
