// Sinh 3 sơ đồ tổng quan cho khóa luận (SVG + PNG): kiến trúc, phân rã chức năng, DFD mức 0.
// Phong cách theo hình fig1 của bài báo microservice: khung bo góc, xanh = thành phần hệ thống,
// cam = kho dữ liệu, nét đứt xám = hệ thống bên ngoài.
// Cách dùng: node scripts/thesis-diagrams/render.mjs
// Kết quả: docs/thesis/diagrams/overview/*.svg (nguồn) và docs/assets/*.png (chèn vào báo cáo).
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const FONT = 'Arial, Helvetica, sans-serif';
const C = {
  sys: { fill: '#EAF1FB', stroke: '#2F7BD8' },
  user: { fill: '#F1F0EC', stroke: '#555555' },
  ext: { fill: '#FFFFFF', stroke: '#8A8A8A', dash: '10 7' },
  data: { fill: '#FDF0E7', stroke: '#C0561E' },
  root: { fill: '#2F7BD8', stroke: '#1F5FAF', text: '#FFFFFF' },
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function box(x, y, w, h, style, title, lines = [], o = {}) {
  const ts = o.titleSize ?? 26, ls = o.lineSize ?? 20, r = o.r ?? 14;
  const out = [`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${style.fill}" stroke="${style.stroke}" stroke-width="${o.sw ?? 3}"${style.dash ? ` stroke-dasharray="${style.dash}"` : ''}/>`];
  const total = ts + lines.length * (ls * 1.3);
  let ty = y + h / 2 - total / 2 + ts * 0.85;
  const color = style.text ?? '#111111';
  if (title) out.push(`<text x="${x + w / 2}" y="${ty}" text-anchor="middle" font-family="${FONT}" font-size="${ts}" font-weight="bold" fill="${color}">${esc(title)}</text>`);
  for (const l of lines) { ty += ls * 1.3; out.push(`<text x="${x + w / 2}" y="${ty - (title ? 0 : ls * 1.3) + (title ? 0 : ts * 0.4)}" text-anchor="middle" font-family="${FONT}" font-size="${ls}" fill="${style.text ? color : '#3A3A3A'}">${esc(l)}</text>`); }
  return out.join('');
}
function line(x1, y1, x2, y2, o = {}) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.color ?? '#3D3D3D'}" stroke-width="${o.sw ?? 3}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.end === false ? '' : ' marker-end="url(#arr)"'}${o.start ? ' marker-start="url(#arrs)"' : ''}/>`;
}
function poly(pts, o = {}) {
  return `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${o.color ?? '#3D3D3D'}" stroke-width="${o.sw ?? 3}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.end === false ? '' : ' marker-end="url(#arr)"'}/>`;
}
function label(x, y, lines, o = {}) {
  const s = o.size ?? 19, anchor = o.anchor ?? 'middle';
  const arr = Array.isArray(lines) ? lines : [lines];
  const w = Math.max(...arr.map((l) => l.length)) * s * 0.52 + 14, h = arr.length * s * 1.25 + 8;
  const bx = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  const bg = o.bg === false ? '' : `<rect x="${bx}" y="${y - s - 2}" width="${w}" height="${h}" fill="#FFFFFF" opacity="0.95"/>`;
  return bg + arr.map((l, i) => `<text x="${anchor === 'middle' ? x : anchor === 'end' ? x - 7 : x + 7}" y="${y + i * s * 1.25}" text-anchor="${anchor}" font-family="${FONT}" font-size="${s}" fill="${o.color ?? '#222222'}"${o.bold ? ' font-weight="bold"' : ''}${o.italic ? ' font-style="italic"' : ''}>${esc(l)}</text>`).join('');
}
function svg(w, h, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
<marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#3D3D3D"/></marker>
<marker id="arrs" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#3D3D3D"/></marker>
</defs>
<rect width="100%" height="100%" fill="#FFFFFF"/>
${body}
</svg>`;
}

