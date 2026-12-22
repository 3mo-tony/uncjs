/** Names that are on in the project, such as "phone" or "totp". */
export type Flags = Set<string>

/** "a", "!a", "a|b" and "a&b". */
function isOn(condition: string, flags: Flags): boolean {
  if (condition.includes('|')) {
    return condition.split('|').some((name) => isOn(name, flags))
  }
  if (condition.includes('&')) {
    return condition.split('&').every((name) => isOn(name, flags))
  }
  return condition.startsWith('!')
    ? !flags.has(condition.slice(1))
    : flags.has(condition)
}

/**
 * Keeps only the parts of a template that the project needs. Understands
 * "// @if name", "// @else" and "// @end". Returns undefined when the file
 * starts with "// @file name" and that is off.
 */
export function applyDirectives(
  source: string,
  flags: Flags
): string | undefined {
  const open: boolean[] = []
  const output: string[] = []

  for (const line of source.split('\n')) {
    const directive = /^\s*\/\/ @(file|if|else|end)\b ?(\S*)/.exec(line)
    if (!directive) {
      if (open.every(Boolean)) output.push(line)
      continue
    }
    const [, name, condition = ''] = directive
    if (name === 'file' && !isOn(condition, flags)) return undefined
    if (name === 'if') open.push(isOn(condition, flags))
    if (name === 'else') open.push(!open.pop())
    if (name === 'end' && open.pop() === undefined) {
      throw new Error('Template has an @end without an @if')
    }
  }
  if (open.length) throw new Error('Template has an @if without an @end')

  return (
    output
      .join('\n')
      // What was removed leaves empty lines, and commas after the last item.
      .replace(/\n{3,}/g, '\n\n')
      .replace(/,(\s*\n\s*[}\])])/g, '$1')
      .replace(/([{[(])\n\n/g, '$1\n')
      .replace(/\n\n(\s*[}\])])/g, '\n$1')
  )
}
