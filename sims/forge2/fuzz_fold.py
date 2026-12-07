#!/usr/bin/env python3
"""Collision and cap check. SIMULATION. Does not edit the ref.

    python3 sims/forge2/fuzz_fold.py 3dd89d1

Counts legitimate names that share a skeleton, and tries seat, town,
and grant ids against the 128-character cap and the blank check.
Leaf stays at 0.
"""
import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]

PAIRS = [
    ["Arnie", "Amie"],
    ["Kim", "Kirn"],
    ["Carl", "CarI"],
    ["Ali", "All"],
    ["Bill", "BiII"],
    ["Ian", "lan"],
]

FIRST = [
    "James", "Mary", "John", "Patricia", "Robert", "Jennifer", "Michael", "Linda",
    "William", "Elizabeth", "David", "Barbara", "Richard", "Susan", "Joseph", "Jessica",
    "Thomas", "Sarah", "Charles", "Karen", "Christopher", "Nancy", "Daniel", "Lisa",
    "Matthew", "Betty", "Anthony", "Margaret", "Mark", "Sandra", "Donald", "Ashley",
    "Steven", "Kimberly", "Paul", "Emily", "Andrew", "Donna", "Joshua", "Michelle",
    "Kenneth", "Dorothy", "Kevin", "Carol", "Brian", "Amanda", "George", "Melissa",
    "Timothy", "Deborah", "Ronald", "Stephanie", "Edward", "Rebecca", "Jason", "Sharon",
    "Jeffrey", "Laura", "Ryan", "Cynthia", "Jacob", "Kathleen", "Gary", "Amy",
    "Nicholas", "Angela", "Eric", "Shirley", "Jonathan", "Brenda", "Stephen", "Pamela",
    "Larry", "Emma", "Justin", "Nicole", "Scott", "Helen", "Brandon", "Samantha",
    "Benjamin", "Katherine", "Samuel", "Christine", "Raymond", "Debra", "Gregory", "Rachel",
    "Alexander", "Catherine", "Patrick", "Carolyn", "Frank", "Janet", "Jack", "Ruth",
    "Dennis", "Maria", "Jerry", "Heather", "Tyler", "Diane", "Aaron", "Olivia",
    "Jose", "Julie", "Adam", "Joyce", "Nathan", "Virginia", "Henry", "Victoria",
    "Douglas", "Kelly", "Zachary", "Lauren", "Peter", "Christina", "Kyle", "Joan",
    "Noah", "Evelyn", "Ethan", "Judith", "Jeremy", "Megan", "Walter", "Andrea",
    "Christian", "Cheryl", "Keith", "Hannah", "Roger", "Jacqueline", "Terry", "Martha",
    "Austin", "Gloria", "Sean", "Teresa", "Gerald", "Ann", "Carl", "Sara",
    "Harold", "Madison", "Arthur", "Frances", "Lawrence", "Kathryn", "Dylan", "Janice",
    "Jesse", "Jean", "Bryan", "Abigail", "Billy", "Alice", "Joe", "Julia",
    "Bruce", "Judy", "Jordan", "Grace", "Albert", "Denise", "Willie", "Amber",
    "Gabriel", "Marilyn", "Alan", "Beverly", "Juan", "Danielle", "Logan", "Theresa",
    "Wayne", "Sophia", "Ralph", "Marie", "Roy", "Diana", "Eugene", "Brittany",
    "Randy", "Natalie", "Vincent", "Isabella", "Russell", "Charlotte", "Louis", "Rose",
    "Philip", "Alexis", "Bobby", "Kayla", "Johnny", "Lori", "Ian", "Kim",
    "Bill", "Ali",
]

