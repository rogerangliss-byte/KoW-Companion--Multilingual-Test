import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const core = readFileSync(new URL('../lang/v470-i18n-core.js', import.meta.url), 'utf8');
const boot = readFileSync(new URL('../lang/v460-multilingual-bootstrap-strict.js', import.meta.url), 'utf8');
const qaRunner = readFileSync(new URL('../lang/v460-language-qa-strict.js', import.meta.url), 'utf8');

const dashboard = 'Next Star: 500 Officer Star value · Reach 5★: 98,000 Officer Star value · Compétences MAX: 690 insignes d’officier · Entraînement MAX: 1,544 insignes d’officier · Level 70 XP: 199,646,700 XP';
const chest = 'Legendary Officer Badge Chests converted to ORV';

test('QA21 mixed dashboard line is covered in all supported languages', () => {
  const pattern = /^Next Star: ([\d,]+) Officer Star value · Reach 5★: ([\d,]+) Officer Star value · .+?: ([\d,]+) .+? · .+?: ([\d,]+) .+? · Level 70 XP: ([\d,]+) XP$/;
  assert.deepEqual(pattern.exec(dashboard)?.slice(1), ['500','98,000','690','1,544','199,646,700']);
  for (const lang of ['fr','de','it']) {
    const block = core.slice(core.indexOf(lang+':[', core.indexOf('const QA21_RESIDUAL=')));
    assert.match(block, /Next Star:/);
  }
});

test('partially translated Badge Chest label is replaced with a full translation', () => {
  assert.match(chest, /^Legendary .+? Chests converted to ORV$/);
  assert.match(core, /Coffres de badges d’officier légendaire convertis en ORV/);
  assert.match(core, /Legendäre Offiziersabzeichen-Truhen in ORV umgewandelt/);
  assert.match(core, /Casse Badge Ufficiale Leggendario convertite in ORV/);
});

test('residual translations run before generic and glossary translation can fragment the source', () => {
  const fn = core.slice(core.indexOf('function translateString'), core.indexOf('function excluded'));
  assert.ok(fn.indexOf('qa21ResidualTranslate(raw,l)') < fn.indexOf('const e=bySource[raw]'));
  assert.ok(core.includes('function qa21ResidualTranslate(raw,lang)'));
});

test('runtime cache key is advanced for the residual translation fix', () => {
  assert.match(boot, /CORE_CACHE='v470-i18n-core-24-fix8'/);
});

test('QA21 report download filename uses a valid ISO UTC timestamp', () => {
  const match = qaRunner.match(/function reportFilename\(date=new Date\(\)\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'reportFilename helper must exist');
  const filename = runInNewContext(
    `${match[0]}; reportFilename(new Date('2026-11-19T23:23:21.788Z'))`,
    { Date }
  );
  assert.equal(
    filename,
    'KoW-Language-QA21-Multilingual-Test-v4.7.0-2026-11-19T23-23-21-788Z.json'
  );
  assert.match(qaRunner, /a\.download=reportFilename\(\)/);
  assert.doesNotMatch(qaRunner, /\$\{new Date\(\)\}\.toISOString/);
});

test('QA21 leaves the application in English after completing its four-language audit', () => {
  assert.match(qaRunner, /const results=\{\};[\s\S]*?setLang\('en'\);[\s\S]*?const baselineState=runtime\(\)/);
  assert.match(qaRunner, /Leave the application in English after QA[\s\S]*?setLang\('en'\);\s*await settle\(\);/);
  assert.doesNotMatch(qaRunner, /setLang\(original\)/);
});

test('targeted translation rules keep the forecast-only rule separate from QA21 additions', () => {
  const line = core.split('\n').find(x => x.includes("[/^Forecast only — actual release costs should replace the estimate when published."));
  assert.ok(line && line.trimEnd().endsWith(']],'));
});
