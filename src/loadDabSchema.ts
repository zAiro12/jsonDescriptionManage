import { isJsonObject } from './jsonConfig.ts'
import type { EditorSchema, SchemaObject } from './configSchema'

const releasePath =
  /^\/Azure\/data-api-builder\/releases\/download\/(v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?|latest)\/dab\.draft\.schema\.json$/i
const rawPath =
  /^\/Azure\/data-api-builder\/(v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?|main)\/schemas\/dab\.draft\.schema\.json$/i
const versionPattern = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/i

export async function loadDabSchema(
  reference: string,
  signal?: AbortSignal,
): Promise<{ schema: EditorSchema; label: string }> {
  let url: URL
  try {
    url = new URL(reference)
  } catch {
    throw new Error('The schema URL is invalid.')
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port)
    throw new Error('Only official HTTPS DAB schema URLs are supported.')
  const release = url.hostname === 'github.com' ? releasePath.exec(url.pathname) : null
  const latest =
    url.hostname === 'github.com' &&
    /^\/Azure\/data-api-builder\/releases\/latest\/download\/dab\.draft\.schema\.json$/i.test(
      url.pathname,
    )
  const raw = url.hostname === 'raw.githubusercontent.com' ? rawPath.exec(url.pathname) : null
  let version = release?.[1] ?? raw?.[1] ?? (latest ? 'latest' : undefined)
  if (!version) throw new Error('Only official versioned DAB schema URLs are supported.')

  const options: RequestInit = {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
  }
  if (version.toLowerCase() === 'latest') {
    const response = await fetch(
      'https://api.github.com/repos/Azure/data-api-builder/releases/latest',
      options,
    )
    if (!response.ok)
      throw new Error(`Unable to resolve the latest DAB release (HTTP ${response.status}).`)
    const releaseData: unknown = await response.json()
    if (
      !isJsonObject(releaseData) ||
      typeof releaseData.tag_name !== 'string' ||
      !versionPattern.test(releaseData.tag_name)
    )
      throw new Error('The latest DAB release has an unsupported version.')
    version = releaseData.tag_name
  }

  const response = await fetch(
    `https://raw.githubusercontent.com/Azure/data-api-builder/${version}/schemas/dab.draft.schema.json`,
    options,
  )
  if (!response.ok)
    throw new Error(`Unable to load DAB schema ${version} (HTTP ${response.status}).`)
  const text = await response.text()
  if (text.length > 2_000_000) throw new Error('The DAB schema is too large.')
  const parsed: unknown = JSON.parse(text)
  if (!isJsonObject(parsed) || !isJsonObject(parsed.properties))
    throw new Error('The downloaded DAB schema has an invalid structure.')

  function checkReferences(value: unknown): void {
    if (Array.isArray(value)) {
      for (const child of value) checkReferences(child)
    } else if (isJsonObject(value)) {
      if (value.$ref !== undefined) {
        if (
          typeof value.$ref !== 'string' ||
          !value.$ref.startsWith('#/$defs/') ||
          !isJsonObject(parsed) ||
          !isJsonObject(parsed.$defs) ||
          !Object.hasOwn(parsed.$defs, value.$ref.slice('#/$defs/'.length))
        ) {
          throw new Error(
            `The downloaded DAB schema contains an unsupported reference: ${String(value.$ref)}`,
          )
        }
      }
      for (const child of Object.values(value)) checkReferences(child)
    }
  }
  checkReferences(parsed)

  const dataSource = parsed.properties['data-source']
  const entities = parsed.properties.entities
  if (
    !isJsonObject(dataSource) ||
    !isJsonObject(dataSource.properties) ||
    !isJsonObject(entities) ||
    !isJsonObject(entities.patternProperties)
  )
    throw new Error('The downloaded DAB schema has an unsupported structure.')
  const entity = entities.patternProperties['^.*$']
  if (!isJsonObject(entity) || !isJsonObject(entity.properties))
    throw new Error('The downloaded DAB schema has an unsupported entity definition.')

  dataSource.properties.description = {
    type: 'string',
    description: 'Optional description for the data source.',
  }
  const source = entity.properties.source
  if (isJsonObject(source) && Array.isArray(source.oneOf)) {
    const sourceObject = source.oneOf.find(
      (option) => isJsonObject(option) && option.type === 'object',
    )
    if (
      isJsonObject(sourceObject) &&
      isJsonObject(sourceObject.properties) &&
      sourceObject.properties.parameters !== undefined
    ) {
      const parameters = sourceObject.properties.parameters
      entity.properties.parameters = parameters
      if (isJsonObject(parameters) && Array.isArray(parameters.oneOf)) {
        parameters.oneOf.sort(
          (left, right) =>
            Number(isJsonObject(right) && right.type === 'array') -
            Number(isJsonObject(left) && left.type === 'array'),
        )
      }
      delete sourceObject.properties.parameters
    }
  }

  return { schema: parsed as SchemaObject, label: version }
}
