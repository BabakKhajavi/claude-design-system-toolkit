---
name: init
description: Inspect and initialize an enterprise-ready design system for React and Next.js projects.
disable-model-invocation: true
---

# Design System Initialization

Initialize a configurable design system within the consuming project.

## 1. Load Plugin Resources

Use `${CLAUDE_PLUGIN_ROOT}` to resolve plugin resources.

Read:

- `${CLAUDE_PLUGIN_ROOT}/schemas/design-system.schema.json`
- `${CLAUDE_PLUGIN_ROOT}/schemas/design-system.defaults.json`

Treat the schema as the configuration contract and the defaults as fallback recommendations.

Use `${CLAUDE_PLUGIN_ROOT}/dist/validate-config.mjs` for deterministic validation. For every validation, pass the absolute path to the consuming repository root as `repositoryRoot`. In a monorepo, use the workspace root even when a specific application or package is selected.

For an existing or saved configuration, set `config_file` to its path and `repository_root` to the root established above. Run:

```bash
node --input-type=module -e '
  import { pathToFileURL } from "node:url";
  const [validator, configFile, repositoryRoot] = process.argv.slice(2);
  const { validateConfigFile } = await import(pathToFileURL(validator).href);
  const result = validateConfigFile(configFile, { repositoryRoot });
  console.log(JSON.stringify(result));
  process.exitCode = result.valid ? 0 : 1;
' -- init-validation "${CLAUDE_PLUGIN_ROOT}/dist/validate-config.mjs" "$config_file" "$repository_root"
```

Require exit code 0 and a JSON result with `valid: true`. If validation fails, use the reported `errors` to resolve the issues and rerun validation before proceeding. If the validator cannot run or the errors cannot be resolved, report the blocker and stop.

## 2. Inspect the Target Project

Run the inspector exactly as shown in its own tool call. Use its exit status to decide whether inspection failed. Keep optional file checks and output truncation out of this call.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/inspect-project.mjs" "$(pwd)"
```

Analyze the returned JSON to identify:

- Framework and routing strategy
- Language and dependency versions
- Package manager
- Monorepo structure
- Existing styling system
- Testing framework
- Storybook configuration
- Existing design system
- Repository conventions

Do not modify files during inspection.

If inspection fails, report the issue and stop.

If the project is a monorepo, ask the developer to select the target application or shared package. Inspect the selected target before continuing.

## 3. Validate Project Compatibility

Supported frameworks:

- React with TypeScript
- Next.js with TypeScript
  - App Router
  - Pages Router
  - Hybrid Router

Supported styling systems:

- MUI
- CSS Modules

If the project is unsupported, explain the limitation and stop.

Do not automatically migrate frameworks, styling systems, or dependencies.

## 4. Resolve Existing Configuration

Check for `design-system.config.json` at the repository root, or workspace root for a monorepo. Set `config_file` to the absolute path and use this check in a separate tool call.

```bash
if [ -e "$config_file" ] || [ -L "$config_file" ]; then
  printf '%s\n' 'Existing configuration found'
else
  printf '%s\n' 'First run with no existing configuration'
