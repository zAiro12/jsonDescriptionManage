<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { createSchemaTools, EditorSchema } from './configSchema'
import { formatJsonPath, isJsonObject, jsonType } from './jsonConfig'
import type { JsonPath, JsonType, JsonValue } from './jsonConfig'

const props = withDefaults(
  defineProps<{
    modelValue: JsonValue
    schema?: EditorSchema
    tools: ReturnType<typeof createSchemaTools>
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
const effective = computed(() => props.tools.resolveSchema(props.schema, props.modelValue))
const pathLabel = computed(() => formatJsonPath(props.path))
const allowedTypes = computed(() => props.tools.schemaTypes(props.schema))
const currentType = computed(() => {
  const type = jsonType(props.modelValue)
  return type === 'number' &&
    allowedTypes.value.includes('integer') &&
    !allowedTypes.value.includes('number')
    ? 'integer'
    : type
})
const choices = computed(() => props.tools.schemaEnum(props.schema))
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
    localError.value = error instanceof Error ? error.message : 'Edit was not applied.'
    emit('error', `${pathLabel.value}: ${localError.value}`)
  }
}

function updateProperty(key: string, value: JsonValue) {
  if (isJsonObject(props.modelValue))
    emit('update:modelValue', { ...props.modelValue, [key]: value })
}

function addProperty(name: string) {
  perform(() => {
    if (!isJsonObject(props.modelValue)) throw new Error('The container is not an object.')
    if (!name.trim()) throw new Error('Enter a property name.')
    if (Object.hasOwn(props.modelValue, name)) throw new Error('The property already exists.')
    const child = props.tools.propertySchema(effective.value, name)
    if (child === false) throw new Error('This name is not allowed by the schema profile.')
    updateProperty(name, props.tools.createSchemaValue(child))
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
    if (!isJsonObject(props.modelValue)) throw new Error('The container is not an object.')
    if (!newName.trim()) throw new Error('Enter a property name.')
    if (oldName === newName) return
    if (Object.hasOwn(props.modelValue, newName)) throw new Error('This name is already in use.')
    if (props.tools.propertySchema(effective.value, newName) === false)
      throw new Error('This name is not allowed by the schema profile.')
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
    !window.confirm(`Change the type of ${pathLabel.value}? The current value will be replaced.`)
  )
    return
  perform(() => emit('update:modelValue', props.tools.createSchemaValue(props.schema, type)))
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
        throw new Error('Invalid number: the change was not applied.')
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
    if (value === undefined) throw new Error('Select a value from the list.')
    emit('update:modelValue', structuredClone(value))
  })
}

function appendItem() {
  perform(() => {
    if (!Array.isArray(props.modelValue)) throw new Error('The value is not an array.')
    emit('update:modelValue', [
      ...props.modelValue,
      props.tools.createSchemaValue(effective.value.items ?? true),
    ])
  })
}

function requestRemoval() {
  if (window.confirm(`Delete ${pathLabel.value} and its contents?`)) emit('remove')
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
          {{ currentType }} (current)
        </option>
        <option v-for="type in allowedTypes" :key="type" :value="type">{{ type }}</option>
      </select>
      <button
        v-if="renameable"
        type="button"
        :aria-label="`Rename ${pathLabel}`"
        @click="toggleRename"
      >
        Rename
      </button>
      <button
        v-if="removable"
        type="button"
        :aria-label="`Delete ${pathLabel}`"
        @click="requestRemoval"
      >
        Delete
      </button>
    </div>
    <form v-if="renaming" class="config-add-row" @submit.prevent="submitRename">
      <input v-model="renamedLabel" :aria-label="`Nuovo nome ${pathLabel}`" />
      <button type="submit">Confirm name</button>
    </form>
    <details v-if="container" :open="path.length < 2">
      <summary>
        {{
          Array.isArray(modelValue)
            ? modelValue.length + ' items'
            : Object.keys(modelValue ?? {}).length + ' properties'
        }}
      </summary>
      <div v-if="Array.isArray(modelValue)" class="config-children">
        <div v-for="(item, index) in modelValue" :key="index" class="config-array-item">
          <div class="config-item-order">
            <button
              type="button"
              :disabled="index === 0"
              :aria-label="`Move up ${pathLabel}[${index}]`"
              @click="moveItem(index, -1)"
            >
              Up
            </button>
            <button
              type="button"
              :disabled="index === modelValue.length - 1"
              :aria-label="`Move down ${pathLabel}[${index}]`"
              @click="moveItem(index, 1)"
            >
              Down
            </button>
          </div>
          <JsonConfigNode
            :model-value="item"
            :schema="effective.items ?? true"
            :tools="tools"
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
        <button type="button" :aria-label="`Add item to ${pathLabel}`" @click="appendItem">
          + Add item
        </button>
      </div>
      <div v-else-if="isJsonObject(modelValue)" class="config-children">
        <JsonConfigNode
          v-for="(value, key) in modelValue"
          :key="key"
          :model-value="value"
          :schema="tools.propertySchema(effective, key)"
          :tools="tools"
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
          <select v-model="propertyToAdd" :aria-label="`Property to add in ${pathLabel}`">
            <option v-for="[key] in availableProperties" :key="key" :value="key">{{ key }}</option>
          </select>
          <button type="submit">+ Add property</button>
        </form>
        <form v-if="allowsCustom" class="config-add-row" @submit.prevent="addProperty(customName)">
          <input
            v-model="customName"
            :aria-label="`New property name in ${pathLabel}`"
            placeholder="New property name"
          />
          <button type="submit">+ Add</button>
        </form>
      </div>
    </details>
    <select
      v-else-if="choices?.length"
      :aria-label="`Valore ${pathLabel}`"
      :value="choiceIndex"
      @change="changeChoice"
    >
      <option v-if="choiceIndex < 0" value="-1" disabled>{{ modelValue }} (current)</option>
      <option v-for="(choice, index) in choices" :key="index" :value="index">
        {{ choice === null ? 'null' : String(choice) }}
      </option>
    </select>
    <label v-else-if="typeof modelValue === 'boolean'" class="config-boolean">
      <input
        type="checkbox"
        :aria-label="`Value of ${pathLabel}`"
        :checked="modelValue"
        @change="changePrimitive"
      />
      {{ modelValue ? 'Enabled' : 'Disabled' }}
    </label>
    <input
      v-else-if="typeof modelValue === 'number'"
      type="number"
      :step="currentType === 'integer' ? 1 : 'any'"
      :min="effective.minimum"
      :max="effective.maximum"
      :aria-label="`Value of ${pathLabel}`"
      :value="modelValue"
      @change="changePrimitive"
    />
    <textarea
      v-else-if="
        typeof modelValue === 'string' && (label === 'description' || modelValue.includes('\n'))
      "
      :aria-label="`Value of ${pathLabel}`"
      :value="modelValue"
      rows="4"
      @change="changePrimitive"
    ></textarea>
    <input
      v-else-if="typeof modelValue === 'string'"
      type="text"
      :aria-label="`Value of ${pathLabel}`"
      :value="modelValue"
      @change="changePrimitive"
    />
    <span v-else class="config-null">null</span>
    <p v-if="localError" class="config-local-error" role="alert">{{ localError }}</p>
  </div>
</template>
