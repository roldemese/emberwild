import re,html,json,datetime
R='raw/'
def lines(f):
    t=open(R+f).read()
    t=re.sub(r'<(script|style)[\s\S]*?</\1>','',t)
    t=re.sub(r'<(p|div|h\d|li|br|tr)[^>]*>','\n',t); t=re.sub(r'<[^>]+>','',t); t=html.unescape(t)
    return [re.sub(r'\s+',' ',x).strip() for x in t.split('\n') if x.strip()]
c=lines('www_archives_gov_founding-docs_constitution-transcript.html')
b=lines('www_archives_gov_founding-docs_bill-of-rights-transcript.html')
a=lines('www_archives_gov_founding-docs_amendments-11-27.html')
# constitution body: from note (43) to line 211 inclusive
ci=c.index('The Constitution of the United States: A Transcription')
body=c[ci+2:c.index('For biographies of the non-signing delegates to the Constitutional Convention, see the Founding Fathers page.')]
note=body[0]; body=body[1:]
# bill of rights ratified amendments I-X
bi=b.index('Amendment I'); be=b.index('Amendments 11-27',bi)
bor=b[bi-1:be]  # includes "The U.S. Bill of Rights"? check
bnote=b[bi-1]
bor=b[bi:be]
# amendments 11-27
ai=a.index('AMENDMENT XI'); ae=a.index('Back to Constitution Main Page')
am=a[ai:ae]
json.dump({'const_note':note,'const':body,'bor_note':bnote,'bor':bor,'am':am},open('extracted.json','w'),indent=1)
print(note[:400]);print(bnote[:500]);print(len(body),len(bor),len(am))
