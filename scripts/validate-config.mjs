#!/usr/bin/env node
import { existsSync, lstatSync, readFileSync, readlinkSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import schema from "../schemas/design-system.schema.json" with { type: "json" };

const validateSchema = new Ajv2020({ allErrors: true }).compile(schema);

function invalid(code, message, instancePath = "") {
  return { valid: false, errors: [{ code, instancePath, message }] };
}

function findRepositoryRoot(configPath) {
  const configDirectory = path.dirname(configPath);
  let directory = configDirectory;
  while (true) {
    if (existsSync(path.join(directory, ".git"))) return directory;
    const parent = path.dirname(directory);
    if (parent === directory) return configDirectory;
    directory = parent;
  }
}

function contains(root, location) {
  const relative = path.relative(root, location);
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

const separator = process.platform === "win32" ? /[/\\]+/ : /\/+/;

function checkPath(root, segments, depth = 0) {
  let location = root;
  for (const segment of segments) {
    if (!segment || segment === ".") continue;
    location = path.join(location, segment);
    if (!contains(root, location)) return "must stay inside the repository";

    let entry;
    try {
      entry = lstatSync(location);
    } catch (error) {
      // New design-system directories may not exist yet.
      if (error.code === "ENOENT") continue;
      throw error;
    }

    if (entry.isSymbolicLink()) {
      if (depth >= 40) return "could not resolve the symbolic links";
      const target = readlinkSync(location);
      const parent = path.dirname(location);
      if (!contains(root, path.resolve(parent, target))) return "must stay inside the repository";
      let targetSegments = [...path.relative(root, parent).split(separator), ...target.split(separator)];
      if (path.isAbsolute(target)) {
        const anchor = path.parse(target).root;
        const rootDepth = root.slice(path.parse(root).root.length).split(separator).filter(Boolean).length;
        const absoluteSegments = target.slice(anchor.length).split(separator).filter(Boolean);
        const prefix = path.join(anchor, ...absoluteSegments.slice(0, rootDepth));
        if (path.relative(root, prefix) !== "") return "must stay inside the repository";
        targetSegments = absoluteSegments.slice(rootDepth);
      }
      const unsafe = checkPath(root, targetSegments, depth + 1);
      if (unsafe) return unsafe;
      // Resolve through the OS to catch dangling links and platform-specific paths.
      location = realpathSync(location);
      if (!contains(root, location)) return "must stay inside the repository";
    }
  }
  return null;
}

function checkProjectRoot(projectRoot, repositoryRoot) {
  if (
    projectRoot.includes("\0") ||
    path.posix.isAbsolute(projectRoot) ||
    path.win32.isAbsolute(projectRoot) ||
    /^[a-z]:/i.test(projectRoot) ||
    (process.platform !== "win32" && projectRoot.includes("\\"))
  ) {
    return "must be a repository-relative path using forward slashes";
  }

  try {
    const root = realpathSync(repositoryRoot);
    if (!statSync(root).isDirectory()) return "repository root must be a directory";
    // Check both the supplied path and its lexical normalization. Consumers may
    // pass the path to Node directly or normalize it before filesystem access.
    return checkPath(root, projectRoot.split(separator)) ??
      checkPath(root, path.normalize(projectRoot).split(separator));
  } catch (error) {
    return `could not verify repository containment (${error.code ?? error.message})`;
  }
}

export function validateConfig(config, { repositoryRoot = process.cwd() } = {}) {
  const valid = validateSchema(config);
  const errors = valid ? [] : validateSchema.errors.map(
    ({ instancePath, schemaPath, keyword, message, params }) =>
      ({ code: keyword, instancePath, schemaPath, message, params }),
  );

  if (typeof config?.project?.root === "string" && config.project.root.length > 0) {
    const message = checkProjectRoot(config.project.root, repositoryRoot);
    if (message) errors.push({ code: "unsafe-path", instancePath: "/project/root", message });
  }

  return { valid: errors.length === 0, errors };
}

export function validateConfigFile(configFile, { repositoryRoot } = {}) {
  if (typeof configFile !== "string" || configFile.length === 0) {
    return invalid("usage", "Expected a configuration file path");
  }

  const file = path.resolve(configFile);
  let source;
  try {
    source = readFileSync(file, "utf8");
  } catch (error) {
    return invalid(error.code === "ENOENT" ? "file-not-found" : "file-read-error", error.message);
  }

  let config;
  try {
    config = JSON.parse(source.replace(/^\uFEFF/, ""));
  } catch (error) {
    return invalid("invalid-json", error.message);
  }
  return validateConfig(config, { repositoryRoot: repositoryRoot ?? findRepositoryRoot(file) });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const result = process.argv.length === 3
    ? validateConfigFile(process.argv[2])
    : invalid("usage", "Usage: node validate-config.mjs <configuration-file>");
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.exitCode = result.valid ? 0 : 1;
}
