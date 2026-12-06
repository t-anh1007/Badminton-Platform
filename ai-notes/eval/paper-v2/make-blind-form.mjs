// Dựng trang gán mù 39 ảnh (mỗi trận 1 ảnh) cho người gán thứ hai. Không chứa nhãn cũ hay kết quả AI.
// Chạy từ gốc repo: node ai-notes/eval/paper-v2/make-blind-form.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const E = 'ai-notes/eval';
const lines = (p) => readFileSync(p, 'utf8').trim().split(/\r?\n/).map((l) => l.split('|')[0].trim());
const match = JSON.parse(readFileSync(`${E}/paper-v2/match-id.json`, 'utf8'));

// RNG cố định để lựa chọn tái lập được
let s = 20261203;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);

// Mặc định: 39 ảnh (mỗi trận 1 ảnh). Tham số `h53`: toàn bộ 53 khung tập giữ riêng.
const H53 = process.argv[2] === 'h53';
let pick;
if (H53) pick = lines(`${E}/paper-v2/holdout-53.txt`);
else {
  const byMatch = {};
  for (const f of lines(`${E}/graded-59.txt`)) (byMatch[match[f]] ??= []).push(f);
  pick = Object.keys(byMatch).sort().map((k) => byMatch[k][Math.floor(rnd() * byMatch[k].length)]);
  pick.push(...lines(`${E}/paper-v2/multi-truth.txt`));
}
const N = pick.length;

// trộn thứ tự hiển thị
for (let i = pick.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pick[i], pick[j]] = [pick[j], pick[i]]; }

const base = `${E}/samples-internet/`;
const items = pick.map((f) => {
  const sub = existsSync(base + f) ? '' : existsSync(base + 'multi/' + f) ? 'multi/' : 'roboflow80/';
  if (!existsSync(base + sub + f)) throw new Error('thiếu ảnh ' + f);
  return { file: f, src: '../samples-internet/' + sub + f };
});
if (!H53) writeFileSync(`${E}/paper-v2/selection-39.txt`, items.map((i) => i.file).join('\n') + '\n');

writeFileSync(`${E}/paper-v2/gan-mu-${N}.html`, html(JSON.stringify(items)));
console.log('so anh', items.length, 'so tran', new Set(items.map((i) => match[i.file] ?? i.file)).size);

