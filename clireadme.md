# HookPocket CLI

**Publication is pending.** The approved package name is `hookpocket`, version `0.1.0`, under the MIT licence. The planned npm tag is `latest`. Approval covers package preparation only. No version or placeholder has been published by this project during preparation.

The owner reported a 404 from the npm registry. That did not reserve the name. The server is live at https://hookpocket.com and still restricts sign-in to the configured tester.

## Try the archive before publishing

Use the Node version in `.nvmrc` for development. The bundled CLI requires Node 22.14 or later. From the repository root run these commands.

```sh
npm ci
npm run lint
npm run check
npm run cli:pack
npm run cli:verify-archive
node scripts/npm/pack.mjs --installed-archive --network
```

The pack command produces the ignored file `release.tgz`. It contains package.json, README.md, LICENSE and dist/index.cjs. The executable includes the shared protocol, ws and zod. Their licence notices are in the bundle. The verifier checks the file list and common secret patterns. Inspect the actual archive too. A pattern check cannot detect every secret.

```sh
tar -tzf release.tgz
npx --package=./release.tgz hookpocket --help
npm install -g ./release.tgz
hookpocket --version
```

The verifier installs the archive outside this repository. It also installs it globally under a temporary folder. The manual global install above is only needed to use the command outside the tests.

### What the tests cover

- The offline checks use a temporary home folder, random test tokens, simulated API replies and streams in memory. They check help, version, login, invalid tokens, listing, reconnect, binary forwarding, a stopped local app, revoked access and logout.
- The network check starts local HTTP and WebSocket servers. It disconnects the client, checks reconnect and forwarding, stops the target and then the API, and checks error handling. It never uses a live account. GitHub Actions requires this check.
- `.github/workflows/cli-check.yml` builds one archive on Linux. It tests that archive on Linux with Node 22.14, 24 and 26 and on macOS and Windows with Node 24. These runner checks are pending until a workflow passes. Local checks ran on macOS with Node 22.22.3. The local sandbox denied opening a TCP listener, so real loopback remains unverified here.
- A real sign-in, hidden prompt, operating system file permissions, TLS and a deployed WebSocket still need a manual check. Use a disposable inbox and CLI token. Never paste tokens in a command, release note, screenshot or chat.

### Check the deployed app

1. Sign in at https://hookpocket.com. Create a test inbox. Open Settings → Local forwarding and create a CLI token. Select it as the destination.
2. Start your test HTTP handler. Use the URL it actually listens on. Replace INBOX_ID with the ID from the CLI. The public receiving key is different.
3. Run these commands. Paste the token only when login asks for it.

```sh
hookpocket login
hookpocket inboxes
hookpocket connect --inbox INBOX_ID --to LOCAL_SERVER_WEBHOOK_ENDPOINT
```

4. From another terminal send the harmless example in Docs to this inbox. Check both the local app and delivery result. Briefly disconnect and reconnect the network. Send another event after the CLI reconnects. Check that a stopped handler reports a local error.
5. Revoke the test token in Settings. Check the CLI stops or denies reconnection. Run `hookpocket logout` to remove the local copy. Logout alone does not revoke a token on the server.

The default API is https://hookpocket.com. Developers can use `export HOOKPOCKET_API=http://localhost:8787` and restore the default with `unset HOOKPOCKET_API`. In PowerShell use `$env:HOOKPOCKET_API = 'http://localhost:8787'` and `Remove-Item Env:HOOKPOCKET_API`. Saved logins are separate per origin. An explicit HOOKPOCKET_TOKEN overrides the saved login. Unset it before testing another server.

## One-time npm and GitHub setup

