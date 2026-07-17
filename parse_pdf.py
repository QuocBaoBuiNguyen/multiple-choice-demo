#!/usr/bin/env python3
"""Extract multiple-choice questions from the project PDFs into web/*.json

Two answer-key formats are supported:
  - "bold":   the correct option is printed in BOLD, options look like "a) ..."
              (COMMUNICATIONS, METEOROLOGY)
  - "answer": the correct option is stated on an "ANSWER: X" line, options
              look like "A. ..." (Operational Procedure)

Outputs: web/<id>.json per exam, plus web/exams.json (the manifest).
"""
import fitz  # PyMuPDF
import json
import os
import re

# id, display name, PDF file, format
#   "bold"       -> correct option in bold, questions numbered "1."
#   "bold_paren" -> correct option in bold, questions numbered "1)", page headers to strip
#   "answer"     -> correct option on an "ANSWER: X" line
EXAMS = [
    ("communications", "Communications", "COMMUNICATIONS.pdf", "bold"),
    ("meteorology",    "Meteorology",    "METEOROLOGY.pdf",    "bold"),
    ("operational",    "Operational Procedures", "Operational Procedure.pdf", "answer"),
    ("airlaw",         "Air Law",        "AIRLAW.pdf",         "bold_paren"),
]

OUTDIR = "web"


def is_bold(span):
    if span["flags"] & 16:  # bit 4 = bold
        return True
    return "bold" in span["font"].lower()


def get_lines(pdf_path):
    """Return lines in reading order: {text, bold}."""
    doc = fitz.open(pdf_path)
    lines = []
    for page in doc:
        d = page.get_text("dict")
        for block in d["blocks"]:
            if "lines" not in block:
                continue
            for ln in block["lines"]:
                spans = ln["spans"]
                text = "".join(s["text"] for s in spans).strip()
                if not text:
                    continue
                bold_chars = sum(len(s["text"].strip()) for s in spans if is_bold(s))
                total = sum(len(s["text"].strip()) for s in spans)
                bold = total > 0 and bold_chars >= total * 0.5
                lines.append({"text": text, "bold": bold})
    doc.close()
    return lines


QNUM_RE = re.compile(r"^(\d+)\.\s*(.*)$")
QNUM_PAREN_RE = re.compile(r"^(\d+)\)\s*(.*)$")           # 1) ...
OPT_LOWER_RE = re.compile(r"^([a-d])\)\s*(.*)$")          # a) ...
OPT_UPPER_RE = re.compile(r"^([A-D])\.\s*(.*)$")          # "A." (on its own) or "A.  text"
ANSWER_RE = re.compile(r"^ANSWER:\s*([A-D])", re.IGNORECASE)

# repeating page-header/footer lines to drop (Air Law question bank)
HEADER_RE = re.compile(
    r"^(QUESTIONS BANK|Airlaw|Page:|Issue:|Revision:|\d+|\d\d\s+\d\d-\d{4})$",
    re.IGNORECASE,
)


def parse_bold(lines, qnum_re=QNUM_RE, strip_headers=False):
    """Bold-answer format, options like 'a) ...'."""
    questions, cur, cur_opt = [], None, None

    def flush():
        nonlocal cur
        if cur and len(cur["options"]) == 4 and cur["answer"] is not None:
            questions.append(cur)
        elif cur:
            print(f"  SKIP Q{cur['n']}: {len(cur['options'])} options, answer={cur['answer']}")

    for ln in lines:
        text = ln["text"]
        if strip_headers and HEADER_RE.match(text):
            continue
        m_opt = OPT_LOWER_RE.match(text)
        m_q = qnum_re.match(text)
        if m_opt:
            if cur is None:
                continue
            idx = len(cur["options"])
            cur["options"].append(m_opt.group(2).strip())
            if ln["bold"]:
                cur["answer"] = idx
            cur_opt = idx
        elif m_q and (cur is None or len(cur["options"]) >= 4):
            flush()
            cur = {"n": int(m_q.group(1)), "question": m_q.group(2).strip(),
                   "options": [], "answer": None}
            cur_opt = None
        else:
            if cur is None:
                continue
            if cur_opt is not None and cur["options"]:
                cur["options"][cur_opt] += " " + text
                if ln["bold"]:
                    cur["answer"] = cur_opt
            elif not cur["options"]:
                cur["question"] += " " + text
    flush()
    return questions


def parse_answer(lines):
    """'ANSWER: X' format, options like 'A. ...' (label may sit on its own line)."""
    questions, cur, cur_opt = [], None, None

    def flush():
        nonlocal cur
        if cur and len(cur["options"]) == 4 and cur["answer"] is not None:
            questions.append(cur)
        elif cur:
            print(f"  SKIP Q{cur['n']}: {len(cur['options'])} options, answer={cur['answer']}")

    for ln in lines:
        text = ln["text"]
        m_ans = ANSWER_RE.match(text)
        m_opt = OPT_UPPER_RE.match(text)
        m_q = QNUM_RE.match(text)
        if m_ans:
            if cur is not None:
                cur["answer"] = ord(m_ans.group(1).upper()) - ord("A")
            cur_opt = None
        elif m_opt and cur is not None and cur["answer"] is None:
            cur["options"].append(m_opt.group(2).strip())
            cur_opt = len(cur["options"]) - 1
        elif m_q and (cur is None or cur["answer"] is not None or len(cur["options"]) >= 4):
            flush()
            cur = {"n": int(m_q.group(1)), "question": m_q.group(2).strip(),
                   "options": [], "answer": None}
            cur_opt = None
        else:
            if cur is None:
                continue
            if cur_opt is not None and cur["options"]:
                # continuation of the option text (label "A." was on its own line)
                cur["options"][cur_opt] = (cur["options"][cur_opt] + " " + text).strip()
            else:
                cur["question"] = (cur["question"] + " " + text).strip()
    flush()
    return questions


def main():
    os.makedirs(OUTDIR, exist_ok=True)
    manifest = []
    for eid, name, pdf, fmt in EXAMS:
        if not os.path.exists(pdf):
            print(f"[SKIP] missing {pdf}")
            continue
        print(f"\n=== {name} ({pdf}, format={fmt}) ===")
        lines = get_lines(pdf)
        if fmt == "bold":
            qs = parse_bold(lines)
        elif fmt == "bold_paren":
            qs = parse_bold(lines, qnum_re=QNUM_PAREN_RE, strip_headers=True)
        else:
            qs = parse_answer(lines)
        out = [{"question": q["question"].strip(),
                "options": [o.strip() for o in q["options"]],
                "answer": q["answer"]}
               for q in qs]
        path = os.path.join(OUTDIR, f"{eid}.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, indent=1)
        print(f"  -> {len(out)} questions, wrote {path}")
        from collections import Counter
        print("  Answer distribution:", dict(sorted(Counter(q["answer"] for q in out).items())))
        manifest.append({"id": eid, "name": name, "file": f"{eid}.json", "count": len(out)})

    with open(os.path.join(OUTDIR, "exams.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f"\nWrote manifest web/exams.json: {[m['id'] for m in manifest]}")


if __name__ == "__main__":
    main()
