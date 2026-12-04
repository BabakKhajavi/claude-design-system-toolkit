import * as React from "react";
import { render, type RenderOptions } from "@testing-library/react";

type Providers = React.ComponentType<{ children: React.ReactNode }>;

export function createRenderWithProviders(Providers: Providers) {
  return function renderWithProviders(
    ui: React.ReactNode,
    options?: Omit<RenderOptions, "wrapper">,
  ) {
    return render(ui, { ...options, wrapper: Providers });
  };
}
