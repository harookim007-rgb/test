import { readFileSync, existsSync } from "fs";
import { KPI_DB_TITLE, READINGS_DB_TITLE, kpiDatabaseProperties, readingsDatabaseProperties } from "../lib/notionKpiSchema.mjs";

function loadEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}
loadEnv(".env.local");
loadEnv(".env");

const parent = (process.argv[2] || process.env.NOTION_PARENT_PAGE_ID || "").replace(/-/g, "");
if (!process.env.NOTION_TOKEN) {
  console.error("NOTION_TOKEN이 없어요.");
  process.exit(1);
}
if (!/^[0-9a-fA-F]{32}$/.test(parent)) {
  console.error("NOTION_PARENT_PAGE_ID가 필요해요.");
  process.exit(1);
}

async function create(title, properties) {
  const res = await fetch("https://api.notion.com/v1/databases", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      parent: { type: "page_id", page_id: parent },
      title: [{ type: "text", text: { content: title } }],
      properties,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `Notion 오류 (${res.status})`);
  return data.id;
}

const kpis = await create(KPI_DB_TITLE, kpiDatabaseProperties());
const readings = await create(READINGS_DB_TITLE, readingsDatabaseProperties());
console.log("KPI 데이터베이스를 만들었어요.");
console.log(`NOTION_KPIS_DATABASE_ID=${kpis}`);
console.log(`NOTION_KPI_READINGS_DATABASE_ID=${readings}`);
console.log("정의(목표·실적·단위)와 월별 실적 읽기를 나눠 두었어요.");
