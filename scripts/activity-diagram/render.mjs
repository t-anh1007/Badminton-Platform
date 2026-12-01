// Dựng sơ đồ Activity từ file DSL `.ad` ra file draw.io (.xml) bằng Microsoft Edge headless (có sẵn trên Windows).
// Cách dùng: node scripts/activity-diagram/render.mjs [--preview <thư mục>] <file.ad> [<file.ad> ...]
// Kết quả: <thư mục cha của dsl>/drawio/<tên>.xml — mở bằng draw.io (File → Open).
// --preview: thêm ảnh PNG xem trước vào thư mục chỉ định (để tự kiểm tra, không thuộc bản giao).
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const engine = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'engine.js'), 'utf8');
const args = process.argv.slice(2);
let preview = null;
if (args[0] === '--preview') { preview = resolve(args[1]); args.splice(0, 2); }

function edge(argv, profile) {
  return execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', `--user-data-dir=${profile}`, ...argv], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
  });
}

for (const input of args) {
  const file = resolve(input);
  const name = basename(file).replace(/\.ad$/, '');
  const root = dirname(dirname(file));
  const work = mkdtempSync(join(tmpdir(), 'ad-'));
  const html = join(work, 'page.html');
  const dsl = readFileSync(file, 'utf8').replace(/<\/script/gi, '<\\/script');
  writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#fff}svg{display:block}</style></head><body><script id="dsl" type="text/plain">${dsl}</script><script>${engine}</script></body></html>`);
  const dom = edge(['--dump-dom', pathToFileURL(html).href], join(work, 'p1'));
  const title = (dom.match(/<title>([^<]*)<\/title>/) || [, ''])[1];
  const xml = dom.match(/<script type="text\/plain" class="drawio">([\s\S]*?)<\/script>/);
  if (!xml) {
    console.error(`${name}: ${(dom.match(/ERROR [^<]*/) || ['không dựng được'])[0]}`);
    process.exitCode = 1;
    rmSync(work, { recursive: true, force: true });
    continue;
  }
  mkdirSync(join(root, 'drawio'), { recursive: true });
  const out = join(root, 'drawio', `${name}.xml`);
  writeFileSync(out, xml[1]);
  if (preview) {
    const svg = dom.match(/<svg[\s\S]*?<\/svg>/)[0];
    const [, w, h] = svg.match(/width="([\d.]+)" height="([\d.]+)"/);
    const ph = join(work, 'preview.html');
    writeFileSync(ph, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}svg{display:block}</style></head><body>${svg}</body></html>`);
    mkdirSync(preview, { recursive: true });
    edge([`--screenshot=${join(preview, `${name}.png`)}`, `--window-size=${Math.ceil(w)},${Math.ceil(h)}`, pathToFileURL(ph).href], join(work, 'p2'));
  }
  rmSync(work, { recursive: true, force: true });
  console.log(`${name}: ${title} -> ${out}`);
}
