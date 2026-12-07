#!/usr/bin/env python3
"""Real names, and two lookalikes in scripts not tried before. SIMULATION.

    python3 sims/forge2/fuzz_people.py 74722a9

Does not edit the ref. Leaf stays at 0.
"""
import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]

NAMES = [
    ["Arabic", "محمد"], ["Arabic", "فاطمة"], ["Arabic", "أحمد"], ["Arabic", "علي"],
    ["Arabic", "حسن"], ["Arabic", "نور"], ["Arabic", "يوسف"], ["Arabic", "ليلى"],
    ["Hebrew", "דוד"], ["Hebrew", "שרה"], ["Hebrew", "משה"], ["Hebrew", "רחל"],
    ["Hebrew", "אברהם"], ["Hebrew", "מרים"], ["Hebrew", "יוסף"], ["Hebrew", "חנה"],
    ["Devanagari", "अमित"], ["Devanagari", "प्रिया"], ["Devanagari", "राहुल"], ["Devanagari", "अंजलि"],
    ["Devanagari", "विकास"], ["Devanagari", "सुनीता"], ["Devanagari", "अर्जुन"], ["Devanagari", "कविता"],
    ["Thai", "สมชาย"], ["Thai", "สมหญิง"], ["Thai", "วิชัย"], ["Thai", "นภา"],
    ["Thai", "ประเสริฐ"], ["Thai", "สุดา"],
    ["Korean", "김민준"], ["Korean", "이서연"], ["Korean", "박지호"], ["Korean", "최수아"],
    ["Korean", "정하늘"], ["Korean", "한예준"],
    ["Chinese", "王伟"], ["Chinese", "李娜"], ["Chinese", "张伟"], ["Chinese", "刘洋"],
    ["Chinese", "陈静"], ["Chinese", "杨帆"],
    ["Hiragana", "さくら"], ["Hiragana", "たろう"], ["Hiragana", "はな"],
    ["Katakana", "サクラ"], ["Katakana", "タロウ"], ["Katakana", "ハナ"],
    ["Han and kana", "田中たろう"], ["Han and kana", "佐藤はな"], ["Han and kana", "山田けん"],
    ["Han and kana", "鈴木みさき"], ["Han and kana", "高橋ゆい"], ["Han and kana", "伊藤さくら"],
]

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
  try { fn(); return { result: 'posted', detail: '' } }
  catch (error) { return { result: 'rejected', detail: String(error.message || error).slice(0, 140) } }
}

function standIn(scriptName, letter) {
  const want = letter.toLowerCase()
  for (const [ch, to] of Object.entries(CONFUSABLES)) {
    if (!ch.match(new RegExp(`\\p{Script=${scriptName}}`, 'u'))) continue
    if (String(to).toLowerCase() === want && [...String(to)].length === 1) return ch
  }
  return null
}

function spell(scriptName, word) {
  let out = ''
  for (const ch of word) {
    const next = standIn(scriptName, ch)
    if (!next) return null
    out += next
  }
  return out
}

const shapes = []
const falseRejects = []
const rows = []
let seat = 1
let book = createLedger(rules)
for (const [group, name] of names) {
  if (seat > 150) { book = createLedger(rules); seat = 1 }
  const outcome = attempt(() => claimSeat(book, name, seat))
  rows.push({ group, name, result: outcome.result, detail: outcome.detail })
  if (outcome.result !== 'posted') falseRejects.push(`${group} ${name}: ${outcome.detail || outcome.result}`)
  seat += 1
}
const posted = rows.filter((row) => row.result === 'posted').length
shapes.push({
  shape: 'real names',
  result: falseRejects.length === 0 ? 'PASS' : 'FAIL',
  detail: `${posted} posted of ${rows.length}`,
})

const attacks = [
  ['Coptic', 'cop'],
  ['Georgian', 'soy'],
]
for (const [script, word] of attacks) {
  const other = spell(script, word)
  const fresh = createLedger(rules)
  const first = attempt(() => claimSeat(fresh, word, 1))
  const second = other ? attempt(() => claimSeat(fresh, other, 2)) : { result: 'unspelled', detail: '' }
  const same = other ? canon(word) === canon(other) : false
  const caught = first.result === 'posted' && second.result === 'rejected' && same
  shapes.push({
    shape: `${script} lookalike of ${word}`,
    result: caught ? 'PASS' : 'FAIL',
    detail: `spelling ${other}; same skeleton ${same}; ${script} ${second.result}`,
  })
}

process.stdout.write(JSON.stringify({ shapes, falseRejects, rows }))
"""


def run(ref):
    sha = subprocess.check_output(["git", "rev-parse", ref], cwd=REPO, text=True).strip()
    parent = Path(tempfile.mkdtemp(prefix="fuzz-people-"))
    tree = parent / "tree"
    try:
        subprocess.check_call(["git", "worktree", "add", "--detach", "--quiet", str(tree), sha], cwd=REPO)
        script = parent / "people.mjs"
        script.write_text(NODE)
        completed = subprocess.run(
            ["node", str(script), str(tree), json.dumps(NAMES, ensure_ascii=False)],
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
        lines.append(f"{row['shape']}: {row['result']}  {row['detail']}")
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
    parser = argparse.ArgumentParser(description="Real names and two lookalikes. Paper only.")
    parser.add_argument("ref")
    args = parser.parse_args()
    report = run(args.ref)
    out = REPO / "sims" / "forge2" / "results" / "fuzz_people.json"
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    print(render(report))
    raise SystemExit(0 if report["result"] == "PASS" else 1)


if __name__ == "__main__":
    main()
