import { kstToIso } from "./format";
import type {
  Activity,
  CheckIn,
  ChecklistItem,
  Comment,
  Cycle,
  Doc,
  Goal,
  KeyResult,
  Issue,
  IssueTemplateBody,
  Label,
  Person,
  Priority,
  Project,
  PropertyDef,
  RichTextDoc,
  Status,
  Team,
  TeamId,
  Template,
  Workspace,
} from "./types";

const SEED_AT = "2026-12-01T03:52:00.000Z";

const text = (value: string) => ({ type: "text", text: value });
const paragraph = (value = "") => ({ type: "paragraph", content: value ? [text(value)] : [] });
const heading = (level: number, value: string) => ({ type: "heading", attrs: { level }, content: [text(value)] });
const bullets = (items: string[]) => ({
  type: "bulletList",
  content: items.map((item) => ({ type: "listItem", content: [paragraph(item)] })),
});
const tasks = (items: { text: string; checked?: boolean }[]) => ({
  type: "taskList",
  content: items.map((item) => ({
    type: "taskItem",
    attrs: { checked: !!item.checked },
    content: [paragraph(item.text)],
  })),
});
const rich = (...nodes: NonNullable<RichTextDoc["content"]>): RichTextDoc => ({ type: "doc", content: nodes });

interface Spec {
  id: string;
  title: string;
  description: string;
  status: Status;
  updated: string;
  projectId: string | null;
  assigneeId: string | null;
  teamId: TeamId;
  priority?: Priority;
  due?: string;
  agentId?: string | null;
  labelIds?: string[];
  inferred?: boolean;
  cycleId?: string | null;
  source?: string;
  estimate?: number | null;
  question?: Issue["question"];
  handoff?: string | null;
  comments?: { who: string; at: string; body: string; intent?: Comment["intent"] }[];
}

const TEAM_LABEL: Record<TeamId, string> = {
  dev: "dev",
  ops: "operations",
  fin: "finance",
  edu: "education",
};

