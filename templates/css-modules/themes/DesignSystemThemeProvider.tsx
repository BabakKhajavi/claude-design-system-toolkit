import * as React from "react";
import type { ColorMode } from "./createThemeCss.js";

export interface DesignSystemThemeProviderProps {
  readonly children: React.ReactNode;
  readonly theme?: ColorMode;
  readonly brand?: string;
  readonly className?: string;
}

/** Keep the selection controlled so server output and the first client render agree. */
export function DesignSystemThemeProvider({
  children,
  theme = "light",
  brand,
  className,
}: DesignSystemThemeProviderProps) {
  return (
    <div data-ds-theme="" data-theme={theme} data-brand={brand} className={className}>
      {children}
    </div>
  );
}
