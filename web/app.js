'use strict';

const NUM_QUESTIONS = 80;
const PASS_RATIO = 0.75; // 75% to pass

let bank = [];      // question bank of the selected exam
let examMeta = null;// {id, name, file, count}
let exam = [];      // the 80 questions for the current attempt
let answers = [];   // user's chosen option index per question (or null)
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
    const res = await fetch('exams.json');
    const exams = await res.json();
    renderExamList(exams);
  } catch (e) {
    $('exam-list').innerHTML = '<p style="color:#dc2626">Failed to load the exam list.</p>';
  }
  $('submit-btn').addEventListener('click', submit);
  $('submit-btn2').addEventListener('click', submit);
}

function renderExamList(exams) {
  const list = $('exam-list');
  list.innerHTML = '';
  exams.forEach((ex) => {
    const row = document.createElement('button');
    row.className = 'exam-card';
    row.innerHTML =
      `<span class="exam-name">${escapeHtml(ex.name)}</span>` +
      `<span class="exam-meta">${ex.count} questions</span>` +
      `<span class="exam-go">Start &rarr;</span>`;
    row.addEventListener('click', () => loadAndStart(ex));
    list.appendChild(row);
  });
}

async function loadAndStart(ex) {
  examMeta = ex;
  try {
    const res = await fetch(ex.file);
    bank = await res.json();
  } catch (e) {
    alert('Failed to load questions for this exam.');
    return;
  }
  startExam();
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
    head.innerHTML = `<span class="num">Q${qi + 1}.</span>${escapeHtml(q.question)}`;
    card.appendChild(head);

    q.options.forEach((opt, oi) => {
      const label = document.createElement('label');
      label.className = 'opt';
      label.id = `q${qi}o${oi}`;
      label.innerHTML =
        `<input type="radio" name="q${qi}" value="${oi}">` +
        `<span class="letter">${String.fromCharCode(65 + oi)}.</span>` +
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
  for (let o = 0; o < exam[qi].options.length; o++) {
    $(`q${qi}o${o}`).classList.toggle('selected', o === oi);
  }
  updateProgress();
}

function updateProgress() {
  const done = answers.filter((a) => a !== null).length;
  $('progress').textContent = `Answered ${done}/${exam.length}`;
}

function submit() {
  const unanswered = answers.filter((a) => a === null).length;
  if (!graded && unanswered > 0) {
    const ok = confirm(`${unanswered} question(s) still unanswered. Submit anyway?`);
    if (!ok) return;
  }
  graded = true;

  let correct = 0;
  exam.forEach((q, qi) => {
    const chosen = answers[qi];
    if (chosen === q.answer) correct++;
    for (let oi = 0; oi < q.options.length; oi++) {
      const el = $(`q${qi}o${oi}`);
      el.classList.remove('selected');
      el.querySelector('input').disabled = true;
      if (oi === q.answer) {
        el.classList.add('correct');
        addTag(el, 'correct', 'Correct answer');
      } else if (oi === chosen) {
        el.classList.add('wrong');
        addTag(el, 'wrong', 'Your choice');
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
    `<h2>${pass ? '🎉 Passed!' : 'Not passed'}</h2>` +
    `<div class="muted">${escapeHtml(examMeta.name)}</div>` +
    `<div class="score ${pass ? 'pass' : 'fail'}">${correct}/${total}</div>` +
    `<div class="pct">${pct}% &bull; ${Math.round(PASS_RATIO * 100)}% required to pass</div>` +
    `<button class="btn primary" id="review-btn">Review answers</button>` +
    `<button class="btn primary" id="retry-btn">Retake this exam</button>` +
    `<button class="btn ghost" id="home-btn">Choose another exam</button>`;
  box.classList.remove('hidden');

  $('statusbar').classList.add('hidden');
  $('bottom-actions').classList.add('hidden');

  $('retry-btn').addEventListener('click', startExam);
  $('review-btn').addEventListener('click', () => {
    $('q0') && $('q0').scrollIntoView({ behavior: 'smooth' });
  });
  $('home-btn').addEventListener('click', goHome);

  box.scrollIntoView({ behavior: 'smooth' });
}

function goHome() {
  $('quiz').classList.add('hidden');
  $('quiz').innerHTML = '';
  $('result').classList.add('hidden');
  $('bottom-actions').classList.add('hidden');
  $('statusbar').classList.add('hidden');
  $('start-screen').classList.remove('hidden');
  window.scrollTo(0, 0);
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

init();
