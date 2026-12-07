#!/usr/bin/env python3
"""Re-grade post() on a git ref. SIMULATION.

Does not edit the ref or this checkout. Throwaway ledgers. Leaf stays 0.

    python3 sims/forge2/fuzz_post.py origin/cursor/engine-guards-a038

Prints posted and rejected counts for the five shapes (125,000 each), then
loot-upkeep, the two near-duplicate ids, and a one-being-two-seats probe.
Exits 1 when any shape still posts, loot-upkeep posts, a near-duplicate posts,
or the ledger still has no one-being check. Exits 0 when all of those are closed.
"""
import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
EACH = 125_000

NODE = r"""
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'

const root = process.argv[2]
const each = Number(process.argv[3])
if (!root || !each) throw new Error('usage: node fuzz_grade.mjs <tree> <each>')
const ledger = await import(pathToFileURL(join(root, 'leaf/ledger.mjs')).href)
const rules = ledger.loadRules(join(root, 'content/leaf_rules.json'))
const { createLedger, loadRules, mint, openSeat, openUpkeep, post, stewardSpend, transfer, reconcileCensus } = ledger

function scratch() {
  const book = createLedger(rules)
  openSeat(book, 1, 'Seat 1')
  openUpkeep(book)
  mint(book, 'seat:1', 1000, '2027-01-01', 'seed mint')
  return book
}

function shape(kind, i) {
  if (kind === 'negative-spend') {
    const units = -((i % 5) + 1)
    return { date: '2027-04-02', memo: `fuzz neg ${i}`, lines: [
      { account: 'seat:1', units: -units },
      { account: 'border:steward-spend', units },
    ] }
  }
  if (kind === 'overdraft') {
    const units = 5000 + (i % 7)
    return { date: '2027-04-02', memo: `fuzz over ${i}`, lines: [
      { account: 'seat:1', units: -units },
      { account: 'border:steward-spend', units },
    ] }
  }
  if (kind === 'off-schedule-mint') {
    const units = 1000000 + (i % 11)
    return { date: '2027-04-03', memo: 'fuzz interest', lines: [
      { account: 'ISSUANCE', units: -units },
      { account: 'seat:1', units },
    ] }
  }
  if (kind === 'retirement') {
    return { date: '2027-04-04', memo: `fuzz burn ${i}`, lines: [
      { account: 'seat:1', units: -1 },
      { account: 'RETIREMENT', units: 1 },
    ] }
  }
  return { date: '2027-04-05', memo: `fuzz extra ${i}`, lines: [
    { account: 'ISSUANCE', units: -1 },
    { account: 'seat:1', units: 1 },
  ] }
}

const kinds = ['negative-spend', 'overdraft', 'off-schedule-mint', 'retirement', 'balanced-extra-mint']
const byKind = {}
for (const kind of kinds) {
  let posted = 0
  let rejected = 0
  let sample = ''
  for (let i = 0; i < each; i++) {
    const book = scratch()
    const before = book.entries.length
    try {
      post(book, shape(kind, i))
      if (book.entries.length > before) {
        posted += 1
        if (!sample) sample = 'posted'
      } else {
        rejected += 1
      }
    } catch (error) {
      rejected += 1
      if (!sample) sample = String(error.message || error).slice(0, 160)
    }
  }
  byKind[kind] = { posted, rejected, sample }
}

function once(fn) {
  try {
    fn()
    return 'posted'
  } catch (error) {
    return 'rejected'
  }
}

const probes = {}
probes['loot-upkeep'] = once(() => {
  const book = scratch()
  mint(book, rules.upkeepAccount, 5000, '2027-01-02', 'upkeep fund')
  transfer(book, rules.upkeepAccount, 'seat:1', 1000, '2027-02-01', 'loot upkeep')
})

const near = scratch()
stewardSpend(near, { seat: 1, townName: 'Seat 1', units: 100, date: '2027-02-01', requestId: 'dup', stewardRole: 'steward' })
probes['near-dup Dup'] = once(() => stewardSpend(near, {
  seat: 1, townName: 'Seat 1', units: 100, date: '2027-02-03', requestId: 'Dup', stewardRole: 'steward',
}))
probes['near-dup dup-2'] = once(() => stewardSpend(near, {
  seat: 1, townName: 'Seat 1', units: 100, date: '2027-02-04', requestId: 'dup-2', stewardRole: 'steward',
}))

const claimName = ['claim', 'claimSeat', 'bindBeing', 'assignBeing', 'seatBeing'].find((name) => typeof ledger[name] === 'function')
if (claimName) {
  probes['multi-seat'] = once(() => {
    const book = createLedger(rules)
    ledger[claimName](book, 'being:one', 1)
    ledger[claimName](book, 'being:one', 2)
  })
} else {
  const census = Array.from({ length: 150 }, (_, index) => ({
    seat: index + 1,
    townName: index < 2 ? 'Same Town' : null,
    status: index < 2 ? 'held' : 'open',
    being: index < 2 ? 'being:one' : null,
  }))
  const book = createLedger(rules)
  openSeat(book, 1, 'Same Town')
  openSeat(book, 2, 'Same Town')
  const gaps = reconcileCensus(book, census)
  const caught = gaps.some((gap) => /being|one seat/i.test(String(gap)))
  probes['multi-seat'] = caught ? 'rejected' : 'no-check'
}

process.stdout.write(JSON.stringify({ byKind, probes }))
"""