// ---------------- 1. Kiến trúc tổng thể ----------------
function architecture() {
  const W = 1700, H = 960, b = [];
  b.push(box(600, 30, 500, 80, C.user, 'Người chơi · Chủ sân · Admin', ['trình duyệt web']));
  b.push(box(600, 160, 500, 90, C.sys, 'Web App', ['React + Vite · triển khai trên Vercel']));
  b.push(line(850, 110, 850, 160));
  // Hệ thống ngoài bên trái
  b.push(box(30, 160, 270, 90, C.ext, 'Nominatim / OSM', ['bản đồ, tìm địa chỉ'], { titleSize: 23 }));
  b.push(line(600, 205, 300, 205));
  b.push(box(30, 320, 270, 90, C.ext, 'SePay', ['VietQR, webhook có chữ ký'], { titleSize: 23 }));
  b.push(box(30, 490, 270, 110, C.ext, 'Gmail / SMTP', ['email xác minh,', 'đặt lại mật khẩu'], { titleSize: 23 }));
  // Hệ thống ngoài bên phải
  b.push(box(1400, 160, 270, 90, C.ext, 'Cloudflare R2', ['lưu ảnh, URL ký sẵn'], { titleSize: 23 }));
  b.push(line(1100, 205, 1400, 205));
  b.push(label(1250, 195, 'tải ảnh trực tiếp', { size: 17 }));
  b.push(box(1400, 490, 270, 110, C.ext, 'Gemini, Groq', ['OCR, RAG, gợi ý kèo,', 'trợ lý CSKH'], { titleSize: 23 }));
  // Ranh giới Railway
  b.push(`<rect x="340" y="300" width="1020" height="630" rx="18" fill="none" stroke="#9AA5B1" stroke-width="2.5" stroke-dasharray="14 9"/>`);
  b.push(label(360, 332, 'Railway', { anchor: 'start', bold: true, size: 22, color: '#5B6773', bg: false }));
  // Gateway
  b.push(box(600, 320, 500, 90, C.sys, 'API Gateway', ['định tuyến /api/*, SSE thông báo']));
  b.push(line(850, 250, 850, 320));
  b.push(label(862, 278, 'HTTPS REST', { size: 17, anchor: 'start' }));
  b.push(line(300, 365, 600, 365));
  b.push(label(450, 355, 'webhook', { size: 17 }));
  // Services
  const names = [['Account', 'tài khoản, thông báo'], ['Venue-booking', 'sân, lịch, đặt sân'], ['Finance', 'ví, sổ cái, thanh toán'], ['Community', 'cộng đồng, hỗ trợ'], ['Matchmaking', 'kèo, kết quả, xếp hạng']];
  const xs = [365, 560, 755, 950, 1145], sw = 180;
  names.forEach(([t, s], i) => {
    b.push(line(850, 410, xs[i] + sw / 2, 490, { sw: 2.5 }));
    b.push(box(xs[i], 490, sw, 110, C.sys, t, [s], { titleSize: 22, lineSize: 16 }));
  });
  // WebSocket trực tiếp tới matchmaking
  b.push(line(1085, 250, 1290, 490, { dash: '9 7' }));
  b.push(label(1150, 272, 'Socket.IO · ghép kèo nhanh', { size: 17, anchor: 'start' }));
  b.push(line(365, 545, 300, 545));
  b.push(line(1325, 545, 1400, 545));
  b.push(label(1535, 628, 'dùng bởi Matchmaking, Community', { size: 16, color: '#555', bg: false }));
  // Thanh nối xuống tầng dữ liệu
  xs.forEach((x) => b.push(line(x + sw / 2, 600, x + sw / 2, 650, { end: false, sw: 2.5 })));
  b.push(line(455, 650, 1235, 650, { end: false, sw: 2.5 }));
  b.push(box(365, 720, 335, 100, C.data, 'RabbitMQ', ['sự kiện nghiệp vụ (outbox)'], { titleSize: 24, lineSize: 18 }));
  b.push(box(730, 720, 330, 100, C.data, 'PostgreSQL', ['mỗi service một schema'], { titleSize: 24, lineSize: 18 }));
  b.push(box(1090, 720, 235, 100, C.data, 'Redis', ['refresh token,', 'tài khoản bị khóa'], { titleSize: 24, lineSize: 17 }));
  [532, 895, 1207].forEach((x) => b.push(line(x, 650, x, 720, { sw: 2.5 })));
  b.push(label(850, 872, 'REST nội bộ chỉ khi cần câu trả lời ngay trong cùng yêu cầu;', { size: 18, color: '#444', bg: false }));
  b.push(label(850, 900, 'mọi thay đổi trạng thái khác lan truyền qua sự kiện RabbitMQ (transactional outbox, consumer idempotent).', { size: 18, color: '#444', bg: false }));
  return svg(W, H, b.join('\n'));
}

