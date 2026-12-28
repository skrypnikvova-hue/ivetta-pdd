(function () {
  if (window.__kzEnh) { return; } window.__kzEnh = true;
  var KEY = 'kz.enh.v1';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var S = load();
  S.runs = S.runs || []; S.answered = S.answered || {}; S.marathon = S.marathon || { mode: false, seed: 0, order: [], pos: 0, cat: 'CD' };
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
  var css = document.createElement('style');
  css.textContent = ':root{--kz-asphalt:#0e1420;--kz-surface:#161e2e;--kz-overlay:#1d2739;--kz-ink:#f2ead8;--kz-cool:#9aa3c0;--kz-amber:#ffb347;--kz-blue:#4dc3ff;--kz-green:#3ddc97;--kz-red:#ff5d6c;--kz-magenta:#ff5d8f}' +
    '.kz-chipbar{position:fixed;bottom:calc(16px + env(safe-area-inset-bottom));right:12px;z-index:45;display:flex;gap:8px}' +
    'body[data-view="quiz"] .kz-chipbar{bottom:calc(96px + env(safe-area-inset-bottom))}' +
    '.kz-chip{padding:9px 14px;border-radius:999px;border:1px solid rgba(255,179,71,.5);background:linear-gradient(120deg,rgba(255,179,71,.18),rgba(255,93,143,.16));color:var(--kz-amber);font:700 12px/1 system-ui,sans-serif;letter-spacing:.08em;cursor:pointer;backdrop-filter:blur(6px);transition:transform .15s,background .2s}' +
    '.kz-chip:hover{transform:translateY(-1px);background:linear-gradient(120deg,rgba(255,179,71,.3),rgba(255,93,143,.24))}' +
    '.kz-ov{position:fixed;inset:0;z-index:9999;background:radial-gradient(80% 60% at 20% 0%,rgba(77,195,255,.12),transparent 60%),radial-gradient(70% 50% at 85% 10%,rgba(255,93,143,.1),transparent 60%),var(--kz-asphalt);color:var(--kz-ink);overflow-y:auto;animation:kzIn .35s cubic-bezier(.2,.8,.2,1) both;font-family:system-ui,sans-serif}' +
    ' @keyframes kzIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}' +
    '.kz-ov::-webkit-scrollbar{width:10px}.kz-ov::-webkit-scrollbar-track{background:var(--kz-surface)}.kz-ov::-webkit-scrollbar-thumb{background:linear-gradient(180deg,var(--kz-amber),var(--kz-magenta));border-radius:8px;border:2px solid var(--kz-surface)}' +
    '.kz-wrap{max-width:860px;margin:0 auto;padding:22px 18px 60px}' +
    '.kz-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px}' +
    '.kz-title{font:800 22px/1.2 system-ui,sans-serif;letter-spacing:.06em;background:linear-gradient(90deg,var(--kz-amber),var(--kz-magenta),var(--kz-blue));-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '.kz-btn{padding:10px 16px;border-radius:12px;border:1px solid rgba(61,220,151,.45);background:rgba(61,220,151,.12);color:var(--kz-green);font:700 13px/1 system-ui,sans-serif;cursor:pointer;transition:background .2s,transform .15s}' +
    '.kz-btn:hover{background:rgba(61,220,151,.24)}.kz-btn:active{transform:scale(.96)}' +
    '.kz-btn.kz-warn{border-color:rgba(255,93,108,.5);background:rgba(255,93,108,.12);color:var(--kz-red)}' +
    '.kz-btn.kz-blue{border-color:rgba(77,195,255,.5);background:rgba(77,195,255,.12);color:var(--kz-blue)}' +
    '.kz-card{background:linear-gradient(160deg,var(--kz-surface),var(--kz-overlay));border:1px solid rgba(154,163,192,.22);border-radius:18px;padding:18px;margin:12px 0;animation:kzIn .3s both}' +
    '.kz-q{font:600 16px/1.5 system-ui,sans-serif;margin:10px 0 14px}' +
    '.kz-img{display:block;max-width:100%;border-radius:12px;margin:0 0 12px}' +
    '.kz-opt{display:block;width:100%;text-align:left;margin:8px 0;padding:12px 14px;border-radius:12px;border:1px solid rgba(154,163,192,.3);background:rgba(14,20,32,.6);color:var(--kz-ink);font:500 14px/1.4 system-ui,sans-serif;cursor:pointer;transition:border-color .2s,background .2s,transform .15s}' +
    '.kz-opt:hover{border-color:var(--kz-blue);background:rgba(77,195,255,.08)}' +
    '.kz-opt.kz-good{border-color:var(--kz-green);background:rgba(61,220,151,.16)}' +
    '.kz-opt.kz-bad{border-color:var(--kz-red);background:rgba(255,93,108,.14)}' +
    '.kz-meta{color:var(--kz-cool);font:500 12px/1.5 system-ui,sans-serif}' +
    '.kz-timer{font:800 30px/1 system-ui,sans-serif;color:var(--kz-amber);letter-spacing:.06em}' +
    '.kz-timer.kz-low{color:var(--kz-red);animation:kzPulse .5s infinite}' +
    ' @keyframes kzPulse{50%{opacity:.55}}' +
    '.kz-tabs{display:flex;gap:8px;margin:14px 0}' +
    '.kz-tab{padding:9px 16px;border-radius:999px;border:1px solid rgba(154,163,192,.3);background:transparent;color:var(--kz-cool);font:700 12px/1 system-ui,sans-serif;cursor:pointer}' +
    '.kz-tab.kz-on{border-color:rgba(255,179,71,.55);background:linear-gradient(120deg,rgba(255,179,71,.18),rgba(255,93,143,.14));color:var(--kz-ink)}' +
    '.kz-row{display:grid;grid-template-columns:1fr auto;gap:4px 12px;padding:12px 14px;border-radius:14px;border:1px solid rgba(154,163,192,.18);background:rgba(22,30,46,.7);margin:8px 0}' +
    '.kz-toggle{margin-top:10px;padding:10px 16px;border-radius:12px;border:1px solid rgba(255,179,71,.5);background:rgba(255,179,71,.12);color:var(--kz-amber);font:700 13px/1 system-ui,sans-serif;cursor:pointer}' +
    '.kz-toggle.kz-on{border-color:rgba(61,220,151,.55);background:rgba(61,220,151,.14);color:var(--kz-green)}' +
    '.kz-sel{padding:10px 12px;border-radius:12px;border:1px solid rgba(77,195,255,.45);background:var(--kz-surface);color:var(--kz-ink);font:600 14px/1 system-ui,sans-serif}' +
    ' @media (max-width:720px){.kz-wrap{padding:16px 12px 50px}.kz-title{font-size:18px}.kz-timer{font-size:24px}}';
  document.head.appendChild(css);
  var actx = null, master = null, muted = false;
  function beep(f, d, type) { if (muted) { return; } try { if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); master = actx.createGain(); master.gain.value = 0.06; master.connect(actx.destination); } var o = actx.createOscillator(); o.type = type || 'sine'; o.frequency.value = f; var g = actx.createGain(); g.gain.value = 0.0001; o.connect(g); g.connect(master); var t = actx.currentTime; g.gain.exponentialRampToValueAtTime(1, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.start(t); o.stop(t + d + 0.05); } catch (e) {} }
  function fmt(iso) { var d = new Date(iso); return d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU'); }
  function closeOv() { var o = document.querySelector('.kz-ov'); if (o) { o.remove(); } }
  function ov(title) {
    closeOv();
    var o = document.createElement('div'); o.className = 'kz-ov';
    o.innerHTML = '<div class="kz-wrap"><div class="kz-top"><span class="kz-title">' + title + '</span><span style="flex:1"></span><button class="kz-btn kz-blue" id="kz-mute">звук вкл</button><button class="kz-btn kz-warn" id="kz-close">Закрыть</button></div><div id="kz-body"></div></div>';
    document.body.appendChild(o);
    o.querySelector('#kz-close').onclick = closeOv;
    var mb = o.querySelector('#kz-mute');
    mb.onclick = function () { muted = !muted; if (master) { master.gain.value = muted ? 0 : 0.06; } mb.textContent = muted ? 'звук выкл' : 'звук вкл'; mb.classList.toggle('kz-warn', muted); };
    return o.querySelector('#kz-body');
  }
  function runner(body, ids, opts) {
    var pos = opts.pos || 0, correct = 0, answered = 0;
    var startISO = new Date().toISOString();
    var card = document.createElement('div'); card.className = 'kz-card'; body.appendChild(card);
    var timerEl = null, tEnd = 0, tIv = 0;
    if (opts.minutes) {
      tEnd = Date.now() + opts.minutes * 60000;
      var th = document.createElement('div'); th.className = 'kz-card'; th.innerHTML = '<span class="kz-meta">спринт · ' + opts.minutes + ' мин · без подсказок</span><div class="kz-timer" id="kz-timer"></div>'; body.insertBefore(th, card);
      timerEl = th.querySelector('#kz-timer');
      tIv = setInterval(function () { var left = Math.max(0, tEnd - Date.now()); var m = Math.floor(left / 60000), s = Math.floor(left % 60000 / 1000); timerEl.textContent = m + ':' + (s < 10 ? '0' : '') + s; timerEl.classList.toggle('kz-low', left < 15000); if (left <= 0) { finish(); } }, 250);
    }
    function finish() {
      clearInterval(tIv);
      var endISO = new Date().toISOString();
      var run = { type: opts.type, start: startISO, end: endISO, minutes: opts.minutes || 0, correct: correct, answered: answered, total: ids.length };
      S.runs.unshift(run); save(S);
      beep(660, 0.25, 'triangle'); setTimeout(function () { beep(880, 0.3, 'triangle'); }, 180);
      card.innerHTML = '<div class="kz-title" style="font-size:18px">Финиш</div><p class="kz-meta">начало: ' + fmt(startISO) + '<br>конец: ' + fmt(endISO) + '</p><p class="kz-q">Верно ' + correct + ' из ' + answered + ' отвеченных (' + ids.length + ' в очереди)</p><button class="kz-btn" id="kz-again">Ещё раз</button> <button class="kz-btn kz-blue" id="kz-journal">В журнал</button>';
      card.querySelector('#kz-again').onclick = function () {
        if (opts.type === 'sprint') { fetchBank(function (b) { body.innerHTML = ''; runner(body, shuffled(b.map(function (q) { return q.id; }), sprintSeed()), { type: 'sprint', minutes: opts.minutes, bank: b }); }); }
        else if (opts.type === 'marathon') { openMarathon(true); }
        else { body.innerHTML = ''; runner(body, ids, opts); }
      };
      card.querySelector('#kz-journal').onclick = openJournal;
      if (opts.onFinish) { opts.onFinish(run); }
    }
    function render() {
      if (pos >= ids.length) { finish(); return; }
      var q = opts.bank.filter(function (x) { return x.id === ids[pos]; })[0];
      if (!q) { pos++; render(); return; }
      card.innerHTML = '<span class="kz-meta">' + (q.theme ? q.theme + ' · ' : '') + 'вопрос ' + (pos + 1) + ' / ' + ids.length + '</span><div class="kz-q"></div>';
      card.querySelector('.kz-q').textContent = q.q;
      if (q.image) { var im = document.createElement('img'); im.className = 'kz-img'; im.src = q.image; im.alt = 'Иллюстрация к вопросу'; im.onerror = function () { im.remove(); }; card.querySelector('.kz-q').insertAdjacentElement('afterend', im); }
      q.opts.forEach(function (op, i) {
        var b = document.createElement('button'); b.className = 'kz-opt'; b.textContent = typeof op === 'string' ? op : (op.text || op.t || '');
        b.onclick = function () {
          if (card.dataset.lock) { return; } card.dataset.lock = '1';
          answered++;
          var good = i === q.correct;
          if (good) { correct++; b.classList.add('kz-good'); beep(880, 0.12, 'sine'); } else { b.classList.add('kz-bad'); beep(180, 0.2, 'sawtooth'); var gb = card.querySelectorAll('.kz-opt')[q.correct]; if (gb) { gb.classList.add('kz-good'); } }
          if (opts.onAnswer) { opts.onAnswer(q.id, good); }
          setTimeout(function () { delete card.dataset.lock; pos++; if (opts.onPos) { opts.onPos(pos); } render(); }, opts.type === 'sprint' ? 350 : 900);
        };
        card.appendChild(b);
      });
    }
    render();
    return { finish: finish };
  }
  function openSprint() {
    var body = ov('Спринт');
    body.innerHTML = '<div class="kz-card"><span class="kz-meta">Конкурс на скорость: успей ответить верно на как можно больше вопросов. Кнопка «Ответ» здесь не активна — как на экзамене.</span><div style="display:flex;gap:10px;align-items:center;margin-top:12px;flex-wrap:wrap"><label class="kz-meta" for="kz-min">Время спринта</label><select class="kz-sel" id="kz-min"><option value="1">1 минута</option><option value="2">2 минуты</option><option value="3" selected>3 минуты</option><option value="4">4 минуты</option><option value="5">5 минут</option></select><button class="kz-btn" id="kz-go">Старт</button></div></div><div id="kz-run"></div>';
    body.querySelector('#kz-go').onclick = function () {
      var mins = parseInt(body.querySelector('#kz-min').value, 10);
      body.querySelector('#kz-go').disabled = true;
      beep(520, 0.15, 'triangle');
      fetchBank(function (b) {
        if (!b.length) { body.querySelector('#kz-run').innerHTML = '<div class="kz-card kz-meta">Банк вопросов не загрузился: проверь ' + bankPath(curCat()) + '</div>'; return; }
        runner(body.querySelector('#kz-run'), shuffled(b.map(function (q) { return q.id; }), sprintSeed()), { type: 'sprint', minutes: mins, bank: b });
      });
    };
  }
  function examRuns() {
    var out = [];
    ['CD', 'AB'].forEach(function (cat) {
      var h = []; try { h = JSON.parse(localStorage.getItem('ivetta.v3.exams:' + cat) || '[]'); } catch (e) {}
      (h || []).forEach(function (r) {
        if (!r || !r.at) { return; }
        var secs = r.secs || 0, ok = r.ok || 0, bad = r.bad || 0;
        out.push({ type: 'exam', cat: cat, pass: !!r.pass, start: new Date(r.at - secs * 1000).toISOString(), end: new Date(r.at).toISOString(), correct: ok, answered: ok + bad, total: ok + bad });
      });
    });
    out.sort(function (a, b) { return a.end < b.end ? 1 : -1; });
    return out;
  }
  function openJournal() {
    var body = ov('Прогресс · журнал');
    body.innerHTML = '<div class="kz-tabs"><button class="kz-tab kz-on" data-t="exam">Экзамен</button><button class="kz-tab" data-t="sprint">Спринт</button></div><div id="kz-list"></div>';
    function paint(t) {
      var list = body.querySelector('#kz-list');
      var runs = t === 'exam' ? examRuns() : S.runs.filter(function (r) { return r.type === t; });
      if (!runs.length) { list.innerHTML = '<div class="kz-card kz-meta">Прохождений пока нет. ' + (t === 'sprint' ? 'Запусти спринт — результат появится здесь с точными датами начала и конца.' : 'Пройди экзамен в основном разделе — результат запишется здесь.') + '</div>'; return; }
      list.innerHTML = runs.map(function (r) { return '<div class="kz-row"><div><b>' + (r.type === 'sprint' ? 'Спринт ' + r.minutes + ' мин' : 'Экзамен ' + (r.cat || '') + (r.pass ? ' · сдан' : ' · не сдан')) + '</b><div class="kz-meta">начало: ' + fmt(r.start) + '<br>конец: ' + fmt(r.end) + '</div></div><div style="text-align:right"><b style="color:var(--kz-green)">' + r.correct + ' верно</b><div class="kz-meta">из ' + r.answered + ' отвеченных</div></div></div>'; }).join('');
    }
    paint('exam');
    body.querySelectorAll('.kz-tab').forEach(function (tb) { tb.onclick = function () { body.querySelectorAll('.kz-tab').forEach(function (x) { x.classList.remove('kz-on'); }); tb.classList.add('kz-on'); paint(tb.dataset.t); }; });
  }
  var tg = null;
  function syncTg() { if (!tg) { return; } var on = S.marathon.mode; tg.classList.toggle('kz-on', on); tg.textContent = on ? 'Перемешать: вкл (порядок случайный)' : 'Перемешать: выкл'; }
  function isMarathonOpen() { var o = document.querySelector('.kz-ov'); return !!(o && o.querySelector('#kz-mrun')); }
  function stopMarathon() { S.marathon.mode = false; S.marathon.order = []; S.marathon.pos = 0; save(S); closeOv(); syncTg(); beep(400, 0.12, 'triangle'); }
  function openMarathon(fresh) {
    var cat = fresh ? curCat() : (S.marathon.cat || curCat());
    fetchBank(function (b) {
      if (!b.length) { var eb = ov('Марафон'); eb.innerHTML = '<div class="kz-card kz-meta">Банк вопросов не загрузился: проверь ' + bankPath(cat) + '</div>'; return; }
      if (fresh) {
        S.marathon.cat = cat;
        S.marathon.seed = newSeed();
        var ids = b.map(function (q) { return q.id; }).filter(function (id) { return !S.answered[id]; });
        S.marathon.order = shuffled(ids, S.marathon.seed);
        S.marathon.pos = 0;
        S.marathon.mode = true; save(S);
      }
      var body = ov('Марафон · перемешано');
      var info = document.createElement('div'); info.className = 'kz-card';
      info.innerHTML = '<span class="kz-meta">категория ' + cat + ' · случайный порядок · seed ' + S.marathon.seed + ' · продолжение с вопроса ' + ((S.marathon.pos || 0) + 1) + ' из ' + S.marathon.order.length + '. Закрыть = пауза, порядок сохранится.</span><div style="margin-top:10px"><button class="kz-btn kz-warn" id="kz-moff">Выключить перемешивание</button></div>';
      body.appendChild(info);
      var run = document.createElement('div'); run.id = 'kz-mrun'; body.appendChild(run);
      info.querySelector('#kz-moff').onclick = stopMarathon;
      runner(run, S.marathon.order, {
        type: 'marathon', bank: b, pos: S.marathon.pos || 0,
        onAnswer: function (id) { S.answered[id] = true; save(S); },
        onPos: function (p) { S.marathon.pos = p; save(S); },
        onFinish: function () { S.marathon.mode = false; S.marathon.order = []; S.marathon.pos = 0; save(S); syncTg(); }
      });
      syncTg();
      beep(700, 0.12, 'triangle');
    }, cat);
  }
  function mountToggle() {
    if (tg && tg.isConnected) { return; }
    var row = document.querySelector('.answered-row');
    if (!row) { return; }
    tg = document.createElement('button'); tg.type = 'button'; tg.className = 'kz-toggle';
    tg.style.margin = '0 0 0 8px'; tg.style.padding = '7px 10px'; tg.style.fontSize = '11px';
    row.appendChild(tg);
    tg.onclick = function () {
      if (!S.marathon.mode) { openMarathon(true); }
      else if (isMarathonOpen()) { stopMarathon(); }
      else { openMarathon(false); }
    };
    syncTg();
  }
  var bar = document.createElement('div'); bar.className = 'kz-chipbar';
  bar.innerHTML = '<button class="kz-chip" id="kz-sprint">Спринт</button><button class="kz-chip" id="kz-journal">Журнал</button>';
  document.body.appendChild(bar);
  bar.querySelector('#kz-sprint').onclick = openSprint;
  bar.querySelector('#kz-journal').onclick = openJournal;
  function tryMount() { mountToggle(); }
  function boot() {
    tryMount();
    if (S.marathon.mode && S.marathon.order.length) { openMarathon(false); }
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
  setTimeout(tryMount, 1500); setTimeout(tryMount, 4000);
  new MutationObserver(function () { tryMount(); }).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
})();
