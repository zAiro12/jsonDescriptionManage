<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  createSchemaValue,
  propertySchema,
  resolveSchema,
  schemaEnum,
  schemaTypes,
} from './configSchema'
import type { EditorSchema } from './configSchema'
import { formatJsonPath, isJsonObject, jsonType } from './jsonConfig'
import type { JsonPath, JsonType, JsonValue } from './jsonConfig'

const props = withDefaults(
  defineProps<{
    modelValue: JsonValue
    schema?: EditorSchema
    label: string
    path: JsonPath
    removable?: boolean
    renameable?: boolean
  }>(),
  { schema: true, removable: false, renameable: false },
)
const emit = defineEmits<{
  'update:modelValue': [value: JsonValue]
  remove: []
  rename: [name: string]
  error: [message: string]
}>()
const localError = ref('')
const propertyToAdd = ref('')
const customName = ref('')
const renaming = ref(false)
const renamedLabel = ref('')
function toggleRename() {
  renamedLabel.value = props.label
  renaming.value = !renaming.value
}

function submitRename() {
  emit('rename', renamedLabel.value)
  renaming.value = false
}
const effective = computed(() => resolveSchema(props.schema, props.modelValue))
const pathLabel = computed(() => formatJsonPath(props.path))
const allowedTypes = computed(() => schemaTypes(props.schema))
const currentType = computed(() => {
  const type = jsonType(props.modelValue)
  return type === 'number' &&
    allowedTypes.value.includes('integer') &&
    !allowedTypes.value.includes('number')
    ? 'integer'
    : type
})
const choices = computed(() => schemaEnum(props.schema))
const choiceIndex = computed(
  () =>
    choices.value?.findIndex(
      (value) => JSON.stringify(value) === JSON.stringify(props.modelValue),
    ) ?? -1,
)
const container = computed(() => isJsonObject(props.modelValue) || Array.isArray(props.modelValue))
const availableProperties = computed(() => {
  const value = props.modelValue
  if (!isJsonObject(value)) return []
  return Object.entries(effective.value.properties ?? {}).filter(
    ([key, child]) => child !== undefined && child !== false && !Object.hasOwn(value, key),
  )
})
const allowsCustom = computed(
  () =>
    effective.value.additionalProperties !== false ||
    Object.keys(effective.value.patternProperties ?? {}).length > 0,
)

watch(
  availableProperties,
  (options) => {
    if (!options.some(([key]) => key === propertyToAdd.value))
      propertyToAdd.value = options[0]?.[0] ?? ''
  },
  { immediate: true },
)

function perform(action: () => void) {
  try {
    action()
    localError.value = ''
    emit('error', '')
  } catch (error) {
    localError.value = error instanceof Error ? error.message : 'Modifica non applicata.'
    emit('error', `${pathLabel.value}: ${localError.value}`)
  }
}

function updateProperty(key: string, value: JsonValue) {
  if (isJsonObject(props.modelValue))
    emit('update:modelValue', { ...props.modelValue, [key]: value })
}

function addProperty(name: string) {
  perform(() => {
    if (!isJsonObject(props.modelValue)) throw new Error('Il contenitore non è un oggetto.')
    if (!name.trim()) throw new Error('Inserisci un nome proprietà.')
    if (Object.hasOwn(props.modelValue, name)) throw new Error('La proprietà esiste già.')
    const child = propertySchema(effective.value, name)
    if (child === false) throw new Error('Il nome non è previsto dal profilo schema.')
    updateProperty(name, createSchemaValue(child))
    customName.value = ''
  })
}

function removeProperty(key: string) {
  if (!isJsonObject(props.modelValue)) return
  const result = { ...props.modelValue }
  delete result[key]
  emit('update:modelValue', result)
}

function renameProperty(oldName: string, newName: string) {
  perform(() => {
    if (!isJsonObject(props.modelValue)) throw new Error('Il contenitore non è un oggetto.')
    if (!newName.trim()) throw new Error('Inserisci un nome proprietà.')
    if (oldName === newName) return
    if (Object.hasOwn(props.modelValue, newName)) throw new Error('Il nome è già utilizzato.')
    if (propertySchema(effective.value, newName) === false)
      throw new Error('Il nome non è previsto dal profilo schema.')
    emit(
      'update:modelValue',
      Object.fromEntries(
        Object.entries(props.modelValue).map(([key, value]) => [
          key === oldName ? newName : key,
          value,
        ]),
      ),
    )
  })
}

