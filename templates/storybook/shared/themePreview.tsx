import * as React from "react";
import type { Decorator, Preview } from "./framework-types";

export type ThemeMode = "light" | "dark";

interface ThemeSelection {
  readonly theme?: ThemeMode;
  readonly brand?: string;
}

interface ThemeToolbarOptions {
  readonly modes?: readonly ThemeMode[];
  readonly brands?: readonly { value: string; title: string }[];
}

type StoryThemeProvider = React.ComponentType<ThemeSelection & { children: React.ReactNode }>;

export function createThemePreview(
  Provider: StoryThemeProvider,
  { modes = [], brands = [] }: ThemeToolbarOptions = {},
): Preview {
  const withTheme: Decorator = (Story, { globals }) => {
    const theme = modes.find(mode => mode === globals.designSystemMode) ?? modes[0];
    const brand = brands.find(item => item.value === globals.designSystemBrand)?.value ?? brands[0]?.value;
    return (
      <Provider {...(theme === undefined ? {} : { theme })} {...(brand === undefined ? {} : { brand })}>
        <Story />
      </Provider>
    );
  };

  return {
    decorators: [withTheme],
    globalTypes: {
      ...(modes.length > 1 && {
        designSystemMode: {
          name: "Color mode",
          toolbar: { icon: "circlehollow", items: [...modes], dynamicTitle: true },
        },
      }),
      ...(brands.length > 1 && {
        designSystemBrand: {
          name: "Brand",
          toolbar: { icon: "paintbrush", items: [...brands], dynamicTitle: true },
        },
      }),
    },
    initialGlobals: {
      ...(modes[0] === undefined ? {} : { designSystemMode: modes[0] }),
      ...(brands[0] === undefined ? {} : { designSystemBrand: brands[0].value }),
    },
  };
}
