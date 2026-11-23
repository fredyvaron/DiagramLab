import type { ErdEngine } from "@/features/diagram/database/types"

export interface ErdEngineConfig {
  id: ErdEngine
  label: string
  shortLabel: string
  types: string[]
  defaultType: string
  serialType: string
}

export const ERD_ENGINE_CONFIGS: Record<ErdEngine, ErdEngineConfig> = {
  POSTGRESQL: {
    id: "POSTGRESQL",
    label: "PostgreSQL",
    shortLabel: "PG",
    defaultType: "VARCHAR",
    serialType: "BIGSERIAL",
    types: [
      "VARCHAR",
      "TEXT",
      "CHAR",
      "SMALLINT",
      "INTEGER",
      "BIGINT",
      "SERIAL",
      "BIGSERIAL",
      "NUMERIC",
      "DECIMAL",
      "REAL",
      "DOUBLE PRECISION",
      "BOOLEAN",
      "DATE",
      "TIME",
      "TIMESTAMP",
      "TIMESTAMPTZ",
      "UUID",
      "JSON",
      "JSONB",
      "BYTEA",
    ],
  },
  MYSQL: {
    id: "MYSQL",
    label: "MySQL",
    shortLabel: "MySQL",
    defaultType: "VARCHAR",
    serialType: "BIGINT",
    types: [
      "VARCHAR",
      "TEXT",
      "TINYTEXT",
      "CHAR",
      "TINYINT",
      "SMALLINT",
      "INT",
      "BIGINT",
      "DECIMAL",
      "FLOAT",
      "DOUBLE",
      "BOOLEAN",
      "DATE",
      "TIME",
      "DATETIME",
      "TIMESTAMP",
      "JSON",
      "BLOB",
    ],
  },
  SQL_SERVER: {
    id: "SQL_SERVER",
    label: "SQL Server",
    shortLabel: "MSSQL",
    defaultType: "NVARCHAR",
    serialType: "BIGINT",
    types: [
      "NVARCHAR",
      "VARCHAR",
      "NCHAR",
      "TEXT",
      "BIT",
      "TINYINT",
      "SMALLINT",
      "INT",
      "BIGINT",
      "DECIMAL",
      "MONEY",
      "FLOAT",
      "REAL",
      "DATE",
      "TIME",
      "DATETIME2",
      "DATETIMEOFFSET",
      "UNIQUEIDENTIFIER",
      "XML",
      "VARBINARY",
    ],
  },
  ORACLE: {
    id: "ORACLE",
    label: "Oracle",
    shortLabel: "ORA",
    defaultType: "VARCHAR2",
    serialType: "NUMBER",
    types: [
      "VARCHAR2",
      "NVARCHAR2",
      "CHAR",
      "CLOB",
      "NUMBER",
      "BINARY_FLOAT",
      "BINARY_DOUBLE",
      "DATE",
      "TIMESTAMP",
      "TIMESTAMP WITH TIME ZONE",
      "RAW",
      "BLOB",
      "XMLTYPE",
    ],
  },
}

export const ERD_ENGINES = Object.values(ERD_ENGINE_CONFIGS)

export function getErdTypeOptions(engine: ErdEngine): string[] {
  return ERD_ENGINE_CONFIGS[engine].types
}

const GENERIC_GROUPS: Array<{ match: RegExp; types: Record<ErdEngine, string> }> = [
  {
    match: /^(VARCHAR|VARCHAR2|NVARCHAR|TEXT|CHAR|NCHAR|CLOB|STRING|TINYTEXT)$/i,
    types: { POSTGRESQL: "VARCHAR", MYSQL: "VARCHAR", SQL_SERVER: "NVARCHAR", ORACLE: "VARCHAR2" },
  },
  {
    match: /^(SMALLINT|TINYINT|INT|INTEGER|NUMBER|BIGINT|SERIAL|BIGSERIAL)$/i,
    types: { POSTGRESQL: "BIGINT", MYSQL: "BIGINT", SQL_SERVER: "BIGINT", ORACLE: "NUMBER" },
  },
  {
    match: /^(DECIMAL|NUMERIC|MONEY|FLOAT|REAL|DOUBLE|DOUBLE PRECISION|BINARY_FLOAT|BINARY_DOUBLE)$/i,
    types: { POSTGRESQL: "NUMERIC", MYSQL: "DECIMAL", SQL_SERVER: "DECIMAL", ORACLE: "NUMBER" },
  },
  {
    match: /^(BOOLEAN|BOOL|BIT)$/i,
    types: { POSTGRESQL: "BOOLEAN", MYSQL: "BOOLEAN", SQL_SERVER: "BIT", ORACLE: "NUMBER" },
  },
  {
    match: /^(TIMESTAMP|TIMESTAMPTZ|DATETIME|DATETIME2|DATETIMEOFFSET|DATE|TIME)$/i,
    types: { POSTGRESQL: "TIMESTAMP", MYSQL: "DATETIME", SQL_SERVER: "DATETIME2", ORACLE: "TIMESTAMP" },
  },
  {
    match: /^(UUID|UNIQUEIDENTIFIER|RAW)$/i,
    types: {
      POSTGRESQL: "UUID",
      MYSQL: "CHAR",
      SQL_SERVER: "UNIQUEIDENTIFIER",
      ORACLE: "RAW",
    },
  },
  {
    match: /^(JSON|JSONB|XML|XMLTYPE)$/i,
    types: { POSTGRESQL: "JSONB", MYSQL: "JSON", SQL_SERVER: "XML", ORACLE: "XMLTYPE" },
  },
]

export function convertErdDataType(
  type: string,
  from: ErdEngine,
  to: ErdEngine,
): string {
  if (from === to) return type
  const group = GENERIC_GROUPS.find((candidate) => candidate.match.test(type.trim()))
  return group?.types[to] ?? ERD_ENGINE_CONFIGS[to].defaultType
}
