import axe, { type RunOptions } from "axe-core";

export function auditAccessibility(container: HTMLElement, options: RunOptions = {}) {
  return axe.run(container, {
    ...options,
    // jsdom has no layout engine for color contrast.
    rules: { "color-contrast": { enabled: false }, ...options.rules },
  });
}
