---
name: storybook
description: Set up or extend Storybook for the configured React or Next.js design system. Use for version-compatible builders, MUI or CSS Modules theme decorators, brand and color-mode toolbars, typed CSF stories, and optional accessibility checks.
---

# Storybook support

Use this skill independently or from a calling workflow with the consuming configuration path and the application or package that owns Storybook. Keep changes within Storybook configuration and requested stories.

## Validate and inspect

1. Resolve plugin resources with `${CLAUDE_PLUGIN_ROOT}`. Run `node "${CLAUDE_PLUGIN_ROOT}/dist/validate-config.mjs" "$config_file"` against the consuming `design-system.config.json`. If the caller supplies a repository boundary different from CLI discovery, use the bundle's `validateConfigFile(configFile, { repositoryRoot })` export with that absolute root. Require a valid configuration. If `storybook.enabled` is false, skip configuration and story generation and preserve existing files.
2. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/inspect-project.mjs" "$target_directory"`. Inspect the actual Storybook owner and the design system package when separate. Check the installed versions of Storybook core, framework adapters, builders, and addons. Check React, Next.js, Node.js, Vite or Webpack, package scripts, workspace setup, module resolution, and peer requirements. If the inspector cannot resolve an installed dependency in a workspace, use the project's package manager resolver. Treat declared ranges and lockfile entries as separate evidence from locally installed versions.
3. Read the existing Storybook config directory, scripts, story globs, aliases, previews, decorators, globals, docs settings, and addon configuration. Preserve compatible tooling and merge only missing behavior. If the requested setup requires a migration, report the conflict and preserve the existing setup until the caller resolves it. Verify destination paths are repository-contained regular directories and files, without symlinked destinations.

## Select a framework and place the files

Use `${CLAUDE_PLUGIN_ROOT}/templates/storybook/`. Keep a compatible installed framework first. For a new setup, select one adapter from the installed or proposed Storybook release line. Verify its peer and engine requirements and documented framework exports.

| Consuming setup | Starter config |
| --- | --- |
| React with Vite | `react-vite/main.ts` uses `@storybook/react-vite`. |
| React with Webpack 5 | `react-webpack5/main.ts` uses `@storybook/react-webpack5` and the SWC compiler addon for a new TypeScript setup. Reuse a compatible existing compiler or preset and preserve loader and alias conventions. |
| Next.js with a compatible Storybook Vite adapter | `nextjs-vite/main.ts` uses `@storybook/nextjs-vite`. Verify the adapter supports the installed Next.js and Vite versions and application features needed by stories. |
| Next.js with a compatible Webpack adapter | `nextjs/main.ts` uses `@storybook/nextjs`. Prefer it when it matches the existing setup or when the required integration depends on Webpack. |

Use the consuming build and Storybook requirements to choose an adapter. Next.js using Turbopack for application builds does not select Storybook's builder. Use versioned framework documentation and keep Storybook core, the chosen adapter, and any addons on compatible release lines. [React Vite](https://storybook.js.org/docs/get-started/frameworks/react-vite) · [React Webpack](https://storybook.js.org/docs/builders/webpack) · [Next.js Vite](https://storybook.js.org/docs/get-started/frameworks/nextjs-vite) · [Next.js Webpack](https://storybook.js.org/docs/get-started/frameworks/nextjs)

Keep the existing config directory, or use `.storybook/` in the application or package that owns Storybook. Locate design system source at the configured repository-relative `project.root`, adding `src/` for a monorepo design system package. Adjust `stories` globs relative to the config directory. In a monorepo, use the package-local config or extend the shared catalog with a scoped glob for the selected package. Preserve workspace resolution and avoid indexing a story twice. Choose the Next.js adapter for a catalog that needs Next.js runtime shims. A standalone catalog of framework-independent React components can keep its compatible React adapter.

- **App Router.** Set `parameters.nextjs.appDirectory: true` at preview level when the catalog exclusively uses App Router, or at the story or component level for stories using `next/navigation`. Keep stories client-renderable. Supply serializable fixtures at client boundaries and use the adapter's documented navigation mocks.
- **Pages Router.** Use the adapter's Pages Router context for `next/router` and leave `appDirectory` off.
- **Hybrid.** Select the router per story or component. Avoid a global App Router default that would incorrectly affect Pages Router stories. Verify representative stories for both router contexts. Keep server-only integration, data loaders, and full-app SSR validation in the consuming application's test workflows. [Next.js router story parameters](https://storybook.js.org/docs/get-started/frameworks/nextjs-vite)

