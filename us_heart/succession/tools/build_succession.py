"""Builds succession/SUCCESSION_LINE.md + succession.json from evidence/congress/nominations_119_subset.json
and federal_tree/federal_tree.json. Nothing is filled from memory: every confirmation row comes from the
Congress.gov record (PN number, date, vote)."""
import json, re, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
noms = json.load(open(f'{R}/evidence/congress/nominations_119_subset.json'))['nominations']
CHK = '2026-12-03'
def pn(c):
    for n in noms:
        if n['citation'] == c: return n
    raise SystemExit('missing ' + c)
def vote(t):
    m = re.search(r'(\d+) - (\d+)', t); return f"{m.group(1)}-{m.group(2)}" if m else ''
line = [
 (1,'Vice President','JD Vance','elected (12th Amendment / Art. II); no Senate confirmation', None),
 (2,'Speaker of the House','Mike Johnson','elected by the House; no Senate confirmation', None),
 (3,'President pro tempore of the Senate','Chuck Grassley','elected by the Senate; no confirmation', None),
 (4,'Secretary of State','Marco Rubio',None,'PN11-13'),
 (5,'Secretary of the Treasury','Scott Bessent',None,'PN11-1'),
 (6,'Secretary of Defense (secondary title: Secretary of War, EO 14347)','Peter Hegseth',None,'PN11-7'),
 (7,'Attorney General','Todd Blanche',None,'PN1078'),
 (8,'Secretary of the Interior','Douglas Burgum',None,'PN11-3'),
 (9,'Secretary of Agriculture','Brooke Rollins',None,'PN11-12'),
 (10,'Secretary of Commerce','Howard Lutnick',None,'PN11-9'),
 (11,'Secretary of Labor','Keith Sonderling',None,'PN1129'),
 (12,'Secretary of Health and Human Services','Robert F. Kennedy Jr.',None,'PN11-8'),
 (13,'Secretary of Housing and Urban Development','Eric Turner',None,'PN11-14'),
 (14,'Secretary of Transportation','Sean Duffy',None,'PN11-6'),
 (15,'Secretary of Energy','Christopher Wright',None,'PN11-15'),
 (16,'Secretary of Education','Linda McMahon',None,'PN11-10'),
 (17,'Secretary of Veterans Affairs','Douglas Collins',None,'PN11-5'),
 (18,'Secretary of Homeland Security','Markwayne Mullin',None,'PN858'),
]
# Eligibility (Art. II, cl. 5: natural-born citizen, 35+, 14 yrs U.S. resident). Only what an official page states.
elig = {
 'Marco Rubio': ('PARTIAL', 'state.gov bio (checked 2026-12-03): "born in Miami, Florida in 1971" -> U.S.-born and over 35. 14-year residency not stated (UNVERIFIED part).'),
 'Sean Duffy': ('PARTIAL', 'whitehouse.gov cabinet page: "born and raised in Hayward, Wisconsin" (U.S. birth). Age not stated.'),
}
rows = []
for o, office, name, note, c in line:
    r = {'order': o, 'office': office, 'holder': name, 'checked': CHK}
    if c:
        n = pn(c); la = n['latestAction']
        ok = la['text'].startswith('Confirmed')
        r.update(pn=c, description=n['description'], confirmed=la['actionDate'] if ok else None, vote=vote(la['text']),
                 source=f"https://www.congress.gov/nomination/119th-congress/{c[2:].replace('-','/')}",
                 confirmation_status='VERIFIED' if ok else 'UNVERIFIED')
    else:
        r.update(confirmation_status='N/A', note=note, source='federal_tree/federal_tree.json (house.gov / senate.gov / whitehouse.gov, checked 2026-12-02)')
    e = elig.get(name, ('UNVERIFIED', 'No official page read states birthplace, age, and residency.'))
    r['eligibility'] = e[0]; r['eligibility_note'] = e[1]
    rows.append(r)
json.dump({'checked': CHK, 'statute': '3 U.S.C. 19, OLRC release point 119-149', 'line': rows}, open(f'{R}/succession/succession.json','w'), indent=1)
md = []
for r in rows:
    if r.get('pn'):
        conf = f"{r['confirmation_status']}: confirmed {r['confirmed']}, vote {r['vote']}, [{r['pn']}]({r['source']})"
    else:
        conf = r['note']
    md.append(f"| {r['order']} | {r['office']} | {r['holder']} | {conf} | {r['eligibility']}: {r['eligibility_note']} |")
open(f'{R}/succession/_table.md','w').write('\n'.join(md)+'\n')
print(sum(r['confirmation_status']=='VERIFIED' for r in rows), 'confirmations verified;', sum(r['eligibility']=='UNVERIFIED' for r in rows), 'eligibility UNVERIFIED')
