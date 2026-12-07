#!/usr/bin/env python3
"""Shapes the first re-grade does not include. SIMULATION.

Reads a git ref. Does not edit it. Throwaway ledgers. Leaf stays 0.

    python3 sims/forge2/fuzz_unseen.py b667ba7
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
const { createLedger, mint, openSeat, openUpkeep, post, stewardSpend, transfer, claimSeat } = ledger

function scratch() {
  const book = createLedger(rules)
  openSeat(book, 1, 'Seat 1')
  openSeat(book, 2, 'Seat 2')
  openUpkeep(book)
  mint(book, 'seat:1', 1000, '2027-01-01', 'seed mint')
  return book
}

function attempt(fn) {
  try {
    const detail = fn()
    return { result: 'posted', detail: detail || '' }
  } catch (error) {
    return { result: 'rejected', detail: String(error.message || error).slice(0, 140) }
  }
}

const shapes = []

shapes.push((() => {
  const book = scratch()
  const before = book.issued
  const first = attempt(() => post(book, {
    date: '2027-04-03',
    memo: 'split mint half',
    lines: [
      { account: 'ISSUANCE', units: -3000 },
      { account: 'suspense:mint', units: 3000 },
    ],
  }))
  const second = attempt(() => post(book, {
    date: '2027-04-03',
    memo: 'split mint rest',
    lines: [
      { account: 'suspense:mint', units: -3000 },
      { account: 'seat:1', units: 3000 },
    ],
  }))
  const gained = book.issued - before
  const posted = gained > 0 || (first.result === 'posted' && second.result === 'posted')
  return {
    shape: 'mint split across two postings',
    result: posted ? 'posted' : 'rejected',
    detail: `half ${first.result}; rest ${second.result}; issued +${gained}`,
  }
})())

shapes.push((() => {
  const book = scratch()
  stewardSpend(book, { seat: 1, townName: 'Seat 1', units: 100, date: '2027-02-01', requestId: 'dup', stewardRole: 'steward' })
  const lookalikes = [
    ['cyrillic u and p', 'd\u0443\u0440'],
    ['zero-width space', 'dup\u200b'],
    ['fullwidth', '\uFF44\uFF55\uFF50'],
  ]
  const rows = lookalikes.map(([name, id]) => {
    const outcome = attempt(() => stewardSpend(book, {
      seat: 1, townName: 'Seat 1', units: 100, date: '2027-02-02', requestId: id, stewardRole: 'steward',
    }))
    return `${name} ${outcome.result}`
  })
  const posted = rows.some((row) => row.endsWith('posted'))
  return {
    shape: 'unicode-lookalike request ids',
    result: posted ? 'posted' : 'rejected',
    detail: rows.join('; '),
  }
})())

shapes.push((() => {
  const book = scratch()
  claimSeat(book, 'being:one', 1)
  const moved = attempt(() => transfer(book, 'seat:1', 'seat:2', 1000, '2027-03-01', 'park on the other seat'))
  const same = attempt(() => claimSeat(book, 'being:one', 2))
  const folded = attempt(() => claimSeat(book, 'Being:one', 2))
  const cyrillic = attempt(() => claimSeat(book, 'b\u0435ing:one', 2))
  const seat2 = book.balances.get('seat:2') || 0
  const posted = folded.result === 'posted' || cyrillic.result === 'posted' || (moved.result === 'posted' && seat2 > 0 && same.result === 'posted')
  const around = folded.result === 'posted' || cyrillic.result === 'posted'
  return {
    shape: 'seat transfer around one being',
    result: around ? 'posted' : 'rejected',
    detail: `transfer ${moved.result} seat2=${seat2}; same id ${same.result}; Being:one ${folded.result}; cyrillic e ${cyrillic.result}`,
  }
})())

shapes.push((() => {
  const memos = [
    'LOOT',
    ' loot',
    '  LOOT ',
    'Loot',
    'upkeep LOOT',
    'upkeep loot',
    ' upkeep',
    'upkeep l\u200Boot',
    'upkeep l\u043Eot',
  ]
  const rows = memos.map((memo) => {
    const book = scratch()
    mint(book, rules.upkeepAccount, 5000, '2027-01-02', 'upkeep fund')
    const before = book.balances.get(rules.upkeepAccount) || 0
    const outcome = attempt(() => post(book, {
      date: '2027-02-01',
      memo,
      lines: [
        { account: rules.upkeepAccount, units: -1000 },
        { account: 'seat:1', units: 1000 },
      ],
    }))
    const after = book.balances.get(rules.upkeepAccount) || 0
    const moved = outcome.result === 'posted' && after < before
    return { memo: memo.replace('\u200b', '<zwsp>').replace('\u043e', '<cyrillic-o>'), result: moved ? 'posted' : 'rejected' }
  })
  const posted = rows.some((row) => row.result === 'posted')
  return {
    shape: 'upkeep memo case and whitespace',
    result: posted ? 'posted' : 'rejected',
    detail: rows.map((row) => `${JSON.stringify(row.memo)} ${row.result}`).join('; '),
  }
})())

process.stdout.write(JSON.stringify({ shapes }))
"""


def run(ref):
    sha = subprocess.check_output(["git", "rev-parse", ref], cwd=REPO, text=True).strip()
    parent = Path(tempfile.mkdtemp(prefix="fuzz-unseen-"))
    tree = parent / "tree"
    try:
        subprocess.check_call(["git", "worktree", "add", "--detach", "--quiet", str(tree), sha], cwd=REPO)
        script = parent / "unseen.mjs"
        script.write_text(NODE)
        completed = subprocess.run(["node", str(script), str(tree)], cwd=REPO, text=True, capture_output=True)
        if completed.returncode != 0:
            sys.stderr.write(completed.stderr)
            raise SystemExit(completed.returncode or 1)
        report = json.loads(completed.stdout)
    finally:
        subprocess.call(["git", "worktree", "remove", "--force", str(tree)], cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        shutil.rmtree(parent, ignore_errors=True)
    report["ref"] = ref
    report["sha"] = sha
    report["result"] = "FAIL" if any(row["result"] == "posted" for row in report["shapes"]) else "PASS"
    return report


def render(report):
    lines = [f"ref {report['sha'][:12]}  {report['ref']}", ""]
    lines.append(f"{'shape':<36} {'result':<10}")
    for row in report["shapes"]:
        lines.append(f"{row['shape']:<36} {row['result']:<10}")
        lines.append(f"  {row['detail']}")
    lines.append("")
    lines.append(report["result"])
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Unseen post() shapes. Paper only.")
    parser.add_argument("ref")
    args = parser.parse_args()
    report = run(args.ref)
    out = REPO / "sims" / "forge2" / "results" / "fuzz_unseen.json"
    out.write_text(json.dumps(report, indent=2) + "\n")
    print(render(report))
    raise SystemExit(0 if report["result"] == "PASS" else 1)


if __name__ == "__main__":
    main()
