#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dependencyFields = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];
const ignoredDirectories = new Set([
  "node_modules",
  "bower_components",
  "vendor",
  "dist",
  "build",
  "out",
  "coverage",
  "storybook-static",
  "target",
]);
const lockfiles = {
  npm: ["package-lock.json", "npm-shrinkwrap.json"],
  pnpm: ["pnpm-lock.yaml"],
  yarn: ["yarn.lock"],
  bun: ["bun.lock", "bun.lockb"],
};
const configExtension = String.raw`(?:[cm]?[jt]s|json|ya?ml)`;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function createInspection(root) {
  const issues = [];
  const manifests = new Map();

  function readText(relative) {
    try {
      return readFileSync(path.join(root, relative), "utf8");
    } catch (error) {
      if (error.code !== "ENOENT")
        issues.push({ path: relative, message: error.message });
      return null;
    }
  }

  function readJson(relative) {
    const source = readText(relative);
    if (source === null) return null;
    try {
      const value = JSON.parse(source.replace(/^\uFEFF/, ""));
      if (!isObject(value)) throw new Error("Expected a JSON object");
      return value;
    } catch (error) {
      issues.push({ path: relative, message: error.message });
      return null;
    }
  }

  function readManifest(relative) {
    if (!manifests.has(relative)) manifests.set(relative, readJson(relative));
    return manifests.get(relative);
  }

  const files = new Set();
  const directories = new Set();
  function scan(relative = "") {
    let entries;
    try {
      entries = readdirSync(path.join(root, relative), { withFileTypes: true });
    } catch (error) {
      issues.push({ path: relative || ".", message: error.message });
      return;
    }

    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const child = path.posix.join(relative, entry.name);
      if (entry.isDirectory()) {
        if (
          ignoredDirectories.has(entry.name) ||
          (entry.name.startsWith(".") && entry.name !== ".storybook")
        )
          continue;
        directories.add(child);
        scan(child);
      } else if (entry.isFile() || entry.isSymbolicLink()) {
        files.add(child);
      }
    }
  }

  function installedVersion(projectRoot, name) {
    if (
      !/^(?:@[\w.-]+\/)?[\w.-]+$/.test(name) ||
      name.split("/").some((part) => part === "." || part === "..")
    ) {
      return null;
    }
    // Direct manifest reads also work for packages that hide package.json via exports.
    let directory = projectRoot;
    while (true) {
      const manifest = readManifest(
        path.posix.join(directory, "node_modules", name, "package.json"),
      );
      if (manifest)
        return typeof manifest.version === "string" ? manifest.version : null;
      if (directory === ".") return null;
      directory = path.posix.dirname(directory);
    }
  }

  function dependencies(projectRoot, manifest) {
    const declarations = new Map();
    for (const field of dependencyFields) {
      if (!isObject(manifest?.[field])) continue;
      for (const [name, version] of Object.entries(manifest[field])) {
        if (typeof version !== "string") continue;
        if (!declarations.has(name)) declarations.set(name, {});
        declarations.get(name)[field] = version;
      }
    }
    return Object.fromEntries(
      [...declarations.keys()].sort().map((name) => [
        name,
        {
          declared: declarations.get(name),
          installed: installedVersion(projectRoot, name),
        },
      ]),
    );
  }

  return {
    issues,
    files,
    directories,
    scan,
    readText,
    readJson,
    readManifest,
    dependencies,
  };
}