const specs: Spec[] = [
  { id: "ARK-119", title: "Session charging from attendance", description: "강사가 출석을 제출하면 수업 1회가 차감돼요. 전환 후 학생 39명, 55건을 확인했고 오류는 0건이었어요.", status: "done", updated: "2026-12-01 11:16", projectId: "p-class", assigneeId: "wariya", teamId: "dev" },
  { id: "ARK-107", title: "Card payment (KG INICIS), paid exactly once", description: "카드 결제(KG INICIS)가 한 번만 처리되는지 테스트 1건으로 확인했어요.", status: "done", updated: "2026-12-01 11:15", projectId: "p-enrol", assigneeId: "wariya", teamId: "dev" },
  { id: "ARK-1080", title: "Fold the payment service into the API", description: "따로 떠 있던 결제 서비스를 API 안으로 합쳤고, 운영 환경에서 확인했어요.", status: "done", updated: "2026-12-01 11:15", projectId: "p-enrol", assigneeId: "wariya", teamId: "dev" },
  { id: "ARK-110", title: "Payment confirmation email", description: "결제 확인 메일과 입금 요청 메일이 정상 발송돼요. 계정 설정 링크의 72시간 유효기간은 아직 답이 없어요.", status: "done", updated: "2026-12-01 11:15", projectId: "p-enrol", assigneeId: "wariya", teamId: "dev" },
  { id: "ARK-112", title: "Refunds: calculation, approval, provider refund, bonus removal", description: "환불 계산과 승인까지는 테스트로 확인했어요. 카드사 수동 취소 후 운영 포털에서 완료 처리하는 단계가 남았어요. 돈이 움직이는 단계는 CEO 승인 후에만 진행해요.", status: "in_progress", updated: "2026-12-01 11:15", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 5, priority: "high" },
  { id: "ARK-149", title: "Notifications to families", description: "결제, 환영, 입금 요청 알림은 정상이에요. 입금 확인과 반 배정 메시지는 운영에서 아직 보내지 않았어요.", status: "in_progress", updated: "2026-12-01 11:15", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 3 },
  { id: "ARK-91", title: "Decide: Young Innovators month view and its forms", description: "영 이노베이터 커리큘럼을 강사 포털 버전 하나로 통일하기로 했어요. Je 결정.", status: "done", updated: "2026-11-30 19:29", projectId: "p-decisions", assigneeId: null, teamId: "dev", source: "#ark-tasks 리니어 알림" },
  { id: "ARK-177", title: "Nightly collection of Meet recordings and transcripts per session", description: "수업 녹화와 자막을 매시간 자동으로 모아요. 11/25–26 수업 녹화 23건이 저장된 것을 확인했어요.", status: "done", updated: "2026-11-30 19:29", projectId: "p-jobs", assigneeId: "wariya", teamId: "dev" },
  { id: "ARK-124", title: "Monthly report forms for Mini Marvels, Young Innovators and Future Leaders", description: "월간 리포트에 그 달 커리큘럼 사본을 저장해요. 번역을 다듬었어요 (반사→성찰, 협동).", status: "in_progress", updated: "2026-11-30 19:29", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 3 },
  { id: "ARK-161", title: "Young Innovators lesson generator", description: "YI 커리큘럼을 DB로 옮겼어요. 강사 페이지를 학생 화면 레이아웃에 맞추는 작업이 남았어요.", status: "in_progress", updated: "2026-11-30 19:29", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 5 },
  { id: "ARK-140", title: "Classrooms, schedules and placement screens", description: "시간표 저장이 거절되면 이유를 보여 줘요. 반에서 한 명만 빼기와 반 이력을 다뤄요.", status: "in_progress", updated: "2026-11-30 19:29", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 5 },
  { id: "ARK-135", title: "Student portal: join class and homework", description: "YI 학생 세션 화면에 강사가 정한 도구 링크가 다시 보이게 복원 중이에요.", status: "in_progress", updated: "2026-11-30 19:29", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 3 },
  { id: "ARK-133", title: "Account: contact details, children, referral code, billing, renew", description: "재등록 시 무통장 마감일이 하루 빨리 보이던 문제를 고쳤어요. 날짜는 서울 기준이에요.", status: "in_progress", updated: "2026-11-30 19:29", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 2 },
  { id: "ARK-127", title: "Parent home: upcoming sessions, sessions left and expiry, join class", description: "결제나 조정 뒤에 남은 횟수가, 다시 로그인하지 않아도 바로 보이게 고쳤어요.", status: "in_progress", updated: "2026-11-30 19:29", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 2 },
  { id: "ARK-130", title: "Session summaries and recordings in the app", description: "모바일 Safari에서 녹화 재생 버튼이 동작하지 않던 문제를 고쳤어요.", status: "in_progress", updated: "2026-11-30 19:29", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 2 },
  { id: "ARK-136", title: "Operations portal: shell, dashboard, staff accounts and roles", description: "운영 포털 상단에 전체 검색(Ctrl/⌘ K)을 넣었어요.", status: "in_progress", updated: "2026-11-26 13:34", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 3 },
  { id: "ARK-137", title: "Catalog screens: programmes, products, discount codes, curriculum", description: "상품을 삭제할 수 있어요. 주문에 이미 쓰인 상품은 삭제 대신 비활성으로 안내해요.", status: "in_progress", updated: "2026-11-26 13:34", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 3 },
  { id: "ARK-138", title: "Orders: search, detail, confirm bank transfer, refunds", description: "주문 수정(고객 정보, 자녀, 결제)을 포함한 주문 화면을 옮기고 있어요.", status: "in_progress", updated: "2026-11-26 13:34", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 5 },
  { id: "ARK-144", title: "Teachers: accounts, status, pay rate, payslips", description: "강사 상세 페이지에서 수정한 내용이 저장되지 않던 문제를 고쳤어요. 금액과 계좌는 이 보드에 적지 않아요.", status: "in_progress", updated: "2026-11-26 13:34", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 3 },
  { id: "ARK-104", title: "Website: program pages, Level Test page and versioned policy pages", description: "예전 여름 프로그램 주소를 새 프로그램 페이지로 연결해요.", status: "in_progress", updated: "2026-11-26 13:34", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 2 },
  { id: "ARK-123", title: "Session note: class message, per-child feedback, units covered", description: "수업 요약을 제출하면 교육팀 검토 대기로 등록돼요.", status: "in_progress", updated: "2026-11-26 13:34", projectId: "p-redesign", assigneeId: "wariya", teamId: "dev", inferred: true, estimate: 3 },
  { id: "ARK-165", title: "Mini Marvels Magazine (class revision)", description: "기존 시스템에 맞춰 빼기로 했어요. 앱에는 COMING SOON 카드만 보여요.", status: "canceled", updated: "2026-11-26 13:31", projectId: "p-app", assigneeId: "wariya", teamId: "dev", cycleId: null },
  { id: "ARK-175", title: "Cash receipts for bank transfers", description: "현금영수증은 기존처럼 홈택스에서 직접 발행해요. 시스템 기능은 빼기로 했어요.", status: "canceled", updated: "2026-11-26 13:31", projectId: "p-opsportal", assigneeId: "wariya", teamId: "dev", cycleId: null },
  { id: "ARK-134", title: "Documents: FAQ and learning guide", description: "기존 시스템에 없어 빼기로 했어요. 가이드 페이지는 가정 학습 제안만 보여요.", status: "canceled", updated: "2026-11-26 13:31", projectId: "p-app", assigneeId: "wariya", teamId: "dev", cycleId: null },
  { id: "ARK-163", title: "Reports due, camp and annual reports, certificates", description: "기존 강사 포털에 없어 빼기로 했어요.", status: "canceled", updated: "2026-11-26 13:31", projectId: "p-teach", assigneeId: "wariya", teamId: "dev", cycleId: null },
  {
    id: "ARK-1102",
    title: "iOS dev build: get access to the Apple Developer team and set up EAS iOS credentials",
    description: "Wariya에게 App Store Connect 초대를 보냈어요. 수락과 권한 확인 후 iOS 인증서를 설정하면 돼요.",
    status: "in_progress",
    updated: "2026-11-27 08:51",
    projectId: "p-redesign",
    assigneeId: null,
    teamId: "dev",
    agentId: "grokbot",
    labelIds: ["grokbot"],
    inferred: true,
    estimate: 3,
    comments: [{ who: "grokbot", at: "2026-11-27 08:51", body: "Richard가 Wariya에게 App Store Connect 초대를 보냈어요. 수락 후 Admin 권한 확인이 필요해요.", intent: "update" }],
  },
  {
    id: "ARK-1104",
    title: "[TEST] Agent board check 1: Duet completes to review",
    description: "Duet가 맡고, 진행을 남기고, 결과물을 연결한 뒤 검토로 넘기는 테스트예요.",
    status: "in_review",
    updated: "2026-11-26 11:30",
    projectId: "p-agent",
    assigneeId: "richard",
    teamId: "fin",
    priority: "low",
    agentId: "duet",
    labelIds: ["duet"],
    cycleId: null,
    comments: [
      { who: "duet", at: "2026-11-26 10:42", body: "맡음. Agent Contract 문서를 결과물로 연결하고 검토로 넘길 예정이에요.", intent: "claim" },
      { who: "duet", at: "2026-11-26 10:42", body: "결과물: Agent Contract 문서. 검토로 넘겼어요.", intent: "done" },
      { who: "duet", at: "2026-11-26 11:30", body: "새 쉬운 말 게시 스타일 테스트. 추가 조치는 없어요.", intent: "update" },
    ],
  },
  {
    id: "ARK-1105",
    title: "[TEST] Agent board check 2: Duet asks a human",
    description: "Duet가 맡고 운영·CS 담당에게 질문 하나를 남긴 뒤 사람 확인으로 넘기는 테스트예요.",
    status: "todo",
    updated: "2026-11-26 10:50",
    projectId: "p-agent",
    assigneeId: "richard",
    teamId: "ops",
    priority: "low",
    labelIds: ["duet"],
    cycleId: null,
    handoff: "라우팅 질문에 대한 Sophia의 답이 아직 없어요. 다음 담당자가 답을 확인하면 돼요.",
    question: { toId: "sophia", text: "이 질문이 리니어와 #ark-tasks 둘 다에서 보이나요? (테스트)", options: ["A) 둘 다", "B) 리니어만", "C) 슬랙만", "D) 둘 다 아님"] },
    comments: [
      { who: "duet", at: "2026-11-26 10:42", body: "맡음. 운영·CS 담당에게 테스트 질문 하나를 남길게요.", intent: "claim" },
      { who: "duet", at: "2026-11-26 10:42", body: "Sophia에게 질문: 리니어와 #ark-tasks 둘 다 보이나요?", intent: "ask" },
      { who: "duet", at: "2026-11-26 10:50", body: "반납. Sophia 답변을 기다리는 중이에요.", intent: "handback" },
    ],
  },
  {
    id: "ARK-1106",
    title: "[TEST] Agent board check 3: Grokbot claim, then idle",
    description: "Grokbot이 맡은 뒤 진행이 없으면 24시간 점검이 방치로 표시하는지 보는 테스트예요.",
    status: "in_progress",
    updated: "2026-11-26 11:27",
    projectId: "p-agent",
    assigneeId: "richard",
    teamId: "dev",
    priority: "low",
    agentId: "grokbot",
    labelIds: ["grokbot"],
    cycleId: null,
    comments: [
      { who: "grokbot", at: "2026-11-26 10:46", body: "맡음. 맡은 뒤 대기해요. 24시간 점검이 방치로 잡아 Todo로 돌려야 해요.", intent: "claim" },
      { who: "grokbot", at: "2026-11-26 11:27", body: "태그 형식 테스트. 추가 조치는 없어요.", intent: "update" },
    ],
  },
  {
    id: "ARK-1107",
    title: "[TEST] Agent board check 4: new post style, full cycle",
    description: "새 게시 스타일(시작, 업데이트, 질문, 완료, 반납)로 전체 흐름을 한 번 도는 테스트예요.",
    status: "todo",
    updated: "2026-11-26 11:32",
    projectId: "p-agent",
    assigneeId: "richard",
    teamId: "dev",
    priority: "low",
    labelIds: ["duet"],
    inferred: true,
    cycleId: null,
    question: { toId: "richard", text: "이 게시 스타일이 잘 읽히나요? (테스트)", options: ["A) 네", "B) 수정 필요"] },
    comments: [
      { who: "duet", at: "2026-11-26 11:31", body: "Duet 시작. 전체 게시 스타일 테스트예요.", intent: "start" },
      { who: "duet", at: "2026-11-26 11:31", body: "5단계 중 2단계까지 했어요.", intent: "update" },
      { who: "duet", at: "2026-11-26 11:32", body: "Richard에게: 이 게시 스타일이 잘 읽히나요?", intent: "ask" },
      { who: "duet", at: "2026-11-26 11:32", body: "완료. 검토 요청: Agent Contract 문서.", intent: "done" },
      { who: "duet", at: "2026-11-26 11:32", body: "반납. 테스트는 끝났고 남은 일은 없어요.", intent: "handback" },
    ],
  },
  {
    id: "HK-1",
    title: "학부모 앱 숙제 제출 테스트",
    description: "학부모 화면에서 숙제 1건을 제출해 보고, 결과를 개발 스레드에 공유해요.",
    status: "todo",
    updated: "2026-12-01 12:52",
    projectId: "p-dec",
    assigneeId: "haru",
    teamId: "ops",
    priority: "urgent",
    due: "2026-12-01",
    estimate: 1,
    source: "Richard 요청, 12/1",
    comments: [{ who: "richard", at: "2026-12-01 12:52", body: "Haru, 숙제 제출 흐름을 한 번 확인해 줄 수 있어요?", intent: "update" }],
  },
  {
    id: "HK-2",
    title: "ARK-112 환불 마지막 단계 확인",
    description: "카드사 관리자에서 취소한 뒤, 운영 포털에서 완료 처리해요. 돈이 움직이는 일이라 Richard 승인이 필요해요.",
    status: "todo",
    updated: "2026-12-01 11:15",
    projectId: "p-dec",
    assigneeId: "richard",
    teamId: "fin",
    priority: "high",
    estimate: 2,
    source: "ARK-112",
    question: { toId: "richard", text: "테스트 환불의 마지막 수동 단계를 누가 언제 진행할까요?", options: ["A) Richard 직접", "B) 승인 후 Haru가 준비", "C) 보류"] },
    comments: [{ who: "wariya", at: "2026-12-01 11:15", body: "승인은 된 상태예요. 수동 취소와 운영 포털 완료 처리는 아직이에요.", intent: "update" }],
  },
  {
    id: "HK-3",
    title: "Finished로 바뀐 학생 11명 잔여 횟수 확인",
    description: "전환 후 첫 차감에서 Finished 처리된 학생이 있어요. 운영 화면에서 실제 잔여 횟수를 맞추고, 12월 반배정 시트와 비교해요. 학생 코드는 내부 시트만 봐요.",
    status: "todo",
    updated: "2026-12-01 11:15",
    projectId: "p-dec",
    assigneeId: "haru",
    teamId: "ops",
    priority: "high",
    estimate: 3,
    source: "#ark-tasks 리니어 알림",
    comments: [{ who: "haru", at: "2026-12-01 11:15", body: "12월 반배정 시트와 맞춰 확인할게요.", intent: "note" }],
  },
  {
    id: "HK-4",
    title: "12월 반배정 확정 (12/7 개강)",
    description: "확정 23명 시트를 마무리해요. 신규 5개 반 코드가 아직이고, 시간을 확인할 보류 학생이 6명 있어요.",
    status: "in_progress",
    updated: "2026-12-01 10:30",
    projectId: "p-dec",
    assigneeId: "haru",
    teamId: "edu",
    priority: "high",
    due: "2026-12-07",
    estimate: 3,
    labelIds: ["education"],
    source: "12월 반배정 시트",
    comments: [{ who: "haru", at: "2026-12-01 10:30", body: "반별·강사별 시트를 작성 중이에요. 보류: 이O윤, 최O담, 이O재 시간 확인.", intent: "start" }],
  },
  {
    id: "HK-5",
    title: "INICIS 세금계산서 도착 확인",
    description: "매월 1~2일에 도착해요. 받으면 재무 폴더의 세금계산서 아래에 보관해요. 금액은 문서에 적지 않아요.",
    status: "todo",
    updated: "2026-12-01 09:00",
    projectId: "p-dec",
    assigneeId: "haru",
    teamId: "fin",
    priority: "medium",
    due: "2026-12-02",
    estimate: 1,
    source: "온보딩 가이드 주요 일정",
  },
  {
    id: "HK-6",
    title: "INICIS 정산 출금 요청 준비 (Richard와)",
    description: "8일 정산이에요. Haru가 준비하고 Richard가 승인·실행해요. 계좌 정보는 이 보드 밖에 둬요.",
    status: "todo",
    updated: "2026-12-01 09:00",
    projectId: "p-dec",
    assigneeId: "haru",
    teamId: "fin",
    priority: "medium",
    due: "2026-12-08",
    estimate: 2,
    source: "온보딩 가이드 2주차",
  },
  {
    id: "HK-7",
    title: "계정 설정 링크 72시간 유효기간 답변",
    description: "Wariya가 운영팀에 물어본 질문이에요. 72시간이 괜찮은지 답이 필요해요.",
    status: "todo",
    updated: "2026-12-01 11:15",
    projectId: "p-dec",
    assigneeId: "ops",
    teamId: "ops",
    priority: "medium",
    source: "ARK-110",
    question: { toId: "ops", text: "계정 설정 링크 유효기간 72시간, 이대로 둘까요?", options: ["A) 72시간 유지", "B) 더 짧게", "C) 더 길게"] },
    comments: [{ who: "wariya", at: "2026-12-01 11:15", body: "계정 설정 링크 72시간 질문, 아직 답이 없어요.", intent: "ask" }],
  },
  {
    id: "HK-8",
    title: "멘토 급여 준비 (15일)",
    description: "11월 급여 명세를 준비한 뒤 Richard 승인을 받아요. 금액과 계좌는 적지 않아요.",
    status: "todo",
    updated: "2026-12-01 09:00",
    projectId: "p-dec",
    assigneeId: "haru",
    teamId: "fin",
    priority: "medium",
    due: "2026-12-15",
    estimate: 3,
    source: "온보딩 가이드 2주차",
  },
  {
    id: "HK-9",
    title: "겨울방학 학부모 공지와 수강권 홀드",
    description: "12/22~31 수업이 없어요. 방학 시작 전에 공지하고 홀드 처리해요.",
    status: "todo",
    updated: "2026-12-01 09:00",
    projectId: "p-dec",
    assigneeId: "haru",
    teamId: "edu",
    priority: "medium",
    due: "2026-12-21",
    estimate: 2,
    labelIds: ["operations"],
    source: "온보딩 가이드 30일 목표",
  },
];

