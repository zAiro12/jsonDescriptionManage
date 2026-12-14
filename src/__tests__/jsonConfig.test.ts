import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extractFields, mergeEntityFields, parseFieldNames } from '../jsonConfig.ts'
import type { JsonValue } from '../jsonConfig.ts'
import {
  createSchemaValue,
  dabEditorSchema,
  propertySchema,
  resolveSchema,
  schemaEnum,
  schemaTypes,
} from '../configSchema.ts'

test('creates fields from names, keeps key metadata and does not change unrelated configuration', () => {
  const original = {
    runtime: { mcp: { enabled: true } },
    entities: {
      Books: {
        source: { object: 'dbo.Books', type: 'view', 'key-fields': ['id'] },
        permissions: [],
      },
    },
  }
  const snapshot = structuredClone(original)
  const fields = parseFieldNames('id\nname;brand,reference').map((name) => ({ name }))
  const updated = mergeEntityFields(original, 'Books', fields)
  assert.deepEqual(updated, {
    ...original,
    entities: {
      Books: {
        ...original.entities.Books,
        fields: [
          { name: 'id', 'primary-key': true },
          { name: 'name', 'primary-key': false },
          { name: 'brand', 'primary-key': false },
          { name: 'reference', 'primary-key': false },
        ],
      },
    },
  })
  assert.deepEqual(original, snapshot)
})

test('imports fields from all supported formats and fills only missing metadata', () => {
  const incoming: JsonValue[] = [
    { name: 'id', description: 'Imported', 'primary-key': true },
    { name: 'new', description: 'New field' },
  ]
  const sources: JsonValue[] = [
    incoming,
    { fields: incoming },
    { entities: { Books: { fields: incoming } } },
  ]
  for (const source of sources) {
    const root = {
      entities: { Books: { fields: [{ name: 'id', description: 'Keep', alias: 'identifier' }] } },
    }
    assert.deepEqual(mergeEntityFields(root, 'Books', extractFields(source, 'Books')), {
      entities: {
        Books: {
          fields: [
            { name: 'id', description: 'Keep', 'primary-key': true, alias: 'identifier' },
            { name: 'new', description: 'New field' },
          ],
        },
      },
    })
  }
})

test('rejects ambiguous or malformed field imports instead of losing data', () => {
  const root = { entities: { Books: { fields: [{ name: 'id', description: 'Keep' }] } } }
  const snapshot = structuredClone(root)
  for (const incoming of [[{ name: 'id' }, { name: 'id' }], [{ name: '' }], [null], ['id'], []]) {
    assert.throws(() => mergeEntityFields(root, 'Books', incoming))
  }
  assert.throws(() => extractFields({ entities: { Other: { fields: [{ name: 'id' }] } } }, 'Books'))
  assert.throws(() =>
    mergeEntityFields({ entities: { Books: { fields: {} } } }, 'Books', [{ name: 'id' }]),
  )
  assert.throws(() => parseFieldNames('id;id'))
  assert.throws(() => parseFieldNames(' \n; '))
  assert.deepEqual(root, snapshot)
})

test('schema profile creates entity parameters as arrays while preserving the original field schema', () => {
  const root = resolveSchema(dabEditorSchema, { entities: {} })
  const entities = resolveSchema(propertySchema(root, 'entities'), {})
  const entitySchema = propertySchema(entities, 'Books')
  const entity = resolveSchema(entitySchema, {})
  assert.deepEqual(createSchemaValue(entitySchema), { source: '', permissions: [] })
  const parameters = propertySchema(entity, 'parameters')
  assert.deepEqual(createSchemaValue(parameters), [])
  const parameter = resolveSchema(parameters, [])
  const item = createSchemaValue(parameter.items ?? true)
  assert.deepEqual(item, { name: '' })
  const source = resolveSchema(propertySchema(entity, 'source'), {
    type: 'stored-procedure',
    object: 'dbo.GetBook',
  })
  assert.equal(propertySchema(source, 'parameters'), false)
  const fields = resolveSchema(propertySchema(entity, 'fields'), [])
  assert.deepEqual(createSchemaValue(fields.items ?? true), { name: '' })
})

test('resolves references, provider choices and database-specific options without fetching remote schemas', () => {
  const root = resolveSchema(dabEditorSchema, {})
  const dataSourceSchema = propertySchema(root, 'data-source')
  const dataSource = resolveSchema(dataSourceSchema, {})
  const dataSourceDescription = propertySchema(dataSource, 'description')
  assert.deepEqual(schemaTypes(dataSourceDescription), ['string'])
  const mssql = resolveSchema(dataSourceSchema, {
    'database-type': 'mssql',
    'connection-string': 'local',
  })
  const options = resolveSchema(propertySchema(mssql, 'options'), {})
  assert.notEqual(propertySchema(options, 'set-session-context'), false)
  assert.deepEqual(createSchemaValue(dataSourceSchema), {
    'database-type': 'mssql',
    'connection-string': '',
  })
  const runtime = resolveSchema(propertySchema(root, 'runtime'), {})
  const graphql = resolveSchema(propertySchema(runtime, 'graphql'), {})
  assert.equal(createSchemaValue(propertySchema(graphql, 'depth-limit')), null)
  const host = resolveSchema(propertySchema(runtime, 'host'), {})
  const auth = resolveSchema(propertySchema(host, 'authentication'), { provider: 'EntraID' })
  const provider = propertySchema(auth, 'provider')
  assert.deepEqual(schemaTypes(provider), ['string'])
  assert.ok(schemaEnum(provider)?.includes('AppService'))
  assert.ok(schemaEnum(provider)?.includes('EntraID'))
  assert.ok(auth.required?.includes('jwt'))
  const jwt = resolveSchema(propertySchema(auth, 'jwt'), {})
  assert.deepEqual(createSchemaValue(jwt), { audience: '', issuer: '' })
})