function workspacePatterns(manifest, pnpmSource) {
  const declared = manifest?.workspaces;
  const patterns = Array.isArray(declared) ? declared : declared?.packages;
  const pnpmPatterns = [];
  // Workspace YAML commonly uses a block list or an inline list under the top-level packages key.
  const lines = pnpmSource?.split(/\r?\n/) ?? [];
  const header = lines.findIndex(line => /^packages[ \t]*:/.test(line));
  if (header !== -1) {
    const inline = lines[header].replace(/^packages[ \t]*:[ \t]*/, "").trim();
    const block = [];
    for (const line of lines.slice(header + 1)) {
      if (/^\s*(?:#.*)?$/.test(line)) continue;
      const item = line.match(/^\s*-[ \t]+(.+)$/);
      if (item) block.push(item[1]);
      else if (/^\S/.test(line)) break;
    }
    const entries = inline.startsWith("[")
      ? inline
          .slice(1, inline.lastIndexOf("]"))
          .split(/,(?=(?:[^"'\n]*["'][^"'\n]*["'])*[^"'\n]*$)/)
      : block;
    for (const entry of entries) {
      const value = entry.trim().match(/^(?:'([^']+)'|"([^"]+)"|([^#]+))/);
      const pattern = value && (value[1] ?? value[2] ?? value[3]).trim();
      if (pattern) pnpmPatterns.push(pattern);
    }
  }
  return {
    packageJson: Array.isArray(patterns)
      ? patterns.filter((value) => typeof value === "string")
      : [],
    pnpm: pnpmPatterns,
  };
}

function matchesWorkspace(directory, patterns) {
  let included = false;
  for (const pattern of patterns) {
    const excluded = pattern.startsWith("!");
    const glob = (excluded ? pattern.slice(1) : pattern)
      .replace(/^\.\//, "")
      .replace(/\/+$/, "");
    if (glob && path.posix.matchesGlob(directory, glob)) included = !excluded;
  }
  return included;
}

function detectPackageManager(manifest, files) {
  const declared =
    typeof manifest?.packageManager === "string"
      ? manifest.packageManager
      : null;
  const match = declared?.match(/^(npm|pnpm|yarn|bun)@(.+)$/);
  const detected = Object.entries(lockfiles).flatMap(([name, candidates]) => {
    const evidence = candidates.filter((file) => files.has(file));
    if (name === "pnpm" && files.has("pnpm-workspace.yaml"))
      evidence.push("pnpm-workspace.yaml");
    if (name === "yarn")
      evidence.push(...[".pnp.cjs", ".pnp.js"].filter(file => files.has(file)));
    return evidence.length ? [{ name, files: evidence }] : [];
  });
  const conflict =
    detected.length > 1 ||
    Boolean(match && detected.some((candidate) => candidate.name !== match[1]));
  return {
    name:
      match?.[1] ??
      (!declared && detected.length === 1 ? detected[0].name : null),
    version: match?.[2].split("+")[0] ?? null,
    status: conflict
      ? "conflict"
      : declared && !match
        ? "unknown"
        : match || detected.length
          ? "detected"
          : "missing",
    declared,
    candidates: detected,
  };
}

function inspectPackage(inspection, projectRoot, manifest, files, directories) {
  const dependencies = inspection.dependencies(projectRoot, manifest);
  const names = Object.keys(dependencies);
  const configs = (name) =>
    files.filter((file) =>
      new RegExp(`^${name}\\.${configExtension}$`).test(file),
    );
  const framework =
    names.includes("next") || configs("next\\.config").length
      ? "nextjs"
      : names.includes("react") || names.includes("react-dom")
        ? "react"
        : null;
  const app = ["app", "src/app"].filter((directory) =>
    directories.has(directory),
  );
  const pages = ["pages", "src/pages"].filter((directory) =>
    directories.has(directory),
  );
  const router =
    framework === "nextjs"
      ? app.length && pages.length
        ? "hybrid"
        : app.length
          ? "app"
          : pages.length
            ? "pages"
            : null
      : framework === "react"
        ? "none"
        : null;

  const sourceFiles = files.filter(
    (file) =>
      /\.[cm]?[jt]sx?$/.test(file) &&
      !/(?:^|\/)[^/]+\.config\.[^.]+$|(?:^|\/)\.[^/]+\/|(?:^|\/)next-env\.d\.ts$/.test(
        file,
      ),
  );
  const typescript = sourceFiles.some(
    (file) => /\.[cm]?tsx?$/.test(file) && !/\.d\.[cm]?ts$/.test(file),
  );
  const javascript = sourceFiles.some((file) => /\.[cm]?jsx?$/.test(file));
  const tsconfig = files.filter((file) =>
    /^tsconfig(?:\.[^/]+)?\.json$/.test(file),
  );
  const jsconfig = files.filter((file) =>
    /^jsconfig(?:\.[^/]+)?\.json$/.test(file),
  );
  const language =
    typescript || tsconfig.length
      ? "typescript"
      : javascript || jsconfig.length
        ? "javascript"
        : null;

  const cssModules = files.filter((file) =>
    /\.module\.(?:css|scss|sass|less|styl)$/.test(file),
  );
  const tailwindConfigs = configs("tailwind\\.config");
  const mui = names.filter((name) => /^@(?:mui|material-ui)\//.test(name));
  const tailwind = names.filter(
    (name) => name === "tailwindcss" || name.startsWith("@tailwindcss/"),
  );
  const jestConfigs = configs("jest\\.config");
  const vitestConfigs = files
    .filter((file) =>
      /^(?:vitest\.(?:config|workspace)|vite\.config)\.[cm]?[jt]s$/.test(file),
    )
    .filter(
      (file) =>
        file.startsWith("vitest.") ||
        /(?:from\s*['"]vitest\/config['"]|\btest\s*:)/.test(
          inspection.readText(path.posix.join(projectRoot, file)) ?? "",
        ),
    );
  const storybookDependencies = names.filter(
    (name) => name === "storybook" || name.startsWith("@storybook/"),
  );
  const storybookConfigs = files.filter((file) =>
    /^\.storybook\/(?:main|preview|manager)\.[^/]+$/.test(file),
  );
  const designSystemConfigs = files.filter((file) => {
    const name = path.posix.basename(file);
    return (
      /^\.?(?:design-system|designsystem)(?:\.config)?\.(?:[cm]?[jt]s|jsonc?|ya?ml)$/.test(
        name,
      ) ||
      /(?:^|\/)(?:\.?design-system)\/config\.(?:[cm]?[jt]s|jsonc?|ya?ml)$/.test(
        file,
      ) ||
      /^\.design-system(?:rc(?:\.(?:jsonc?|ya?ml))?)?$/.test(name)
    );
  });
  const sourceDirectories = [...directories].filter((directory) =>
    /^(?:src|app|pages|components|lib|source|stories|styles|tests|__tests__)(?:$|\/(?:app|pages|components|lib|stories|styles|tests|__tests__)$)/.test(
      directory,
    ),
  );
  const designSystemDirectories = [...directories].filter((directory) =>
    /(?:^|\/)(?:design-system|designsystem|ui|tokens|themes?)$/i.test(
      directory,
    ),
  );
  if (
    /(?:^|\/)(?:design-system|designsystem|ui|tokens|themes?)$/i.test(
      projectRoot,
    )
  ) {
    designSystemDirectories.unshift(".");
  }
  return {
    framework,
    router,
    routerDirectories:
      framework === "nextjs" ? { app, pages } : { app: [], pages: [] },
    language,
    languageEvidence: { typescript, javascript, tsconfig, jsconfig },
    styling: {
      mui: { detected: mui.length > 0, dependencies: mui },
      cssModules: { detected: cssModules.length > 0, files: cssModules },
      tailwind: {
        detected: Boolean(tailwind.length || tailwindConfigs.length),
        dependencies: tailwind,
        configs: tailwindConfigs,
      },
    },
    testing: {
      jest: {
        detected:
          names.includes("jest") ||
          names.includes("@jest/core") ||
          Boolean(jestConfigs.length || manifest?.jest),
        configs: jestConfigs,
      },
      vitest: {
        detected: names.includes("vitest") || vitestConfigs.length > 0,
        configs: vitestConfigs,
      },
      reactTestingLibrary: names.includes("@testing-library/react"),
    },
    storybook: {
      detected: Boolean(
        storybookDependencies.length || storybookConfigs.length,
      ),
      dependencies: storybookDependencies,
      configs: storybookConfigs,
    },
    designSystem: {
      directories: designSystemDirectories,
      configs: designSystemConfigs,
    },
    sourceDirectories,
    dependencies,
  };
}

export function inspectProject(target = process.cwd()) {
  const root = path.resolve(target);
  if (!statSync(root).isDirectory())
    throw new Error("Target must be a directory");

  const inspection = createInspection(root);
  const { files, directories } = inspection;
  inspection.scan();
  const manifest = inspection.readManifest("package.json");
  const pnpmWorkspace = files.has("pnpm-workspace.yaml");
  const patterns = workspacePatterns(
    manifest,
    pnpmWorkspace ? inspection.readText("pnpm-workspace.yaml") : null,
  );
  const nx =
    files.has("nx.json") ||
    Boolean(manifest?.dependencies?.nx || manifest?.devDependencies?.nx) ||
    [...files].some((file) => path.posix.basename(file) === "project.json");
  const turbo =
    files.has("turbo.json") ||
    files.has("turbo.jsonc") ||
    Boolean(manifest?.dependencies?.turbo || manifest?.devDependencies?.turbo);
  const workspaceDeclared =
    (typeof manifest?.workspaces === "object" &&
      manifest.workspaces !== null) ||
    pnpmWorkspace;
  const nxProjects = new Map();
  if (nx) {
    for (const file of ["workspace.json", "angular.json"]) {
      if (!files.has(file)) continue;
      const projects = inspection.readJson(file)?.projects;
      if (!isObject(projects)) continue;
      for (const [name, project] of Object.entries(projects)) {
        const directory = typeof project === "string" ? project : project?.root;
        if (typeof directory !== "string") continue;
        const normalized = path.posix.normalize(directory).replace(/\/$/, "");
        if (directories.has(normalized))
          nxProjects.set(normalized, {
            ...(isObject(project) ? project : {}),
            name,
          });
      }
    }
  }

  const workspaceRoots = [...directories].filter((directory) => {
    const packageFile = path.posix.join(directory, "package.json");
    return (
      nxProjects.has(directory) ||
      (nx && files.has(path.posix.join(directory, "project.json"))) ||
      (files.has(packageFile) &&
        (matchesWorkspace(directory, patterns.packageJson) ||
          matchesWorkspace(directory, patterns.pnpm) ||
          (!workspaceDeclared &&
            /^(?:apps|applications|packages|libs|libraries)\/.+/.test(
              directory,
            ))))
    );
  });
  const workspaceSet = new Set(workspaceRoots);
  const scopes = new Map(
    [".", ...workspaceRoots].map((directory) => [
      directory,
      { files: [], directories: new Set() },
    ]),
  );
  function assign(relative, isDirectory) {
    let owner = path.posix.dirname(relative);
    while (owner !== "." && !workspaceSet.has(owner))
      owner = path.posix.dirname(owner);
    if (isDirectory && workspaceSet.has(relative)) return;
    const local = owner === "." ? relative : relative.slice(owner.length + 1);
    const scope = scopes.get(owner);
    if (isDirectory) scope.directories.add(local);
    else scope.files.push(local);
  }
  for (const file of files) assign(file, false);
  for (const directory of directories) assign(directory, true);

  function inspectScope(directory, packageManifest) {
    const scope = scopes.get(directory);
    return inspectPackage(
      inspection,
      directory,
      packageManifest,
      scope.files,
      scope.directories,
    );
  }

  const projects = workspaceRoots.map((directory) => {
    const packageManifest = inspection.readManifest(
      path.posix.join(directory, "package.json"),
    );
    const project =
      inspection.readJson(path.posix.join(directory, "project.json")) ??
      nxProjects.get(directory);
    const findings = inspectScope(directory, packageManifest);
    const type =
      project?.projectType === "application"
        ? "application"
        : project?.projectType === "library"
          ? "package"
          : /^(?:apps|applications)\//.test(directory) ||
              findings.framework === "nextjs"
            ? "application"
            : /^(?:packages|libs|libraries)\//.test(directory) ||
                packageManifest?.exports ||
                packageManifest?.main
              ? "package"
              : "unknown";
    return {
      path: directory,
      name: packageManifest?.name ?? project?.name ?? null,
      type,
      ...findings,
    };
  });

  return {
    root,
    packageJson: !files.has("package.json")
      ? "missing"
      : manifest
        ? "found"
        : "invalid",
    packageManager: detectPackageManager(manifest, files),
    monorepo: {
      detected: Boolean(workspaceDeclared || projects.length || nx || turbo),
      workspacePatterns: patterns,
      nx,
      turborepo: turbo,
      applications: projects.filter(
        (project) => project.type === "application",
      ),
      packages: projects.filter((project) => project.type === "package"),
      unclassified: projects.filter((project) => project.type === "unknown"),
    },
    project: inspectScope(".", manifest),
    issues: inspection.issues,
  };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    if (process.argv.length > 3)
      throw new Error("Expected at most one target directory");
    process.stdout.write(
      JSON.stringify(inspectProject(process.argv[2]), null, 2) + "\n",
    );
  } catch (error) {
    process.stdout.write(JSON.stringify({ error: error.message }) + "\n");
    process.exitCode = 1;
  }
}
