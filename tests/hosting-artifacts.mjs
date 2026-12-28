import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const base = process.argv[2] || '/ntac-platform/';
const dist = new URL('../web/dist/', import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL('manifest.webmanifest', dist), 'utf8'));
assert.equal(manifest.scope, base);
assert.equal(manifest.start_url, base);
for (const icon of manifest.icons) {
  assert(icon.src.startsWith(base));
  const data = fs.readFileSync(new URL(icon.src.slice(base.length), dist));
  assert.equal(data.subarray(1, 4).toString(), 'PNG');
  assert.equal(`${data.readUInt32BE(16)}x${data.readUInt32BE(20)}`, icon.sizes);
}
const html = fs.readFileSync(new URL('index.html', dist), 'utf8');
assert(html.includes(`${base}assets/`));
assert(html.includes(`${base}pwa-192x192.png`));
assert(fs.existsSync(new URL('privacy.html', dist)));
assert(fs.existsSync(new URL('sw.js', dist)));
if (base === '/') {
  assert(!html.includes('/ntac-platform/'));
  const assets = new URL('assets/', dist);
  for (const file of fs.readdirSync(assets).filter(f => path.extname(f) === '.js')) {
    assert(!fs.readFileSync(new URL(file, assets), 'utf8').includes('https://loveseol716-ops.github.io/ntac-platform/'));
  }
}
// Regression: EntryGate observes PASSWORD_RECOVERY before AuthGate mounts.
const entryGate = fs.readFileSync(new URL('../web/src/EntryGate.jsx', import.meta.url), 'utf8');
const authGate = fs.readFileSync(new URL('../web/src/AuthGate.jsx', import.meta.url), 'utf8');
assert(entryGate.includes('if (recovery) return <AuthGate initialRecoveryMode />;'));
assert(entryGate.indexOf('if (recovery) return <AuthGate initialRecoveryMode />;') < entryGate.indexOf('if (session && profile && needsMemberName'));
assert(/setRecoveryMode,\s*\] = useState\(initialRecoveryMode\)/.test(authGate));
assert(entryGate.includes('<AuthGate loginOnly />'));
assert(authGate.includes('if (recoveryMode || loginOnly)'));
assert(authGate.includes('if (loginOnly && session)'));
console.log(`PASS: ${base} assets, recovery bundle, PWA scope, icon dimensions and policy page`);
