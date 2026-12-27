# HookPocket CLI

Forward webhooks from [HookPocket](https://hookpocket.com) to your app and inspect each request in the dashboard.

## Install

The first npm release is pending. Once it’s available, use Node.js 22.14 or later and run the following command.

```sh
npm install -g hookpocket
```

For a one-off command, use `npx hookpocket --help`.

## Sign in

In the HookPocket dashboard, open **Settings**, select your inbox and create a CLI token under **Local forwarding**.

```sh
hookpocket login
```

Paste the token when prompted. Keep it private.

## Forward webhooks

List your inboxes and copy the ID of the one you selected.

```sh
hookpocket inboxes
```

Replace `INBOX_ID` with that ID and `LOCAL_SERVER_WEBHOOK_ENDPOINT` with the full URL of your app’s webhook handler, including the port and path.

```sh
hookpocket connect --inbox INBOX_ID --to LOCAL_SERVER_WEBHOOK_ENDPOINT
```

Keep the terminal open. Send a test webhook to the receiving URL shown in **Requests**. Open the request in the dashboard to see how your app responded.

Press **Ctrl+C** to stop forwarding. To sign out, run `hookpocket logout`.

## Help

Run `hookpocket --help` to see available commands or `hookpocket --version` to check your installed version. For connection problems, see [CLI troubleshooting](https://hookpocket.com/support).

## Licence

The HookPocket CLI uses the MIT licence. See LICENSE for the full terms. The executable includes the licence notices for ws and zod.
