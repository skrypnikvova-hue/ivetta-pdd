'use strict';
const NS = 'ivetta.v3.';
const $ = id => document.getElementById(id);
const P = window.IvettaPayments;
const TRIAL_MS = P.TRIAL_DAYS * 864e5;
const EXAM_Q = 20, EXAM_MIN = 20, EXAM_MAX_WRONG = 2;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mem = new Map(); let storageOK = true;
try { localStorage.setItem(NS + 't', '1'); localStorage.removeItem(NS + 't'); } catch (e) { storageOK = false; }
const store = {
  get(k) { try { return storageOK ? localStorage.getItem(NS + k) : (mem.get(k) ?? null); } catch (e) { return mem.get(k) ?? null; } },
  set(k, v) { try { storageOK ? localStorage.setItem(NS + k, v) : mem.set(k, v); } catch (e) { mem.set(k, v); } }
};
const state = { cat: 'CD', mode: 'all', ticket: 1, topic: '', index: 0, showAnswer: false, auto: true, sound: true, mistakes: new Set(), done: new Set(), mastered: new Set(), session: { ok: 0, bad: 0 }, exam: null, ledger: {} };
let allQuestions = [], topics = [], current = [], explainMap = new Map(), bankError = false;
let shuffleOrder = null; // permutation of indices 0..N-1 for the 'all' (marathon) mode; null = sequential
let answeredIndex = -1, lastChoice = -1, advanceTimer = null, examTimer = null, topicError = false, pgRange = 14; let lastTickSec = -1;
const k = s => state.cat + ':' + s;
const examKey = () => 'exam:' + state.cat;
const historyKey = () => 'exams:' + state.cat;
const bankPath = () => state.cat === 'CD' ? './tickets_cd_2026.json' : './tickets_ab_2026.json';
const topicsManifest = () => state.cat === 'CD' ? './topics.json' : './ab/topics.json';
const topicsDir = () => state.cat === 'CD' ? './topics/' : './ab/topics/';
const maxTicket = () => allQuestions.reduce((m, q) => Math.max(m, q.ticket || 1), 1);
const ctxKey = (m = state.mode, t = state.ticket, tp = state.topic) => m === 'ticket' ? 'ticket:' + t : m === 'topic' ? 'topic:' + tp : m;
const marathActive = () => state.mode === 'all' && !!shuffleOrder && shuffleOrder.length > 0;
const posKey = () => marathActive() ? 'marathShufflePos' : k('p:' + ctxKey());
const titleOf = () => state.mode === 'exam' ? 'Экзамен' : state.mode === 'ticket' ? 'Билет ' + state.ticket : state.mode === 'topic' ? state.topic : state.mode === 'mistakes' ? 'Мои ошибки' : state.mode === 'review' ? 'Повторение' : 'Марафон';
const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function migrateLegacy() {
  if (store.get('migrated5')) return;
  ['last', 'mistakes', 'done', 'mastered', 'daily'].forEach(s => { const v = store.get(s); if (v !== null) store.set('CD:' + s, v); });
  try {
    const src = storageOK ? localStorage : null;
    if (src) for (let i = 0; i < src.length; i++) { const key = src.key(i); if (key && key.startsWith(NS + 'p:')) store.set('CD:' + key.slice(NS.length), src.getItem(key)); }
  } catch (e) {}
  store.set('migrated5', '1');
}
function getEnt() { try { return JSON.parse(store.get('ent') || 'null'); } catch (e) { return null; } }
function entStatus() {
  let e = getEnt();
  if (e && e.license) return { kind: 'licensed', e };
  if (!e || !e.trialStart) { e = { trialStart: Date.now() }; store.set('ent', JSON.stringify(e)); }
  const left = TRIAL_MS - (Date.now() - e.trialStart);
  return left > 0 ? { kind: 'trial', left, e } : { kind: 'expired', e };
}
const entitled = () => entStatus().kind !== 'expired';
const daysLeft = ms => Math.max(1, Math.ceil(ms / 864e5));
const todayKey = () => new Date().toLocaleDateString('sv-SE');
function getDaily() { try { return JSON.parse(store.get('daily:' + state.cat) || '{}'); } catch (e) { return {}; } }
function recordDaily(ok) {
  const d = getDaily(), key = todayKey(), r = d[key] || { a: 0, c: 0, w: 0 };
  r.a++; ok ? r.c++ : r.w++; d[key] = r;
  const keys = Object.keys(d).sort(); if (keys.length > 90) keys.slice(0, keys.length - 90).forEach(x => delete d[x]);
  store.set('daily:' + state.cat, JSON.stringify(d));
}
function streak(d) {
  let s = 0, dt = new Date();
  if (!d[todayKey()] || !d[todayKey()].a) dt.setDate(dt.getDate() - 1);
  for (;;) { const key = dt.toLocaleDateString('sv-SE'); if (d[key] && d[key].a) { s++; dt.setDate(dt.getDate() - 1); } else break; }
  return s;
}
function getHistory() { try { return JSON.parse(store.get(historyKey()) || '[]'); } catch (e) { return []; } }
function saveExam() { store.set(examKey(), state.exam ? JSON.stringify(state.exam) : 'null'); }
function save() {
  store.set(posKey(), String(state.index));
  store.set(k('last'), JSON.stringify({ mode: state.mode, ticket: state.ticket, topic: state.topic }));
  store.set('prefs', JSON.stringify({ showAnswer: state.showAnswer, auto: state.auto, sound: state.sound }));
  store.set(k('mistakes'), JSON.stringify([...state.mistakes]));
  store.set(k('done'), JSON.stringify([...state.done]));
  store.set(k('mastered'), JSON.stringify([...state.mastered]));
  store.set(k('ans:' + ctxKey()), JSON.stringify(state.ledger));
}
function load() {
  try {
    const l = JSON.parse(store.get(k('last')) || 'null');
    if (l) { state.mode = l.mode || 'all'; state.ticket = l.ticket || 1; state.topic = l.topic || ''; }
    const p = JSON.parse(store.get('prefs') || 'null');
    if (p) { state.showAnswer = !!p.showAnswer; state.auto = p.auto !== false; state.sound = p.sound !== false; }
    state.mistakes = new Set(JSON.parse(store.get(k('mistakes')) || '[]'));
    state.done = new Set(JSON.parse(store.get(k('done')) || '[]'));
    state.mastered = new Set(JSON.parse(store.get(k('mastered')) || '[]'));
    shuffleOrder = JSON.parse(store.get('marathShuffle') || 'null');
  } catch (e) {}
  state.index = parseInt(store.get(posKey()) || '0', 10) || 0;
  if (!entitled()) state.showAnswer = false;
  state.exam = null;
  try {
    const ex = JSON.parse(store.get(examKey()) || 'null');
    if (ex && Array.isArray(ex.ids) && ex.ids.length && ex.deadline > Date.now()) { state.exam = ex; state.mode = 'exam'; state.index = ex.i || 0; }
  } catch (e) {}
  if (!state.exam && state.mode === 'exam') { shuffleOrder = null; store.set('marathShuffle', 'null'); state.mode = 'all'; state.index = parseInt(store.get(k('p:all')) || '0', 10) || 0; }
}
let actx = null;
function ac() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (actx && actx.state === 'suspended') actx.resume(); return actx; }
function tone(f, d, t, g, w) { const c = ac(); if (!c || !state.sound) return; const o = c.createOscillator(), v = c.createGain(), s = c.currentTime + (w || 0); o.type = t || 'sine'; o.frequency.value = f; v.gain.setValueAtTime(.0001, s); v.gain.exponentialRampToValueAtTime(g || .12, s + .015); v.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(v).connect(c.destination); o.start(s); o.stop(s + d + .05); }
const sfx = { tap: () => tone(520, .06, 'triangle', .05), ok: () => { tone(660, .12); tone(880, .18, 'sine', .1, .09); }, bad: () => tone(150, .22, 'square', .06), win: () => [523, 659, 784, 1043].forEach((f, i) => tone(f, .22, 'sine', .1, i * .11)) };
addEventListener('pointerdown', () => ac(), { once: true });
async function loadExplanations() {
  explainMap = new Map();
  const lists = await Promise.all(topics.map(async name => {
    try { return await (await fetch(topicsDir() + encodeURIComponent(name) + '.json')).json(); } catch (e) { return []; }
  }));
  lists.forEach(arr => (arr || []).forEach(it => {
    if (!it || it.id === undefined) return;
    const tip = it.answer_tip || it.explanation || it.comment || '';
    if (tip) explainMap.set(it.id, String(tip));
  }));
}
function getLog() { try { return JSON.parse(store.get(k('log')) || '{}'); } catch (e) { return {}; } }
function dueIds() {
  const log = getLog(); const now = Date.now(); const DAY = 864e5; const due = [];
  state.mistakes.forEach(id => { const r = log[id]; if (!r || now - r.t > DAY) due.push(id); });
  Object.keys(log).forEach(id => { const r = log[id]; if (state.mistakes.has(id)) return; if (r.ok && now - r.t > 3 * DAY) due.push(id); else if (!r.ok && now - r.t > DAY) due.push(id); });
  if (!due.length) allQuestions.forEach(q => { if (!log[q.id] && due.length < 20) due.push(q.id); });
  return due.slice(0, 20);
}
const explanationFor = q => q.explanation || q.answer_tip || explainMap.get(q.id) || '';
function correctIndex(q) {
  for (let i = 0; i < q.answers.length; i++) {
    const a = q.answers[i];
    if (a.isCorrect === true || (a.isCorrect === undefined && q.correctIndex === i)) return i;
  }
  return -1;
}
function paintBoard() {
  const b = $('examBoard');
  if (!b) return;
  if (!state.exam) { b.innerHTML = ''; return; }
  b.innerHTML = state.exam.ids.map((id, i) => {
    const cls = i < state.exam.i ? (state.exam.wrong.includes(id) ? 'bad' : 'ok') : i === state.exam.i ? 'cur' : 'todo';
    return '<i class="' + cls + '" title="' + (i + 1) + '"></i>';
  }).join('');
}
function showExplanation(q) {
  const tip = explanationFor(q);
  if (!tip) return false;
  const old = document.getElementById('explainBox'); if (old) old.remove();
  const box = document.createElement('div'); box.id = 'explainBox'; box.className = 'explain';
  const head = document.createElement('div'); head.className = 'explain-head';
  head.innerHTML = '<span class="explain-ic">💡</span><b>Пояснение</b>';
  const body = document.createElement('div'); body.className = 'explain-body';
  const lead = document.createElement('strong');
  lead.textContent = 'Правильный ответ: ' + (correctIndex(q) + 1);
  body.append(lead, document.createTextNode(tip.replace(/^Правильный ответ:\s*\d+[.\s]*/i, '')));
  const foot = document.createElement('div'); foot.className = 'explain-foot';
  foot.textContent = 'Автопереход отключён для этого вопроса — читай спокойно и жми «Далее».';
  box.append(head, body, foot);
  $('answers').after(box);
  $('nextBtn').classList.add('invite');
  return true;
}
async function loadData() {
  bankError = false;
  try { allQuestions = await (await fetch(bankPath())).json(); }
  catch (e) { allQuestions = []; bankError = true; }
  try { topics = await (await fetch(topicsManifest())).json(); } catch (e) { topics = []; }
  await loadExplanations();
  load(); syncControls();
  if (state.exam) { show('quiz'); rebuild(); startExamTimer(); }
  else { const v = document.body.dataset.view; show(v === 'empty' ? 'quiz' : v); rebuild(); }
}
async function rebuild() {
  clearAdvance(); topicError = false;
  try { state.ledger = JSON.parse(store.get(k('ans:' + ctxKey())) || '{}'); } catch (e) { state.ledger = {}; }
  let list = allQuestions;
  if (state.mode === 'all' && shuffleOrder && shuffleOrder.length === allQuestions.length) {
    list = shuffleOrder.map(i => allQuestions[i]);
  }
  if (state.mode === 'exam') list = state.exam ? state.exam.ids.map(id => allQuestions.find(q => q.id === id)).filter(Boolean) : [];
  else if (state.mode === 'ticket') list = allQuestions.filter(q => q.ticket === state.ticket);
  else if (state.mode === 'mistakes') list = allQuestions.filter(q => state.mistakes.has(q.id));
  else if (state.mode === 'review') list = dueIds().map(id => allQuestions.find(q => q.id === id)).filter(Boolean);
  else if (state.mode === 'topic') {
    try { const d = await (await fetch(topicsDir() + encodeURIComponent(state.topic) + '.json')).json(); const ids = new Set(d.map(x => x.id)); list = allQuestions.filter(q => ids.has(q.id)); }
    catch (e) { topicError = true; list = []; }
  }
  current = list; if (state.index >= current.length) state.index = 0;
  answeredIndex = -1; lastChoice = -1; render(true); refreshMenu();
}
function setContext(mode, ticket, topic) {
  save(); state.mode = mode;
  if (mode === 'review') { state.ledger = {}; store.set(k('ans:review'), '{}'); }
  if (ticket !== undefined) state.ticket = ticket;
  if (topic !== undefined) state.topic = topic;
  state.index = parseInt(store.get(posKey()) || '0', 10) || 0;
  state.session = { ok: 0, bad: 0 }; save(); closeSheets(); show('quiz'); rebuild();
}
async function setCategory(cat) {
  if (cat === state.cat) { closeSheets(); return; }
  const view = document.body.dataset.view;
  save(); state.cat = cat; store.set('cat', cat);
  state.session = { ok: 0, bad: 0 };
  clearInterval(examTimer);
  await loadData();
  show(view === 'home' ? 'home' : 'quiz'); rebuild(); refreshHome(); syncControls();
  closeSheets(); toast('Категория ' + cat + (bankError ? ' · банк ещё не загружен' : ''));
}
function startExam(resume) {
  let ex = null;
  if (resume) { try { const p = JSON.parse(store.get(examKey()) || 'null'); if (p && p.deadline > Date.now() && p.ids && p.ids.length) ex = p; } catch (e) {} }
  if (resume && !ex) { try { const p = JSON.parse(store.get(examKey()) || 'null'); if (p && p.ids && p.ids.length && p.deadline <= Date.now()) { state.exam = p; finishExam(false, 'Время вышло'); return; } } catch (e) {} }
  if (!ex) {
    if (!allQuestions.length) { toast('Банк ' + state.cat + ' ещё не загружен'); return; }
    const ids = allQuestions.map(q => q.id);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
    ex = { ids: ids.slice(0, EXAM_Q), i: 0, wrong: [], deadline: Date.now() + EXAM_MIN * 60000 };
  }
  state.exam = ex; state.mode = 'exam'; state.index = ex.i || 0; lastTickSec = -1;
  saveExam(); save(); closeSheets(); show('quiz'); rebuild(); startExamTimer(); sfx.tap();
}
function startExamTimer() { clearInterval(examTimer); examTimer = setInterval(tick, 1000); tick(); }
function tick() {
  if (!state.exam) return;
  const left = state.exam.deadline - Date.now();
  if (left <= 0) { if (document.body.dataset.view === 'quiz') { finishExam(false, 'Время вышло'); } else if (!state.exam.expiredNoted) { state.exam.expiredNoted = true; state.exam.deadline = Date.now() - 1; saveExam(); } return; }
  const el = $('examTime');
  if (el) { el.textContent = fmt(left); el.classList.toggle('low', left < 60000); el.classList.toggle('critical', left < 10000); }
  const sec = Math.ceil(left / 1000);
  if (sec <= 10 && sec !== lastTickSec) { lastTickSec = sec; sfx.tap(); }
}
function finishExam(pass, reason) {
  clearInterval(examTimer); clearAdvance();
  const ex = state.exam; if (!ex) return;
  const hist = getHistory();
  hist.push({ at: Date.now(), pass: pass, ok: ex.ids.length - ex.wrong.length, bad: ex.wrong.length, secs: Math.round((EXAM_MIN * 60000 - (ex.deadline - Date.now())) / 1000) });
  while (hist.length > 20) hist.shift();
  store.set(historyKey(), JSON.stringify(hist));
  const wrongIds = ex.wrong.slice();
  state.exam = null; saveExam(); answeredIndex = -1;
  shuffleOrder = null; store.set('marathShuffle', 'null');
  state.mode = 'all'; state.index = parseInt(store.get(k('p:all')) || '0', 10) || 0; save();
  $('exBadge').textContent = pass ? '🏆' : '💥';
  $('exTitle').textContent = pass ? 'Экзамен сдан!' : 'Экзамен не сдан';
  $('exStats').textContent = state.cat + ' · ' + (reason ? reason + ' · ' : '') + 'верно ' + (ex.ids.length - wrongIds.length) + ' из ' + ex.ids.length + ' · ошибок ' + wrongIds.length + ' · время ' + fmt((EXAM_MIN * 60000 - (ex.deadline - Date.now())));
  const rv = $('exReview'); rv.innerHTML = '';
  if (!wrongIds.length) { const p = document.createElement('p'); p.textContent = 'Без ошибок — чисто!'; rv.appendChild(p); }
  wrongIds.forEach(id => {
    const q = allQuestions.find(x => x.id === id); if (!q) return;
    const item = document.createElement('div'); item.className = 'ex-review-item';
    const b = document.createElement('b'); b.textContent = q.text; item.appendChild(b);
    const ok = document.createElement('div'); ok.className = 'ok'; ok.textContent = '✓ ' + (q.answers[correctIndex(q)] || {}).text; item.appendChild(ok);
    const tip = explanationFor(q);
    if (tip) { const t = document.createElement('div'); t.className = 'tip'; t.textContent = tip; item.appendChild(t); }
    rv.appendChild(item);
  });
  show('examResult'); refreshMenu(); refreshHome();
  if (pass) { sfx.win(); confetti(); } else sfx.bad();
}
function show(v) {
  ['home', 'quiz', 'progress', 'info', 'done', 'empty', 'examResult'].forEach(x => $(x + 'View').hidden = x !== v);
  document.body.dataset.view = v;
  $('appbarMid').hidden = v !== 'quiz';
  window.scrollTo(0, 0);
  if (v === 'home') refreshHome();
  if (v === 'progress') renderProgress();
  if (v === 'info') renderInfo();
  if (v === 'quiz') { if (state.exam && state.exam.deadline <= Date.now()) { finishExam(false, 'Время вышло'); return; } if (current.length) render(); }
}
function paintProgress() {
  const exam = state.mode === 'exam' && state.exam;
  const answered = exam ? state.exam.i + Number(answeredIndex === state.exam.i) : current.filter(q => state.ledger[q.id]).length;
  $('answeredChip').textContent = 'Отвечено ' + answered + ' / ' + current.length;
  const start = Math.floor(state.index / 20) * 20;
  $('questionProgress').replaceChildren(...current.slice(start, start + 20).map((q, i) => {
    const dot = document.createElement('i');
    if (start + i === state.index) dot.className = 'current';
    else if (exam ? start + i < answered : state.ledger[q.id]) dot.className = 'answered';
    return dot;
  }));
}
function render(resetScroll = false) {
  const oldEx = document.getElementById('explainBox'); if (oldEx) oldEx.remove();
  $('nextBtn').classList.remove('invite');
  const isExam = state.mode === 'exam';
  $('examHud').hidden = !isExam;
  $('quizView').classList.toggle('exam-active', isExam);
  if (!current.length) {
    show('empty');
    $('emptyText').textContent = bankError ? 'Банк ' + state.cat + ' ещё не загружен. Добавь tickets_' + state.cat.toLowerCase() + '_2026.json и темы.' : topicError ? 'Не удалось загрузить тему «' + state.topic + '».' : state.mode === 'mistakes' ? 'Ошибок пока нет — так держать!' : state.mode === 'review' ? 'Повторять пока нечего — вернись завтра или пройди билет.' : 'В этом разделе пока нет вопросов.';
    $('emptyRetryBtn').hidden = !(topicError || bankError); return;
  }
  const q = current[state.index], total = current.length;
  const rec = state.mode !== 'exam' ? state.ledger[q.id] : null;
  if (rec) { answeredIndex = state.index; lastChoice = rec.c; }
  const answered = answeredIndex === state.index;
  if (resetScroll) window.scrollTo(0, 0);
  const section = (state.mode === 'mistakes' || state.mode === 'review') ? 'Билет ' + q.ticket + ' · ' + titleOf() : titleOf();
  $('sectionTitle').textContent = section + ' · ' + (state.index + 1) + ' / ' + total;
  $('catChip').textContent = state.cat;
  paintProgress();
  $('qChip').textContent = isExam ? 'Экзамен' : state.cat + ' · ' + ((state.mode === 'mistakes' || state.mode === 'ticket') ? 'Билет ' + q.ticket : titleOf());
  if (isExam && state.exam) {
    tick();
    $('examDots').innerHTML = Array.from({ length: EXAM_MAX_WRONG + 1 }, (_, i) => '<i class="' + (i < state.exam.wrong.length ? 'hit' : '') + '"></i>').join('');
    $('examLeft').textContent = 'вопрос ' + (state.index + 1) + ' из ' + total;
    paintBoard();
  }
  $('questionText').textContent = q.text;
  const wrap = $('imageWrap'), img = $('questionImage');
  const n = String(q.image || '').split('/').pop();
  if (n && n.toLowerCase() !== 'no_image.jpg') {
    wrap.hidden = false;
    img.onerror = () => {
      if (state.cat === 'AB' && !img.src.includes('/images_ab/')) img.src = './images_ab/' + n;
      else wrap.hidden = true;
    };
    img.src = './images/' + n;
  } else {
    wrap.hidden = true;
    img.onerror = null;
    img.removeAttribute('src');
  }
  const box = $('answers'); box.innerHTML = '';
  q.answers.forEach((a, i) => {
    const ok = a.isCorrect === true || (a.isCorrect === undefined && q.correctIndex === i);
    const b = document.createElement('button'); b.className = 'answer';
    b.innerHTML = '<span class="num">' + (i + 1) + '</span><span></span>'; b.lastElementChild.textContent = a.text;
    if (answered) { b.disabled = true; if (ok) b.classList.add('correct'); else if (i === lastChoice) b.classList.add('wrong'); }
    else if (state.showAnswer && entitled() && ok && !isExam) b.classList.add('reveal');
    b.addEventListener('click', () => answer(i, ok, q)); box.appendChild(b);
  });
  if (answered && !isExam) showExplanation(q);
  $('prevBtn').disabled = isExam || state.index === 0;
  $('nextBtn').disabled = isExam ? (!answered || state.index === total - 1) : state.index === total - 1;
  $('autoBar').classList.remove('pending');
  syncControls();
}
function answer(i, ok, q) {
  if (answeredIndex === state.index) return;
  if (state.mode !== 'exam' && state.ledger[q.id]) return;
  answeredIndex = state.index; lastChoice = i;
  [...$('answers').children].forEach((b, idx) => {
    b.disabled = true;
    const good = q.answers[idx].isCorrect === true || (q.answers[idx].isCorrect === undefined && q.correctIndex === idx);
    if (good) b.classList.add('correct'); else if (idx === i) b.classList.add('wrong');
  });
  if (ok) { state.session.ok++; state.mistakes.delete(q.id); state.mastered.add(q.id); sfx.ok(); }
  else { state.session.bad++; state.mistakes.add(q.id); sfx.bad(); }
  if (state.mode !== 'exam') { state.ledger[q.id] = { c: i, ok: ok, t: Date.now() }; const lg = getLog(); lg[q.id] = { ok: ok, t: Date.now() }; store.set(k('log'), JSON.stringify(lg)); }
  recordDaily(ok); save(); paintProgress();
  if (state.mode === 'exam' && state.exam) {
    if (!ok) state.exam.wrong.push(q.id);
    state.exam.i = state.index; saveExam(); paintBoard();
    $('nextBtn').disabled = state.index === current.length - 1;
    if (state.exam.wrong.length > EXAM_MAX_WRONG) { finishExam(false, 'Превышен лимит ошибок'); return; }
    if (state.index >= current.length - 1) { finishExam(true, ''); return; }
    $('autoBar').classList.add('pending');
    advanceTimer = setTimeout(() => { state.exam.i = state.index + 1; state.index = state.exam.i; answeredIndex = -1; saveExam(); render(true); }, 1200);
    return;
  }
  const hasTip = showExplanation(q);
  if (!hasTip && state.auto) {
    $('autoBar').classList.add('pending');
    advanceTimer = setTimeout(() => state.index < current.length - 1 ? next() : complete(), 900);
  }
}
function clearAdvance() { clearTimeout(advanceTimer); advanceTimer = null; $('autoBar').classList.remove('pending'); }
function next() {
  clearAdvance();
  if (state.mode === 'exam') {
    if (answeredIndex !== state.index || state.index >= current.length - 1) return;
    state.exam.i = state.index + 1; state.index = state.exam.i; answeredIndex = -1; saveExam(); render(true); return;
  }
  if (state.index < current.length - 1) { state.index++; answeredIndex = -1; save(); render(true); } else complete();
}
function prev() { if (state.mode === 'exam') return; clearAdvance(); if (state.index > 0) { state.index--; answeredIndex = -1; save(); render(true); } }
function complete() {
  clearAdvance(); state.done.add(ctxKey()); save();
  const s = state.session, t = s.ok + s.bad;
  $('doneTitle').textContent = state.mode === 'ticket' ? 'Билет ' + state.ticket + ' пройден!' : 'Раздел пройден!';
  $('doneStats').textContent = t ? 'Верно: ' + s.ok + ' · Ошибок: ' + s.bad + ' · Точность: ' + Math.round(s.ok / t * 100) + '%' : 'Отличная работа!';
  $('nextSectionBtn').textContent = state.mode === 'ticket' ? 'Билет ' + (state.ticket % maxTicket() + 1) + ' →' : state.mode === 'topic' ? 'Следующая тема →' : 'В меню';
  show('done'); sfx.win(); confetti(); refreshMenu();
}
function refreshHome() {
  const st = entStatus(), d = getDaily();
  $('homeChip').textContent = st.kind === 'licensed' ? '✓ Пожизненный доступ' : st.kind === 'trial' ? 'Пробный период: ' + daysLeft(st.left) + ' дн.' : 'Пробный период завершён · «Ответ» 399 ₽';
  $('homeStreak').textContent = streak(d);
  $('homeToday').textContent = (d[todayKey()] || {}).a || 0;
  $('homeSub').innerHTML = allQuestions.length + ' вопросов · ' + maxTicket() + ' билетов · ' + topics.length + ' тем.<br>Сдай на права спокойно и с удовольствием.';
  $('homeContinueBtn').textContent = 'Продолжить: ' + titleOf() + ' →';
  $('homeExamBtn').textContent = state.exam ? '🎯 Вернуться к экзамену · ' + fmt(state.exam.deadline - Date.now()) : '🎯 Экзамен · ' + EXAM_Q + ' вопросов · ' + EXAM_MIN + ' минут';
  document.querySelectorAll('#catSwitch button').forEach(b => b.classList.toggle('active', b.dataset.cat === state.cat));
}
function renderProgress() {
  const d = getDaily(), t = d[todayKey()] || { a: 0, c: 0, w: 0 };
  $('pgToday').textContent = t.a; $('pgCorrect').textContent = t.c;
  $('pgAcc').textContent = t.a ? Math.round(t.c / t.a * 100) + '%' : '—';
  $('pgStreak').textContent = streak(d);
  let total = 0; Object.values(d).forEach(r => { total += r.a; });
  $('pgTotal').textContent = total;
  $('pgMastered').textContent = state.mastered.size + ' / ' + (allQuestions.length || 0);
  $('pgMistakes').textContent = state.mistakes.size;
  $('pgDue').textContent = dueIds().length;
  const hist = getHistory();
  $('pgExams').textContent = hist.filter(x => x.pass).length + ' / ' + hist.length;
  const pl = $('pgExamList'); pl.innerHTML = '';
  hist.slice(-5).reverse().forEach(x => { const d = document.createElement('div'); d.className = 'pg-exam-row'; d.innerHTML = '<span class=' + (x.pass ? 'ok' : 'bad') + '>' + (x.pass ? '✓ сдан' : '✗ не сдан') + '</span><span>' + new Date(x.at).toLocaleDateString('ru-RU') + '</span><span>' + x.ok + '/' + (x.ok + x.bad) + '</span><span>' + fmt(x.secs * 1000) + '</span>'; pl.appendChild(d); });
  const N = pgRange, days = [];
  for (let i = N - 1; i >= 0; i--) { const dt = new Date(); dt.setDate(dt.getDate() - i); const key = dt.toLocaleDateString('sv-SE'); days.push({ k: key, r: d[key] || { a: 0 }, today: i === 0, wd: 'впвсчпс'[dt.getDay()] }); }
  const max = Math.max(...days.map(x => x.r.a), 1), W = N * 26, H = 130;
  let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart"><defs><linearGradient id="pgG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8B5CF6"/><stop offset="1" stop-color="#3D5AFE"/></linearGradient></defs>';
  days.forEach((x, i) => {
    const h = Math.round(x.r.a / max * 86), bx = i * 26 + 5, by = 100 - h;
    svg += '<rect x="' + bx + '" y="' + by + '" width="16" height="' + Math.max(h, 2) + '" rx="5" class="bar' + (x.today ? ' today' : '') + '"><title>' + x.k + ': ' + x.r.a + ' ответов</title></rect>';
    if (x.r.a) svg += '<text x="' + (bx + 8) + '" y="' + (by - 5) + '" class="val">' + x.r.a + '</text>';
    svg += '<text x="' + (bx + 8) + '" y="118" class="wd' + (x.today ? ' today' : '') + '">' + x.wd + '</text>';
  });
  svg += '</svg>'; $('pgChart').innerHTML = svg;
  $('pgRange7').classList.toggle('active', N === 7); $('pgRange14').classList.toggle('active', N === 14);
}
function renderInfo() {
  const st = entStatus();
  $('infoChip').textContent = st.kind === 'licensed' ? '✓ активен' : st.kind === 'trial' ? 'trial ' + daysLeft(st.left) + ' дн.' : 'trial ended';
  $('infoTrialLine').textContent = st.kind === 'licensed' ? 'Спасибо! Доступ открыт навсегда на этом устройстве.' : st.kind === 'trial' ? 'Сейчас действует бесплатный пробный период: ' + daysLeft(st.left) + ' дн. Затем кнопка «Ответ» станет платной.' : 'Пробный период завершён. Оплати один раз — и кнопка «Ответ» твоя навсегда.';
  const lic = st.e && st.e.license;
  $('payBlock').hidden = !!lic; $('receiptPanel').hidden = !lic;
  if (lic) { $('rcKey').textContent = lic.key; $('rcDate').textContent = new Date(lic.issuedAt).toLocaleDateString('ru-RU'); $('rcAmount').textContent = lic.amount + ' ₽ · ' + (lic.last4 ? 'карта •••• ' + lic.last4 : 'оплата через Robokassa'); }
  $('payBadge').hidden = P.modeNow() !== 'mock';
  $('payHint').textContent = P.modeNow() === 'mock' ? 'Демо-режим: оплата имитируется локально, без банка.' : 'Вы перейдёте на защищённую страницу банка (Robokassa). Данные карты вводятся только там — мы их не видим и не храним.';
}
async function submitPay(e) {
  e.preventDefault();
  $('payError').hidden = true;
  // ВИТОК 100: redirect-only чекаут — данные карты только на странице банка; email обязателен (чек 54-ФЗ)
  const email = $('payEmail') ? $('payEmail').value.trim() : '';
  const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  $('errEmail').textContent = okEmail ? '' : 'Укажи email — на него придёт чек';
  if (!okEmail) return;
  const backend = P.modeNow() === 'backend';
  const btn = $('payBtn'); btn.disabled = true; btn.classList.add('loading'); btn.textContent = backend ? 'Переходим в банк…' : 'Обработка платежа…';
  try {
    const lic = await P.pay(null, email);
    const ent = getEnt() || { trialStart: Date.now() }; ent.license = lic; store.set('ent', JSON.stringify(ent));
    sfx.win(); confetti(); toast('Доступ активирован пожизненно 🎉');
    syncControls(); renderInfo(); refreshMenu();
  } catch (err) {
    $('payError').hidden = false;
    $('payError').textContent = err.code === 'declined' ? 'Банк отклонил платёж. Попробуй ещё раз или другую карту.'
      : err.code === 'server' ? (err.message || 'Не удалось создать платёж. Попробуйте ещё раз.')
      : err.code === 'network' ? 'Сеть недоступна. Попробуйте ещё раз.'
      : 'Платёж не прошёл. Попробуйте ещё раз.';
    sfx.bad();
  } finally { btn.disabled = false; btn.classList.remove('loading'); btn.textContent = 'Оплатить ' + P.PRICE + ' ₽ на странице банка'; }
}
function openSheet(id) { closeSheets(); $('scrim').hidden = false; $(id).hidden = false; if (id === 'ticketSheet') buildTickets(); if (id === 'topicSheet') buildTopics(); if (id === 'menuSheet') refreshMenu(); }
function closeSheets() { $('scrim').hidden = true; ['menuSheet', 'ticketSheet', 'topicSheet', 'catSheet'].forEach(i => $(i).hidden = true); }
function refreshMenu() {
  const b = (key, tot) => { const v = parseInt(store.get(k(key)) || '0', 10) || 0; return v > 0 ? 'с ' + (v + 1) + (tot ? '/' + tot : '') : ''; };
  $('badgeAll').textContent = b('p:all', allQuestions.length);
  $('badgeTicket').textContent = [...state.done].filter(x => x.startsWith('ticket:')).length ? '✓ ' + [...state.done].filter(x => x.startsWith('ticket:')).length : '';
  $('badgeTopic').textContent = b('p:topic:' + state.topic);
  $('badgeMistakes').textContent = state.mistakes.size ? state.mistakes.size + ' шт.' : '';
  $('badgeProgress').textContent = ((getDaily()[todayKey()] || {}).a || 0) + ' сегодня';
  $('badgeReview').textContent = dueIds().length ? dueIds().length + ' к повтору' : '';
  $('badgeCat').textContent = state.cat;
  const hist = getHistory();
  $('badgeExam').textContent = state.exam ? 'идёт' : hist.length ? (hist[hist.length - 1].pass ? '✓ сдан' : '✗ не сдан') : '';
  const st = entStatus();
  $('badgeInfo').textContent = st.kind === 'licensed' ? '✓' : st.kind === 'trial' ? daysLeft(st.left) + ' дн.' : '399 ₽';
}
function buildTickets() {
  const g = $('ticketGrid'); g.innerHTML = '';
  const n = maxTicket();
  for (let i = 1; i <= n; i++) {
    const b = document.createElement('button'); b.className = 'ticket-btn'; b.textContent = i;
    const key = 'ticket:' + i, p = parseInt(store.get(k('p:' + key)) || '0', 10) || 0;
    if (state.done.has(key)) b.classList.add('done'); else if (p > 0) b.classList.add('started');
    if (state.mode === 'ticket' && state.ticket === i) b.classList.add('current');
    b.addEventListener('click', () => { sfx.tap(); setContext('ticket', i); }); g.appendChild(b);
  }
}
function buildTopics() {
  const l = $('topicList'); l.innerHTML = '';
  topics.forEach(name => {
    const b = document.createElement('button'); b.className = 'topic-btn';
    const p = parseInt(store.get(k('p:topic:' + name)) || '0', 10) || 0;
    b.innerHTML = '<span></span>' + (p > 0 ? '<span class="mi-badge">с ' + (p + 1) + '</span>' : '');
    b.firstElementChild.textContent = name;
    b.addEventListener('click', () => { sfx.tap(); setContext('topic', undefined, name); }); l.appendChild(b);
  });
}
let toastTimer = null;
function toast(msg, label, fn) { const t = $('toast'); t.innerHTML = ''; t.append(document.createTextNode(msg)); if (label) { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', () => { fn(); t.classList.remove('show'); }); t.appendChild(b); } t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 6000); }
let cRAF = null;
function confetti() {
  if (REDUCED) return;
  const cv = $('confetti'), ctx = cv.getContext('2d');
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  const cols = ['#8B5CF6', '#3D5AFE', '#16A34A', '#F59E0B', '#D7263D', '#0EA5A5'];
  const ps = Array.from({ length: 130 }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 120, y: innerHeight * .35, vx: (Math.random() - .5) * 9, vy: -Math.random() * 11 - 3, s: Math.random() * 7 + 4, r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3, c: cols[Math.random() * cols.length | 0], life: 1 }));
  cancelAnimationFrame(cRAF); const t0 = performance.now();
  (function loop(t) { const dt = Math.min((t - t0) / 1000, 2.4); ctx.clearRect(0, 0, innerWidth, innerHeight); ps.forEach(p => { p.vy += .22; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life = 1 - dt / 2.4; ctx.save(); ctx.globalAlpha = Math.max(p.life, 0); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); ctx.restore(); }); if (dt < 2.4) cRAF = requestAnimationFrame(loop); else ctx.clearRect(0, 0, innerWidth, innerHeight); })(t0);
}
function syncControls() {
  const ok = entitled();
  const examLock = state.mode === 'exam';
  if (!ok) state.showAnswer = false;
  $('showAnswer').checked = state.showAnswer && !examLock;
  $('answerSwitch').classList.toggle('locked', !ok || examLock);
  $('switchLock').hidden = ok && !examLock;
  $('autoAdvance').checked = state.auto;
  $('soundBtn').querySelector('.ic-on').toggleAttribute('hidden', !state.sound);
  $('soundBtn').querySelector('.ic-off').toggleAttribute('hidden', state.sound);
  $('soundBtn').setAttribute('aria-label', state.sound ? 'Звук включён' : 'Звук выключен');
  document.querySelectorAll('#catSwitch button').forEach(b => b.classList.toggle('active', b.dataset.cat === state.cat));
}
window.__kzMarathon = {
  isOn: function () { return !!shuffleOrder && shuffleOrder.length > 0; },
  isAllMode: function () { return state.mode === 'all'; },
  toggle: function (on) {
    if (on) {
      // Запомнить позицию последовательного пути, чтобы выключение вернуло её же.
      store.set(k('p:' + ctxKey()), String(state.index));
      const n = allQuestions.length;
      const ids = allQuestions.map(function (_, i) { return i; });
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
      shuffleOrder = ids;
      store.set('marathShuffle', JSON.stringify(ids));
      state.index = 0;
    } else {
      // Запомнить позицию перемешанного пути и вернуть сохранённую позицию последовательного.
      store.set('marathShufflePos', String(state.index));
      shuffleOrder = null;
      store.set('marathShuffle', 'null');
      state.index = parseInt(store.get(k('p:' + ctxKey())) || '0', 10) || 0;
    }
    save();
    rebuild();
  }
};
window.__kzExam = {
  hasActive: function () { return !!state.exam && state.exam.deadline > Date.now(); },
  begin: function (fresh) { startExam(!fresh); }
};
document.addEventListener('DOMContentLoaded', () => {
  let deferredPrompt = null;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const ib = $('installBtn');
  if (!standalone) {
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; ib.hidden = false; });
    window.addEventListener('appinstalled', () => { ib.hidden = true; deferredPrompt = null; toast('Приложение установлено 🎉'); });
    if (ios) ib.hidden = false;
    ib.addEventListener('click', async () => {
      if (deferredPrompt) { deferredPrompt.prompt(); const ch = await deferredPrompt.userChoice; deferredPrompt = null; if (ch.outcome === 'accepted') ib.hidden = true; }
      else toast('iPhone: Поделиться → На экран «Домой», чтобы установить Ivetta PDD');
    });
  }
  state.cat = store.get('cat') === 'AB' ? 'AB' : 'CD';
  migrateLegacy();
  loadData();
  $('homeImg').addEventListener('error', () => { $('homeImg').hidden = true; $('homeFallback').toggleAttribute('hidden', false); });
  $('logoBtn').addEventListener('click', () => { sfx.tap(); show('home'); });
  $('menuBtn').addEventListener('click', () => { sfx.tap(); openSheet('menuSheet'); });
  $('catChip').addEventListener('click', () => { sfx.tap(); openSheet('catSheet'); });
  $('homeMenuBtn').addEventListener('click', () => openSheet('menuSheet'));
  $('homeContinueBtn').addEventListener('click', () => { show('quiz'); rebuild(); });
  $('homeExamBtn').addEventListener('click', () => { const kz = window.__kzExam; if (kz && kz.openStart) kz.openStart(); else startExam(!!state.exam); });
  $('examEnd').addEventListener('click', () => { if (!state.exam) return; toast('Завершить досрочно? Неотвеченные вопросы считаются ошибками', 'Завершить', () => { const ex = state.exam; const answeredCount = ex.i + (answeredIndex === ex.i ? 1 : 0); for (let i = answeredCount; i < ex.ids.length; i++) ex.wrong.push(ex.ids[i]); finishExam(ex.wrong.length <= EXAM_MAX_WRONG, 'Досрочное завершение'); }); });
  $('exAgain').addEventListener('click', () => startExam(false));
  $('exMenu').addEventListener('click', () => openSheet('menuSheet'));
  document.querySelectorAll('#catSwitch button').forEach(b => b.addEventListener('click', () => { sfx.tap(); setCategory(b.dataset.cat); }));
  document.querySelectorAll('[data-catpick]').forEach(b => b.addEventListener('click', () => { sfx.tap(); setCategory(b.dataset.catpick); }));
  $('scrim').addEventListener('click', closeSheets);
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheets));
  document.querySelectorAll('.menu-item').forEach(b => b.addEventListener('click', () => {
    const n = b.dataset.nav; sfx.tap();
    if (n === 'ticket') openSheet('ticketSheet');
    else if (n === 'topic') openSheet('topicSheet');
    else if (n === 'cat') openSheet('catSheet');
    else if (n === 'exam') { const kz = window.__kzExam; if (kz && kz.openStart) kz.openStart(); else startExam(!!state.exam); }
    else if (n === 'home' || n === 'progress' || n === 'info') { closeSheets(); show(n); }
    else setContext(n);
  }));
  $('answerSwitch').addEventListener('click', e => { if (state.mode === 'exam') { e.preventDefault(); toast('На экзамене подсказки отключены'); return; } if (!entitled()) { e.preventDefault(); show('info'); toast('Пробный период завершён — открой пожизненный доступ'); } });
  $('showAnswer').addEventListener('change', e => { if (state.mode === 'exam') { e.target.checked = false; toast('На экзамене подсказки отключены'); return; } if (!entitled()) { e.target.checked = false; show('info'); return; } state.showAnswer = e.target.checked; save(); if (!$('quizView').hidden) render(); });
  $('autoAdvance').addEventListener('change', e => { state.auto = e.target.checked; save(); if (!state.auto) clearAdvance(); });
  $('soundBtn').addEventListener('click', () => { state.sound = !state.sound; save(); syncControls(); if (state.sound) sfx.tap(); });
  $('prevBtn').addEventListener('click', prev); $('nextBtn').addEventListener('click', next);
  $('resetSectionBtn').addEventListener('click', () => { const key = ctxKey(), old = state.index; state.index = 0; state.done.delete(key); state.ledger = {}; save(); rebuild(); closeSheets(); toast('Прогресс раздела сброшен', 'Вернуть', () => { state.index = old; save(); rebuild(); }); });
  $('repeatBtn').addEventListener('click', () => { state.index = 0; state.session = { ok: 0, bad: 0 }; answeredIndex = -1; state.ledger = {}; save(); show('quiz'); render(true); });
  $('nextSectionBtn').addEventListener('click', () => { if (state.mode === 'ticket') setContext('ticket', state.ticket % maxTicket() + 1); else if (state.mode === 'topic') { const i = topics.indexOf(state.topic); setContext('topic', undefined, topics[(i + 1) % topics.length] || state.topic); } else openSheet('menuSheet'); });
  $('doneMenuBtn').addEventListener('click', () => openSheet('menuSheet'));
  $('emptyMenuBtn').addEventListener('click', () => openSheet('menuSheet'));
  $('emptyRetryBtn').addEventListener('click', () => loadData().then(() => { show('quiz'); rebuild(); }));
  $('imageWrap').addEventListener('click', () => { $('lightboxImg').src = $('questionImage').src; $('lightbox').hidden = false; });
  $('lightbox').addEventListener('click', () => { $('lightbox').hidden = true; });
  $('pgRange7').addEventListener('click', () => { pgRange = 7; renderProgress(); });
  $('pgRange14').addEventListener('click', () => { pgRange = 14; renderProgress(); });
  $('payForm').addEventListener('submit', submitPay);
  // ВИТОК 100/102: restore — локальная лицензия → серверный статус последнего платежа → email (кросс-девайс)
  $('restoreBtn').addEventListener('click', async () => {
    const e = getEnt();
    if (e && e.license) { toast('Покупка уже активна на этом устройстве ✓'); return; }
    const lic = await P.resumePay();
    if (lic) {
      const ent = getEnt() || { trialStart: Date.now() }; ent.license = lic; store.set('ent', JSON.stringify(ent));
      sfx.win(); confetti(); toast('Покупка восстановлена — доступ активен пожизненно 🎉');
      syncControls(); renderInfo(); refreshMenu();
    } else {
      $('restoreBlock').hidden = false;
      $('restoreEmail').focus();
    }
  });
  $('restoreSubmit').addEventListener('click', async () => {
    const key = $('restoreEmail').value.trim();
    const okKey = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(key) || /^[0-9]{1,12}$/.test(key);
    $('errRestore').textContent = okKey ? '' : 'Укажи email при оплате или номер заказа из чека';
    $('restoreError').hidden = true;
    if (!okKey) return;
    const btn = $('restoreSubmit'); btn.disabled = true; btn.textContent = 'Ищем…';
    try {
      const res = await P.restoreByKey(key);
      if (res.ok && res.token && res.license) {
        P.setDeviceToken(res.token);
        try { localStorage.removeItem('pdd_pending_order'); } catch (e) {}
        const ent = getEnt() || { trialStart: Date.now() };
        ent.license = { id: res.license.key, key: res.license.key, issuedAt: res.license.issuedAt, amount: res.license.amount, currency: res.license.currency, last4: null, provider: res.license.provider };
        store.set('ent', JSON.stringify(ent));
        $('restoreBlock').hidden = true;
        sfx.win(); confetti(); toast('Доступ восстановлен — активен пожизненно 🎉');
        syncControls(); renderInfo(); refreshMenu();
      } else {
        $('restoreError').hidden = false;
        $('restoreError').textContent = res.message || 'Не найдено. Проверьте email или номер заказа из чека.';
        sfx.bad();
      }
    } catch (err) {
      $('restoreError').hidden = false;
      $('restoreError').textContent = err.message || 'Не удалось связаться с сервером. Попробуйте ещё раз.';
      sfx.bad();
    } finally { btn.disabled = false; btn.textContent = 'Восстановить доступ'; }
  });
  $('copyRestoreLink').addEventListener('click', async () => {
    const t = P.deviceToken();
    if (!t) { toast('Сначала восстанови доступ по email или номеру заказа — тогда появится ссылка'); return; }
    const link = location.origin + location.pathname + '#ent=' + encodeURIComponent(t);
    try { await navigator.clipboard.writeText(link); toast('Ссылка скопирована — открой её на другом устройстве'); }
    catch (e) { toast('Ссылка: ' + link); }
  });
  let tx = 0, ty = 0;
  $('card').addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  $('card').addEventListener('touchend', e => { if (!$('scrim').hidden || !$('lightbox').hidden) return; const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; if (Math.abs(dx) > 60 && Math.abs(dy) < 80) dx < 0 ? next() : prev(); }, { passive: true });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeSheets(); $('lightbox').hidden = true; return; }
    if (!$('quizView').hidden && $('scrim').hidden) { if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); else if (/^[1-9]$/.test(e.key)) { const b = $('answers').children[+e.key - 1]; if (b && !b.disabled) b.click(); } }
  });
  setInterval(() => { syncControls(); if (document.body.dataset.view === 'home') refreshHome(); if (document.body.dataset.view === 'info') renderInfo(); validateServerAccess(); }, 60000);
  if (!storageOK) toast('Приватный режим: прогресс сохранится только до закрытия вкладки');
  if ('serviceWorker' in navigator) { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('./service-worker.js').catch(() => {}); navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); }); }
});
/* ВИТОК 100: redirect-only чекаут в HTML (card-полей нет); email видим всегда, кнопка «…на странице банка» */
/* ВИТОК 102/103: server-side entitlement — доступ проверяется с сервера, не только localStorage */
function applyServerLicense(lic, msg) {
  const ent = getEnt() || { trialStart: Date.now() };
  ent.license = { id: lic.key, key: lic.key, issuedAt: lic.issuedAt, amount: lic.amount, currency: lic.currency, last4: null, provider: lic.provider };
  store.set('ent', JSON.stringify(ent));
  sfx.win(); confetti(); toast(msg);
  syncControls(); renderInfo(); refreshMenu();
}
async function validateServerAccess() {
  const P = window.IvettaPayments;
  if (!P || !P.checkEntitlement || !P.deviceToken()) return;
  const res = await P.checkEntitlement();
  if (res && res.active && res.license) {
    const e = getEnt();
    if (!e || !e.license) applyServerLicense(res.license, 'Доступ подтверждён сервером ✓');
    return;
  }
  if (res && res.active === false) {
    P.setDeviceToken(null);
    const ent = getEnt();
    if (ent && ent.license) {
      delete ent.license;
      store.set('ent', JSON.stringify(ent));
      toast('Доступ отозван (возврат оплаты). Если это ошибка — напиши в поддержку.');
      syncControls(); renderInfo(); refreshMenu();
    }
  }
}
(async () => {
  const P = window.IvettaPayments;
  if (!P || !P.resumePay) return;
  // 1. ВИТОК 103: bearer deep-link #ent= (кросс-origin, НЕ cookie); legacy ?restore_token= сохранён
  const hashEnt = (location.hash.match(/#ent=([^&]+)/) || [])[1];
  const rt = hashEnt ? decodeURIComponent(hashEnt) : new URLSearchParams(location.search).get('restore_token');
  if (rt && P.setDeviceToken && P.checkEntitlement) {
    P.setDeviceToken(rt);
    history.replaceState(null, '', location.pathname);
    const res = await P.checkEntitlement();
    if (res && res.active && res.license) {
      applyServerLicense(res.license, 'Доступ восстановлен на этом устройстве 🎉');
    } else {
      P.setDeviceToken(null);
      toast('Ссылка восстановления недействительна или доступ отозван');
      show('info');
    }
    return;
  }
  // 2. ВИТОК 103: pending order (ставится при init) → поллинг restore{orderId} до оплаты
  let pending = null; try { pending = localStorage.getItem('pdd_pending_order'); } catch (e) {}
  if (pending && P.restoreByKey) {
    for (let i = 0; i < 60; i++) {
      try {
        const res = await P.restoreByKey(pending);
        if (res.ok && res.token && res.license) {
          P.setDeviceToken(res.token);
          try { localStorage.removeItem('pdd_pending_order'); } catch (e) {}
          applyServerLicense(res.license, 'Оплата подтверждена — доступ активирован пожизненно 🎉');
          return;
        }
      } catch (e) {}
      await new Promise(r => setTimeout(r, 3000));
    }
  }
  // 3. resume последнего платежа (?pay_id= / sessionStorage)
  const hadPayId = new URLSearchParams(location.search).has('pay_id');
  const lic = await P.resumePay();
  if (lic) {
    history.replaceState(null, '', location.pathname);
    const ent = getEnt() || { trialStart: Date.now() };
    ent.license = lic;
    store.set('ent', JSON.stringify(ent));
    sfx.win(); confetti(); toast('Оплата подтверждена банком — доступ активирован пожизненно 🎉');
    syncControls(); renderInfo(); refreshMenu();
    return;
  }
  if (hadPayId) { toast('Оплата не завершена на странице банка. Попробуй ещё раз'); show('info'); }
  // 4. сохранённый pdd_ent → серверная проверка (unlock или revoke)
  await validateServerAccess();
})();
(function(){
  var SIG = 'karusel-znaniy';
  function isFoot(t){ return t.indexOf('архитектура') >= 0 || (t.indexOf('· v') >= 0 && (t.indexOf('Ivetta') >= 0 || t.indexOf('IVETTA') >= 0)); }
  function normalize(root){
    var els = root.querySelectorAll('div, span, p, footer');
    for (var i=0;i<els.length;i++){
      var e = els[i];
      if (e.children.length === 0) {
        var t = (e.textContent||'').trim();
        if (isFoot(t) && t !== SIG) e.textContent = SIG;
      }
    }
  }
  function hideSwitches(root){
    var sheets = root.querySelectorAll('div, section, aside, dialog');
    var sheet = null, bl = Infinity;
    for (var i=0;i<sheets.length;i++){
      var t = sheets[i].textContent || '';
      if (t.indexOf('Главная') >= 0 && t.indexOf('Билеты') >= 0 && t.indexOf('Автопереход') >= 0 && t.length < bl) { sheet = sheets[i]; bl = t.length; }
    }
    if (!sheet) return;
    var sws = sheet.querySelectorAll('input[type="checkbox"], [role="switch"], .switch');
    for (var j=0;j<sws.length;j++){ sws[j].style.display = 'none'; }
    var ls = sheet.querySelectorAll('div, span, p, label');
    for (var k=0;k<ls.length;k++){
      var lt = (ls[k].textContent||'').trim();
      if (ls[k].children.length === 0 && lt.indexOf('Автопереход') >= 0) ls[k].style.display = 'none';
    }
  }
  function sheetRoot(){
    var els = document.querySelectorAll('div, section, aside, dialog');
    var best = null, bestLen = Infinity;
    for (var i=0;i<els.length;i++){
      var e = els[i];
      var t = e.textContent || '';
      if (t.indexOf('Сбросить прогресс') >= 0 && t.indexOf('Автопереход') >= 0 && e.querySelectorAll('button, a').length >= 3 && t.length < bestLen) { best = e; bestLen = t.length; }
    }
    return best;
  }
  function patch(){
    normalize(document);
    hideSwitches(document);
    var sheet = sheetRoot();
    if (!sheet || sheet.dataset.ivettaParity) return;
    sheet.dataset.ivettaParity = '1';
    var all = sheet.querySelectorAll('button, a, div, span');
    var best = null, bl = Infinity;
    for (var i=0;i<all.length;i++){
      var t = (all[i].textContent||'');
      if (t.indexOf('Сбросить прогресс') >= 0 && all[i].children.length <= 2 && t.length < bl) { best = all[i]; bl = t.length; }
    }
    if (best) best.remove();
    normalize(sheet);
    hideSwitches(sheet);
  }
  var timer = null;
  function schedule(){ if (timer) return; timer = setTimeout(function(){ timer = null; patch(); }, 250); }
  document.addEventListener('click', schedule, true);
  document.addEventListener('pointerup', schedule, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule); else schedule();
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
})();
(function(){
  var BASE = localStorage.getItem('iv_api_base') || ((location.hostname === '127.0.0.1' || location.hostname === 'localhost') ? 'http://127.0.0.1:8799' : '');
  var IID = localStorage.getItem('iv_install_id');
  if (!IID) { IID = 'w-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); localStorage.setItem('iv_install_id', IID); }
  var Q = [];
  try { Q = JSON.parse(localStorage.getItem('iv_evt_queue') || '[]'); } catch (e) { Q = []; }
  function persist() { try { localStorage.setItem('iv_evt_queue', JSON.stringify(Q.slice(-200))); } catch (e) {} }
  function flush() {
    if (!BASE || !Q.length) return;
    var batch = Q.splice(0, 50); persist();
    try {
      fetch(BASE + '/api/evt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(batch), keepalive: true })
        .then(function (r) { if (!r.ok) { Q = batch.concat(Q); persist(); } })
        .catch(function () { Q = batch.concat(Q); persist(); });
    } catch (e) { Q = batch.concat(Q); persist(); }
  }
  function evt(name, meta) {
    Q.push({ event_id: 'w-' + IID + '-' + name + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Math.floor(Date.now() / 1000), platform: 'web', app: 'ivetta-pdd', install_id: IID, name: name, meta: meta || {} });
    persist(); flush();
  }
  window.ivEvt = evt; window.ivFlush = flush; window.ivInstallId = IID;
  var origFetch = window.fetch;
  window.fetch = function (url, opt) {
    try {
      var u = String(url);
      if (u.indexOf('/create') >= 0 && opt && typeof opt.body === 'string') {
        opt.body += '&install_id=' + encodeURIComponent(IID) + '&platform=web';
      }
    } catch (e) {}
    return origFetch.apply(this, arguments);
  };
  if (!localStorage.getItem('iv_first_launch')) { localStorage.setItem('iv_first_launch', '1'); evt('first_launch'); }
  if (!sessionStorage.getItem('iv_session')) { sessionStorage.setItem('iv_session', '1'); evt('session_start'); }
  if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) evt('pwa_standalone_session');
  window.addEventListener('appinstalled', function () { evt('pwa_install'); });
  var paywallSeen = false;
  new MutationObserver(function () {
    if (paywallSeen) return;
    var t = document.body.innerText || '';
    if (t.indexOf('Оплата картой') >= 0 || (t.indexOf('399') >= 0 && t.indexOf('разово') >= 0)) { paywallSeen = true; evt('paywall_shown'); }
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button') : null;
    if (b && /оплатить|купить|399/i.test(b.textContent || '')) evt('pay_click');
  }, true);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
  setInterval(flush, 30000);
  flush();
})();