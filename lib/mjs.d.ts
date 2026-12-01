declare module "./notionSchema.mjs" {
  export const DATABASE_TITLE: string;
  export function issueDatabaseProperties(): Record<string, unknown>;
}
