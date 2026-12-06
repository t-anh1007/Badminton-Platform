// Đo tầng 2 (phán quyết tạm) có RAG và không RAG trên cùng một mô hình, cùng bộ ca (cases.json).
// Dùng đúng hàm production: knowledgeQuery + searchKnowledge (truy hồi lai, RRF k=60, 6 đoạn) + proposeRuling.
// Chạy từ gốc repo (cần infra:up, đã ingest kho tri thức, có GROQ_API_KEY và GEMINI_API_KEY trong .env):
//   npx dotenv -e .env -- npx tsx ai-notes/eval/rag/run.ts [--conditions rag,norag] [--runs 1] [--only T2-01,T2-02]
// Kết quả ghi thêm vào ai-notes/eval/rag/results.jsonl (mỗi dòng một lượt gọi). Không ghi khóa API hay prompt đầy đủ.
import { appendFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  parseChain, parseRuling, runChain, RULING_JSON_SCHEMA, RULING_SYSTEM_PROMPT,
  type CallLog, type ChainLink, type RulingEvidence,
} from '@khoaluantn/ai';
import { knowledgeQuery } from '../../../services/matchmaking-service/src/domain/disputeRulingJob.js';
import { searchKnowledge } from '../../../services/matchmaking-service/src/domain/knowledge.js';
import { aiChainsFromEnv } from '../../../services/matchmaking-service/src/lib/aiClients.js';
import { prisma } from '../../../services/matchmaking-service/src/lib/prisma.js';

const DIR = fileURLToPath(new URL('.', import.meta.url));
const OUT = `${DIR}results.jsonl`;
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : fallback;
};
const CONDITIONS = arg('conditions', 'rag,norag').split(',');
const RUNS = Number(arg('runs', '1'));
const ONLY = arg('only', '') ? new Set(arg('only', '').split(',')) : null;
const TIMEOUT_MS = 90_000; // = AI_RULING_TIMEOUT_MS mặc định của production
const GAP_MS = { rag: 25_000, 'rag-rules': 25_000, norag: 10_000 } as Record<string, number>; // giữ dưới hạn mức token/phút của gói miễn phí

interface Case { id: string; group: 'clear' | 'ambiguous'; type: string; format: 'bo3' | 'bo5'; expected: string; evidence: RulingEvidence[] }
const cases = (JSON.parse(readFileSync(`${DIR}cases.json`, 'utf8')) as Case[]).filter((c) => !ONLY || ONLY.has(c.id));

// Cố định MỘT mô hình (mắt xích đầu của AI_RULING_CHAIN) cho mọi điều kiện, để so sánh chỉ khác ở RAG.
const LINK: ChainLink | undefined = parseChain(process.env.AI_RULING_CHAIN, process.env)[Number(arg('link', '0'))];
if (!LINK) throw new Error('Thiếu AI_RULING_CHAIN hoặc khóa API của mắt xích được chọn');

// Không RAG: cùng prompt production nhưng bỏ các dòng nói về đoạn luật/trích dẫn; không bắt buộc trích dẫn.
const NORAG_PROMPT = RULING_SYSTEM_PROMPT.split('\n')
  .filter((line) => !/rules\[\]|citations|đoạn luật|Ca mẫu và án lệ/.test(line))
  .concat('Không có đoạn luật nào được cung cấp; để citations là mảng rỗng.')
  .join('\n');
