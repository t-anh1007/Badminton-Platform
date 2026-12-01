# Phan tich bo sung theo gop y phan bien C. Chay tu goc repo:
#   PYTHONIOENCODING=utf-8 python -I ai-notes/eval/paper-v2/analyze-v2.py
import json, math
from collections import Counter, defaultdict
import numpy as np
from scipy import stats

E = 'ai-notes/eval'; V = f'{E}/paper-v2'
rng = np.random.default_rng(20261201); B = 10000
import os, sys
TF = os.environ.get('TRUTH_FILE', f'{V}/graded-59-adjudicated.txt'); TAG = os.environ.get('TAG', 'adj'); SUF = os.environ.get('SUFFIX', '')
TRUTH = {}
for l in open(TF, encoding='utf-8'):
    f, t, *_ = l.strip().split('|'); TRUTH[f] = [[int(v) for v in s.strip().split('-')] for s in t.split(';')]
FILES = list(TRUTH); MATCH = json.load(open(f'{V}/match-id.json'))
OUT = []
def P(*a):
    s = ' '.join(str(x) for x in a); print(s); OUT.append(s)
def wilson(k, n, z=1.96):
    if n == 0: return float('nan'), float('nan'), float('nan')
    p = k / n; d = 1 + z*z/n; c = (p + z*z/(2*n)) / d; h = z*math.sqrt(p*(1-p)/n + z*z/(4*n*n)) / d
    return p, max(0, c-h), min(1, c+h)
def pct(k, n):
    p, lo, hi = wilson(k, n); return f'{k}/{n} = {100*p:.1f}% [Wilson {100*lo:.1f}; {100*hi:.1f}]'
def cells(ai, t):
    n = max(len(ai), len(t)); ok = 0
    for i in range(n):
        for j in range(2):
            a = ai[i][j] if i < len(ai) else None; b = t[i][j] if i < len(t) else None; ok += a is not None and a == b
    return ok, 2*n
def setsok(ai, t):
    n = max(len(ai), len(t)); return sum(i < len(ai) and i < len(t) and ai[i] == t[i] for i in range(n)), n
def auroc(s, y):
    pos = [a for a, b in zip(s, y) if b]; neg = [a for a, b in zip(s, y) if not b]
    if not pos or not neg: return float('nan')
    return sum((p > q) + 0.5*(p == q) for p in pos for q in neg) / (len(pos)*len(neg))

# cluster bootstrap: lay mau lai theo TRAN
GROUPS = defaultdict(list)
for i, f in enumerate(FILES): GROUPS[MATCH[f]].append(i)
GL = list(GROUPS.values())
def cboot(stat, *arrs):
    arrs = [np.asarray(a) for a in arrs]; vals = []
    for _ in range(B):
        pick = rng.integers(0, len(GL), len(GL)); idx = np.concatenate([GL[g] for g in pick])
        v = stat(*[a[idx] for a in arrs])
        if v == v: vals.append(v)
    if not vals: return float('nan'), float('nan'), float('nan')
    return stat(*arrs), *np.percentile(vals, [2.5, 97.5])
def fm(t, k=100, d=1): return f'{t[0]*k:.{d}f} [cluster {t[1]*k:.{d}f}; {t[2]*k:.{d}f}]'
def one_per_match(stat, *arrs):
    arrs = [np.asarray(a) for a in arrs]; vals = []
    for _ in range(B):
        idx = np.array([g[rng.integers(0, len(g))] for g in GL]); v = stat(*[a[idx] for a in arrs])
        if v == v: vals.append(v)
    return np.mean(vals), *np.percentile(vals, [2.5, 97.5])
def prec(o, s): return o[s].mean() if s.any() else float('nan')

def load_run(name):
    res = {r['file']: r for r in json.load(open(f'{V}/res-{name}{SUF}.json', encoding='utf-8'))}
    tier = json.load(open(f'{V}/tier-{name}{SUF}.json', encoding='utf-8'))
    rows = []
    for f in FILES:
        r = res[f]; t = tier['images'][f]; ai = r['sets'] or []
        rows.append(dict(f=f, ok=ai == TRUTH[f], ai=ai, conf=r['minConf'] if r['minConf'] is not None else 0.0, answered=r['sets'] is not None,
                         level=t['level'], reasons=t['reasons'], cell=cells(ai, TRUTH[f]), set_=setsok(ai, TRUTH[f])))
    return rows, tier['planted']

