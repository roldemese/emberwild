import json,datetime
C='2026-12-02'
WH='https://www.whitehouse.gov/administration/cabinet/'
E=[]
def add(id,branch,group,office,holder,status,sources,note=''):
    E.append(dict(id=id,branch=branch,group=group,office=office,holder=holder,status=status,sources=sources,checked=C,note=note))
# status: VERIFIED-2 (two official sources), VERIFIED-1 (one official source), ACTING, VACANT, UNVERIFIED
WHP='https://www.whitehouse.gov/administration/donald-j-trump/'; VPU='https://www.whitehouse.gov/administration/jd-vance/'
add('EX-01','Executive','President','President of the United States','Donald J. Trump','VERIFIED-1',[WHP],'Constitution Art. II. Title as shown on whitehouse.gov.')
add('EX-02','Executive','Vice President','Vice President of the United States','JD Vance','VERIFIED-2',[VPU,'https://www.senate.gov/senators/leadership.htm'],'Also President of the Senate (Art. I, s.3).')
cab=[
('EX-10','Department of State','Secretary of State','Marco Rubio','VERIFIED-2',[WH,'https://www.state.gov/biographies/marco-rubio'],'state.gov: 72nd Secretary, Jan 21, 2025 to present.'),
('EX-11','Department of the Treasury','Secretary of the Treasury','Scott Bessent','VERIFIED-2',[WH,'https://home.treasury.gov/about/general-information/officials'],''),
('EX-12','Department of War (statutory name: Department of Defense)','Secretary of War (statutory title: Secretary of Defense)','Pete Hegseth','VERIFIED-2',[WH,'https://www.war.gov/About/Leadership/'],'whitehouse.gov and war.gov use "Secretary of War". 3 U.S.C. 19(d)(1) text I read still says "Secretary of Defense". Whether Congress changed the statutory name is UNVERIFIED.'),
('EX-13','Department of Justice','Attorney General','Todd Blanche','VERIFIED-2',[WH,'https://www.justice.gov/ag','https://www.congress.gov/nomination/119th-congress/1078'],'Senate confirmed 50-49 on 2026-08-08 (congress.gov PN1078). justice.gov profile says sworn in Aug 10, 2026 after serving as Acting AG; no longer acting.'),
('EX-14','Department of the Interior','Secretary of the Interior','Doug Burgum','VERIFIED-2',[WH,'https://www.doi.gov/secretary-doug-burgum'],'doi.gov: 55th Secretary.'),
('EX-15','Department of Agriculture','Secretary of Agriculture','Brooke Rollins','VERIFIED-1',[WH],'usda.gov pages were not reachable (404/403). Single official source.'),
('EX-16','Department of Commerce','Secretary of Commerce','Howard Lutnick','VERIFIED-2',[WH,'https://www.commerce.gov/about/leadership'],''),
('EX-17','Department of Labor','Secretary of Labor','Keith Sonderling','VERIFIED-2',[WH,'https://www.dol.gov/agencies/osec'],'dol.gov: confirmed by the Senate Sept 30, 2026, sworn in Oct 2, 2026 (no longer Acting Secretary). He is also concurrently Acting Director of the U.S. Office of Government Ethics (designated June 2026) per dol.gov.'),
('EX-18','Department of Health and Human Services','Secretary of Health and Human Services','Robert F. Kennedy, Jr.','VERIFIED-2',[WH,'https://www.hhs.gov/about/leadership/index.html'],'hhs.gov: 26th Secretary.'),
('EX-19','Department of Housing and Urban Development','Secretary of Housing and Urban Development','Scott Turner','VERIFIED-1',[WH],'hud.gov leadership page returned no readable names. Single official source.'),
('EX-20','Department of Transportation','Secretary of Transportation','Sean Duffy','VERIFIED-1',[WH],'transportation.gov not reachable (404/403/timeout). Single official source.'),
('EX-21','Department of Energy','Secretary of Energy','Chris Wright','VERIFIED-2',[WH,'https://www.energy.gov/leadership'],''),
('EX-22','Department of Education','Secretary of Education','Linda McMahon','VERIFIED-1',[WH],'ed.gov pages not reachable (403/timeout). Single official source.'),
('EX-23','Department of Veterans Affairs','Secretary of Veterans Affairs','Doug Collins','VERIFIED-2',[WH,'https://www.va.gov/opa/bios/'],'va.gov staff index lists "Douglas A. Collins" with no title shown in the text I read; matched by name only.'),
('EX-24','Department of Homeland Security','Secretary of Homeland Security','Markwayne Mullin','VERIFIED-2',[WH,'https://www.dhs.gov/leadership','https://www.congress.gov/nomination/119th-congress/858'],'Senate confirmed 54-45 on 2026-03-23; sworn in Mar 24, 2026 (dhs.gov release). 9th Secretary.'),
]
for id,dep,title,name,st,src,note in cab:
    add(id,'Executive','Cabinet department',f'{title} — {dep}',name,st,src,note)
