import assert from 'node:assert/strict';
import { loadLib } from './load-lib.mjs';

const { 'hifz-access': H } = await loadLib(['hifz-access'], 'hifz-access');

assert.equal(H.isMemorizationFree(1), true);
assert.equal(H.isMemorizationFree(78), true);
assert.equal(H.isMemorizationFree(114), true);
assert.equal(H.isMemorizationFree(2), false);
assert.equal(H.isMemorizationFree(77), false);
assert.equal(H.canMemorizeSurah(2, false), false);
assert.equal(H.canMemorizeSurah(77, false), false);
assert.equal(H.canMemorizeSurah(1, false), true);
assert.equal(H.canMemorizeSurah(2, true), true);
assert.equal(H.canMemorizeSurah(77, true), true);
assert.equal(H.canMemorizeSurah(114, true), true);

console.log('test-hifz-access OK');
