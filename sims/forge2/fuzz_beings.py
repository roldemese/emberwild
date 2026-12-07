#!/usr/bin/env python3
"""Being-id rule. SIMULATION. Does not edit the ref.

    python3 sims/forge2/fuzz_beings.py 62f6cb9

Арние next to Arnie, and али next to ali, are expected to post.
They do not look alike. They belong to the census and the identity layer, not to this engine check.
A name people really use should still get a seat. Leaf stays at 0.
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
const { createLedger, claimSeat, beingKey } = ledger

function attempt(fn) {
  try {
    const value = fn()
    return { result: 'posted', detail: value == null ? '' : String(value) }
  } catch (error) {
    return { result: 'rejected', detail: String(error.message || error).slice(0, 160) }
  }
}

const shapes = []
const falseRejects = []
const identityLayer = []

function row(shape, ok, detail) {
  shapes.push({ shape, result: ok ? 'PASS' : 'FAIL', detail })
}

{
  const book = createLedger(rules)
  const latin = attempt(() => claimSeat(book, 'Arnie', 1))
  const cyrillic = attempt(() => claimSeat(book, 'Арние', 2))
  const both = latin.result === 'posted' && cyrillic.result === 'posted'
  identityLayer.push({ pair: 'Arnie / Арние', expected: 'both post', note: 'Not a lookalike. Census and identity layer.' })
  if (!both) falseRejects.push(`Arnie / Арние expected to post: ${latin.result}, ${cyrillic.result}`)
  row('Arnie and Арние', both, `identity-layer note; Arnie ${latin.result}; Арние ${cyrillic.result}`)
}

{
  const book = createLedger(rules)
  const latin = attempt(() => claimSeat(book, 'ali', 1))
  const cyrillic = attempt(() => claimSeat(book, 'али', 2))
  const both = latin.result === 'posted' && cyrillic.result === 'posted'
  identityLayer.push({ pair: 'ali / али', expected: 'both post', note: 'Not a lookalike. Census and identity layer.' })
  if (!both) falseRejects.push(`ali / али expected to post: ${latin.result}, ${cyrillic.result}`)
  row('ali and али', both, `identity-layer note; ali ${latin.result}; али ${cyrillic.result}`)
}

{
  const book = createLedger(rules)
  const mixed = attempt(() => claimSeat(book, 'Arni\u0435', 1))
  row('one Cyrillic letter inside a Latin name', mixed.result === 'rejected', `Arni\\u0435 ${mixed.result} ${mixed.detail}`)
}

const lives = [
  ["O'Brien", "O'Brien"],
  ["O’Brien", 'O\u2019Brien'],
  ['Jean-Luc', 'Jean-Luc'],
  ['Henry 8', 'Henry 8'],
  ['Tanaka', '田中たろう'],
]
{
  const book = createLedger(rules)
  let seat = 1
  const bits = []
  for (const [label, name] of lives) {
    const outcome = attempt(() => claimSeat(book, name, seat))
    bits.push(`${label} ${outcome.result}`)
    if (outcome.result !== 'posted') falseRejects.push(`${label}: ${outcome.detail || outcome.result}`)
    seat += 1
  }
  row('names people use', falseRejects.length === 0, bits.join('; '))
}

{
  const book = createLedger(rules)
  const composed = 'й'
  const parts = 'и\u0306'
  const first = attempt(() => claimSeat(book, parts, 1))
  const second = attempt(() => claimSeat(book, composed, 2))
  let same = false
  try { same = beingKey(parts) === beingKey(composed) } catch (error) { same = false }
  if (first.result !== 'posted') falseRejects.push(`Cyrillic with combining breve: ${first.detail || first.result}`)
  const ok = first.result === 'posted' && second.result === 'rejected' && same
  row('combining mark on Cyrillic', ok, `NFD ${first.result}; precomposed ${second.result}; same key ${same}`)
}

process.stdout.write(JSON.stringify({ shapes, falseRejects, identityLayer }))
"""


def run(ref):
    sha = subprocess.check_output(["git", "rev-parse", ref], cwd=REPO, text=True).strip()
    parent = Path(tempfile.mkdtemp(prefix="fuzz-beings-"))
    tree = parent / "tree"
    try:
        subprocess.check_call(["git", "worktree", "add", "--detach", "--quiet", str(tree), sha], cwd=REPO)
        script = parent / "beings.mjs"
        script.write_text(NODE)
        completed = subprocess.run(["node", str(script), str(tree)], cwd=REPO, text=True, capture_output=True)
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
    report["result"] = "FAIL" if any(row["result"] != "PASS" for row in report["shapes"]) or report["falseRejects"] else "PASS"
    return report


def render(report):
    lines = [f"ref {report['sha'][:12]}  {report['ref']}", ""]
    lines.append(f"{'shape':<44} {'result':<6}")
    for row in report["shapes"]:
        lines.append(f"{row['shape']:<44} {row['result']:<6}")
        lines.append(f"  {row['detail']}")
    lines.append("")
    lines.append("identity-layer notes:")
    for item in report.get("identityLayer", []):
        lines.append(f"- {item['pair']}: {item['note']}")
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
    parser = argparse.ArgumentParser(description="Being-id rule. Paper only.")
    parser.add_argument("ref")
    args = parser.parse_args()
    report = run(args.ref)
    out = REPO / "sims" / "forge2" / "results" / "fuzz_beings.json"
    out.write_text(json.dumps(report, indent=2) + "\n")
    print(render(report))
    raise SystemExit(0 if report["result"] == "PASS" else 1)


if __name__ == "__main__":
    main()
