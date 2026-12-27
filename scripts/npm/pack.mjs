import { testPackage } from './test-package.mjs'
import { npm, verifyInstall, verifyStreams } from './verify-install.mjs'
import {
  mkdtempSync,
  readFileSync,
  copyFileSync,
  rmSync,
  readdirSync,
  lstatSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const root = resolve('packages/cli')
const manifest = JSON.parse(readFileSync(join(root, 'package.json')))
const temporary = mkdtempSync(join(tmpdir(), 'hookpocket-'))
const archive = join(temporary, 'release.tgz')
const files = ['LICENSE', 'README.md', 'dist/index.cjs', 'package.json']

function inspect(directory) {
  const installed = join(directory, 'node_modules', manifest.name)
  const entries = readdirSync(installed, { recursive: true })
  assert.deepEqual(
    entries
      .filter((path) => path !== 'dist')
      .map((path) => path.replaceAll('\\', '/'))
      .sort(),
    files,
  )
  for (const name of files) {
    const file = join(installed, name)
    assert(lstatSync(file).isFile())
    const text = readFileSync(file, 'utf8')
    assert(text.trim())
    if (name === 'package.json') assert.deepEqual(JSON.parse(text), manifest)
    assert(
      !/-----BEGIN .*PRIVATE KEY-----|npm_[a-zA-Z0-9]{30,}|gh[pousr]_[a-zA-Z0-9]{30,}|_authToken\s*=|(?:GITHUB_SECRET|CLOUDFLARE_API_TOKEN|HOOKPOCKET_TOKEN)\s*=\s*['"]?[^\s'"]{12,}|__Host-session=|SQLite format 3/i.test(
        text,
      ),
      'Sensitive content detected in ' + name,
    )
    if (name === 'dist/index.cjs') {
      assert(text.startsWith('#!/usr/bin/env node\n'))
      assert(text.includes('https://hookpocket.com'))
      assert(!text.includes(root))
      assert.doesNotMatch(text, /freeReplayAttempts|readBurst|cleanupRows|limits\/plans\.ts/)
      assert(text.includes('Einar Otto Stangvik') && text.includes('Colin McDonnell'))
    }
  }
}

try {
  process.env.npm_config_cache = join(temporary, 'npm-cache')
  if (process.argv.includes('--installed-archive')) copyFileSync('release.tgz', archive)
  else {
    const [packed] = JSON.parse(
      npm(
        [
          'pack',
          '--json',
          '--ignore-scripts',
          '--workspaces=false',
          '--pack-destination',
          temporary,
        ],
        root,
      ),
    )
    assert.deepEqual(packed.files.map((entry) => entry.path).sort(), files)
    copyFileSync(join(temporary, packed.filename), archive)
  }
  const binary = verifyInstall(temporary, manifest)
  inspect(temporary)
  console.log(
    'Verified',
    manifest.name,
    manifest.version,
    'sha512-' + createHash('sha512').update(readFileSync(archive)).digest('base64'),
  )
  verifyStreams(binary, temporary)
  if (process.env.CI || process.argv.includes('--network'))
    await testPackage(binary, temporary)
  if (process.argv.includes('--save')) copyFileSync(archive, 'release.tgz')
} finally {
  rmSync(temporary, { recursive: true, force: true, maxRetries: 3 })
}
