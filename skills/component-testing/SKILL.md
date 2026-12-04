---
name: component-testing
description: Set up or extend behavior-driven React component tests with Jest or Vitest and React Testing Library. Use for React and Next.js component tests, shared theme-aware render utilities, and optional automated accessibility checks.
---

# Component testing

Use independently or from another workflow. Accept the configuration path and the package that owns the component tests. Limit changes to test infrastructure and requested tests. Keep application entry points and production theme code intact.

## Validate configuration and inspect existing tooling

1. Resolve plugin resources with `${CLAUDE_PLUGIN_ROOT}`. Run the bundled `dist/validate-config.mjs` against the consuming `design-system.config.json`. When the caller supplies a repository root beyond CLI discovery, use the bundle's `validateConfigFile(configFile, { repositoryRoot })` export with that absolute root. Require `valid: true`. Stop on invalid or missing configuration. If `testing.enabled` is false, skip generation and leave existing tests in place. Otherwise use `testing.framework` and `testing.library` to select Jest or Vitest with React Testing Library.
2. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/inspect-project.mjs" "$target_directory"` and inspect the owning package, workspace scripts, lockfile, installed versions, existing runner configs, environments, transforms, filename patterns, TypeScript paths, setups, and render helpers. A root config can serve multiple packages. Preserve current runner projects, environments, aliases, transforms, coverage, and setup order. If the configured runner conflicts with the existing tests, report it and resolve the intended package and runner before generating setup. Keep migrations and replacement of existing tooling outside this skill.
3. Verify the installed Node.js, React, React DOM, Next.js, runner, test environment, and related tooling versions against local package exports and their peer and engine requirements. Keep the React DOM version aligned with React and match `jest-environment-jsdom` to the installed Jest release. Preserve a compatible locked toolchain. Use version-appropriate tooling for new dependencies and verify the chosen config loads.

## Select templates

Start from `${CLAUDE_PLUGIN_ROOT}/templates/testing/`. These paths assume a package-root config with setup files under `test/`. Adapt them to existing conventions. Copy only the chosen runner's config, its setup, and any missing shared helpers. Extend an existing config with focused additions. A repeat run with the same inputs should yield no changes.

| Project and runner | Configuration and setup |
| --- | --- |
| React + Jest | Use `jest/jest.config.cjs`, `jest/setup.ts` as `test/setup.ts`, and the SWC transform if the package has no compatible existing transformer. Use `jest/resolve-source.cjs` as `test/resolve-source.cjs` where explicit relative `.js` imports target TypeScript source. Reuse the existing CSS mapper or use the template's `identity-obj-proxy` mapping for CSS imports. |
| Next.js + Jest | Use `next-jest/jest.config.cjs` and the same Jest setup and optional resolver. Set the `next/jest` directory to the Next.js app for workspace execution. Let Next.js configure its transforms and built-in stylesheet and asset mocks. Preserve existing aliases and avoid adding the separate React SWC transform on top. |
| React or Next.js + Vitest | Use `vitest/vitest.config.mts` and `vitest/setup.ts` as `test/setup.ts`. Reuse the existing Vite React plugin and merge test options into an existing Vite or Vitest config when possible. Retain the project's aliases and CSS handling. With explicit Vitest imports, register cleanup as shown. If test globals and automatic RTL cleanup are already enabled, keep a single cleanup registration. |