## Reuse the design system theme

Copy `shared/themePreview.tsx`, `shared/framework-types.ts`, and only the selected styling preview into the Storybook config directory where equivalents are missing. Export types from the same adapter used in `main.ts`. Adjust the theme import to the actual design system barrel. Integrate the resulting decorator, global types, and initial globals with any existing preview settings. Preserve decorator order, existing toolbar IDs and defaults, and existing theme ownership. Reuse the provider and existing token palettes. Use the MUI or CSS Modules supporting skill when theme foundations are missing.

- **MUI.** Wrap stories with the real `DesignSystemThemeProvider`. Populate the preview's theme registry with existing token-backed MUI theme objects. Resolve a brand/mode choice once per combination through the existing factory. Use concrete palette modes for toolbar-controlled stories so a system preference does not replace the selected mode. Preserve proven style insertion and portal behavior.
- **CSS Modules.** Import the derived global theme stylesheet once in the preview and wrap the story in the real provider. Ensure configured brand and mode identifiers match the CSS selectors. Give portals the intended theme scope where necessary.
- **`single`.** Use the default theme and omit toolbar options.
- **`light-dark`.** Pass `{ modes: ["light", "dark"] }` as the second argument to `createThemePreview`, using the existing default first.
- **`multi-brand`.** Supply `brands` with existing `{ value, title }` entries and the intended default first. Add a mode toolbar only for supported mode choices. Use common mode choices across selectable brands and verify their combinations. Report missing palettes or brand data. The shared helper shows a control only when multiple choices exist.

The toolbar template uses `globalTypes` and `initialGlobals`. In older Storybook releases, adapt defaults to the installed globals API and preserve the existing configuration. Use built-in toolbar support where available. [Storybook toolbars and globals](https://storybook.js.org/docs/essentials/toolbars-and-globals)

## Write typed stories

Use typed CSF with `satisfies Meta<typeof Component>` and `StoryObj<typeof meta>`. Adapt `stories/Button.stories.tsx` to an existing component. Use the selected Storybook framework import and a supported test API. Storybook 9 and 10 support the template's `storybook/test` imports. For Storybook 8, use the installed `@storybook/test` API when compatible. Preserve the project's existing story format when adapting it.

- For Atomic Design, categorize explicit titles under `Atoms/`, `Molecules/`, `Organisms/`, or `Templates/` according to the component's existing role. For flat architecture, follow the existing catalog or use `Components/`. Preserve stable story IDs and public links when existing titles are present.
- Use representative default args and named stories for meaningful variants and states. Document component purpose, public props, constraints, and accessibility behavior. Use controls for meaningful editable props. Keep fixtures deterministic and avoid exposing internal props as controls.
- Prefer existing documentation conventions. Use Autodocs tags or MDX only when the compatible docs addon is enabled or explicitly requested.
- Write focused interaction stories using accessible queries scoped to the story canvas, awaited user interactions, and meaningful assertions. Use supported Storybook spies for callbacks. Follow the component-testing skill for more comprehensive RTL coverage and avoid duplicating its tests.
- If `accessibility.enabled` is true and Storybook audits are requested or already enabled, reuse the compatible accessibility addon or propose `@storybook/addon-a11y`. Merge the output of `accessibility/accessibility.ts` into preview parameters using the configured WCAG standard, preserving existing rules and justified exceptions. Leave existing audits intact when configuration disables generating new ones. Automated checks supplement manual keyboard, focus, and contrast review. [Storybook accessibility tests](https://storybook.js.org/docs/writing-tests/accessibility-testing)

## Validate and report

Keep dependencies minimal. For a future authorized setup, propose only missing Storybook core, one adapter and any required builder peers, plus optional docs, interactions, or accessibility tooling required by the project. Use the repository's package manager and workspace scope. Preserve working addons and avoid adding duplicate theme or test tooling.

Run the owning package's type check and a production Storybook build using existing scripts or the installed CLI, such as `storybook build --config-dir .storybook`. Verify story indexing, the selected framework and theme decorator, variant and state stories, and any configured accessibility addon. In a browser, check toolbar switching, CSS or MUI rendering, and a representative play interaction. For hybrid catalogs, check the App Router and Pages Router contexts separately. Report commands and outcomes, including checks that could not run.

Report the selected framework, installed versions, repository-relative files added or reused, and any integration gaps. Repeat execution with identical inputs should leave the catalog unchanged.
