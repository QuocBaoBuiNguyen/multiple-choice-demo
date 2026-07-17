# Aviation Quiz

A multiple-choice exam website. Each attempt draws **80 random questions** from
the exam bank you pick, grades your answers, and lets you review the correct ones.

Three exam banks are extracted from the source PDFs:

| Exam | Source PDF | Questions |
| --- | --- | --- |
| Communications | `COMMUNICATIONS.pdf` | 500 |
| Meteorology | `METEOROLOGY.pdf` | 900 |
| Operational Procedures | `Operational Procedure.pdf` | 407 |
| Air Law | `AIRLAW.pdf` | 80 |

## Structure

```
web/
  index.html          # UI (exam picker + quiz)
  style.css
  app.js              # quiz + grading logic (runs in the browser)
  exams.json          # manifest listing the available exams
  communications.json # question banks (one per exam)
  meteorology.json
  operational.json
parse_pdf.py          # extracts questions from the PDFs (re-run when PDFs change)
render.yaml           # Render deployment config
```

## Run locally

```bash
cd web
python3 -m http.server 8000
# open http://localhost:8000
```

## Re-extract questions (after editing a PDF)

```bash
pip install pymupdf
python3 parse_pdf.py     # rewrites web/*.json and web/exams.json
```

The extractor handles three PDF layouts:

- **bold** — correct option in bold, questions numbered `1.` (Communications, Meteorology).
- **bold_paren** — correct option in bold, questions numbered `1)`, page headers stripped (Air Law).
- **answer** — correct option given on an `ANSWER: X` line (Operational Procedures).

Questions whose answer cannot be determined (e.g. a PDF section with no answer key)
are skipped so only reliably-keyed questions reach the exam.

## Deploy to Render (Static Site — free)

1. Push this folder to GitHub:
   ```bash
   git remote add origin https://github.com/<user>/<repo>.git
   git push -u origin main
   ```
2. Go to https://dashboard.render.com → **New +** → **Static Site**.
3. Connect the repo. Render reads `render.yaml`, or set it manually:
   - **Publish directory:** `web`
   - **Build command:** leave empty
4. **Create Static Site** → a public URL is ready in about a minute.

> Grading runs in the browser, so answers live in the `*.json` files the browser
> downloads — fine for self-study. To hide answers you'd need a scoring backend.
