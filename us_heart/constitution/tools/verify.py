import json,re
g=open('raw/gpo_plain.txt').read()
gs=g.split('\n')
# constitution + amendments region: from preamble to start of analytical index (line ~2100+)
start=g.index('WE THE PEOPLE of the United States')
end=g.index('ARTICLE [XXVII.]')+3000
reg=g[start:end]
def norm(s): return re.sub(r'[^a-z0-9]','',s.lower().replace('ſ','s'))
G=norm(reg)
js=json.load(open('constitution.json'))
items=[('Preamble',js['preamble'])]
for a in js['articles']:
    for s in a.get('sections',[]):
        for i,p in enumerate(s['paragraphs']): items.append((f"Art {a['article']} s{s['section']} p{i+1}",p))
    for i,p in enumerate(a.get('text',[])): items.append((f"Art {a['article']} text p{i+1}",p))
for a in js['amendments']:
    for i,p in enumerate(a['paragraphs']): items.append((f"Amend {a['roman']} p{i+1}",p))
ok=0;bad=[]
for k,p in items:
    n=norm(p)
    if n in G: ok+=1; continue
    # chunk test
    chunks=[n[i:i+40] for i in range(0,len(n),40)]
    miss=[c for c in chunks if c not in G]
    bad.append((k,len(miss),len(chunks),p[:90]))
print('items',len(items),'exact-match',ok,'not exact',len(bad))
for b in bad: print(b)
json.dump(bad,open('raw/diff_bad.json','w'))

print('---- details')
import difflib
for k,p in items:
    n=norm(p)
    if n in G: continue
    # find anchor: first 30 chars
    pos=G.find(n[:30])
    if pos<0: print(k,'ANCHOR MISSING'); continue
    seg=G[pos:pos+len(n)+60]
    sm=difflib.SequenceMatcher(None,n,seg,autojunk=False)
    for tag,i1,i2,j1,j2 in sm.get_opcodes():
        if tag!='equal' and not (tag=='insert' and j1>=len(n)): print(k,tag,repr(n[max(0,i1-15):i2+10]),'|GPO|',repr(seg[max(0,j1-15):j2+10]))
