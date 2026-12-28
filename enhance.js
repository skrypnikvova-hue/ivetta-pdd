(function () {
  if (window.__kzEnh) { return; } window.__kzEnh = true;
  var KEY = 'kz.enh.v1';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var S = load();
  S.runs = S.runs || []; S.answered = S.answered || {};
  S.marathon = S.marathon || { mode: false, seed: 0, order: [], pos: 0, cat: 'CD' };
  S.marathon.ledger = S.marathon.ledger || {};
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffled(ids, seed) { var r = mulberry(seed); var a = ids.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function newSeed() { var s; do { s = (Math.random() * 2147483647) | 0; } while (s === S.marathon.seed); return s; }
  function deviceSeed() { if (!S.device) { var a = new Uint32Array(1); if (window.crypto && window.crypto.getRandomValues) { window.crypto.getRandomValues(a); } else { a[0] = (Math.random() * 4294967296) >>> 0; } S.device = a[0] >>> 0; save(S); } return S.device; }
  function sprintSeed() { S.sprintRuns = (S.sprintRuns || 0) + 1; var s; do { s = (deviceSeed() ^ Math.imul(S.sprintRuns, 2654435761) ^ (Date.now() & 0xffffffff)) >>> 0; } while (s === S.lastSprintSeed); S.lastSprintSeed = s; save(S); return s; }
  function curCat() { var c = document.getElementById('catChip'); var t = c && (c.textContent || '').trim(); return t === 'AB' ? 'AB' : 'CD'; }
  function bankPath(cat) { return cat === 'AB' ? 'tickets_ab_2026.json' : 'tickets_cd_2026.json'; }
  var banks = {};
  function norm(j) {
    var arr = Array.isArray(j) ? j : (j.questions || j.items || []);
    if (!arr.length && j.tickets) { arr = []; j.tickets.forEach(function (t) { (t.questions || []).forEach(function (q) { arr.push(q); }); }); }
    return arr.map(function (q, i) {
      var opts = q.opts || q.options || q.answers || [];
      var correct = q.correct != null ? q.correct : (q.answer != null ? q.answer : 0);
      if (q.correct == null && q.answer == null) { for (var k = 0; k < opts.length; k++) { if (opts[k] && opts[k].isCorrect) { correct = k; break; } } }
      return { id: q.id != null ? q.id : i, q: q.q || q.question || q.text || '', opts: opts, correct: correct, theme: q.theme || q.topic || '', image: q.image || null };
    });
  }
  function fetchBank(cb, cat) {
    var c = cat || curCat();
    if (banks[c]) { cb(banks[c]); return; }
    fetch(bankPath(c)).then(function (r) { return r.text(); }).then(function (t) { var j; try { j = JSON.parse(t); } catch (e) { var m = t.match(/=\s*(\[[\s\S]*\]|\{[\s\S]*\})\s*;?\s*$/); j = m ? JSON.parse(m[1]) : []; } banks[c] = norm(j); cb(banks[c]); }).catch(function () { cb([]); });
  }
  function sndTap() { if (window.tone) { tone(520, .06, 'triangle', .05); } }
  function sndOk() { if (window.tone) { tone(660, .12); tone(880, .18, 'sine', .1, .09); } }
  function sndBad() { if (window.tone) { tone(150, .22, 'square', .06); } }
  function sndWin() { if (window.tone) { [523, 659, 784, 1043].forEach(function (f, i) { tone(f, .22, 'sine', .1, i * .11); }); } }
  function fmtDur(secs) { var m = Math.floor(secs / 60), s = Math.floor(secs % 60); return m + ':' + (s < 10 ? '0' : '') + s; }
  function fmtWhen(iso) { var d = new Date(iso); return d.toLocaleDateString('ru-RU') + ', ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); }
  var css = document.createElement('style');
  css.textContent =
    'body{--bar-h:140px}' +
    'body[data-view="home"]{--bar-h:140px}' +
    'body[data-view="home"] .appbar{--bar-h:140px}' +
    'body[data-view="quiz"],body[data-view="kzSprint"],body[data-view="kzMarathon"]{--bar-h:210px}' +
    'body[data-view="kzSprint"] #stage,body[data-view="kzMarathon"] #stage{padding-top:2px;padding-bottom:calc(94px + env(safe-area-inset-bottom))}' +
    'body[data-view="kzSprint"] .bg,body[data-view="kzMarathon"] .bg{display:none}' +
    '.kz-switch-col{display:flex;flex-direction:column;gap:4px;flex-shrink:0;align-items:stretch}' +
    '.kz-switch-col .switch{width:100%;justify-content:space-between}' +
    '.kz-switch-col #catChip{align-self:flex-end;margin-top:2px}' +
    '.kz-qcard{padding:16px;box-shadow:none;animation:none}' +
    '.kz-qtext{font-size:18px;line-height:1.32;margin-bottom:12px;font-weight:750;letter-spacing:-.2px}' +
    '.kz-imgwrap{margin:0 0 12px;border-radius:var(--r-md);overflow:hidden;border:0;background:var(--surface);cursor:zoom-in;position:relative}' +
    '.kz-imgwrap img{display:block;width:100%;height:200px;object-fit:contain;background:#fff}' +
    '.kz-imgwrap figcaption{position:absolute;right:8px;bottom:8px;font-size:10.5px;font-weight:700;color:#fff;background:rgba(29,27,38,.6);padding:3px 8px;border-radius:6px}' +
    '.kz-answers{display:flex;flex-direction:column;gap:10px}' +
    '.kz-qcard .auto-bar{border-radius:0 0 var(--r-lg) var(--r-lg)}' +
    '.kz-prev{flex:1 1 0}.kz-next{flex:2 1 0}' +
    '.cat-switch.kz-seg{background:var(--surface-2);border:1px solid var(--line);backdrop-filter:none;-webkit-backdrop-filter:none;align-self:flex-start;margin:0 0 12px}' +
    '.cat-switch.kz-seg button{color:var(--muted)}' +
    '.cat-switch.kz-seg button.active{color:#fff}' +
    '.kz-setup-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}' +
    '.kz-setup-label{font-size:12.5px;font-weight:800;color:var(--muted);letter-spacing:.4px}' +
    '.kz-jlist{display:flex;flex-direction:column;gap:6px}' +
    '.kz-empty{color:var(--muted);font-size:14px;line-height:1.55;text-align:center;padding:18px 0}' +
    '.kz-start{width:100%}';
  document.head.appendChild(css);
  function el(id) { return document.getElementById(id); }
  function buildQBlock() {
    var root = document.createElement('div');
    root.innerHTML =
      '<div class="exam-hud" hidden><span class="exam-timer"></span><span class="exam-left"></span><button class="exam-end" type="button">Завершить</button></div>' +
      '<article class="card kz-qcard">' +
        '<div class="q-top"><span class="chip"></span><span class="question-progress" aria-hidden="true"></span></div>' +
        '<h1 class="kz-qtext"></h1>' +
        '<figure class="kz-imgwrap" hidden><img alt="Иллюстрация"><figcaption>Нажми, чтобы увеличить</figcaption></figure>' +
        '<div class="kz-answers" role="list"></div>' +
        '<div class="auto-bar"></div>' +
      '</article>' +
      '<div class="navbar"><button class="nav-btn kz-prev" type="button">← Назад</button><button class="nav-btn primary kz-next" type="button">Далее →</button></div>';
    var e = {
      root: root, hud: root.querySelector('.exam-hud'), timer: root.querySelector('.exam-timer'),
      left: root.querySelector('.exam-left'), end: root.querySelector('.exam-end'),
      chip: root.querySelector('.chip'), prog: root.querySelector('.question-progress'),
      text: root.querySelector('.kz-qtext'), fig: root.querySelector('.kz-imgwrap'),
      img: root.querySelector('.kz-imgwrap img'), answers: root.querySelector('.kz-answers'),
      auto: root.querySelector('.auto-bar'), prev: root.querySelector('.kz-prev'), next: root.querySelector('.kz-next')
    };
    e.fig.addEventListener('click', function () { if (!e.img.getAttribute('src')) { return; } el('lightboxImg').src = e.img.src; el('lightbox').hidden = false; });
    return e;
  }
  function byId(bank, id) { for (var i = 0; i < bank.length; i++) { if (bank[i].id === id) { return bank[i]; } } return null; }
  function paintQ(e, bank, ids, idx, ledger, chipText, cat, onPick) {
    var q = byId(bank, ids[idx]);
    if (!q) { return null; }
    e.chip.textContent = chipText;
    var start = Math.floor(idx / 20) * 20;
    e.prog.replaceChildren.apply(e.prog, ids.slice(start, start + 20).map(function (id, i) {
      var d = document.createElement('i');
      if (start + i === idx) { d.className = 'current'; } else if (ledger[id]) { d.className = 'answered'; }
      return d;
    }));
    e.text.textContent = q.q;
    var n = String(q.image || '').split('/').pop();
    if (n && n.toLowerCase() !== 'no_image.jpg') {
      e.fig.hidden = false;
      e.img.onerror = function () { if (cat === 'AB' && !e.img.src.includes('/images_ab/')) { e.img.src = './images_ab/' + n; } else { e.fig.hidden = true; } };
      e.img.src = './images/' + n;
    } else { e.fig.hidden = true; e.img.onerror = null; e.img.removeAttribute('src'); }
    var rec = ledger[q.id];
    e.answers.innerHTML = '';
    q.opts.forEach(function (a, i) {
      var ok = i === q.correct;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'answer';
      b.innerHTML = '<span class="num">' + (i + 1) + '</span><span></span>';
      b.lastElementChild.textContent = typeof a === 'string' ? a : (a.text || '');
      if (rec) { b.disabled = true; if (ok) { b.classList.add('correct'); } else if (i === rec.c) { b.classList.add('wrong'); } }
      else { b.addEventListener('click', function () { onPick(i, ok, q); }); }
      e.answers.appendChild(b);
    });
    e.prev.disabled = idx === 0;
    e.next.disabled = idx === ids.length - 1;
    e.auto.classList.remove('pending');
    return q;
  }
  function lockAnswers(e, q, choice) {
    Array.prototype.forEach.call(e.answers.children, function (b, idx) {
      b.disabled = true;
      if (idx === q.correct) { b.classList.add('correct'); } else if (idx === choice) { b.classList.add('wrong'); }
    });
  }
  function setMid(title, answeredText) {
    el('appbarMid').hidden = false;
    el('sectionTitle').textContent = title;
    el('answeredChip').textContent = answeredText;
    el('catChip').hidden = false;
  }
  var APP_VIEWS = ['home', 'quiz', 'progress', 'info', 'done', 'empty', 'examResult'];
  var sprintSec = document.createElement('section'); sprintSec.id = 'kzSprintView'; sprintSec.hidden = true;
  var marathonSec = document.createElement('section'); marathonSec.id = 'kzMarathonView'; marathonSec.hidden = true;
  el('stage').appendChild(sprintSec); el('stage').appendChild(marathonSec);
  function showKz(name) {
    APP_VIEWS.forEach(function (x) { var v = el(x + 'View'); if (v) { v.hidden = true; } });
    sprintSec.hidden = name !== 'kzSprint';
    marathonSec.hidden = name !== 'kzMarathon';
    document.body.dataset.view = name;
    window.scrollTo(0, 0);
  }
  var lastAppView = 'home';
  var bootResuming = !!(S.marathon.mode && S.marathon.order.length);
  var bootResumeReady = false, bootAppShown = false;
  function bootTryShow() {
    if (bootResuming && bootResumeReady && bootAppShown) { showKz('kzMarathon'); bootResuming = false; }
  }
  var appShow = window.show;
  window.show = function (v) {
    appShow(v);
    lastAppView = v;
    sprintSec.hidden = true; marathonSec.hidden = true;
    el('catChip').hidden = v !== 'quiz';
    bootAppShown = true; bootTryShow();
  };
  var appOpenSheet = window.openSheet;
  window.openSheet = function (id) { appOpenSheet(id); if (id === 'menuSheet') { updateBadge(); } };
  document.addEventListener('pointerdown', function () { bootResuming = false; }, { once: true });
  var col = document.createElement('div'); col.className = 'kz-switch-col';
  var answerSwitch = el('answerSwitch');
  answerSwitch.insertAdjacentElement('beforebegin', col);
  col.appendChild(answerSwitch);
  var shuffleLabel = document.createElement('label'); shuffleLabel.className = 'switch'; shuffleLabel.title = 'Случайный порядок вопросов марафона';
  shuffleLabel.innerHTML = '<input type="checkbox" id="kzShuffle"><span class="track"><span class="knob"></span></span><span class="switch-label">Перемешать</span>';
  col.appendChild(shuffleLabel);
  var shuffleInput = el('kzShuffle');
  col.appendChild(el('catChip'));
  el('catChip').hidden = true;
  function syncTg() { shuffleInput.checked = !!S.marathon.mode; }
  var SP = { active: false, bank: null, ids: [], idx: 0, ledger: {}, correct: 0, answered: 0, minutes: 3, tEnd: 0, tIv: 0, startISO: '', cat: 'CD' };
  var sprintQ = buildQBlock();
  sprintSec.innerHTML =
    '<div class="cat-switch kz-seg" role="tablist"><button type="button" class="active" data-kztab="train">Тренировка</button><button type="button" data-kztab="journal">Журнал</button></div>' +
    '<div id="kzTrain">' +
      '<div class="card screen-card" id="kzSetup">' +
        '<div class="screen-head"><h2>⚡ Спринт</h2><span class="chip">без подсказок</span></div>' +
        '<p class="info-lead">Конкурс на скорость: успей ответить верно на как можно больше вопросов. Кнопка «Ответ» здесь не работает — как на экзамене.</p>' +
        '<div class="kz-setup-row"><span class="kz-setup-label">Время спринта</span><div class="range-toggle" id="kzMins">' +
          '<button type="button" class="range-btn" data-min="1">1 мин</button><button type="button" class="range-btn" data-min="2">2 мин</button><button type="button" class="range-btn active" data-min="3">3 мин</button><button type="button" class="range-btn" data-min="4">4 мин</button><button type="button" class="range-btn" data-min="5">5 мин</button>' +
        '</div></div>' +
        '<button type="button" class="nav-btn primary big kz-start" id="kzStart">Старт</button>' +
      '</div>' +
      '<div id="kzRun" hidden></div>' +
      '<div class="card done-card" id="kzDone" hidden><div class="done-badge">⚡</div><h2>Спринт завершён!</h2><p id="kzDoneStats"></p>' +
        '<div class="done-actions"><button type="button" class="nav-btn primary" id="kzAgain">↺ Ещё раз</button><button type="button" class="nav-btn" id="kzToJournal">Журнал</button><button type="button" class="nav-btn ghost" id="kzMenu">Меню</button></div>' +
      '</div>' +
    '</div>' +
    '<div id="kJournal" hidden><div class="card screen-card"><div class="screen-head"><h2>📓 Журнал спринтов</h2></div><div class="kz-jlist" id="kJList"></div></div></div>';
  el('kzRun').appendChild(sprintQ.root);
  var marathonQ = buildQBlock();
  marathonSec.appendChild(marathonQ.root);
  var mDone = document.createElement('div'); mDone.className = 'card done-card'; mDone.hidden = true;
  mDone.innerHTML = '<div class="done-badge">🔀</div><h2>Марафон пройден!</h2><p id="kzMDoneStats"></p><div class="done-actions"><button type="button" class="nav-btn primary" id="kzMAgain">↺ Ещё раз</button><button type="button" class="nav-btn ghost" id="kzMMenu">Меню</button></div>';
  marathonSec.appendChild(mDone);
  function sprintRuns() { return S.runs.filter(function (r) { return r.type === 'sprint'; }); }
  function updateBadge() {
    var b = el('kzBadgeSprint'); if (!b) { return; }
    var runs = sprintRuns();
    if (!runs.length) { b.textContent = ''; return; }
    var best = Math.max.apply(null, runs.map(function (r) { return r.correct || 0; }));
    b.textContent = '⚡ ' + best + ' верно';
  }
  function paintJournal() {
    var list = el('kJList'); var runs = sprintRuns();
    if (!runs.length) { list.innerHTML = '<p class="kz-empty">Пока нет заходов — начни первый спринт</p>'; return; }
    list.innerHTML = runs.map(function (r) {
      return '<div class="pg-exam-row"><span>' + fmtWhen(r.start) + '</span><span class="ok">' + r.correct + ' верно</span><span>из ' + r.answered + '</span><span>' + fmtDur(r.secs || r.minutes * 60) + '</span></div>';
    }).join('');
  }
  function setTab(t) {
    sprintSec.querySelectorAll('[data-kztab]').forEach(function (b) { b.classList.toggle('active', b.dataset.kztab === t); });
    el('kzTrain').hidden = t !== 'train';
    el('kJournal').hidden = t !== 'journal';
    if (t === 'journal') { paintJournal(); }
  }
  sprintSec.querySelectorAll('[data-kztab]').forEach(function (b) { b.addEventListener('click', function () { sndTap(); setTab(b.dataset.kztab); }); });
  el('kzMins').querySelectorAll('.range-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      sndTap(); SP.minutes = parseInt(b.dataset.min, 10);
      el('kzMins').querySelectorAll('.range-btn').forEach(function (x) { x.classList.toggle('active', x === b); });
    });
  });
  function sprintHud() {
    var left = Math.max(0, SP.tEnd - Date.now());
    sprintQ.timer.textContent = fmtDur(Math.ceil(left / 1000));
    sprintQ.timer.classList.toggle('low', left < 15000);
    sprintQ.timer.classList.toggle('critical', left < 15000);
    sprintQ.left.textContent = 'верно ' + SP.correct + ' · отвечено ' + SP.answered;
    if (left <= 0) { finishSprint('Время вышло'); }
  }
  function sprintMid() {
    if (document.body.dataset.view !== 'kzSprint') { return; }
    setMid('Спринт · вопрос ' + (SP.idx + 1) + ' / ' + SP.ids.length, 'Отвечено ' + SP.answered + ' / ' + SP.ids.length);
  }
  function sprintPaint() {
    paintQ(sprintQ, SP.bank, SP.ids, SP.idx, SP.ledger, 'Спринт · ' + SP.cat, SP.cat, function (i, ok, q) {
      if (SP.ledger[q.id] || !SP.active) { return; }
      SP.ledger[q.id] = { c: i, ok: ok };
      SP.answered++; if (ok) { SP.correct++; sndOk(); } else { sndBad(); }
      lockAnswers(sprintQ, q, i);
      sprintQ.auto.style.animationDuration = '.35s';
      sprintQ.auto.classList.add('pending');
      sprintHud(); sprintMid();
      setTimeout(function () {
        if (!SP.active) { return; }
        if (SP.idx >= SP.ids.length - 1) { finishSprint('Все вопросы пройдены'); return; }
        SP.idx++; sprintPaint(); sprintMid();
      }, 350);
    });
    sprintMid();
  }
  function startSprint() {
    fetchBank(function (b) {
      if (!b.length) { el('kzSetup').querySelector('.info-lead').textContent = 'Банк вопросов не загрузился: проверь ' + bankPath(curCat()) + '.'; return; }
      SP.cat = curCat(); SP.bank = b;
      SP.ids = shuffled(b.map(function (q) { return q.id; }), sprintSeed());
      SP.idx = 0; SP.ledger = {}; SP.correct = 0; SP.answered = 0;
      SP.startISO = new Date().toISOString();
      SP.tEnd = Date.now() + SP.minutes * 60000;
      SP.active = true;
      el('kzSetup').hidden = true; el('kzDone').hidden = true; el('kzRun').hidden = false;
      sprintQ.hud.hidden = false;
      showKz('kzSprint'); setTab('train');
      sprintPaint(); sprintHud();
      clearInterval(SP.tIv); SP.tIv = setInterval(sprintHud, 250);
      sndTap();
    });
  }
  function finishSprint(reason) {
    if (!SP.active) { return; }
    SP.active = false; clearInterval(SP.tIv);
    var endISO = new Date().toISOString();
    var secs = Math.round((Date.now() - new Date(SP.startISO).getTime()) / 1000);
    S.runs.unshift({ type: 'sprint', start: SP.startISO, end: endISO, minutes: SP.minutes, secs: secs, correct: SP.correct, answered: SP.answered, total: SP.ids.length });
    save(S); updateBadge();
    el('kzRun').hidden = true; sprintQ.hud.hidden = true;
    el('kzDone').hidden = false;
    el('kzDoneStats').textContent = reason + ' · Верно: ' + SP.correct + ' · Отвечено: ' + SP.answered + ' · Время: ' + fmtDur(secs);
    if (document.body.dataset.view === 'kzSprint') { setMid('Спринт · финиш', 'Отвечено ' + SP.answered + ' / ' + SP.ids.length); }
    sndWin();
  }
  el('kzStart').addEventListener('click', startSprint);
  sprintQ.end.addEventListener('click', function () { finishSprint('Досрочное завершение'); });
  el('kzAgain').addEventListener('click', startSprint);
  el('kzToJournal').addEventListener('click', function () { sndTap(); setTab('journal'); });
  el('kzMenu').addEventListener('click', function () { openSheet('menuSheet'); });
  sprintQ.prev.addEventListener('click', function () { if (SP.idx > 0) { SP.idx--; sprintPaint(); } });
  sprintQ.next.addEventListener('click', function () { if (SP.idx < SP.ids.length - 1) { SP.idx++; sprintPaint(); } });
  function openSprintScreen() {
    showKz('kzSprint');
    if (SP.active) { setTab('train'); el('kzSetup').hidden = true; el('kzDone').hidden = true; el('kzRun').hidden = false; sprintQ.hud.hidden = false; sprintPaint(); sprintHud(); }
    else {
      setTab('train'); el('kzRun').hidden = true; sprintQ.hud.hidden = true;
      var showDone = !el('kzDone').hidden && sprintRuns().length > 0;
      el('kzDone').hidden = !showDone; el('kzSetup').hidden = showDone;
    }
    setMid('Спринт', 'Заходов: ' + sprintRuns().length);
  }
  var M = { bank: null, ids: [], idx: 0, startISO: '' };
  function marathonMid() {
    if (document.body.dataset.view !== 'kzMarathon') { return; }
    var done = Object.keys(S.marathon.ledger).length;
    setMid('Марафон · перемешано · ' + (M.idx + 1) + ' / ' + M.ids.length, 'Отвечено ' + done + ' / ' + M.ids.length);
  }
  function marathonPaint() {
    paintQ(marathonQ, M.bank, M.ids, M.idx, S.marathon.ledger, 'Марафон · ' + S.marathon.cat, S.marathon.cat, function (i, ok, q) {
      if (S.marathon.ledger[q.id]) { return; }
      S.marathon.ledger[q.id] = { c: i, ok: ok };
      S.answered[q.id] = true; save(S);
      if (ok) { sndOk(); } else { sndBad(); }
      lockAnswers(marathonQ, q, i);
      marathonQ.auto.classList.add('pending');
      marathonMid();
      setTimeout(function () {
        if (!S.marathon.mode) { return; }
        if (M.idx >= M.ids.length - 1) { finishMarathon(); return; }
        M.idx++; S.marathon.pos = M.idx; save(S); marathonPaint();
      }, 900);
    });
    marathonMid();
  }
  function openMarathonRun(fresh) {
    var cat = fresh ? curCat() : (S.marathon.cat || curCat());
    fetchBank(function (b) {
      if (!b.length) { shuffleInput.checked = false; S.marathon.mode = false; save(S); window.show('quiz'); return; }
      if (fresh) {
        S.marathon.cat = cat;
        S.marathon.seed = newSeed();
        var ids = b.map(function (q) { return q.id; }).filter(function (id) { return !S.answered[id]; });
        if (!ids.length) {
          S.marathon.mode = false; save(S); syncTg(); bootResuming = false;
          if (window.toast) { toast('Все вопросы уже отвечены — марафону нечего перемешивать'); }
          window.show(lastAppView);
          return;
        }
        S.marathon.order = shuffled(ids, S.marathon.seed);
        S.marathon.pos = 0; S.marathon.ledger = {};
        S.marathon.mode = true; save(S);
        M.startISO = new Date().toISOString();
      }
      M.bank = b; M.ids = S.marathon.order;
      M.idx = Math.min(S.marathon.pos || 0, Math.max(0, M.ids.length - 1));
      if (!M.startISO) { M.startISO = new Date().toISOString(); }
      mDone.hidden = true; marathonQ.root.hidden = false;
      showKz('kzMarathon');
      marathonPaint();
      syncTg();
      bootResumeReady = true; bootTryShow();
      sndTap();
    }, cat);
  }
  function finishMarathon() {
    var done = Object.keys(S.marathon.ledger).length;
    var ok = Object.keys(S.marathon.ledger).filter(function (id) { return S.marathon.ledger[id].ok; }).length;
    S.runs.unshift({ type: 'marathon', start: M.startISO, end: new Date().toISOString(), minutes: 0, correct: ok, answered: done, total: M.ids.length });
    S.marathon.mode = false; S.marathon.order = []; S.marathon.pos = 0; S.marathon.ledger = {}; save(S);
    syncTg();
    marathonQ.root.hidden = true; mDone.hidden = false;
    el('kzMDoneStats').textContent = 'Верно: ' + ok + ' · Отвечено: ' + done + ' · Порядок: случайный';
    if (document.body.dataset.view === 'kzMarathon') { setMid('Марафон · финиш', 'Отвечено ' + done + ' / ' + M.ids.length); }
    sndWin();
  }
  function stopMarathon() {
    S.marathon.mode = false; S.marathon.order = []; S.marathon.pos = 0; S.marathon.ledger = {}; save(S);
    syncTg();
    window.show(lastAppView === 'kzSprint' || lastAppView === 'kzMarathon' ? 'home' : lastAppView);
    sndTap();
  }
  shuffleInput.addEventListener('change', function () {
    if (shuffleInput.checked) { openMarathonRun(!S.marathon.mode || !S.marathon.order.length); }
    else { stopMarathon(); }
  });
  marathonQ.prev.addEventListener('click', function () { if (M.idx > 0) { M.idx--; S.marathon.pos = M.idx; save(S); marathonPaint(); } });
  marathonQ.next.addEventListener('click', function () { if (M.idx < M.ids.length - 1) { M.idx++; S.marathon.pos = M.idx; save(S); marathonPaint(); } });
  el('kzMAgain').addEventListener('click', function () { openMarathonRun(true); });
  el('kzMMenu').addEventListener('click', function () { openSheet('menuSheet'); });
  document.addEventListener('keydown', function (e) {
    var v = document.body.dataset.view;
    if (v !== 'kzSprint' && v !== 'kzMarathon') { return; }
    if (!el('scrim').hidden || !el('lightbox').hidden) { return; }
    var v2 = v === 'kzSprint' ? sprintQ : marathonQ;
    var nav = v === 'kzSprint' ? (SP.active ? SP : null) : (S.marathon.mode ? M : null);
    if (!nav) { return; }
    if (e.key === 'ArrowRight') { v2.next.click(); } else if (e.key === 'ArrowLeft') { v2.prev.click(); }
    else if (/^[1-9]$/.test(e.key)) { var b = v2.answers.children[+e.key - 1]; if (b && !b.disabled) { b.click(); } }
  });
  document.addEventListener('DOMContentLoaded', function () {
    var infoItem = document.querySelector('.menu-item[data-nav="info"]');
    var menuList = document.querySelector('#menuSheet .menu-list');
    if (infoItem && menuList && menuList.firstElementChild !== infoItem) { menuList.insertBefore(infoItem, menuList.firstElementChild); }
    var mistakes = document.querySelector('.menu-item[data-nav="mistakes"]');
    if (mistakes && !el('kzBadgeSprint')) {
      var item = document.createElement('button'); item.type = 'button'; item.className = 'menu-item';
      item.innerHTML = '<span class="mi-ic">⚡</span><span class="mi-body"><b>Спринт</b><small>быстрые заходы на время</small></span><span class="mi-badge" id="kzBadgeSprint"></span>';
      mistakes.insertAdjacentElement('afterend', item);
      item.addEventListener('click', function () { sndTap(); closeSheets(); openSprintScreen(); });
    }
    updateBadge();
    syncTg();
    if (S.marathon.mode && S.marathon.order.length) { openMarathonRun(false); }
    else if (S.marathon.mode) { S.marathon.mode = false; save(S); syncTg(); }
  });
  syncTg();
})();
