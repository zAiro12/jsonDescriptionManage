<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import JsonConfigNode from './JsonConfigNode.vue'
import { createSchemaTools } from './configSchema'
import type { EditorSchema } from './configSchema'
import { extractFields, isJsonObject, mergeEntityFields, parseFieldNames } from './jsonConfig'
import type { JsonValue } from './jsonConfig'

const props = defineProps<{ modelValue: JsonValue; schema: EditorSchema | null; schemaDocument: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: JsonValue] }>()
const schemaTools = computed(() => createSchemaTools(props.schema ?? true))
const error = ref('')
const notice = ref('')
const selectedEntity = ref('')
const fieldNames = ref('')
function handleNodeError(message: string) {
  error.value = message
  notice.value = ''
}
const entities = computed(() => {
  const root = props.modelValue
  if (!isJsonObject(root) || !isJsonObject(root.entities)) return []
  const values = root.entities
  return Object.keys(values).filter((name) => isJsonObject(values[name]))
})

watch(
  entities,
  (names) => {
    if (!names.includes(selectedEntity.value)) selectedEntity.value = names[0] ?? ''
  },
  { immediate: true },
)

function addFields() {
  error.value = ''
  notice.value = ''
  try {
    const fields = parseFieldNames(fieldNames.value).map((name) => ({ name }))
    emit('update:modelValue', mergeEntityFields(props.modelValue, selectedEntity.value, fields))
    fieldNames.value = ''
    notice.value = 'Fields added. Existing fields and metadata have been preserved.'
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Unable to add fields.'
  }
}

async function importFields(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  error.value = ''
  notice.value = ''
  const target = selectedEntity.value
  const original = props.modelValue
  try {
    const parsed: unknown = JSON.parse(await file.text())
    if (props.modelValue !== original)
      throw new Error('The document changed while it was being read. Try importing again.')
    const fields = extractFields(parsed as JsonValue, target)
    emit('update:modelValue', mergeEntityFields(original, target, fields))
    notice.value =
      'Fields imported by name. Existing metadata was preserved, and missing metadata was added.'
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Unable to import fields.'
  } finally {
    input.value = ''
  }
}
</script>

<template>
  <section class="config-editor" :aria-label="schemaDocument ? 'JSON Schema editor' : 'DAB configuration editor'">
    <div class="config-editor-intro">
      <h2>{{ schemaDocument ? 'JSON Schema' : 'DAB Configuration' }}</h2>
      <p v-if="schemaDocument">Edit the JSON Schema document and validate it against its declared meta-schema.</p>
      <p v-else>
        Edit properties, values, entities, and arrays. New parameters are defined directly on the
        entity, as shown in the example format.
      </p>
      <p v-if="!schemaDocument">
        The editor profile does not fully validate against the official schema. No database connection is made.
      </p>
    </div>
    <details v-if="!schemaDocument" class="config-field-tools">
      <summary>Add or import entity fields</summary>
      <template v-if="entities.length">
        <label
          >Target entity
          <select v-model="selectedEntity" aria-label="Target entity">
            <option v-for="name in entities" :key="name" :value="name">{{ name }}</option>
          </select>
        </label>
        <label
          >Field names
          <textarea
            v-model="fieldNames"
            aria-label="Field names"
            rows="3"
            placeholder="One name per line, or separated by commas or semicolons"
          ></textarea>
        </label>
        <div class="config-add-row">
          <button type="button" @click="addFields">Add fields</button>
          <label class="config-file-button"
            >Import fields from JSON
            <input
              type="file"
              accept=".json,application/json"
              aria-label="Import fields from JSON"
              @change="importFields"
            />
          </label>
        </div>
        <p>
          Import an array of fields, an object containing <code>fields</code>, or a DAB configuration
          with the same entity. Existing field names and metadata are not overwritten. Existing
          <code>key-fields</code> values initialize <code>primary-key</code> for new fields and are
          not removed.
        </p>
      </template>
      <p v-else>Add an entity to the configuration’s <code>entities</code> object first.</p>
    </details>
    <p v-if="error" class="config-feedback config-feedback-error" role="alert">{{ error }}</p>
    <p v-if="notice" class="config-feedback" role="status">{{ notice }}</p>
    <JsonConfigNode
      :model-value="modelValue"
      :schema="schema ?? true"
      :tools="schemaTools"
      label="Documento"
      :path="[]"
      @update:model-value="emit('update:modelValue', $event)"
      @error="handleNodeError"
    />
  </section>
