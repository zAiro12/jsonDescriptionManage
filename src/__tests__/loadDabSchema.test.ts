import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadDabSchema } from '../loadDabSchema.ts'
import { canCreateSchemaDescription } from '../dabSchema.ts'
import { createSchemaTools } from '../configSchema.ts'

const reference =
  'https://github.com/Azure/data-api-builder/releases/download/v2.1.5/dab.draft.schema.json'
const fixture = {
  $defs: { field: { type: 'string', enum: ['from-215'] } },
  properties: {
    'data-source': { type: 'object', additionalProperties: false, properties: {} },
    entities: {
      type: 'object',
      patternProperties: {
        '^.*$': {
          type: 'object',
          properties: {
            source: {
              oneOf: [
                { type: 'string' },
                {
                  type: 'object',
                  properties: {
                    parameters: {
                      oneOf: [{ type: 'object' }, { type: 'array', items: { type: 'object' } }],
                    },
                  },
                },
              ],
            },
            field: { $ref: '#/$defs/field' },
            details: { type: 'object', properties: { description: { type: 'string' } } },
          },
        },
      },
    },
  },
}

test('loads the requested version and applies the editor compatibility profile', async (t) => {
  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(JSON.stringify(fixture)),
  )
  const result = await loadDabSchema(reference)
  assert.equal(result.label, 'v2.1.5')
  assert.equal(
    fetchMock.mock.calls[0]?.arguments[0],
    'https://raw.githubusercontent.com/Azure/data-api-builder/v2.1.5/schemas/dab.draft.schema.json',
  )
  const options = fetchMock.mock.calls[0]?.arguments[1]
  assert.equal(options?.credentials, 'omit')
  assert.equal(options?.redirect, 'error')
  const tools = createSchemaTools(result.schema)
  const root = tools.resolveSchema(result.schema, {})
  const dataSource = tools.resolveSchema(tools.propertySchema(root, 'data-source'), {})
  assert.deepEqual(tools.schemaTypes(tools.propertySchema(dataSource, 'description')), ['string'])
  const entities = tools.resolveSchema(tools.propertySchema(root, 'entities'), {})
  const entity = tools.resolveSchema(tools.propertySchema(entities, 'Books'), {})
  assert.deepEqual(tools.schemaEnum(tools.propertySchema(entity, 'field')), ['from-215'])
  assert.deepEqual(tools.createSchemaValue(tools.propertySchema(entity, 'parameters')), [])
  const data = { entities: { Books: { details: {} } } }
  assert.equal(
    canCreateSchemaDescription(data, ['entities', 'Books', 'details'], result.schema, tools),
    true,
  )
  assert.equal(canCreateSchemaDescription(data, ['entities', 'Books'], result.schema, tools), false)
})

test('rejects untrusted URLs, unavailable schemas and unsupported references', async (t) => {
  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('', { status: 404 }),
  )
  await assert.rejects(loadDabSchema('https://example.com/dab.draft.schema.json'), /official/)
  assert.equal(fetchMock.mock.callCount(), 0)
  await assert.rejects(loadDabSchema(reference), /HTTP 404/)
  fetchMock.mock.mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          ...fixture,
          $defs: {},
          properties: { ...fixture.properties, other: { $ref: 'https://example.com/schema' } },
        }),
      ),
  )
  await assert.rejects(loadDabSchema(reference), /unsupported reference/)
})

test('resolves latest releases before loading their tagged schema', async (t) => {
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: unknown) => {
    calls.push(String(input))
    return new Response(JSON.stringify(calls.length === 1 ? { tag_name: 'v2.1.5' } : fixture))
  })
  const result = await loadDabSchema(
    'https://github.com/Azure/data-api-builder/releases/latest/download/dab.draft.schema.json',
  )
  assert.equal(result.label, 'v2.1.5')
  assert.deepEqual(calls, [
    'https://api.github.com/repos/Azure/data-api-builder/releases/latest',
    'https://raw.githubusercontent.com/Azure/data-api-builder/v2.1.5/schemas/dab.draft.schema.json',
  ])
})
