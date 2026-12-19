import fs from "node:fs";
import path from "node:path";

const LIMIT_BYTES = 350 * 1024;
const reportOnly = process.argv.includes("--report-only");

const distDir = path.resolve(process.cwd(), "dist");
const candidates = [
  path.join(distDir, ".vite", "manifest.json"),
  path.join(distDir, "manifest.json"),
];
const manifestPath = candidates.find((p) => fs.existsSync(p));

if (!manifestPath) {
  console.error(
    "Manifest not found in dist/.vite/manifest.json or dist/manifest.json. Run `npm run build` first.",
  );
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const entries = Object.entries(manifest).filter(([, chunk]) => chunk.isEntry);

if (entries.length === 0) {
  console.error("No entry chunks (isEntry: true) found in manifest.");
  process.exit(1);
}

const visited = new Set();
const jsFiles = new Set();

function collectStatic(key) {
  if (visited.has(key)) return;
  visited.add(key);
  const chunk = manifest[key];
  if (!chunk) return;
  if (typeof chunk.file === "string" && chunk.file.endsWith(".js")) {
    jsFiles.add(chunk.file);
  }
  if (Array.isArray(chunk.imports)) {
    for (const imp of chunk.imports) {
      collectStatic(imp);
    }
  }
}

for (const [key] of entries) {
  collectStatic(key);
}

const rows = [];
let totalBytes = 0;

for (const file of jsFiles) {
  const fullPath = path.join(distDir, file);
  const size = fs.existsSync(fullPath) ? fs.statSync(fullPath).size : 0;
  totalBytes += size;
  rows.push({ file, bytes: size, kb: Number((size / 1024).toFixed(2)) });
}

rows.sort((a, b) => b.bytes - a.bytes);

console.log("\nStatic entry JS chunks:");
for (const row of rows) {
  console.log(`  ${row.file.padEnd(48)} ${row.kb.toFixed(2).padStart(8)} KB (${row.bytes} B)`);
}

const totalKb = (totalBytes / 1024).toFixed(2);
const limitKb = (LIMIT_BYTES / 1024).toFixed(0);
console.log(
  `\nTotal static entry JS: ${totalKb} KB / ${limitKb} KB (${totalBytes} / ${LIMIT_BYTES} B)`,
);

if (totalBytes > LIMIT_BYTES) {
  const msg = `FAIL: Entry bundle (${totalKb} KB) exceeds ${limitKb} KB limit.`;
  if (reportOnly) {
    console.warn(`WARN (--report-only): ${msg}`);
  } else {
    console.error(msg);
    process.exit(1);
  }
} else {
  console.log(`PASS: Entry bundle is within ${limitKb} KB limit.`);
}