cl=[
('EX-30','Office of Management and Budget','Director of the Office of Management and Budget','Russ Vought','VERIFIED-1',[WH],'whitehouse.gov bio: 44th OMB Director. whitehouse.gov/omb page was fetched but did not show a name.'),
('EX-31','United States Trade Representative','United States Trade Representative','Jamieson Greer','VERIFIED-1',[WH],'ustr.gov not reachable (404).'),
('EX-32','Environmental Protection Agency','Administrator of the Environmental Protection Agency','Lee Zeldin','VERIFIED-2',[WH,'https://www.epa.gov/aboutepa/epa-administrator'],'epa.gov: sworn in as 17th Administrator Jan 29, 2025.'),
('EX-33','Central Intelligence Agency','Director of the Central Intelligence Agency','John Ratcliffe','VERIFIED-1',[WH],'cia.gov not reachable (404).'),
('EX-34','Office of the Director of National Intelligence','Director of National Intelligence','Jay Clayton','VERIFIED-2',[WH,'https://www.dni.gov/index.php/who-we-are/leadership'],'Sworn in as 9th DNI on Aug 3, 2026 per dni.gov. Senate confirmation not checked this run (UNVERIFIED).'),
('EX-35','Small Business Administration','Administrator of the Small Business Administration','Kelly Loeffler','VERIFIED-2',[WH,'https://www.sba.gov/about-sba/organization/sba-leadership/'],''),
]
for id,dep,title,name,st,src,note in cl:
    add(id,'Executive','Cabinet-level / key agency',f'{title} — {dep}',name,st,src,note)
dep=[
('EX-40','Treasury','Deputy Secretary of the Treasury','Francis Brooke','https://home.treasury.gov/about/general-information/officials'),
('EX-41','Energy','Deputy Secretary of Energy','James Danly','https://www.energy.gov/leadership'),
('EX-42','Homeland Security','Deputy Secretary of Homeland Security','Troy Edgar','https://www.dhs.gov/leadership'),
('EX-43','Commerce','Deputy Secretary of Commerce','Paul M. Dabbar','https://www.commerce.gov/about/leadership'),
('EX-44','Veterans Affairs','Deputy Secretary of Veterans Affairs','Paul R. Lawrence, Ph.D.','https://www.va.gov/opa/bios/'),
('EX-45','Small Business Administration','Deputy Administrator, SBA','William (Bill) Briggs','https://www.sba.gov/about-sba/organization/sba-leadership/'),
('EX-46','ODNI','Principal Deputy Director of National Intelligence','Aaron Lukas','https://www.dni.gov/index.php/who-we-are/leadership'),
('EX-47','War','Deputy Secretary of War (Defense)','Steve Feinberg','https://www.war.gov/About/Leadership/'),
]
for id,d,title,name,src in dep:
    note='war.gov lists "HON Steve Feinberg" in the top-leaders row; title not printed beside the name in the text I read, so title is inferred from the page layout (second civilian leader): UNVERIFIED title.' if id=='EX-47' else 'Listed on the agency\'s own leadership page. Single source.'
    add(id,'Executive','Deputies',title,name,'VERIFIED-1' if id!='EX-47' else 'UNVERIFIED',[src],note)
hhs='https://www.hhs.gov/about/leadership/index.html'
hn='hhs.gov leadership page footer reads "Content last reviewed February 21, 2025" although the list is clearly newer; treat as single-source.'
for id,t,n,st in [
 ('EX-50','Surgeon General of the United States',None,'VACANT'),
 ('EX-51','Assistant Secretary, Substance Abuse and Mental Health Services Administration (SAMHSA)',None,'VACANT'),
 ('EX-52','Commissioner of Food and Drugs, FDA','Kyle Diamantas, JD','ACTING'),
 ('EX-53','Director, Centers for Disease Control and Prevention (CDC)','Erica Schwartz, MD, MPH, JD','VERIFIED-1'),
 ('EX-54','Administrator, Centers for Medicare & Medicaid Services (CMS)','Mehmet Oz, MD, MBA','VERIFIED-1'),
 ('EX-55','Director, National Institutes of Health (NIH)','Jay Bhattacharya, MD, PhD','VERIFIED-1')]:
    add(id,'Executive','Key agencies (HHS)',t,n or 'VACANT',st,[hhs],hn)
