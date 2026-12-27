import assert from 'node:assert/strict'

export function mergedRelease(previous, current, pulls, commit) {
  if (previous.version === current.version) return null
  assert.equal(previous.name, current.name)
  assert(
    pulls.some(
      (pull) =>
        pull.merged_at &&
        pull.base.repo.full_name === 'hookpocket/cli' &&
        pull.base.ref === 'main' &&
        pull.merge_commit_sha === commit,
    ),
    'Release changes must come from a merged pull request to main.',
  )
  return current.name + '@' + current.version
}
