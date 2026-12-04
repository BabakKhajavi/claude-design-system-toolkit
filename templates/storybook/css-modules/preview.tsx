import { DesignSystemThemeProvider } from "../src/design-system/themes";
import "../src/design-system/themes/theme.css";
import { createThemePreview } from "./themePreview";

// Supply only mode and brand identifiers present in the generated stylesheet.
const preview = { ...createThemePreview(DesignSystemThemeProvider) };
export default preview;
