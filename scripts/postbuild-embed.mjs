#!/usr/bin/env node
/**
 * Post-build for `npm run build:embed`.
 * Copies the hand-maintained npm manifest template into dist-embed/ so the directory
 * is a publishable package (npm publish dist-embed), and prints the artifact sizes.
 */
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'dist-embed');

const appPkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const template = JSON.parse(readFileSync(resolve(root, 'embed-package.json'), 'utf8'));

template.version = appPkg.version;
template.homepage = template.homepage ?? appPkg.homepage;

writeFileSync(resolve(outDir, 'package.json'), JSON.stringify(template, null, 2) + '\n');
for (const f of ['README.md', 'LICENSE']) {
  const src = resolve(root, f === 'README.md' ? 'docs/embed.md' : 'LICENSE');
  try {
    writeFileSync(resolve(outDir, f), readFileSync(src));
  } catch {
    // optional
  }
}

const kb = (p) => {
  try {
    return (statSync(resolve(outDir, p)).size / 1024).toFixed(1) + ' KB';
  } catch {
    return 'n/a';
  }
};
console.log(`[embed] kurocat-embed.js  ${kb('kurocat-embed.js')} (single file: CSS + 3D engine inlined)`);
console.log(`[embed] package.json     ${template.name}@${template.version}`);