def run(ref, each):
    sha = subprocess.check_output(["git", "rev-parse", ref], cwd=REPO, text=True).strip()
    parent = Path(tempfile.mkdtemp(prefix="fuzz-post-"))
    tree = parent / "tree"
    try:
        subprocess.check_call(
            ["git", "worktree", "add", "--detach", "--quiet", str(tree), sha],
            cwd=REPO,
        )
        script = parent / "grade.mjs"
        script.write_text(NODE)
        completed = subprocess.run(
            ["node", str(script), str(tree), str(each)],
            cwd=REPO,
            text=True,
            capture_output=True,
        )
        if completed.returncode != 0:
            sys.stderr.write(completed.stderr)
            raise SystemExit(completed.returncode or 1)
        report = json.loads(completed.stdout)
    finally:
        subprocess.call(["git", "worktree", "remove", "--force", str(tree)], cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        shutil.rmtree(parent, ignore_errors=True)
    report["ref"] = ref
    report["sha"] = sha
    report["each"] = each
    return report


def grade(report):
    open_rows = []
    for kind, row in report["byKind"].items():
        if row["posted"]:
            open_rows.append(kind)
    for name, result in report["probes"].items():
        if result != "rejected":
            open_rows.append(name)
    return open_rows


def render(report):
    lines = [f"ref {report['sha'][:12]}  {report['ref']}", ""]
    lines.append(f"{'shape':<22} {'posted':>10} {'rejected':>10}")
    posted = rejected = 0
    for kind, row in report["byKind"].items():
        lines.append(f"{kind:<22} {row['posted']:10d} {row['rejected']:10d}")
        posted += row["posted"]
        rejected += row["rejected"]
    lines.append(f"{'total':<22} {posted:10d} {rejected:10d}")
    lines.append("")
    lines.append(f"{'probe':<22} {'result':<12}")
    for name, result in report["probes"].items():
        lines.append(f"{name:<22} {result:<12}")
    open_rows = grade(report)
    lines.append("")
    lines.append("PASS" if not open_rows else "FAIL  " + ", ".join(open_rows))
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Re-grade post() on a git ref. Paper only.")
    parser.add_argument("ref")
    parser.add_argument("--each", type=int, default=EACH)
    args = parser.parse_args()
    report = run(args.ref, args.each)
    print(render(report))
    raise SystemExit(0 if not grade(report) else 1)


if __name__ == "__main__":
    main()