TOWNS = [
    "Springfield", "Riverside", "Franklin", "Greenville", "Bristol", "Clinton", "Fairview",
    "Georgetown", "Salem", "Arlington", "Oxford", "Burlington", "Manchester", "Milton",
    "Newport", "Kingston", "Ashland", "Dayton", "Lexington", "Hudson", "Auburn", "Clayton",
    "Florence", "Winchester", "Dover", "Cleveland", "Jackson", "Monroe", "Marion", "Chester",
    "Centerville", "Oakland", "Portsmouth", "Richmond", "Hampton", "Exeter", "Plymouth",
    "Lancaster", "York", "Bath", "Reading", "Bedford", "Cambridge", "Windsor", "Leeds",
    "Liverpool", "Birmingham", "Glasgow", "Edinburgh", "Dublin", "Cork", "Galway", "Limerick",
    "Belfast", "Cardiff", "Swansea", "Aberdeen", "Dundee", "Inverness", "Stirling", "Perth",
    "Canberra", "Sydney", "Melbourne", "Brisbane", "Adelaide", "Hobart", "Darwin", "Auckland",
    "Wellington", "Christchurch", "Hamilton", "Dunedin", "Toronto", "Ottawa", "Vancouver",
    "Montreal", "Calgary", "Halifax", "Winnipeg", "Boston", "Chicago", "Denver", "Seattle",
    "Portland", "Dallas", "Houston", "Phoenix", "Atlanta", "Miami", "Tampa", "Orlando",
    "Detroit", "Minneapolis", "Cincinnati", "Pittsburgh", "Baltimore", "Philadelphia",
    "Buffalo", "Rochester", "Albany", "Syracuse", "Providence", "Hartford", "Newark",
    "Trenton", "Norfolk", "Charlotte", "Raleigh", "Savannah", "Charleston", "Columbia",
    "Nashville", "Memphis", "Louisville", "Knoxville", "Chattanooga", "Mobile", "Montgomery",
    "Tulsa", "Wichita", "Omaha", "Lincoln", "Boise", "Helena", "Billings", "Cheyenne",
    "Provo", "Reno", "Tacoma", "Spokane", "Anchorage", "Juneau", "Fairbanks", "Honolulu",
    "Hilo", "Madison", "Austin",
]

NODE = r"""
const root = process.argv[2]
const payload = JSON.parse(process.argv[3])
const { pathToFileURL } = await import('node:url')
const { join } = await import('node:path')
const ledger = await import(pathToFileURL(join(root, 'leaf/ledger.mjs')).href)
const rules = ledger.loadRules(join(root, 'content/leaf_rules.json'))
const { canon, beingKey, createLedger, claimSeat, openSeat, registerGrantSeries, mint, openUpkeep, stewardSpend } = ledger

function plain(value) {
  return String(value).toLowerCase().trim().replace(/\s+/g, ' ')
}

function pairsOf(names) {
  const groups = new Map()
  for (const name of names) {
    let key = ''
    try { key = canon(name) } catch (error) { key = `throw:${error.message}` }
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(name)
  }
  const found = []
  for (const [key, rows] of groups) {
    const distinct = []
    const seen = new Set()
    for (const name of rows) {
      const folded = plain(name)
      if (seen.has(folded)) continue
      seen.add(folded)
      distinct.push(name)
    }
    if (distinct.length < 2) continue
    for (let i = 0; i < distinct.length; i++) {
      for (let j = i + 1; j < distinct.length; j++) found.push([distinct[i], distinct[j], key])
    }
  }
  return found
}

function attempt(fn) {
  try {
    fn()
    return 'posted'
  } catch (error) {
    return `rejected: ${String(error.message || error).slice(0, 120)}`
  }
}

const named = payload.pairs.map(([left, right]) => {
  const book = createLedger(rules)
  const first = attempt(() => claimSeat(book, left, 1))
  const second = attempt(() => claimSeat(book, right, 2))
  const same = canon(left) === canon(right) && plain(left) !== plain(right)
  return { left, right, skeleton: canon(left), same, first, second, collide: same && second.startsWith('rejected') }
})

const census = [...new Set([...payload.first, ...payload.towns])]
const censusPairs = pairsOf(census)
const namedOnly = pairsOf(payload.pairs.flat())

const book = createLedger(rules)
openSeat(book, 1, 'Seat 1')
openUpkeep(book)
mint(book, 'seat:1', 1000, '2027-01-01', 'seed mint')
const longBeing = 'B'.repeat(200)
const longTown = 'T'.repeat(200)
const longGrant = 'G'.repeat(200)
const longMember = 'M'.repeat(200)
const paths = [
  { path: 'being id 200 chars', result: attempt(() => claimSeat(book, longBeing, 1)) },
  { path: 'being id blank', result: attempt(() => claimSeat(createLedger(rules), '   ', 1)) },
  { path: 'town name 200 chars', result: attempt(() => { openSeat(book, 2, longTown); if ((book.meta.get('seat:2').townName || '').length < 200) throw new Error('not stored') }) },
  { path: 'town name whitespace', result: attempt(() => { openSeat(book, 3, '   '); const stored = book.meta.get('seat:3').townName; if (stored) return; throw new Error('blank town stored as null') }) },
  { path: 'grant series name 200 chars', result: attempt(() => registerGrantSeries(book, longGrant, ['grant-9'])) },
  { path: 'grant series name blank', result: attempt(() => registerGrantSeries(book, '   ', ['grant-8'])) },
  { path: 'grant member 200 chars', result: attempt(() => registerGrantSeries(book, 'town-cap', [longMember])) },
  { path: 'grant member blank', result: attempt(() => registerGrantSeries(book, 'town-blank', ['   '])) },
  { path: 'request id 129 chars', result: attempt(() => stewardSpend(book, { seat: 1, townName: 'Seat 1', units: 100, date: '2027-02-01', requestId: 'r'.repeat(129), stewardRole: 'steward' })) },
  { path: 'request id 128 chars', result: attempt(() => stewardSpend(book, { seat: 1, townName: 'Seat 1', units: 100, date: '2027-02-02', requestId: 's'.repeat(128), stewardRole: 'steward' })) },
  { path: 'seat id is a long string', result: attempt(() => openSeat(book, '9'.repeat(200), 'Town')) },
]

const capSkipped = paths.filter((row) => row.result === 'posted' && /200|blank|whitespace/.test(row.path))
process.stdout.write(JSON.stringify({
  named,
  censusCount: census.length,
  firstCount: payload.first.length,
  townCount: payload.towns.length,
  censusPairs,
  namedPairCount: named.filter((row) => row.collide).length,
  censusPairCount: censusPairs.length,
  paths,
}))
"""


