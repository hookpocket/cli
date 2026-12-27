# HookPocket CLI

Forward webhooks from [HookPocket](https://hookpocket.com) to your local HTTP app. Use Node.js 22.14 or later.

## Install

Once the package is published, install it globally or run it with npx.

```sh
npm install -g hookpocket
hookpocket --version
hookpocket --help
```

For one-off use, run `npx hookpocket --help`. You can also put `npx` before each command below.

## Forward requests

The CLI connects to https://hookpocket.com by default. Replace INBOX_ID with the identifier printed by hookpocket inboxes and LOCAL_SERVER_WEBHOOK_ENDPOINT with the full URL of your local handler, including its port and path.

```sh
hookpocket login
hookpocket inboxes
hookpocket connect --inbox INBOX_ID --to LOCAL_SERVER_WEBHOOK_ENDPOINT
```

Send a test to the receiving URL shown in Requests. Press Ctrl+C to stop forwarding. Run `hookpocket logout` to remove the saved login.

## Connection settings

For local development, run `export HOOKPOCKET_API=http://localhost:8787` in your terminal. Run `unset HOOKPOCKET_API` to return to the hosted service. Each server uses its own saved login.

Create a CLI token under Settings → Local forwarding and paste it at the hidden prompt. The fallback file is under ~/.hookpocket, separated by server, with Unix permissions 0600. On Windows restrict the folder to your user in Security properties. On a shared machine use a secret manager to supply HOOKPOCKET_TOKEN instead. Developer automation tokens work through the same variable. Never put tokens in commands. Logout removes the file. Revoke the token on the dashboard and unset any environment variable too.

Select the right token in Settings. Only one destination receives new events. Ctrl+C disconnects. If the connection drops the CLI retries without replaying old requests. Check the selected inbox, token expiry and connection limits if nothing arrives. Protocol 1 requires server protocol 1. Install a reviewed compatible release if prompted.

## Local delivery

If your handler path is /webhooks, a suffix /payment becomes /webhooks/payment. Query strings and body bytes pass through. Host and length are rebuilt. URL-based signatures may need the public URL in your local configuration. Redirects are returned as results. Use a dedicated development route. Anyone who knows the receiving URL can send it untrusted data. Avoid privileged apps. Only use --allow-remote with a server you control. Local apps have 15 seconds to respond and the CLI runs at most five requests at once.

For automation, prefer injecting HOOKPOCKET_TOKEN from a secret manager. To save a login from a pipe, pass the token on standard input to `hookpocket login --token-stdin`. Never pass it as an argument.

Help, version and successful commands exit with 0. A failed login, revoked access or server failure exits with 1. Bad command options or configuration exit with 2. A running forwarder retries temporary disconnects. If the local app fails, the CLI reports the failure and keeps listening.

For help with login or delivery, see [CLI troubleshooting](https://hookpocket.com/support).

## Licence

The HookPocket CLI is available under the MIT licence. See LICENSE for the full terms. The bundled executable includes the licence notices for ws and zod.

## Build from source

Use the Node version in .nvmrc. Run these commands from the root of this repository.

```sh
npm ci
npm run check
npm run cli:pack
npm install -g ./release.tgz
```

The CLI includes the protocol definitions it needs. You can build and test it without a server checkout. See [the release guide](clireadme.md) for the full test procedure.