function parseNoRag(raw: unknown) {
  const r = raw as { outcome?: unknown; confidence?: unknown; reasons?: unknown; adminNotes?: unknown };
  if (!['TEAM_A_WIN', 'TEAM_B_WIN', 'NO_RESULT'].includes(r?.outcome as string)) throw new Error('outcome');
  if (typeof r.confidence !== 'number' || r.confidence < 0 || r.confidence > 1) throw new Error('confidence');
  if (!Array.isArray(r.reasons) || r.reasons.length === 0) throw new Error('reasons');
  return r as { outcome: string; confidence: number; reasons: Array<{ text: string; citations: string[] }>; adminNotes: string };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function callOnce(condition: string, c: Case) {
  let chunks: Array<{ id: string; text: string }> = [];
  let query = '';
  // rag: đúng production (luật + án lệ + ca mẫu). rag-rules: ablation chỉ truy hồi đoạn luật, bỏ ca mẫu.
  if (condition === 'rag' || condition === 'rag-rules') {
    query = knowledgeQuery(c.evidence);
    const kinds = condition === 'rag' ? ['rule', 'precedent', 'sample'] as const : ['rule'] as const;
    chunks = await searchKnowledge(query, { kinds: [...kinds] }, { ai: aiChainsFromEnv() });
  }
  const ids = new Set(chunks.map((chunk) => chunk.id));
  const isRag = condition.startsWith('rag');
  const user = JSON.stringify({ caseRef: c.id, format: c.format, evidence: c.evidence, ...(isRag && { rules: chunks }) });
  let lastRaw: unknown = null;
  let parseError: string | null = null;
  const parse = (raw: unknown) => {
    lastRaw = raw;
    try { return isRag ? parseRuling(raw, ids) : parseNoRag(raw); } catch (error) { parseError = (error as Error).message.slice(0, 120); throw error; }
  };
  for (let attempt = 1; attempt <= 6; attempt++) {
    const logs: CallLog[] = [];
    const result = await runChain([LINK!], {
      messages: [{ role: 'system', content: isRag ? RULING_SYSTEM_PROMPT : NORAG_PROMPT }, { role: 'user', content: user }],
      jsonSchema: { name: 'dispute_ruling', schema: RULING_JSON_SCHEMA },
      reasoningEffort: 'low',
    }, parse, { timeoutMs: TIMEOUT_MS, onCall: (log) => logs.push(log) });
    const log = logs.at(-1);
    const rateLimited = !result.value && ['HTTP_429', 'CIRCUIT_OPEN'].includes(log?.errorCode ?? '');
    if (rateLimited && attempt < 6) { await sleep(65_000); continue; }
    return {
      ok: Boolean(result.value), errorCode: result.value ? null : log?.errorCode ?? 'UNKNOWN', parseError: result.value ? null : parseError,
      ruling: result.value, invalidRaw: result.value ? null : lastRaw, attempts: attempt,
      latencyMs: log ? Math.round(log.latencyMs) : null, tokensIn: log?.tokensIn ?? null, tokensOut: log?.tokensOut ?? null,
      query, retrieved: chunks.map((chunk) => chunk.id),
    };
  }
  throw new Error('unreachable');
}

async function main() {
  const done = new Set(existsSync(OUT) ? readFileSync(OUT, 'utf8').split('\n').filter(Boolean)
    .map((line) => JSON.parse(line)).map((r) => `${r.condition}|${r.run}|${r.caseId}`) : []);
  console.log(`Mô hình: ${LINK!.provider}:${LINK!.model} · điều kiện ${CONDITIONS.join(',')} · ${RUNS} lượt · ${cases.length} ca`);
  for (let run = 1; run <= RUNS; run++) {
    for (const condition of CONDITIONS) {
      for (const c of cases) {
        if (done.has(`${condition}|${run}|${c.id}`)) continue; // chạy tiếp được nếu bị ngắt giữa chừng
        const r = await callOnce(condition, c);
        // Hết hạn mức sau 6 lần thử: dừng, KHÔNG ghi lượt này (không phải lỗi của mô hình); chạy lại sau sẽ làm tiếp.
        if (!r.ok && ['HTTP_429', 'CIRCUIT_OPEN'].includes(r.errorCode ?? '')) {
          console.log(`Dừng ở ${condition} #${run} ${c.id}: hết hạn mức của nhà cung cấp, chạy lại sau.`);
          return;
        }
        appendFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), condition, run, caseId: c.id, provider: LINK!.provider, model: LINK!.model, ...r }) + '\n');
        console.log(`${condition} #${run} ${c.id}: ${r.ok ? `${r.ruling!.outcome} conf=${r.ruling!.confidence}` : `LỖI ${r.errorCode} ${r.parseError ?? ''}`} (${r.latencyMs} ms)`);
        await sleep(GAP_MS[condition] ?? 15_000);
      }
    }
  }
}

main().finally(() => prisma.$disconnect());
