'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

test('le numéro de version du site est à jour', () => {
  const { status, stderr } = spawnSync(process.execPath, [require.resolve('../version.js'), '--verifier'], { encoding: 'utf8' });
  assert.equal(status, 0, stderr);
});
