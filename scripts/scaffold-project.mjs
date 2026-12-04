#!/usr/bin/env node
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateConfig } from "../dist/validate-config.mjs";

const directories = [
  "components", "themes", "tokens", "tokens/primitives", "tokens/semantic",
  "tokens/components", "hooks", "utils",
];
const atomicDirectories = ["atoms", "molecules", "organisms", "templates"]
  .map(name => `components/${name}`);

function newReport(dryRun) {
  return { dryRun, planned: [], created: [], skipped: [], failed: [] };
}

function findRepositoryRoot(configFile) {
  const start = path.dirname(configFile);
  let directory = start;
  while (true) {
    const parent = path.dirname(directory);
    try {
      lstatSync(path.join(directory, ".git"));
      return directory;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    if (parent === directory) return start;
    directory = parent;
  }
}

function operationsFor(config, repositoryRoot) {
  const base = path.resolve(repositoryRoot, config.project.root);
  const source = config.project.type === "monorepo" ? path.join(base, "src") : base;
  const relative = path.relative(repositoryRoot, source);
  // Include intermediate directories so every write has a corresponding operation.
  const operations = [];
  let prefix = "";
  for (const segment of relative.split(path.sep).filter(Boolean)) {
    prefix = path.posix.join(prefix, segment);
    operations.push({ type: "directory", path: prefix });
  }
  const layout = config.architecture === "atomic" ? [...directories, ...atomicDirectories] : directories;
  for (const directory of layout) {
    operations.push({ type: "directory", path: path.posix.join(prefix, directory) });
  }
  operations.push({ type: "file", path: path.posix.join(prefix, "index.ts") });
  return operations;
}

function entryAt(location) {
  try {
    return lstatSync(location);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return null;
  }
}

function checkEntry(entry, expectedType) {
  if (!entry) return;
  if (entry.isSymbolicLink()) throw new Error("Scaffold paths cannot contain symbolic links");
  const matches = expectedType === "directory" ? entry.isDirectory() : entry.isFile();
  if (!matches) throw new Error(`Expected a ${expectedType} at the scaffold path`);
}

function recordFailure(report, operation, error) {
  report.failed.push({ ...operation, code: error.code ?? "scaffold-error", message: error.message });
}

function preflight(root, operations, report) {
  const blocked = new Set();
  for (const operation of operations) {
    const parent = path.posix.dirname(operation.path);
    if (blocked.has(parent)) {
      blocked.add(operation.path);
      continue;
    }

    try {
      const entry = entryAt(path.join(root, operation.path));
      checkEntry(entry, operation.type);
      if (entry) report.skipped.push({ ...operation, reason: "already-exists" });
      else report.planned.push(operation);
    } catch (error) {
      blocked.add(operation.path);
      recordFailure(report, operation, error);
    }
  }
}

function createOperation(root, rootEntry, operation) {
  const currentRoot = lstatSync(root);
  checkEntry(currentRoot, "directory");
  if (currentRoot.dev !== rootEntry.dev || currentRoot.ino !== rootEntry.ino || path.relative(root, realpathSync(root)) !== "") {
    throw new Error("Repository root changed during scaffolding");
  }

  let location = root;
  const segments = operation.path.split("/");
  for (const segment of segments.slice(0, -1)) {
    location = path.join(location, segment);
    const parent = lstatSync(location);
    checkEntry(parent, "directory");
  }
  location = path.join(location, segments.at(-1));
  try {
    if (operation.type === "directory") mkdirSync(location);
    else writeFileSync(location, "export {};\n", { flag: "wx" });
    return true;
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const entry = lstatSync(location);
    checkEntry(entry, operation.type);
    return false;
  }
}

export function scaffoldConfig(config, { repositoryRoot = process.cwd(), dryRun = false } = {}) {
  const report = newReport(dryRun);
  try {
    const root = realpathSync(repositoryRoot);
    const rootEntry = lstatSync(root);
    checkEntry(rootEntry, "directory");
    const validation = validateConfig(config, { repositoryRoot: root });
    if (!validation.valid) {
      report.failed.push(...validation.errors);
      return report;
    }

    preflight(root, operationsFor(config, root), report);
    if (dryRun || report.failed.length) return report;

    for (const operation of report.planned) {
      try {
        if (createOperation(root, rootEntry, operation)) report.created.push(operation);
        else report.skipped.push({ ...operation, reason: "already-exists" });
      } catch (error) {
        recordFailure(report, operation, error);
        break;
      }
    }
  } catch (error) {
    recordFailure(report, {}, error);
  }
  return report;
}

export function scaffoldProject(configFile, { repositoryRoot, dryRun = false } = {}) {
  const report = newReport(dryRun);
  let config;
  let file;
  try {
    file = path.resolve(configFile);
    config = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    repositoryRoot ??= findRepositoryRoot(file);
  } catch (error) {
    if (error instanceof SyntaxError) error.code = "invalid-json";
    recordFailure(report, file ? { path: file } : {}, error);
    return report;
  }

  return scaffoldConfig(config, { repositoryRoot, dryRun });
}

function runCli(args) {
  const dryRun = args.includes("--dry-run");
  const paths = args.filter(arg => arg !== "--dry-run");
  if (paths.length !== 1 || paths[0].startsWith("-") || args.length > (dryRun ? 2 : 1)) {
    const report = newReport(dryRun);
    report.failed.push({ code: "usage", message: "Usage: node scaffold-project.mjs <configuration-file> [--dry-run]" });
    return report;
  }
  return scaffoldProject(paths[0], { dryRun });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = runCli(process.argv.slice(2));
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.exitCode = result.failed.length ? 1 : 0;
}
