import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canCreateDabDescription, isDabSchemaUri, shouldLoadDabSchema } from '../dabSchema.ts'
import type { JsonPath } from '../dabSchema.ts'

test('allows missing descriptions only at supported editor profile locations', () => {
  const allowed: JsonPath[] = [
    ['data-source'],
    ['runtime', 'mcp'],
    ['entities', 'Books'],
    ['entities', '0'],
    ['entities', 'Books', 'fields', 0],
    ['entities', 'Books', 'parameters', 0],
    ['entities', 'Books', 'source', 'parameters', 1],
  ]
  for (const path of allowed) assert.equal(canCreateDabDescription(path, {}), true, JSON.stringify(path))

  const forbidden: JsonPath[] = [
    [],
    ['runtime'],
    ['data-source', 'options'],
    ['runtime', 'rest'],
    ['entities'],
    ['entities', 0],
    ['entities', 'Books', 'source'],
    ['entities', 'Books', 'permissions', 0],
    ['entities', 'Books', 'fields', '0'],
    ['entities', 'Books', 'source', 'parameters', 'name'],
    ['entities', 'Books', 'fields', 0, 'extra'],
    ['autoentities', 'default', 'template'],
    ['properties', 'entities', 'Books'],
  ]
  for (const path of forbidden) assert.equal(canCreateDabDescription(path, {}), false, JSON.stringify(path))
})

test('does not replace existing descriptions or offer creation on non-objects', () => {
  const path = ['entities', 'Books']
  for (const description of ['', 'Existing', null, false, 0, {}, []]) {
    const value = { description }
    assert.equal(canCreateDabDescription(path, value), false)
    assert.deepEqual(value, { description })
  }
  for (const value of [null, [], 'text', 1, true]) {
    assert.equal(canCreateDabDescription(path, value), false)
  }
})

test('recognizes DAB schema references without enabling DAB mode for JSON schemas or unrelated URLs', () => {
  assert.equal(isDabSchemaUri('https://github.com/Azure/data-api-builder/releases/download/v2.1.7/dab.draft.schema.json'), true)
  assert.equal(isDabSchemaUri('https://github.com/Azure/data-api-builder/releases/latest/download/dab.draft.schema.json'), true)
  assert.equal(isDabSchemaUri('https://raw.githubusercontent.com/Azure/data-api-builder/main/schemas/dab.draft.schema.json'), true)
  for (const value of [undefined, null, {}, 'http://json-schema.org/draft-07/schema', 'https://example.com/dab.draft.schema.json']) {
    assert.equal(isDabSchemaUri(value), false)
  }
})

test('only requests unrelated schemas when DAB features are explicitly enabled', () => {
  const jsonSchema = 'http://json-schema.org/draft-07/schema'
  assert.equal(shouldLoadDabSchema(jsonSchema, false), false)
  assert.equal(shouldLoadDabSchema(jsonSchema, true), true)
  assert.equal(shouldLoadDabSchema(null, false), false)
  assert.equal(shouldLoadDabSchema(null, true), true)
  assert.equal(shouldLoadDabSchema(undefined, false), true)
  assert.equal(shouldLoadDabSchema('https://github.com/Azure/data-api-builder/releases/download/v2.1.7/dab.draft.schema.json', false), true)
})
