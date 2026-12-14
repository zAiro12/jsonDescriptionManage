import { isJsonObject } from './jsonConfig.ts'

type Dialect = 'draft04' | 'draft06' | 'draft07' | 'draft2019' | 'draft2020'

const dialects: Record<string, Dialect> = {
  '/draft-04/schema': 'draft04',
  '/draft-06/schema': 'draft06',
  '/draft-07/schema': 'draft07',
  '/draft/2019-09/schema': 'draft2019',
  '/draft/2020-12/schema': 'draft2020',
}

export function isJsonMetaSchemaReference(reference: unknown): boolean {
  if (typeof reference !== 'string') return false
  try {
    const url = new URL(reference)
    return (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.hostname === 'json-schema.org' && !url.username && !url.password && !url.port
  } catch {
    return false
  }
}

export async function validateSchemaDocument(document: unknown): Promise<
  | { kind: 'not-applicable' }
  | { kind: 'valid' }
  | { kind: 'invalid'; errors: string[] }
  | { kind: 'unsupported'; reference: string }
> {
  if (!isJsonObject(document) || !isJsonMetaSchemaReference(document.$schema))
    return { kind: 'not-applicable' }

  const reference = String(document.$schema)
  const url = new URL(reference)
  const dialect = !url.search && (!url.hash || url.hash === '#') ? dialects[url.pathname] : undefined
  if (!dialect) return { kind: 'unsupported', reference }

  const validators = await import('./generated/schemaValidators.mjs')
  const validate = validators[dialect]
  if (validate(document)) return { kind: 'valid' }
  return {
    kind: 'invalid',
    errors: (validate.errors ?? []).map((issue) => `${issue.instancePath || '/'} ${issue.message ?? 'is invalid'}`),
  }
}