def report(name, R):
    ok = np.array([r['ok'] for r in R]); conf = np.array([r['conf'] for r in R]); ans = np.array([r['answered'] for r in R])
    green = np.array([r['level'] == 'green' for r in R])
    P(f'\n[{name}] n={len(R)}; tra loi {ans.sum()}/{len(R)}')
    P('  dung ca anh :', pct(ok.sum(), len(R)), '| cluster CI', fm(cboot(lambda o: o.mean(), ok)))
    P('  dung van    :', pct(sum(r['set_'][0] for r in R), sum(r['set_'][1] for r in R)))
    P('  dung o diem :', pct(sum(r['cell'][0] for r in R), sum(r['cell'][1] for r in R)))
    P('  AUROC conf  :', fm(cboot(lambda c, o: auroc(c, o), conf, ok), 1, 2))
    P('  muc:', dict(Counter(r['level'] for r in R)), ' ly do:', dict(Counter(x for r in R for x in r['reasons'])))
    P('  chinh sach        | tu chot | sai lot | precision (Wilson)            | precision cluster CI')
    for nm, sel in [(f'conf>={t:.2f}', ans & (conf >= t)) for t in (0.80, 0.95, 0.99, 1.00)] + [('tier (green)', green)]:
        k = int((ok & sel).sum()); n = int(sel.sum())
        P(f'  {nm:17s} | {n:7d} | {n-k:7d} | {pct(k, n):29s} | {fm(cboot(prec, ok, sel))}')
    P(f'  [do nhay 1 anh/tran, {B} lan rut]  dung ca anh:', fm(one_per_match(lambda o: o.mean(), ok)))
    for nm, sel in (('conf>=0.95', ans & (conf >= 0.95)), ('tier (green)', green)):
        P(f'    {nm}: sai lot TB {one_per_match(lambda o, s: float((s & ~o).sum()), ok, sel)[0]:.2f} | precision', fm(one_per_match(prec, ok, sel)))
    P('  sai lot vao green:', [(r['f'], r['ai'], TRUTH[r['f']]) for r in R if r['level'] == 'green' and not r['ok']])
    return ok

P('=== A. HAI MODEL DOC CUNG 59 ANH (01/12/2026, temperature 0, khong fallback) ===')
runs = {}
for nm in ('gemini', 'llama'):
    R, planted = load_run(nm); runs[nm] = (R, report(nm, R)); P('  phep thu cai lai anh:', planted)
og, ol = runs['gemini'][1], runs['llama'][1]
b_ = int((og & ~ol).sum()); c_ = int((~og & ol).sum())
P(f'\n  McNemar: Gemini dung/Llama sai = {b_}, Gemini sai/Llama dung = {c_}, ca hai dung = {int((og&ol).sum())}, ca hai sai = {int((~og&~ol).sum())}')
if b_ + c_: P(f'  McNemar exact p = {stats.binomtest(b_, b_ + c_, 0.5).pvalue:.4f}')
P('  chenh lech do chinh xac (Gemini - Llama), diem %:', fm(cboot(lambda a, b: a.mean() - b.mean(), og, ol)))

Rg, Rl = runs['gemini'][0], runs['llama'][0]
chain = [g if g['answered'] else l for g, l in zip(Rg, Rl)]
P('\n=== B. CHUOI PRODUCTION (Gemini, roi Llama neu Gemini khong tra loi) ===')
report('chain', chain)

P('\n=== C. LEAVE-ONE-MATCH-OUT cho baseline nguong conf (tier co dinh tu 21/10, khong hoc tham so) ===')
for nm, R in (('gemini', Rg), ('llama', Rl), ('chain', chain)):
    auto = wrong = 0
    for g in GROUPS.values():
        tr = [R[i] for i in range(len(R)) if i not in g]; best = None
        for t in (0.80, 0.90, 0.95, 0.99, 1.00):
            S = [r for r in tr if r['answered'] and r['conf'] >= t]
            if not S: continue
            p = sum(r['ok'] for r in S) / len(S)
            if best is None or p > best[0] + 1e-12: best = (p, t)
        te = [R[i] for i in g if R[i]['answered'] and R[i]['conf'] >= best[1]]
        auto += len(te); wrong += sum(not r['ok'] for r in te)
    gr = [r for r in R if r['level'] == 'green']
    P(f'  {nm}: baseline LOMO tu chot {auto}, sai lot {wrong} (precision {100*(auto-wrong)/max(auto,1):.1f}%)'
      f' | tier tu chot {len(gr)}, sai lot {sum(not r["ok"] for r in gr)} (precision {100*sum(r["ok"] for r in gr)/max(len(gr),1):.1f}%)')

