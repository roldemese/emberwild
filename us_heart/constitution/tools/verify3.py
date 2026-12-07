import json,re,difflib,html
t=open('raw/senate_constitution.html').read()
t=re.sub(r'<(script|style)[\s\S]*?</\1>','',t); t=re.sub(r'<[^>]+>',' ',t); t=html.unescape(t)
s=t.index('We the People of the United States')
reg=t[s:]
def words(x): return re.findall(r"[a-z0-9]+",x.lower())
js=json.load(open('constitution.json'))
ours=[js['preamble']]
for a in js['articles']:
    for x in a.get('sections',[]): ours+=x['paragraphs']
    ours+=a.get('text',[])
for a in js['amendments']: ours+=a['paragraphs']
A=words(' '.join(ours)); B=words(reg)
print(len(A),len(B))
sm=difflib.SequenceMatcher(None,A,B,autojunk=False)
eq=sum(i2-i1 for tag,i1,i2,j1,j2 in sm.get_opcodes() if tag=='equal'); print('equal words',eq,'of',len(A))
for tag,i1,i2,j1,j2 in sm.get_opcodes():
    if tag in('replace','delete'):
        print(tag,' '.join(A[max(0,i1-4):i1]),'[[',' '.join(A[i1:i2])[:200],']] SENATE:',' '.join(B[j1:j2])[:100])