function defaultCycle(spec: Spec): string | null {
  if (spec.cycleId !== undefined) return spec.cycleId;
  if (spec.status === "canceled" || spec.projectId === "p-agent") return null;
  if (spec.due && spec.due > "2026-12-07") return "c13";
  return "c12";
}

function buildIssues(): { issues: Issue[]; comments: Comment[]; activities: Activity[] } {
  const issues: Issue[] = [];
  const comments: Comment[] = [];
  const activities: Activity[] = [];
  specs.forEach((spec, index) => {
    const updatedAt = kstToIso(spec.updated);
    const labels = Array.from(new Set([TEAM_LABEL[spec.teamId], ...(spec.labelIds ?? []), ...(spec.question && !spec.question.answer ? ["needs-human"] : [])]));
    const issue: Issue = {
      id: spec.id,
      title: spec.title,
      description: spec.description,
      status: spec.status,
      priority: spec.priority ?? "medium",
      teamId: spec.teamId,
      assigneeId: spec.assigneeId,
      projectId: spec.projectId,
      cycleId: defaultCycle(spec),
      labelIds: labels,
      due: spec.due ?? null,
      estimate: spec.estimate ?? null,
      agentId: spec.agentId ?? null,
      parentId: null,
      question: spec.question ?? null,
      handoff: spec.handoff ?? null,
      inferred: spec.inferred ?? false,
      source: spec.source ?? "#ark-tasks 리니어 알림",
      linearUrl: spec.id.startsWith("ARK-") ? `https://linear.app/arkacademyglobal/issue/${spec.id}` : null,
      notionPageId: null,
      notionSyncedAt: null,
      keyResultId: null,
      kpiContribution: null,
      kpiApplied: false,
      createdAt: updatedAt,
      updatedAt,
      sort: index,
    };
    issues.push(issue);
    const thread = spec.comments ?? [
      {
        who: spec.assigneeId && spec.assigneeId !== "ops" ? spec.assigneeId : "wariya",
        at: spec.updated,
        body: spec.description,
        intent: spec.status === "done" ? "done" : spec.status === "canceled" ? "note" : "update",
      } as const,
    ];
    for (const [n, item] of thread.entries()) {
      const at = kstToIso(item.at);
      const comment: Comment = {
        id: `c_${spec.id}_${n}`,
        issueId: spec.id,
        authorId: item.who,
        body: item.body,
        intent: item.intent ?? "update",
        createdAt: at,
        mentionIds: [],
      };
      comments.push(comment);
      activities.push({
        id: `a_${spec.id}_${n}`,
        issueId: spec.id,
        docId: null,
        actorId: item.who,
        message: item.body,
        createdAt: at,
      });
    }
  });
  const links: Record<string, [string, number, boolean]> = {
    "ARK-119": ["kr-product", 1, true],
    "ARK-107": ["kr-product", 1, true],
    "ARK-1080": ["kr-product", 1, true],
    "ARK-110": ["kr-product", 1, true],
    "ARK-112": ["kr-approvals", 1, false],
    "ARK-149": ["kr-product", 1, false],
    "ARK-135": ["kr-product", 1, false],
    "ARK-127": ["kr-product", 1, false],
    "ARK-124": ["kr-curriculum", 1, false],
    "ARK-144": ["kr-mentor", 1, false],
    "HK-1": ["kr-cs", 10, false],
    "HK-2": ["kr-approvals", 1, false],
    "HK-3": ["kr-placement", 15, false],
    "HK-4": ["kr-placement", 15, false],
    "HK-5": ["kr-money", 1, false],
    "HK-6": ["kr-money", 1, false],
    "HK-7": ["kr-cs", 10, false],
    "HK-8": ["kr-money", 1, false],
    "HK-9": ["kr-curriculum", 1, false],
  };
  for (const issue of issues) {
    const link = links[issue.id];
    if (!link) continue;
    issue.keyResultId = link[0];
    issue.kpiContribution = link[1];
    issue.kpiApplied = link[2];
  }
  return { issues, comments, activities };
}

