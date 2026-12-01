// Dựng sơ đồ Sequence từ file DSL `.sd` ra file draw.io (.xml) theo template Sequence của PO (18/11/2026).
// Cách dùng: node scripts/sequence-diagram/render.mjs [--preview <thư mục>] <file.sd> [<file.sd> ...]
// Kết quả: <thư mục cha của dsl>/drawio/<tên>.xml — mở bằng draw.io (File → Open hoặc Arrange → Insert → Advanced).
// --preview: thêm ảnh PNG xem trước (Edge headless) để tự kiểm tra, không thuộc bản giao.
//
// DSL:
//   wrap 300                          (tùy chọn) bề rộng tối đa của nhãn trước khi xuống dòng
//   title UC09 - Đặt sân
//   actor|boundary|control|entity <ID> <Tên hiển thị>
//   banner <chữ>                      dải phân tách luồng (Basic Flow / A1 ...)
//   A -> B : nhãn                     call (A -> A là self message)
//   A --> B : nhãn                    reply
//   alt [điều kiện] / else [điều kiện] / end,   loop [điều kiện] / end
//   deactivate A B ...                đóng thanh kích hoạt (thanh tự mở khi có thông điệp chạm vào)
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const SW = 2; // độ dày nét theo file mẫu PO
const FONT = 'Times New Roman';

