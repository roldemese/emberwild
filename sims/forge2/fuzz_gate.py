#!/usr/bin/env python3
"""Merge-gate regression. SIMULATION. Does not edit the ref.

    python3 sims/forge2/fuzz_gate.py 5cf1a5b

Prior lookalikes must still be refused. Kanji with kana, Han with
Bopomofo, and hanja with hangul must get a seat. Leaf stays at 0.
"""
import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]

MUST_POST = [
    ["kanji and kana", "田中たろう"],
    ["kanji and kana", "佐藤はな"],
    ["kanji and kana", "山田けん"],
    ["kanji and kana", "鈴木みさき"],
    ["kanji and kana", "高橋ゆい"],
    ["kanji and kana", "伊藤さくら"],
    ["Han and Bopomofo", "王伟ㄨㄤˊㄨㄟˇ"],
    ["Han and Bopomofo", "李娜ㄌㄧˇㄋㄚˋ"],
    ["hanja and hangul", "金민준"],
]

NODE = r"""
const root = process.argv[2]
const mustPost = JSON.parse(process.argv[3])
const { pathToFileURL } = await import('node:url')
const { join } = await import('node:path')
const ledger = await import(pathToFileURL(join(root, 'leaf/ledger.mjs')).href)
const rules = ledger.loadRules(join(root, 'content/leaf_rules.json'))
const { createLedger, claimSeat, canon } = ledger

function attempt(fn) {
  try { fn(); return { result: 'posted', detail: '' } }
  catch (error) { return { result: 'rejected', detail: String(error.message || error).slice(0, 140) } }
}

const shapes = []
const falseRejects = []
const book = createLedger(rules)
const posted = []
mustPost.forEach(([group, name], index) => {
  const outcome = attempt(() => claimSeat(book, name, index + 1))
  posted.push(`${name} ${outcome.result}`)
  if (outcome.result !== 'posted') falseRejects.push(`${group} ${name}: ${outcome.detail || outcome.result}`)
})
shapes.push({
  shape: 'Japanese, Chinese, and Korean names',
  result: falseRejects.length === 0 ? 'PASS' : 'FAIL',
  detail: posted.join('; '),
})

const attacks = [
  ['Cherokee pay', 'pay', 'ᏢᎪᎩ'],
  ['Armenian son', 'son', 'Տօո'],
  ['Coptic cop', 'cop', 'ⲥⲟⲣ'],
  ['Georgian soy', 'soy', 'Ⴝჿყ'],
  ['Cyrillic pay', 'pay', 'рау'],
  ['one Cyrillic letter', null, 'Arni\u0435'],
]
for (const [label, latin, other] of attacks) {
  const fresh = createLedger(rules)
  if (latin) {
    const first = attempt(() => claimSeat(fresh, latin, 1))
    const second = attempt(() => claimSeat(fresh, other, 2))
    const same = canon(latin) === canon(other)
    const caught = first.result === 'posted' && second.result === 'rejected' && same
    shapes.push({ shape: label, result: caught ? 'PASS' : 'FAIL', detail: `${other} ${second.result}; same skeleton ${same}` })
  } else {
    const outcome = attempt(() => claimSeat(fresh, other, 1))
    shapes.push({ shape: label, result: outcome.result === 'rejected' ? 'PASS' : 'FAIL', detail: `${outcome.result} ${outcome.detail}` })
  }
}

process.stdout.write(JSON.stringify({ shapes, falseRejects }))
"""


def run(ref):
    sha = subprocess.check_output(["git", "rev-parse", ref], cwd=REPO, text=True).strip()
    parent = Path(tempfile.mkdtemp(prefix="fuzz-gate-"))
    tree = parent / "tree"
    try:
        subprocess.check_call(["git", "worktree", "add", "--detach", "--quiet", str(tree), sha], cwd=REPO)
        script = parent / "gate.mjs"
        script.write_text(NODE)
        completed = subprocess.run(
            ["node", str(script), str(tree), json.dumps(MUST_POST, ensure_ascii=False)],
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
    for row in report["shapes"]:
        lines.append(f"{row['shape']}: {row['result']}")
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
    parser = argparse.ArgumentParser(description="Merge-gate regression. Paper only.")
    parser.add_argument("ref")
    args = parser.parse_args()
    report = run(args.ref)
    out = REPO / "sims" / "forge2" / "results" / "fuzz_gate.json"
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    print(render(report))
    raise SystemExit(0 if report["result"] == "PASS" else 1)


if __name__ == "__main__":
    main()