# Legislative
HL='https://www.house.gov/leadership'; SL='https://www.senate.gov/senators/leadership.htm'
leg=[
('LG-01','Speaker of the House','Rep. Mike Johnson',HL,'Second in the line of succession (3 U.S.C. 19(a)).'),
('LG-02','House Majority Leader','Rep. Steve Scalise',HL,''),
('LG-03','House Majority Whip','Rep. Tom Emmer',HL,''),
('LG-04','House Democratic Leader','Rep. Hakeem Jeffries',HL,''),
('LG-05','House Democratic Whip','Rep. Katherine Clark',HL,''),
('LG-06','President pro tempore of the Senate','Sen. Chuck Grassley (R-IA)',SL,'Third in the line of succession (3 U.S.C. 19(b)).'),
('LG-07','Senate Majority Leader','Sen. John Thune (R-SD)',SL,''),
('LG-08','Senate Majority Whip','Sen. John Barrasso (R-WY)',SL,''),
('LG-09','Senate Democratic Leader','Sen. Charles E. Schumer (D-NY)',SL,''),
('LG-10','Senate Democratic Whip','Sen. Richard J. Durbin (D-IL)',SL,''),
]
for id,o,h,s,n in leg: add(id,'Legislative','Leadership',o,h,'VERIFIED-1',[s],(n+' ' if n else '')+'119th Congress leadership as listed on the chamber\'s own page.')
add('LG-00','Legislative','Leadership','President of the Senate','JD Vance (Vice President)','VERIFIED-1',[SL],'Constitution Art. I, s.3; listed on senate.gov as the Constitutionally Mandated Officer.')
# Judicial
SC='https://www.supremecourt.gov/about/biographies.aspx'; SM='https://www.supremecourt.gov/about/members_text.aspx'
jud=[('JD-01','Chief Justice of the United States','John G. Roberts, Jr.','took seat Sept 29, 2005 (appointed by G. W. Bush)'),
('JD-02','Associate Justice','Clarence Thomas','took seat Oct 23, 1991 (G. H. W. Bush)'),
('JD-03','Associate Justice','Samuel A. Alito, Jr.','took seat Jan 31, 2006 (G. W. Bush)'),
('JD-04','Associate Justice','Sonia Sotomayor','took seat Aug 8, 2009 (Obama)'),
('JD-05','Associate Justice','Elena Kagan','took seat Aug 7, 2010 (Obama)'),
('JD-06','Associate Justice','Neil M. Gorsuch','took seat Apr 10, 2017 (Trump)'),
('JD-07','Associate Justice','Brett M. Kavanaugh','took seat Oct 6, 2018 (Trump)'),
('JD-08','Associate Justice','Amy Coney Barrett','took seat Oct 27, 2020 (Trump)'),
('JD-09','Associate Justice','Ketanji Brown Jackson','judicial oath June 30, 2022 (Biden)')]
for id,o,h,n in jud: add(id,'Judicial','Supreme Court',o,h,'VERIFIED-2',[SC,SM],n+'. Nine seats, all filled.')
# succession
SUCC=[('1','Vice President','EX-02','3 U.S.C. 19 applies when both President and VP offices are vacant; VP acts under Amendment XXV s.1/Art. II s.1.'),
('2','Speaker of the House','LG-01',''),('3','President pro tempore of the Senate','LG-06','')]
dept_order=[('4','EX-10'),('5','EX-11'),('6','EX-12'),('7','EX-13'),('8','EX-14'),('9','EX-15'),('10','EX-16'),('11','EX-17'),('12','EX-18'),('13','EX-19'),('14','EX-20'),('15','EX-21'),('16','EX-22'),('17','EX-23'),('18','EX-24')]
byid={e['id']:e for e in E}
succ=[]
for n,o,i,note in SUCC: succ.append(dict(position=int(n),office=o,holder=byid[i]['holder'],entry=i,status=byid[i]['status'],note=note))
for n,i in dept_order:
    e=byid[i]; succ.append(dict(position=int(n),office=e['office'].split(' — ')[0],holder=e['holder'],entry=i,status=e['status'],note=''))
STAT='https://uscode.house.gov/download/releasepoints/us/pl/119/73/xml_usc03@119-73.zip'
out=dict(title='Federal government tree — DRAFT',status='DRAFT, on main since 2026-12-04',checked=C,timezone='America/Los_Angeles',
 constitution=dict(path='../constitution/constitution.md',note='Root document: Preamble, Articles I-VII, 27 Amendments'),
 succession=dict(statute='3 U.S.C. 19(a),(b),(d)(1)',source=STAT,source_note='Official OLRC US Code release point "Current through 119-73" (created 2026-03-26); I did not confirm whether later public laws amended section 19.',order=succ,
   caveats=['Section 19(d) applies only to officers appointed with Senate advice and consent, who are not under impeachment, and who are eligible under the Constitution (3 U.S.C. 19(e)). Eligibility and confirmation were NOT checked for every officer.','Acting officials are not in the line under 19(d) unless they are the Senate-confirmed Secretary.']),
 entries=E)
