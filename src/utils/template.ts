import fs from 'node:fs'
import path from 'node:path'

export function renderTemplate(
  template: string,
  data: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => data[key] ?? '')
}

export function renderTemplateFile(
  templatePath: string,
  data: Record<string, string>
): string {
  const template = fs.readFileSync(templatePath, 'utf8')
  return renderTemplate(template, data)
}

export function writeFromTemplate(
  templatePath: string,
  outputPath: string,
  data: Record<string, string>
): void {
  const content = renderTemplateFile(templatePath, data)
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, content, 'utf8')
}

export function getTemplatesRoot(): string {
  return path.resolve(__dirname, '../../templates')
}
