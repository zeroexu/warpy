#!/usr/bin/env node
// Resumen legible de los fallos de journeys.
// Lee artifacts/journeys/report.json (reporter JSON de Playwright) y agrupa por criterio.
// Contrato: JOURNEYS.md §6.

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? "artifacts/journeys";
const reportPath = join(root, "report.json");

if (!existsSync(reportPath)) {
  console.error(`no existe ${reportPath}: ¿corriste los journeys?`);
  process.exit(2);
}

const report = JSON.parse(readFileSync(reportPath, "utf8"));

const failures = [];
let total = 0;
let passed = 0;

function walk(suite, trail = []) {
  for (const spec of suite.specs ?? []) {
    total += 1;
    const title = [...trail, spec.title].join(" › ");
    const ok = spec.ok;
    if (ok) {
      passed += 1;
      continue;
    }
    const errors = (spec.tests ?? [])
      .flatMap((t) => t.results ?? [])
      .flatMap((r) => r.errors ?? [])
      .map((e) => e.message ?? "")
      .filter(Boolean);
    failures.push({ title, errors });
  }
  for (const child of suite.suites ?? []) walk(child, [...trail, child.title]);
}

for (const suite of report.suites ?? []) walk(suite, [suite.title]);

console.log(`journeys: ${passed}/${total} OK`);

if (failures.length === 0) {
  console.log("sin fallos");
  process.exit(0);
}

console.log("");
for (const f of failures) {
  console.log(`FALLO: ${f.title}`);
  for (const e of f.errors.slice(0, 3)) {
    console.log(`  ${e.split("\n").slice(0, 6).join("\n  ")}`);
  }
  console.log(`  bundle: ${root}/ (trace.zip, screenshot.png, console.log, network.log)`);
  console.log("");
}

console.log("Siguiente paso: leer el bundle del fallo antes de tocar el test.");
process.exit(1);
