#!/usr/bin/env python3
"""Cross-script being check. SIMULATION. Does not edit the ref.

    python3 sims/forge2/fuzz_cross.py 0af6fcd

A whole other alphabet that skeletons to a held Latin name should be refused.
A Cyrillic name with no Latin twin must still get a seat. Leaf stays at 0.
"""
import argparse
import importlib.util
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]


def census():
    spec = importlib.util.spec_from_file_location("fuzz_fold", REPO / "sims" / "forge2" / "fuzz_fold.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    names = []
    seen = set()
    for name in [*module.FIRST, *module.TOWNS]:
        if name not in seen:
            seen.add(name)
            names.append(name)
    return names


NODE = r"""
const root = process.argv[2]
const names = JSON.parse(process.argv[3])
const { pathToFileURL } = await import('node:url')
const { join } = await import('node:path')
const ledger = await import(pathToFileURL(join(root, 'leaf/ledger.mjs')).href)
const { CONFUSABLES } = await import(pathToFileURL(join(root, 'leaf/confusables.mjs')).href)
const rules = ledger.loadRules(join(root, 'content/leaf_rules.json'))
const { createLedger, claimSeat, canon } = ledger

function attempt(fn) {
  try {
    fn()
    return { result: 'posted', detail: '' }
  } catch (error) {
    return { result: 'rejected', detail: String(error.message || error).slice(0, 140) }
  }
}

function standIn(scriptName, letter) {
  const want = letter.toLowerCase()
  for (const [ch, to] of Object.entries(CONFUSABLES)) {
    const script = /\p{Script=Cyrillic}/u.test(ch) ? 'Cyrillic'
      : /\p{Script=Cherokee}/u.test(ch) ? 'Cherokee'
      : /\p{Script=Armenian}/u.test(ch) ? 'Armenian' : ''
    if (script !== scriptName) continue
    if (String(to).toLowerCase() === want && [...String(to)].length === 1) return ch
  }
  return null
}

function spell(scriptName, word) {
  let out = ''
  for (const ch of word) {
    if (!/\p{L}/u.test(ch)) { out += ch; continue }
    const next = standIn(scriptName, ch)
    if (!next) return null
    out += next
  }
  return out
}

const shapes = []
const falseRejects = []
function row(shape, ok, detail) {
  shapes.push({ shape, result: ok ? 'PASS' : 'FAIL', detail })
}

{
  const book = createLedger(rules)
  const cherokee = spell('Cherokee', 'pay')
  const first = attempt(() => claimSeat(book, 'pay', 1))
  const second = attempt(() => claimSeat(book, cherokee, 2))
  const same = canon('pay') === canon(cherokee)
  const caught = first.result === 'posted' && second.result === 'rejected'
  row('Cherokee lookalike of pay', caught, `spelling ${cherokee}; same skeleton ${same}; Cherokee ${second.result}`)
}

{
  const book = createLedger(rules)
  const armenian = spell('Armenian', 'son')
  const first = attempt(() => claimSeat(book, 'son', 1))
  const second = attempt(() => claimSeat(book, armenian, 2))
  const same = canon('son') === canon(armenian)
  const caught = first.result === 'posted' && second.result === 'rejected'
  row('Armenian lookalike of son', caught, `spelling ${armenian}; same skeleton ${same}; Armenian ${second.result}`)
}

{
  const book = createLedger(rules)
  const ivan = attempt(() => claimSeat(book, 'Иван', 1))
  if (ivan.result !== 'posted') falseRejects.push(`Иван: ${ivan.detail || ivan.result}`)
  row('pure Cyrillic Иван', ivan.result === 'posted', `Иван ${ivan.result}`)
}

const twins = [
  ['pay', 'рау'],
  ['cop', 'сор'],
  ['APE', 'АРЕ'],
  ['KAI', 'ΚΑΙ'],
]
{
  const bits = []
  let ok = true
  for (const [latin, other] of twins) {
    const book = createLedger(rules)
    const first = attempt(() => claimSeat(book, other, 1))
    const second = attempt(() => claimSeat(book, latin, 2))
    const caught = first.result === 'posted' && second.result === 'rejected'
    if (!caught) ok = false
    bits.push(`${other} then ${latin}: ${first.result}/${second.result}`)
  }
  row('Latin name after its other-script twin', ok, bits.join('; '))
}

{
  let rendered = 0
  let skeletonTwins = 0
  let unique = 0
  let uniqueRejected = 0
  const samples = []
  for (const name of names) {
    const cyr = spell('Cyrillic', name)
    if (!cyr) continue
    if ([...cyr].some((ch) => /\p{Script=Latin}/u.test(ch))) continue
    rendered += 1
    const same = canon(name) === canon(cyr)
    if (same) { skeletonTwins += 1; continue }
    unique += 1
    const book = createLedger(rules)
    const latin = attempt(() => claimSeat(book, name, 1))
    const other = attempt(() => claimSeat(book, cyr, 2))
    if (latin.result === 'posted' && other.result !== 'posted') {
      uniqueRejected += 1
      if (samples.length < 12) samples.push(`${name} / ${cyr}: ${other.detail || other.result}`)
    }
  }
  for (const item of samples) falseRejects.push(item)
  row(
    'Cyrillic renderings with no skeleton twin',
    uniqueRejected === 0,
    `rendered ${rendered}; skeleton twins ${skeletonTwins}; unique ${unique}; unique rejected ${uniqueRejected}`,
  )
}

process.stdout.write(JSON.stringify({ shapes, falseRejects }))
"""


def run(ref):
    sha = subprocess.check_output(["git", "rev-parse", ref], cwd=REPO, text=True).strip()
    parent = Path(tempfile.mkdtemp(prefix="fuzz-cross-"))
    tree = parent / "tree"
    try:
        subprocess.check_call(["git", "worktree", "add", "--detach", "--quiet", str(tree), sha], cwd=REPO)
        script = parent / "cross.mjs"
        script.write_text(NODE)
        completed = subprocess.run(
            ["node", str(script), str(tree), json.dumps(census())],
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
    report["result"] = "FAIL" if any(row["result"] != "PASS" for row in report["shapes"]) or report["falseRejects"] else "PASS"
    return report


def render(report):
    lines = [f"ref {report['sha'][:12]}  {report['ref']}", ""]
    lines.append(f"{'shape':<44} {'result':<6}")
    for row in report["shapes"]:
        lines.append(f"{row['shape']:<44} {row['result']:<6}")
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
    parser = argparse.ArgumentParser(description="Cross-script being check. Paper only.")
    parser.add_argument("ref")
    args = parser.parse_args()
    report = run(args.ref)
    out = REPO / "sims" / "forge2" / "results" / "fuzz_cross.json"
    out.write_text(json.dumps(report, indent=2) + "\n")
    print(render(report))
    raise SystemExit(0 if report["result"] == "PASS" else 1)


if __name__ == "__main__":
    main()
