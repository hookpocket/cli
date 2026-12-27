import { appendFileSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { releaseTarget, verifyRegistry } from './release-policy.mjs'

const manifest = JSON.parse(readFileSync('packages/cli/package.json', 'utf8'))
const target = releaseTarget(manifest, process.env)
const license = readFileSync('packages/cli/LICENSE', 'utf8').trim()
assert(
  license && !/development build|draft/i.test(license),
  'Approve the final CLI licence before release',
)
assert(readFileSync('docs/cli-' + target.version + '.md', 'utf8').trim(), 'Add release notes')
const integrity =
  'sha512-' + createHash('sha512').update(readFileSync('release.tgz')).digest('base64')
await verifyRegistry(target, process.env.MODE, integrity)
appendFileSync(
  process.env.GITHUB_OUTPUT,
  'version=' + target.version + '\ntag=' + target.tag + '\nintegrity=' + integrity + '\n',
)
appendFileSync(
  process.env.GITHUB_STEP_SUMMARY,
  [
    '### ' + target.name + '@' + target.version,
    'Source ' + process.env.GITHUB_SHA,
    'npm tag ' + target.tag,
    'Archive ' + integrity,
    process.env.GITHUB_EVENT_NAME === 'push'
      ? 'Automatic release. Check the publish and GitHub release jobs.'
      : 'Follow the manual release instructions in clireadme.md.',
  ].join('\n\n'),
)