fi
```

On a first run, continue to the project summary and collect preferences for a new configuration.
Use the check above for this optional file. Avoid `ls` since a missing file makes it exit with an error.

If found:

- Read the existing configuration and validate it using the bundled validator before reusing any of its decisions.
- If it is invalid, report the errors and work with the developer to resolve them in a proposed correction. Validate that correction using the temporary-file procedure in step 9 before reusing it. Leave the existing file untouched until the developer explicitly approves a validated proposal.
- If it is valid and compatible with the inspected target, summarize its current settings and offer one decision through AskUserQuestion. Present the same options in the conversation if the tool is unavailable.

  - **Keep config and show scaffold command (Recommended)**. Keep the validated configuration as saved and end init by showing `/design-system:scaffold` as the next command. Explain that scaffold previews changes and asks for approval. Skip the preference questions and save approval because this choice makes no edits. The developer invokes scaffold separately.
  - **Change settings**. Use the saved values as the starting point, ask which settings to change, then validate the updated proposal and request explicit approval before saving it.
  - **Cancel**. End init without editing the file.

- Surface any compatibility conflict before offering to continue to scaffold. Never overwrite the existing file without explicit approval.

Resolve configuration using the following priority:

1. Explicit developer selections
2. Existing design system configuration
3. Detected repository conventions
4. Plugin defaults

## 5. Present Project Summary

Display a concise summary of the detected project.

Include:

- Framework and router
- Language
- Package manager
- Project structure
- Existing styling
- Existing testing framework
- Existing Storybook setup

Clearly distinguish detected facts from recommendations.

## 6. Collect Developer Preferences

Use the AskUserQuestion tool for interactive selections when available. Otherwise, ask through the conversation.

Ask at most four questions per AskUserQuestion call. When more choices are needed, wait for the current answers and ask the remaining questions in a separate call. Only ask follow-up questions about the testing framework or accessibility standard when the corresponding feature is enabled.

Use detected facts for fields such as framework, router, and language. Treat detected styling and Storybook setup as evidence for recommendations.

On a first run, collect every applicable choice below before showing a proposal. An explicit answer from this run counts. Project findings, defaults, unsaved answers from earlier runs, and dismissed prompts do not count as answers. Offer a recommended option for each choice. If an answer is missing, ask again or stop if the developer cancels.

Use this order for first-run questions:

1. Styling system, component architecture, theming strategy, and Storybook.
2. Design system location, branding and color tokens, unit testing, and accessibility validation.
3. Follow-ups for any custom location or branding, and the testing framework and accessibility standard when enabled. Ask in batches of at most four and wait for each batch.

Confirm the target workspace when applicable. Classify the detected project as an application, monorepo, or standalone package and ask the developer to resolve any ambiguity. Identify fixed schema settings such as TypeScript, React Testing Library when testing is enabled, and the three-layer token strategy in the summary.

### Styling System

- MUI (default)
- CSS Modules

Recommend the existing styling system when compatible.

### Design Tokens

Tell the developer that the configuration uses three-layer design tokens: primitives, semantic tokens, and component tokens. The schema supports this single strategy, so present it as a fixed convention without a selection prompt. Include it in the proposed settings summary.

Ask which palette source to use. Offer **Reuse existing branding** when found, **Use toolkit defaults**, and **Provide brand colors**. Record the decision as `tokens.branding.source` using `existing`, `defaults`, or `custom`.

For custom branding, ask for primary and any other semantic colors to override as hex values. For light/dark, ask which colors vary by mode. For multi-brand, ask for intended brand identifiers and the colors for each brand and applicable mode, or which existing brand definitions to reuse. Ask explicitly which remaining roles or palettes may inherit defaults. Save supplied overrides under `tokens.branding.colors`, `modes`, or `brands` as appropriate. Explain that scaffold will apply the choices when it generates or integrates tokens.

When multi-brand is selected, confirm whether to reuse existing brand definitions, supply new ones, or defer named brands and start with the toolkit palette. When the developer chooses existing branding, confirm the palette or token source if there is more than one candidate, and record the chosen repository-relative path or palette identifier in `tokens.branding.existingSource`. Describe any deferred work in the proposal.

### Component Architecture

- Atomic Design (default)
- Flat component structure

### Theming Strategy

- Single theme (default)
- Light/Dark mode
- Multi-brand

### Storybook

- Enabled (default)
- Disabled

Show whether Storybook was detected when asking. This choice controls whether scaffold sets up or reuses Storybook for the design system.

### Unit Testing

- Enabled (default)
- Disabled

If enabled, select:

- Jest + React Testing Library
- Vitest + React Testing Library

Prefer the existing testing framework.

For new configurations, recommend Vitest for Vite-based React and Jest for Next.js.

### Accessibility Validation

- Enabled (default)
- Disabled

If enabled, select:

- WCAG 2.2 AA (default)
- WCAG 2.1 AA

Basic accessibility best practices remain mandatory regardless of this selection.

## 7. Resolve Design System Location

Use the following defaults:

- React application: `src/design-system`
- Next.js with src directory: `src/design-system`
- Next.js without src directory: `design-system`
- Monorepo: `packages/design-system`

Preserve existing design system locations when appropriate.

Ask the developer to choose the recommended location or enter a custom repository-relative path. Get the choice before presenting the proposal. For a monorepo, clarify that the selected path is the package root and scaffold adds `src/` inside it.

Store the location relative to the configuration file's repository root.

Keep the design system outside Next.js routing directories.

## 8. Establish Architecture Conventions

For Atomic Design, use:

```text
design-system/
├── components/
│   ├── atoms/
│   ├── molecules/
│   ├── organisms/
│   └── templates/
├── themes/
├── tokens/
├── hooks/
├── utils/
└── index.ts
```

For flat architecture, organize individual component directories directly under `components/`.

Use three-layer design tokens:

- Primitive tokens
- Semantic tokens
- Component tokens

Introduce component-specific tokens only when necessary.

Do not create these directories during this initialization phase.

## 9. Generate Proposed Configuration

Construct the proposed configuration using the schema and resolved preferences.

Ensure:

- All required properties are present.
- All values conform to the schema.
- Framework and router values are consistent.
- Testing options are consistent.
- The design system path is repository-relative and does not escape the repository.
- No unsupported properties are introduced.

Validate the proposed JSON before presenting it for approval. Pass the exact proposed JSON to the command below via standard input, replacing the placeholder with the proposal. The command creates and removes the temporary file and directory outside the consuming repository. It explicitly passes the consuming repository root so that `project.root` is checked against the intended location.

```bash
node --input-type=module -e '
  import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
  import { tmpdir } from "node:os";
  import path from "node:path";
  import { pathToFileURL } from "node:url";
  const [validator, root] = process.argv.slice(2);
  const repositoryRoot = realpathSync(root);
  const tempRoot = realpathSync(tmpdir());
  const relative = path.relative(repositoryRoot, tempRoot);
  if (relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative)) {
    throw new Error("Select a temporary directory outside the consuming repository.");
  }
  const { validateConfigFile } = await import(pathToFileURL(validator).href);
  const tempDirectory = mkdtempSync(path.join(tempRoot, "design-system-config-"));
  try {
    const configFile = path.join(tempDirectory, "design-system.config.json");
    writeFileSync(configFile, readFileSync(0), { mode: 0o600 });
    const result = validateConfigFile(configFile, { repositoryRoot });
    console.log(JSON.stringify(result));
    process.exitCode = result.valid ? 0 : 1;
  } finally {
    rmSync(tempDirectory, { recursive: true, force: true });
  }