// ---------------- 2. Phân rã chức năng ----------------
function decomposition() {
  const groups = [
    ['Tài khoản', ['Đăng ký,|xác minh email', 'Đăng nhập', 'Hồ sơ cá nhân,|chuyển vai trò', 'Xem thông báo']],
    ['Tìm và|đặt sân', ['Tìm sân,|xem lịch trống', 'Đặt sân,|giữ chỗ 10 phút', 'Hủy lượt đặt,|hoàn tiền']],
    ['Thanh toán|và ví', ['Thanh toán|ví, VietQR', 'Quản lý ví,|rút tiền', 'Tranh chấp|giao dịch']],
    ['Kèo đấu', ['Xem kèo đấu', 'Tạo và|quản lý kèo', 'Tham gia,|rút khỏi kèo', 'Đánh giá|sau trận']],
    ['Kết quả và|xếp hạng', ['Khai kết quả|bằng ảnh', 'Giải quyết tranh|chấp kết quả', 'Player Passport', 'Bảng xếp hạng,|nhận thưởng']],
    ['Cộng đồng|và hỗ trợ', ['Xem, đăng bài,|bình luận', 'Gửi ticket|hỗ trợ', 'Chat với|trợ lý AI']],
    ['Quản lý sân|(Chủ sân)', ['Đăng ký|làm chủ sân', 'Quản lý cơ sở,|sân con', 'Quản lý booking,|lịch sân', 'Doanh thu,|rút tiền']],
    ['Quản trị|(Admin)', ['Quản lý|tài khoản', 'Duyệt hồ sơ|chủ sân', 'Rút tiền,|đối soát SePay', 'Tranh chấp,|phúc thẩm kết quả', 'Kiểm duyệt|nội dung, ticket', 'Mùa giải, chương|trình thưởng']],
  ];
  const colW = 232, gap = 16, left = 30, bw = 214, bh = 74, cw = 186, ch = 58, cgap = 14;
  const W = left * 2 + groups.length * colW - gap + 0, H = 190 + 74 + 22 + 6 * (ch + cgap) + 16;
  const b = [];
  const rootW = 520, rootX = W / 2 - rootW / 2;
  b.push(box(rootX, 30, rootW, 80, C.root, 'NỀN TẢNG COURTIN', [], { titleSize: 30 }));
  const busY = 150, by = 190;
  b.push(line(W / 2, 110, W / 2, busY, { end: false }));
  const centers = groups.map((_, i) => left + i * colW + bw / 2);
  b.push(line(centers[0], busY, centers.at(-1), busY, { end: false }));
  groups.forEach(([g, kids], i) => {
    const x = left + i * colW;
    b.push(line(centers[i], busY, centers[i], by));
    b.push(box(x, by, bw, bh, C.sys, '', [], { r: 12 }));
    const lines = g.split('|');
    lines.forEach((l, k) => b.push(`<text x="${x + bw / 2}" y="${by + bh / 2 + 8 - (lines.length - 1) * 12 + k * 25}" text-anchor="middle" font-family="${FONT}" font-size="21" font-weight="bold" fill="#111">${esc(l)}</text>`));
    const spineX = x + 16;
    let cy = by + bh + 22;
    const last = by + bh + 22 + (kids.length - 1) * (ch + cgap) + ch / 2;
    b.push(line(spineX, by + bh, spineX, last, { end: false, sw: 2.5 }));
    kids.forEach((k) => {
      const kx = x + bw - cw;
      b.push(line(spineX, cy + ch / 2, kx, cy + ch / 2, { sw: 2.5 }));
      b.push(`<rect x="${kx}" y="${cy}" width="${cw}" height="${ch}" rx="10" fill="#FFFFFF" stroke="#2F7BD8" stroke-width="2.5"/>`);
      const kl = k.split('|');
      kl.forEach((l, j) => b.push(`<text x="${kx + cw / 2}" y="${cy + ch / 2 + 6 - (kl.length - 1) * 10 + j * 21}" text-anchor="middle" font-family="${FONT}" font-size="17" fill="#222">${esc(l)}</text>`));
      cy += ch + cgap;
    });
  });
  return svg(W, H, b.join('\n'));
}

