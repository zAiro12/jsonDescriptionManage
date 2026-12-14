// Vue must see String before Boolean to preserve empty strings passed as props.
export type JsonValue = null | string | boolean | number | JsonValue[] | JsonObject
export type JsonObject = { [key: string]: JsonValue }
export type JsonPath = (string | number)[]
export type JsonType = 'null' | 'boolean' | 'number' | 'integer' | 'string' | 'array' | 'object'

export function formatJsonPath(parts: JsonPath): string {
  return parts.reduce<string>(
    (path, part) => (typeof part === 'number' ? `${path}[${part}]` : `${path}.${part}`),
    '$',
  )
}

export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function jsonType(value: JsonValue): JsonType {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'object') return 'object'
  if (typeof value === 'string') return 'string'
  if (typeof value === 'boolean') return 'boolean'
  return 'number'
}

function getEntity(root: JsonValue, name: string): JsonObject {
  if (!isJsonObject(root) || !isJsonObject(root.entities) || !Object.hasOwn(root.entities, name)) {
    throw new Error('Seleziona un’entità esistente.')
  }
  const entity = root.entities[name]
  if (!isJsonObject(entity))
    throw new Error('La configurazione dell’entità deve essere un oggetto.')
  return entity
}

function readFields(value: JsonValue): JsonObject[] {
  if (!Array.isArray(value)) throw new Error('fields deve essere un array di oggetti con name.')
  const names = new Set<string>()
  return value.map((field) => {
    if (!isJsonObject(field) || typeof field.name !== 'string' || !field.name.trim()) {
      throw new Error('Ogni campo deve essere un oggetto con un name testuale non vuoto.')
    }
    if (names.has(field.name)) throw new Error(`Nome campo duplicato: ${field.name}.`)
    names.add(field.name)
    return field
  })
}

export function extractFields(source: JsonValue, entityName: string): JsonObject[] {
  if (Array.isArray(source)) return readFields(source)
  if (!isJsonObject(source))
    throw new Error('Importa un array fields, un oggetto con fields o una configurazione DAB.')
  if (Object.hasOwn(source, 'fields')) return readFields(source.fields ?? null)
  const entity = getEntity(source, entityName)
  if (!Object.hasOwn(entity, 'fields'))
    throw new Error(`L’entità ${entityName} nel file importato non contiene fields.`)
  return readFields(entity.fields ?? null)
}

export function parseFieldNames(text: string): string[] {
  const names = text
    .split(/[\r\n,;]+/)
    .map((name) => name.trim())
    .filter(Boolean)
  if (!names.length) throw new Error('Inserisci almeno un nome campo.')
  if (new Set(names).size !== names.length)
    throw new Error('L’elenco contiene nomi campo duplicati.')
  return names
}

export function mergeEntityFields(
  root: JsonValue,
  entityName: string,
  incoming: JsonValue,
): JsonValue {
  const entity = getEntity(root, entityName)
  const current = Object.hasOwn(entity, 'fields') ? readFields(entity.fields ?? null) : []
  const fields = readFields(incoming)
  if (!fields.length) throw new Error('Il file importato non contiene campi.')
  const merged = current.map((field) => ({ ...field }))
  const source = isJsonObject(entity.source) ? entity.source : null
  const keyFields = source?.['key-fields']
  const keys = new Set(
    Array.isArray(keyFields) ? keyFields.filter((key) => typeof key === 'string') : [],
  )
  for (const field of fields) {
    const index = merged.findIndex((existing) => existing.name === field.name)
    if (index < 0) {
      merged.push({
        ...field,
        ...(!Object.hasOwn(field, 'primary-key') && keys.size
          ? { 'primary-key': keys.has(String(field.name)) }
          : {}),
      })
    } else {
      // Existing metadata wins; imports only fill properties that are missing.
      merged[index] = { ...field, ...merged[index] }
    }
  }
  if (!isJsonObject(root) || !isJsonObject(root.entities))
    throw new Error('Configurazione entities non valida.')
  return {
    ...root,
    entities: { ...root.entities, [entityName]: { ...entity, fields: merged } },
  }
}
