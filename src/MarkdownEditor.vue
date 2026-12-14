<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { EditorView } from '@codemirror/view'
import { Codemirror as CodeMirror } from 'vue-codemirror'
import { markdown } from '@codemirror/lang-markdown'
import { oneDark } from '@codemirror/theme-one-dark'

type ThemeMode = 'dark' | 'light'

const props = defineProps<{
  modelValue: string
  theme: ThemeMode
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const editorView = shallowRef<EditorView | null>(null)
const extensions = computed(() => [
  markdown(),
  EditorView.lineWrapping,
  ...(props.theme === 'dark' ? [oneDark] : []),
])

function handleEditorReady(payload: { view: EditorView }) {
  editorView.value = payload.view
}

function handleEditorChange(value: string) {
  emit('update:modelValue', value)
}

function applyWrap(before: string, after = before, placeholder = 'text') {
  const view = editorView.value
  if (!view) return
  const range = view.state.selection.main
  const selectedText = view.state.doc.sliceString(range.from, range.to)
  const content = selectedText || placeholder
  const selectionStart = range.from + before.length

  view.dispatch({
    changes: { from: range.from, to: range.to, insert: `${before}${content}${after}` },
    selection: { anchor: selectionStart, head: selectionStart + content.length },
  })
  view.focus()
}

function applyLinePrefix(prefix: string, mode: 'heading' | 'bullet' | 'number' | 'quote') {
  const view = editorView.value
  if (!view) return
  const cursor = view.state.selection.main.head
  const line = view.state.doc.lineAt(cursor)
  const patterns: Record<typeof mode, RegExp> = {
    heading: /^#{1,6}\s/,
    bullet: /^[-*+]\s/,
    number: /^\d+\.\s/,
    quote: /^>\s/,
  }
  const existing = line.text.match(patterns[mode])?.[0] ?? ''
  const insert = existing === prefix ? '' : prefix
  view.dispatch({
    changes: { from: line.from, to: line.from + existing.length, insert },
    selection: { anchor: cursor + insert.length - existing.length },
  })
  view.focus()
}

function insertHorizontalRule() {
  const view = editorView.value
  if (!view) return
  const cursor = view.state.selection.main.head
  const insert = '\n\n---\n\n'
  view.dispatch({ changes: { from: cursor, insert }, selection: { anchor: cursor + insert.length } })
  view.focus()
}

function insertCodeBlock() {
  const fence = String.fromCharCode(96, 96, 96)
  applyWrap(fence + '\n', '\n' + fence, 'code')
}

function insertLink() {
  applyWrap('[', '](https://)', 'link text')
}
</script>

<template>
  <div class="editor-surface">
    <div class="word-toolbar" role="toolbar" aria-label="Markdown formatting">
      <div class="toolbar-group">
        <button type="button" title="Heading 1" @mousedown.prevent @click="applyLinePrefix('# ', 'heading')">H1</button>
        <button type="button" title="Heading 2" @mousedown.prevent @click="applyLinePrefix('## ', 'heading')">H2</button>
        <button type="button" title="Heading 3" @mousedown.prevent @click="applyLinePrefix('### ', 'heading')">H3</button>
      </div>
      <span class="toolbar-divider"></span>
      <div class="toolbar-group">
        <button type="button" title="Bold" @mousedown.prevent @click="applyWrap('**')"><strong>B</strong></button>
        <button type="button" title="Italic" @mousedown.prevent @click="applyWrap('*')"><em>I</em></button>
        <button type="button" title="Strikethrough" @mousedown.prevent @click="applyWrap('~~')"><s>S</s></button>
        <button type="button" title="Inline code" @mousedown.prevent @click="applyWrap('`')"><span class="mono-icon">&lt;/&gt;</span></button>
      </div>
      <span class="toolbar-divider"></span>
      <div class="toolbar-group">
        <button type="button" title="Bulleted list" @mousedown.prevent @click="applyLinePrefix('- ', 'bullet')">• List</button>
        <button type="button" title="Numbered list" @mousedown.prevent @click="applyLinePrefix('1. ', 'number')">1. List</button>
        <button type="button" title="Quote" @mousedown.prevent @click="applyLinePrefix('> ', 'quote')">❝</button>
      </div>
      <span class="toolbar-divider"></span>
      <div class="toolbar-group">
        <button type="button" title="Insert link" @mousedown.prevent @click="insertLink">↗ Link</button>
        <button type="button" title="Code block" @mousedown.prevent @click="insertCodeBlock">{ }</button>
        <button type="button" title="Horizontal rule" @mousedown.prevent @click="insertHorizontalRule">―</button>
      </div>
      <div class="toolbar-spacer"></div>
    </div>

    <CodeMirror
      :model-value="modelValue"
      :extensions="extensions"
      class="markdown-editor"
      @ready="handleEditorReady"
      @update:model-value="handleEditorChange"
    />

    <div class="editor-status">
      <span>MARKDOWN · LIVE EDITING</span>
      <span>
        {{ modelValue.length }} {{ modelValue.length === 1 ? 'character' : 'characters' }} ·
        {{ modelValue.split('\n').length }}
        {{ modelValue.split('\n').length === 1 ? 'line' : 'lines' }}
      </span>
    </div>
    <details class="source-preview">
      <summary>View raw Markdown</summary>
      <pre>{{ modelValue || 'The description is empty.' }}</pre>
    </details>
  </div>
</template>
