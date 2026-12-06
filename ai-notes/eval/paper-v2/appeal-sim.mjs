// Bản Node của appeal-sim.py (máy không có Python) + phân tích độ nhạy theo xác suất phản đối p,
// và so với baseline conf >= 0.95 khi cũng có cửa sổ phản đối.
// Chạy từ thư mục này: node appeal-sim.mjs
import { readFileSync } from 'node:fs';

const load = (p) => Object.fromEntries(readFileSync(p, 'utf8').split(/\r?\n/).filter((l) => l.trim())
  .map((l) => { const [f, s] = l.split('|'); return [f.trim(), s.split(';').map((x) => x.trim().split('-').map(Number))]; }));
const lead = (ss) => {
  ss = (ss ?? []).filter(([x, y]) => !(x === 0 && y === 0));
  if (!ss.length) return null;
  const a = ss.filter(([x, y]) => x > y).length, b = ss.filter(([x, y]) => y > x).length;
  if (a !== b) return a > b ? 'A' : 'B';
  const [x, y] = ss.at(-1); return x > y ? 'A' : y > x ? 'B' : 'hoa';
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const SETS = { 'B (59 anh)': ['graded-59-adjudicated.txt', ''], 'C (53 khung)': ['holdout-53.txt', '-h53'], 'D (18 tran)': ['multi-truth.txt', '-mm'] };
const PS = [1, 0.8, 0.5, 0];

for (const m of ['gemini', 'llama']) {
  const tot = { tier: [0, 0, 0], conf: [0, 0, 0] }; // [tu xac nhan, loi lot, chan duoc khi p=1]
  for (const [nm, [tf, suf]] of Object.entries(SETS)) {
    const T = load(tf); const t = JSON.parse(readFileSync(`tier-${m}${suf}.json`, 'utf8')).images;
    const pol = { tier: (v) => v.level === 'green', conf: (v) => v.sets && (v.conf ?? 0) >= 0.95 };
    const row = [];
    for (const [k, ok] of Object.entries(pol)) {
      const auto = Object.keys(t).filter((f) => ok(t[f]));
      const err = auto.filter((f) => !eq(t[f].sets, T[f]));
      const caught = err.filter((f) => lead(t[f].sets) !== lead(T[f]));
      tot[k][0] += auto.length; tot[k][1] += err.length; tot[k][2] += caught.length;
      row.push(`${k}: tu xn ${auto.length}, lot ${err.length}, chan ${caught.length}, con ${err.length - caught.length}`);
    }
    console.log(m.padEnd(6), nm.padEnd(12), row.join(' | '));
  }
  for (const [k, [n, e, c]] of Object.entries(tot)) {
    const cells = PS.map((p) => { const left = e - p * c; return `p=${p}: ${left.toFixed(1)}/${n} (${(100 * left / n).toFixed(1)}%)`; });
    console.log(`  TONG ${m} ${k.padEnd(4)} tu xn ${n}, lot ${e}, chan duoc (p=1) ${c} -> con lai ${cells.join('; ')}`);
  }
}
