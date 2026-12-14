export type SchemaValidator = {
  (value: unknown): boolean
  errors?: { instancePath: string; message?: string }[] | null
}

export const draft04: SchemaValidator
export const draft06: SchemaValidator
export const draft07: SchemaValidator
export const draft2019: SchemaValidator
export const draft2020: SchemaValidator