json.dump(out,open('federal_tree.json','w'),indent=1,ensure_ascii=False)
# markdown
from collections import Counter
cnt=Counter(e['status'] for e in E)
md=[f'''# Federal government tree — DRAFT (🌳🇺🇸 heart)

**Status:** DRAFT. On main since 2026-12-04. Checked **2026-12-02** (America/Los_Angeles). Verified info only: every name below comes from an official .gov page I read on that date. Anything I could not confirm is marked UNVERIFIED.

**Root:** [The Constitution](../constitution/constitution.md) (Preamble, Articles I–VII, 27 Amendments).

## Status key
- **VERIFIED-2**: two separate official .gov pages agree.
- **VERIFIED-1**: one official .gov page (usually whitehouse.gov Cabinet page); the agency's own site was unreachable or showed no name.
- **ACTING** / **VACANT**: as the agency page states.
- **UNVERIFIED**: not confirmed.

## Counts
Entries: {len(E)} — VERIFIED-2: {cnt['VERIFIED-2']}, VERIFIED-1: {cnt['VERIFIED-1']}, ACTING: {cnt['ACTING']}, VACANT: {cnt['VACANT']}, UNVERIFIED: {cnt['UNVERIFIED']}.

## Notable
- Acting: FDA Commissioner (Kyle Diamantas, hhs.gov). Labor Secretary Sonderling is confirmed, but is also Acting Director of the Office of Government Ethics.
- Vacant: U.S. Surgeon General; SAMHSA Assistant Secretary (hhs.gov).
- The Attorney General, Secretary of Labor, DHS Secretary and DNI are all recent changes (2026). The AG and DHS Secretary are Senate-confirmed per congress.gov; Labor per dol.gov; DNI confirmation not checked.
- "Department of War": the White House and war.gov use it; the statute I read still says Defense.

## Constitutional root
The Constitution creates the three branches: Congress (Art. I), the President (Art. II) and the federal courts (Art. III). Amendment XXV covers presidential vacancy and disability; Amendment XX covers terms.
''']
def table(rows):
    s='| ID | Office | Holder | Status | Official source(s) | Note |\n|---|---|---|---|---|---|\n'
    for e in rows:
        src='<br>'.join(f'[{u.split("//")[1].split("/")[0]}]({u})' for u in e['sources'])
        s+=f"| {e['id']} | {e['office']} | {e['holder']} | {e['status']} | {src} | {e['note']} |\n"
    return s
for br in ['Executive','Legislative','Judicial']:
    md.append(f'\n## {br} branch\n')
    groups=[]
    for e in E:
        if e['branch']==br and e['group'] not in groups: groups.append(e['group'])
    for g in groups:
        md.append(f'\n### {g}\n\n'+table([e for e in E if e['branch']==br and e['group']==g]))
md.append(f'''
## Presidential succession — 3 U.S.C. 19

Source: [Title 3 U.S. Code § 19, OLRC release point 119-73]({STAT}) (official, uscode.house.gov), read 2026-12-02. This release point is dated 2026-03-26; I did not confirm whether later laws changed § 19. Order: Vice President (acts as President under Art. II and Amend. XXV), then Speaker (§ 19(a)), President pro tempore (§ 19(b)), then the department Secretaries in the list at § 19(d)(1).

| # | Office | Current holder | Status |
|---|---|---|---|
''')
for s in succ: md.append(f"| {s['position']} | {s['office']} | {s['holder']} | {s['status']} |\n")
md.append('''
**Caveats.** § 19(d) reaches only Senate-confirmed officers, not under impeachment, and eligible under the Constitution (§ 19(e)). I did not check each officer's eligibility, and I confirmed Senate confirmation only for State (99-0, state.gov), Attorney General, DHS and Labor. For the others it is UNVERIFIED in this draft. An acting official does not move up the line under § 19(d).

## Not covered in this step
Chief of Staff, U.N. Ambassador and other cabinet-rank White House staff (not on the Cabinet page I read); Deputy Attorney General and most other deputies; independent commissions; the Federal Reserve; career staff. All are open for the Keeper to steer.
''')
open('federal_tree.md','w').write(''.join(md))
print(cnt,len(E))
