import { CliError } from '../domain/cli-error.ts'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

function promptForToken() {
  const input = process.stdin
  if (!input.isTTY) throw new CliError('Use an interactive terminal or login --token-stdin.')
  process.stdout.write('CLI token: ')
  return new Promise<string>((resolve) => {
    let secret = ''
    input.setRawMode(true)
    input.resume()
    input.setEncoding('utf8')

    function readCharacters(data: string) {
      for (const character of data) {
        if (character === '\x03' || character === '\r' || character === '\n') {
          input.setRawMode(false)
          input.pause()
          input.off('data', readCharacters)
          console.log()
          if (character === '\x03') process.exit(130)
          resolve(secret)
          return
        }
        if (character === '\x7f' || character === '\b') secret = secret.slice(0, -1)
        else if (secret.length < 128) secret += character
      }
    }
    input.on('data', readCharacters)
  })
}

function credentialFile(api: URL) {
  const serverKey = createHash('sha256').update(api.origin).digest('hex')
  return join(homedir(), '.hookpocket', serverKey)
}

export async function forgetToken(api: URL) {
  await rm(credentialFile(api), { force: true })
}

async function readPipe() {
  if (process.stdin.isTTY)
    throw new CliError('Pipe a token from a secret manager or run hookpocket login.')
  let token = ''
  for await (const chunk of process.stdin) {
    token += chunk
    if (token.length > 130) throw new CliError('Invalid token length.')
  }
  return token.trim()
}

async function savedToken(api: URL) {
  if (process.env.HOOKPOCKET_TOKEN) return process.env.HOOKPOCKET_TOKEN
  try {
    return await readFile(credentialFile(api), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      throw new CliError('No saved token for this server. Run hookpocket login.')
    throw error
  }
}

export async function readToken(api: URL, command: { name: string; fromPipe?: boolean }) {
  const value =
    command.name === 'login'
      ? await (command.fromPipe ? readPipe() : promptForToken())
      : await savedToken(api)
  if (!/^[!-~]{1,128}$/.test(value))
    throw new CliError('Invalid CLI token. Copy it from Account → CLI tokens.')
  return value
}

export async function saveToken(api: URL, token: string) {
  await mkdir(join(homedir(), '.hookpocket'), { recursive: true, mode: 0o700 })
  await forgetToken(api)
  await writeFile(credentialFile(api), token, { flag: 'wx', mode: 0o600 })
}
