#!/usr/bin/env node
// Syncs the release version in three places: version.json -> APP_VERSION (index.html) and CACHE (sw.js).
//   node scripts/bump-version.js            sync from version.json (CACHE +1 only if APP_VERSION really changes)
//   node scripts/bump-version.js 1.8.0      write 1.8.0 + today's date into version.json, then sync
//   node scripts/bump-version.js --check    no writes; exit 1 if the three places are out of sync
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const F = { v: path.join(root, 'version.json'), html: path.join(root, 'index.html'), sw: path.join(root, 'sw.js') };
const rd = f => fs.readFileSync(f, 'utf8'), wr = (f, s) => fs.writeFileSync(f, s, 'utf8');
const APP_RE = /const APP_VERSION="(\d+\.\d+\.\d+)"/, CACHE_RE = /const CACHE = 'system-trainer-shell-v(\d+)';/;
const SEMVER = /^\d+\.\d+\.\d+$/;
const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const die = m => { console.error('bump-version: ' + m); process.exit(1); };

const args = process.argv.slice(2), check = args.includes('--check'), want = args.find(a => !a.startsWith('--'));
if (want && !SEMVER.test(want)) die('bad version "' + want + '" (expected X.Y.Z)');
if (want && check) die('--check takes no version');

let vj; try { vj = JSON.parse(rd(F.v)); } catch (e) { die('version.json is not valid JSON: ' + e.message); }
if (want) {
  if (want === vj.version) die('version.json is already ' + want);
  vj.version = want; vj.updatedAt = today();
  wr(F.v, JSON.stringify(vj) .replace(/^\{/, '{ ').replace(/\}$/, ' }').replace(/":/g, '": ').replace(/,"/g, ', "') + '\n');
}
const ver = vj.version; if (!SEMVER.test(String(ver))) die('version.json "version" is not X.Y.Z');
const html = rd(F.html), sw = rd(F.sw), ma = html.match(APP_RE), mc = sw.match(CACHE_RE);
if (!ma) die('APP_VERSION not found in index.html'); if (!mc) die('CACHE not found in sw.js');
const n = +mc[1], same = ma[1] === ver;

if (check) {
  console.log('version.json ' + ver + ' | APP_VERSION ' + ma[1] + ' | CACHE v' + n);
  if (!same) die('APP_VERSION differs from version.json (run without --check to sync)');
  console.log('ok: in sync'); process.exit(0);
}
if (same) { console.log('already in sync: ' + ver + ' / CACHE v' + n); process.exit(0); }
wr(F.html, html.replace(APP_RE, 'const APP_VERSION="' + ver + '"'));
wr(F.sw, sw.replace(CACHE_RE, "const CACHE = 'system-trainer-shell-v" + (n + 1) + "';"));
console.log('synced: APP_VERSION ' + ma[1] + ' -> ' + ver + ', CACHE v' + n + ' -> v' + (n + 1) + (want ? ', version.json updatedAt ' + vj.updatedAt : ''));
