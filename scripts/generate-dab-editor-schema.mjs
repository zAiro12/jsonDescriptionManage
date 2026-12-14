import { readFileSync, writeFileSync } from 'node:fs'

const input = process.argv[2]
if (!input) throw new Error('Indica il percorso dello schema DAB 2.1.7 originale.')
const schema = JSON.parse(readFileSync(input, 'utf8'))
const originalId =
  'https://github.com/Azure/data-api-builder/releases/download/v2.1.7/dab.draft.schema.json'
if (schema.$id !== originalId) throw new Error('È richiesto lo schema DAB 2.1.7.')

const dataSource = schema.properties['data-source']
dataSource.properties = {
  description: { type: 'string', description: 'Optional description for the data source.' },
  ...dataSource.properties,
}
const entity = schema.properties.entities.patternProperties['^.*$']
const source = entity.properties.source.oneOf.find((option) => option.type === 'object')
if (!source?.properties.parameters)
  throw new Error('Definizione dei parametri non trovata nello schema.')
entity.properties.parameters = source.properties.parameters
entity.properties.parameters.oneOf.sort(
  (left, right) => Number(right.type === 'array') - Number(left.type === 'array'),
)
delete source.properties.parameters
schema.$id = 'urn:json-description-manager:dab-editor:2.1.7'
schema.$comment = `Profilo editor derivato da ${originalId}. I nuovi parametri sono definiti in entities.<nome>.parameters per compatibilità con il formato richiesto. Non è lo schema DAB ufficiale.`

writeFileSync(
  new URL('../src/dabEditorSchema.json', import.meta.url),
  JSON.stringify(schema, null, 2) + '\n',
)
