import fs from 'node:fs'
import path from 'node:path'

import { Framework } from '../types'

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

export function getTemplatesRoot(): string {
  return path.resolve(__dirname, '../../templates')
}

/** NestJS injects services, the other frameworks share one instance. */
export function serviceTemplateData(
  framework: Framework,
  pascal: string,
  camel: string
): Record<string, string> {
  return framework === 'nest'
    ? {
        baseServiceImport: '@services',
        serviceImport: "import { Injectable } from '@nestjs/common'\n",
        serviceDecorator: '@Injectable()\nexport ',
        serviceInstance: ''
      }
    : {
        baseServiceImport: './base.service',
        serviceImport: '',
        serviceDecorator: '',
        serviceInstance: `\nexport const ${camel}Service = new ${pascal}Service()\n`
      }
}