function updateItem(index: number, value: JsonValue) {
  if (Array.isArray(props.modelValue))
    emit(
      'update:modelValue',
      props.modelValue.map((item, i) => (i === index ? value : item)),
    )
}

function moveItem(index: number, offset: number) {
  if (!Array.isArray(props.modelValue)) return
  const items = [...props.modelValue]
  const [item] = items.splice(index, 1)
  if (item === undefined) return
  items.splice(index + offset, 0, item)
  emit('update:modelValue', items)
}

function changeType(event: Event) {
  const input = event.target as HTMLSelectElement
  const type = input.value as JsonType
  input.value = currentType.value
  if (type === currentType.value) return
  if (
    !window.confirm(`Cambiare il tipo di ${pathLabel.value}? Il valore attuale verrà sostituito.`)
  )
    return
  perform(() => emit('update:modelValue', createSchemaValue(props.schema, type)))
}

function changePrimitive(event: Event) {
  const input = event.target as HTMLInputElement
  perform(() => {
    if (currentType.value === 'boolean') {
      emit('update:modelValue', input.checked)
    } else if (currentType.value === 'number' || currentType.value === 'integer') {
      const value = Number(input.value)
      if (
        !input.value.trim() ||
        !Number.isFinite(value) ||
        !input.checkValidity() ||
        (currentType.value === 'integer' && !Number.isInteger(value))
      ) {
        throw new Error('Numero non valido: la modifica non è stata applicata.')
      }
      emit('update:modelValue', value)
    } else {
      emit('update:modelValue', input.value)
    }
  })
}

function changeChoice(event: Event) {
  perform(() => {
    const index = Number((event.target as HTMLSelectElement).value)
    const value = choices.value?.[index]
    if (value === undefined) throw new Error('Seleziona un valore previsto dall’elenco.')
    emit('update:modelValue', structuredClone(value))
  })
}

function appendItem() {
  perform(() => {
    if (!Array.isArray(props.modelValue)) throw new Error('Il valore non è un array.')
    emit('update:modelValue', [
      ...props.modelValue,
      createSchemaValue(effective.value.items ?? true),
    ])
  })
}

function requestRemoval() {
  if (window.confirm(`Eliminare ${pathLabel.value} e il suo contenuto?`)) emit('remove')
}
</script>

