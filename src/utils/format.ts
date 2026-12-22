import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

/** Shared files that every module adds a line to. */
export const REGISTRIES = [
  'src/*/index.*',
  'src/app.module.ts',
  'src/constants/*',
  'src/models/associations.*',
  'src/swagger/paths/index.*',
  'src/types/dtos/index.*'
]

/** Formats generated files with the project's own Prettier, if it has one. */
export function formatFiles(
  projectDir: string,
  files: string[],
  cwd = projectDir
): void {
  const bin = path.join(projectDir, 'node_modules/prettier/bin/prettier.cjs')
  if (!fs.existsSync(bin)) return
  // Only about looks, so it does not matter if it fails.
  spawnSync(
    process.execPath,
    [
      bin,
      '--write',
      '--log-level',
      'silent',
      '--no-error-on-unmatched-pattern',
      ...files
    ],
    { cwd, stdio: 'ignore' }
  )
}
