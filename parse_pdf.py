#!/usr/bin/env python3
"""Trích câu hỏi trắc nghiệm từ COMMUNICATIONS.pdf.
Đáp án đúng = phương án được in đậm (bold) trong PDF.
Xuất ra questions.json.
"""
import fitz  # PyMuPDF
import json
import re

PDF = "COMMUNICATIONS.pdf"
OUT = "web/questions.json"

def is_bold(span):
    # flags bit 4 (value 16) = bold, hoặc tên font chứa "bold"
    if span["flags"] & 16:
        return True
    return "bold" in span["font"].lower()

def get_lines(pdf_path):
    """Trả về danh sách các dòng theo thứ tự đọc, mỗi dòng: {text, bold}."""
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
                # dòng được coi là "bold" nếu phần lớn ký tự (không phải khoảng trắng) là bold
                bold_chars = sum(len(s["text"].strip()) for s in spans if is_bold(s))
                total_chars = sum(len(s["text"].strip()) for s in spans)
                bold = total_chars > 0 and bold_chars >= total_chars * 0.5
                lines.append({"text": text, "bold": bold})
    doc.close()
    return lines

QNUM_RE = re.compile(r"^(\d+)\.\s*(.*)$")
OPT_RE = re.compile(r"^([a-d])\)\s*(.*)$", re.IGNORECASE)

def parse(lines):
    questions = []
    cur = None
    cur_opt = None  # đang gom option nào (index trong cur["options"])

    def flush():
        nonlocal cur
        if cur and len(cur["options"]) == 4 and cur["answer"] is not None:
            questions.append(cur)
        elif cur:
            print(f"BỎ QUA câu {cur['n']}: {len(cur['options'])} đáp án, answer={cur['answer']}")

    for ln in lines:
        text = ln["text"]
        m_opt = OPT_RE.match(text)
        m_q = QNUM_RE.match(text)

        # Ưu tiên nhận diện option trước (vì "a)" cũng có thể khớp nhầm câu hỏi không)
        if m_opt:
            letter = m_opt.group(1).lower()
            body = m_opt.group(2).strip()
            if cur is None:
                continue
            idx = len(cur["options"])
            cur["options"].append(body)
            if ln["bold"]:
                cur["answer"] = idx
            cur_opt = idx
        elif m_q and (cur is None or len(cur["options"]) >= 4):
            # câu hỏi mới chỉ bắt đầu khi câu cũ đã đủ 4 đáp án (tránh nhầm số trong đề)
            flush()
            cur = {"n": int(m_q.group(1)), "question": m_q.group(2).strip(),
                   "options": [], "answer": None}
            cur_opt = None
        else:
            # dòng nối tiếp: nối vào option đang gom, hoặc vào câu hỏi
            if cur is None:
                continue
            if cur_opt is not None and len(cur["options"]) > 0:
                cur["options"][cur_opt] += " " + text
                if ln["bold"]:
                    cur["answer"] = cur_opt
            elif len(cur["options"]) == 0:
                cur["question"] += " " + text
    flush()
    return questions

if __name__ == "__main__":
    lines = get_lines(PDF)
    qs = parse(lines)
    print(f"\nTổng số câu hợp lệ: {len(qs)}")
    # kiểm tra trùng số câu
    nums = [q["n"] for q in qs]
    dups = set(n for n in nums if nums.count(n) > 1)
    if dups:
        print("Số câu trùng:", sorted(dups))
    import os
    os.makedirs("web", exist_ok=True)
    # bỏ trường 'n' khi xuất, giữ gọn
    out = [{"question": q["question"], "options": q["options"], "answer": q["answer"]}
           for q in qs]
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"Đã ghi {OUT}")
