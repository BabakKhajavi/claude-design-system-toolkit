"use client";

import * as React from "react";
import { ThemeProvider, type Theme } from "@mui/material/styles";
import { createMuiTheme } from "./createMuiTheme.js";

const defaultTheme = createMuiTheme();

export interface DesignSystemThemeProviderProps {
  readonly children: React.ReactNode;
  readonly theme?: Theme;
}

export function DesignSystemThemeProvider({
  children,
  theme = defaultTheme,
}: DesignSystemThemeProviderProps) {
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
