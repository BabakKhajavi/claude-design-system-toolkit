---
name: css-modules
description: Build or extend token-backed CSS Modules themes and guide component styling in React and Next.js. Use for CSS custom properties, theme and brand switching, SSR-safe provider integration, and CSS Modules component conventions.
---

# CSS Modules support

Use this skill independently or from another design system workflow. Accept the consuming configuration path and, in a monorepo, identify the application that will render the theme and the package that owns it. Limit generation to the design system's theme layer.

## Validate and inspect

1. Resolve plugin resources under `${CLAUDE_PLUGIN_ROOT}`. Locate the existing `design-system.config.json` using the scaffolder's root convention. Run `node "${CLAUDE_PLUGIN_ROOT}/dist/validate-config.mjs" "$config_file"`. When the caller provides a repository boundary that differs from CLI discovery, use the bundle's `validateConfigFile(configFile, { repositoryRoot })` export with that absolute path. Require `valid: true` and, for the CLI, exit code 0. Stop and report invalid configuration or a `styling` value other than `css-modules`.
2. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/inspect-project.mjs" "$target_directory"` and examine the owning package if separate. Identify the framework, router, CSS Modules conventions, global CSS entry points, and existing type-check and test commands.
3. Resolve `project.root` from the repository root. Use its `themes/` directory, or `src/themes/` under the design system package when `project.type` is `monorepo`. Verify that output paths are within the repository and have no symlinked components or incompatible file types.
4. Inspect existing token exports, custom properties, provider scope, theme and brand selection, global styles, and CSS cascade order. Preserve existing values, names, styles, and public APIs. If token foundations are missing, use the `design-tokens` supporting skill within the caller's authorized scope or report the prerequisite.

## Generate the theme layer

Use `${CLAUDE_PLUGIN_ROOT}/templates/css-modules/themes/` and the consuming project's shared token barrel. Reuse equivalent files and make additive edits. Preserve the project's import conventions and CSS variable namespace. Keep raw design values and palette composition in the token layer.

The templates provide `createThemeCss`, a pure stylesheet generator, and `DesignSystemThemeProvider`, a controlled React boundary that renders `data-ds-theme`, `data-theme`, and an optional `data-brand`. CSS custom properties come from the generated stylesheet and follow the selected attributes. Add the generator, provider, and barrel only when needed, and produce one derived global stylesheet (normally `theme.css`) or use the existing equivalent output.

| Strategy | Stylesheet inputs |
| --- | --- |
| `single` | Supply the resolved default token set as `base`, or use the shared defaults. Emit only the base rule. |
| `light-dark` | Supply the shared base and resolved `modes.light` and `modes.dark` palettes. Use the existing control to update the provider's `theme` prop. |
| `multi-brand` | Supply each actual brand's resolved base palette and any supported modes under `brands`. Use the existing control to update `brand` and, where supported, `theme`. Report missing customer palette inputs before generating rules for that brand. |

The stylesheet shares layout variables across variants. Color rules apply in base, global mode, brand base, and brand-mode order. When a brand supports a mode, supply its complete resolved palette for that mode. Pass only configured brand IDs and supported modes through the application controls. Compose palettes in the token layer with `createSemanticTokens` or the customer's equivalent. A brand identifier in the template uses letters, digits, underscores, or hyphens and starts with a letter or digit.

Use the existing TypeScript/build tooling to load the generator and resolved tokens. Write the result of `createThemeCss(palettes)` to the derived stylesheet. Regenerate from tokens when they change and leave identical output untouched. Preserve authored CSS by using a separate generated output if needed. Avoid adding resets, dependencies, theme controls, or per-brand files just to apply a strategy. Keep edits inside the theme layer and report conflicts that require changing an existing public API.

## Global styles and SSR integration

Give the calling workflow the following integration guidance. Keep application entry points unchanged during this skill.

- **React.** Import the derived global stylesheet once through the existing application CSS entry point. For SSR, include it in the server document or build-managed CSS assets so it applies on first paint. Mount the provider around the subtree that consumes the variables.
- **Next.js App Router.** Import the global stylesheet from the relevant root layout. Keep static layouts and token resolution server-compatible. Put client state and event handlers for interactive switching in a Client Component, and pass serializable initial brand and mode values to it. [Next.js App Router CSS](https://nextjs.org/docs/app/getting-started/css)
- **Next.js Pages Router.** Import the global stylesheet in `pages/_app` and apply the provider around the page tree there. Use the existing page data or deterministic defaults for the first render. [Next.js Pages Router CSS](https://nextjs.org/docs/pages/getting-started/css)
- **Next.js hybrid.** Both router entry points need the same derived stylesheet and initial-selection contract. Validate each router separately and keep one theme scope per rendered tree unless there is an intentional nested scope.
- **Hydration.** Render the same initial `data-theme` and `data-brand` on the server and on the first client render. Prefer a server-known preference when the app already has one. Otherwise use a stable default, then read browser-only preferences after hydration. Preserve any compatible first-paint solution. Keep React props as the owner of the provider attributes and avoid competing DOM writes. For portals, use a host inside the theme boundary or provide a matching scope around their rendered content. [React hydration](https://react.dev/reference/react-dom/client/hydrateRoot)

## Component styling standards

- Place component-local rules in a colocated `Component.module.css`. Import its class map in the component and use semantic properties such as `var(--ds-color-text)` and `var(--ds-spacing-content-gap)`. Resolve new design values in the shared token layer before using them in CSS. Keep global selectors and global theme rules centralized.
- Prefer mobile-first layouts, fluid sizing, logical properties, and the project's existing media or container query conventions. CSS custom properties can be used in declarations inside queries. For token-backed thresholds, use a project-supported build-time approach that resolves the shared breakpoint values into query conditions. Keep one breakpoint definition.
- Map typed variants and sizes to explicit module classes. Compose base, variant, state, and caller classes with the project's existing helper or a simple class join. Use CSS Modules composition when the installed toolchain and cascade conventions support it. Forward `className` to the documented root and preserve DOM props, event handlers, and semantics.
- Forward refs to the documented element. Use a typed `forwardRef` where React 18 compatibility is required. Use the consumer's typed React 19 ref-prop pattern where supported. Preserve existing ref behavior when wrapping components.
- Use semantic elements, keyboard-operable controls, accessible names, visible `:focus-visible` styling, and token-backed contrast across modes and brands. Preserve native disabled behavior and respect reduced motion. Treat ARIA and data attributes as explicit state contracts.

## Validate and report

Run the owning package's existing TypeScript compiler or type-check command and confirm the generated modules are included. Use existing CSS lint, build, and test commands where available and confirm the stylesheet is accepted by the bundler. Smoke-test that generated variables match the shared tokens and that only configured variant selectors are present. Exercise an SSR render and hydrate with the same selection. Verify mode and brand switches update attributes and computed styles, and check first-paint styles, focus, and contrast on representative routes. In a hybrid project, cover both routers. Report skipped checks and unrelated failures separately.

Report the strategy, the repository-relative theme directory, created, updated, and skipped paths, and validation results. A repeat run with the same inputs should yield no file changes.