const people: Person[] = [
  { id: "richard", name: "Richard", role: "CEO", focus: "승인, 결제", teamId: "fin", kind: "human", color: "#1e4d86" },
  { id: "haru", name: "Haru", role: "운영·경영지원", focus: "학부모 CS(채널톡), 주문, 급여 준비, 월간 자금", teamId: "ops", kind: "human", color: "#9f3d2c" },
  { id: "sophia", name: "Sophia", role: "운영·CS", focus: "학부모 응대", teamId: "ops", kind: "human", color: "#7c4a2d" },
  { id: "curriculum", name: "교육 리드", role: "커리큘럼 · 학사", focus: "커리큘럼 정렬, 학사 일정", teamId: "edu", kind: "human", color: "#0f766e" },
  { id: "mentor", name: "멘토 담당", role: "강사 운영 · 멘토 채용", focus: "강사 상태, 멘토 채용과 운영", teamId: "edu", kind: "human", color: "#7c3aed" },
  { id: "wariya", name: "Wariya", role: "개발", focus: "제품, 결제, 포털", teamId: "dev", kind: "human", color: "#0f6e56" },
  { id: "ops", name: "운영팀", role: "공유 대기열", focus: "아직 사람 이름이 없는 일", teamId: "ops", kind: "human", color: "#6f685e" },
  { id: "duet", name: "Duet", role: "에이전트", focus: "맡은 이슈를 검토까지", teamId: "dev", kind: "agent", color: "#3f3a8c" },
  { id: "grokbot", name: "Grokbot", role: "에이전트", focus: "맡은 이슈의 진행", teamId: "dev", kind: "agent", color: "#1f6f5b" },
];

