---
name: scaffold
description: Plan and apply a validated design system scaffold, tokens, theme integration, testing, and Storybook in a consuming React or Next.js project after developer approval.
disable-model-invocation: true
---

# Scaffold a design system

Run only when the developer invokes `/design-system:scaffold`. Treat `${CLAUDE_PLUGIN_ROOT}` as the read-only location of scripts, schemas, supporting skills, and templates. Run project commands in the consuming repository or the relevant workspace, and keep all writes out of the plugin installation.

## Inspect and plan

1. Locate the consuming repository and its `design-system.config.json` at the repository root, or workspace root for a monorepo. If the configuration is missing, tell the developer to run `/design-system:init` and stop. Use the same repository boundary as the scaffolder. From the configuration directory, it uses the nearest ancestor containing a `.git` directory or file, or the configuration directory if there is no Git marker. Resolve any workspace or configuration ambiguity before proceeding.
2. Set `repository_root` and `config_file` to absolute paths. Require a successful validator exit and `valid: true`. If validation fails, report the structured errors and stop. Preserve the existing configuration and use its selections.
3. Read the inspector's JSON for package-manager evidence, framework, router, language, package ownership, and existing setup. For a monorepo, identify the design system package and confirm the target application when it is unclear. Inspect the selected application and the package separately where present. Compare detected facts with the validated configuration. Resolve conflicts that affect the plan, including ambiguous package managers, incompatible dependencies, and mismatched framework or router. Preserve existing edits and conventions.
   Match the app's existing language level. Generated and edited code must use only syntax, compiler options, and APIs supported by the TypeScript version installed in the owning package and by its existing ECMAScript target (`tsconfig` `target`/`lib`, Browserslist, Babel or SWC config, and `engines.node`). Never install, upgrade, or recommend a different TypeScript version or target to make generated code compile. If the level cannot be determined, report it and use conservative syntax.

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/dist/validate-config.mjs" "$config_file"
   node "${CLAUDE_PLUGIN_ROOT}/scripts/inspect-project.mjs" "$repository_root"
   node "${CLAUDE_PLUGIN_ROOT}/scripts/scaffold-project.mjs" "$config_file" --dry-run
   ```

   Run each command in order and check its result before continuing. Run the dry-run after resolving repository and target decisions. Require exit code 0, `dryRun: true`, and an empty `failed` array. Use `planned` and `skipped` as the structural preview.

4. Read the applicable supporting skill files from `${CLAUDE_PLUGIN_ROOT}/skills/` for a read-only planning pass. Review the actual target files, existing theme and tooling, and the templates those skills select. The deterministic dry-run covers directories and the initial entry point. Include the rest of the work in the implementation plan.
5. Present the complete plan with:
   - Repository, target application and package, resolved design system source directory, and configuration selections.
   - Each file or directory to create, modify, or skip, including public exports, manifests, lockfiles, theme and token files, and enabled test or Storybook infrastructure.
   - Each missing dependency, compatible version or range, runtime or dev classification, owning workspace, and package-manager command. Include missing workspace wiring only when needed and consistent with repository conventions.
   - Exact application files and provider, CSS import, or cache changes by router. Identify existing integrations to reuse.
   - Validation commands, relevant existing failures or prerequisites, and work that cannot run, such as a catalog build with no eligible stories.
6. Ask for explicit developer approval of the plan. Keep planning read-only until approval. If approval is withheld, stop. If inputs change after approval, revalidate and repeat the dry-run before writing. Get approval for any material change to the plan.

## Apply the approved plan

1. Run the structural scaffolder and record its `created`, `skipped`, and `failed` entries.

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/scaffold-project.mjs" "$config_file"
   ```

   Require exit code 0, `dryRun: false`, and an empty `failed` array. Use the script's repository-relative layout. The source directory is `project.root` with `src/` appended for `project.type: monorepo`.

2. Recheck the approved dependency list. Use the detected package manager and its native workspace commands to install only the compatible dependencies that are still missing in the owning packages. Preserve the existing versions, ranges, resolutions, and lockfile convention. Skip the install if everything needed is available. Stop on peer conflicts or an install failure. Report unexpected manifest or lockfile changes before proceeding.
3. Apply `design-system:design-tokens` to reuse existing branding and fill gaps in the token layers. Apply exactly one styling skill according to `styling`, `design-system:mui` or `design-system:css-modules`. Pass the configuration path, repository root, target application and package, and approved scope to each supporting skill.
4. Integrate the resulting theme using the selected styling skill's version-compatible guidance. Reuse the existing provider boundary and preserve provider order, customer styling, and behavior.

   | Target | Integration |
   | --- | --- |
   | React application | Use the existing app root or provider composition. Use the existing global CSS entry point for CSS Modules and the existing styling cache and SSR pattern where applicable. |
   | Next.js App Router | Use the applicable root layout and keep it server-compatible. Place client theme state and context in a client provider. Import generated CSS at the layout boundary for CSS Modules. Use the compatible App Router cache integration for MUI with Emotion where needed. |
   | Next.js Pages Router | Use the existing `_app` provider boundary and import generated global CSS there for CSS Modules. For MUI with Emotion, update `_document` only if the approved version-compatible SSR integration requires it. Preserve document hooks and cache behavior. |
   | Next.js hybrid | Integrate each router independently with the same theme and initial brand and mode contract. Avoid duplicate providers, stylesheet imports within a router tree, or cache pipelines. |
   | Package with no selected application | Expose the provider through the package and report application wiring as skipped. |

5. If `testing.enabled` is true, apply `design-system:component-testing` with the configured runner. If `storybook.enabled` is true, apply `design-system:storybook`. Preserve disabled or existing tooling. Configure only approved infrastructure and use eligible existing components for any approved stories or component tests.
6. Add missing named exports and type exports to the existing design system barrel and applicable package entry point. Preserve existing names and export behavior. Avoid duplicates and report export conflicts. Do not generate components.

For supporting skills, use Claude Code's **Skill** tool with the discovered plugin-qualified skill name when available. Apply the skill within the approved scope. If the tool is unavailable, read the corresponding `SKILL.md` under `${CLAUDE_PLUGIN_ROOT}/skills/` and follow it inline where permitted. Respect skill access restrictions. The developer command is `/design-system:scaffold`, and supporting skills are discovered from the plugin's `skills/` directory. [Claude Code skills and invocation](https://code.claude.com/docs/en/skills)

Inspect destinations before each edit and preserve user changes, existing theme values, and application architecture. Skip files and integrations already in the desired state. On a blocking failure, stop dependent steps and report changes already made, failed work, and work not run. Leave existing and partial work in place.

## Verify and report

Run available type checking, linting, tests, and builds using the existing scripts or installed tools for the affected package and application. Include Storybook build validation when enabled and runnable. Verify public imports resolve, theme integration works through the normal entry points, and applicable Next.js routers render without hydration or styling regressions. Mark browser checks and other checks that could not run as skipped with a reason.

Report the repository-relative paths created, modified, and skipped, and the dependencies installed with their versions and workspace. List each validation command and its actual outcome, distinguish pre-existing failures from introduced failures where verified, and report unresolved issues or partial changes. Claim a check passed only after it ran successfully.