<template>
  <div class="config-node" :data-path="pathLabel">
    <div class="config-node-heading">
      <strong
        :title="effective.description ? pathLabel + '\n' + effective.description : pathLabel"
        >{{ label }}</strong
      >
      <span class="config-value-type">{{ currentType }}</span>
      <select
        v-if="allowedTypes.length > 1 || !allowedTypes.includes(currentType)"
        :aria-label="`Tipo ${pathLabel}`"
        :value="currentType"
        @change="changeType"
      >
        <option v-if="!allowedTypes.includes(currentType)" :value="currentType">
          {{ currentType }} (attuale)
        </option>
        <option v-for="type in allowedTypes" :key="type" :value="type">{{ type }}</option>
      </select>
      <button
        v-if="renameable"
        type="button"
        :aria-label="`Rinomina ${pathLabel}`"
        @click="toggleRename"
      >
        Rinomina
      </button>
      <button
        v-if="removable"
        type="button"
        :aria-label="`Elimina ${pathLabel}`"
        @click="requestRemoval"
      >
        Elimina
      </button>
    </div>
    <form v-if="renaming" class="config-add-row" @submit.prevent="submitRename">
      <input v-model="renamedLabel" :aria-label="`Nuovo nome ${pathLabel}`" />
      <button type="submit">Conferma nome</button>
    </form>
    <details v-if="container" :open="path.length < 2">
      <summary>
        {{
          Array.isArray(modelValue)
            ? modelValue.length + ' elementi'
            : Object.keys(modelValue ?? {}).length + ' proprietà'
        }}
      </summary>
      <div v-if="Array.isArray(modelValue)" class="config-children">
        <div v-for="(item, index) in modelValue" :key="index" class="config-array-item">
          <div class="config-item-order">
            <button
              type="button"
              :disabled="index === 0"
              :aria-label="`Sposta su ${pathLabel}[${index}]`"
              @click="moveItem(index, -1)"
            >
              Su
            </button>
            <button
              type="button"
              :disabled="index === modelValue.length - 1"
              :aria-label="`Sposta giù ${pathLabel}[${index}]`"
              @click="moveItem(index, 1)"
            >
              Giù
            </button>
          </div>
          <JsonConfigNode
            :model-value="item"
            :schema="effective.items ?? true"
            :label="
              isJsonObject(item) && typeof item.name === 'string'
                ? `[${index}] ${item.name}`
                : `[${index}]`
            "
            :path="[...path, index]"
            removable
            @update:model-value="updateItem(index, $event)"
            @remove="
              emit(
                'update:modelValue',
                modelValue.filter((_, i) => i !== index),
              )
            "
            @error="emit('error', $event)"
          />
        </div>
        <button type="button" :aria-label="`Aggiungi elemento ${pathLabel}`" @click="appendItem">
          + Aggiungi elemento
        </button>
      </div>
      <div v-else-if="isJsonObject(modelValue)" class="config-children">
        <JsonConfigNode
          v-for="(value, key) in modelValue"
          :key="key"
          :model-value="value"
          :schema="propertySchema(effective, key)"
          :label="String(key)"
          :path="[...path, String(key)]"
          removable
          :renameable="allowsCustom"
          @update:model-value="updateProperty(String(key), $event)"
          @remove="removeProperty(String(key))"
          @rename="renameProperty(String(key), $event)"
          @error="emit('error', $event)"
        />
        <form
          v-if="availableProperties.length"
          class="config-add-row"
          @submit.prevent="addProperty(propertyToAdd)"
        >
          <select v-model="propertyToAdd" :aria-label="`Proprietà da aggiungere in ${pathLabel}`">
            <option v-for="[key] in availableProperties" :key="key" :value="key">{{ key }}</option>
          </select>
          <button type="submit">+ Aggiungi proprietà</button>
        </form>
        <form v-if="allowsCustom" class="config-add-row" @submit.prevent="addProperty(customName)">
          <input
            v-model="customName"
            :aria-label="`Nome nuova proprietà in ${pathLabel}`"
            placeholder="Nome della nuova proprietà"
          />
          <button type="submit">+ Aggiungi</button>
        </form>
      </div>
    </details>
    <select
      v-else-if="choices?.length"
      :aria-label="`Valore ${pathLabel}`"
      :value="choiceIndex"
      @change="changeChoice"
    >
      <option v-if="choiceIndex < 0" value="-1" disabled>{{ modelValue }} (attuale)</option>
      <option v-for="(choice, index) in choices" :key="index" :value="index">
        {{ choice === null ? 'null' : String(choice) }}
      </option>
    </select>
    <label v-else-if="typeof modelValue === 'boolean'" class="config-boolean">
      <input
        type="checkbox"
        :aria-label="`Valore ${pathLabel}`"
        :checked="modelValue"
        @change="changePrimitive"
      />
      {{ modelValue ? 'Attivo' : 'Disattivo' }}
    </label>
    <input
      v-else-if="typeof modelValue === 'number'"
      type="number"
      :step="currentType === 'integer' ? 1 : 'any'"
      :min="effective.minimum"
      :max="effective.maximum"
      :aria-label="`Valore ${pathLabel}`"
      :value="modelValue"
      @change="changePrimitive"
    />
    <textarea
      v-else-if="
        typeof modelValue === 'string' && (label === 'description' || modelValue.includes('\n'))
      "
      :aria-label="`Valore ${pathLabel}`"
      :value="modelValue"
      rows="4"
      @change="changePrimitive"
    ></textarea>
    <input
      v-else-if="typeof modelValue === 'string'"
      type="text"
      :aria-label="`Valore ${pathLabel}`"
      :value="modelValue"
      @change="changePrimitive"
    />
    <span v-else class="config-null">null</span>
    <p v-if="localError" class="config-local-error" role="alert">{{ localError }}</p>
  </div>
</template>
