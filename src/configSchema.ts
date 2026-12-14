import schema from './dabEditorSchema.json' with { type: 'json' }
import { isJsonObject, jsonType } from './jsonConfig.ts'
import type { JsonType, JsonValue } from './jsonConfig'

export type SchemaObject = {
  $ref?: string
  $defs?: Record<string, EditorSchema>
  type?: string | string[]
  description?: string
  properties?: Record<string, EditorSchema | undefined>
  patternProperties?: Record<string, EditorSchema | undefined>
  additionalProperties?: EditorSchema
  items?: EditorSchema
  required?: string[]
  enum?: JsonValue[]
  const?: JsonValue
  default?: JsonValue
  oneOf?: EditorSchema[]
  anyOf?: EditorSchema[]
  allOf?: EditorSchema[]
  if?: EditorSchema
  then?: EditorSchema
  else?: EditorSchema
  not?: EditorSchema
  minimum?: number
  maximum?: number
  minItems?: number
  minProperties?: number
  pattern?: string
}
export type EditorSchema = boolean | SchemaObject
export const dabEditorSchema: EditorSchema = schema
const allTypes: JsonType[] = ['string', 'boolean', 'number', 'object', 'array', 'null']

export function createSchemaTools(root: EditorSchema) {
  const definitions: Record<string, EditorSchema | undefined> =
    typeof root === 'object' ? (root.$defs ?? {}) : {}

  function dereference(input: EditorSchema): EditorSchema {
    if (typeof input === 'boolean' || !input.$ref) return input
    const prefix = '#/$defs/'
    if (!input.$ref.startsWith(prefix))
      throw new Error(`Riferimento schema non supportato: ${input.$ref}`)
    const name = input.$ref.slice(prefix.length)
    const target = definitions[name]
    if (!target) throw new Error(`Definizione schema non trovata: ${name}`)
    const own = { ...input }
    delete own.$ref
    return mergeSchemas(dereference(target), own)
  }

  function matchesType(type: string, value: JsonValue): boolean {
    return type === 'integer'
      ? typeof value === 'number' && Number.isInteger(value)
      : jsonType(value) === type
  }

  function matchesSchema(input: EditorSchema, value: JsonValue): boolean {
    const node = dereference(input)
    if (typeof node === 'boolean') return node
    if (
      node.type &&
      !(Array.isArray(node.type) ? node.type : [node.type]).some((type) => matchesType(type, value))
    )
      return false
    if (Object.hasOwn(node, 'const') && JSON.stringify(node.const) !== JSON.stringify(value))
      return false
    if (node.enum && !node.enum.some((item) => JSON.stringify(item) === JSON.stringify(value)))
      return false
    if (node.allOf && !node.allOf.every((option) => matchesSchema(option, value))) return false
    if (node.anyOf && !node.anyOf.some((option) => matchesSchema(option, value))) return false
    if (node.oneOf && node.oneOf.filter((option) => matchesSchema(option, value)).length !== 1)
      return false
    if (node.not && matchesSchema(node.not, value)) return false
    if (isJsonObject(value)) {
      if (node.required?.some((key) => !Object.hasOwn(value, key))) return false
      if (node.minProperties !== undefined && Object.keys(value).length < node.minProperties)
        return false
      for (const [key, child] of Object.entries(node.properties ?? {})) {
        if (
          child !== undefined &&
          Object.hasOwn(value, key) &&
          !matchesSchema(child, value[key] ?? null)
        )
          return false
      }
    }
    if (Array.isArray(value) && node.minItems !== undefined && value.length < node.minItems)
      return false
    return true
  }

  function mergeSchemas(left: EditorSchema, right: EditorSchema): EditorSchema {
    if (left === false || right === false) return false
    if (left === true) return right
    if (right === true) return left
    const properties = { ...left.properties }
    for (const [key, value] of Object.entries(right.properties ?? {})) {
      if (value === undefined) continue
      const previous = properties[key]
      properties[key] = previous === undefined ? value : mergeSchemas(previous, value)
    }
    return {
      ...left,
      ...right,
      properties,
      required: [...new Set([...(left.required ?? []), ...(right.required ?? [])])],
    }
  }

  function schemaTypes(input: EditorSchema): JsonType[] {
    const node = dereference(input)
    if (typeof node === 'boolean') return allTypes
    const explicit = node.type ? (Array.isArray(node.type) ? node.type : [node.type]) : []
    const alternatives = node.oneOf ?? node.anyOf
    const types = explicit.length
      ? explicit
      : Object.hasOwn(node, 'const')
        ? [jsonType(node.const ?? null)]
        : node.enum
          ? node.enum.map(jsonType)
          : alternatives
            ? alternatives.flatMap(schemaTypes)
            : node.properties || node.patternProperties
              ? ['object']
              : allTypes
    return [...new Set(types)].filter((type): type is JsonType =>
      [...allTypes, 'integer'].some((allowed) => allowed === type),
    )
  }

  function schemaEnum(input: EditorSchema): JsonValue[] | undefined {
    const node = dereference(input)
    if (typeof node === 'boolean') return undefined
    if (node.enum) return node.enum
    if (Object.hasOwn(node, 'const')) return [node.const ?? null]
    const alternatives = node.oneOf ?? node.anyOf
    if (!alternatives) return undefined
    const choices = alternatives.map(schemaEnum)
    return choices.every((choice) => choice !== undefined) ? choices.flat() : undefined
  }

  function resolveSchema(input: EditorSchema, value: JsonValue): SchemaObject {
    const node = dereference(input)
    if (typeof node === 'boolean') return {}
    let result: EditorSchema = { ...node }
    const alternatives = node.oneOf ?? node.anyOf
    if (alternatives?.length) {
      const selected =
        alternatives.find((option) => matchesSchema(option, value)) ??
        alternatives.find((option) =>
          schemaTypes(option).some((type) => matchesType(type, value)),
        ) ??
        alternatives[0]
      if (selected !== undefined) result = mergeSchemas(result, resolveSchema(selected, value))
    }
    for (const option of node.allOf ?? [])
      result = mergeSchemas(result, resolveSchema(option, value))
    if (node.if) {
      const branch = matchesSchema(node.if, value) ? node.then : node.else
      if (branch !== undefined) result = mergeSchemas(result, resolveSchema(branch, value))
    }
    if (typeof result === 'boolean') return {}
    delete result.oneOf
    delete result.anyOf
    delete result.allOf
    delete result.if
    delete result.then
    delete result.else
    return result
  }

  function propertySchema(parent: SchemaObject, name: string): EditorSchema {
    if (parent.properties && Object.hasOwn(parent.properties, name))
      return parent.properties[name] ?? true
    const patterns = Object.entries(parent.patternProperties ?? {}).filter(([pattern]) =>
      new RegExp(pattern).test(name),
    )
    if (patterns.length)
      return patterns.reduce<EditorSchema>(
        (result, [, child]) => (child === undefined ? result : mergeSchemas(result, child)),
        true,
      )
    return parent.additionalProperties ?? true
  }

  function createSchemaValue(input: EditorSchema, requestedType?: JsonType): JsonValue {
    const type = requestedType ?? schemaTypes(input)[0] ?? 'string'
    const empty: JsonValue =
      type === 'object'
        ? {}
        : type === 'array'
          ? []
          : type === 'null'
            ? null
            : type === 'boolean'
              ? false
              : type === 'number' || type === 'integer'
                ? 0
                : ''
    const node = resolveSchema(input, empty)
    if (
      node.default !== undefined &&
      (!requestedType || matchesType(type, node.default)) &&
      matchesSchema(input, node.default)
    ) {
      return structuredClone(node.default)
    }
    if (node.const !== undefined && matchesType(type, node.const))
      return structuredClone(node.const)
    const firstEnum = node.enum?.find((value) => matchesType(type, value))
    if (firstEnum !== undefined) return structuredClone(firstEnum)
    if (type !== 'object') return empty
    const result: Record<string, JsonValue> = {}
    const raw = dereference(input)
    const required = typeof raw === 'object' && raw.required ? raw.required : (node.required ?? [])
    for (const key of required) {
      const child = propertySchema(node, key)
      if (child !== false)
        Object.defineProperty(result, key, {
          value: createSchemaValue(child),
          enumerable: true,
          writable: true,
          configurable: true,
        })
    }
    const resolved = resolveSchema(input, result)
    for (const key of resolved.required ?? []) {
      if (!Object.hasOwn(result, key)) {
        const child = propertySchema(resolved, key)
        if (child !== false)
          Object.defineProperty(result, key, {
            value: createSchemaValue(child),
            enumerable: true,
            writable: true,
            configurable: true,
          })
      }
    }
    return result
  }

  return { schemaTypes, schemaEnum, resolveSchema, propertySchema, createSchemaValue }
}

export const { schemaTypes, schemaEnum, resolveSchema, propertySchema, createSchemaValue } =
  createSchemaTools(dabEditorSchema)
