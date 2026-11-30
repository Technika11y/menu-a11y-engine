#!/usr/bin/env node
// Technika11y — Menu Accessibility Engine CLI. lint a menu, or render it to accessible HTML.
import { readFileSync } from "node:fs";
import { lintMenu, hasErrors } from "./lint.js";
import { renderMenu } from "./render.js";
import { toSarif } from "./sarif.js";

const USAGE = "usage: menu-a11y-engine lint <menu.json> [--sarif] | render <menu.json>";

function parseArgs(argv) {
  const args = { command: null, file: null, sarif: false, bad: null };
  for (const x of argv) {
    if (x === "--sarif") args.sarif = true;
    else if (x.startsWith("-")) args.bad = `unknown option ${x}`;
    else if (!args.command && (x === "lint" || x === "render")) args.command = x;
    else if (!args.file) args.file = x;
    else args.bad = `unexpected argument ${x}`;
  }
  if (args.sarif && args.command === "render") args.bad = "--sarif only applies to lint";
  return args;
}

function main() {
  const { command, file, sarif, bad } = parseArgs(process.argv.slice(2));
  if (bad || !command || !file) {
    console.error(bad ? `${bad}\n${USAGE}` : USAGE);
    return 2;
  }

  let menu;
  try {
    menu = JSON.parse(readFileSync(file, "utf8"));
    if (menu === null || typeof menu !== "object" || Array.isArray(menu)) throw new Error("menu must be a JSON object");
  } catch (err) {
    console.error(`menu-a11y-engine: cannot read ${file}: ${err.message}`);
    return 2;
  }
  let findings;
  try {
    findings = lintMenu(menu);
  } catch (err) {  // belt and braces: lint reports shape errors itself, but never crash with exit 1
    console.error(`menu-a11y-engine: cannot lint ${file}: ${err.message}`);
    return 2;
  }
  if (sarif && command === "lint") {
    console.log(JSON.stringify(toSarif(findings, file), null, 2));
    return hasErrors(findings) ? 1 : 0;
  }
  for (const f of findings) {
    console.error(`${f.severity.toUpperCase().padEnd(5)} ${f.rule}  ${f.path}  ${f.message}`);
  }

  if (command === "lint") return hasErrors(findings) ? 1 : 0;

  // render fails CLOSED: never emit a menu that hides allergen data behind an error.
  if (hasErrors(findings)) {
    console.error("refusing to render: menu has errors (fail closed — allergen & a11y safety)");
    return 1;
  }
  process.stdout.write(renderMenu(menu));
  return 0;
}

process.exit(main());
