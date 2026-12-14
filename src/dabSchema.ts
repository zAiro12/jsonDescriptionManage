import { isJsonObject } from './jsonConfig.ts'
import type { JsonPath, JsonValue } from './jsonConfig'
import type { createSchemaTools, EditorSchema } from './configSchema'
export type { JsonPath } from './jsonConfig'

// Description-bearing locations from the DAB v2.1.7 runtime configuration schema:
// https://github.com/Azure/data-api-builder/releases/download/v2.1.7/dab.draft.schema.json
// Entity-level parameters and data-source descriptions are editor compatibility additions.
export function canCreateDabDescription(path: JsonPath, value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  if (Object.hasOwn(value, 'description')) return false

  if (path.length === 1 && path[0] === 'data-source') return true
  if (path.length === 2 && path[0] === 'runtime' && path[1] === 'mcp') return true
  if (path[0] !== 'entities' || typeof path[1] !== 'string') return false
  if (path.length === 2) return true
  if (path.length === 4) return (path[2] === 'fields' || path[2] === 'parameters') && typeof path[3] === 'number'
  return path.length === 5
    && path[2] === 'source'
    && path[3] === 'parameters'
    && typeof path[4] === 'number'
}

export function canCreateSchemaDescription(
  root: JsonValue,
  path: JsonPath,
  schema: EditorSchema,
  tools: ReturnType<typeof createSchemaTools>,
): boolean {
  let value: JsonValue = root
  let current = schema
  for (const part of path) {
    const resolved = tools.resolveSchema(current, value)
    if (typeof part === 'number' && Array.isArray(value)) {
      const child = value[part]
      if (child === undefined) return false
      value = child
      current = resolved.items ?? true
    } else if (typeof part === 'string' && isJsonObject(value) && Object.hasOwn(value, part)) {
      value = value[part] ?? null
      current = tools.propertySchema(resolved, part)
    } else {
      return false
    }
  }
  if (!isJsonObject(value) || Object.hasOwn(value, 'description')) return false
  const description = tools.resolveSchema(current, value).properties?.description
  return description !== undefined && description !== false && tools.schemaTypes(description).includes('string')
}

export function isDabSchemaUri(value: unknown): boolean {
  return typeof value === 'string'
    && /^https:\/\/(?:github\.com|raw\.githubusercontent\.com)\/Azure\/data-api-builder\/.*\/dab\.draft\.schema\.json(?:[?#].*)?$/i.test(value)
}

export function shouldLoadDabSchema(reference: unknown, requested: boolean): boolean {
  return reference === undefined || requested || isDabSchemaUri(reference)
}