</template>

<style>
.config-editor {
  flex: 1 1 0;
  min-height: 0;
  overflow: auto;
  padding: 18px;
  border: 1px solid var(--app-border);
  border-radius: 8px;
  background: var(--app-surface);
  color: var(--app-text);
}
.config-editor-intro h2 {
  margin: 0 0 8px;
  font-size: 20px;
}
.config-editor p {
  font-size: 13px;
  line-height: 1.5;
  color: var(--app-muted);
}
.config-editor button,
.config-file-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 5px 10px;
  border: 1px solid var(--app-border);
  border-radius: 4px;
  background: var(--app-surface-raised);
  color: var(--app-text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.config-editor button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.config-editor button:hover:not(:disabled),
.config-file-button:hover {
  border-color: var(--ls-glaucous);
}
.config-editor :is(input, select, textarea) {
  max-width: 100%;
  padding: 7px;
  border: 1px solid var(--app-border);
  border-radius: 4px;
  background: var(--app-background);
  color: var(--app-text);
  font: inherit;
  font-size: 13px;
}
.config-editor :is(input[type='text'], input[type='number'], textarea) {
  width: 100%;
}
.config-editor textarea {
  display: block;
  resize: vertical;
  min-height: 65px;
  line-height: 1.5;
}
.config-editor :is(button, input, select, textarea, summary):focus-visible {
  outline: 2px solid var(--ls-glaucous);
  outline-offset: 2px;
}
.config-editor summary {
  cursor: pointer;
  padding: 7px 0;
  color: var(--app-text);
  font-size: 13px;
}
.config-node {
  min-width: 0;
  margin-top: 10px;
  padding: 10px;
  border: 1px solid var(--app-border);
  border-radius: 5px;
}
.config-node-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 7px;
}
.config-node-heading strong {
  overflow-wrap: anywhere;
  font-size: 13px;
}
.config-node-heading select {
  margin-left: auto;
}
.config-value-type {
  font:
    11px Consolas,
    monospace;
  color: var(--app-muted);
}
.config-children {
  padding-left: 12px;
  border-left: 2px solid var(--app-border);
}
.config-add-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
.config-add-row > input {
  flex: 1 1 160px;
}
.config-add-row > select {
  max-width: min(100%, 340px);
}
.config-array-item {
  margin-top: 10px;
}
.config-item-order {
  display: flex;
  gap: 5px;
}
.config-boolean {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.config-null {
  color: var(--app-muted);
  font:
    13px Consolas,
    monospace;
}
.config-field-tools {
  padding: 10px;
  margin: 15px 0;
  border: 1px solid var(--app-border);
  border-radius: 5px;
}
.config-field-tools > label {
  display: grid;
  gap: 6px;
  margin: 10px 0;
  font-size: 13px;
}
.config-file-button {
  position: relative;
  overflow: hidden;
}
.config-file-button input {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}
.config-file-button:focus-within {
  outline: 2px solid var(--ls-glaucous);
  outline-offset: 2px;
}
.config-editor .config-feedback {
  padding: 10px;
  border-left: 3px solid var(--ls-glaucous);
  background: var(--app-background);
  color: var(--app-text);
}
.config-editor .config-feedback-error,
.config-editor .config-local-error {
  color: var(--app-text);
  border-left: 3px solid var(--ls-pink);
  padding-left: 10px;
}
@media (max-width: 680px) {
  .config-editor {
    padding: 10px;
  }
  .config-node {
    padding: 7px;
  }
  .config-children {
    padding-left: 6px;
  }
  .config-node-heading {
    gap: 5px;
  }
}
</style>
