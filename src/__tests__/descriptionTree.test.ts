import assert from 'node:assert/strict'
import { test } from 'node:test'
import { filterDescriptionTree } from '../descriptionTree.ts'
import type { DescriptionTreeItem } from '../descriptionTree.ts'

const tree: DescriptionTreeItem[] = [{
  id: 'entities',
  label: 'entities',
  kind: 'branch',
  count: 2,
  children: [{
    id: 'books',
    label: 'Books',
    kind: 'branch',
    count: 2,
    children: [
      { id: 'title', label: '[0] Title', kind: 'branch', count: 1, children: [
        { id: 'title-description', label: 'description', kind: 'description', path: '$.entities.Books.fields[0].description' },
      ] },
      { id: 'author', label: '[1] Author', kind: 'branch', count: 1, children: [
        { id: 'author-description', label: 'description', kind: 'description', path: '$.entities.Books.fields[1].description' },
      ] },
      { id: 'missing', label: 'Add description', kind: 'missing-description', path: '$.entities.Books.description' },
    ],
  }],
}]

test('filters by field name or path, preserving ancestors and matching counts', () => {
  const original = structuredClone(tree)
  const byName = filterDescriptionTree(tree, '  TITLE  ')
  assert.equal(byName[0]?.count, 1)
  const books = byName[0]?.children?.[0]
  assert.deepEqual(books?.children?.map((child) => child.id), ['title'])
  assert.equal(books?.children?.[0]?.children?.[0]?.id, 'title-description')
  assert.equal(filterDescriptionTree(tree, 'fields[1]')[0]?.children?.[0]?.children?.[0]?.id, 'author')
  assert.deepEqual(tree, original)
})

test('includes all descendants of matching branches and supports missing descriptions', () => {
  assert.equal(filterDescriptionTree(tree, 'books')[0]?.count, 2)
  assert.deepEqual(filterDescriptionTree(tree, 'add description')[0]?.children?.[0]?.children?.map((child) => child.id), ['missing'])
  assert.deepEqual(filterDescriptionTree(tree, 'unknown'), [])
  assert.equal(filterDescriptionTree(tree, '  '), tree)
})
