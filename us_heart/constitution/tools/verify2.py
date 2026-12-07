import json,re,difflib
g=open('raw/gpo_plain.txt').read()
start=g.index('WE THE PEOPLE of the United States'); end=g.index('ARTICLE [XXVII.]')+2500
reg=g[start:end]
reg='\n'.join(l for l in reg.split('\n') if 'VerDate' not in l and not re.match(r'^\s*\d+\s*$',l))
def words(s): return re.findall(r"[a-z0-9]+",s.lower())
js=json.load(open('constitution.json'))
ours=[js['preamble']]
for a in js['articles']:
    for s in a.get('sections',[]): ours+=s['paragraphs']
    ours+=a.get('text',[])
for a in js['amendments']: ours+=a['paragraphs']
A=words(' '.join(ours)); B=words(reg)
print(len(A),len(B))
sm=difflib.SequenceMatcher(None,A,B,autojunk=False)
out=[]
for tag,i1,i2,j1,j2 in sm.get_opcodes():
    if tag=='equal': continue
    if tag=='insert': continue
    out.append((tag,' '.join(A[max(0,i1-4):i1]),'[['+' '.join(A[i1:i2])+']]','GPO:'+' '.join(B[j1:j2])[:100]))
print(len(out))
for o in out: print(o)
