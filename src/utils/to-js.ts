import fs from 'node:fs'
import path from 'node:path'

import ts from 'typescript'

/**
 * JavaScript projects are native ES modules. Node needs full file paths there
 * and only allows import aliases that start with "#", so both are rewritten.
 */
export function fixJsImports(source: string, dir: string): string {
  return source.replace(
    /(\bfrom\s+|\bimport\()(['"])([.@][^'"]*)\2/g,
    (match, keyword: string, quote: string, specifier: string) => {
      if (specifier.startsWith('@')) {
        // Aliases have no slash; scoped packages such as @prisma/client do.
        return specifier.includes('/')
          ? match
          : `${keyword}${quote}#${specifier.slice(1)}${quote}`
      }
      const target = path.join(dir, specifier)
      const isDirectory =
        fs.existsSync(target) && fs.statSync(target).isDirectory()
      return `${keyword}${quote}${specifier}${isDirectory ? '/index.js' : '.js'}${quote}`
    }
  )
}

export function toJs(source: string, dir: string): string {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022
    }
  })
  return fixJsImports(outputText, dir)
}

export function convertProjectToJs(targetDir: string): void {
  for (const folder of ['src', 'tests']) {
    const dir = path.join(targetDir, folder)
    for (const entry of fs.readdirSync(dir, { recursive: true }) as string[]) {
      if (!entry.endsWith('.ts')) continue
      const file = path.join(dir, entry)
      const js = toJs(fs.readFileSync(file, 'utf8'), path.dirname(file))
      fs.writeFileSync(file.replace(/\.ts$/, '.js'), js, 'utf8')
      fs.unlinkSync(file)
    }
  }

  const tsconfigPath = path.join(targetDir, 'tsconfig.json')
  const { config } = ts.readConfigFile(tsconfigPath, ts.sys.readFile)
  const aliases = config.compilerOptions.paths as Record<string, string[]>
  fs.unlinkSync(tsconfigPath)

  const packageJsonPath = path.join(targetDir, 'package.json')
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
  packageJson.type = 'module'
  packageJson.main = 'src/index.js'
  packageJson.scripts = {
    start: 'node src/index.js',
    dev: 'node --watch src/index.js',
    test: 'node --test --test-concurrency=1 "tests/**/*.test.js"'
  }
  packageJson.imports = Object.fromEntries(
    Object.entries(aliases)
      .filter(([, [dir]]) => dir!.startsWith('./src/'))
      .map(([alias, [dir]]) => [alias.replace('@', '#'), `${dir}/index.js`])
  )
  packageJson.devDependencies = {}
  fs.writeFileSync(
    packageJsonPath,
    `${JSON.stringify(packageJson, null, 2)}\n`
  )
}
