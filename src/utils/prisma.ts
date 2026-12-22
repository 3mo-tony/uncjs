import { spawnSync } from 'node:child_process'

/** Refreshes the Prisma client so its types match schema.prisma. */
export function runPrismaGenerate(projectDir: string): void {
  console.log('\nRunning prisma generate...')
  const win = process.platform === 'win32'
  const result = spawnSync(
    win ? 'npm.cmd' : 'npm',
    ['exec', '--no', '--', 'prisma', 'generate'],
    { cwd: projectDir, stdio: 'inherit', shell: win }
  )
  if (result.status !== 0) {
    console.warn(
      '\nWarning: prisma generate failed. Run `npx prisma generate` manually.'
    )
  }
}