def run(ref):
    sha = subprocess.check_output(["git", "rev-parse", ref], cwd=REPO, text=True).strip()
    parent = Path(tempfile.mkdtemp(prefix="fuzz-fold-"))
    tree = parent / "tree"
    try:
        subprocess.check_call(["git", "worktree", "add", "--detach", "--quiet", str(tree), sha], cwd=REPO)
        script = parent / "fold.mjs"
        script.write_text(NODE)
        payload = json.dumps({"pairs": PAIRS, "first": FIRST, "towns": TOWNS})
        completed = subprocess.run(
            ["node", str(script), str(tree), payload],
            cwd=REPO, text=True, capture_output=True,
        )
        if completed.returncode != 0:
            sys.stderr.write(completed.stderr)
            sys.stderr.write(completed.stdout[-2000:])
            raise SystemExit(completed.returncode or 1)
        report = json.loads(completed.stdout)
    finally:
        subprocess.call(["git", "worktree", "remove", "--force", str(tree)], cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        shutil.rmtree(parent, ignore_errors=True)
    report["ref"] = ref
    report["sha"] = sha
    skipped = [row["path"] for row in report["paths"] if row["result"] == "posted" and "128" not in row["path"]]
    report["capSkipped"] = skipped
    report["result"] = "FAIL" if report["namedPairCount"] or report["censusPairCount"] or skipped else "PASS"
    return report


def render(report):
    lines = [f"ref {report['sha'][:12]}  {report['ref']}", ""]
    lines.append("named pairs")
    for row in report["named"]:
        flag = "COLLIDE" if row["collide"] else "apart"
        lines.append(f"  {row['left']} / {row['right']}: {flag}  skeleton {row['skeleton']!r}  second {row['second']}")
    lines.append("")
    lines.append(f"names in the census: {report['censusCount']} ({report['firstCount']} first names, {report['townCount']} towns)")
    lines.append(f"named pairs that collide: {report['namedPairCount']}")
    lines.append(f"census pairs that collide: {report['censusPairCount']}")
    if report["censusPairs"]:
        for left, right, key in report["censusPairs"]:
            lines.append(f"  {left} / {right}  -> {key}")
    lines.append("")
    lines.append("id paths")
    for row in report["paths"]:
        lines.append(f"  {row['path']}: {row['result']}")
    lines.append("")
    lines.append(report["result"])
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Skeleton collisions and id-cap paths. Paper only.")
    parser.add_argument("ref")
    args = parser.parse_args()
    report = run(args.ref)
    out = REPO / "sims" / "forge2" / "results" / "fuzz_fold.json"
    out.write_text(json.dumps(report, indent=2) + "\n")
    print(render(report))
    raise SystemExit(0 if report["result"] == "PASS" else 1)


if __name__ == "__main__":
    main()