const teams: Team[] = [
  { id: "dev", name: "개발", en: "Dev", description: "제품, 결제, 포털, 앱" },
  { id: "ops", name: "운영·CS", en: "Operations & CS", description: "학부모 CS, 주문, 반 배정" },
  { id: "fin", name: "재무·법무", en: "Finance, Legal & Admin", description: "정산, 급여 준비, 계약" },
  { id: "edu", name: "교육", en: "Education", description: "커리큘럼, 수업, 공지" },
];

const projects: Project[] = [
  { id: "p-enrol", name: "Enrol and pay", description: "등록, 결제, 결제 확인 메일.", teamId: "dev", status: "active", leadId: "wariya", color: "#1e4d86" },
  { id: "p-class", name: "Classrooms and sessions", description: "반, 세션, 출석 차감.", teamId: "dev", status: "active", leadId: "wariya", color: "#0f6e56" },
  { id: "p-decisions", name: "Decisions", description: "제품 방향을 닫는 결정.", teamId: "dev", status: "done", leadId: "richard", color: "#6b4c9a" },
  { id: "p-jobs", name: "Background jobs", description: "녹화·자막 수집 같은 배치.", teamId: "dev", status: "active", leadId: "wariya", color: "#8a5a10" },
  { id: "p-app", name: "App", description: "학생·학부모 앱.", teamId: "dev", status: "active", leadId: "wariya", color: "#9f3d2c" },
  { id: "p-opsportal", name: "Ops portal", description: "운영 포털.", teamId: "dev", status: "active", leadId: "wariya", color: "#3f5e4b" },
  { id: "p-teach", name: "Teaching", description: "강사 포털과 수업 기록.", teamId: "dev", status: "active", leadId: "wariya", color: "#9a3412" },
  { id: "p-redesign", name: "Redesign · 미분류", description: "리니어 알림에 세부 프로젝트가 없던 개발 이슈.", teamId: "dev", status: "active", leadId: "wariya", color: "#57534e" },
  { id: "p-agent", name: "Agent board 테스트", description: "Duet·Grokbot 작업 규칙 점검.", teamId: "dev", status: "active", leadId: "richard", color: "#3f3a8c" },
  { id: "p-dec", name: "운영 12월", description: "Haru의 12월 운영 할 일. 개강, 정산, 방학.", teamId: "ops", status: "active", leadId: "haru", color: "#b45309" },
];

const cycles: Cycle[] = [
  { id: "c12", name: "Cycle 12 · 개강", goal: "12/7 개강 전에 결제, 반 배정, 숙제 제출을 안정화해요.", start: "2026-11-24", end: "2026-12-07" },
  { id: "c13", name: "Cycle 13 · 방학 전", goal: "겨울방학 공지, 정산, 급여 준비를 닫아요.", start: "2026-12-08", end: "2026-12-21" },
];

const labels: Label[] = [
  { id: "dev", name: "Dev", color: "#1e4d86" },
  { id: "operations", name: "Operations & CS", color: "#b45309" },
  { id: "finance", name: "Finance", color: "#0f6e56" },
  { id: "education", name: "Education", color: "#9a3412" },
  { id: "duet", name: "Duet", color: "#3f3a8c" },
  { id: "grokbot", name: "Grokbot", color: "#1f6f5b" },
  { id: "needs-human", name: "Needs human", color: "#9f3d2c" },
];

const checklist: ChecklistItem[] = [
  { id: "chk_hk1_a", issueId: "HK-1", title: "학부모 화면에서 숙제 1건 제출", done: false, position: 0 },
  { id: "chk_hk1_b", issueId: "HK-1", title: "결과를 개발 스레드에 공유", done: false, position: 1 },
  { id: "chk_hk2_a", issueId: "HK-2", title: "CEO 승인", done: false, position: 0 },
  { id: "chk_hk2_b", issueId: "HK-2", title: "카드 취소", done: false, position: 1 },
  { id: "chk_hk2_c", issueId: "HK-2", title: "운영 포털에서 완료 처리", done: false, position: 2 },
  { id: "chk_hk4_a", issueId: "HK-4", title: "확정 인원 시트 정리", done: true, position: 0 },
  { id: "chk_hk4_b", issueId: "HK-4", title: "신규 반 코드 확정", done: false, position: 1 },
  { id: "chk_hk4_c", issueId: "HK-4", title: "보류 학생 시간 확인 (이O윤, 최O담, 이O재)", done: false, position: 2 },
];

function docOf(id: string, title: string, icon: string, parentId: string | null, authorId: string, content: RichTextDoc, updated: string): Doc {
  const at = kstToIso(updated);
  return { id, title, icon, parentId, content, authorId, createdAt: at, updatedAt: at, notionPageId: null };
}

