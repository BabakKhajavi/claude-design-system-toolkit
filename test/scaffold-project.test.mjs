import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { scaffoldProject } from "../scripts/scaffold-project.mjs";

const cli = fileURLToPath(new URL("../scripts/scaffold-project.mjs", import.meta.url));
const defaults = JSON.parse(readFileSync(new URL("../schemas/design-system.defaults.json", import.meta.url), "utf8"));
const layout = ["components", "themes", "tokens", "tokens/primitives", "tokens/semantic", "tokens/components", "hooks", "utils"];
const atomic = ["atoms", "molecules", "organisms", "templates"].map(name => `components/${name}`);

function fixture(t, config = defaults, configDirectory = "") {
  const temp = mkdtempSync(path.join(tmpdir(), "scaffold-design-system-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = path.join(temp, "repo");
  mkdirSync(path.join(root, ".git"), { recursive: true });
  mkdirSync(path.join(root, configDirectory), { recursive: true });
  const file = path.join(root, configDirectory, "design-system.config.json");
  writeFileSync(file, JSON.stringify(config));
  return { temp, root, file };
}

function run(cwd, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
  assert.equal(result.stderr, "");
  return { status: result.status, report: JSON.parse(result.stdout) };
}

test("previews and creates the React atomic layout without modifying existing files on a repeat run", t => {
  const { temp, root, file } = fixture(t);
  const source = path.join(root, defaults.project.root);
  const preview = run(temp, "--dry-run", path.relative(temp, file));
  assert.equal(preview.status, 0);
  assert.equal(preview.report.dryRun, true);
  assert.deepEqual(preview.report.created, []);
  assert.deepEqual(readdirSync(root).sort(), [".git", "design-system.config.json"]);

  const first = run(temp, file);
  assert.equal(first.status, 0);
  assert.deepEqual(first.report.created, preview.report.planned);
  assert.deepEqual(first.report.failed, []);
  assert.equal(first.report.created.length, layout.length + atomic.length + 3);
  for (const directory of [...layout, ...atomic]) assert(existsSync(path.join(source, directory)), directory);
  const entry = path.join(source, "index.ts");
  assert.equal(readFileSync(entry, "utf8"), "export {};\n");
  writeFileSync(entry, 'export const existing = true;\n');

  const repeat = scaffoldProject(file);
  assert.deepEqual(repeat.created, []);
  assert.deepEqual(repeat.planned, []);
  assert.deepEqual(repeat.failed, []);
  assert.equal(repeat.skipped.length, first.report.created.length);
  assert.equal(readFileSync(entry, "utf8"), 'export const existing = true;\n');
});

test("creates a flat Next.js monorepo structure relative to the workspace root", t => {
  const project = { type: "monorepo", root: "packages/design-system" };
  const { root, file } = fixture(t, { ...defaults, framework: "nextjs", router: "app", architecture: "flat", project }, "apps/web");
  const result = scaffoldProject(file);
  assert.deepEqual(result.failed, []);
  assert.equal(result.created.length, layout.length + 4);
  const source = path.join(root, project.root, "src");
  for (const directory of layout) assert(existsSync(path.join(source, directory)), directory);
  assert.deepEqual(readdirSync(path.join(source, "components")), []);
  assert.equal(readFileSync(path.join(source, "index.ts"), "utf8"), "export {};\n");
  assert(!existsSync(path.join(root, "apps/web", project.root)));
  assert(!existsSync(path.join(root, project.root, "index.ts")));
});

test("rejects invalid configurations, malformed JSON, and traversal before writing", t => {
  const { root, temp, file } = fixture(t, { ...defaults, router: "app" });
  const mismatch = run(temp, file);
  assert.equal(mismatch.status, 1);
  assert(mismatch.report.failed.some(error => error.instancePath === "/router"));

  writeFileSync(file, JSON.stringify({ ...defaults, project: { ...defaults.project, root: "../outside" } }));
  const traversal = scaffoldProject(file);
  assert(traversal.failed.some(error => error.code === "unsafe-path"));

  writeFileSync(file, "{");
  const malformed = run(temp, file);
  assert.equal(malformed.status, 1);
  assert.equal(malformed.report.failed[0].code, "invalid-json");
  assert.equal(run(temp).status, 1);
  assert.equal(run(temp, "missing.json").status, 1);
  assert.deepEqual(readdirSync(root).sort(), [".git", "design-system.config.json"]);
  assert.deepEqual(readdirSync(temp), ["repo"]);
});

test("stops at symlinks and conflicting entries without writing other scaffold paths", t => {
  const { root, temp, file } = fixture(t);
  const outside = path.join(temp, "outside");
  const source = path.join(root, defaults.project.root);
  mkdirSync(outside);
  mkdirSync(source, { recursive: true });
  symlinkSync(outside, path.join(source, "tokens"), "dir");
  writeFileSync(path.join(source, "hooks"), "existing");
  writeFileSync(path.join(outside, "public.ts"), "external");
  symlinkSync(path.join(outside, "public.ts"), path.join(source, "index.ts"), "file");

  for (const args of [[file], ["--dry-run", file]]) {
    const outcome = run(temp, ...args);
    assert.equal(outcome.status, 1);
    assert.equal(outcome.report.failed.length, 3);
    assert.deepEqual(outcome.report.created, []);
  }
  assert.deepEqual(readdirSync(source).sort(), ["hooks", "index.ts", "tokens"]);
  assert.deepEqual(readdirSync(outside), ["public.ts"]);
  assert.equal(readFileSync(path.join(outside, "public.ts"), "utf8"), "external");
});