The Jest setup uses global Jest matchers. With `injectGlobals: false`, use `@testing-library/jest-dom/jest-globals`, import hooks and assertions from `@jest/globals`, and register RTL cleanup explicitly if absent. With Vitest, use `@testing-library/jest-dom/vitest` and include the setup file in test type checking. Verify those entry points exist in the installed matcher version. Use a supported equivalent for older versions. [Testing Library jest-dom setup](https://github.com/testing-library/jest-dom#usage)

The template smoke-test baseline used Node 24, React 19, RTL 16, and jest-dom 6 with Jest 30 or Vitest 4 and Vite 7. The Next.js fixture used Next.js 16. Use the consumer's compatible versions and check matcher peer ranges as well as the runner's requirements before proposing new dependencies.

For both Next.js routers, test synchronous components and client behavior with RTL. Mock only the navigation methods a unit test uses, using `next/navigation` for App Router and `next/router` for Pages Router. Keep server data fetching and async Server Components in framework integration or browser tests. Use an integration or browser test for routing, server rendering, actual CSS layout, and hydration. [Next.js Jest guide](https://nextjs.org/docs/app/guides/testing/jest) · [Next.js Vitest guide](https://nextjs.org/docs/app/guides/testing/vitest)

## Reuse the actual theme provider

Use `shared/renderWithProviders.tsx` or extend the existing custom render helper. Bind `createRenderWithProviders` to the project's real `DesignSystemThemeProvider` from the applicable [MUI](../mui/SKILL.md) or [CSS Modules](../css-modules/SKILL.md) workflow. Both support the same render utility. Preserve application-specific providers if the component's behavior requires them.

```tsx
const renderWithTheme = createRenderWithProviders(DesignSystemThemeProvider);
const user = userEvent.setup();
renderWithTheme(<ComponentUnderTest />);
await user.click(screen.getByRole("button", { name: "Save" }));
```

Use a small local wrapper with explicit provider props to test a specific mode or brand. Use a resolved MUI theme object for the MUI provider and the CSS Modules provider's mode and brand props for the CSS Modules scope. Tests that assert visual output or computed CSS variable behavior belong in a browser with the actual generated stylesheet. Keep router, server data, and other mocks out of the shared setup unless every test genuinely needs them.

## Behavior-driven test standards

- Cover the public behavior a user can observe. Query by role and accessible name, label, or visible text. Use `findBy*` for asynchronous appearance, `queryBy*` for absence, and test IDs when semantic queries are unavailable.
- Create a fresh `userEvent.setup()` instance per test and await interactions. Test relevant keyboard paths and focus in addition to pointer interaction. Use lower-level events when user-event cannot model the required interaction.
- Cover relevant default, disabled, loading, error, selected, and empty states through visible output or accessibility semantics. Assert callbacks and their meaningful arguments after the corresponding interaction. When refs are part of the public API, verify they reach the documented element and support the promised behavior, such as focusing it.
- Prefer realistic fixtures, native React and browser behavior, and narrow mocks at external boundaries. Avoid asserting private state, generated class names, DOM nesting, or exact component markup unless the structure is itself a public contract. Avoid broad snapshots and test each distinct behavior once.
- When automated accessibility audits are requested or already configured and accessibility is enabled, use `accessibility/auditAccessibility.ts` with `axe-core` or reuse the existing adapter. Assert an empty `violations` list for the rendered scope. Include portal content in the audit target where applicable. The jsdom helper defaults to skipping color contrast, which needs a browser. Keep manual keyboard, focus, contrast, and assistive technology checks in the appropriate validation workflow.

## Dependency and execution plan

For future orchestration, propose only missing dev dependencies for the selected package. Use its existing package manager and workspace scope, for example `npm install -D <missing-deps>`, `pnpm add -D <missing-deps>`, `yarn add -D <missing-deps>`, or `bun add -d <missing-deps>`. Keep versions compatible with the existing toolchain. Review the proposed manifest and lockfile changes before installing as part of an authorized workflow.

- Common as needed: `@testing-library/react`, `@testing-library/dom` when required as a peer, `@testing-library/jest-dom`, and `@testing-library/user-event` with the `setup()` API. Reuse the project's React, React DOM, and TypeScript packages and type declarations.
- Jest: `jest`, a matching `jest-environment-jsdom`, and Jest globals types when using global test APIs in TypeScript. React projects using the supplied transform need `@swc/jest` and `@swc/core`, plus `identity-obj-proxy` when using the supplied CSS mapper. The Next.js template uses the installed Next.js transform.
- Vitest: `vitest`, a compatible `vite` and `@vitejs/plugin-react` when using the supplied config, and `jsdom` for this template's environment. Optional accessibility audits require `axe-core` unless supplied by the existing tooling.

Use existing package scripts or invoke the installed runner from the owning package. Jest uses `jest` for one run and `jest --watch` for watch mode. Vitest uses `vitest run` for one run and `vitest` for watch mode. For validation, run a representative test through the selected config, then the owning package's type check and broader suite. Check matcher registration, real provider rendering, user interaction and callback assertions, cleanup between tests, and any requested axe audit. In Next.js, verify the config loads and a synchronous test runs from the relevant workspace. Report the selected runner and versions, created or reused files, proposed dependency changes, validation commands and outcomes, and any browser or framework checks that remain.
