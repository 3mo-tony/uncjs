import fs from 'node:fs'
import path from 'node:path'

/** A 20260131120000 style prefix that always sorts after the migrations already there. */
export function nextTimestamp(migrationsDir: string): string {
  const stamp = (date: Date) =>
    date.toISOString().replace(/\D/g, '').slice(0, 14)
  const latest = fs.existsSync(migrationsDir)
    ? fs
        .readdirSync(migrationsDir)
        .map((name) => /^\d{14}(?=[-_])/.exec(name)?.[0] ?? '')
        .sort()
        .at(-1)
    : undefined
  const now = stamp(new Date())
  if (!latest || latest < now) return now

  const [, year, month, day, hour, minute, second] =
    /(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)/.exec(latest)!
  const date = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second) + 1
  )
  return stamp(new Date(date))
}

export const migrationsDir = (projectDir: string): string =>
  path.join(projectDir, 'src/migrations')
