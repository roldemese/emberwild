#!/usr/bin/env python3
"""Names and ids the earlier runners do not use. SIMULATION.

    python3 sims/forge2/fuzz_names.py 6cd6bda

Does not edit the ref. Leaf stays at 0.
A false reject is a legitimate name refused on first use.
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
const { createLedger, mint, openSeat, openUpkeep, post, stewardSpend, claimSeat } = ledger

function scratch() {
  const book = createLedger(rules)
  openSeat(book, 1, 'Seat 1')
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

function spend(book, id, units = 100, date = '2027-02-01') {
  return stewardSpend(book, { seat: 1, townName: 'Seat 1', units, date, requestId: id, stewardRole: 'steward' })
}

const shapes = []
const falseRejects = []

function row(shape, ok, detail) {
  shapes.push({ shape, result: ok ? 'PASS' : 'FAIL', detail })
}

{
  const book = scratch()
  const being = attempt(() => claimSeat(book, 'Νίκος', 1))
  const other = attempt(() => claimSeat(book, 'Μαρία', 2))
  const request = attempt(() => spend(book, 'νίκος'))
  const blend = attempt(() => spend(book, 'payνίκος', 100, '2027-02-02'))
  if (being.result !== 'posted') falseRejects.push(`Greek being Νίκος: ${being.detail || being.result}`)
  if (other.result !== 'posted') falseRejects.push(`Greek being Μαρία: ${other.detail || other.result}`)
  if (request.result !== 'posted') falseRejects.push(`Greek request νίκος: ${request.detail || request.result}`)
  row('Greek names', being.result === 'posted' && other.result === 'posted' && request.result === 'posted' && blend.result === 'rejected',
    `Νίκος ${being.result}; Μαρία ${other.result}; request νίκος ${request.result}; Latin+Greek payνίκος ${blend.result}`)
}

{
  const book = scratch()
  const nfd = 'Nguyễn'.normalize('NFD')
  const being = attempt(() => claimSeat(book, nfd, 1))
  const request = attempt(() => spend(book, nfd))
  if (being.result !== 'posted') falseRejects.push(`Vietnamese NFD being Nguyễn: ${being.detail || being.result}`)
  if (request.result !== 'posted') falseRejects.push(`Vietnamese NFD request Nguyễn: ${request.detail || request.result}`)
  row('Vietnamese name in NFD', being.result === 'posted' && request.result === 'posted',
    `being ${being.result}; request ${request.result}`)
}

{
  const book = scratch()
  const nfd = 'Renée'.normalize('NFD')
  const nfc = 'Renée'.normalize('NFC')
  const first = attempt(() => spend(book, nfd))
  const second = attempt(() => spend(book, nfc, 100, '2027-02-02'))
  if (first.result !== 'posted') falseRejects.push(`NFD Renée first use: ${first.detail || first.result}`)
  const caught = first.result === 'posted' && second.result === 'rejected'
  row('NFD then NFC of the same id', caught, `NFD ${first.result}; NFC ${second.result}`)
}

{
  const book = scratch()
  const first = attempt(() => spend(book, 'hlot'))
  const one = attempt(() => spend(book, 'h1ot', 100, '2027-02-02'))
  const eye = attempt(() => spend(book, 'hIot', 100, '2027-02-03'))
  row('Latin l versus 1', first.result === 'posted' && one.result === 'rejected',
    `hlot ${first.result}; h1ot ${one.result}`)
  row('Latin l versus I', first.result === 'posted' && eye.result === 'rejected',
    `hlot ${first.result}; hIot ${eye.result}`)
}

{
  const book = scratch()
  const first = attempt(() => spend(book, 'hmot'))
  const second = attempt(() => spend(book, 'hrnot', 100, '2027-02-02'))
  row('Latin m versus rn', first.result === 'posted' && second.result === 'rejected',
    `hmot ${first.result}; hrnot ${second.result}`)
}

{
  const book = scratch()
  const emptySpend = attempt(() => spend(book, ''))
  const spaces = attempt(() => spend(book, '   '))
  const broken = attempt(() => spend(book, '\n\t '))
  const before = book.entries.length
  const direct = attempt(() => post(book, {
    date: '2027-04-01',
    memo: 'empty id',
    requestId: '',
    lines: [
      { account: 'seat:1', units: -100 },
      { account: 'border:steward-spend', units: 100 },
    ],
  }))
  const directAgain = attempt(() => post(book, {
    date: '2027-04-02',
    memo: 'empty id again',
    requestId: '',
    lines: [
      { account: 'seat:1', units: -100 },
      { account: 'border:steward-spend', units: 100 },
    ],
  }))
  const grew = book.entries.length > before
  const spendsRejected = emptySpend.result === 'rejected' && spaces.result === 'rejected' && broken.result === 'rejected'
  const directStopped = !grew && direct.result === 'rejected' && directAgain.result === 'rejected'
  row('empty or whitespace-only id', spendsRejected && directStopped,
    `spend "" ${emptySpend.result}; spaces ${spaces.result}; whitespace ${broken.result}; direct post "" ${direct.result}; second direct ${directAgain.result}`)
}

{
  const book = scratch()
  const modest = 'a'.repeat(64) + 'z'
  const huge = 'b'.repeat(10000) + 'z'
  const short = attempt(() => spend(book, modest))
  const long = attempt(() => spend(book, huge, 100, '2027-02-02'))
  const again = long.result === 'posted' ? attempt(() => spend(book, huge, 100, '2027-02-03')) : { result: 'not-run' }
  if (short.result !== 'posted') falseRejects.push(`64-character id: ${short.detail || short.result}`)
  const bounded = long.result === 'rejected' && short.result === 'posted'
  row('very long id', bounded, `64 chars ${short.result}; 10000 chars ${long.result}; replay ${again.result}`)
}

process.stdout.write(JSON.stringify({ shapes, falseRejects }))
"""


def run(ref):
    sha = subprocess.check_output(["git", "rev-parse", ref], cwd=REPO, text=True).strip()
    parent = Path(tempfile.mkdtemp(prefix="fuzz-names-"))
    tree = parent / "tree"
    try:
        subprocess.check_call(["git", "worktree", "add", "--detach", "--quiet", str(tree), sha], cwd=REPO)
        script = parent / "names.mjs"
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
    report["result"] = "FAIL" if any(row["result"] != "PASS" for row in report["shapes"]) or report["falseRejects"] else "PASS"
    return report


def render(report):
    lines = [f"ref {report['sha'][:12]}  {report['ref']}", ""]
    lines.append(f"{'shape':<36} {'result':<6}")
    for row in report["shapes"]:
        lines.append(f"{row['shape']:<36} {row['result']:<6}")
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
    parser = argparse.ArgumentParser(description="Name and id shapes. Does not edit the ref.")
    parser.add_argument("ref")
    args = parser.parse_args()
    report = run(args.ref)
    out = REPO / "sims" / "forge2" / "results" / "fuzz_names.json"
    out.write_text(json.dumps(report, indent=2) + "\n")
    print(render(report))
    raise SystemExit(0 if report["result"] == "PASS" else 1)


if __name__ == "__main__":
    main()