function html(items) {
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gán mù ${N} ảnh</title>
<style>
:root{--bg:#f6f6f4;--fg:#1d1d1b;--mut:#6b6b66;--card:#fff;--line:#ddd;--acc:#1f5fbf;--bad:#b3261e;--ok:#1e7a3c}
@media (prefers-color-scheme:dark){:root{--bg:#161615;--fg:#ececea;--mut:#9a9a94;--card:#222220;--line:#3a3a37;--acc:#7aa7ff;--bad:#ff8a80;--ok:#7bd88f}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif}
.wrap{max-width:1100px;margin:0 auto;padding:16px}
h1{font-size:20px;margin:0 0 8px}
details{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px 14px;margin-bottom:12px}
summary{cursor:pointer;font-weight:600}
.grid{display:grid;grid-template-columns:1fr 320px;gap:16px}
@media (max-width:800px){.grid{grid-template-columns:1fr}}
.img{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px;text-align:center}
.img img{max-width:100%;max-height:72vh;cursor:zoom-in}
.panel{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:14px}
label{display:block;font-weight:600;margin:10px 0 4px}
input[type=text]{width:100%;font:18px ui-monospace,monospace;padding:8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg)}
.row{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
button{font:inherit;padding:8px 12px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--fg);cursor:pointer}
button.p{background:var(--acc);color:#fff;border-color:var(--acc)}
.mut{color:var(--mut);font-size:13px}.err{color:var(--bad);font-size:13px;min-height:1.2em}
.dots{display:flex;flex-wrap:wrap;gap:4px;margin-top:12px}
.dots span{width:22px;height:22px;border-radius:4px;border:1px solid var(--line);font-size:11px;display:grid;place-items:center;cursor:pointer}
.dots span.done{background:var(--ok);color:#fff;border-color:var(--ok)}.dots span.cur{outline:2px solid var(--acc)}
textarea{width:100%;height:160px;font:13px ui-monospace,monospace;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:6px}
</style></head><body><div class="wrap">
<h1>Gán mù tỉ số — ${N} ảnh${H53 ? " (khung hình video thi đấu)" : " (mỗi trận 1 ảnh)"}</h1>
<details open><summary>Quy ước gán (đọc trước khi bắt đầu)</summary>
<ul>
<li>Chỉ nhìn ảnh. Không tra kết quả trận trên mạng, không xem nhãn cũ hay kết quả AI.</li>
<li>Mỗi ván ghi <b>điểm hàng trên – điểm hàng dưới</b> (bảng lật: <b>bên trái – bên phải</b>).</li>
<li>Ghi mọi ván đang hiện trên bảng theo thứ tự, <b>kể cả ván đang đánh</b>; cột ván đang bắt đầu hiện 0-0 thì ghi 0-0.</li>
<li>Cột nhỏ chỉ <b>số ván đã thắng</b> (0/1/2) không phải một ván, không ghi.</li>
<li>Các ván cách nhau bằng dấu chấm phẩy. Ví dụ: <code>21-16; 15-6</code></li>
<li>Không chắc ở ô nào: vẫn ghi cách đọc tốt nhất và tích "không chắc".</li>
<li>Bài làm tự lưu trong trình duyệt. Xong thì bấm <b>Tải kết quả</b> và gửi tệp .txt.</li>
</ul></details>
<label for="who">Người gán</label><input type="text" id="who" placeholder="Họ tên" style="font:15px system-ui;max-width:320px">
<div class="grid" style="margin-top:12px">
<div class="img"><a id="lnk" target="_blank"><img id="im" alt="ảnh bảng điểm"></a><div class="mut">Bấm vào ảnh để mở kích thước gốc ở tab mới.</div></div>
<div class="panel">
<div><b id="pos"></b> <span class="mut" id="fn"></span></div>
<label for="sc">Tỉ số</label><input type="text" id="sc" autocomplete="off" placeholder="21-16; 15-6">
<div class="err" id="er"></div>
<label><input type="checkbox" id="un"> Không chắc</label>
<label for="nt">Ghi chú (không bắt buộc)</label><input type="text" id="nt" style="font:14px system-ui">
<div class="row"><button id="pv">← Trước</button><button class="p" id="nx">Lưu & tiếp →</button></div>
<div class="dots" id="dots"></div>
<div class="row"><button class="p" id="dl">Tải kết quả</button><button id="cp">Sao chép</button></div>
<div class="mut" id="st"></div>
<textarea id="out" readonly></textarea>
</div></div></div>
<script>
const ITEMS=${items};const KEY='gan-mu-${N}-v1';
let S={who:'',ans:{}};try{S=JSON.parse(localStorage.getItem(KEY))||S}catch(e){}
let i=0;const $=id=>document.getElementById(id);
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const RE=/^\\d{1,2}-\\d{1,2}(; ?\\d{1,2}-\\d{1,2})*$/;
function render(){const it=ITEMS[i],a=S.ans[it.file]||{};$('im').src=it.src;$('lnk').href=it.src;$('pos').textContent='Ảnh '+(i+1)+'/'+ITEMS.length;
$('fn').textContent=it.file;$('sc').value=a.score||'';$('un').checked=!!a.unsure;$('nt').value=a.note||'';$('er').textContent='';
$('dots').innerHTML=ITEMS.map((x,k)=>'<span class="'+(S.ans[x.file]?'done ':'')+(k===i?'cur':'')+'" data-k="'+k+'">'+(k+1)+'</span>').join('');
out();$('sc').focus()}
function commit(){const v=$('sc').value.trim().replace(/\\s*;\\s*/g,'; ').replace(/\\s*-\\s*/g,'-');if(!v)return true;
if(!RE.test(v)){$('er').textContent='Sai định dạng. Ví dụ: 21-16; 15-6';return false}
S.ans[ITEMS[i].file]={score:v,unsure:$('un').checked,note:$('nt').value.trim()};save();return true}
function out(){const n=Object.keys(S.ans).length;$('st').textContent='Đã gán '+n+'/'+ITEMS.length;
$('out').value='# nguoi gan: '+(S.who||'')+'\\n# file|ti so|khong chac|ghi chu\\n'+ITEMS.filter(x=>S.ans[x.file]).map(x=>{const a=S.ans[x.file];return x.file+'|'+a.score+'|'+(a.unsure?1:0)+'|'+(a.note||'')}).join('\\n')}
$('who').value=S.who;$('who').oninput=e=>{S.who=e.target.value;save();out()};
$('nx').onclick=()=>{if(commit()){i=Math.min(i+1,ITEMS.length-1);render()}};
$('pv').onclick=()=>{if(commit()){i=Math.max(i-1,0);render()}};
$('sc').onkeydown=e=>{if(e.key==='Enter')$('nx').click()};
$('dots').onclick=e=>{const k=e.target.dataset.k;if(k!=null&&commit()){i=+k;render()}};
$('dl').onclick=()=>{commit();out();const b=new Blob([$('out').value],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='gan-mu-${N}-ket-qua.txt';a.click()};
$('cp').onclick=()=>{commit();out();navigator.clipboard.writeText($('out').value).then(()=>$('st').textContent='Đã sao chép')};
render();
</script></body></html>`;
}
