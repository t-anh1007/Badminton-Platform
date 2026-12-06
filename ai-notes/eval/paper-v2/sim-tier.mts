// Xếp mức bằng code production (mapColumns + buildDraft) cho kết quả của một model,
// với tín hiệu trùng ảnh THẬT: SHA-256 trên byte gốc + dHash 64-bit (ngưỡng Hamming production),
// so với ảnh đã gửi ở HỒ SƠ KHÁC (mỗi trận = một hồ sơ, như resultOcr.duplicates()).
// Kèm phép thử cài lại ảnh: mỗi ảnh được biến đổi (nén lại, thu nhỏ, cắt mép) rồi gửi như hồ sơ mới.
// Chạy: npx tsx ai-notes/eval/paper-v2/sim-tier.mts <res.json> <out.json>
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { buildDraft, mapColumns } from '../../../services/matchmaking-service/src/domain/confidence.js';
import { dhash64, hamming, NEAR_DUPLICATE_MAX_HAMMING } from '../../../services/matchmaking-service/src/domain/evidenceSignals.js';

const [resPath, outPath] = process.argv.slice(2);
const base = 'ai-notes/eval/samples-internet/';
const pathOf = (f: string) => (existsSync(base + f) ? base + f : existsSync(base + 'multi/' + f) ? base + 'multi/' + f : base + 'roboflow80/' + f);
const MATCH: Record<string, string> = JSON.parse(readFileSync('ai-notes/eval/paper-v2/match-id.json', 'utf8'));
const maps = { ...JSON.parse(readFileSync('ai-notes/eval/map-real.json', 'utf8')), ...JSON.parse(readFileSync('ai-notes/eval/map-rf80.json', 'utf8')), ...JSON.parse(readFileSync('ai-notes/eval/paper-v2/map-multi.json', 'utf8')) };
const res: any[] = JSON.parse(readFileSync(resPath!, 'utf8'));

// 1. chữ ký ảnh gốc
const sig: Record<string, { sha: string; dh: string }> = {};
for (const r of res) {
  const bytes = readFileSync(pathOf(r.file));
  sig[r.file] = { sha: createHash('sha256').update(bytes).digest('hex'), dh: await dhash64(bytes) };
}
// 2. trùng so với hồ sơ khác (ảnh gửi trước, khác trận)
const seen: { file: string; sha: string; dh: string }[] = [];
const dup: Record<string, { exact: boolean; near: boolean }> = {};
for (const r of res) {
  const s = sig[r.file]!; const other = seen.filter((x) => MATCH[x.file] !== MATCH[r.file]);
  const exact = other.some((x) => x.sha === s.sha);
  dup[r.file] = { exact, near: !exact && other.some((x) => hamming(x.dh, s.dh) <= NEAR_DUPLICATE_MAX_HAMMING) };
  seen.push({ file: r.file, ...s });
}
// 3. xếp mức production
const out: Record<string, unknown> = {};
for (const r of res) {
  const m = maps[r.file]; const teams = { A: [m.doi_A], B: [m.doi_B] };
  const conf = r.minConf ?? 0; const now = new Date();
  const reading = r.sets ? { boards: r.boards ?? 1, isScreenshot: !!r.isScreenshot, columns: r.columns ?? { left: null, right: null }, unreadable: !!r.unreadable,
    sets: r.sets.map(([left, right]: number[]) => ({ index: null, left, right, confLeft: conf, confRight: conf })) } : null;
  const d = buildDraft(
    [{ uploadId: r.file, signals: { capturedAt: now, exactDuplicate: dup[r.file]!.exact, nearDuplicate: dup[r.file]!.near, isScreenshot: !!r.isScreenshot, multipleBoards: false }, reading }],
    { format: 'bo3', teams, match: { startAt: now, endAt: now }, cellThreshold: 0.9 },
  );
  out[r.file] = { sets: r.sets, conf: r.minConf, mapped: mapColumns(r.columns ?? { left: null, right: null }, teams), level: d.level, reasons: d.reasons, ...dup[r.file] };
}
// 4. phép thử cài lại ảnh: biến thể gửi như hồ sơ mới, so với toàn bộ 59 ảnh gốc
const variants: Record<string, (b: Buffer) => Promise<Buffer>> = {
  'resave-same-bytes': async (b) => b,
  'jpeg-q80': async (b) => sharp(b).jpeg({ quality: 80 }).toBuffer(),
  'resize-75%': async (b) => { const m = await sharp(b).metadata(); return sharp(b).resize(Math.round(m.width! * 0.75)).toBuffer(); },
  'crop-3%': async (b) => { const m = await sharp(b).metadata(); const dx = Math.round(m.width! * 0.03), dy = Math.round(m.height! * 0.03);
    return sharp(b).extract({ left: dx, top: dy, width: m.width! - 2 * dx, height: m.height! - 2 * dy }).toBuffer(); },
};
const plant: Record<string, { exact: number; near: number; missed: number }> = {};
for (const [name, fn] of Object.entries(variants)) {
  const c = { exact: 0, near: 0, missed: 0 };
  for (const r of res) {
    const b = await fn(readFileSync(pathOf(r.file)));
    const sha = createHash('sha256').update(b).digest('hex'); const dh = await dhash64(b);
    if (seen.some((x) => x.sha === sha)) c.exact++;
    else if (seen.some((x) => hamming(x.dh, dh) <= NEAR_DUPLICATE_MAX_HAMMING)) c.near++;
    else c.missed++;
  }
  plant[name] = c;
}
writeFileSync(outPath!, JSON.stringify({ images: out, planted: plant }, null, 1));
const lv = Object.values(out).reduce((c: any, v: any) => ((c[v.level] = (c[v.level] ?? 0) + 1), c), {});
console.log('levels', lv, 'dupFlags', Object.values(dup).filter((d) => d.exact || d.near).length, 'planted', JSON.stringify(plant));