// Ước lượng bề rộng chữ Times New Roman.
function tw(text, size, bold = false) {
  let w = 0;
  for (const ch of text) {
    if (/[ ]/.test(ch)) w += 0.25;
    else if (/[.,:;'|!()[\]{}\/-]/.test(ch)) w += 0.33;
    else if (/[0-9]/.test(ch)) w += 0.5;
    else if (/[A-ZĐ"…]/.test(ch) || /[ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴMW]/.test(ch)) w += 0.68;
    else if (/[mw]/.test(ch)) w += 0.75;
    else w += 0.47;
  }
  return Math.ceil(w * size * 0.95 * (bold ? 1.07 : 1));
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const htmlVal = (s) => esc(esc(s)); // value html=1: HTML-escape rồi XML-escape (như file mẫu)
const htmlLines = (lines) => esc(lines.map(esc).join('<br>'));
let MAXW = 300; // nhãn thông điệp dài hơn thì tự xuống dòng (đổi bằng lệnh DSL `wrap <px>`)
function wrap(text) {
  const lines = []; let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? cur + ' ' + word : word;
    if (cur && tw(next, 13) > MAXW) { lines.push(cur); cur = word; } else cur = next;
  }
  lines.push(cur);
  return lines;
}
const lw = (lines) => Math.max(...lines.map((l) => tw(l, 13)));

function parse(src) {
  const d = { title: '', parts: [], items: [] };
  MAXW = 300;
  for (const raw of src.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    let m;
    if ((m = line.match(/^wrap\s+(\d+)$/))) MAXW = +m[1];
    else if ((m = line.match(/^title\s+(.+)$/))) d.title = m[1];
    else if ((m = line.match(/^(actor|boundary|control|entity)\s+(\S+)\s+(.+)$/))) d.parts.push({ kind: m[1], id: m[2], name: m[3] });
    else if ((m = line.match(/^banner\s+(.+)$/))) d.items.push({ t: 'banner', text: m[1] });
    else if ((m = line.match(/^(alt|loop|opt)\s+(.+)$/))) d.items.push({ t: 'open', kind: m[1], guard: m[2] });
    else if ((m = line.match(/^else\s+(.+)$/))) d.items.push({ t: 'else', guard: m[1] });
    else if (line === 'end') d.items.push({ t: 'end' });
    else if ((m = line.match(/^deactivate\s+(.+)$/))) d.items.push({ t: 'deact', ids: m[1].split(/\s+/) });
    else if ((m = line.match(/^(\S+)\s*(-->|->)\s*(\S+)\s*:\s*(.+)$/))) d.items.push({ t: 'msg', from: m[1], to: m[3], reply: m[2] === '-->', text: m[4], lines: wrap(m[4]) });
    else throw new Error(`Không hiểu dòng: ${line}`);
  }
  return d;
}

function build(d) {
  const P = d.parts;
  const idx = Object.fromEntries(P.map((p, i) => [p.id, i]));
  for (const it of d.items) {
    if (it.t === 'msg') for (const k of [it.from, it.to]) if (!(k in idx)) throw new Error(`Không có đối tượng ${k}`);
  }
  // ---- Bề ngang: khoảng cách giữa các đường đời đủ chứa nhãn thông điệp.
  const nameW = P.map((p) => tw(p.name, 15, true));
  const gap = P.slice(1).map((_, i) => Math.max(150, (nameW[i] + nameW[i + 1]) / 2 + 30));
  const spans = d.items.filter((it) => it.t === 'msg' && it.from !== it.to)
    .map((it) => { const a = idx[it.from], b = idx[it.to]; return { a: Math.min(a, b), b: Math.max(a, b), w: lw(it.lines) + 30 }; })
    .sort((x, y) => (x.b - x.a) - (y.b - y.a));
  for (let pass = 0; pass < 3; pass++) {
    for (const s of spans) {
      let have = 0;
      for (let i = s.a; i < s.b; i++) have += gap[i];
      if (have < s.w) { const add = (s.w - have) / (s.b - s.a); for (let i = s.a; i < s.b; i++) gap[i] += add; }
    }
  }
  const X = [0];
  gap.forEach((g, i) => X.push(Math.round(X[i] + g)));

  // ---- Bề dọc + sự kiện.
  const sd = { x: 20, y: 20 };
  const iconTop = sd.y + 40, iconBottom = iconTop + 48;
  let y = iconBottom + 34; // chừa chỗ cho tên đối tượng
  const msgs = [], banners = [], frames = [], bars = [];
  const active = {};
  const stack = [];
  const touch = (p, yy) => {
    if (!active[p]) active[p] = { p, y0: yy - 8, y1: yy };
    else active[p].y1 = Math.max(active[p].y1, yy);
    for (const f of stack) f.ps.add(p);
  };
  const close = (p) => { if (active[p]) { bars.push({ ...active[p], y1: active[p].y1 + 8 }); delete active[p]; } };
  for (const it of d.items) {
    if (it.t === 'banner') {
      for (const p of Object.keys(active)) close(+p);
      y += 16; banners.push({ text: it.text, y }); y += 28 + 12;
    } else if (it.t === 'open') {
      const f = { kind: it.kind, top: y + 6, guards: [{ text: it.guard }], divs: [], ps: new Set(), selfR: 0, kids: [], depth: stack.length };
      if (stack.length) stack[stack.length - 1].kids.push(f);
      frames.push(f); stack.push(f); y = f.top + 26;
    } else if (it.t === 'else') {
      const f = stack[stack.length - 1];
      const dy = y + 6; f.divs.push(dy); f.guards.push({ text: it.guard, y: dy }); y = dy + 24;
    } else if (it.t === 'end') {
      const f = stack.pop(); f.bottom = y + 8; y = f.bottom + 4;
    } else if (it.t === 'deact') {
      for (const k of it.ids) close(idx[k]);
    } else if (it.t === 'msg') {
      const a = idx[it.from], b = idx[it.to];
      if (a === b) {
        y += 24; const m = { a, b, y, y2: y + Math.max(24, 15 * it.lines.length + 8), lines: it.lines, self: true };
        touch(a, y); touch(a, m.y2); msgs.push(m); y = m.y2 + 6;
        const r = X[a] + 5 + 40 + 8 + lw(it.lines);
        for (const f of stack) f.selfR = Math.max(f.selfR, r);
      } else {
        y += 26 + 15 * (it.lines.length - 1); const m = { a, b, y, lines: it.lines, reply: it.reply };
        touch(a, y); touch(b, y); msgs.push(m); y += 6;
      }
    }
  }
  for (const p of Object.keys(active)) close(+p);
  if (stack.length) throw new Error('Thiếu "end" cho alt/loop');
  const bottom = y + 24;

  // ---- Khung alt/loop: ngoài bao trong, lề 12px mỗi tầng.
  const fx = (f) => {
    for (const k of f.kids) fx(k);
    const ps = [...f.ps];
    // Góc ngũ giác nằm bên trái đường đời ngoài cùng, chữ điều kiện bắt đầu bên phải đường đời đó.
    const minX = Math.min(...ps.map((p) => X[p]));
    let L = minX - 58, R = Math.max(...ps.map((p) => X[p])) + 22;
    for (const k of f.kids) { L = Math.min(L, k.L - 12); R = Math.max(R, k.R + 12); }
    R = Math.max(R, f.selfR + 30);
    const head = (f.kind === 'loop' ? 50 : 45) + 10;
    f.gdx = Math.max(head, minX + 12 - L); // lệch của chữ điều kiện so với mép trái khung
    f.guards.forEach((g) => { g.w = tw(g.text, 13, true) + 12; R = Math.max(R, L + f.gdx + g.w + 8); });
    f.L = L; f.R = R;
  };
  frames.filter((f) => f.depth === 0).forEach(fx);
  // Dịch ngang để mọi thứ nằm trong khung sd.
  const minL = Math.min(-Math.max(...nameW) / 2, ...frames.map((f) => f.L));
  const shift = sd.x + 14 - minL;
  for (let i = 0; i < X.length; i++) X[i] = Math.round(X[i] + shift);
  for (const f of frames) { f.L = Math.round(f.L + shift); f.R = Math.round(f.R + shift); }
  const maxR = Math.max(X[X.length - 1] + nameW[nameW.length - 1] / 2, ...frames.map((f) => f.R),
    ...msgs.filter((m) => m.self).map((m) => X[m.a] + 5 + 40 + 8 + lw(m.lines)));
  sd.w = Math.round(maxR + 14 - sd.x);
  sd.h = bottom - sd.y;
  return { d, P, X, sd, iconTop, msgs, banners, frames, bars, bottom };
}

const SHAPE = {
  actor: { w: 26, h: 48, ex: 0.5, s: 'shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;' },
  boundary: { w: 48, h: 40, ex: 0.625, s: 'shape=umlBoundary;html=1;verticalLabelPosition=bottom;verticalAlign=top;' },
  control: { w: 42, h: 46, ex: 0.5, s: 'shape=umlControl;html=1;verticalLabelPosition=bottom;verticalAlign=top;' },
  entity: { w: 42, h: 42, ex: 0.5, s: 'shape=umlEntity;html=1;verticalLabelPosition=bottom;verticalAlign=top;' },
};
const PSTYLE = `fillColor=#7ACFF5;strokeColor=#1B1B1B;strokeWidth=${SW};fontFamily=${FONT};fontSize=15;fontStyle=1;fontColor=#111111;`;
const FRAME = (w) => `shape=umlFrame;whiteSpace=wrap;html=1;width=${w};height=24;boundedLbl=1;verticalAlign=middle;align=center;fillColor=none;strokeWidth=${SW};fontFamily=${FONT};fontSize=13;strokeColor=#1B1B1B;noLabel=0;portConstraintRotation=0;snapToPoint=0;allowArrows=1;connectable=1;recursiveResize=1;expand=1;collapsible=0;dropTarget=0;container=0;fixDash=0;editIcon=0;moveIcon=0;connectIcon=0;`;
const GUARD = `text;html=1;align=left;verticalAlign=middle;fontFamily=${FONT};fontSize=13;fontStyle=1;fontColor=#111111;`;
const DASH = `endArrow=none;dashed=1;html=1;strokeColor=#1B1B1B;strokeWidth=${SW};`;
const LIFE = `endArrow=none;dashed=1;html=1;strokeColor=#333333;strokeWidth=${SW};`;
const CALL = `html=1;verticalAlign=bottom;endArrow=block;endFill=1;strokeColor=#1B1B1B;strokeWidth=${SW};fontFamily=${FONT};fontSize=13;`;
const REPLY = `html=1;verticalAlign=bottom;endArrow=open;dashed=1;strokeColor=#1B1B1B;strokeWidth=${SW};fontFamily=${FONT};fontSize=13;`;
const SELF = `html=1;align=left;spacingLeft=6;curved=0;rounded=0;endArrow=block;endFill=1;strokeColor=#1B1B1B;strokeWidth=${SW};fontFamily=${FONT};fontSize=13;`;
const r3 = (v) => Math.round(v * 1000) / 1000;

function drawio(L) {
  const { d, P, X, sd, iconTop, msgs, banners, frames, bars, bottom } = L;
  const c = [];
  const v = (id, val, style, x, y, w, h, parent = '1') => c.push(`<mxCell id="${id}" parent="${parent}" style="${style}" value="${val}" vertex="1"><mxGeometry x="${Math.round(x)}" y="${Math.round(y)}" width="${Math.round(w)}" height="${Math.round(h)}" as="geometry" /></mxCell>`);
  const e = (id, val, style, src, tgt, pts = '', sp = null, tp = null) => c.push(`<mxCell id="${id}" edge="1" parent="1" ${src ? `source="${src}" ` : ''}${tgt ? `target="${tgt}" ` : ''}style="${style}" value="${val}"><mxGeometry relative="1" as="geometry">${sp ? `<mxPoint x="${sp[0]}" y="${sp[1]}" as="sourcePoint" />` : ''}${tp ? `<mxPoint x="${tp[0]}" y="${tp[1]}" as="targetPoint" />` : ''}${pts}</mxGeometry></mxCell>`);
  v('sd_frame', htmlVal('') + `&lt;b&gt;sd&lt;/b&gt; [${esc(esc(d.title))}]`, `${FRAME(245).replace('width=245;height=24', 'width=245;height=28').replace('fontSize=13', 'fontSize=14')}fontColor=#111111;`, sd.x, sd.y, sd.w, sd.h);
  P.forEach((p, i) => { const s = SHAPE[p.kind]; v(`p${i + 1}`, htmlVal(p.name), s.s + PSTYLE, X[i] - s.w * s.ex, iconTop + (48 - s.h) / 2, s.w, s.h); });
  banners.forEach((b, i) => v(`banner${i + 1}`, htmlVal(b.text), `rounded=0;whiteSpace=wrap;html=1;fillColor=#114B5F;strokeColor=#1B1B1B;fontFamily=${FONT};fontSize=15;fontStyle=1;fontColor=#FFFFFF;strokeWidth=${SW};`, sd.x + 6, b.y, sd.w - 12, 28));
  // Thanh kích hoạt + đường đời phân đoạn.
  const barsOf = P.map(() => []);
  bars.sort((a, b) => a.y0 - b.y0).forEach((b) => { b.id = `act_p${b.p + 1}_${barsOf[b.p].length + 1}`; barsOf[b.p].push(b); });
  bars.forEach((b) => v(b.id, '', `rounded=0;whiteSpace=wrap;html=1;fillColor=#7ACFF5;strokeColor=#1B1B1B;strokeWidth=${SW};`, X[b.p] - 5, b.y0, 10, b.y1 - b.y0));
  P.forEach((p, i) => {
    const s = SHAPE[p.kind];
    let prev = `p${i + 1}`, ex = `exitX=${s.ex};exitY=1;exitDx=0;exitDy=0;`;
    barsOf[i].forEach((b, k) => { e(`l${i + 1}_${k}`, '', `${LIFE}${ex}entryX=0.5;entryY=0;entryDx=0;entryDy=0;`, prev, b.id); prev = b.id; ex = 'exitX=0.5;exitY=1;exitDx=0;exitDy=0;'; });
    e(`l${i + 1}_${barsOf[i].length}`, '', `${LIFE}${ex}`, prev, null, '', null, [X[i], bottom - 8]);
  });
  const barAt = (p, yy) => barsOf[p].find((b) => yy >= b.y0 && yy <= b.y1);
  const fy = (b, yy) => r3((yy - b.y0) / (b.y1 - b.y0));
  msgs.forEach((m, i) => {
    const sb = barAt(m.a, m.y);
    if (m.self) {
      const tb = barAt(m.a, m.y2); const px = X[m.a] + 5 + 40;
      e(`m${i + 1}`, htmlLines(m.lines), `${SELF}exitX=1;exitY=${fy(sb, m.y)};exitDx=0;exitDy=0;entryX=1;entryY=${fy(tb, m.y2)};entryDx=0;entryDy=0;`, sb.id, tb.id,
        `<Array as="points"><mxPoint x="${px}" y="${m.y}" /><mxPoint x="${px}" y="${m.y2}" /></Array>`);
    } else {
      const tb = barAt(m.b, m.y); const right = X[m.b] > X[m.a];
      e(`m${i + 1}`, htmlLines(m.lines), `${m.reply ? REPLY : CALL}exitX=${right ? 1 : 0};exitY=${fy(sb, m.y)};exitDx=0;exitDy=0;entryX=${right ? 0 : 1};entryY=${fy(tb, m.y)};entryDx=0;entryDy=0;`, sb.id, tb.id);
    }
  });
  frames.forEach((f, i) => {
    const id = `${f.kind}${i + 1}`;
    v(id, f.kind, FRAME(f.kind === 'loop' ? 50 : 45), f.L, f.top, f.R - f.L, f.bottom - f.top);
    f.guards.forEach((g, k) => {
      if (k === 0) v(`${id}_g1`, htmlVal(g.text), GUARD, f.L + f.gdx, f.top + 2, g.w, 20);
      else {
        e(`${id}_div${k}`, '', DASH, null, null, '', [f.L, g.y], [f.R, g.y]);
        v(`${id}_g${k + 1}`, htmlVal(g.text), GUARD, f.L + f.gdx, g.y + 3, g.w, 20);
      }
    });
  });
  return `<mxGraphModel dx="1493" dy="875" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="827" pageHeight="1169" math="0" shadow="0">\n  <root>\n    <mxCell id="0" />\n    <mxCell id="1" parent="0" />\n${c.map((x) => `    ${x}`).join('\n')}\n  </root>\n</mxGraphModel>\n`;
}

// Ảnh xem trước (SVG) — chỉ để tự soi bố cục.
function svg(L) {
  const { d, P, X, sd, iconTop, msgs, banners, frames, bars, bottom } = L;
  const o = [];
  const T = (x, y, s, size = 13, extra = '') => o.push(`<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" ${extra}>${esc(s)}</text>`);
  o.push(`<rect x="${sd.x}" y="${sd.y}" width="${sd.w}" height="${sd.h}" fill="none" stroke="#1B1B1B" stroke-width="2"/>`);
  o.push(`<path d="M${sd.x} ${sd.y + 28} H${sd.x + 235} L${sd.x + 245} ${sd.y + 18} V${sd.y}" fill="none" stroke="#1B1B1B" stroke-width="2"/>`);
  T(sd.x + 6, sd.y + 19, `sd [${d.title}]`, 14, 'font-weight="bold"');
  P.forEach((p, i) => { o.push(`<circle cx="${X[i]}" cy="${iconTop + 22}" r="20" fill="#7ACFF5" stroke="#1B1B1B" stroke-width="2"/>`); T(X[i], iconTop + 66, p.name, 15, 'font-weight="bold" text-anchor="middle"'); });
  P.forEach((p, i) => o.push(`<line x1="${X[i]}" y1="${iconTop + 48}" x2="${X[i]}" y2="${bottom - 8}" stroke="#333" stroke-width="2" stroke-dasharray="6 4"/>`));
  banners.forEach((b) => { o.push(`<rect x="${sd.x + 6}" y="${b.y}" width="${sd.w - 12}" height="28" fill="#114B5F"/>`); T(sd.x + sd.w / 2, b.y + 19, b.text, 15, 'font-weight="bold" fill="#fff" text-anchor="middle"'); });
  bars.forEach((b) => o.push(`<rect x="${X[b.p] - 5}" y="${b.y0}" width="10" height="${b.y1 - b.y0}" fill="#7ACFF5" stroke="#1B1B1B" stroke-width="2"/>`));
  frames.forEach((f) => {
    o.push(`<rect x="${f.L}" y="${f.top}" width="${f.R - f.L}" height="${f.bottom - f.top}" fill="none" stroke="#1B1B1B" stroke-width="2"/>`);
    const w = f.kind === 'loop' ? 50 : 45;
    o.push(`<path d="M${f.L} ${f.top + 24} H${f.L + w - 8} L${f.L + w} ${f.top + 16} V${f.top}" fill="none" stroke="#1B1B1B" stroke-width="2"/>`);
    T(f.L + 6, f.top + 16, f.kind);
    f.guards.forEach((g, k) => {
      if (k === 0) T(f.L + f.gdx, f.top + 16, g.text, 13, 'font-weight="bold"');
      else { o.push(`<line x1="${f.L}" y1="${g.y}" x2="${f.R}" y2="${g.y}" stroke="#1B1B1B" stroke-width="2" stroke-dasharray="6 4"/>`); T(f.L + f.gdx, g.y + 17, g.text, 13, 'font-weight="bold"'); }
    });
  });
  msgs.forEach((m) => {
    if (m.self) {
      const x0 = X[m.a] + 5, px = x0 + 40;
      o.push(`<polyline points="${x0},${m.y} ${px},${m.y} ${px},${m.y2} ${x0 + 8},${m.y2}" fill="none" stroke="#1B1B1B" stroke-width="2"/>`);
      o.push(`<polygon points="${x0},${m.y2} ${x0 + 9},${m.y2 - 4} ${x0 + 9},${m.y2 + 4}" fill="#1B1B1B"/>`);
      m.lines.forEach((l, k) => T(px + 8, (m.y + m.y2) / 2 + 4 + 15 * (k - (m.lines.length - 1) / 2), l));
    } else {
      const dir = X[m.b] > X[m.a] ? 1 : -1;
      const x0 = X[m.a] + 5 * dir, x1 = X[m.b] - 5 * dir;
      o.push(`<line x1="${x0}" y1="${m.y}" x2="${x1}" y2="${m.y}" stroke="#1B1B1B" stroke-width="2" ${m.reply ? 'stroke-dasharray="6 4"' : ''}/>`);
      o.push(m.reply ? `<polyline points="${x1 - 9 * dir},${m.y - 5} ${x1},${m.y} ${x1 - 9 * dir},${m.y + 5}" fill="none" stroke="#1B1B1B" stroke-width="2"/>` : `<polygon points="${x1},${m.y} ${x1 - 10 * dir},${m.y - 5} ${x1 - 10 * dir},${m.y + 5}" fill="#1B1B1B"/>`);
      m.lines.forEach((l, k) => T((x0 + x1) / 2, m.y - 4 - 15 * (m.lines.length - 1 - k), l, 13, 'text-anchor="middle"'));
    }
  });
  const W = sd.x + sd.w + 20, H = sd.y + sd.h + 20;
  return { W, H, s: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fff"/>${o.join('')}</svg>` };
}

const args = process.argv.slice(2);
let preview = null;
if (args[0] === '--preview') { preview = resolve(args[1]); args.splice(0, 2); }
for (const input of args) {
  const file = resolve(input);
  const name = basename(file).replace(/\.sd$/, '');
  const L = build(parse(readFileSync(file, 'utf8')));
  const outDir = join(dirname(dirname(file)), 'drawio');
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, `${name}.xml`);
  writeFileSync(out, drawio(L));
  if (preview) {
    const { W, H, s } = svg(L);
    const work = mkdtempSync(join(tmpdir(), 'sd-'));
    const ph = join(work, 'p.html');
    writeFileSync(ph, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}svg{display:block}</style></head><body>${s}</body></html>`);
    mkdirSync(preview, { recursive: true });
    execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', `--user-data-dir=${join(work, 'pr')}`, `--screenshot=${join(preview, `${name}.png`)}`, `--window-size=${W},${H}`, pathToFileURL(ph).href], { stdio: 'ignore' });
    rmSync(work, { recursive: true, force: true });
  }
  console.log(`${name}: ${L.sd.w}x${L.sd.h}px, chữ 13px ≈ ${(13 * 0.75 * 604.7 / (L.sd.w + 40)).toFixed(1)}pt khi chèn rộng 16 cm -> ${out}`);
}
