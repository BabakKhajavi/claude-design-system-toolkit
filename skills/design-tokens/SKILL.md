---
name: design-tokens
description: Create or extend shared TypeScript design tokens in a configured design system. Use when a developer or another workflow needs primitive, semantic, or component token foundations, including single-theme, light/dark, and multi-brand palettes.
---

# Shared design tokens

Use this skill to work on the consuming project's token layer. It can run independently or be called by another workflow with the consuming workspace and configuration path.

## Validate configuration and resolve the destination

1. Locate the existing `design-system.config.json` from the calling workflow or consuming repository. Use the same root convention as `${CLAUDE_PLUGIN_ROOT}/scripts/scaffold-project.mjs`. Starting from the configuration's directory, use the nearest ancestor with a `.git` directory or file. If there is no Git marker, use the configuration's directory. For a monorepo initialized at the workspace root, use that workspace configuration even when the request came from an application.
2. Set `config_file` to the configuration path and `repository_root` to the absolute consuming repository or workspace root. Run the bundled validator with that root explicitly.

   ```bash
   node --input-type=module -e '
     import { pathToFileURL } from "node:url";
     const [validator, file, repositoryRoot] = process.argv.slice(2);
     const { validateConfigFile } = await import(pathToFileURL(validator).href);
     const result = validateConfigFile(file, { repositoryRoot });
     console.log(JSON.stringify(result));
     process.exitCode = result.valid ? 0 : 1;
   ' -- design-tokens-validation "${CLAUDE_PLUGIN_ROOT}/dist/validate-config.mjs" "$config_file" "$repository_root"
   ```

3. Continue only when the command exits 0 and returns `valid: true`. Report missing configuration, validator failures, and validation errors before stopping. Read the validated configuration for `project.root`, `project.type`, and `theming.strategy`. Leave configuration edits to the initialization workflow.
4. Resolve `project.root` relative to `repository_root`. For `project.type: monorepo`, append `src/tokens` to that design system root. For `application` and `standalone-package`, append `tokens`. Verify existing destination ancestors and target files before writing. Stop on symlinked paths, paths outside the repository, or incompatible file types.

## Inspect existing tokens and select templates

Read `${CLAUDE_PLUGIN_ROOT}/templates/shared/tokens/`, including its primitive, semantic, and component templates and its barrel. Treat these files as the source of the default foundation and public export names for new token modules.

Inspect the destination, its barrels and import consumers, and any token definitions the project already uses. Look for customer palettes, primitive scales, aliases, theme variants, and component tokens. Reuse the established source of truth when it lives elsewhere in the workspace. Preserve values, public names, and import behavior. If conflicting definitions leave the active source unclear, stop and ask the caller or developer which source to use.

## Fill missing foundations

- **Primitives.** Reuse existing raw values and scales. Fill gaps using the template's colors, spacing, typography, breakpoints, shadows, and border radii. Keep raw design values in this layer.
- **Semantic.** Map roles to primitives. Include the template's primary, secondary, background, surface, text, border, error, warning, success, and info colors, with their applicable foreground roles. Prefer customer mappings. For roles that need a new raw value, define it once as a primitive and reference it by name. Check contrast for the foreground and background pairs used by new palettes.
- **Component-specific.** Preserve existing component tokens. Reference semantic roles for new component design decisions whenever a semantic role applies. Use the shared empty component export when there are no concrete component requirements.
- **Language level.** Match the app's existing language level. Generated and edited code must use only syntax, compiler options, and APIs supported by the TypeScript version installed in the owning package and by its existing ECMAScript target (`tsconfig` `target`/`lib`, Browserslist, Babel or SWC config, and `engines.node`). Never install, upgrade, or recommend a different TypeScript version or target to make generated code compile. If the level cannot be determined, report it and use conservative syntax.
- **Modules and exports.** Keep authored tokens strongly typed, readonly, and framework-independent. Preserve runtime immutability for new token objects using the template patterns. Follow the repository's TypeScript module resolution and existing file layout. When the scaffold supplies `primitives/`, `semantic/`, and `components/` directories with no established modules, use an `index.ts` in each directory based on its corresponding template and adjust imports accordingly. Expose each layer and any public types or palette helpers through the token root's `index.ts`. Preserve existing exports and avoid parallel modules or duplicate names.

Create only missing token modules and their parent directories. Extend compatible files with focused additions for missing definitions or exports. Leave existing definitions and unrelated files intact. If integration would require replacing values or changing a public API, report the conflict before editing. A second run with the same inputs should produce no file changes.

## Apply the configured theme strategy

Read `tokens.branding` when present. With `existing`, reuse the selected `existingSource` from the inspected repository, or its active palette when no source was specified. With `defaults`, use toolkit values for new token foundations while preserving existing definitions. With `custom`, use the saved overrides for new or missing definitions. If a saved value conflicts with existing branding, report the conflict for developer review before editing. Configurations without `tokens.branding` use the existing discovery and fallback behavior.

For custom overrides, define each new raw color once in primitives and reference it from the corresponding semantic role. Compose global colors, global mode colors, brand colors, then brand mode colors, with later layers taking precedence. Expose the resolved palettes and brand identifiers through the token layer for the selected styling skill and Storybook.

Use a shared semantic contract across palettes. Reuse the existing theme composition pattern or the template's `createSemanticTokens` API. Keep palette overrides as typed maps of semantic roles to primitive references, and preserve existing precedence.

- `single` — expose one default semantic palette using the customer's mappings where available.
- `light-dark` — reuse existing light and dark mappings. Fill missing light and dark role mappings from suitable primitives while keeping foreground, background, border, and focus roles coherent in each palette.
- `multi-brand` — compose brand overrides with the shared semantic defaults. Use only brand names and branding inputs supplied by the project or caller. When brand inputs are missing, expose the typed override entry point and report the missing inputs instead of inventing brand identities or palettes.

Keep theme providers, styling adapters, component generation, and scaffold orchestration outside this workflow.

## Validate and report

Run the consuming project's configured type-check command for the package that owns the tokens. If no dedicated command exists, use an already-installed TypeScript compiler with the package's existing TypeScript configuration and no emit. Verify that the token files are included in the check. Use the repository's package manager and existing scripts without installing dependencies or changing tooling. Fix errors introduced by the token changes and rerun validation. Report unrelated errors separately and state when validation could not run.

Return the token directory and theme strategy, followed by the created, updated, and skipped file paths and the reason for any skip or blocker. Include the validation command and whether it passed, failed, or could not run. Use repository-relative paths for the file report so another workflow can consume it.
