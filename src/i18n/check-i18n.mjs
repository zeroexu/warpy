#!/usr/bin/env node
/* Verifica paridad de claves y placeholders entre locales.
 * Uso: node scripts/check-i18n.mjs [dir] [base.json]
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] || "src/i18n/locales";
const baseName = process.argv[3] || "en.json";

if (!existsSync(dir)) {
  console.error(`check-i18n: no existe ${dir}`);
  process.exit(1);
}

const files = readdirSync(dir)
  .filter((file) => file.endsWith(".json"))
  .sort();

if (!files.includes(baseName)) {
  console.error(`check-i18n: falta ${baseName} en ${dir}`);
  process.exit(1);
}

function flatten(object, prefix = "", out = new Map()) {
  for (const [key, value] of Object.entries(object)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      flatten(value, full, out);
    } else {
      out.set(full, value);
    }
  }
  return out;
}

function placeholders(value) {
  const found = String(value).matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g);
  return new Set([...found].map((match) => match[1]));
}

const locales = new Map();
for (const file of files) {
  const data = JSON.parse(readFileSync(join(dir, file), "utf8"));
  locales.set(file, flatten(data));
}

const base = locales.get(baseName);
const errors = [];

for (const [file, map] of locales) {
  if (file === baseName) continue;
  for (const key of base.keys()) {
    if (!map.has(key)) errors.push(`${file}: falta "${key}"`);
  }
  for (const key of map.keys()) {
    if (!base.has(key)) errors.push(`${file}: sobra "${key}"`);
  }
}

for (const [file, map] of locales) {
  for (const [key, value] of map) {
    if (typeof value !== "string" || value.trim() === "") {
      errors.push(`${file}: "${key}" vacío o no es string`);
    }
  }
}

for (const [file, map] of locales) {
  if (file === baseName) continue;
  for (const [key, value] of base) {
    if (!map.has(key)) continue;
    const expected = placeholders(value);
    const actual = placeholders(map.get(key));
    for (const name of expected) {
      if (!actual.has(name)) errors.push(`${file}: "${key}" pierde {{${name}}}`);
    }
    for (const name of actual) {
      if (!expected.has(name)) errors.push(`${file}: "${key}" agrega {{${name}}}`);
    }
  }
}

for (const [file, map] of locales) {
  for (const key of map.keys()) {
    if (key.endsWith("_one") && !map.has(key.replace(/_one$/, "_other"))) {
      errors.push(`${file}: "${key}" no tiene _other`);
    }
    if (key.endsWith("_other") && !map.has(key.replace(/_other$/, "_one"))) {
      errors.push(`${file}: "${key}" no tiene _one`);
    }
  }
}

if (errors.length > 0) {
  console.error(`check-i18n: FALLÓ (${errors.length})`);
  for (const error of errors) console.error(` - ${error}`);
  process.exit(1);
}

console.log(`check-i18n: OK (${locales.size} locales, ${base.size} claves)`);
