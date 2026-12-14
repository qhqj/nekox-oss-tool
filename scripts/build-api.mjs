import { build } from 'vite'
import ts from 'typescript'
import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const outDir = resolve('install/api')
await build({
  configFile: false, envDir: false, publicDir: false,
  build: {
    outDir, emptyOutDir: true, target: 'es2020',
    lib: { entry: 'src/api.ts', formats: ['es'], fileName: () => 'nekox.mjs' },
  },
})

// Emit the public declarations only; the SDK object never escapes into the interface.
const options = {
  declaration: true, emitDeclarationOnly: true, strict: true, skipLibCheck: true,
  target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
}
const program = ts.createProgram(['src/api.ts', 'src/types/ali-oss.d.ts'], options)
const files = new Map()
const emitted = program.emit(undefined, (path, content) => files.set(resolve(path), content))
const diagnostics = [...ts.getPreEmitDiagnostics(program), ...emitted.diagnostics]
if (diagnostics.length || emitted.emitSkipped) throw new Error(ts.formatDiagnostics(diagnostics, { ...ts.sys, getCanonicalFileName: (name) => name, getNewLine: () => '\n' }))
await mkdir(resolve(outDir, 'types'), { recursive: true })
await writeFile(resolve(outDir, 'nekox.d.mts'), files.get(resolve('src/api.d.ts')).replace("'./types/oss'", "'./types/oss.js'"))
await writeFile(resolve(outDir, 'types/oss.d.ts'), files.get(resolve('src/types/oss.d.ts')))
for (const [src, dest] of [
  ['api/cli.mjs', 'cli.mjs'], ['api/README.md', 'README.md'], ['api/example.py', 'example.py'],
  ['node_modules/ali-oss/LICENSE', 'ali-oss-LICENSE.txt'],
]) await copyFile(src, resolve(outDir, dest))
