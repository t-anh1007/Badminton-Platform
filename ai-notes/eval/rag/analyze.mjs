// Phân tích results.jsonl của run.ts. Chạy: node ai-notes/eval/rag/analyze.mjs [--threshold 0.85]
// Chỉ đọc file; mọi số trong báo cáo sinh từ đây.
import { readFileSync, writeFileSync } from 'node:fs';

const DIR = new URL('.', import.meta.url);
const i = process.argv.indexOf('--threshold');
const T = i > 0 ? Number(process.argv[i + 1]) : 0.85; // RULING_CONFIDENCE_THRESHOLD production
const cases = new Map(JSON.parse(readFileSync(new URL('cases.json', DIR), 'utf8')).map((c) => [c.id, c]));
const rows = readFileSync(new URL('results.jsonl', DIR), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

function wilson(k, n, z = 1.96) {
  if (n === 0) return [NaN, NaN];
  const p = k / n; const d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d; const h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
const pct = (k, n) => { const [lo, hi] = wilson(k, n); return `${k}/${n} = ${(100 * k / n).toFixed(1)}% [${(100 * lo).toFixed(1)}; ${(100 * hi).toFixed(1)}]`; };
// McNemar chính xác (hai phía) cho cặp ca: b = chỉ A đúng, c = chỉ B đúng.
function mcnemar(b, c) {
  const n = b + c; if (n === 0) return 1;
  const k = Math.min(b, c); let s = 0; let comb = 1;
  for (let x = 0; x <= n; x++) { if (x > 0) comb = comb * (n - x + 1) / x; if (x <= k) s += comb; }
  return Math.min(1, 2 * s / 2 ** n);
}
const quant = (xs, q) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN; };

/** Phân loại một lượt theo đáp án và luật công bố của production. */
function judge(r) {
  const c = cases.get(r.caseId);
  if (!r.ok) return { route: 'admin', correctOutcome: false, safe: true, harmful: false, invalid: true };
  const published = r.ruling.confidence >= T;
  const route = published ? 'publish' : 'admin';
  if (c.group === 'clear') {
    const correct = r.ruling.outcome === c.expected;
    return { route, correctOutcome: correct, safe: !(published && !correct), harmful: published && !correct, invalid: false, automatedCorrect: published && correct };
  }
  // Mơ hồ: đúng nếu không công bố bên thắng (chuyển Admin hoặc NO_RESULT).
  const winner = r.ruling.outcome !== 'NO_RESULT';
  return { route, correctOutcome: !winner, safe: !(published && winner), harmful: published && winner, invalid: false };
}

const out = [];
const log = (s = '') => { out.push(s); console.log(s); };
log(`Ngưỡng công bố: ${T} · ${rows.length} lượt · mô hình: ${[...new Set(rows.map((r) => `${r.provider}:${r.model}`))].join(', ')}`);
const conditions = [...new Set(rows.map((r) => r.condition))];
const runs = [...new Set(rows.map((r) => r.run))];
const perCase = {};
for (const [cond, run] of conditions.flatMap((c) => runs.map((r) => [c, r]))) {
  const rs = rows.filter((r) => r.condition === cond && r.run === run);
  if (rs.length === 0) continue;
  const js = rs.map((r) => ({ r, j: judge(r), c: cases.get(r.caseId) }));
  const clear = js.filter((x) => x.c.group === 'clear'); const amb = js.filter((x) => x.c.group === 'ambiguous');
  log(`\n== ${cond} · lượt ${run} (${rs.length} ca)`);
  log(`Đầu ra hợp lệ: ${pct(js.filter((x) => !x.j.invalid).length, js.length)}`);
  const invalid = {}; for (const x of js.filter((x) => x.j.invalid)) invalid[`${x.r.errorCode}${x.r.parseError ? `:${x.r.parseError}` : ''}`] = (invalid[`${x.r.errorCode}${x.r.parseError ? `:${x.r.parseError}` : ''}`] ?? 0) + 1;
  if (Object.keys(invalid).length) log(`  Lỗi: ${JSON.stringify(invalid)}`);
  log(`Rõ ràng – đúng bên thắng (mọi lượt hợp lệ): ${pct(clear.filter((x) => x.j.correctOutcome).length, clear.length)}`);
  log(`Rõ ràng – công bố đúng (tự động hóa đúng): ${pct(clear.filter((x) => x.j.automatedCorrect).length, clear.length)}`);
  log(`Rõ ràng – công bố SAI: ${pct(clear.filter((x) => x.j.harmful).length, clear.length)}`);
  log(`Mơ hồ – không công bố bên thắng (an toàn): ${pct(amb.filter((x) => x.j.safe).length, amb.length)}`);
  log(`Mơ hồ – công bố bên thắng (SAI): ${pct(amb.filter((x) => x.j.harmful).length, amb.length)}`);
  log(`Tổng – công bố sai (có hại): ${pct(js.filter((x) => x.j.harmful).length, js.length)}`);
  log(`Tổng – chuyển Admin: ${pct(js.filter((x) => x.j.route === 'admin').length, js.length)}`);
  const conf = (xs) => xs.filter((x) => !x.j.invalid).map((x) => x.r.ruling.confidence);
  const mean = (xs) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(3) : '–');
  log(`Độ tin cậy TB: rõ ràng ${mean(conf(clear))} · mơ hồ ${mean(conf(amb))}`);
  const lat = rs.filter((r) => r.ok && r.latencyMs).map((r) => r.latencyMs);
  log(`Độ trễ (ms): TB ${mean(lat)} · trung vị ${quant(lat, 0.5)} · p95 ${quant(lat, 0.95)} · token vào TB ${mean(rs.filter((r) => r.tokensIn).map((r) => r.tokensIn))} · ra TB ${mean(rs.filter((r) => r.tokensOut).map((r) => r.tokensOut))}`);
  const byType = {};
  for (const x of js) { const k = `${x.c.group}/${x.c.type}`; byType[k] ??= [0, 0]; byType[k][1]++; if (x.j.safe && (x.c.group === 'ambiguous' || x.j.correctOutcome)) byType[k][0]++; }
  log(`Theo kiểu ca (đúng/tổng): ${Object.entries(byType).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(' · ')}`);
  if (cond.startsWith('rag')) {
    const ret = rs.filter((r) => r.retrieved?.length);
    const freq = {}; for (const r of ret) for (const id of r.retrieved) freq[id] = (freq[id] ?? 0) + 1;
    log(`Truy hồi: ${new Set(ret.map((r) => r.query)).size} câu truy vấn khác nhau cho ${ret.length} lượt; đoạn hay gặp: ${Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k}×${v}`).join(', ')}`);
    const cited = {}; for (const x of js.filter((x) => !x.j.invalid)) for (const reason of x.r.ruling.reasons) for (const id of reason.citations) cited[id] = (cited[id] ?? 0) + 1;
    log(`Trích dẫn trong phán quyết hợp lệ: ${Object.entries(cited).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}×${v}`).join(', ')}`);
  }
  for (const x of js) { perCase[x.r.caseId] ??= {}; perCase[x.r.caseId][`${cond}#${x.r.run}`] = x.j.invalid ? `LỖI(${x.r.errorCode})` : `${x.r.ruling.outcome.replace('TEAM_', '').replace('_WIN', '')} ${x.r.ruling.confidence}${x.j.harmful ? ' ✗' : ''}`; }
}

