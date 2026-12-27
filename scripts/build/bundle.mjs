import { build } from 'esbuild'
import { readFileSync, chmodSync } from 'node:fs'
const cliBuild = await build({
  metafile: true,
  entryPoints: ['packages/cli/main.ts'],
  platform: 'node',
  target: 'node22',
  outfile: 'packages/cli/dist/index.cjs',
  bundle: true,
  define: {
    CLI_VERSION: JSON.stringify(
      JSON.parse(readFileSync('packages/cli/package.json', 'utf8')).version,
    ),
  },
  footer: {
    js: ['ws', 'zod']
      .map(
        (name) =>
          '/*! ' +
          name +
          '\n' +
          readFileSync('node_modules/' + name + '/LICENSE', 'utf8') +
          '*/',
      )
      .join('\n'),
  },
  banner: { js: '#!/usr/bin/env node' },
})
for (const file of Object.keys(cliBuild.metafile.inputs)) {
  if (file.startsWith('apps/') || file === 'packages/protocol/limits/plans.ts')
    throw Error('Unexpected CLI dependency: ' + file)
}
chmodSync('packages/cli/dist/index.cjs', 0o755)
