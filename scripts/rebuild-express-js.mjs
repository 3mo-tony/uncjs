import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

function walk(dir, files = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, files)
    else files.push(p)
  }
  return files
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name)
    const d = path.join(dest, e.name)
    if (e.isDirectory()) copyDir(s, d)
    else fs.copyFileSync(s, d)
  }
}

const expressJs = 'templates/app/express/js'
fs.rmSync(expressJs, { recursive: true, force: true })
copyDir('templates/app/express/ts', expressJs)

let n = 0
for (const file of walk(expressJs)) {
  if (!file.endsWith('.ts')) continue
  const src = fs.readFileSync(file, 'utf8')
  const out = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true
    }
  }).outputText
  fs.writeFileSync(file.replace(/\.ts$/, '.js'), out)
  fs.unlinkSync(file)
  n++
}

const tsconfig = path.join(expressJs, 'tsconfig.json')
if (fs.existsSync(tsconfig)) fs.unlinkSync(tsconfig)

fs.writeFileSync(
  path.join(expressJs, 'package.json'),
  `${JSON.stringify(
    {
      name: 'uncjs-app',
      version: '1.0.1',
      main: 'src/index.js',
      scripts: {
        start: 'node src/index.js',
        dev: 'nodemon src/index.js'
      },
      dependencies: {
        express: '^5.1.0',
        'module-alias': '^2.2.3',
        zod: '^4.0.14'
      },
      devDependencies: {
        nodemon: '^3.1.10'
      },
      _moduleAliases: {
        '@types': 'src/types',
        '@config': 'src/config',
        '@loaders': 'src/loaders',
        '@contracts': 'src/contracts',
        '@combinedServices': 'src/combined-services',
        '@services': 'src/services',
        '@utils': 'src/utils',
        '@routes': 'src/routes',
        '@controllers': 'src/controllers',
        '@constants': 'src/constants',
        '@models': 'src/models',
        '@schema': 'src/schemas',
        '@middlewares': 'src/middlewares',
        '@adapters': 'src/adapters',
        '@interceptors': 'src/interceptors',
        '@processes': 'src/processes'
      }
    },
    null,
    2
  )}\n`
)

console.log('transpiled', n, 'files')
console.log(
  fs.readFileSync(
    'templates/app/express/js/src/loaders/express.loader.js',
    'utf8'
  )
)
