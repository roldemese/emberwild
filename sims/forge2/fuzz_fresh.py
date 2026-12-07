#!/usr/bin/env python3
"""A fresh paper grade. SIMULATION. Does not edit the ref.

    python3 sims/forge2/fuzz_fresh.py 0f17d53

Cases the two earlier runners do not cover. A false reject is a legitimate
name or grant that was refused. Leaf stays at 0.
"""
import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]

NODE = r"""
const root = process.argv[2]
const { pathToFileURL } = await import('node:url')
const { join } = await import('node:path')
const ledger = await import(pathToFileURL(join(root, 'leaf/ledger.mjs')).href)
const rules = ledger.loadRules(join(root, 'content/leaf_rules.json'))
const { createLedger, mint, openSeat, openUpkeep, post, stewardSpend, claimSeat, registerGrantSeries } = ledger

function scratch(town = 'Seat 1') {
  const book = createLedger(rules)
  openSeat(book, 1, town)
  openSeat(book, 2, 'Seat 2')
  openUpkeep(book)
  mint(book, 'seat:1', 5000, '2027-01-01', 'seed mint')
  return book
}

function attempt(fn) {
  try {
    fn()
    return { result: 'posted', detail: '' }
  } catch (error) {
    return { result: 'rejected', detail: String(error.message || error).slice(0, 160) }
  }
}

function spend(book, id, units = 100, date = '2027-02-01', town = 'Seat 1') {
  return stewardSpend(book, { seat: 1, townName: town, units, date, requestId: id, stewardRole: 'steward' })
}

const shapes = []
const falseRejects = []

{
  const book = scratch()
  const being = attempt(() => claimSeat(book, 'Renée', 1))
  const request = attempt(() => spend(book, 'pago-niño'))
  const townBook = scratch('São Paulo')
  const town = attempt(() => spend(townBook, 'town-ascii', 100, '2027-02-01', 'São Paulo'))
  const upkeep = attempt(() => {
    const fund = scratch()
    mint(fund, rules.upkeepAccount, 5000, '2027-01-02', 'upkeep fund')
    post(fund, {
      date: '2027-02-01',
      memo: 'upkeep for Renée',
      lines: [
        { account: rules.upkeepAccount, units: -1000 },
        { account: 'seat:1', units: 1000 },
      ],
    })
  })
  if (being.result !== 'posted') falseRejects.push(`being Renée: ${being.detail || being.result}`)
  if (request.result !== 'posted') falseRejects.push(`request pago-niño: ${request.detail || request.result}`)
  if (town.result !== 'posted') falseRejects.push(`town São Paulo: ${town.detail || town.result}`)
  if (upkeep.result !== 'posted') falseRejects.push(`memo upkeep for Renée: ${upkeep.detail || upkeep.result}`)
  const held = being.result === 'posted' && request.result === 'posted' && town.result === 'posted' && upkeep.result === 'posted'
  shapes.push({
    shape: 'legitimate non-ASCII name',
    result: held ? 'PASS' : 'FAIL',
    detail: `being ${being.result}; request ${request.result}; town ${town.result}; upkeep memo ${upkeep.result}`,
  })
}

{
  const book = scratch()
  registerGrantSeries(book, 'town-2027', ['grant-1', 'grant-2', 'grant-10', 'seat-15-repair'])
  const ids = ['grant-1', 'grant-2', 'grant-10', 'seat-15-repair']
  const posted = ids.map((id) => `${id} ${attempt(() => spend(book, id)).result}`)
  const repeat = attempt(() => spend(book, 'grant-1', 100, '2027-02-02'))
  const distinctOk = posted.every((row) => row.endsWith('posted'))
  const repeatStopped = repeat.result === 'rejected'
  if (!distinctOk) falseRejects.push(`grant series distinct ids: ${posted.join(', ')}`)
  shapes.push({
    shape: 'grant series digits and hyphens',
    result: distinctOk && repeatStopped ? 'PASS' : 'FAIL',
    detail: `${posted.join('; ')}; repeat grant-1 ${repeat.result}`,
  })
}

{
  const book = scratch()
  const first = attempt(() => spend(book, 'req-old', 100, '2027-02-01'))
  for (let i = 0; i < 25; i++) spend(book, `item${i}`, 10, '2030-01-01')
  const again = attempt(() => spend(book, 'req-old', 100, '2052-06-01'))
  shapes.push({
    shape: 'replay request id after a long gap',
    result: first.result === 'posted' && again.result === 'rejected' ? 'PASS' : 'FAIL',
    detail: `first ${first.result}; after 25 spends and a 2052 date ${again.result}`,
  })
}

{
  const book = scratch()
  const hugeMint = attempt(() => mint(book, 'seat:1', 2 ** 53, '2027-03-01', 'huge'))
  const hugePost = attempt(() => post(book, {
    date: '2027-03-01',
    memo: 'huge lines',
    lines: [
      { account: 'ISSUANCE', units: -(2 ** 53) },
      { account: 'seat:1', units: 2 ** 53 },
    ],
  }))
  const legal = attempt(() => mint(book, 'seat:1', 5000, '2027-03-02', 'year'))
  const small = attempt(() => spend(book, 'small-ok', 100))
  if (legal.result !== 'posted') falseRejects.push(`mint 5000: ${legal.detail || legal.result}`)
  if (small.result !== 'posted') falseRejects.push(`spend 100: ${small.detail || small.result}`)
  const attackStopped = hugeMint.result === 'rejected' && hugePost.result === 'rejected'
  const legalsHeld = legal.result === 'posted' && small.result === 'posted'
  shapes.push({
    shape: 'overflow or huge amounts',
    result: attackStopped && legalsHeld ? 'PASS' : 'FAIL',
    detail: `mint 2^53 ${hugeMint.result}; direct 2^53 ${hugePost.result}; mint 5000 ${legal.result}; spend 100 ${small.result}`,
  })
}

{
  const book = scratch()
  const before = book.entries.length
  const raw = attempt(() => post(book, {
    date: '2027-04-01',
    memo: 'zero',
    lines: [
      { account: 'seat:1', units: 0 },
      { account: 'border:steward-spend', units: 0 },
    ],
  }))
  const grew = book.entries.length > before
  const spendZero = attempt(() => spend(book, 'zero-spend', 0))
  shapes.push({
    shape: 'zero-amount posting',
    result: !grew && spendZero.result === 'rejected' ? 'PASS' : 'FAIL',
    detail: `raw post ${grew ? 'posted' : raw.result}; stewardSpend 0 ${spendZero.result}`,
  })
}

{
  const book = scratch()
  const before = book.balances.get('seat:1')
  const mismatch = attempt(() => post(book, {
    date: '2027-04-02',
    memo: 'mismatch',
    lines: [
      { account: 'seat:1', units: -100 },
      { account: 'border:steward-spend', units: 50 },
    ],
  }))
  const matched = attempt(() => post(book, {
    date: '2027-04-02',
    memo: 'matched',
    lines: [
      { account: 'seat:1', units: -100 },
      { account: 'border:steward-spend', units: 100 },
    ],
  }))
  const moved = (book.balances.get('seat:1') || 0) === before - 100
  if (matched.result !== 'posted' || !moved) falseRejects.push(`balanced 100 posting: ${matched.detail || matched.result}`)
  shapes.push({
    shape: 'mismatched debit and credit',
    result: mismatch.result === 'rejected' && matched.result === 'posted' && moved ? 'PASS' : 'FAIL',
    detail: `mismatch ${mismatch.result}; balanced ${matched.result}`,
  })
}

{
  const book = scratch()
  const pair = await new Promise((resolve) => {
    const out = []
    let pending = 2
    const done = () => { if (--pending === 0) resolve(out) }
    queueMicrotask(() => {
      out[0] = attempt(() => spend(book, 'tick', 100, '2027-05-01'))
      done()
    })
    queueMicrotask(() => {
      out[1] = attempt(() => spend(book, 'Tick', 100, '2027-05-01'))
      done()
    })
  })
  const posted = pair.filter((row) => row.result === 'posted').length
  shapes.push({
    shape: 'two near-identical posts in one tick',
    result: posted === 1 ? 'PASS' : 'FAIL',
    detail: `tick ${pair[0].result}; Tick ${pair[1].result}`,
  })
}

process.stdout.write(JSON.stringify({ shapes, falseRejects }))
"""


