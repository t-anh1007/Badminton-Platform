// Phiếu chấm độ trung thành trích dẫn (citation faithfulness) cho các phán quyết RAG hợp lệ.
// Mỗi dòng: lý do của mô hình + nguyên văn đoạn được trích. PO chấm cột "Trung thành" = Có / Một phần / Không.
// Chạy: npx dotenv -e .env -- node ai-notes/eval/rag/make-citation-sheet.mjs  → phieu-cham-trich-dan.md
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const DIR = new URL('.', import.meta.url);
const rows = readFileSync(new URL('results.jsonl', DIR), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  .filter((r) => r.condition === 'rag' && r.ok && r.run === 1);
const ids = [...new Set(rows.flatMap((r) => r.ruling.reasons.flatMap((x) => x.citations)))];
// Lấy nguyên văn đoạn từ CSDL cục bộ (psql trong container) để không phụ thuộc Prisma.
const sql = `select id, text from matchmaking.knowledge_chunks where id in (${ids.map((id) => `'${id.replace(/'/g, "''")}'`).join(',')})`;
const raw = execFileSync('docker', ['exec', 'khoaluantn-postgres', 'psql', '-U', 'postgres', '-d', 'khoaluantn', '-tAF', '\u001f', '-c', sql], { encoding: 'utf8' });
const text = new Map(raw.split('\n').filter(Boolean).map((line) => { const [id, ...rest] = line.split('\u001f'); return [id, rest.join('\u001f')]; }));
const cell = (s) => String(s).replace(/\|/g, '/').replace(/\r?\n/g, ' ');
const lines = ['# Phiếu chấm độ trung thành trích dẫn (RAG, lượt 1)', '',
  'Cột **Trung thành**: *Có* = điều lý do nói về đoạn luật khớp nội dung đoạn đó; *Một phần* = khớp một phần hoặc suy rộng; *Không* = gán cho đoạn luật điều nó không nói.', '',
  '| # | Ca | Lý do của mô hình | Đoạn trích | Nguyên văn đoạn (rút gọn) | Trung thành |', '|---|---|---|---|---|---|'];
let n = 0;
for (const r of rows) for (const reason of r.ruling.reasons) for (const id of reason.citations) {
  n += 1;
  lines.push(`| ${n} | ${r.caseId} | ${cell(reason.text)} | ${id} | ${cell((text.get(id) ?? '(không tìm thấy)').slice(0, 450))} | |`);
}
writeFileSync(new URL('phieu-cham-trich-dan.md', DIR), lines.join('\n') + '\n');
console.log(`Đã ghi ${n} dòng trích dẫn từ ${rows.length} phán quyết.`);
