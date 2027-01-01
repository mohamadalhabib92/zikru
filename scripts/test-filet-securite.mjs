// Lot 2.9 : politique à jour, rapports opt-in et filtrés, aucun envoi, runtimeVersion sûr.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = readFileSync(join(root, 'src/lib/crash-report.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const C = await import('data:text/javascript,' + encodeURIComponent(js));

assert.equal(C.CRASH_REPORTS_ENABLED, false);
assert.equal(C.CRASH_REPORT_VENDOR, null);
assert.equal(C.crashReportAllowed(true), false);
assert.equal(C.crashReportAllowed(false), false);
assert.equal(C.recordCrash('boom user@example.com 46.51970 بِسْمِ اللَّهِ', true), false);
const scrubbed = C.scrubCrashText('contact user@example.com at 46.51970 and بِسْمِ اللَّهِ');
assert.equal(scrubbed.includes('user@example.com'), false);
assert.equal(scrubbed.includes('46.51970'), false);
assert.equal(/[\u0600-\u06FF]/.test(scrubbed), false);

const policy = readFileSync(join(root, 'src/lib/privacy-policy.ts'), 'utf8');
assert.match(policy, /Rapports de plantage/);
assert.match(policy, /Crash reports/);
assert.match(policy, /تقارير الأعطال/);
assert.match(policy, /EAS Update/);
const html = readFileSync(join(root, 'public/privacy/index.html'), 'utf8');
assert.match(html, /Rapports de plantage/);

const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
assert.equal(app.runtimeVersion.policy, 'appVersion');
assert.equal(app.updates.url, 'https://u.expo.dev/92e1bb51-c48f-41ed-9131-13a6ed6bdb22');
assert.equal(app.updates.enabled, false);
assert.match(rollbackPreview(), /enabled: false|désactivé/);

function rollbackPreview() {
  return readFileSync(join(root, 'docs/eas-update-rollback.md'), 'utf8');
}

const rollback = readFileSync(join(root, 'docs/eas-update-rollback.md'), 'utf8');
assert.match(rollback, /Retour arrière/);
assert.match(rollback, /production/);

const settings = readFileSync(join(root, 'src/app/settings.tsx'), 'utf8');
assert.match(settings, /crashOptIn/);
assert.match(settings, /Rapports de plantage/);

console.log('test-filet-securite OK');
