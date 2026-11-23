import type { DiagramSnapshot } from "@/features/diagram/types"

const COLUMN_WIDTH = 340
const ROW_HEIGHT = 320

export function autoLayoutErd(snapshot: DiagramSnapshot): DiagramSnapshot {
  const databases = snapshot.nodes.filter((node) => node.type === "erdDatabase")
  const schemas = snapshot.nodes.filter((node) => node.type === "erdSchema")
  const tables = snapshot.nodes.filter((node) => node.type === "erdTable")
  const others = snapshot.nodes.filter(
    (node) => !["erdDatabase", "erdSchema", "erdTable"].includes(node.type ?? ""),
  )

  const positions = new Map<string, { x: number; y: number }>()

  databases.forEach((node, index) => {
    positions.set(node.id, { x: 40 + index * 300, y: 40 })
  })

  schemas.forEach((node, index) => {
    positions.set(node.id, { x: 60 + index * 300, y: 150 })
  })

  const schemaNames = schemas.map((node) => node.data.erd?.schema || node.data.label)
  const orderedTables = [...tables].sort((a, b) => {
    const schemaA = schemaNames.indexOf(a.data.erd?.schema ?? "")
    const schemaB = schemaNames.indexOf(b.data.erd?.schema ?? "")
    if (schemaA !== schemaB) return (schemaA < 0 ? 999 : schemaA) - (schemaB < 0 ? 999 : schemaB)
    return (a.data.erd?.name ?? a.data.label).localeCompare(b.data.erd?.name ?? b.data.label)
  })

  let tableColumn = 0
  orderedTables.forEach((node) => {
    positions.set(node.id, {
      x: 80 + tableColumn * COLUMN_WIDTH,
      y: 300 + Math.max(0, schemas.length - 1) * 18,
    })
    tableColumn += 1
  })

  const otherStartY = 320 + Math.max(1, Math.ceil(orderedTables.length / 3)) * ROW_HEIGHT
  others.forEach((node, index) => {
    positions.set(node.id, {
      x: 80 + (index % 3) * COLUMN_WIDTH,
      y: otherStartY + Math.floor(index / 3) * 220,
    })
  })

  return {
    ...snapshot,
    nodes: snapshot.nodes.map((node) => ({
      ...node,
      position: positions.get(node.id) ?? node.position,
    })),
  }
}
