import { test } from 'node:test'
import assert from 'node:assert/strict'
import { releaseTarget, verifyRegistry } from '../../scripts/npm/release-policy.mjs'
import { readFileSync } from 'node:fs'

const source = JSON.parse(readFileSync('packages/cli/package.json'))
const manifest = {
  ...source,
  name: '@test/example',
  private: false,
  license: 'MIT',
  version: '0.1.0',
}
const env = {
  NPM_PACKAGE: manifest.name,
  NPM_LICENSE: 'MIT',
  CONFIRM: '@test/example@0.1.0',
  MODE: 'stage',
  COMMIT: 'a'.repeat(40),
  GITHUB_SHA: 'a'.repeat(40),
}
const target = releaseTarget(manifest, env)

test('approval binds the package, licence, version, commit and channel', () => {
  assert.equal(target.tag, 'latest')
  for (const changes of [
    { private: true },
    { license: 'UNLICENSED' },
    { name: 'other' },
    { version: '01.0.1' },
    { scripts: { preinstall: 'unexpected' } },
  ])
    assert.throws(() => releaseTarget({ ...manifest, ...changes }, env))
  assert.throws(() => releaseTarget(manifest, { ...env, COMMIT: 'b'.repeat(40) }))
  const preview = releaseTarget(
    { ...manifest, version: '0.2.0-beta.1' },
    { ...env, CONFIRM: '@test/example@0.2.0-beta.1' },
  )
  assert.equal(preview.tag, 'next')
})
test('registry failures and existing or withdrawn versions block publishing', async () => {
  const missing = async () => new Response(null, { status: 404 })
  await verifyRegistry(target, 'bootstrap', 'digest', missing)
  await assert.rejects(verifyRegistry(target, 'stage', 'digest', missing))
  await assert.rejects(
    verifyRegistry(
      target,
      'bootstrap',
      'digest',
      async () => new Response(null, { status: 503 }),
    ),
  )
  const info = {
    name: manifest.name,
    versions: { '0.1.0': { dist: { integrity: 'digest' } } },
    'dist-tags': { latest: '0.1.0' },
  }
  const registry = async () => Response.json(info)
  await assert.rejects(verifyRegistry(target, 'bootstrap', 'digest', registry))
  await assert.rejects(verifyRegistry(target, 'stage', 'digest', registry))
  await verifyRegistry(target, 'finish', 'digest', registry)
  await assert.rejects(verifyRegistry(target, 'finish', 'different', registry))
  info.versions = {}
  info.time = { '0.1.0': 'withdrawn' }
  await assert.rejects(verifyRegistry(target, 'stage', 'digest', registry))
  await verifyRegistry({ ...target, version: '0.2.0' }, 'stage', 'digest', registry)
})

test('release guard requires explicit non-development identity', () => {
  assert.throws(() => releaseTarget({ ...manifest, name: '@internal/cli' }, env))
  assert.throws(() =>
    releaseTarget(
      { ...manifest, license: 'UNLICENSED' },
      { ...env, NPM_LICENSE: 'UNLICENSED' },
    ),
  )
  assert.throws(() => releaseTarget(manifest, { ...env, CONFIRM: '@test/example@0.2.0' }))
  assert.throws(() => releaseTarget(manifest, { ...env, MODE: 'publish' }))
})

test('an older release cannot take over latest and a wrong dist-tag cannot finalize', async () => {
  const registry = async () =>
    Response.json({
      name: target.name,
      versions: { '0.2.0': { dist: { integrity: 'match' } } },
      'dist-tags': { latest: '0.3.0' },
    })
  await assert.rejects(verifyRegistry(target, 'stage', 'match', registry))
  await assert.rejects(
    verifyRegistry({ ...target, version: '0.2.0' }, 'finish', 'match', registry),
  )
})

test('release metadata points to the public CLI source', () => {
  assert.equal(source.repository.url, 'git+https://github.com/hookpocket/cli.git')
  assert.equal(source.bugs.url, 'https://github.com/hookpocket/cli/issues')
  assert.throws(() =>
    releaseTarget(
      {
        ...manifest,
        repository: { ...source.repository, url: 'https://example.org/other.git' },
      },
      env,
    ),
  )
})