if SUF:
    open(f'{V}/ket-qua-v2-{TAG}.txt', 'w', encoding='utf-8').write('\n'.join(OUT) + '\n'); sys.exit()
P('\n=== D. SO LIEU BAN NOP (09/11, doc cua chuoi ngay 09/11) TINH LAI THEO GROUND TRUTH', TF, 'VA CI THEO TRAN ===')
PI = {r['f']: r for r in json.load(open(f'{E}/paper/per-image.json', encoding='utf-8'))}
LK = {r['id']: r for r in json.loads(open(f'{E}/likert-data.js', encoding='utf-8').read()[len('window.DATA = '):].rstrip().rstrip(';'))}
ok0 = np.array([LK[f]['ai'] == TRUTH[f] for f in FILES])
P('  dung ca anh (dem):', pct(int(ok0.sum()), len(FILES)), '| khac ban nop o:', [f for f in FILES if bool(LK[f]['ai'] == TRUTH[f]) != PI[f]['ok']])
c0 =np.array([PI[f]['conf'] if PI[f]['conf'] is not None else 0.0 for f in FILES])
a0 = np.array([PI[f]['conf'] is not None for f in FILES]); g0 = np.array([PI[f]['prod'] == 'green' for f in FILES])
P('  dung ca anh:', fm(cboot(lambda o: o.mean(), ok0)))
P('  AUROC:', fm(cboot(lambda c, o: auroc(c, o), c0, ok0), 1, 2))
for nm, sel in (('conf>=0.95', a0 & (c0 >= 0.95)), ('tier green', g0)):
    P(f'  {nm}: precision', fm(cboot(prec, ok0, sel)), '| sai lot', int((sel & ~ok0).sum()))
dif = cboot(lambda o, s1, s2: float((s1 & ~o).sum() - (s2 & ~o).sum()), ok0, a0 & (c0 >= 0.95), g0)
P(f'  so sai lot (conf>=0.95) - (tier): {dif[0]:.0f} [cluster {dif[1]:.0f}; {dif[2]:.0f}]')
P('  1 anh/tran: dung ca anh', fm(one_per_match(lambda o: o.mean(), ok0)))
for nm, sel in (('conf>=0.95', a0 & (c0 >= 0.95)), ('tier green', g0)):
    P(f'    {nm}: precision', fm(one_per_match(prec, ok0, sel)), f'| sai lot TB {one_per_match(lambda o, s: float((s & ~o).sum()), ok0, sel)[0]:.2f}')
P('\n=== E. DONG THUAN HAI NGUOI GAN (1: Tuan Anh, 2: Claude doc bang mat) ===')
T1 = {}
for l in open(f'{E}/graded-59.txt', encoding='utf-8'):
    f, t, *_ = l.strip().split('|'); T1[f] = [[int(v) for v in s.strip().split('-')] for s in t.split(';')]
T2 = json.load(open(f'{E}/likert-truth-claude.json', encoding='utf-8'))
P('  trung ti so ca anh:', pct(sum(T1[f] == T2[f] for f in FILES), len(FILES)))
P('  trung van:', pct(sum(setsok(T2[f], T1[f])[0] for f in FILES), sum(setsok(T2[f], T1[f])[1] for f in FILES)))
P('  trung o diem:', pct(sum(cells(T2[f], T1[f])[0] for f in FILES), sum(cells(T2[f], T1[f])[1] for f in FILES)))
for nm, R in (('chain 09/11', [dict(ai=LK[f]['ai']) for f in FILES]), ('gemini 01/12', Rg), ('llama 01/12', Rl)):
    y1 = np.array([r['ai'] == T1[f] for r, f in zip(R, FILES)]); y2 = np.array([r['ai'] == T2[f] for r, f in zip(R, FILES)])
    po = (y1 == y2).mean(); pe = y1.mean()*y2.mean() + (1-y1.mean())*(1-y2.mean())
    P(f'  nhan dung/sai cua {nm}: dong thuan {100*po:.1f}%, Cohen kappa = {(po-pe)/(1-pe):.3f}')
open(f'{V}/ket-qua-v2-{TAG}.txt', 'w', encoding='utf-8').write('\n'.join(OUT) + '\n')