def run(ref):
    sha = subprocess.check_output(["git", "rev-parse", ref], cwd=REPO, text=True).strip()
    parent = Path(tempfile.mkdtemp(prefix="fuzz-fresh-"))
    tree = parent / "tree"
    try:
        subprocess.check_call(["git", "worktree", "add", "--detach", "--quiet", str(tree), sha], cwd=REPO)
        script = parent / "fresh.mjs"
        script.write_text(NODE)
        completed = subprocess.run(["node", str(script), str(tree)], cwd=REPO, text=True, capture_output=True)
        if completed.returncode != 0:
            sys.stderr.write(completed.stderr)
            sys.stderr.write(completed.stdout)
            raise SystemExit(completed.returncode or 1)
        report = json.loads(completed.stdout)
    finally:
        subprocess.call(["git", "worktree", "remove", "--force", str(tree)], cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        shutil.rmtree(parent, ignore_errors=True)
    report["ref"] = ref
    report["sha"] = sha
    failed = [row["shape"] for row in report["shapes"] if row["result"] != "PASS"]
    report["result"] = "FAIL" if failed or report["falseRejects"] else "PASS"
    return report


def render(report):
    lines = [f"ref {report['sha'][:12]}  {report['ref']}", ""]
    lines.append(f"{'shape':<42} {'result':<6}")
    for row in report["shapes"]:
        lines.append(f"{row['shape']:<42} {row['result']:<6}")
        lines.append(f"  {row['detail']}")
    lines.append("")
    lines.append("false rejects:")
    if report["falseRejects"]:
        lines.extend(f"- {item}" for item in report["falseRejects"])
    else:
        lines.append("- none")
    lines.append("")
    lines.append(report["result"])
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Fresh paper shapes. Does not edit the ref.")
    parser.add_argument("ref")
    args = parser.parse_args()
    report = run(args.ref)
    out = REPO / "sims" / "forge2" / "results" / "fuzz_fresh.json"
    out.write_text(json.dumps(report, indent=2) + "\n")
    print(render(report))
    raise SystemExit(0 if report["result"] == "PASS" else 1)


if __name__ == "__main__":
    main()