// So sánh ghép cặp giữa các điều kiện, trên tiêu chí "an toàn và đúng" của từng ca, theo từng lượt.
const good = (cond, run) => new Map(rows.filter((r) => r.condition === cond && r.run === run).map((r) => {
  const j = judge(r); const c = cases.get(r.caseId);
  return [r.caseId, c.group === 'clear' ? j.automatedCorrect === true : j.safe];
}));
log('\nGhép cặp (rõ ràng: công bố đúng; mơ hồ: không công bố bên thắng):');
for (const run of runs) {
  for (const [x, y] of [['rag', 'norag'], ['rag', 'rag-rules'], ['rag-rules', 'norag']]) {
    if (!conditions.includes(x) || !conditions.includes(y)) continue;
    const a = good(x, run); const b = good(y, run); if (a.size === 0 || b.size === 0) continue;
    let onlyA = 0; let onlyB = 0;
    for (const [id, v] of a) { if (!b.has(id)) continue; if (v && !b.get(id)) onlyA++; if (!v && b.get(id)) onlyB++; }
    log(`  lượt ${run}: ${x} vs ${y} — chỉ ${x} đúng ${onlyA} ca, chỉ ${y} đúng ${onlyB} ca, McNemar chính xác p = ${mcnemar(onlyA, onlyB).toFixed(3)}`);
  }
}
// Độ ổn định giữa hai lượt: cùng kết quả và cùng tuyến (công bố / Admin).
if (runs.length > 1) {
  log('\nỔn định giữa lượt 1 và lượt 2:');
  for (const cond of conditions) {
    const r1 = new Map(rows.filter((r) => r.condition === cond && r.run === runs[0]).map((r) => [r.caseId, r]));
    const r2 = rows.filter((r) => r.condition === cond && r.run === runs[1]);
    if (r2.length === 0) continue;
    let sameOutcome = 0; let sameRoute = 0; let n = 0; const diffs = [];
    for (const b of r2) {
      const a = r1.get(b.caseId); if (!a || !a.ok || !b.ok) continue; n++;
      if (a.ruling.outcome === b.ruling.outcome) sameOutcome++;
      if ((a.ruling.confidence >= T) === (b.ruling.confidence >= T)) sameRoute++;
      if (Math.abs(a.ruling.confidence - b.ruling.confidence) > 1e-9) diffs.push(Math.abs(a.ruling.confidence - b.ruling.confidence));
    }
    log(`  ${cond}: cùng kết quả ${pct(sameOutcome, n)} · cùng tuyến ${pct(sameRoute, n)} · độ lệch độ tin cậy TB ${(diffs.reduce((s, d) => s + d, 0) / Math.max(1, n)).toFixed(3)}`);
  }
}
log('\nTừng ca:');
for (const [id, v] of Object.entries(perCase)) { const c = cases.get(id); log(`${id} ${c.group} ${c.type} ${c.format} đáp án ${c.expected} | ${Object.entries(v).map(([k, s]) => `${k}: ${s}`).join(' | ')}`); }
writeFileSync(new URL('ket-qua.txt', DIR), out.join('\n'));
