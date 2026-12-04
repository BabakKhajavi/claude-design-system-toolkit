import { semanticTokens, type SemanticTokens } from "../tokens/index.js";

export type ColorMode = "light" | "dark";
type ModePalettes = Readonly<Partial<Record<ColorMode, SemanticTokens>>>;

export interface ThemePalettes {
  readonly base?: SemanticTokens;
  readonly modes?: ModePalettes;
  readonly brands?: Readonly<Record<string, {
    readonly base: SemanticTokens;
    readonly modes?: ModePalettes;
  }>>;
}

const scope = "[data-ds-theme]";
const modes = ["light", "dark"] as const;

function declarations(group: string, values: Readonly<Record<string, string | number>>): string[] {
  return Object.entries(values).map(([key, value]) => {
    const name = key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
    if (!/^[a-z][a-z0-9-]*$/.test(name) || /[;{}\r\n]/.test(String(value))) {
      throw new Error(`Invalid CSS token in ${group}.${key}`);
    }
    return `  --ds-${group}-${name}: ${value};`;
  });
}

function rule(selector: string, lines: readonly string[]): string {
  return `${selector} {\n${lines.join("\n")}\n}`;
}

function paletteRule(selector: string, tokens: SemanticTokens, mode?: ColorMode): string {
  const lines = declarations("color", tokens.colors);
  if (mode) lines.push(`  color-scheme: ${mode};`);
  return rule(selector, lines);
}

/** Generate a global stylesheet from resolved palettes. Layout tokens are shared by all variants. */
export function createThemeCss({ base = semanticTokens, modes: modePalettes, brands = {} }: ThemePalettes = {}): string {
  const rules = [rule(scope, [
    ...declarations("color", base.colors),
    ...declarations("spacing", base.spacing),
    ...declarations("body", base.typography.body),
    ...declarations("heading", base.typography.heading),
    ...declarations("breakpoint", base.breakpoints),
    ...declarations("shadow", base.shadows),
    ...declarations("radius", base.borderRadius),
  ])];

  for (const mode of modes) {
    const palette = modePalettes?.[mode];
    if (palette) rules.push(paletteRule(`${scope}[data-theme="${mode}"]`, palette, mode));
  }

  const sortedBrands = Object.entries(brands).sort(([left], [right]) =>
    left < right ? -1 : left > right ? 1 : 0,
  );
  for (const [brand, { base: brandBase, modes: brandModes }] of sortedBrands) {
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(brand)) throw new Error(`Invalid theme brand identifier: ${brand}`);
    const selector = `${scope}[data-brand="${brand}"]`;
    rules.push(paletteRule(selector, brandBase));
    for (const mode of modes) {
      const palette = brandModes?.[mode];
      if (palette) rules.push(paletteRule(`${selector}[data-theme="${mode}"]`, palette, mode));
    }
  }

  return `${rules.join("\n\n")}\n`;
}
