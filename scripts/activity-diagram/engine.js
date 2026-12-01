// Bộ dựng sơ đồ Activity (Rule_activity.md + bố cục PO chỉnh ở UC09, 17/11/2026):
// - Lưới hàng × cột trong từng làn. Luồng chính của hình thoi đi thẳng xuống; nhánh còn lại nằm CÙNG HÀNG bên phải.
// - Bước kế tiếp nằm ở làn bên phải thì xếp ngang trên cùng hàng; sang làn bên trái thì xuống hàng.
// - Gộp luồng: đường từ bên trái/phải đi vào cạnh khối; đường quay lại chạy dọc mép trái làn đích, cắm vào cạnh trái.
// - Khung rộng cố định (mặc định 1100px, tỉ lệ A4) để mọi sơ đồ cùng cỡ chữ; đầu ra là XML draw.io + SVG xem trước.
(function () {
  const C = {
    font: 'Times New Roman', fs: 17, lh: 21, gfs: 17, glh: 20, hfs: 20,
    padX: 8, padY: 7, minW: 90,
    dia: 34, startR: 12, endR: 15,
    pageW: 1100, pageRatio: 1.4142,
    headerH: 46, topPad: 24, bottomPad: 30,
    minGap: 46, chStep: 24, chTop: 18, chBottom: 18,
    colPad: 10, busStep: 20, busClear: 16, gutterMin: 14,
    sideGuardW: 125, bottomGuardW: 125, endLabelW: 160,
    fill: '#6FC7EE', stroke: '#1B1B1B', text: '#111111', arrow: '#222222',
  };
  // [độ rộng khối chữ, độ rộng nhãn điều kiện] — thử lần lượt tới khi vừa khung 1100px
  const SIZES = [[260, 125], [240, 125], [220, 125], [200, 125], [180, 125], [160, 120], [150, 115], [140, 110], [130, 105], [120, 100], [110, 95], [100, 90], [95, 85]];

  // ---------- Parse ----------
  function splitLane(rest) {
    const i = rest.indexOf(':');
    if (i < 0) throw new Error('Thiếu ":" sau tên làn: ' + rest);
    return { lane: rest.slice(0, i).trim(), text: rest.slice(i + 1).trim() };
  }
  function parse(src) {
    const root = [];
    const stack = [{ list: root }];
    let lanes = [];
    for (const raw of src.split(/\r?\n/)) {
      const line = raw.replace(/\s+#\s.*$/, '').replace(/^#.*$/, '').trim();
      if (!line) continue;
      const m = line.match(/^(\w+)\s*(.*)$/);
      const kw = m[1];
      const rest = m[2];
      const top = stack[stack.length - 1];
      if (kw === 'lanes') lanes = rest.split('|').map((s) => s.trim());
      else if (kw === 'start') top.list.push({ t: 'start', lane: rest.trim() });
      else if (kw === 'act') top.list.push({ t: 'act', ...splitLane(rest) });
      else if (kw === 'end' || kw === 'stop') top.list.push({ t: 'end', ...splitLane(rest) });
      else if (kw === 'if') {
        const { lane, text } = splitLane(rest);
        const [a, b] = text.split('|').map((s) => s.trim());
        const node = { t: 'if', lane, a, b, then: [], else: [] };
        top.list.push(node);
        stack.push({ node, list: node.then });
      } else if (kw === 'else') top.list = top.node.else;
      else if (kw === 'endif') stack.pop();
      else if (kw === 'loop') {
        const node = { t: 'loop', name: rest.trim() || null, body: [] };
        top.list.push(node);
        stack.push({ node, list: node.body });
      } else if (kw === 'endloop') stack.pop();
      else if (kw === 'back') top.list.push({ t: 'back', name: rest.trim() || null });
      else if (kw === 'goto') top.list.push({ t: 'goto', name: rest.trim() });
      else if (kw === 'anchor') top.list.push({ t: 'anchor', name: rest.trim() });
      else throw new Error('Không hiểu lệnh: ' + line);
    }
    return { lanes, body: root };
  }

  // ---------- Place (lưới) ----------
  const terminates = (list) => {
    if (!list.length) return false;
    const last = list[list.length - 1];
    if (last.t === 'end' || last.t === 'back' || last.t === 'goto') return true;
    if (last.t === 'if') return terminates(last.then) && terminates(last.else);
    if (last.t === 'loop') return terminates(last.body);
    return false;
  };
  function place(ast) {
    const laneIdx = (name) => {
      const i = ast.lanes.indexOf(name);
      if (i < 0) throw new Error('Làn không khai báo: ' + name);
      return i;
    };
    const key = (li, col, row) => `${li}:${col}:${row}`;
    const occ = new Set();
    const nodeOcc = new Set(); // chỉ ô có khối (đường ngang được cắt vuông góc qua ô chỉ có đường dọc)
    let res = [];
    const nodes = [];
    const edges = [];
    const loops = [];
    const buckets = new Map();
    let tagSeq = 0;
    const G = (li, col) => li * 100 + col;
    const reserved = (li, col, row) => res.some((r) => r.li === li && r.col === col && row >= r.from);
    const hspans = []; // đoạn ngang trong hàng: ô nằm giữa không được đặt khối
    const crossed = (li, col, row) => hspans.some((h) => h.row === row && G(li, col) > h.lo && G(li, col) < h.hi);
    const free = (li, col, row) => !occ.has(key(li, col, row)) && !reserved(li, col, row);
    const between = (row, g1, g2) => {
      for (const k of nodeOcc) {
        const [l, c, r] = k.split(':').map(Number);
        if (r === row && G(l, c) > g1 && G(l, c) < g2) return false;
      }
      return true;
    };
    const take = (r) => { r.cells.forEach(([li, col, row]) => occ.add(key(li, col, row))); if (r.span) hspans.push(r.span); };
    function add(n, li, col, row) {
      Object.assign(n, { li, col, row, id: nodes.length });
      nodes.push(n);
      occ.add(key(li, col, row));
      nodeOcc.add(key(li, col, row));
      for (const l of loops) if (l.target == null) l.target = n.id;
      return n;
    }

    // Kiểu đường cho một nguồn đang chờ đi vào ô (li, col, row); trả null nếu vướng ô đã dùng.
    function routeFor(p, li, col, row) {
      const s = nodes[p.node];
      const gs = G(s.li, s.col);
      const gt = G(li, col);
      const cells = [];
      if (p.port === 'side') {
        const lo = Math.min(gs, gt);
        const hi = Math.max(gs, gt);
        const toRight = gt > gs;
        if (row === s.row) return between(row, lo, hi) ? { kind: toRight ? 'h' : 'hL', cells, span: { row, lo, hi } } : null;
        if (!between(s.row, lo, hi) || !free(li, col, s.row)) return null;
        cells.push([li, col, s.row]);
        for (let r = s.row + 1; r < row; r++) { if (!free(li, col, r)) return null; cells.push([li, col, r]); }
        return { kind: toRight ? 'drop' : 'dropL', cells, span: { row: s.row, lo, hi } };
      }
      if (row === s.row) return gt > gs && s.li !== li && s.type !== 'dia' && between(row, gs, gt) ? { kind: 'h', cells, span: { row, lo: gs, hi: gt } } : null;
      if (row < s.row) return null;
      if (gt === gs) {
        for (let r = s.row + 1; r < row; r++) { if (!free(s.li, s.col, r)) return null; cells.push([s.li, s.col, r]); }
        return { kind: 'v', cells };
      }
      if (gt > gs) {
        for (let r = s.row + 1; r <= row; r++) { if (!free(s.li, s.col, r)) return null; cells.push([s.li, s.col, r]); }
        if (!between(row, gs, gt)) return null;
        return { kind: 'sideIn', cells, span: { row, lo: gs, hi: gt } };
      }
      for (let r = s.row + 1; r < row; r++) { if (!free(s.li, s.col, r)) return null; cells.push([s.li, s.col, r]); }
      return { kind: 'topIn', cells };
    }

    // Đặt nút: thử cùng hàng bên phải nguồn, rồi các hàng phía dưới ở cột nhánh `bc`.
    function placeNode(n, pend, bc, isDia, bl) {
      const li = laneIdx(n.lane);
      const tryAt = (col, row) => {
        // Hình thoi cần một ô trống bên phải cùng hàng cho nhánh ngang (không nhất thiết sát bên).
        const rightOpen = () => { for (let k = 1; k <= 3; k++) { if (nodeOcc.has(key(li, col + k, row))) return false; if (free(li, col + k, row) && !crossed(li, col + k, row)) return true; } return false; };
        if (!free(li, col, row) || crossed(li, col, row) || (isDia && !rightOpen())) return null;
        const routes = [];
        for (const p of pend) {
          let r = routeFor(p, li, col, row);
          if (!r && p.far) r = { kind: 'rbus', cells: [] };
          if (!r) return null;
          routes.push(r);
        }
        return routes;
      };
      let at = null;
      if (pend.length === 1) {
        const s = nodes[pend[0].node];
        const okSame = !pend[0].far && (pend[0].port === 'side' || (s.type === 'act' && s.li !== li));
        if (okSame) {
          // Sang làn khác cùng hàng: dùng cột trống đầu tiên của làn đó (tiết kiệm bề ngang).
          const c0 = li === s.li ? Math.max(bc, s.col + 1) : 0;
          for (let col = c0; col <= c0 + 2 && !at; col++) {
            const routes = tryAt(col, s.row);
            if (routes) at = { col, row: s.row, routes };
          }
        }
      }
      const minRow = pend.length ? Math.max(...pend.map((p) => nodes[p.node].row + 1)) : 0;
      // Ưu tiên cột của nhánh (làn gốc của nhánh) hoặc cột thấp nhất ở làn khác; vướng lâu thì thử thêm cột bên phải.
      const pref = bl < 0 || li === bl ? [bc] : Array.from({ length: bc + 1 }, (_, i) => i);
      const alt = [...new Set([...pref, bc, bc + 1, bc + 2])];
      for (const [cols, span] of [[pref, 8], [alt, 80]]) {
        for (let row = minRow; !at && row < minRow + span; row++) {
          for (const col of cols) {
            if (at) break;
            const routes = tryAt(col, row);
            if (routes) at = { col, row, routes };
          }
        }
      }
      if (!at) throw new Error('Không xếp được nút: ' + (n.text || n.type) + ' | li=' + li + ' bc=' + bc + ' bl=' + bl + ' pend=' + JSON.stringify(pend.map((p) => ({ ...nodes[p.node] && { li: nodes[p.node].li, col: nodes[p.node].col, row: nodes[p.node].row, type: nodes[p.node].type }, port: p.port, far: p.far }))) + ' occ=' + [...occ].filter((k) => { const r = +k.split(':')[2]; return r >= minRow - 2 && r <= minRow + 3; }).join(',') + ' res=' + JSON.stringify(res));
      add(n, li, at.col, at.row);
      at.routes.forEach((r, i) => {
        take(r);
        const p = pend[i];
        edges.push({ from: p.node, port: p.port, label: p.label, to: n.id, kind: 'fwd', route: r.kind });
      });
      return n;
    }

    function proc(list, bc, pend, bl) {
      for (const s of list) {
        if (s.t === 'start') {
          // Nút bắt đầu thêm (luồng độc lập, vd "Sau bước 11…") đặt dưới mọi nút đã có.
          const row = nodes.length ? Math.max(...nodes.map((m) => m.row)) + 1 : 0;
          const n = add({ type: 'start', lane: s.lane }, laneIdx(s.lane), bc, row);
          pend = [{ node: n.id, port: 'bottom' }];
        } else if (s.t === 'act' || s.t === 'end') {
          const n = placeNode({ type: s.t, lane: s.lane, text: s.text }, pend, bc, false, bl);
          pend = s.t === 'act' ? [{ node: n.id, port: 'bottom' }] : [];
        } else if (s.t === 'back') {
          const loop = s.name ? [...loops].reverse().find((l) => l.name === s.name) : loops[loops.length - 1];
          if (!loop || loop.target == null) throw new Error('back không có loop đích: ' + (s.name || ''));
          pend.forEach((p) => edges.push({ from: p.node, port: p.port, label: p.label, to: loop.target, kind: 'back' }));
          pend = [];
        } else if (s.t === 'goto') {
          buckets.set(s.name, [...(buckets.get(s.name) || []), ...pend.map((p) => ({ ...p, far: true }))]);
          pend = [];
        } else if (s.t === 'anchor') {
          pend = [...pend, ...(buckets.get(s.name) || [])];
          buckets.delete(s.name);
        } else if (s.t === 'loop') {
          loops.push({ name: s.name, target: null });
          pend = proc(s.body, bc, pend, bl);
          loops.pop();
        } else if (s.t === 'if') {
          const d = placeNode({ type: 'dia', lane: s.lane }, pend, bc, true, bl);
          const A = { list: s.then, label: s.a };
          const B = { list: s.else, label: s.b };
          if (!A.list.length && !B.list.length) throw new Error('Hình thoi không có nhánh nào.');
          let main = A;
          let side = B;
          if (A.list.length && !B.list.length) [main, side] = [B, A];
          else if (A.list.length && B.list.length && terminates(A.list) && !terminates(B.list)) [main, side] = [B, A];

          let sideOut;
          const onlyBack = side.list.length === 1 && side.list[0].t === 'back';
          if (onlyBack) {
            // Nhánh chỉ quay lại: đi ngang từ đỉnh trái hình thoi tới rãnh mép trái của khối đích.
            const b = side.list[0];
            const loop = b.name ? [...loops].reverse().find((l) => l.name === b.name) : loops[loops.length - 1];
            const T = nodes[loop.target];
            let ok = T.li <= d.li && between(d.row, G(T.li, -1), G(d.li, d.col));
            if (ok) edges.push({ from: d.id, port: 'sideL', label: side.label, to: loop.target, kind: 'back' });
            else edges.push({ from: d.id, port: 'side', sideCol: d.col + 1, label: side.label, to: loop.target, kind: 'back' });
            if (!ok) occ.add(key(d.li, d.col + 1, d.row));
            sideOut = [];
          } else {
            let sc = d.col + 1;
            while (!free(d.li, sc, d.row)) sc++;
            // Giữ cột ngay dưới hình thoi cho luồng chính trong lúc xếp nhánh bên.
            const keep = { li: d.li, col: d.col, from: d.row + 1, tag: 'm' + d.id };
            res.push(keep);
            sideOut = proc(side.list, sc, [{ node: d.id, port: 'side', label: side.label }], d.li);
            res = res.filter((r) => r !== keep);
          }
          const tag = ++tagSeq;
          for (const p of sideOut) {
            const n = nodes[p.node];
            if (!p.far) res.push({ li: n.li, col: n.col, from: n.row + 1, tag });
          }
          const mainOut = proc(main.list, bc, [{ node: d.id, port: 'bottom', label: main.label }], bl);
          res = res.filter((r) => r.tag !== tag);
          pend = [...mainOut, ...sideOut];
        }
      }
      return pend;
    }
    const out = proc(ast.body, 0, [], -1);
    if (out.length) throw new Error('Còn luồng chưa kết thúc (thiếu end/stop/back).');
    if (buckets.size) throw new Error('goto chưa có anchor: ' + [...buckets.keys()].join(', '));
    return { nodes, edges, rows: Math.max(...nodes.map((n) => n.row)) + 1 };
  }

  // ---------- Measure ----------
  const cvs = document.createElement('canvas').getContext('2d');
  function wrap(text, maxW, fs, bold) {
    cvs.font = `${bold ? 'bold ' : ''}${fs}px "${C.font}"`;
    const out = [];
    for (const para of text.split('\\n')) {
      let line = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        const t = line ? line + ' ' + w : w;
        if (!line || cvs.measureText(t).width <= maxW) line = t;
        else { out.push(line); line = w; }
      }
      out.push(line);
    }
    return out.map((s) => ({ s, w: cvs.measureText(s).width }));
  }
  const maxW = (lines) => Math.max(0, ...lines.map((l) => l.w));

  // ---------- Layout ----------
  function layout(ast, g, textW, guardW) {
    const { nodes, edges } = g;
    for (const n of nodes) {
      if (n.type === 'act') {
        n.lines = wrap(n.text, textW, C.fs);
        n.w = Math.max(C.minW, Math.ceil(maxW(n.lines)) + 2 * C.padX + 6);
        n.h = n.lines.length * C.lh + 2 * C.padY;
      } else if (n.type === 'dia') { n.w = n.h = C.dia; }
      else if (n.type === 'start') { n.w = n.h = 2 * C.startR; }
      else {
        n.w = n.h = 2 * C.endR;
        n.lines = wrap(n.text, C.endLabelW, C.gfs);
        n.labelH = n.lines.length * C.glh + 6;
      }
    }
    for (const e of edges) if (e.label) e.lines = wrap(`[${e.label}]`, guardW, C.gfs);

    // Nhu cầu chỗ hai bên tâm cột
    const need = new Map();
    const bump = (li, col, l, r) => {
      const k = li + ':' + col;
      const v = need.get(k) || { l: 30, r: 30 };
      v.l = Math.max(v.l, l);
      v.r = Math.max(v.r, r);
      need.set(k, v);
    };
    for (const n of nodes) {
      if (n.type === 'act') bump(n.li, n.col, n.w / 2 + C.colPad, n.w / 2 + C.colPad);
      else if (n.type === 'end') { const h = Math.max(C.endR, maxW(n.lines) / 2 + 6); bump(n.li, n.col, h + C.colPad / 2, h + C.colPad / 2); }
      else if (n.type === 'start') bump(n.li, n.col, C.startR + C.colPad, C.startR + C.colPad);
      else {
        const out = edges.filter((e) => e.from === n.id && e.lines);
        const isLeft = (e) => e.port === 'sideL' || e.route === 'hL' || e.route === 'dropL';
        const right = Math.max(0, ...out.filter((e) => !isLeft(e)).map((e) => maxW(e.lines)));
        const left = Math.max(0, ...out.filter(isLeft).map((e) => maxW(e.lines)));
        bump(n.li, n.col, C.dia / 2 + (left ? left + 14 : C.colPad), C.dia / 2 + (right ? right + 14 : C.colPad));
      }
    }
    for (const e of edges) if (e.port === 'side' && e.sideCol !== undefined) bump(nodes[e.from].li, e.sideCol, 30, 30);

    // Rãnh trái (quay lại) và rãnh phải (đường nhảy xa) — gom theo khối đích
    const busGroups = (kind) => {
      const groups = new Map();
      for (const e of edges.filter((x) => (kind === 'L' ? x.kind === 'back' : x.route === 'rbus'))) {
        const T = nodes[e.to];
        const S = nodes[e.from];
        const grp = groups.get(e.to) || { li: T.li, lo: Math.min(T.row, S.row), hi: Math.max(T.row, S.row), edges: [] };
        grp.lo = Math.min(grp.lo, T.row, S.row);
        grp.hi = Math.max(grp.hi, T.row, S.row);
        grp.edges.push(e);
        groups.set(e.to, grp);
      }
      const perLane = ast.lanes.map(() => []);
      for (const grp of groups.values()) {
        const list = perLane[grp.li];
        let k = 0;
        while (list.some((t) => t.k === k && t.lo <= grp.hi && grp.lo <= t.hi)) k++;
        list.push({ k, lo: grp.lo, hi: grp.hi });
        grp.edges.forEach((e) => { e.bus = k; });
      }
      return perLane.map((l) => l.reduce((m, t) => Math.max(m, t.k + 1), 0));
    };
    const nL = busGroups('L');
    const nR = busGroups('R');

    const lanes = ast.lanes.map((name, li) => {
      let nCols = 1;
      for (const k of need.keys()) { const [l, c] = k.split(':').map(Number); if (l === li) nCols = Math.max(nCols, c + 1); }
      const cols = Array.from({ length: nCols }, (_, c) => need.get(li + ':' + c) || { l: 30, r: 30 });
      const gl = nL[li] ? C.busClear + (nL[li] - 1) * C.busStep + 10 : C.gutterMin;
      const gr = nR[li] ? C.busClear + (nR[li] - 1) * C.busStep + 10 : C.gutterMin;
      cvs.font = `bold ${C.hfs}px "${C.font}"`;
      const inner = cols.reduce((a, c) => a + c.l + c.r, 0);
      const w = Math.max(gl + inner + gr, cvs.measureText(name).width + 30);
      return { name, cols, gl, gr, w, inner };
    });
    // Kéo giãn cho đủ khung rộng cố định (mọi sơ đồ cùng cỡ chữ khi in)
    const natural = lanes.reduce((a, l) => a + l.w, 0);
    const frameW = Math.max(C.pageW - 2, natural);
    const extra = frameW - natural;
    for (const l of lanes) {
      const add = extra * (l.w / natural);
      l.w += add;
      const per = (l.w - l.gl - l.gr - l.inner) / (2 * l.cols.length);
      l.cols = l.cols.map((c) => ({ l: c.l + per, r: c.r + per }));
    }
    let x = 1;
    for (const l of lanes) {
      l.x = x;
      let cx = x + l.gl;
      l.colX = l.cols.map((c) => { const v = cx + c.l; cx += c.l + c.r; return v; });
      x += l.w;
    }
    const totalW = x + 1;
    for (const n of nodes) n.cx = lanes[n.li].colX[n.col];
    const colX = (li, col) => lanes[li].colX[col];
    const busX = (li, k) => lanes[li].x + lanes[li].gl - C.busClear - k * C.busStep;
    const rbusX = (li, k) => lanes[li].x + lanes[li].w - lanes[li].gr + C.busClear + k * C.busStep;

    // Hàng
    const nRows = g.rows;
    const rowH = Array.from({ length: nRows }, (_, r) => Math.max(24, ...nodes.filter((n) => n.row === r).map((n) => n.h)));
    for (const e of edges) {
      const S = nodes[e.from];
      e.sx = e.port === 'side' && e.sideCol !== undefined ? colX(S.li, e.sideCol) : S.cx;
    }
    const gapSegs = Array.from({ length: nRows + 1 }, () => []);
    for (const e of edges) {
      const S = nodes[e.from];
      const T = nodes[e.to];
      if (e.route === 'topIn') { e.gap = T.row - 1; gapSegs[e.gap].push({ e, grp: 'in' + T.id, a: S.cx, b: T.cx }); }
      else if (e.route === 'rbus') {
        e.tx = rbusX(T.li, e.bus);
        if (e.port !== 'side') { e.gap = S.row; gapSegs[e.gap].push({ e, grp: 'o' + e.from + '-' + e.to, a: S.cx, b: e.tx }); }
        // Vào khối đích từ đỉnh qua khe phía trên (không đi ngang trong hàng của khối đích).
        e.gap2 = T.row - 1;
        gapSegs[e.gap2].push({ e, f: 'ch2', grp: 'in' + T.id, a: e.tx, b: T.cx });
      }
      else if (e.kind === 'back') {
        e.tx = busX(T.li, e.bus);
        if (e.port !== 'sideL') { e.gap = S.row; gapSegs[e.gap].push({ e, grp: 'o' + e.from + '-' + e.to, a: e.sx, b: e.tx }); }
      }
    }
    const gapCh = gapSegs.map((segs) => {
      const groups = new Map();
      for (const s of segs) {
        const g0 = groups.get(s.grp) || { lo: Infinity, hi: -Infinity, segs: [] };
        g0.lo = Math.min(g0.lo, s.a, s.b);
        g0.hi = Math.max(g0.hi, s.a, s.b);
        g0.segs.push(s);
        groups.set(s.grp, g0);
      }
      const chans = [];
      for (const g0 of [...groups.values()].sort((p, q) => (q.hi - q.lo) - (p.hi - p.lo))) {
        let j = 0;
        while (chans.some((c) => c.j === j && c.lo - 10 < g0.hi && g0.lo < c.hi + 10)) j++;
        chans.push({ j, lo: g0.lo, hi: g0.hi });
        g0.segs.forEach((s) => { s.e[s.f || 'ch'] = j; });
      }
      return chans.reduce((m, c) => Math.max(m, c.j + 1), 0);
    });
    const pageH = Math.round(totalW * C.pageRatio);
    const gapTop = [];
    const gapOff = [];
    let y = C.headerH + C.topPad;
    for (let r = 0; r < nRows; r++) {
      // Không để hàng nằm vắt qua đường chia trang A4
      const k = Math.floor((y + rowH[r]) / pageH);
      if (k > 0 && y < k * pageH) y = k * pageH + 24;
      for (const n of nodes.filter((m) => m.row === r)) {
        n.y = y + (rowH[r] - n.h) / 2;
        n.cy = n.y + n.h / 2;
        n.bottom = n.y + n.h;
      }
      y += rowH[r];
      let top = C.chTop;
      for (const n of nodes.filter((m) => m.row === r)) {
        const lab = edges.find((e) => e.from === n.id && e.port === 'bottom' && e.lines);
        if (lab) top = Math.max(top, n.bottom + lab.lines.length * C.glh + 8 - y);
        if (n.type === 'end') top = Math.max(top, n.bottom + n.labelH + 8 - y);
      }
      let bottom = C.chBottom;
      for (const n of nodes.filter((m) => m.row === r + 1 && m.type === 'dia')) {
        const lab = edges.find((e) => e.from === n.id && (e.port === 'side' || e.port === 'sideL') && e.lines);
        if (lab) bottom = Math.max(bottom, lab.lines.length * C.glh + 10 - rowH[r + 1] / 2);
      }
      const n = gapCh[r];
      const gh = Math.max(C.minGap, top + Math.max(0, n - 1) * C.chStep + bottom);
      gapTop[r] = y;
      gapOff[r] = top;
      y += r === nRows - 1 && !n ? top : gh;
    }
    const totalH = y + C.bottomPad;

    // Điểm của đường nối
    for (const e of edges) {
      const S = nodes[e.from];
      const T = nodes[e.to];
      const chY = e.ch !== undefined ? gapTop[e.gap] + gapOff[e.gap] + e.ch * C.chStep : null;
      const left = (n) => n.cx - n.w / 2;
      const right = (n) => n.cx + n.w / 2;
      let pts;
      if (e.kind === 'back') {
        if (e.port === 'sideL') pts = [[left(S), S.cy], [e.tx, S.cy], [e.tx, T.cy], [left(T), T.cy]];
        else if (e.port === 'side') pts = [[right(S), S.cy], [e.sx, S.cy], [e.sx, chY], [e.tx, chY], [e.tx, T.cy], [left(T), T.cy]];
        else pts = [[S.cx, S.bottom], [S.cx, chY], [e.tx, chY], [e.tx, T.cy], [left(T), T.cy]];
      } else if (e.route === 'h') pts = [[e.port === 'side' ? right(S) : right(S), S.cy], [left(T), T.cy]];
      else if (e.route === 'drop') pts = [[right(S), S.cy], [T.cx, S.cy], [T.cx, T.y]];
      else if (e.route === 'hL') pts = [[left(S), S.cy], [right(T), T.cy]];
      else if (e.route === 'dropL') pts = [[left(S), S.cy], [T.cx, S.cy], [T.cx, T.y]];
      else if (e.route === 'v') pts = [[S.cx, S.bottom], [T.cx, T.y]];
      else if (e.route === 'sideIn') pts = [[S.cx, S.bottom], [S.cx, T.cy], [left(T), T.cy]];
      else if (e.route === 'topIn') pts = [[S.cx, S.bottom], [S.cx, chY], [T.cx, chY], [T.cx, T.y]];
      else {
        const inY = gapTop[e.gap2] + gapOff[e.gap2] + e.ch2 * C.chStep;
        const head = e.port === 'side' ? [[right(S), S.cy], [e.tx, S.cy]] : [[S.cx, S.bottom], [S.cx, chY], [e.tx, chY]];
        pts = [...head, [e.tx, inY], [T.cx, inY], [T.cx, T.y]];
      }
      e.pts = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
    }
    return { lanes, totalW, totalH, pageH, textW, natural };
  }

  // ---------- Nhãn điều kiện: vị trí chung cho SVG và draw.io ----------
  function labelBoxes(g, L) {
    const out = [];
    for (const e of g.edges) {
      if (!e.lines) continue;
      const S = g.nodes[e.from];
      const w = Math.ceil(maxW(e.lines)) + 4;
      const h = e.lines.length * C.glh;
      if (e.port === 'bottom') {
        const lane = L.lanes[S.li];
        const fits = S.cx + 8 + w <= lane.x + lane.w - 4;
        out.push({ lines: e.lines, align: fits ? 'left' : 'right', x: fits ? S.cx + 8 : S.cx - 8 - w, y: S.bottom + 2, w, h });
      } else if (e.port === 'sideL' || e.route === 'hL' || e.route === 'dropL') out.push({ lines: e.lines, align: 'right', x: S.cx - C.dia / 2 - 8 - w, y: S.cy - 4 - h, w, h });
      else out.push({ lines: e.lines, align: 'left', x: S.cx + C.dia / 2 + 8, y: S.cy - 4 - h, w, h });
    }
    return out;
  }

  // ---------- draw.io XML ----------
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const xa = (s) => esc(String(s)).replace(/\n/g, '&#xa;');
  const r1 = (v) => Math.round(v * 10) / 10;
  function drawio(g, L, title) {
    const font = `fontFamily=${C.font};fontColor=${C.text};`;
    const cells = [];
    let id = 2;
    const geo = (x, y, w, h) => `<mxGeometry x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" as="geometry"/>`;
    const vertex = (value, style, x, y, w, h) => {
      const cid = 'c' + id++;
      cells.push(`<mxCell id="${cid}" value="${xa(value)}" style="${style}" vertex="1" parent="1">${geo(x, y, w, h)}</mxCell>`);
      return cid;
    };
    for (const l of L.lanes) {
      vertex('', `rounded=0;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=${C.stroke};strokeWidth=1.5;movable=0;resizable=0;`, l.x, 1, l.w, L.totalH - 2);
      vertex(esc(l.name), `rounded=0;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=${C.stroke};strokeWidth=1.5;fontStyle=1;fontSize=${C.hfs};${font}movable=0;resizable=0;`, l.x, 1, l.w, C.headerH);
    }
    const nid = new Map();
    for (const n of g.nodes) {
      const x = n.cx - n.w / 2;
      if (n.type === 'act') nid.set(n.id, vertex(esc(n.text), `rounded=1;absoluteArcSize=1;arcSize=22;whiteSpace=wrap;html=1;fillColor=${C.fill};strokeColor=${C.stroke};strokeWidth=1.3;fontSize=${C.fs};${font}spacingLeft=${C.padX};spacingRight=${C.padX};`, x, n.y, n.w, n.h));
      else if (n.type === 'dia') nid.set(n.id, vertex('', `rhombus;whiteSpace=wrap;html=1;fillColor=${C.fill};strokeColor=${C.stroke};strokeWidth=1.3;`, x, n.y, n.w, n.h));
      else if (n.type === 'start') nid.set(n.id, vertex('', 'ellipse;html=1;aspect=fixed;fillColor=#000000;strokeColor=#000000;', x, n.y, n.w, n.h));
      else nid.set(n.id, vertex(esc(n.text), `ellipse;html=1;shape=endState;aspect=fixed;fillColor=#000000;strokeColor=#000000;verticalLabelPosition=bottom;verticalAlign=top;labelPosition=center;align=center;whiteSpace=wrap;fontSize=${C.gfs};${font}`, x, n.y, n.w, n.h));
    }
    for (const e of g.edges) {
      const S = g.nodes[e.from];
      const T = g.nodes[e.to];
      const a = e.pts[0];
      const b = e.pts[e.pts.length - 1];
      const rel = (n, p) => [Math.round(((p[0] - (n.cx - n.w / 2)) / n.w) * 1000) / 1000, Math.round(((p[1] - n.y) / n.h) * 1000) / 1000];
      const [ex, ey] = rel(S, a);
      const [tx, ty] = rel(T, b);
      const pts = e.pts.slice(1, -1).map((p) => `<mxPoint x="${r1(p[0])}" y="${r1(p[1])}"/>`).join('');
      cells.push(`<mxCell id="c${id++}" style="edgeStyle=none;html=1;rounded=0;endArrow=open;endFill=0;endSize=10;strokeColor=${C.arrow};strokeWidth=1.5;exitX=${ex};exitY=${ey};exitDx=0;exitDy=0;entryX=${tx};entryY=${ty};entryDx=0;entryDy=0;" edge="1" parent="1" source="${nid.get(e.from)}" target="${nid.get(e.to)}"><mxGeometry relative="1" as="geometry">${pts ? `<Array as="points">${pts}</Array>` : ''}</mxGeometry></mxCell>`);
    }
    for (const lb of labelBoxes(g, L)) {
      vertex(lb.lines.map((l) => esc(l.s)).join('<br>'), `text;html=1;align=${lb.align};verticalAlign=top;whiteSpace=nowrap;fontSize=${C.gfs};${font}spacing=0;`, lb.x, lb.y, lb.w, lb.h);
    }
    return `<mxfile host="app.diagrams.net" type="device"><diagram id="${xa(title)}" name="${xa(title)}"><mxGraphModel grid="0" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${Math.ceil(L.totalW)}" pageHeight="${L.pageH}" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel></diagram></mxfile>`;
  }

  // ---------- SVG xem trước (chỉ để kiểm tra) ----------
  function svg(g, L) {
    const o = [`<svg xmlns="http://www.w3.org/2000/svg" width="${L.totalW}" height="${L.totalH}" viewBox="0 0 ${L.totalW} ${L.totalH}" font-family="${C.font}"><rect width="100%" height="100%" fill="#FFFFFF"/>`];
    const tb = (lines, x, y0, anchor, fs, lh) => `<text font-size="${fs}" text-anchor="${anchor}" fill="${C.text}">` + lines.map((l, i) => `<tspan x="${x}" y="${y0 + i * lh}">${esc(l.s)}</tspan>`).join('') + '</text>';
    for (const l of L.lanes) {
      o.push(`<rect x="${l.x}" y="1" width="${l.w}" height="${L.totalH - 2}" fill="none" stroke="${C.stroke}" stroke-width="1.5"/>`);
      o.push(`<rect x="${l.x}" y="1" width="${l.w}" height="${C.headerH}" fill="#FFF" stroke="${C.stroke}" stroke-width="1.5"/>`);
      o.push(`<text x="${l.x + l.w / 2}" y="${1 + C.headerH / 2 + 7}" font-size="${C.hfs}" font-weight="bold" text-anchor="middle">${esc(l.name)}</text>`);
    }
    for (let k = 1; k * L.pageH < L.totalH; k++) o.push(`<line x1="0" y1="${k * L.pageH}" x2="${L.totalW}" y2="${k * L.pageH}" stroke="#E33" stroke-dasharray="8 6"/>`);
    for (const e of g.edges) {
      o.push(`<polyline points="${e.pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${C.arrow}" stroke-width="1.5"/>`);
      const [x, y] = e.pts[e.pts.length - 1];
      const [px, py] = e.pts[e.pts.length - 2];
      const dx = Math.sign(x - px);
      const dy = Math.sign(y - py);
      o.push(`<polyline points="${x - dx * 10 - dy * 5},${y - dy * 10 - dx * 5} ${x},${y} ${x - dx * 10 + dy * 5},${y - dy * 10 + dx * 5}" fill="none" stroke="${C.arrow}" stroke-width="1.5"/>`);
    }
    for (const lb of labelBoxes(g, L)) o.push(tb(lb.lines, lb.align === 'left' ? lb.x : lb.x + lb.w, lb.y + C.gfs * 0.85, lb.align === 'left' ? 'start' : 'end', C.gfs, C.glh));
    for (const n of g.nodes) {
      if (n.type === 'act') {
        o.push(`<rect x="${n.cx - n.w / 2}" y="${n.y}" width="${n.w}" height="${n.h}" rx="11" fill="${C.fill}" stroke="${C.stroke}" stroke-width="1.3"/>`);
        o.push(tb(n.lines, n.cx, n.y + C.padY + C.fs * 0.85, 'middle', C.fs, C.lh));
      } else if (n.type === 'dia') {
        const h = C.dia / 2;
        o.push(`<polygon points="${n.cx},${n.y} ${n.cx + h},${n.cy} ${n.cx},${n.bottom} ${n.cx - h},${n.cy}" fill="${C.fill}" stroke="${C.stroke}" stroke-width="1.3"/>`);
      } else if (n.type === 'start') o.push(`<circle cx="${n.cx}" cy="${n.cy}" r="${C.startR}" fill="#000"/>`);
      else {
        o.push(`<circle cx="${n.cx}" cy="${n.cy}" r="${C.endR}" fill="#FFF" stroke="#000" stroke-width="1.5"/><circle cx="${n.cx}" cy="${n.cy}" r="${C.endR - 6}" fill="#000"/>`);
        o.push(tb(n.lines, n.cx, n.bottom + 6 + C.gfs * 0.85, 'middle', C.gfs, C.glh));
      }
    }
    o.push('</svg>');
    return o.join('\n');
  }

  try {
    const src = document.getElementById('dsl').textContent;
    const ast = parse(src);
    let best = null;
    for (const [tw, gw] of SIZES) {
      const g = place(ast);
      const L = layout(ast, g, tw, gw);
      best = { g, L };
      if (L.natural <= C.pageW - 2) break;
    }
    const title = (src.match(/^#\s*(AD-[^\n]+)/m) || [, 'Activity'])[1].trim();
    document.body.innerHTML = svg(best.g, best.L) + `<script type="text/plain" class="drawio">${drawio(best.g, best.L, title)}<\/script>`;
    const L = best.L;
    const pages = Math.ceil(L.totalH / L.pageH);
    const pt = (C.fs * (16 / L.totalW)) / 0.03528;
    document.title = `OK ${Math.ceil(L.totalW)}x${Math.ceil(L.totalH)} textW=${L.textW} trangA4=${pages} chu16cm=${pt.toFixed(1)}pt`;
  } catch (err) {
    document.body.textContent = 'ERROR ' + err.message;
    document.title = 'ERROR';
  }
})();
