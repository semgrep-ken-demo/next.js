import { execFile } from 'child_process'
import { realpathSync } from 'fs'
import path from 'path'
import { getProjectDir } from '../lib/get-project-dir'
import { getNpxCommand } from '../lib/helpers/get-npx-command'

interface NextUpgradeOptions {
  revision: string
  verbose: boolean
}

const VALID_REVISION = /^[a-zA-Z0-9._-]+$/

const KNOWN_NPX_COMMANDS: Record<string, string[]> = {
  'npx --yes': ['npx', '--yes'],
  'pnpm --silent dlx': ['pnpm', '--silent', 'dlx'],
  'yarn --quiet dlx': ['yarn', '--quiet', 'dlx'],
}

export function spawnNextUpgrade(
  directory: string | undefined,
  options: NextUpgradeOptions
) {
  const baseDir = realpathSync(path.resolve(getProjectDir(directory)))

  if (!VALID_REVISION.test(options.revision)) {
    throw new Error(`Invalid revision: ${options.revision}`)
  }

  const detected = getNpxCommand(baseDir)
  const resolved = KNOWN_NPX_COMMANDS[detected]
  if (!resolved) {
    throw new Error(`Unexpected package manager command: ${detected}`)
  }
  const [command, ...defaultArgs] = resolved

  const args = [
    ...defaultArgs,
    '@next/codemod@canary',
    'upgrade',
    options.revision,
  ]
  if (options.verbose) {
    args.push('--verbose')
  }

  execFile(command, args, { cwd: baseDir }, (error) => {
    process.exitCode = error ? 1 : 0
  })
}
