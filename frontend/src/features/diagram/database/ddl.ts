import type { DiagramSnapshot } from "@/features/diagram/types"
import type { ErdColumn, ErdEngine, ErdNodeModel } from "@/features/diagram/database/types"

function quote(identifier: string, engine: ErdEngine): string {
  if (engine === "MYSQL") return `\`${identifier.replace(/`/g, "``")}\``
  if (engine === "SQL_SERVER") return `[${identifier.replace(/]/g, "]]")}]`
  return `"${identifier.replace(/"/g, '""')}"`
}

function renderType(column: ErdColumn): string {
  const type = column.dataType.toUpperCase()
  if (column.length !== undefined && /VARCHAR|CHAR|TEXT|STRING|RAW/.test(type)) {
    return `${type}(${column.length})`
  }
  if (column.precision !== undefined && /NUMERIC|DECIMAL|NUMBER/.test(type)) {
    return column.scale !== undefined
      ? `${type}(${column.precision},${column.scale})`
      : `${type}(${column.precision})`
  }
  return type
}

function renderColumn(column: ErdColumn, engine: ErdEngine): string {
  const parts = [quote(column.name, engine), renderType(column)]
  if (!column.nullable || column.primaryKey) parts.push("NOT NULL")
  if (column.unique && !column.primaryKey) parts.push("UNIQUE")
  if (column.autoIncrement) {
    if (engine === "MYSQL") parts.push("AUTO_INCREMENT")
    if (engine === "SQL_SERVER") parts.push("IDENTITY(1,1)")
    if (engine === "ORACLE") parts.push("GENERATED ALWAYS AS IDENTITY")
  }
  if (column.defaultValue) parts.push(`DEFAULT ${column.defaultValue}`)
  return `  ${parts.join(" ")}`
}

export function generateErdDdl(snapshot: DiagramSnapshot, engine: ErdEngine): string {
  const tables = snapshot.nodes
    .map((node) => node.data.erd)
    .filter((model): model is ErdNodeModel => Boolean(model && model.kind === "erdTable"))

  const tableMap = new Map(
    snapshot.nodes
      .filter((node) => node.data.erd?.kind === "erdTable")
      .map((node) => [node.id, node.data.erd!]),
  )

  const lines: string[] = [
    `-- DiagramLab DDL (${engine})`,
    "-- Generación inicial: revisar tipos y restricciones antes de ejecutar.",
    "",
  ]

  for (const model of tables) {
    const tableName = `${quote(model.schema || "public", engine)}.${quote(model.name, engine)}`
    const columnLines = model.columns.map((column) => renderColumn(column, engine))
    const primaryKeys = model.columns.filter((column) => column.primaryKey)
    if (primaryKeys.length > 0) {
      columnLines.push(
        `  CONSTRAINT ${quote(`pk_${model.name}`, engine)} PRIMARY KEY (${primaryKeys
          .map((column) => quote(column.name, engine))
          .join(", ")})`,
      )
    }
    for (const constraint of model.constraints) {
      if (constraint.type === "CHECK" && constraint.expression) {
        columnLines.push(
          `  CONSTRAINT ${quote(constraint.name, engine)} CHECK (${constraint.expression})`,
        )
      }
    }
    lines.push(`CREATE TABLE ${tableName} (`, columnLines.join(",\n"), ");", "")
  }

  for (const edge of snapshot.edges) {
    const relation = edge.data?.erd
    if (!relation?.foreignKey) continue
    const source = tableMap.get(edge.source)
    const target = tableMap.get(edge.target)
    const sourceColumn = source?.columns.find((column) => column.id === relation.sourceColumnId)
    const targetColumn = target?.columns.find((column) => column.id === relation.targetColumnId)
    if (!source || !target || !sourceColumn || !targetColumn) continue

    lines.push(
      `ALTER TABLE ${quote(target.schema || "public", engine)}.${quote(target.name, engine)}`,
      `  ADD CONSTRAINT ${quote(`fk_${target.name}_${targetColumn.name}`, engine)}`,
      `  FOREIGN KEY (${quote(targetColumn.name, engine)})`,
      `  REFERENCES ${quote(source.schema || "public", engine)}.${quote(source.name, engine)} (${quote(sourceColumn.name, engine)});`,
      "",
    )
  }

  return lines.join("\n")
}
