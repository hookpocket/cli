import { parseArgs } from 'node:util'
import { CliError } from './cli-error.ts'
import { parseDestination } from './destination.ts'

export const help = `HookPocket — forward webhooks to a local app

  hookpocket login                    Save a CLI token from Account → CLI tokens
  hookpocket inboxes                  List your inboxes
  hookpocket connect --inbox ID --to URL
  hookpocket logout                   Remove this server's saved token

Use login --token-stdin to read a token from a secure pipe.
Use connect --allow-remote only for a destination you control.
Use --help or --version for command information.`

export function parseCommand(args: string[]) {
  if (!args.length || args.includes('--help') || args.includes('-h'))
    return { name: 'help' } as const
  if (args.length === 1 && ['-v', '--version'].includes(args[0]))
    return { name: 'version' } as const
  const [name, ...flags] = args
  if (
    name === 'login' &&
    (!flags.length || (flags.length === 1 && flags[0] === '--token-stdin'))
  )
    return { name, fromPipe: flags.length === 1 } as const
  if ((name === 'inboxes' || name === 'logout') && !flags.length) return { name } as const
  if (name !== 'connect') throw new CliError('Invalid command. Run hookpocket --help.', 2)
  let options
  try {
    options = parseArgs({
      args: flags,
      options: {
        inbox: { type: 'string' },
        to: { type: 'string' },
        'allow-remote': { type: 'boolean' },
      },
    }).values
  } catch {
    throw new CliError('Invalid options. Use hookpocket connect --inbox ID --to URL.', 2)
  }
  if (!options.inbox || !options.to)
    throw new CliError('Use hookpocket connect --inbox ID --to URL.', 2)
  try {
    const destination = parseDestination(options.to, options['allow-remote'])
    return { name, inbox: options.inbox, destination } as const
  } catch {
    throw new CliError(
      'Invalid --to. Use a local HTTP or HTTPS URL without credentials, query or fragment.',
      2,
    )
  }
}
