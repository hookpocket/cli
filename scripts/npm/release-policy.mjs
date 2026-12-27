import assert from 'node:assert/strict'

const versionPattern =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([a-z][a-z0-9-]*)\.(0|[1-9]\d*))?$/

export function releaseTarget(manifest, env) {
  const { name, version, license } = manifest
  assert.equal(manifest.private, false, 'Package identity has not been approved')
  assert.match(name, /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/)
  assert(!name.startsWith('@internal/') && name.length <= 214)
  assert.equal(name, env.NPM_PACKAGE, 'Check the NPM_PACKAGE variable')
  assert(
    license && license !== 'UNLICENSED' && license === env.NPM_LICENSE,
    'Confirm the CLI licence',
  )
  assert.equal(manifest.repository.url, 'git+https://github.com/hookpocket/cli.git')
  assert.equal(manifest.repository.directory, 'packages/cli')
  assert.equal(manifest.publishConfig.registry, 'https://registry.npmjs.org/')
  assert.equal(manifest.publishConfig.access, 'public')
  assert(!manifest.scripts && !manifest.dependencies, 'CLI must be self-contained')
  assert.match(version, versionPattern)
  assert.equal(env.CONFIRM, name + '@' + version, 'Type the exact name@version')
  assert.equal(env.COMMIT, env.GITHUB_SHA, 'Review the current main commit')
  assert.match(env.COMMIT, /^[a-f0-9]{40}$/)
  assert(['bootstrap', 'stage', 'finish'].includes(env.MODE))
  return { name, version, tag: version.includes('-') ? 'next' : 'latest' }
}

export class PendingPublication extends Error {}

export async function verifyRegistry(target, mode, integrity, request = fetch) {
  const { name, version, tag } = target
  const response = await request('https://registry.npmjs.org/' + name.replace('/', '%2f'), {
    headers: { 'cache-control': 'no-cache' },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  if (response.status === 404 && mode === 'bootstrap') return
  if (mode === 'finish' && [404, 429, 500, 502, 503, 504].includes(response.status))
    throw new PendingPublication('npm registry returned HTTP ' + response.status)
  assert(response.ok, 'Cannot verify npm package. Check the registry and release mode.')
  const info = await response.json()
  assert.equal(info.name, name)
  assert(info.versions && info['dist-tags'], 'Missing npm metadata')
  const existing = info.versions[version]
  if (mode === 'finish') {
    if (!existing?.dist?.integrity)
      throw new PendingPublication(
        'npm has not returned a checksum for ' + name + '@' + version,
      )
    assert.equal(existing.dist.integrity, integrity, 'Published archive checksum mismatch')
    if (info['dist-tags'][tag] !== version)
      throw new PendingPublication('npm tag ' + tag + ' does not yet point to ' + version)
    return
  }
  assert.equal(
    mode,
    'stage',
    'This package already exists. Confirm ownership before configuring trusted publishing.',
  )
  assert(
    !existing && !info.time?.[version],
    'Version already published. Never reuse a version.',
  )
  if (tag === 'latest' && info['dist-tags'].latest) {
    const previous = info['dist-tags'].latest.split('-')[0].split('.').map(Number)
    const next = version.split('.').map(Number)
    const changed = next.findIndex((field, index) => field !== previous[index])
    assert(
      changed >= 0 && next[changed] > previous[changed],
      'Stable releases must increase latest',
    )
  }
}
