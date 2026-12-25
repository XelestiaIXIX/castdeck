#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist']);
const TEXT_EXT = new Set(['.js', '.json', '.html', '.css', '.md', '.yml', '.yaml', '.txt', '.svg']);

// Precomputed irreversible SHA-256 digests of forbidden internal/personal tokens.
const BLOCKED_HASHES = new Set([
  'b4a677a436b7f210cf9af05213adbcdf04ae5458b8e67caa7b4f375c6a19e9b4',
  '13805d1ace24927a23bd842c641cb1c1198bf1eefed32eb7b953462009e5abfc',
  'db9763c0e62cb499563498c1d1fee91b1511499556d1eb9741a6138d2d8edf4a',
  'b73b058dfe097ace1cde70a79214a57cb2648efc58d16614e193b890b114e8d6',
  '8318f8b79d44d4ba8c45802b486b8cf4605bd402efac4136d43df237ba197684',
  'e4d6dc0f6e2842e950ae809a86e90456285822d9d350ccc4dae596e0a724d7a3',
  '2ec50e8dcc57d282dfdc5b901f550a5e79d8e65535a65fb40ea358c2b7fb97fd',
  '6c659ecd0e3fa72d2f067dc2a6aaab50347cbc8436f2f5da77c4d0c72dadc5be',
  '368c0a1d944041eb6c6441ef4f0bdd6afcbfd549a31f8f5965e1044308bce365',
  '54e9cbfb5e6b16c5220a7468c86164b0abd629cc0d051cf989aad17a6d0896fa',
  '79cbb35a3d5a3cef4d68411a1e238ad8e1b6cef432a17fd243454377972c7247',
  'c054f82e748747442758b641d29dca1eb82823f38cc073b3fe861bce895010a3'
]);

const sha256 = (s) => crypto.createHash('sha256').update(s.toLowerCase()).digest('hex');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const manifestPath = path.join(ROOT, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
if (manifest.manifest_version !== 3) throw new Error('manifest_version must be 3');

const referenced = [
  ...Object.values(manifest.icons || {}),
  ...Object.values((manifest.action && manifest.action.default_icon) || {}),
  manifest.action && manifest.action.default_popup,
  manifest.options_ui && manifest.options_ui.page,
  manifest.background && manifest.background.service_worker,
  ...((manifest.content_scripts || []).flatMap((cs) => cs.js || []))
].filter(Boolean);

for (const rel of referenced) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing manifest-referenced file: ${rel}`);
  }
}

const issues = [];
for (const file of walk(ROOT)) {
  const rel = path.relative(ROOT, file);
  if (rel === path.join('scripts', 'hygiene-check.js')) continue;
  const ext = path.extname(file).toLowerCase();
  if (!TEXT_EXT.has(ext) && path.basename(file) !== '.gitignore') continue;
  const content = fs.readFileSync(file, 'utf8');

  // Check email, host:port tokens, and word/CJK bigrams
  const tokens = new Set();
  for (const m of content.matchAll(/[a-z0-9_.+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)) tokens.add(m[0]);
  for (const m of content.matchAll(/[a-z0-9_.-]+(?::\d+)?/gi)) tokens.add(m[0]);
  for (const m of content.matchAll(/[\u4e00-\u9fff]{2}/g)) tokens.add(m[0]);

  for (const tok of tokens) {
    if (BLOCKED_HASHES.has(sha256(tok))) {
      issues.push(`${rel}: blocked token hash matched`);
      break;
    }
  }
}

if (issues.length) {
  console.error('Hygiene check FAILED:\n' + issues.join('\n'));
  process.exit(1);
}

console.log('Hygiene check passed: manifest valid, icons verified, 0 private/localhost leaks.');
