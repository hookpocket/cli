import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

test('the lockfile includes every esbuild platform package', () => {
  const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'))
  const platforms = packages['node_modules/esbuild'].optionalDependencies

  for (const [name, version] of Object.entries(platforms)) {
    const entry = packages['node_modules/' + name]
    assert.equal(entry?.version, version, 'Missing or mismatched ' + name)
    assert.equal(entry.optional, true)
    assert.match(entry.integrity, /^sha512-/)
  }
})
