import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/index.js", import.meta.url));
const run = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: "utf8" });
const dir = mkdtempSync(join(tmpdir(), "menu-cli-"));
const file = (name, body) => { const p = join(dir, name); writeFileSync(p, body); return p; };
const good = fileURLToPath(new URL("../examples/menu.json", import.meta.url));
const bad = file("bad.json", JSON.stringify({ name: "Lunch", sections: [{ name: "Mains", items: [{ name: "Mystery", price: 5 }] }] }));

test("lint --sarif emits SARIF and exits 1 on an allergen error", () => {
  const r = run("lint", bad, "--sarif");
  assert.equal(r.status, 1);
  const s = JSON.parse(r.stdout);
  assert.equal(s.version, "2.1.0");
  assert.ok(s.runs[0].results.some((x) => x.ruleId === "item-allergens-undeclared"));
});

test("lint --sarif on a clean menu exits 0", () => {
  assert.equal(run("lint", good, "--sarif").status, 0);
});

test("malformed or missing input is exit 2, not a stack trace", () => {
  for (const p of [file("broken.json", "{oops"), file("list.json", "[1,2]"), join(dir, "nope.json")]) {
    const r = run("lint", p);
    assert.equal(r.status, 2, p);
    assert.ok(!/\bat .*:\d+:\d+/.test(r.stderr), r.stderr);
  }
});

test("misused or mistyped flags are usage errors", () => {
  assert.equal(run("render", good, "--sarif").status, 2);
  assert.equal(run("lint", good, "--sarf").status, 2);
});

test("wrong nested shapes are errors, and allergens: null never reads as 'none'", () => {
  const cases = [
    { title: "T", sections: "x" },
    { title: "T", sections: [null] },
    { title: "T", sections: [{ name: "S", items: "x" }] },
    { title: "T", sections: [{ name: "S", items: [{ name: "Soup", price: 5, allergens: "peanuts" }] }] },
    { title: "T", sections: [{ name: "S", items: [{ name: "Soup", price: 5, allergens: null }] }] },
  ];
  for (const c of cases) {
    const p = file(`shape-${Math.random()}.json`, JSON.stringify(c));
    const lint = run("lint", p);
    assert.equal(lint.status, 1, JSON.stringify(c) + lint.stderr);
    const render = run("render", p);
    assert.equal(render.status, 1);
    assert.equal(render.stdout, "");
  }
});
