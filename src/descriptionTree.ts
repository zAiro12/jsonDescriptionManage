export type DescriptionTreeItem = {
  id: string
  label: string
  kind: 'branch' | 'description' | 'missing-description'
  path?: string
  count?: number
  children?: DescriptionTreeItem[]
}

export function filterDescriptionTree(nodes: DescriptionTreeItem[], query: string): DescriptionTreeItem[] {
  const search = query.trim().toLowerCase()
  if (!search) return nodes

  function filter(node: DescriptionTreeItem, ancestorMatches: boolean): DescriptionTreeItem | null {
    const matches = ancestorMatches || node.label.toLowerCase().includes(search)
      || (node.path?.toLowerCase().includes(search) ?? false)
    if (node.kind !== 'branch') return matches ? node : null
    const children = (node.children ?? [])
      .map((child) => filter(child, matches))
      .filter((child): child is DescriptionTreeItem => child !== null)
    if (!children.length) return null
    const count = children.reduce(
      (total, child) => total + (child.kind === 'description' ? 1 : child.count ?? 0),
      0,
    )
    return { ...node, children, count }
  }

  return nodes.map((node) => filter(node, false))
    .filter((node): node is DescriptionTreeItem => node !== null)
}
