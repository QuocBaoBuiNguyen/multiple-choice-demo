'use strict';

const NUM_QUESTIONS = 80;
const PASS_RATIO = 0.75; // 75% để đạt

let bank = [];      // toàn bộ ngân hàng câu hỏi
let exam = [];      // 80 câu của lượt thi hiện tại
let answers = [];   // đáp án người dùng chọn cho từng câu (index hoặc null)
let graded = false;

const $ = (id) => document.getElementById(id);

// Fisher-Yates shuffle
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function init() {
  try {
    const res = await fetch('questions.json');
    bank = await res.json();
  } catch (e) {
    $('start-screen').innerHTML = '<p style="color:#dc2626">Không tải được ngân hàng câu hỏi.</p>';
    return;
  }
  $('bank-size').textContent = bank.length;
  $('start-btn').addEventListener('click', startExam);
}

function startExam() {
  exam = shuffle(bank).slice(0, Math.min(NUM_QUESTIONS, bank.length));
  answers = new Array(exam.length).fill(null);
  graded = false;

  $('start-screen').classList.add('hidden');
  $('result').classList.add('hidden');
  $('statusbar').classList.remove('hidden');
  $('quiz').classList.remove('hidden');
  $('bottom-actions').classList.remove('hidden');

  renderQuiz();
  updateProgress();
  window.scrollTo(0, 0);
}

function renderQuiz() {
  const quiz = $('quiz');
  quiz.innerHTML = '';
  exam.forEach((q, qi) => {
    const card = document.createElement('div');
    card.className = 'q';
    card.id = 'q' + qi;

    const head = document.createElement('div');
    head.className = 'q-head';
    head.innerHTML = `<span class="num">Câu ${qi + 1}.</span>${escapeHtml(q.question)}`;
    card.appendChild(head);

    q.options.forEach((opt, oi) => {
      const label = document.createElement('label');
      label.className = 'opt';
      label.id = `q${qi}o${oi}`;
      label.innerHTML =
        `<input type="radio" name="q${qi}" value="${oi}">` +
        `<span class="letter">${String.fromCharCode(97 + oi)})</span>` +
        `<span class="body">${escapeHtml(opt)}</span>`;
      label.querySelector('input').addEventListener('change', () => selectAnswer(qi, oi));
      card.appendChild(label);
    });
    quiz.appendChild(card);
  });
}

function selectAnswer(qi, oi) {
  if (graded) return;
  answers[qi] = oi;
  // cập nhật highlight lựa chọn
  for (let o = 0; o < exam[qi].options.length; o++) {
    $(`q${qi}o${o}`).classList.toggle('selected', o === oi);
  }
  updateProgress();
}

function updateProgress() {
  const done = answers.filter((a) => a !== null).length;
  $('progress').textContent = `Đã trả lời ${done}/${exam.length}`;
}

function submit() {
  const unanswered = answers.filter((a) => a === null).length;
  if (!graded && unanswered > 0) {
    const ok = confirm(`Còn ${unanswered} câu chưa trả lời. Vẫn nộp bài?`);
    if (!ok) return;
  }
  graded = true;

  let correct = 0;
  exam.forEach((q, qi) => {
    const chosen = answers[qi];
    if (chosen === q.answer) correct++;
    // tô màu đáp án
    for (let oi = 0; oi < q.options.length; oi++) {
      const el = $(`q${qi}o${oi}`);
      el.classList.remove('selected');
      const input = el.querySelector('input');
      input.disabled = true;
      if (oi === q.answer) {
        el.classList.add('correct');
        addTag(el, 'correct', 'Đáp án đúng');
      } else if (oi === chosen) {
        el.classList.add('wrong');
        addTag(el, 'wrong', 'Bạn chọn');
      }
    }
  });

  showResult(correct);
}

function addTag(el, cls, text) {
  const tag = document.createElement('span');
  tag.className = 'tag ' + cls;
  tag.textContent = text;
  el.appendChild(tag);
}

function showResult(correct) {
  const total = exam.length;
  const pct = Math.round((correct / total) * 100);
  const pass = correct / total >= PASS_RATIO;

  const box = $('result');
  box.className = 'card center';
  box.innerHTML =
    `<h2>${pass ? '🎉 Đạt!' : 'Chưa đạt'}</h2>` +
    `<div class="score ${pass ? 'pass' : 'fail'}">${correct}/${total}</div>` +
    `<div class="pct">${pct}% • cần ${Math.round(PASS_RATIO * 100)}% để đạt</div>` +
    `<button class="btn primary" id="retry-btn">Làm bài mới</button>` +
    `<button class="btn primary" id="review-btn" style="background:#6b7280">Xem lại bài</button>`;
  box.classList.remove('hidden');

  $('statusbar').classList.add('hidden');
  $('bottom-actions').classList.add('hidden');

  $('retry-btn').addEventListener('click', startExam);
  $('review-btn').addEventListener('click', () => {
    $('q0')?.scrollIntoView({ behavior: 'smooth' });
  });

  box.scrollIntoView({ behavior: 'smooth' });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

$('submit-btn') && $('submit-btn').addEventListener('click', submit);
$('submit-btn2') && $('submit-btn2').addEventListener('click', submit);

init();
