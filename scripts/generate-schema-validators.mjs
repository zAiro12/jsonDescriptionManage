import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv from 'ajv'
import Ajv04 from 'ajv-draft-04'
import Ajv2019 from 'ajv/dist/2019.js'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import standaloneCode from 'ajv/dist/standalone/index.js'
import draft06 from 'ajv/dist/refs/json-schema-draft-06.json' with { type: 'json' }
import { build } from 'esbuild'

const output = resolve('src/generated/schemaValidators.mjs')
const fingerprint = createHash('sha256')
  .update(readFileSync(fileURLToPath(import.meta.url)))
  .update(readFileSync('package-lock.json'))
  .digest('hex')
const banner = `// Generated JSON Schema validators: ${fingerprint}`
if (process.argv.includes('--if-missing') && existsSync(output) &&
  readFileSync(output, 'utf8').startsWith(banner)) process.exit(0)

const options = { allErrors: true, strict: false, code: { source: true } }
function createValidators(AjvClass, extraSchemas = []) {
  const builtins = new AjvClass(options)
  for (const schema of extraSchemas) builtins.addMetaSchema(schema)
  const ajv = addFormats(new AjvClass({ ...options, meta: false, validateSchema: false }))
  for (const [id, entry] of Object.entries(builtins.schemas)) {
    if (entry && typeof entry === 'object' && entry.schema) ajv.addSchema(entry.schema, id)
  }
  return ajv
}
const ajv04 = createValidators(Ajv04)
const ajv07 = createValidators(Ajv, [draft06])
const ajv2019 = createValidators(Ajv2019)
const ajv2020 = createValidators(Ajv2020)
const schemas = {
  draft04: [ajv04, 'http://json-schema.org/draft-04/schema'],
  draft06: [ajv07, 'http://json-schema.org/draft-06/schema'],
  draft07: [ajv07, 'http://json-schema.org/draft-07/schema'],
  draft2019: [ajv2019, 'https://json-schema.org/draft/2019-09/schema'],
  draft2020: [ajv2020, 'https://json-schema.org/draft/2020-12/schema'],
}

mkdirSync(resolve('src/generated'), { recursive: true })
await build({
  stdin: {
    contents: Object.keys(schemas).map((name) => `export { default as ${name} } from "meta:${name}";`).join('\n'),
    resolveDir: process.cwd(),
    loader: 'js',
  },
  bundle: true,
  format: 'esm',
  platform: 'browser',
  outfile: output,
  banner: { js: banner },
  plugins: [{
    name: 'compiled-metaschemas',
    setup(builder) {
      builder.onResolve({ filter: /^meta:/ }, (args) => ({ path: args.path.slice(5), namespace: 'meta' }))
      builder.onLoad({ filter: /.*/, namespace: 'meta' }, (args) => {
        const [ajv, id] = schemas[args.path]
        const validate = ajv.getSchema(id)
        if (!validate) throw new Error(`Meta-schema not found: ${id}`)
        return { contents: standaloneCode(ajv, validate), loader: 'js', resolveDir: process.cwd() }
      })
    },
  }],
})