1. Sign in to [npm](https://www.npmjs.com/login) or [create an account](https://www.npmjs.com/signup). Complete the email verification. Under your profile choose Account → Two-Factor Authentication → Enable 2FA. Register a security key or passkey and store recovery codes privately. See [npm account security](https://docs.npmjs.com/configuring-two-factor-authentication/).
2. We chose the unscoped name `hookpocket`. You do not need an npm organisation for it. The GitHub organisation does not reserve any npm name.
3. Check `npm view hookpocket name version maintainers --registry=https://registry.npmjs.org/` again before release. If a package exists, check `npm owner ls hookpocket`. Stop if ownership is unclear or the registry is unreachable.
4. We updated packages/cli/package.json, packages/cli/LICENSE and the lockfile for the approved identity. The dashboard will keep its source-install instructions until the first stable publication is verified. The release notes are in docs/cli-0.1.0.md.
5. In [GitHub Actions variables](https://github.com/hookpocket/cli/settings/variables/actions), set `NPM_PACKAGE` to `hookpocket` and `NPM_LICENSE` to `MIT`. Both are public metadata. No NPM_TOKEN or GitHub environment is needed. The backend workflow uses its own credentials.
6. **Needs confirmation** Check the repository visibility and the organisation plan in GitHub organisation settings under Billing. With the appropriate access you can also run `gh repo view hookpocket/cli --json visibility` and `gh api orgs/hookpocket --jq .plan.name`. A missing plan value is inconclusive. [GitHub environment reviewers](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments) depend on visibility and plan. We use a deliberate manual release and npm approval. Restrict write access to trusted maintainers. Review changes to the workflow files. Allow the release jobs to create tags and GitHub releases within repository rules.
7. Merge the reviewed changes into main. PRs run checks only. A merge here cannot deploy the server or publish the CLI. Keep main at the approved commit until the release is finished.

## First publication of a new name

Do this only after explicit release approval. [npm staged publishing](https://docs.npmjs.com/staged-publishing/) creates a public 0.0.0-stage placeholder for a new name. Even that first upload needs approval. If the package already exists and you own it, skip bootstrap and configure trust first.

1. Open [Deploy HookPocket CLI](https://github.com/hookpocket/cli/actions/workflows/cli-release.yml) → Run workflow. Select main. Set **mode** to bootstrap, **confirmation** to `hookpocket@0.1.0` and **commit** to the reviewed 40-character main SHA. Use `git rev-parse HEAD` on the reviewed checkout. This runs checks and reserves the source tag `cli-v0.1.0`. It does not upload to npm.
2. Wait for a successful run. Download the cli-archive artifact from its summary and unzip it in an empty directory. Compare the command below with the summary. Keep the original release.tgz intact.

```sh
node -e "console.log('sha512-'+require('node:crypto').createHash('sha512').update(require('node:fs').readFileSync('release.tgz')).digest('base64'))"
```

3. Use Node 24 and npm 11.21.3 for these publishing commands. Install that npm version only if needed. Run `npm login --registry=https://registry.npmjs.org/` and complete the browser prompt. Check `npm whoami`. For an approved stable version, run the following in the empty directory with the downloaded archive. Use next instead of latest for a prerelease.

```sh
npm stage publish ./release.tgz --registry=https://registry.npmjs.org/ --access public --tag latest --ignore-scripts
```

4. In npm's **Staged Packages** tab check the name, version, tag and source. Use `npm stage download STAGE_ID` to inspect the staged tarball and compare its SHA-512 with the run. Reject mismatches. Approve the exact package with 2FA. Run `npm logout` if you no longer need local registry access.
5. Run **finish** as described below. Then set up trust for later versions.

## Trusted publishing

On npm open the package → Settings → Trusted Publisher → GitHub Actions. GitHub gives npm a short-lived identity for this workflow through OpenID Connect (OIDC). There is no saved publish token.

| npm field | Value |
| --- | --- |
| Organization or user | hookpocket |
| Repository | cli |
| Workflow filename | cli-release.yml |
| Environment name | Leave blank |
| Allowed actions | Stage only. Leave direct publish and dist-tag management off. |

Save the publisher. Restrict traditional token publishing under Publishing access once trust works. See [npm trusted publishers](https://docs.npmjs.com/trusted-publishers/). Only the stage job requests an identity token. It receives the checked archive and verifies its digest without checking out project code. Separate jobs reserve a tag and create the GitHub release. A GitHub tag points to one source commit. An npm tag such as latest tells npm which version to install.

## Each later release

1. Bump the version in packages/cli/package.json and refresh the lockfile. Increment the patch for fixes, minor for compatible additions or major for breaking changes. A prerelease can look like 0.2.0-beta.1. Add docs/cli-VERSION.md and merge after checks. Review the exact name, version, notes and commit.
2. After approval, run **Deploy HookPocket CLI** on main with mode **stage**, confirmation `hookpocket@VERSION` and the full main commit. The workflow uses next for prereleases and latest for stable releases. It checks the registry, reserves a unique source tag, checks the archive and submits it for npm approval. Every run uses one shared concurrency group.
3. Check the staged package and approve it on npm with 2FA as above. Until then the new version is unavailable to users.
4. Run the workflow again with mode **finish** and the same confirmation and commit. It checks the published integrity, npm tag and source tag before creating the GitHub release. It never publishes again. Verify `npm view hookpocket@VERSION dist.integrity` and `npx --yes hookpocket@VERSION --version`. Compare the result with the run summary.
5. After the first successful stable release, record the real npm link, name, version, commit, install commands and completed setup in this file. Set published to true in scripts/cloudflare/cli-package.json in the separate server repository. Merge this change so Docs can offer the verified package.

### Users and updates after publication

Run `npm install -g hookpocket@latest` for a global installation or to update it. Run `npx hookpocket@latest --help` for one-off use. Verify with `hookpocket --version`. There is no self-updater.

### When something goes wrong

- If a check fails before a tag is created, fix it and review the new commit. Never override a registry failure or reuse a published version.
- A reserved Git tag prevents a second upload. If staging failed or the network timed out, inspect Staged Packages and the public registry before taking action. If the correct package already went live, use finish only. If an upload failed or was rejected, use a new version. Keep the original tag for the audit trail.
- If main moved, do not retag a different commit. Verify the original artifact digest, npm version, tag and source SHA manually before creating a release from the original cli-vVERSION tag.
- For a broken published version, notify users, install the last good version with `npm install -g hookpocket@GOOD_VERSION` and publish a patch with a new version. An authorised npm maintainer can use `npm deprecate hookpocket@BAD_VERSION "Upgrade to the fixed version"` and restore latest with `npm dist-tag add hookpocket@GOOD_VERSION latest`. Confirm the chosen versions first. These operations need separate approval. Never put registry credentials into Git or Actions logs.
