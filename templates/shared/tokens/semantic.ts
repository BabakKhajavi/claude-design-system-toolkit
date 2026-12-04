import { primitiveTokens } from "./primitives.js";

const { colors, spacing, typography, breakpoints, shadows, borderRadius } = primitiveTokens;
const defaultColors = {
  primary: colors.blue700,
  onPrimary: colors.white,
  secondary: colors.slate700,
  onSecondary: colors.white,
  background: colors.slate50,
  surface: colors.white,
  text: colors.slate900,
  textMuted: colors.slate600,
  border: colors.slate500,
  focusRing: colors.blue700,
  error: colors.red800,
  onError: colors.white,
  warning: colors.amber800,
  onWarning: colors.white,
  success: colors.green800,
  onSuccess: colors.white,
  info: colors.sky800,
  onInfo: colors.white,
};

export type SemanticColors = Readonly<Record<keyof typeof defaultColors, string>>;

const layoutTokens = Object.freeze({
  spacing: Object.freeze({
    controlGap: spacing.sm,
    contentGap: spacing.md,
    sectionGap: spacing.xl,
  }),
  typography: Object.freeze({
    body: Object.freeze({
      fontFamily: typography.fontFamily.sans,
      fontSize: typography.fontSize.base,
      fontWeight: typography.fontWeight.regular,
      lineHeight: typography.lineHeight.normal,
    }),
    heading: Object.freeze({
      fontFamily: typography.fontFamily.sans,
      fontSize: typography.fontSize.xl,
      fontWeight: typography.fontWeight.semibold,
      lineHeight: typography.lineHeight.tight,
    }),
  }),
  breakpoints,
  shadows: Object.freeze({ raised: shadows.low, overlay: shadows.high }),
  borderRadius: Object.freeze({ control: borderRadius.sm, panel: borderRadius.md }),
});

/** Compose light, dark, or brand palettes by overriding roles in precedence order. */
export function createSemanticTokens(...colorOverrides: Readonly<Partial<SemanticColors>>[]) {
  const themeColors: SemanticColors = Object.freeze(Object.assign({}, defaultColors, ...colorOverrides));
  return Object.freeze({ ...layoutTokens, colors: themeColors });
}

export const semanticTokens = createSemanticTokens();
export type SemanticTokens = typeof semanticTokens;
