import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { isJsonMetaSchemaReference, validateSchemaDocument } from '../schemaValidation.ts'

const references = [
  'http://json-schema.org/draft-04/schema#',
  'http://json-schema.org/draft-06/schema#',
  'http://json-schema.org/draft-07/schema#',
  'https://json-schema.org/draft/2019-09/schema',
  'https://json-schema.org/draft/2020-12/schema',
]

test('validates schema documents against their declared official meta-schema', async () => {
  for (const reference of references) {
    assert.deepEqual(await validateSchemaDocument({
      $schema: reference,
      type: 'object',
      properties: { title: { type: 'string' } },
    }), { kind: 'valid' }, reference)

    const result = await validateSchemaDocument({
      $schema: reference,
      type: 'object',
      properties: { title: { type: 42 } },
    })
    assert.equal(result.kind, 'invalid', reference)
    if (result.kind === 'invalid') assert.ok(result.errors.some((message) => message.includes('/properties/title/type')))
  }
})

test('validates the included editor schema against draft-07', async () => {
  const document: unknown = JSON.parse(await readFile(new URL('../dabEditorSchema.json', import.meta.url), 'utf8'))
  assert.deepEqual(await validateSchemaDocument(document), { kind: 'valid' })
})

test('rejects invalid URI formats in the declared meta-schema', async () => {
  const result = await validateSchemaDocument({
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: 'not a valid URI',
  })
  assert.equal(result.kind, 'invalid')
  if (result.kind === 'invalid') assert.ok(result.errors.some((message) => message.includes('/$id')))
})

test('reports unsupported official dialects without applying DAB or fetching arbitrary URLs', async () => {
  const reference = 'https://json-schema.org/draft-03/schema#'
  assert.deepEqual(await validateSchemaDocument({ $schema: reference }), { kind: 'unsupported', reference })
  assert.deepEqual(await validateSchemaDocument({ $schema: 'https://example.com/schema' }), { kind: 'not-applicable' })
  assert.deepEqual(await validateSchemaDocument({ description: 'ordinary JSON' }), { kind: 'not-applicable' })
  assert.equal(isJsonMetaSchemaReference('https://json-schema.org.example.com/draft-07/schema'), false)
  assert.equal(isJsonMetaSchemaReference('https://json-schema.org/draft-07/schema#'), true)
})