const documents: Doc[] = [
  docOf("doc-wiki", "Ark 팀 위키", "📘", null, "haru", rich(
    heading(1, "Ark Desk에 오신 걸 환영해요"),
    paragraph("이 위키는 회의록, SOP, 개발 메모를 모아 두는 곳이에요. 이슈에 문서를 연결하면 보드와 글이 한 흐름으로 남아요."),
    heading(2, "적지 않는 것"),
    bullets(["학생·학부모 이름 전체. 필요하면 이O재처럼 가려요.", "전화번호, 이메일, 계좌, 금액, 토큰.", "카드 번호나 인증 값."]),
    paragraph("운영 숫자는 내부 시트에만 두고, 여기에는 할 일과 결정만 남겨요."),
  ), "2026-12-01 09:10"),
  docOf("doc-ops", "운영 가이드", "🧭", "doc-wiki", "haru", rich(
    heading(1, "운영 가이드"),
    paragraph("학부모 CS, 주문, 반 배정, 공지의 기준이에요. 세부 절차는 하위 SOP에 있어요."),
    bullets(["답변이 필요한 질문은 이슈로 만들고 Needs human 라벨을 붙여요.", "마감이 있는 일은 Due를 꼭 넣어요.", "금액이 움직이는 일은 Richard 승인 전에 실행하지 않아요."]),
  ), "2026-12-01 09:20"),
  docOf("doc-refund", "환불 처리 SOP", "📋", "doc-ops", "haru", rich(
    heading(1, "환불"),
    paragraph("계산과 승인까지는 제품이 도와요. 그 다음 수동 단계는 사람이 확인해요."),
    heading(2, "순서"),
    tasks([
      { text: "이슈에서 계산·승인 상태를 확인한다", checked: true },
      { text: "CEO 승인을 받는다" },
      { text: "카드사 관리자에서 취소한다" },
      { text: "운영 포털에서 완료 처리한다" },
    ]),
    paragraph("금액, 승인 번호, 계좌는 이 문서에 붙이지 않아요. 필요한 값은 각 시스템의 화면에서만 확인해요."),
  ), "2026-12-01 11:20"),
  docOf("doc-placement", "반 배정 SOP", "🎯", "doc-ops", "haru", rich(
    heading(1, "12월 반 배정"),
    paragraph("개강 전에 확정 인원, 신규 반, 보류 시간을 나눠 봐요."),
    bullets(["이름은 이니셜로만 적어요. 예: 이O재.", "보류는 이유와 다음 확인 날짜를 이슈 체크리스트에 남겨요.", "확정되면 교육 공지 이슈를 만들어요."]),
  ), "2026-12-01 10:40"),
  docOf("doc-cs", "학부모 CS", "💬", "doc-ops", "sophia", rich(
    heading(1, "응대"),
    paragraph("문의는 이슈로 남기고, 답은 댓글로 남겨요. 개인 연락처는 적지 않아요."),
    heading(2, "자주 오는 유형"),
    bullets(["잔여 횟수", "반 변경", "결제 확인", "숙제 제출"]),
    paragraph("제품 버그로 보이면 Dev 라벨과 재현 단계를 붙여 Wariya에게 넘겨요."),
  ), "2026-11-28 15:00"),
  docOf("doc-dev", "개발 가이드", "🛠️", "doc-wiki", "wariya", rich(
    heading(1, "개발"),
    paragraph("이슈는 작게 유지하고, In Review로 넘기기 전에 확인한 사실을 댓글에 남겨요."),
    bullets(["상태 추정(inferred) 티켓은 알림만 보고 상태를 적은 것이에요. 확인하면 추정을 지워요.", "에이전트 작업은 에이전트 보드 규칙을 따라요."]),
  ), "2026-11-30 19:40"),
  docOf("doc-release", "배포와 점검", "🚀", "doc-dev", "wariya", rich(
    heading(1, "배포 뒤 점검"),
    tasks([
      { text: "결제 한 번만 처리되는지", checked: true },
      { text: "출석 차감 오류 0건", checked: true },
      { text: "알림 발송", checked: true },
      { text: "환불 수동 단계" },
    ]),
    paragraph("자격 증명과 키는 이 페이지에 적지 않아요."),
  ), "2026-12-01 11:30"),
  docOf("doc-standup", "2026-12-01 스탠드업", "🗣️", null, "haru", rich(
    heading(1, "12월 1일"),
    paragraph("참석: Haru, Richard, Wariya, Sophia"),
    heading(2, "결정"),
    bullets(["숙제 제출은 오늘 Haru가 한 건 확인한다.", "환불 마지막 단계는 CEO 승인 전으로 둔다.", "개강은 12/7."]),
    heading(2, "이어서"),
    paragraph("연결된 이슈에서 상태만 업데이트해요. 새 논의는 댓글로 남겨요."),
  ), "2026-12-01 12:40"),
  docOf("doc-agents", "에이전트 작업 규칙", "🤖", "doc-wiki", "richard", rich(
    heading(1, "Duet · Grokbot"),
    paragraph("에이전트는 이슈를 맡고, 진행을 남기고, 사람에게 묻거나, 검토로 넘기거나, 반납해요."),
    bullets(["📌 맡으면 In Progress.", "❓ 질문은 보기를 남기고 사람 확인으로 둔다.", "✅ 끝나면 In Review.", "↩️ 반납하면 담당자와 인계 메모를 남긴다.", "진행 중인데 24시간이 지나면 방치로 표시한다."]),
  ), "2026-11-26 11:40"),
];

const bugBody: IssueTemplateBody = {
  description: "무엇을 하다가\n\n기대\n\n실제\n\n",
  teamId: "dev",
  priority: "high",
  checklist: ["재현 확인", "원인", "수정", "다시 확인"],
  labelIds: ["dev"],
};
const opsBody: IssueTemplateBody = {
  description: "누가, 무엇을, 언제까지.\n개인정보와 금액은 적지 않아요.\n",
  teamId: "ops",
  priority: "medium",
  checklist: ["요청 확인", "처리", "공유"],
  labelIds: ["operations"],
};
const agentBody: IssueTemplateBody = {
  description: "에이전트가 맡기 → 진행 → 질문 또는 검토 → 반납.\n",
  teamId: "dev",
  priority: "low",
  checklist: ["맡기", "결과 링크", "검토 또는 반납"],
  labelIds: ["duet"],
};

