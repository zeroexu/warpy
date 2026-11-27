#!/usr/bin/env node
/* Verifica tokens: definiciones, usos y paridad de temas.
 * Uso: node scripts/check-tokens.mjs [root] [tokens.json] [cssRoot]
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.argv[2] || process.cwd();
const tokensPath = process.argv[3] || join(root, "design/tokens.json");
const cssRoot = process.argv[4] || join(root, "src");
const skip = new Set(["node_modules", "dist", "build", "target", ".git", "coverage"]);

if (!existsSync(tokensPath)) {
  console.error(`check-tokens: no existe ${tokensPath}`);
  process.exit(1);
}
if (!existsSync(cssRoot)) {
  console.error(`check-tokens: no existe ${cssRoot}`);
  process.exit(1);
}

const tokens = JSON.parse(readFileSync(tokensPath, "utf8"));
const errors = [];

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (skip.has(name)) continue;
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) out.push(...walk(path));
    else if (name.endsWith(".css")) out.push(path);
  }
  return out;
}

const files = walk(cssRoot);
const definitions = new Map();
const usages = [];
const themeFiles = new Map();

for (const file of files) {
  const text = readFileSync(file, "utf8");
  const rel = relative(root, file).replaceAll("\\", "/");

  for (const match of text.matchAll(/--([a-z0-9-]+)\s*:/g)) {
    const token = match[1];
    if (!definitions.has(token)) definitions.set(token, new Set());
    definitions.get(token).add(rel);
  }

  for (const match of text.matchAll(/var\(\s*--([a-z0-9-]+)\s*(,)?/g)) {
    usages.push({ token: match[1], file: rel, fallback: Boolean(match[2]) });
  }

  const theme = rel.match(/(?:^|\/)themes?\/([^/]+)\.css$/);
  if (theme) themeFiles.set(theme[1], { rel, text });
}

for (const usage of usages) {
  if (!definitions.has(usage.token) && !usage.fallback) {
    errors.push(`token indefinido: --${usage.token} (usado en ${usage.file})`);
  }
}

const expect = (prefix, group) => {
  for (const key of Object.keys(group || {})) {
    const token = `${prefix}-${key}`;
    if (!definitions.has(token)) errors.push(`falta token --${token}`);
  }
};

expect("font-family", tokens.fontFamily);
expect("space", tokens.space);
expect("font", tokens.font);
expect("line", tokens.lineHeight);
expect("radius", tokens.radius);
expect("border", tokens.borderWidth);
expect("z", tokens.z);
expect("breakpoint", tokens.breakpoint);

for (const key of Object.keys(tokens.motion || {})) {
  if (key === "ease") continue;
  if (!definitions.has(`duration-${key}`)) errors.push(`falta token --duration-${key}`);
}
if (!definitions.has("ease-standard")) errors.push("falta token --ease-standard");

for (const [theme, roles] of Object.entries(tokens.themes || {})) {
  const entry = themeFiles.get(theme);
  if (!entry) {
    errors.push(`tema '${theme}': falta themes/${theme}.css`);
    continue;
  }
  const defined = new Set(
    [...entry.text.matchAll(/--([a-z0-9-]+)\s*:/g)].map((match) => match[1])
  );
  for (const role of Object.keys(roles)) {
    if (!defined.has(role)) errors.push(`tema '${theme}': falta --${role}`);
  }
  for (const token of defined) {
    if (!token.startsWith("color-")) {
      errors.push(`tema '${theme}': --${token} no es un token de color`);
    }
  }
}

if (errors.length > 0) {
  console.error(`check-tokens: FALLÓ (${errors.length})`);
  for (const error of errors) console.error(` - ${error}`);
  process.exit(1);
}

console.log(
  `check-tokens: OK (${files.length} CSS, ${themeFiles.size} temas, ` +
  `${definitions.size} tokens)`
);
