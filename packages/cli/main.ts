import { forgetToken, readToken, saveToken } from './services/credential-service.ts'
import { apiAddress, listInboxes } from './clients/account-client.ts'
import { connectInbox } from './clients/websocket-client.ts'
import { help, parseCommand } from './domain/arguments.ts'
import { CliError } from './domain/cli-error.ts'

declare const CLI_VERSION: string

async function main() {
  const command = parseCommand(process.argv.slice(2))
  if (command.name === 'help') return console.log(help)
  if (command.name === 'version') return console.log(CLI_VERSION)
  const api = apiAddress()
  if (command.name === 'logout') {
    await forgetToken(api)
    console.log(
      'Local token removed. Revoke it in Account → CLI tokens and unset any environment token.',
    )
    return
  }
  const token = await readToken(api, command)
  if (command.name === 'connect')
    return connectInbox(api, token, command.inbox, command.destination)
  const inboxes = await listInboxes(api, token)
  if (command.name === 'inboxes') return console.table(inboxes)
  await saveToken(api, token)
  console.log('Signed in.')
}

main().catch((error) => {
  if (error instanceof CliError) {
    console.error(error.message)
    process.exitCode = error.exitCode
  } else {
    console.error(
      'Could not complete the command. Check access to your home directory and try again.',
    )
    process.exitCode = 1
  }
})
