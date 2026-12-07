import json,re
d=json.load(open('extracted.json'))
body=d['const']
CHECKED='2026-12-02'
out=[]; js={'articles':[],'amendments':[]}
out.append('''# The Constitution of the United States — DRAFT (root of the 🇺🇸 heart)

**Status:** DRAFT, for the Keeper's review. On main since 2026-12-04.

## Source header

| Part | Official source (primary) | Page last reviewed by source | Checked |
| --- | --- | --- | --- |
| Preamble, Articles I–VII, signers | [National Archives — The Constitution: A Transcription](https://www.archives.gov/founding-docs/constitution-transcript) | Sep 8, 2026 | 2026-12-02 (America/Los_Angeles) |
| Amendments I–X (Bill of Rights, as ratified Dec 15, 1791) | [National Archives — The Bill of Rights: A Transcription](https://www.archives.gov/founding-docs/bill-of-rights-transcript) | Nov 23, 2026 | 2026-12-02 |
| Amendments XI–XXVII | [National Archives — Amendments 11-27](https://www.archives.gov/founding-docs/amendments-11-27) | Nov 20, 2025 | 2026-12-02 |
| Second-source diff | [GPO / govinfo — House Document 110-50, *The Constitution of the United States of America, As Amended*](https://www.govinfo.gov/content/pkg/CDOC-110hdoc50/pdf/CDOC-110hdoc50.pdf) | (2007 edition) | 2026-12-02 |

Text was extracted programmatically from the National Archives pages, not retyped. Spelling, capitalization and punctuation are the Archives' transcription of the original (Articles) and of the ratified amendments. Archives editorial notes (marked *Archives note*) are kept because they say which clauses later amendments changed. See `VERIFICATION.md` for the diff result and the amendment count check.

*constitution.congress.gov (Constitution Annotated) refused automated fetch (HTTP 403 bot check) on 2026-12-02, so it was not used as a diff source.*

---
''')
out.append('*Archives note:* '+d['const_note'].replace('Note: ','',1)+'\n')
cur=None; art=None;sec=None
for x in body:
    m=re.match(r'^Article\. ([IVX]+)\.$',x)
    if m:
        out.append(f'\n## Article {m.group(1)}\n'); art={'article':m.group(1),'sections':[]}; js['articles'].append(art); sec=None; continue
    m=re.match(r'^Section\. (\d+)\.$',x)
    if m:
        out.append(f'\n### Section {m.group(1)}\n'); sec={'section':int(m.group(1)),'paragraphs':[]}; art['sections'].append(sec); continue
    if art is None:
        if x.startswith('We the People'):
            out.append('## Preamble\n'); out.append(x+'\n'); js['preamble']=x
        continue
    out.append(x+'\n')
    if sec: sec['paragraphs'].append(x)
    else: art.setdefault('text',[]).append(x)
# signers: after Article VII we have text then attestation... captured under Article VII 'text'
# amendments
out.append('\n---\n\n# Amendments I–X (the Bill of Rights)\n')
out.append('*Archives note:* '+d['bor_note'].replace('Note: ','',1)+'\n')
out.append('*Archives note:* The 1789 joint resolution actually proposed twelve amendments; the first two were not ratified at that time (the second was ratified in 1992 as the 27th Amendment). Only the ten ratified in 1791 appear below.\n')
bor=d['bor']; i=0
def roman(n):
    r=''
    for v,s in [(10,'X'),(9,'IX'),(5,'V'),(4,'IV'),(1,'I')]:
        while n>=v: r+=s; n-=v
    return r
for k in range(0,len(bor),2):
    h=bor[k]; t=bor[k+1]
    m=re.match(r'^Amendment ([IVX]+)$',h); assert m,h
    out.append(f'\n## Amendment {m.group(1)}\n'); out.append(t+'\n')
    js['amendments'].append({'number':len(js['amendments'])+1,'roman':m.group(1),'ratified':'1791-12-15','paragraphs':[t],'source':'https://www.archives.gov/founding-docs/bill-of-rights-transcript'})
out.append('\n---\n\n# Amendments XI–XXVII\n')
cur=None
for x in d['am']:
    m=re.match(r'^AMENDMENT ([IVXL]+)$',x)
    if m:
        out.append(f'\n## Amendment {m.group(1)}\n'); cur={'number':len(js['amendments'])+1,'roman':m.group(1),'meta':[],'sections':[],'paragraphs':[],'source':'https://www.archives.gov/founding-docs/amendments-11-27'}; js['amendments'].append(cur); continue
    m=re.match(r'^Section\. (\d+)\.$',x)
    if m: out.append(f'\n### Section {m.group(1)}\n'); continue
    if x.startswith(('Passed by Congress','Originally proposed')):
        out.append(f'*{x}*\n'); cur['meta'].append(x); continue
    if x.startswith('Note:'):
        out.append('*Archives note:* '+x[5:].strip()+'\n'); cur['meta'].append(x); continue
    if x.startswith('*'):
        out.append('*Archives note:* '+x.lstrip('*').strip()+'\n'); cur['meta'].append(x); continue
    out.append(x+'\n'); cur['paragraphs'].append(x)
open('constitution.md','w').write('\n'.join(out))
for a in js['amendments']:
    assert a['roman']==roman(a['number']),(a['roman'],a['number'])
js['source']={'archives':['https://www.archives.gov/founding-docs/constitution-transcript','https://www.archives.gov/founding-docs/bill-of-rights-transcript','https://www.archives.gov/founding-docs/amendments-11-27'],'checked':CHECKED,'status':'DRAFT'}
json.dump(js,open('constitution.json','w'),indent=1,ensure_ascii=False)
print(len(js['amendments']),[len(a['sections']) for a in js['articles']])
