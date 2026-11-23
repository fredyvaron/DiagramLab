import type { DiagramNode } from "@/features/diagram/types"

export function getCloudDescendantIds(nodes: DiagramNode[], rootId: string): string[] {
  const result: string[] = []
  const visited = new Set<string>([rootId])
  const queue = [rootId]

  while (queue.length > 0) {
    const current = queue.shift()!
    for (const node of nodes) {
      if (visited.has(node.id)) continue
      const isChild = node.parentId === current || Boolean(node.data.groupIds?.includes(current))
      if (!isChild) continue
      visited.add(node.id)
      result.push(node.id)
      queue.push(node.id)
    }
  }

  return result
}

export function setGroupCollapsed(
  nodes: DiagramNode[],
  groupId: string,
  collapsed: boolean,
): DiagramNode[] {
  const toggled = nodes.map((node) =>
    node.id === groupId ? { ...node, data: { ...node.data, collapsed } } : node,
  )
  const byId = new Map(toggled.map((node) => [node.id, node]))

  function hasCollapsedAncestor(nodeId: string): boolean {
    const visited = new Set<string>()
    const queue: string[] = []
    const node = byId.get(nodeId)
    if (node?.parentId) queue.push(node.parentId)
    for (const groupId of node?.data.groupIds ?? []) queue.push(groupId)

    while (queue.length > 0) {
      const current = queue.shift()!
      if (visited.has(current)) continue
      visited.add(current)
      const ancestor = byId.get(current)
      if (!ancestor) continue
      if (ancestor.data.collapsed) return true
      if (ancestor.parentId) queue.push(ancestor.parentId)
      for (const groupId of ancestor.data.groupIds ?? []) queue.push(groupId)
    }

    return false
  }

  return toggled.map((node) => ({ ...node, hidden: hasCollapsedAncestor(node.id) }))
}
