# Mo phong cua so phan doi: loi lot green bi chan neu lam doi ben thang/dan (doi bi thiet co dong co phan doi).
# Gia dinh: doi bi thiet luon phan doi; ban nhap dung khong bi phan doi. Chay: python -I appeal-sim.py
import json
def load(p): return {l.split('|')[0].strip(): [[int(x) for x in s.strip().split('-')] for s in l.strip().split('|')[1].split(';')] for l in open(p, encoding='utf-8')}
def lead(ss):
    ss = [s for s in (ss or []) if s != [0, 0]]
    if not ss: return None
    a = sum(x > y for x, y in ss); b = sum(y > x for x, y in ss)
    if a != b: return 'A' if a > b else 'B'
    x, y = ss[-1]; return 'A' if x > y else 'B' if y > x else 'hoa'
SETS = {'B (59 anh)': ('graded-59-adjudicated.txt', ''), 'C (53 khung)': ('holdout-53.txt', '-h53'), 'D (18 tran)': ('multi-truth.txt', '-mm')}
tot = {}
for m in ('gemini', 'llama'):
    for nm, (tf, suf) in SETS.items():
        T = load(tf); t = json.load(open(f'tier-{m}{suf}.json', encoding='utf-8'))['images']
        g = [f for f, v in t.items() if v['level'] == 'green']; err = [f for f in g if t[f]['sets'] != T[f]]
        caught = [f for f in err if lead(t[f]['sets']) != lead(T[f])]
        left = [f for f in err if f not in caught]
        print(f'{m:6s} {nm:12s} green {len(g):2d} | loi lot {len(err):2d} | bi chan boi phan doi {len(caught)} | con lai {len(left)} (khong doi ben dan) {left}')
        k = tot.setdefault(m, [0, 0, 0, 0]); k[0] += len(g); k[1] += len(err); k[2] += len(caught); k[3] += len(left)
for m, (g, e, c, l) in tot.items(): print(f'TONG {m}: green {g}, loi lot {e}, chan duoc {c}, con lai {l} -> sai sau phan doi {l}/{g} = {100*l/g:.1f}%')
