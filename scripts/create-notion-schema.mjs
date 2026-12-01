import { readFileSync, existsSync } from "fs";
import { DATABASE_TITLE, issueDatabaseProperties } from "../lib/notionSchema.mjs";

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
  console.error("NOTION_TOKEN이 없어요. .env.local 또는 환경 변수에 넣어 주세요.");
  process.exit(1);
}
if (!/^[0-9a-fA-F]{32}$/.test(parent)) {
  console.error("상위 페이지 ID가 없어요. NOTION_PARENT_PAGE_ID 또는 인자로 32자리 ID를 전달해 주세요.");
  process.exit(1);
}

const res = await fetch("https://api.notion.com/v1/databases", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
    "Notion-Version": "2022-06-28",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    parent: { type: "page_id", page_id: parent },
    title: [{ type: "text", text: { content: DATABASE_TITLE } }],
    properties: issueDatabaseProperties(),
  }),
});
const data = await res.json();
if (!res.ok) {
  console.error(data.message || `Notion 오류 (${res.status})`);
  process.exit(1);
}
console.log("Ark Desk 이슈 데이터베이스를 만들었어요.");
console.log(`NOTION_ISSUES_DATABASE_ID=${data.id}`);
if (data.url) console.log(data.url);
console.log("이 값을 환경 변수에 넣거나, 앱 설정의 데이터베이스 ID 칸에 저장한 뒤 이슈 동기화를 누르세요.");
