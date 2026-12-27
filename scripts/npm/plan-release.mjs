import { appendFileSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { mergedRelease } from './merged-release.mjs'
import { releaseTarget } from './release-policy.mjs'

const manifest = JSON.parse(readFileSync('packages/cli/package.json'))
const env = process.env
const automatic = env.GITHUB_EVENT_NAME === 'push'
if (automatic) {
  const previous = JSON.parse(
    execFileSync('git', ['show', env.BEFORE + ':packages/cli/package.json']),
  )
  const pulls = JSON.parse(
    execFileSync('gh', ['api', 'repos/hookpocket/cli/commits/' + env.GITHUB_SHA + '/pulls']),
  )
  const confirmation = mergedRelease(previous, manifest, pulls, env.GITHUB_SHA)
  if (!confirmation) {
    console.log('The CLI version is unchanged. Skipping publication.')
    process.exit(0)
  }
  env.CONFIRM = confirmation
  env.COMMIT = env.GITHUB_SHA
  env.MODE = 'stage'
}
releaseTarget(manifest, env)
appendFileSync(env.GITHUB_OUTPUT, 'confirmation=' + env.CONFIRM + '\nmode=' + env.MODE + '\n')
