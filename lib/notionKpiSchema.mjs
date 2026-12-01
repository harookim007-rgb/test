export const KPI_DB_TITLE = "Ark Desk KPIs";
export const READINGS_DB_TITLE = "Ark Desk KPI Readings";

export function kpiDatabaseProperties() {
  return {
    Title: { title: {} },
    ID: { rich_text: {} },
    Owner: { rich_text: {} },
    Unit: { rich_text: {} },
    Target: { number: { format: "number" } },
    Actual: { number: { format: "number" } },
    Start: { number: { format: "number" } },
    Status: {
      select: {
        options: [
          { name: "순항", color: "green" },
          { name: "주의", color: "yellow" },
          { name: "이탈", color: "red" },
        ],
      },
    },
    Due: { date: {} },
    Goal: { rich_text: {} },
  };
}

export function readingsDatabaseProperties() {
  return {
    Title: { title: {} },
    "KPI ID": { rich_text: {} },
    Period: { rich_text: {} },
    Actual: { number: { format: "number" } },
    Note: { rich_text: {} },
  };
}