' -- init-validation "${CLAUDE_PLUGIN_ROOT}/dist/validate-config.mjs" "$repository_root" <<'PROPOSED_JSON'
<exact proposed JSON>
PROPOSED_JSON
```

If validation fails, resolve the errors and retry with a fresh temporary file. Repeat validation whenever the proposal changes.

Present the proposed JSON configuration to the developer.

Request explicit developer approval for the validated proposal before writing any project files.

## 10. Persist Configuration

After approval, create or update:

`design-system.config.json`

Place it in the consuming repository root.

For a monorepo, use the workspace root.

Do not write configuration into the plugin installation directory.

Read the saved file back and confirm it matches the approved configuration.

Validate the saved file again with the bundled validator and the same repository root. If the readback differs or validation fails, report the issue and resolve it before proceeding. Any change to the approved configuration requires a newly validated proposal and explicit developer approval before writing.

## 11. Report Results

Report initialization success only after the saved configuration matches the approved proposal and passes deterministic validation.

Display a concise initialization summary containing:

- Configuration file location
- Selected framework and router
- Styling system
- Component architecture
- Design system location
- Theming strategy
- Branding source and custom brand or mode colors, when supplied
- Storybook status
- Testing status
- Accessibility status

Report any unresolved compatibility concerns.

After successful validation, end the summary with this next step:

> Run `/design-system:scaffold` to preview the files, dependencies, and integration changes. Scaffold will ask for approval before applying them.

Present the command for the developer to run.

## Safety Rules

- Never overwrite existing files without approval.
- Never install or upgrade dependencies.
- Never recommend changing the app's TypeScript version or ECMAScript target; record detected versions as facts only.
- Never modify application entry points.
- Never generate components, themes, or tokens.
- Never create design system directories during this phase.
- Never modify plugin resources.
- Respect existing repository conventions.
- Do not claim automated schema validation has passed unless a validator was actually executed.

The only permitted project modification in this phase is the approved design-system.config.json file.
