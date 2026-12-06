// Kiểm chức năng tín hiệu giờ chụp (EXIF) bằng hàm production: chèn DateTimeOriginal vào bản sao JPEG
// của 130 ảnh theo 5 kịch bản, đọc lại bằng readCapturedAt rồi xếp mức bằng classifyImage.
// Chạy: npx tsx ai-notes/eval/paper-v2/exif-test.mts
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { readCapturedAt } from '../../../services/matchmaking-service/src/domain/evidenceSignals.js';
import { classifyImage } from '../../../services/matchmaking-service/src/domain/confidence.js';

const base = 'ai-notes/eval/samples-internet/';
const pathOf = (f: string) => [base + f, base + 'multi/' + f, base + 'roboflow80/' + f].find(existsSync)!;
const list = (p: string) => readFileSync(p, 'utf8').trim().split(/\r?\n/).map((l) => l.split('|')[0]!.trim());
const files = [...list('ai-notes/eval/graded-59.txt'), ...list('ai-notes/eval/paper-v2/holdout-53.txt'), ...list('ai-notes/eval/paper-v2/multi-truth.txt')];
const start = new Date('2026-11-20T19:00:00+07:00'); const end = new Date('2026-11-20T20:30:00+07:00');
const fmt = (d: Date) => { const v = new Date(d.getTime() + 7 * 3600e3).toISOString(); return `${v.slice(0, 4)}:${v.slice(5, 7)}:${v.slice(8, 10)} ${v.slice(11, 19)}`; };
const scen: Record<string, { at: Date | null; expect: string }> = {
  'trong-tran (20:35)': { at: new Date(end.getTime() + 5 * 60e3), expect: 'none' },
  'truoc-gio-bat-dau 2h': { at: new Date(start.getTime() - 2 * 3600e3), expect: 'CAPTURED_BEFORE_START' },
  'sau-khi-ket-thuc 3h': { at: new Date(end.getTime() + 3 * 3600e3), expect: 'CAPTURED_LATE' },
  'bien-30-phut-truoc (18:35)': { at: new Date(start.getTime() - 25 * 60e3), expect: 'none' },
  'khong-co-EXIF': { at: null, expect: 'NO_CAPTURE_TIME' },
};
const out: Record<string, { ok: number; n: number; levels: Record<string, number> }> = {};
for (const [name, s] of Object.entries(scen)) {
  const r = { ok: 0, n: 0, levels: {} as Record<string, number> };
  for (const f of files) {
    let img = sharp(readFileSync(pathOf(f))).jpeg({ quality: 92 });
    if (s.at) img = img.withExif({ IFD2: { DateTimeOriginal: fmt(s.at), OffsetTimeOriginal: '+07:00' } } as never);
    const { capturedAt } = await readCapturedAt(await img.toBuffer());
    const c = classifyImage({ uploadId: f, signals: { capturedAt, exactDuplicate: false, nearDuplicate: false, isScreenshot: false, multipleBoards: false },
      reading: { boards: 1, isScreenshot: false, columns: { left: null, right: null }, unreadable: false, sets: [] } } as never, { startAt: start, endAt: end });
    const timeReasons = c.reasons.filter((x) => /CAPTURE/.test(x));
    r.n++; if ((timeReasons[0] ?? 'none') === s.expect) r.ok++;
    r.levels[c.level] = (r.levels[c.level] ?? 0) + 1;
  }
  out[name] = r; console.log(name, `${r.ok}/${r.n}`, JSON.stringify(r.levels));
}
writeFileSync('ai-notes/eval/paper-v2/exif-test.json', JSON.stringify(out, null, 1));
