declare module "./notionSchema.mjs" {
  export const DATABASE_TITLE: string;
  export function issueDatabaseProperties(): Record<string, unknown>;
}

declare module "./notionKpiSchema.mjs" {
  export const KPI_DB_TITLE: string;
  export const READINGS_DB_TITLE: string;
  export function kpiDatabaseProperties(): Record<string, unknown>;
  export function readingsDatabaseProperties(): Record<string, unknown>;
}
