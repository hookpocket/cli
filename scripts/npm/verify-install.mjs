import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

export function sandbox(directory) {
  const env = { HOME: directory, USERPROFILE: directory, PATH: process.env.PATH }
  for (const key of ['SystemRoot', 'ComSpec', 'PATHEXT', 'TEMP', 'TMP']) {
    if (process.env[key]) env[key] = process.env[key]
  }
  return { cwd: directory, env }
}

export function npm(args, cwd) {
  const options = { cwd, encoding: 'utf8', timeout: 60000 }
  if (process.env.npm_execpath)
    return execFileSync(process.execPath, [process.env.npm_execpath, ...args], options)
  return execFileSync('npm', args, { ...options, shell: process.platform === 'win32' })
}

export function verifyInstall(directory, manifest) {
  writeFileSync(join(directory, 'package.json'), '{"private":true}')
  npm(
    ['install', '--offline', '--no-audit', '--no-fund', '--ignore-scripts', './release.tgz'],
    directory,
  )
  const binary = join(directory, 'node_modules', manifest.name, manifest.bin.hookpocket)
  const options = sandbox(directory)
  const version = npm(['exec', '--offline', '--', 'hookpocket', '--version'], directory)
  assert.equal(version.trim(), manifest.version)
  const prefix = join(directory, 'global')
  npm(
    [
      'install',
      '--global',
      '--prefix',
      prefix,
      '--offline',
      '--no-audit',
      '--no-fund',
      '--ignore-scripts',
      './release.tgz',
    ],
    directory,
  )
  const windows = process.platform === 'win32'
  const executable = windows ? join('global', 'hookpocket.cmd') : './global/bin/hookpocket'
  const globalVersion = execFileSync(executable, ['--version'], {
    cwd: directory,
    encoding: 'utf8',
    shell: windows,
    timeout: 10000,
  })
  assert.equal(globalVersion.trim(), manifest.version)
  const token = randomUUID()
  const fixture = join(directory, 'fixture.mjs')
  writeFileSync(
    fixture,
    `
    globalThis.fetch = async (url, options) => {
      if (url.href !== 'https://hookpocket.com/api/inboxes') throw Error()
      if (options.headers.Authorization !== 'Bearer ' + process.env.TEST_TOKEN)
        return new Response(null, {status:401})
      return Response.json([{id:'test-inbox', name:'Example'}])
    }
  `,
  )
  function check(args, status, expected, input, env = {}) {
    const result = spawnSync(
      process.execPath,
      ['--import', './fixture.mjs', binary, ...args],
      {
        ...options,
        env: { ...options.env, TEST_TOKEN: token, ...env },
        input,
        encoding: 'utf8',
        timeout: 10000,
      },
    )
    const output = result.stdout + result.stderr
    assert(!output.includes(token), 'CLI exposed a credential')
    assert.equal(result.status, status, 'Unexpected exit for ' + args[0])
    assert.match(output, expected)
  }
  check(['--help'], 0, /hookpocket connect/)
  check(['unknown'], 2, /Invalid command/)
  check(['connect'], 2, /--inbox/)
  check(['login', '--token-stdin'], 1, /revoked/, 'incorrect')
  check(['login', '--token-stdin'], 0, /Signed in/, token + '\n')
  check(['inboxes'], 0, /test-inbox/)
  check(['inboxes'], 1, /revoked/, undefined, { HOOKPOCKET_TOKEN: 'invalid' })
  check(['inboxes'], 1, /Cannot reach HookPocket/, undefined, {
    HOOKPOCKET_API: 'http://localhost:8787',
    HOOKPOCKET_TOKEN: token,
  })
  check(['inboxes'], 1, /No saved token/, undefined, {
    HOOKPOCKET_API: 'http://localhost:8787',
  })
  check(['logout'], 0, /removed/)
  check(['inboxes'], 1, /No saved token/)
  console.log(
    'Installed archive passed command and credential checks with simulated HTTP responses.',
  )
  return binary
}

function runStreamClient(binary, directory, occupied) {
  const options = sandbox(directory)
  const inbox = randomUUID()
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      new URL('./stream-test.mjs', import.meta.url).href,
      binary,
      'connect',
      '--inbox',
      inbox,
      '--to',
      'http://127.0.0.1:8080/base',
    ],
    {
      ...options,
      env: {
        ...options.env,
        HOOKPOCKET_API: 'http://127.0.0.1:8787',
        HOOKPOCKET_TOKEN: randomUUID(),
        TEST_INBOX: inbox,
        TEST_OCCUPIED: occupied ? '1' : '0',
      },
      encoding: 'utf8',
      timeout: 12000,
    },
  )
  assert.equal(result.status, 1)
  return result
}

export function verifyStreams(binary, directory) {
  const conflict = runStreamClient(binary, directory, true)
  assert.match(conflict.stderr, /active CLI connection/)
  assert.doesNotMatch(conflict.stderr, /Retrying/)
  const result = runStreamClient(binary, directory, false)
  assert.match(result.stdout, /Verified stream delivery and reconnect/)
  assert.match(result.stderr, /Cannot reach the local app/)
  assert.match(result.stderr, /Access ended/)
  console.log('Installed archive passed HTTP and WebSocket checks over in-memory streams.')
}
