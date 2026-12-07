---
name: create-component
description: Plan and generate a new accessible, typed component in a scaffolded React or Next.js design system, with approved exports, tests, and stories as configured.
argument-hint: "<describe the component and its behavior>"
disable-model-invocation: true
---

# Create a design system component

Run on explicit invocation of `/design-system:create-component`. Use the natural-language request below as the requirements. If it is empty, ask for the component's intended purpose and behavior. The request starts planning. Approval applies to the proposed API and implementation plan.

$ARGUMENTS

## Inspect and verify prerequisites

1. Resolve plugin resources under `${CLAUDE_PLUGIN_ROOT}` and treat them as read-only. Locate `design-system.config.json` at the consuming repository or workspace root, as described by the scaffold skill. If it is missing, direct the developer to `/design-system:init` and stop. Set `config_file` and `repository_root` to the absolute paths. Use the same repository boundary as the scaffolder and validate before proceeding.

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/dist/validate-config.mjs" "$config_file"
   node "${CLAUDE_PLUGIN_ROOT}/scripts/inspect-project.mjs" "$repository_root"
   node "${CLAUDE_PLUGIN_ROOT}/scripts/scaffold-project.mjs" "$config_file" --dry-run
   ```

   Run the commands in order. Require a valid configuration, successful inspection, and a successful dry-run with an empty `failed` array. Report errors and resolve target or configuration ambiguity before any changes. For a monorepo inspect the owning package and the consuming app when relevant. Verify installed React, Next.js, MUI, and test tooling versions where applicable. Use the project's resolution tooling when the inspector cannot determine an installed version.

2. Resolve the design system source at `project.root`, appending `src/` for monorepos. Check the dry-run for missing structure and verify the component area, semantic tokens, selected theme/provider, public entry point, and any enabled test or Storybook setup. If required foundations are missing, direct the developer to `/design-system:scaffold` and stop. Accept established equivalent paths only after verifying their purpose and public imports. Reuse the existing infrastructure and preserve customer theme values.
3. Search existing implementations, aliases, tests, stories, and public exports by name and behavior, including the workspace's shared components. If an equivalent already exists, show how to use it and stop generation. If the request would change an existing component or collides with a file or public name, report it and resolve the collision without extending that component. Prefer composing existing pieces when a distinct public component is justified.

## Propose the API and get approval

For Atomic Design, choose the smallest appropriate category based on the component's role and existing conventions. Use `components/atoms/`, `components/molecules/`, `components/organisms/`, or `components/templates/`. For flat architecture, use the established location directly under `components/`. Preserve existing naming, file layout, and import patterns.

Present the component name, purpose, path, classification, public props and types, defaults, states, variants, callbacks, composition and reuse, and any class or style escape hatch. Describe accessibility behavior, the ref target if exposed, the server/client boundary, and token sources. List the exact files and exports to add or amend, the configured tests and stories to add, and the validation commands. Identify any blocking prerequisite. Ask for explicit developer approval and wait before writing. Reconfirm approval if there is a material change to the API or file scope.

## Generate the approved component

1. Apply the component engineering instructions from `design-system:mui` or `design-system:css-modules`, according to `styling`. Delegate styling decisions to the selected skill while keeping theme setup out of this workflow. Adapt the matching starter under `${CLAUDE_PLUGIN_ROOT}/templates/<styling>/components/`. The sample name, root element, ref API, and styling are placeholders. Generate only the behavior and files needed for the approved component.
2. Match the app's existing language level. Generated and edited code must use only syntax, compiler options, and APIs supported by the TypeScript version installed in the owning package and by its existing ECMAScript target (`tsconfig` `target`/`lib`, Browserslist, Babel or SWC config, and `engines.node`). Never install, upgrade, or recommend a different TypeScript version or target to make generated code compile. If the level cannot be determined, report it and use conservative syntax. Use strong TypeScript types and the appropriate semantic element or installed library component. Prefer existing composition, native semantics, keyboard and focus behavior, and established theme or semantic tokens. Forward only supported DOM or library props. Preserve documented event handlers, accessibility attributes, and the caller's style override contract. Expose a typed ref only when it has a public purpose, using the React and library-compatible pattern for the documented target.
3. Keep server-compatible components server-compatible when possible. For Next.js App Router and hybrid consumers, place `"use client"` at the smallest necessary boundary for hooks, event handlers, or client-only styling APIs. Keep props crossing that boundary serializable and compose interactive callbacks inside client code. Preserve client directives in published entry points when the package build requires them. Follow the installed MUI version's component and slot contracts when wrapping MUI. [Next.js server and client components](https://nextjs.org/docs/app/getting-started/server-and-client-components) · [React refs](https://react.dev/reference/react/forwardRef)
4. If `testing.enabled` is true, apply `design-system:component-testing` to add behavior-focused tests for the approved public API using the configured runner and existing theme-aware helper. If `storybook.enabled` is true, apply `design-system:storybook` to add typed stories for the approved variants, states, and relevant interactions. Use the existing catalog, router settings, and accessibility setup. Skip either step when disabled.
5. Add the component and public prop types to the applicable barrels and package entry points. Preserve existing export names and behavior. Verify destinations and public names again before writing. Keep edits within regular, repository-contained paths and stop at a collision or unsafe symlink. Preserve unrelated edits and application entry points. A repeat invocation for an equivalent component should reuse it and leave no file changes.

Use Claude Code's **Skill** tool with the discovered plugin-qualified names when available. Pass the approved component scope, configuration, package, and paths. Before approval, read supporting files for planning guidance only. If the tool is unavailable, read the corresponding `SKILL.md` under `${CLAUDE_PLUGIN_ROOT}/skills/` and apply its relevant instructions inline where permitted. Respect skill access restrictions. [Claude Code skill discovery and invocation](https://code.claude.com/docs/en/skills)

## Validate and report

Run the owning package's available type check, lint, relevant tests, and build. Validate story indexing or the Storybook build when available and enabled. Verify the component resolves through the approved public import. Fix errors introduced by the generated code within the approved scope, then rerun the affected checks. Report pre-existing failures separately when verified. Stop on blocking failures and list partial changes and checks that did not run.

Report repository-relative generated, updated, and skipped paths, a usage example through the public export, and the observed result of each validation command. Report unresolved issues and claim a pass only for checks that actually ran successfully.
