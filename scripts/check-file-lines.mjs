import fs from "node:fs";
import path from "node:path";

const MAX_LINES = 650;
const srcDir = path.resolve(process.cwd(), "src");

const ALLOW_LIST = [
  "src/lib/marketDirectory.ts",
  "src/lib/i18n.ts",
];

function isAllowlisted(relPath) {
  const norm = relPath.replace(/\\/g, "/");
  if (ALLOW_LIST.includes(norm)) return true;
  if (norm.startsWith("src/data/")) return true;
  if (norm.startsWith("src/lib/i18n/")) return true;
  if (/\.test\.(ts|tsx)$/.test(norm)) return true;
  return false;
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const files = walk(srcDir);
const stats = [];
const violations = [];

for (const file of files) {
  const rel = path.relative(process.cwd(), file).replace(/\\/g, "/");
  if (isAllowlisted(rel)) continue;
  const content = fs.readFileSync(file, "utf8");
  const lines = content === "" ? 0 : content.split(/\r?\n/).length;
  stats.push({ rel, lines });
  if (lines > MAX_LINES) {
    violations.push({ rel, lines });
  }
}

stats.sort((a, b) => b.lines - a.lines);

console.log(`\nTop 10 largest non-allowlisted files (limit: ${MAX_LINES} lines):`);
for (const s of stats.slice(0, 10)) {
  const flag = s.lines > MAX_LINES ? " [OVER]" : "";
  console.log(`  ${String(s.lines).padStart(5)}  ${s.rel}${flag}`);
}

if (violations.length > 0) {
  console.error(`\nFAIL: ${violations.length} file(s) exceed ${MAX_LINES} lines.`);
  process.exit(1);
}

console.log(`\nPASS: All non-allowlisted files in src/ are <= ${MAX_LINES} lines.`);
