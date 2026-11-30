import test from "node:test";
import assert from "node:assert/strict";
import { toSarif } from "../src/sarif.js";

const f = (o = {}) => ({ rule: "item-allergens-undeclared", severity: "error", message: "m", path: "section[0].item[1]", ...o });

test("valid SARIF 2.1.0 envelope", () => {
  const s = toSarif([f()], "menu.json");
  assert.equal(s.version, "2.1.0");
  assert.equal(s.runs[0].tool.driver.name, "menu-a11y-engine");
});

test("severities map to SARIF levels", () => {
  const s = toSarif([f(), f({ severity: "warn" }), f({ severity: "info" })], "m.json");
  assert.deepEqual(s.runs[0].results.map((r) => r.level), ["error", "warning", "note"]);
});

test("menu file is the artifact, JSON path is the logical location", () => {
  const loc = toSarif([f()], "menus/dinner.json").runs[0].results[0].locations[0];
  assert.equal(loc.physicalLocation.artifactLocation.uri, "menus/dinner.json");
  assert.equal(loc.logicalLocations[0].fullyQualifiedName, "section[0].item[1]");
});

test("artifact URIs are relative and never leak an absolute path", async () => {
  const { artifactUri } = await import("../src/sarif.js");
  const { join } = await import("node:path");
  assert.equal(artifactUri(join(process.cwd(), "examples", "my menu.json")), "examples/my%20menu.json");
  assert.equal(artifactUri("/Users/someone/secret/menu.json"), "menu.json");
  assert.ok(!artifactUri("../../x.json").startsWith(".."));
});

test("the JSON path leads the message and fingerprints keep findings apart", () => {
  const s = toSarif([f(), f({ path: "section[1].item[0]" })], "menu.json");
  const [a, b] = s.runs[0].results;
  assert.ok(a.message.text.startsWith("[section[0].item[1]] "));
  assert.notDeepEqual(a.partialFingerprints, b.partialFingerprints);
});

test("from the filesystem root, or with GITHUB_WORKSPACE set, the uri stays safe and relative", async () => {
  const { artifactUri } = await import("../src/sarif.js");
  const here = process.cwd();
  try {
    process.chdir("/");
    assert.equal(artifactUri("/Users/someone/repo/menu.json"), "menu.json");
  } finally {
    process.chdir(here);
  }
  const saved = process.env.GITHUB_WORKSPACE;
  process.env.GITHUB_WORKSPACE = "/work/repo";
  try {
    assert.equal(artifactUri("/work/repo/data/menu.json"), "data/menu.json");
  } finally {
    if (saved === undefined) delete process.env.GITHUB_WORKSPACE; else process.env.GITHUB_WORKSPACE = saved;
  }
});
