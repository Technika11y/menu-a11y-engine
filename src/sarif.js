// SARIF 2.1.0 output, so lint findings become GitHub code-scanning alerts. The menu file is the
// artifact; the JSON path of the offending section/item is carried as a logicalLocation.
import { createHash } from "node:crypto";
import { relative, resolve, basename, dirname, sep } from "node:path";

const LEVEL = { error: "error", warn: "warning", info: "note" };

// A repo-relative, percent-encoded URI — never an absolute path (that would leak the local username
// into uploaded code-scanning data). A file outside the working directory is reported by name only.
export function artifactUri(target) {
  const full = resolve(target);
  const base = resolve(process.env.GITHUB_WORKSPACE || process.cwd());
  let rel = relative(base, full);
  // outside the workspace, or the base is the filesystem root: report the file name only
  if (rel === ".." || rel.startsWith(".." + sep) || rel === "" || dirname(base) === base) rel = basename(full);
  return rel.split(sep).map(encodeURIComponent).join("/");
}

export function toSarif(findings, target) {
  const ids = [...new Set(findings.map((f) => f.rule))].sort();
  return {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [{
      tool: { driver: {
        name: "menu-a11y-engine",
        informationUri: "https://github.com/technika11y/menu-a11y-engine",
        rules: ids.map((id) => ({ id, shortDescription: { text: id.replace(/-/g, " ") } })),
      } },
      // GitHub's alert view doesn't show logicalLocations, so the JSON path also leads the message.
      // A stable fingerprint keeps two findings of one rule in one file as two alerts.
      results: findings.map((f) => {
        const where = f.path || "menu";
        const fp = createHash("sha256").update(["menu-a11y-engine", f.rule, where, f.message].join("\x1f")).digest("hex");
        return {
          ruleId: f.rule,
          level: LEVEL[f.severity] ?? "note",
          message: { text: `[${where}] ${f.message}` },
          locations: [{
            physicalLocation: { artifactLocation: { uri: artifactUri(target), uriBaseId: "%SRCROOT%" } },
            logicalLocations: [{ fullyQualifiedName: where }],
          }],
          partialFingerprints: { "technika11yFinding/v1": fp },
        };
      }),
    }],
  };
}