// ---------------- 3. DFD mức 0 (sơ đồ ngữ cảnh) ----------------
function dfd0() {
  const W = 1900, H = 1140, b = [];
  const cx = 950, cy = 575, r = 170;
  const at = (deg) => [Math.round(cx + (r + 3) * Math.cos(deg * Math.PI / 180)), Math.round(cy - (r + 3) * Math.sin(deg * Math.PI / 180))];
  const atY = (y, side) => [Math.round(cx + side * (Math.sqrt(r * r - (y - cy) ** 2) + 3)), y];
  b.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.sys.fill}" stroke="${C.sys.stroke}" stroke-width="3.5"/>`);
  b.push(`<text x="${cx}" y="${cy - 14}" text-anchor="middle" font-family="${FONT}" font-size="30" font-weight="bold" fill="#111">0</text>`);
  b.push(`<text x="${cx}" y="${cy + 24}" text-anchor="middle" font-family="${FONT}" font-size="28" font-weight="bold" fill="#111">Nền tảng COURTIN</text>`);
  const ent = (x, y, w, h, t) => b.push(box(x, y, w, h, C.user, t, [], { titleSize: 25, r: 4 }));
  ent(40, 535, 260, 80, 'Người chơi');
  ent(1600, 535, 260, 80, 'Chủ sân');
  ent(820, 1030, 260, 80, 'Admin');
  ent(60, 60, 260, 80, 'SePay');
  ent(1580, 60, 260, 80, 'Dịch vụ AI');
  ent(60, 1010, 260, 80, 'Dịch vụ email');
  // Người chơi <-> hệ thống
  b.push(line(300, 555, ...atY(555, -1)));
  b.push(line(...atY(600, -1), 300, 600));
  b.push(label(540, 450, ['Thông tin tài khoản, yêu cầu đặt/hủy sân,', 'thanh toán, rút tiền, tạo/tham gia kèo,', 'ảnh bảng tỉ số, phản đối, kháng nghị,', 'tranh chấp, bài viết, ticket'], { size: 18 }));
  b.push(label(540, 648, ['Lịch trống và giá, xác nhận đặt sân,', 'hoàn tiền, số dư ví, kèo phù hợp,', 'kết quả trận, điểm, thông báo'], { size: 18 }));
  // Chủ sân <-> hệ thống
  b.push(line(1600, 555, ...atY(555, 1)));
  b.push(line(...atY(600, 1), 1600, 600));
  b.push(label(1360, 473, ['Hồ sơ chủ sân, cơ sở, sân con,', 'giờ, giá, khóa lịch, ngừng hoạt động,', 'yêu cầu rút tiền'], { size: 18 }));
  b.push(label(1360, 648, ['Lượt đặt sân, doanh thu,', 'kết quả duyệt hồ sơ, thông báo'], { size: 18 }));
  // Admin <-> hệ thống
  const yb = cy + Math.round(Math.sqrt(r * r - 35 * 35)) + 3;
  b.push(line(915, 1030, 915, yb));
  b.push(line(985, yb, 985, 1030));
  b.push(label(897, 905, ['Duyệt hồ sơ, quyết định tranh chấp,', 'phúc thẩm kết quả, đối soát,', 'chi tiền, kiểm duyệt, mùa giải'], { size: 18, anchor: 'end' }));
  b.push(label(1003, 905, ['Hàng chờ duyệt, tranh chấp,', 'giao dịch chưa khớp,', 'báo cáo tài chính'], { size: 18, anchor: 'start' }));
  // SePay -> hệ thống (một chiều: webhook)
  b.push(line(320, 140, ...at(135)));
  b.push(label(340, 93, ['Thông báo giao dịch tiền vào / tiền ra (webhook)'], { size: 18, anchor: 'start' }));
  // Hệ thống <-> AI
  b.push(line(...at(48), 1580, 128));
  b.push(label(1560, 74, ['Ảnh bảng tỉ số, hồ sơ tranh chấp kèm đoạn luật,', 'câu hỏi chăm sóc khách hàng'], { size: 18, anchor: 'end' }));
  b.push(line(1620, 140, ...at(32)));
  b.push(label(1500, 300, ['Tỉ số đọc được, phán quyết tạm,', 'lời giải thích, câu trả lời'], { size: 18, anchor: 'start' }));
  // Hệ thống -> email
  b.push(line(...at(225), 320, 1010));
  b.push(label(340, 1060, ['Mã xác minh email, mã đặt lại mật khẩu'], { size: 18, anchor: 'start' }));
  return svg(W, H, b.join('\n'));
}

const outSvg = 'docs/thesis/diagrams/overview';
const outPng = 'docs/assets';
mkdirSync(outSvg, { recursive: true });
const items = [
  ['Kien-truc-tong-the', architecture()],
  ['Phan-ra-chuc-nang', decomposition()],
  ['DFD-muc-0', dfd0()],
];
for (const [name, s] of items) {
  writeFileSync(join(outSvg, `${name}.svg`), s);
  const [, w, h] = s.match(/width="(\d+)" height="(\d+)"/);
  const work = mkdtempSync(join(tmpdir(), 'td-'));
  const html = join(work, 'p.html');
  writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}svg{display:block}</style></head><body>${s}</body></html>`);
  execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=2', `--user-data-dir=${join(work, 'pr')}`, `--screenshot=${join(process.cwd(), outPng, `${name}.png`)}`, `--window-size=${w},${h}`, pathToFileURL(html).href], { stdio: 'ignore' });
  rmSync(work, { recursive: true, force: true });
  console.log(`${name}: ${w}x${h} -> ${outPng}/${name}.png`);
}
