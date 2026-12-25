#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const DIST_DIR = path.join(ROOT, 'dist');
const ZIP_NAME = `castdeck-v${pkg.version}.zip`;
const ZIP_PATH = path.join(DIST_DIR, ZIP_NAME);

execFileSync(process.execPath, [path.join(__dirname, 'hygiene-check.js')], { stdio: 'inherit', cwd: ROOT });
fs.mkdirSync(DIST_DIR, { recursive: true });
if (fs.existsSync(ZIP_PATH)) fs.unlinkSync(ZIP_PATH);

const include = ['manifest.json', 'LICENSE', 'README.md', 'README.zh-CN.md', 'README.ja.md', 'README.ko.md', 'assets', 'docs', 'src'];
execFileSync('zip', ['-r', '-q', ZIP_PATH, ...include, '-x', '*.DS_Store'], { cwd: ROOT, stdio: 'inherit' });

const stat = fs.statSync(ZIP_PATH);
console.log(`Packaged ${ZIP_NAME} (${(stat.size / 1024).toFixed(1)} KB) -> ${ZIP_PATH}`);
