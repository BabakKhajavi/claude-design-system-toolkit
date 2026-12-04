import { createTheme, type PaletteOptions, type Shadows, type Theme, type ThemeOptions } from "@mui/material/styles";
import { primitiveTokens, semanticTokens, type SemanticTokens } from "../tokens/index.js";

type ColorMode = NonNullable<PaletteOptions["mode"]>;

export function createMuiPalette(tokens: SemanticTokens, mode: ColorMode): PaletteOptions {
  const { colors } = tokens;
  return {
    mode,
    primary: { main: colors.primary, contrastText: colors.onPrimary },
    secondary: { main: colors.secondary, contrastText: colors.onSecondary },
    error: { main: colors.error, contrastText: colors.onError },
    warning: { main: colors.warning, contrastText: colors.onWarning },
    success: { main: colors.success, contrastText: colors.onSuccess },
    info: { main: colors.info, contrastText: colors.onInfo },
    background: { default: colors.background, paper: colors.surface },
    text: { primary: colors.text, secondary: colors.textMuted },
    divider: colors.border,
  };
}

export function createMuiThemeOptions(tokens: SemanticTokens = semanticTokens): ThemeOptions {
  const { body, heading } = tokens.typography;
  const { fontSize, fontWeight } = primitiveTokens.typography;
  const { sm, md, lg, xl } = tokens.breakpoints;
  const { none, low, medium, high } = primitiveTokens.shadows;
  const { raised, overlay } = tokens.shadows;
  // MUI needs all 25 elevation slots. Group them around the shared shadow scale.
  const shadows: Shadows = [
    none,
    raised, low, low, low, low, low, low, low,
    medium, medium, medium, medium, medium, medium, medium, medium,
    overlay, high, high, high, high, high, high, high,
  ];

  return {
    typography: {
      fontFamily: body.fontFamily,
      fontWeightLight: fontWeight.regular,
      fontWeightRegular: body.fontWeight,
      fontWeightMedium: fontWeight.medium,
      fontWeightBold: fontWeight.bold,
      body1: { ...body },
      body2: { ...body, fontSize: fontSize.sm },
      h1: { ...heading, fontSize: fontSize.xxl },
      h2: { ...heading },
      h3: { ...heading, fontSize: fontSize.lg },
      h4: { ...heading, fontSize: fontSize.base },
      h5: { ...heading, fontSize: fontSize.base },
      h6: { ...heading, fontSize: fontSize.sm },
      subtitle1: { ...body, fontWeight: fontWeight.medium },
      subtitle2: { ...body, fontSize: fontSize.sm, fontWeight: fontWeight.medium },
      button: { ...body, fontSize: fontSize.sm, fontWeight: fontWeight.medium },
      caption: { ...body, fontSize: fontSize.sm },
      overline: { ...body, fontSize: fontSize.sm },
    },
    spacing: (factor: number | string) => typeof factor === "string"
      ? factor
      : `calc(${factor} * ${primitiveTokens.spacing.sm})`,
    breakpoints: {
      unit: "rem",
      values: { xs: 0, sm: Number.parseFloat(sm), md: Number.parseFloat(md), lg: Number.parseFloat(lg), xl: Number.parseFloat(xl) },
    },
    shadows,
    // MUI's numeric shape API uses pixels. Convert the shared rem radius at the CSS reference size.
    shape: { borderRadius: Number.parseFloat(tokens.borderRadius.control) * 16 },
  };
}

export function createMuiTheme(tokens: SemanticTokens = semanticTokens, mode: ColorMode = "light"): Theme {
  return createTheme({
    ...createMuiThemeOptions(tokens),
    palette: createMuiPalette(tokens, mode),
  });
}
