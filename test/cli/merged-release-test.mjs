import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mergedRelease } from '../../scripts/npm/merged-release.mjs'

const previous = { name: 'hookpocket', version: '0.1.0' }
const current = { name: 'hookpocket', version: '0.1.1' }
const pull = {
  merged_at: '2026-12-27',
  merge_commit_sha: 'abc',
  base: { ref: 'main', repo: { full_name: 'hookpocket/cli' } },
}

test('only a changed version in the merged commit selects a release', () => {
  assert.equal(mergedRelease(previous, previous, [pull], 'abc'), null)
  assert.equal(mergedRelease(previous, current, [pull], 'abc'), 'hookpocket@0.1.1')
})

test('direct pushes, unrelated merges and open PRs cannot select a release', () => {
  for (const pulls of [
    [],
    [{ ...pull, merged_at: null }],
    [{ ...pull, merge_commit_sha: 'def' }],
    [{ ...pull, base: { ...pull.base, ref: 'other' } }],
  ]) {
    assert.throws(() => mergedRelease(previous, current, pulls, 'abc'))
  }
})
