import fs from 'node:fs'
import path from 'node:path'

export function copyDirectory(source: string, destination: string): void {
  fs.mkdirSync(destination, { recursive: true })

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const sourcePath = path.join(source, entry.name)
    const destinationPath = path.join(destination, entry.name)

    if (entry.isDirectory()) {
      copyDirectory(sourcePath, destinationPath)
      continue
    }

    fs.copyFileSync(sourcePath, destinationPath)
  }
}

export function appendLineIfMissing(filePath: string, line: string): void {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, `${line}\n`, 'utf8')
    return
  }

  const content = fs.readFileSync(filePath, 'utf8')
  if (content.includes(line)) {
    return
  }

  const suffix = content.endsWith('\n') ? '' : '\n'
  fs.writeFileSync(filePath, `${content}${suffix}${line}\n`, 'utf8')
}

export function insertBefore(
  filePath: string,
  marker: string,
  insertion: string
): void {
  const content = fs.readFileSync(filePath, 'utf8')
  if (content.includes(insertion.trim())) {
    return
  }

  if (!content.includes(marker)) {
    throw new Error(`Marker not found in ${filePath}: ${marker}`)
  }

  fs.writeFileSync(
    filePath,
    content.replace(marker, `${insertion}${marker}`),
    'utf8'
  )
}

export function insertIntoObjectLiteral(
  filePath: string,
  objectName: string,
  key: string,
  value: string
): void {
  const content = fs.readFileSync(filePath, 'utf8')
  const entry = `  ${key}: ${value},`

  if (content.includes(entry)) {
    return
  }

  const pattern = new RegExp(
    `(export const ${objectName} = \\{[\\s\\S]*?)(\\} as const)`
  )
  const match = content.match(pattern)

  if (!match) {
    throw new Error(`Could not find object ${objectName} in ${filePath}`)
  }

  let head = match[1] ?? ''
  if (head.includes(':') && !head.trimEnd().endsWith(',')) {
    head = `${head.replace(/\s*$/, '')},`
  }

  fs.writeFileSync(
    filePath,
    content.replace(pattern, `${head}\n${entry}\n${match[2] ?? ''}`),
    'utf8'
  )
}
