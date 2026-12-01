// Chạy MỘT model (không fallback) trên đúng 59 ảnh đã chấm, để hai model đọc cùng một tập ảnh.
// Chạy: npx dotenv -e .env -- npx tsx ai-notes/eval/paper-v2/run-model.mts <provider:model> <out.json>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseChain, readScoreImage, type CallLog } from '../../../packages/ai/src/index.js';
import { prepareImage } from '../../../services/matchmaking-service/src/domain/evidenceSignals.js';

const [link, outPath] = process.argv.slice(2);
const links = parseChain(link, process.env);
if (links.length !== 1) throw new Error('cần đúng 1 model');
const base = 'ai-notes/eval/samples-internet/';
const files = readFileSync(process.env.LIST ?? 'ai-notes/eval/graded-59.txt', 'utf8').trim().split(/\r?\n/).map((l) => l.split('|')[0]!.trim());
const prev: any[] = existsSync(outPath!) ? JSON.parse(readFileSync(outPath!, 'utf8')) : [];
const done = new Map(prev.filter((r) => r.model).map((r) => [r.file, r]));
const out: unknown[] = [];
for (const file of files) {
  if (done.has(file)) { out.push(done.get(file)); continue; }
  const path = existsSync(base + file) ? base + file : existsSync(base + 'multi/' + file) ? base + 'multi/' + file : base + 'roboflow80/' + file;
  const { aiJpegBase64 } = await prepareImage(readFileSync(path));
  const logs: CallLog[] = [];
  let result: Awaited<ReturnType<typeof readScoreImage>> = null;
  let error = '';
  try {
    result = await readScoreImage(links, { jpegBase64: aiJpegBase64, discipline: 'singles', format: 'bo3' }, { timeoutMs: 30_000, onCall: (l) => logs.push(l) });
  } catch (e) { error = e instanceof Error ? e.message : String(e); }
  const r = result?.reading;
  const confs = r ? r.sets.flatMap((s) => [s.confLeft, s.confRight]) : [];
  const row = {
    file, model: result ? `${result.link.provider}:${result.link.model}` : null,
    attempts: logs.map((l) => `${l.provider}:${l.ok ? 'ok' : l.errorCode ?? 'fail'}`),
    sets: r?.sets.map((s) => [s.left, s.right]) ?? null, minConf: confs.length ? Math.min(...confs) : null,
    isScreenshot: r?.isScreenshot ?? null, boards: r?.boards ?? null, unreadable: r?.unreadable ?? null, columns: r?.columns ?? null, error,
  };
  out.push(row);
  console.log(file, JSON.stringify(row.sets), row.minConf, row.attempts.join(','), row.error);
  writeFileSync(outPath!, JSON.stringify(out, null, 1));
}
writeFileSync(outPath!, JSON.stringify(out, null, 1));
