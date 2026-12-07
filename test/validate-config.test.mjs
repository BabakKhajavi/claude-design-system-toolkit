import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { validateConfig, validateConfigFile } from "../scripts/validate-config.mjs";

const defaults = JSON.parse(readFileSync(new URL("../schemas/design-system.defaults.json", import.meta.url), "utf8"));
const bundle = fileURLToPath(new URL("../dist/validate-config.mjs", import.meta.url));

function fixture(t) {
  const directory = realpathSync(mkdtempSync(path.join(tmpdir(), "validate-design-system-")));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const repositoryRoot = path.join(directory, "repo");
  mkdirSync(path.join(repositoryRoot, ".git"), { recursive: true });
  return { directory, repositoryRoot };
}

test("validates supported configurations without changing them", () => {
  const config = structuredClone(defaults);
  const expected = structuredClone(config);
  assert.deepEqual(validateConfig(config), { valid: true, errors: [] });
  assert.deepEqual(config, expected);

  for (const router of ["app", "pages", "hybrid"]) {
    assert.equal(validateConfig({ ...config, framework: "nextjs", router, testing: { enabled: false } }).valid, true);
  }
});

test("reports invalid values, unknown fields, and missing properties without applying defaults", () => {
  const config = { ...defaults, language: "javascript", extra: true, testing: { enabled: true } };
  delete config.tokens;
  const result = validateConfig(config);
  assert.equal(result.valid, false);
  assert(result.errors.some(error => error.code === "const" && error.instancePath === "/language"));
  assert(result.errors.some(error => error.code === "additionalProperties"));
  assert(result.errors.some(error => error.code === "required" && error.params.missingProperty === "tokens"));
  for (const property of ["framework", "library"]) {
    assert(result.errors.some(error => error.instancePath === "/testing" && error.params?.missingProperty === property));
  }
  assert.deepEqual(config.testing, { enabled: true });
  assert.equal(Object.hasOwn(config, "tokens"), false);
});

test("rejects framework and router mismatches", () => {
  for (const [framework, router] of [["react", "pages"], ["nextjs", "none"]]) {
    const result = validateConfig({ ...defaults, framework, router });
    assert.equal(result.valid, false);
    assert(result.errors.some(error => error.instancePath === "/router"));
  }
});

test("validates optional branding choices in the source and bundled validators", async () => {
  const { validateConfig: validateBundledConfig } = await import("../dist/validate-config.mjs");
  const examples = [
    [{ source: "existing" }, true],
    [{ source: "existing", existingSource: "src/theme/palette.ts" }, true],
    [{ source: "defaults" }, true],
    [{
      source: "custom",
      colors: { primary: "#23534f" },
      modes: { dark: { background: "#111" } },
      brands: { example: { modes: { light: { secondary: "#456789" } } } },
    }, true],
    [{ source: "custom" }, false],
    [{ source: "defaults", colors: { primary: "#23534f" } }, false],
    [{ source: "defaults", existingSource: "src/theme/palette.ts" }, false],
    [{ source: "custom", colors: { primary: "blue" } }, false],
    [{ source: "custom", colors: { unknownRole: "#23534f" } }, false],
    [{ source: "custom", brands: { "bad brand": { colors: { primary: "#23534f" } } } }, false],
  ];
  for (const validate of [validateConfig, validateBundledConfig]) {
    for (const [branding, valid] of examples) {
      assert.equal(validate({ ...defaults, tokens: { ...defaults.tokens, branding } }).valid, valid);
    }
  }
});

test("contains project roots and symlink chains within the repository", t => {
  const { directory, repositoryRoot } = fixture(t);
  const outside = path.join(directory, "outside");
  mkdirSync(outside);
  mkdirSync(path.join(repositoryRoot, "src"));
  symlinkSync("src", path.join(repositoryRoot, "internal"), "dir");
  symlinkSync(outside, path.join(repositoryRoot, "external"), "dir");
  symlinkSync("external", path.join(repositoryRoot, "chain"), "dir");
  symlinkSync(repositoryRoot, path.join(outside, "back"), "dir");
  symlinkSync("external/back", path.join(repositoryRoot, "round-trip"), "dir");
  symlinkSync("../outside/missing", path.join(repositoryRoot, "dangling"), "dir");

  function validateRoot(root) {
    return validateConfig({ ...defaults, project: { ...defaults.project, root } }, { repositoryRoot });
  }

  for (const root of [".", "src/new/design-system", "internal/new", "src/../new"]) {
    assert.deepEqual(validateRoot(root), { valid: true, errors: [] }, root);
  }
  for (const root of [
    "../outside", "src/../../outside", outside, "C:/outside", "C:outside",
    "external/new", "external/../src", "chain/new", "round-trip/src", "dangling/new",
  ]) {
    const result = validateRoot(root);
    assert.equal(result.valid, false, root);
    assert(result.errors.some(error => error.code === "unsafe-path" && error.instancePath === "/project/root"), root);
  }
});

test("reports file errors and runs the standalone bundle from an unrelated working directory", t => {
  const { directory, repositoryRoot } = fixture(t);
  const configDirectory = path.join(repositoryRoot, ".config");
  mkdirSync(configDirectory);
  const file = path.join(configDirectory, "design-system.json");
  const missing = validateConfigFile(file);
  assert.equal(missing.errors[0].code, "file-not-found");

  const copiedBundle = path.join(directory, "validate-config.mjs");
  copyFileSync(bundle, copiedBundle);
  function run(...args) {
    const result = spawnSync(process.execPath, [copiedBundle, ...args], { cwd: directory, encoding: "utf8" });
    assert.equal(result.stderr, "");
    return { status: result.status, ...JSON.parse(result.stdout) };
  }

  assert.equal(run().errors[0].code, "usage");
  assert.equal(run(file).status, 1);
  writeFileSync(file, "{");
  assert.equal(run(file).errors[0].code, "invalid-json");
  const source = JSON.stringify(defaults);
  writeFileSync(file, source);
  symlinkSync(directory, path.join(repositoryRoot, "src"), "dir");
  const unsafe = run(file);
  assert.equal(unsafe.status, 1);
  assert.equal(unsafe.errors[0].code, "unsafe-path");

  const safeConfig = JSON.stringify({ ...defaults, project: { ...defaults.project, root: "new-dir" } });
  writeFileSync(file, safeConfig);
  assert.deepEqual(run(path.relative(directory, file)), { status: 0, valid: true, errors: [] });
  assert.equal(readFileSync(file, "utf8"), safeConfig);
});