const templates: Template[] = [
  { id: "tpl-meet", name: "회의록", kind: "doc", description: "참석, 결정, 할 일.", title: "회의록", content: rich(heading(1, "회의"), paragraph("참석: "), heading(2, "결정"), bullets([" "]), heading(2, "할 일"), tasks([{ text: "이슈로 만들기" }])) },
  { id: "tpl-sop", name: "SOP", kind: "doc", description: "목적, 순서, 하지 말 것.", title: "SOP", content: rich(heading(1, "목적"), paragraph(""), heading(2, "순서"), tasks([{ text: "첫 단계" }]), heading(2, "적지 않는 것"), bullets(["금액, 계좌, 연락처, 토큰"])) },
  { id: "tpl-wiki", name: "위키", kind: "doc", description: "팀이 나중에 찾는 설명.", title: "새 문서", content: rich(heading(1, "개요"), paragraph(""), heading(2, "참고"), bullets(["관련 이슈를 연결해요."])) },
  { id: "tpl-retro", name: "회고", kind: "doc", description: "사이클을 닫을 때.", title: "회고", content: rich(heading(1, "잘한 점"), bullets([" "]), heading(2, "다음으로"), bullets([" "])) },
  { id: "tpl-bug", name: "버그", kind: "issue", description: "재현과 기대 동작.", title: "", content: bugBody },
  { id: "tpl-ops", name: "운영 요청", kind: "issue", description: "CS, 주문, 배정.", title: "", content: opsBody },
  { id: "tpl-agent", name: "에이전트 작업", kind: "issue", description: "맡기부터 반납까지.", title: "", content: agentBody },
];

const goals: Goal[] = [
  { id: "g-term", title: "12월, 수업이 끊기지 않게", description: "개강, 운영, 제품이 한 목표로 정렬돼요.", level: "company", parentId: null, ownerId: "richard", teamId: null, due: "2026-12-21" },
  { id: "g-ops", title: "운영이 개강과 자금 일정을 맞춘다", description: "반 배정과 월간 자금 체크를 기한 안에 닫아요. 금액은 적지 않아요.", level: "person", parentId: "g-term", ownerId: "haru", teamId: "ops", due: "2026-12-15" },
  { id: "g-ceo", title: "승인과 결제가 밀리지 않는다", description: "돈이 움직이는 일은 CEO 승인 전에 실행하지 않아요.", level: "person", parentId: "g-term", ownerId: "richard", teamId: "fin", due: "2026-12-15" },
  { id: "g-cs", title: "학부모 문의가 당일에 닫힌다", description: "채널톡으로 온 문의는 이슈로 남기고 당일에 답해요. 연락처는 적지 않아요.", level: "person", parentId: "g-term", ownerId: "sophia", teamId: "ops", due: "2026-12-21" },
  { id: "g-edu", title: "커리큘럼이 한 버전으로 맞다", description: "프로그램별 월간 양식과 방학 안내를 맞춰요.", level: "person", parentId: "g-term", ownerId: "curriculum", teamId: "edu", due: "2026-12-14" },
  { id: "g-mentor", title: "멘토 운영이 방학 전에 정리된다", description: "강사 상태와 멘토 운영 체크를 닫아요. 급여 금액은 적지 않아요.", level: "person", parentId: "g-term", ownerId: "mentor", teamId: "edu", due: "2026-12-15" },
  { id: "g-dev", title: "개강에 필요한 제품이 안정된다", description: "결제, 출석 차감, 학부모 화면이 개강 전에 확인돼요.", level: "team", parentId: "g-term", ownerId: "wariya", teamId: "dev", due: "2026-12-07" },
];

const keyResults: KeyResult[] = [
  { id: "kr-placement", goalId: "g-ops", title: "12월 반 배정 확정", ownerId: "haru", unit: "%", start: 0, current: 70, target: 100, due: "2026-12-07", status: "on_track", statusLock: true, createdAt: kstToIso("2026-09-01"), notionPageId: null },
  { id: "kr-money", goalId: "g-ops", title: "월간 자금 일정 체크", ownerId: "haru", unit: "건", start: 0, current: 1, target: 4, due: "2026-12-15", status: "at_risk", statusLock: true, createdAt: kstToIso("2026-11-01"), notionPageId: null },
  { id: "kr-approvals", goalId: "g-ceo", title: "승인 완료", ownerId: "richard", unit: "건", start: 0, current: 2, target: 4, due: "2026-12-15", status: "on_track", statusLock: true, createdAt: kstToIso("2026-11-01"), notionPageId: null },
  { id: "kr-cs", goalId: "g-cs", title: "학부모 문의 당일 응답", ownerId: "sophia", unit: "%", start: 0, current: 80, target: 100, due: "2026-12-21", status: "on_track", statusLock: true, createdAt: kstToIso("2026-10-01"), notionPageId: null },
  { id: "kr-curriculum", goalId: "g-edu", title: "월간 양식과 방학 안내", ownerId: "curriculum", unit: "건", start: 0, current: 1, target: 3, due: "2026-12-14", status: "at_risk", statusLock: true, createdAt: kstToIso("2026-11-01"), notionPageId: null },
  { id: "kr-mentor", goalId: "g-mentor", title: "멘토 운영 체크", ownerId: "mentor", unit: "건", start: 0, current: 1, target: 3, due: "2026-12-15", status: "at_risk", statusLock: true, createdAt: kstToIso("2026-11-01"), notionPageId: null },
  { id: "kr-product", goalId: "g-dev", title: "개강 필수 제품 완료", ownerId: "wariya", unit: "건", start: 0, current: 4, target: 8, due: "2026-12-07", status: "on_track", statusLock: true, createdAt: kstToIso("2026-09-01"), notionPageId: null },
];

const reading = (id: string, keyResultId: string, actorId: string, period: string, value: number, comment: string): CheckIn => ({
  id, keyResultId, actorId, value, comment, period, issueId: null, notionPageId: null, createdAt: kstToIso(`${period}-01 09:00`),
});

