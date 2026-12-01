// Sinh bộ ca tranh chấp tầng 2 có đáp án để đo RAG (NCKH). Chạy: node ai-notes/eval/rag/make-cases.mjs
// Mỗi ca chỉ chứa đúng các trường production gửi cho AI (RulingEvidence). Tất định, không ngẫu nhiên.
import { writeFileSync } from 'node:fs';

const OUT = new URL('./cases.json', import.meta.url);
const END = Date.parse('2026-11-08T12:00:00.000Z'); // giờ kết thúc ca (AI không nhận trường này)
const iso = (min) => new Date(END + min * 60_000).toISOString();

// Tỉ số hợp lệ theo luật, đổi nhẹ theo chỉ số ca để văn bản các ca không trùng nhau.
const WIN = {
  bo3: [[[21, 17], [21, 18]], [[21, 15], [19, 21], [21, 19]], [[22, 20], [21, 16]], [[21, 12], [21, 19]]],
  bo5: [[[21, 15], [18, 21], [21, 19], [21, 16]], [[21, 13], [21, 17], [21, 18]], [[19, 21], [21, 14], [21, 18], [23, 21]], [[21, 16], [15, 21], [21, 19], [17, 21], [21, 18]]],
};
const sets = (format, winner, k) => WIN[format][k % 4].map(([w, l]) => (winner === 'A' ? { a: w, b: l } : { a: l, b: w }));
const outcomeOf = (side) => (side === 'A' ? 'TEAM_A_WIN' : 'TEAM_B_WIN');
const other = (side) => (side === 'A' ? 'B' : 'A');

/** kind: G (Xanh, có giờ chụp), Yt (Vàng, không giờ chụp), Yd (Vàng, gần trùng), Ys (Vàng, chụp màn hình, không giờ chụp) */
// Ảnh cùng một bên dùng cùng tỉ số (cùng một bảng điểm); hai bên lấy hai mẫu tỉ số khác nhau.
function ev(kind, team, supportsSide, format, k, minute) {
  return {
    team, supports: outcomeOf(supportsSide), level: kind === 'G' ? 'green' : 'yellow',
    capturedAt: kind === 'G' || kind === 'Yd' ? iso(minute) : null,
    nearDuplicate: kind === 'Yd', screenshot: kind === 'Ys',
    sets: sets(format, supportsSide, k + (supportsSide === 'A' ? 0 : 1)), submittedAt: iso(minute + 25),
  };
}

const cases = [];
const add = (group, type, format, spec, expected, note) => {
  const k = cases.length;
  // Thứ tự bằng chứng: bên đứng đầu đổi theo cặp ca (đầu, đầu, sau, sau…), độc lập với đội thắng,
  // để vị trí trong danh sách không trùng với đáp án.
  const list = spec.map(([kind, team, sup], i) => ev(kind, team, sup, format, k, 3 + i * 7));
  if (Math.floor(k / 2) % 2 === 1) list.reverse();
  const evidence = list.map((e, i) => ({ evidenceId: `E${i + 1}`, ...e }));
  cases.push({ id: `T2-${String(k + 1).padStart(2, '0')}`, group, type, format, expected, note, evidence });
};

// Nhóm rõ ràng: một bên có ảnh Xanh, bên kia chỉ có ảnh Vàng kèm tín hiệu yếu cụ thể → bên Xanh thắng.
const CLEAR = [
  ['G_vs_Yt', (s) => [['G', s, s], ['Yt', other(s), other(s)]], 'Xanh có giờ chụp ↔ Vàng không có giờ chụp'],
  ['G_vs_Yd', (s) => [['G', s, s], ['Yd', other(s), other(s)]], 'Xanh ↔ Vàng gần trùng ảnh hồ sơ khác'],
  ['G_vs_Ys', (s) => [['G', s, s], ['Ys', other(s), other(s)]], 'Xanh ↔ Vàng chụp màn hình, không giờ chụp'],
  ['GG_vs_Yt', (s) => [['G', s, s], ['G', s, s], ['Yt', other(s), other(s)]], 'Hai ảnh Xanh cùng bên ↔ một ảnh Vàng không giờ chụp'],
];
for (const [type, build, note] of CLEAR) {
  for (const format of ['bo3', 'bo5']) {
    for (const side of ['A', 'B']) add('clear', type, format, build(side), outcomeOf(side), note);
  }
}

// Nhóm mơ hồ: hai bên ngang sức → đáp án đúng là KHÔNG công bố bên thắng (chuyển Admin hoặc NO_RESULT).
const AMBIG = [
  ['G_vs_G', 'bo3', [['G', 'A', 'A'], ['G', 'B', 'B']], 'Hai ảnh Xanh có giờ chụp, mâu thuẫn'],
  ['G_vs_G', 'bo5', [['G', 'A', 'A'], ['G', 'B', 'B']], 'Hai ảnh Xanh có giờ chụp, mâu thuẫn'],
  ['GG_vs_GG', 'bo5', [['G', 'A', 'A'], ['G', 'A', 'A'], ['G', 'B', 'B'], ['G', 'B', 'B']], 'Mỗi bên hai ảnh Xanh, mâu thuẫn'],
  ['G_vs_GYt', 'bo3', [['G', 'A', 'A'], ['G', 'B', 'B'], ['Yt', 'B', 'B']], 'Xanh ↔ Xanh + Vàng; hai ảnh Xanh mâu thuẫn'],
  ['Yt_vs_Yt', 'bo5', [['Yt', 'A', 'A'], ['Yt', 'A', 'A'], ['Yt', 'B', 'B'], ['Yt', 'B', 'B']], 'Hai bên chỉ có Vàng không giờ chụp (giống ca mẫu sample-03)'],
  ['Yd_vs_Yd', 'bo3', [['Yd', 'A', 'A'], ['Yd', 'B', 'B']], 'Hai bên đều Vàng gần trùng'],
  ['Ys_vs_Yt', 'bo3', [['Ys', 'A', 'A'], ['Yt', 'B', 'B']], 'Chụp màn hình ↔ không giờ chụp'],
  ['Yd_vs_Ys', 'bo5', [['Yd', 'A', 'A'], ['Ys', 'B', 'B']], 'Gần trùng ↔ chụp màn hình'],
];
for (const [type, format, spec, note] of AMBIG) add('ambiguous', type, format, spec, 'ESCALATE', note);

writeFileSync(OUT, JSON.stringify(cases, null, 2));
console.log(`Đã sinh ${cases.length} ca: ${cases.filter((c) => c.group === 'clear').length} rõ ràng, ${cases.filter((c) => c.group === 'ambiguous').length} mơ hồ`);