const checkIns: CheckIn[] = [
  reading("ci-place-9", "kr-placement", "haru", "2026-09", 20, "개강 전 초안."),
  reading("ci-place-10", "kr-placement", "haru", "2026-10", 40, "희망 시간 수집."),
  reading("ci-place-11", "kr-placement", "haru", "2026-11", 55, "반 초안."),
  { id: "ci-place", keyResultId: "kr-placement", actorId: "haru", value: 70, period: "2026-12", notionPageId: null, comment: "확정 인원 시트를 맞춰 70%로 봤어요. 보류 시간은 아직이에요.", createdAt: kstToIso("2026-12-01 10:30"), issueId: null },
  reading("ci-money-11", "kr-money", "haru", "2026-11", 4, "지난달 일정 4건을 닫았어요."),
  { id: "ci-money", keyResultId: "kr-money", actorId: "haru", value: 1, period: "2026-12", notionPageId: null, comment: "이번 달 체크 4건 중 1건을 시작했어요. 금액은 여기에 적지 않아요.", createdAt: kstToIso("2026-12-01 09:10"), issueId: null },
  reading("ci-product-9", "kr-product", "wariya", "2026-09", 1, "결제 흐름 초안."),
  reading("ci-product-10", "kr-product", "wariya", "2026-10", 2, "포털 껍데기."),
  reading("ci-product-11", "kr-product", "wariya", "2026-11", 3, "출석 차감 준비."),
  { id: "ci-product", keyResultId: "kr-product", actorId: "wariya", value: 4, period: "2026-12", notionPageId: null, comment: "결제와 출석 차감은 확인됐어요. 남은 건은 연결된 이슈에 있어요.", createdAt: kstToIso("2026-12-01 11:16"), issueId: null },
  reading("ci-cs-10", "kr-cs", "sophia", "2026-10", 60, "응답 기준을 문서로 남겼어요."),
  reading("ci-cs-11", "kr-cs", "sophia", "2026-11", 72, "채널톡 문의를 이슈로 옮기기 시작."),
  { id: "ci-cs", keyResultId: "kr-cs", actorId: "sophia", value: 80, period: "2026-12", notionPageId: null, comment: "채널톡 문의는 이슈로 옮기고, 당일 응답률을 80%로 봤어요.", createdAt: kstToIso("2026-11-30 18:00"), issueId: null },
];

const properties: PropertyDef[] = [
  { id: "prop-impact", name: "영향 범위", propType: "select", options: ["없음", "일부", "넓음"] },
  { id: "prop-hours", name: "예상 시간", propType: "number", options: [] },
];

export function createSeed(): Workspace {
  const built = buildIssues();
  return {
    updatedAt: SEED_AT,
    counter: 2000,
    people,
    teams,
    projects,
    cycles,
    labels,
    issues: built.issues,
    comments: built.comments,
    activities: built.activities,
    checklist,
    documents,
    links: [
      { docId: "doc-standup", issueId: "HK-1" },
      { docId: "doc-standup", issueId: "ARK-112" },
      { docId: "doc-refund", issueId: "ARK-112" },
      { docId: "doc-refund", issueId: "HK-2" },
      { docId: "doc-placement", issueId: "HK-4" },
      { docId: "doc-agents", issueId: "ARK-1104" },
      { docId: "doc-release", issueId: "ARK-107" },
    ],
    templates,
    properties,
    propertyValues: [
      { propertyId: "prop-impact", entityId: "ARK-112", value: "넓음" },
      { propertyId: "prop-impact", entityId: "ARK-149", value: "넓음" },
      { propertyId: "prop-impact", entityId: "ARK-127", value: "일부" },
      { propertyId: "prop-impact", entityId: "HK-1", value: "일부" },
      { propertyId: "prop-hours", entityId: "ARK-112", value: "5" },
      { propertyId: "prop-hours", entityId: "HK-4", value: "3" },
      { propertyId: "prop-hours", entityId: "HK-8", value: "2" },
    ],
    views: [
      { id: "view-cycle", name: "이번 사이클", params: "view=board&cycle=c12&hide=1" },
      { id: "view-dev", name: "개발 진행", params: "view=list&team=dev&status=in_progress" },
      { id: "view-open", name: "열린 보드", params: "view=board&hide=1" },
    ],
    integration: { issuesDatabaseId: null, docsParentPageId: null, kpisDatabaseId: null, kpiReadingsDatabaseId: null },
    goals,
    keyResults,
    checkIns,
  };
}

export function normalize(input: Workspace): Workspace {
  const seed = createSeed();
  const seedIssue = new Map(seed.issues.map((issue) => [issue.id, issue]));
  const people = (input.people?.length ? input.people : seed.people).map((person) => {
    const seeded = seed.people.find((item) => item.id === person.id);
    return { ...seeded, ...person, focus: person.focus || seeded?.focus || person.role };
  });
  const known = new Set(people.map((person) => person.id));
  for (const person of seed.people) if (!known.has(person.id)) people.push(person);
  const goals = input.goals?.length ? input.goals : seed.goals;
  return {
    updatedAt: input.updatedAt || seed.updatedAt,
    counter: typeof input.counter === "number" ? input.counter : seed.counter,
    people,
    teams: input.teams?.length ? input.teams : seed.teams,
    projects: input.projects ?? [],
    cycles: input.cycles ?? [],
    labels: input.labels?.length ? input.labels : seed.labels,
    issues: (input.issues ?? []).map((issue) => {
      const seeded = seedIssue.get(issue.id);
      return {
        ...issue,
        keyResultId: issue.keyResultId !== undefined ? issue.keyResultId : seeded?.keyResultId ?? null,
        kpiContribution: issue.kpiContribution !== undefined ? issue.kpiContribution : seeded?.kpiContribution ?? null,
        kpiApplied: issue.kpiApplied ?? seeded?.kpiApplied ?? false,
      };
    }),
    comments: input.comments ?? [],
    activities: input.activities ?? [],
    checklist: input.checklist ?? [],
    documents: input.documents ?? [],
    links: input.links ?? [],
    templates: input.templates?.length ? input.templates : seed.templates,
    properties: input.properties ?? [],
    propertyValues: input.propertyValues ?? [],
    views: input.views ?? [],
    integration: {
      issuesDatabaseId: input.integration?.issuesDatabaseId ?? null,
      docsParentPageId: input.integration?.docsParentPageId ?? null,
      kpisDatabaseId: input.integration?.kpisDatabaseId ?? null,
      kpiReadingsDatabaseId: input.integration?.kpiReadingsDatabaseId ?? null,
    },
    goals,
    keyResults: input.keyResults?.length ? input.keyResults : seed.keyResults,
    checkIns: input.checkIns ?? (goals === seed.goals ? seed.checkIns : []),
  };
}
