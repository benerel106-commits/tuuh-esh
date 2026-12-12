/* Түүх ЭЕШ — Ухаалаг давтлага. Бүх өгөгдөл зөвхөн энэ төхөөрөмжид (localStorage) хадгалагдана. */
'use strict';
const KEY = 'tuuhEsh_v1';
const L = 'ABCDE';
const BOX_DAYS = [0, 1, 3, 7, 14, 30, 60];
const QMAP = Object.fromEntries(Q.map(q => [q.id, q]));
const $ = s => document.querySelector(s);
const app = $('#app');

// ── хадгалалт ──
const blank = () => ({ created: Date.now(), examDate: '', goal: 20, remindTime: '20:00', ans: {}, mist: {}, fixed: 0, cards: {}, days: {}, tests: [], notes: {}, notified: '' });
let S;
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = blank(); }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  syncLite();
}
function syncLite() { // Service worker-т өдрийн төлөвийг дамжуулна (сануулгад)
  if (!('caches' in window)) return;
  caches.open('tuuh-state').then(c => c.put('state', new Response(JSON.stringify({ done: dayDone(today()), day: today(), remindTime: S.remindTime })))).catch(() => {});
}

// ── огноо ──
const pad = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => dstr(new Date());
const dayObj = (k = today()) => (S.days[k] = S.days[k] || { q: 0, c: 0, k: 0 });
const dayCount = k => { const d = S.days[k]; return d ? d.q + d.k : 0; };
const minDaily = () => Math.min(S.goal, 10);
const dayDone = k => dayCount(k) >= minDaily();
function streak() {
  let n = 0; const d = new Date();
  if (!dayDone(dstr(d))) d.setDate(d.getDate() - 1);
  while (dayDone(dstr(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function daysToExam() {
  if (!S.examDate) return null;
  const ms = new Date(S.examDate + 'T00:00:00') - new Date(today() + 'T00:00:00');
  return Math.round(ms / 864e5);
}

// ── тооцоо ──
function grade(p) { return p >= 90 ? 'A' : p >= 80 ? 'B' : p >= 70 ? 'C' : p >= 60 ? 'D' : 'F'; }
function gradeWord(g) { return { A: 'Маш сайн', B: 'Сайн', C: 'Дунд', D: 'Хангалттай', F: 'Дахин давт' }[g]; }
function topicAcc(t) {
  let n = 0, c = 0, seen = 0, tot = 0;
  Q.forEach(q => { if (q.t !== t) return; tot++; const a = S.ans[q.id]; if (a) { seen++; n += a.n; c += a.c; } });
  return { n, c, seen, tot, p: n ? Math.round(100 * c / n) : null };
}
function levelAcc(lv) {
  let n = 0, c = 0;
  Q.forEach(q => { if (q.lv !== lv) return; const a = S.ans[q.id]; if (a) { n += a.n; c += a.c; } });
  return n ? Math.round(100 * c / n) : null;
}
function predicted() { // блюпринтийн жингээр жигнэсэн гүйцэтгэл
  let w = 0, s = 0;
  TOPICS.forEach(t => { const a = topicAcc(t.id); if (a.p !== null) { w += t.pct; s += t.pct * a.p; } });
  return w ? Math.round(s / w) : null;
}
const mistakeIds = () => Object.keys(S.mist).filter(id => QMAP[id]);
function dueCards() { const now = Date.now(); return CARDS.map((c, i) => i).filter(i => !S.cards[i] || S.cards[i].due <= now); }
function bookLink(r) {
  const b = BOOKS[r[0]]; if (!b) return '';
  return `<a href="https://econtent.edu.mn/content/${b.path}${r[1] + b.off}.jpg" target="_blank" rel="noopener">📖 ${b.name}, ${r[1]}-р хуудсыг нээх</a>`;
}
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200); }
const pick = a => a[Math.floor(Math.random() * a.length)];
const dayIdx = () => Math.floor(Date.now() / 864e5);

// ── навигаци ──
let view = 'home';
document.querySelectorAll('#nav button').forEach(b => b.onclick = () => go(b.dataset.v));
function go(v) {
  if (sess && sess.timer) clearInterval(sess.timer);
  sess = null; view = v;
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  ({ home, test: testMenu, cards: cardsView, notes: notesView, stats: statsView })[v]();
  window.scrollTo(0, 0);
}
function hdr() { $('#hdrStreak').textContent = '🔥 ' + streak(); }

// ── НҮҮР ──
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (view === 'home') home(); });
function home() {
  hdr();
  const d = dayObj(), done = d.q + d.k, goal = S.goal, pct = Math.min(100, Math.round(100 * done / goal));
  const dte = daysToExam(), mist = mistakeIds().length, due = dueCards().length, pr = predicted();
  const motto = MOTTO[dayIdx() % MOTTO.length], tip = TIPS[dayIdx() % TIPS.length];
  app.innerHTML = `
  <div class="card">
    <div class="motto">“${motto}”</div>
    <h3>Өнөөдрийн зорилго: ${done}/${goal}</h3>
    <div class="bar"><i class="${pct >= 100 ? 'g' : ''}" style="width:${pct}%"></i></div>
    <p class="mute">${pct >= 100 ? '🎉 Өнөөдрийн зорилгоо биелүүллээ! Маш сайн.' : `Дахиад ${goal - done} асуулт/карт хийхэд өнөөдрийн зорилго биелнэ.`}</p>
    <button class="btn gold" onclick="startDaily()">▶ Өнөөдрийн даалгавар эхлэх</button>
  </div>
  <div class="g3">
    <div class="stat"><b>${dte === null ? '—' : dte}</b><small>${dte === null ? 'огноо оруулаагүй' : 'хоног шалгалт хүртэл'}</small></div>
    <div class="stat"><b>${streak()}</b><small>өдөр дараалан 🔥</small></div>
    <div class="stat"><b>${pr === null ? '—' : pr + '%'}</b><small>таамаглах гүйцэтгэл${pr === null ? '' : ' · ' + grade(pr)}</small></div>
  </div>
  <div class="card">
    <h2>Давтлага</h2>
    <button class="btn" onclick="startMistakes()" ${mist ? '' : 'disabled style="opacity:.5"'}>🔁 Алдааны давталт (${mist})</button>
    <button class="btn" onclick="go('cards')">🧠 Цээжлэх карт — өнөөдөр ${due} карт</button>
    <button class="btn ghost" onclick="startMock()">⏱ Шалгалтын загвар тест (31 асуулт, 41 мин)</button>
    <p class="mute">Алдсан асуулт тань 2 удаа дараалан зөв хариулах хүртэл давталтад дахин дахин гарч ирнэ.</p>
  </div>
  <div class="card"><h2>💡 Өнөөдрийн зөвлөгөө</h2><p>${tip}</p><button class="btn sm ghost" onclick="strategy()">Бүх стратеги харах</button></div>
  <div class="card">
    <h2>⏰ Өдөр бүрийн сануулга</h2>
    <label class="mute">Сануулах цаг</label>
    <input type="time" value="${S.remindTime}" onchange="S.remindTime=this.value;save();home()">
    <label class="mute" style="display:block;margin-top:8px">Өдрийн зорилго (асуулт + карт)</label>
    <select onchange="S.goal=+this.value;save();home()">${[10, 20, 30, 40, 60].map(n => `<option ${n === S.goal ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <label class="mute" style="display:block;margin-top:8px">Шалгалтын огноо</label>
    <input type="date" value="${S.examDate}" onchange="S.examDate=this.value;save();home()">
    <a class="btn" href="${gcalLink()}" target="_blank" rel="noopener">📅 Google Calendar-т өдөр бүрийн сануулга нэмэх</a>
    <button class="btn ghost" onclick="downloadIcs()">📲 Утасны календарьт нэмэх (.ics)</button>
    <button class="btn ghost" onclick="askNotify()">🔔 Апп-ын мэдэгдэл асаах</button>
    <p class="mute">Хамгийн найдвартай нь календарийн сануулга. Huawei утсанд .ics файлыг нээхэд Календарь апп руу орно.</p>
  </div>
  <div class="card">
    <h2>📱 Утсандаа апп болгох</h2>
    ${installEvt ? '<button class="btn gold" onclick="doInstall()">⬇ Нүүр дэлгэцэд суулгах</button>' : ''}
    <p class="mute"><b>Huawei (Huawei Browser):</b> доод талын ☰ цэс → «Нүүр дэлгэцэд нэмэх». <b>Chrome:</b> баруун дээд ⋮ → «Апп суулгах» эсвэл «Нүүр дэлгэцэд нэмэх». Суулгасны дараа «Түүх ЭЕШ» гэсэн icon нүүр дэлгэцэнд гарч, интернэтгүй ч ажиллана.</p>
  </div>
  <div class="card"><h2>📚 Албан ёсны материал</h2>${OFFICIAL.map(o => `<a class="btn sm ghost" href="${o.url}" target="_blank" rel="noopener">${o.name}</a>`).join('')}
    <h3>Сурах бичиг (econtent.edu.mn)</h3>${Object.keys(BOOKS).map(k => `<a class="btn sm ghost" href="${BOOK_HOME[k]}" target="_blank" rel="noopener">${BOOKS[k].name}</a>`).join('')}
  </div>`;
}
function gcalLink() {
  const [h, m] = S.remindTime.split(':').map(Number);
  const d = new Date(); d.setDate(d.getDate() + 1);
  const f = (x, hh, mm) => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(hh)}${pad(mm)}00`;
  const end = new Date(d); const em = m + 30;
  const p = new URLSearchParams({ action: 'TEMPLATE', text: '📚 Түүх ЭЕШ — өдрийн давтлага', details: `Өнөөдрийн даалгавраа хийгээрэй: ${location.href}`, dates: `${f(d, h, m)}/${f(end, h + Math.floor(em / 60), em % 60)}`, ctz: 'Asia/Ulaanbaatar', recur: 'RRULE:FREQ=DAILY' });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}
function downloadIcs() {
  const [h, m] = S.remindTime.split(':').map(Number);
  const d = new Date(); d.setDate(d.getDate() + 1);
  const ds = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//tuuh-esh//MN', 'BEGIN:VEVENT', `UID:tuuh-esh-daily-${ds}@tuuh-esh`, `DTSTAMP:${ds}T000000Z`, `DTSTART:${ds}T${pad(h)}${pad(m)}00`, 'DURATION:PT30M', 'RRULE:FREQ=DAILY', 'SUMMARY:📚 Түүх ЭЕШ — өдрийн давтлага', `DESCRIPTION:${location.href}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Түүхийн давтлагаа хийх цаг боллоо!', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'tuuh-esh-sanuulga.ics'; a.click();
}
async function askNotify() {
  if (!('Notification' in window)) return toast('Энэ хөтөч мэдэгдэл дэмждэггүй. Календарийн сануулгыг ашиглаарай.');
  const p = await Notification.requestPermission();
  if (p !== 'granted') return toast('Мэдэгдэл зөвшөөрөгдсөнгүй.');
  try {
    const reg = await navigator.serviceWorker.ready;
    if ('periodicSync' in reg) await reg.periodicSync.register('daily-reminder', { minInterval: 6 * 3600 * 1000 });
    reg.showNotification('Түүх ЭЕШ', { body: 'Мэдэгдэл асаалаа! Өдөр бүр давтлагаа сануулна.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
  } catch (e) {}
  toast('🔔 Мэдэгдэл асаалаа');
}
function checkReminder() { // апп нээгдэх үед: сануулах цаг өнгөрсөн, зорилго биелээгүй бол мэдэгдэл
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const [h, m] = S.remindTime.split(':').map(Number), now = new Date();
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m || dayDone(today()) || S.notified === today()) return;
  S.notified = today(); save();
  navigator.serviceWorker && navigator.serviceWorker.ready.then(r => r.showNotification('📚 Түүх ЭЕШ', { body: `Өнөөдрийн давтлага хийгдээгүй байна. 🔥 ${streak()} өдрийн цувралаа бүү тасал!`, icon: 'icons/icon-192.png' }));
}
async function doInstall() { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; home(); }
function strategy() {
  view = 'strategy';
  app.innerHTML = `<div class="card"><h2>🎯 Бэлтгэлийн стратеги</h2>
  <h3>1. Блюпринтээ мэд (2026, БҮТ)</h3>
  <p class="mute">80 минут · 1-р хэсэг 56 даалгавар (76 оноо) · 2-р хэсэг 4 даалгавар (24 оноо). Сонгох ба харгалзуулах хэлбэртэй.</p>
  <table style="width:100%;font-size:13.5px;border-collapse:collapse">${TOPICS.map(t => `<tr style="border-bottom:1px solid var(--line)"><td style="padding:5px 0">${t.id}. ${t.name}</td><td style="text-align:right"><b>${t.pct}%</b></td></tr>`).join('')}</table>
  <h3>2. Түвшин бүрийг бэлд</h3>
  <ul class="tips"><li><b>Сэргээн санах (20%)</b> — Карт хэсгээр өдөр бүр он, нэр томьёогоо давт.</li><li><b>Ойлгох (30%)</b> — Үйл явдал бүрийг өөрийн үгээр 2–3 өгүүлбэрээр тайлбарлаж Тэмдэглэлд бич.</li><li><b>Хэрэглэх (30%)</b> — Эх сурвалж, зураг, ишлэлээс үеийг нь тогтоох дасгал хий.</li><li><b>Задлан шинжлэх (20%)</b> — «шалтгаан → үйл явдал → үр дагавар» гинж зур, харьцуул.</li></ul>
  <h3>3. Өдрийн хэмнэл (30–45 мин)</h3>
  <ul class="tips"><li>5 мин — Алдааны давталт</li><li>10 мин — Цээжлэх карт</li><li>15–20 мин — Сул сэдвийн тест + номын хуудсыг унших</li><li>5 мин — Тэмдэглэлдээ 3 гол санаа бич</li></ul>
  <h3>4. Бүх зөвлөгөө</h3><ul class="tips">${TIPS.map(t => `<li>${t}</li>`).join('')}</ul>
  <button class="btn" onclick="go('home')">← Буцах</button></div>`;
}

// ── ТЕСТ ──
let sess = null, selTopic = 0;
function testMenu() {
  hdr();
  app.innerHTML = `<div class="card"><h2>Тестийн төрөл</h2>
    <button class="btn gold" onclick="startDaily()">✨ Ухаалаг холимог (сул сэдэв + алдаа)</button>
    <button class="btn" onclick="startMock()">⏱ Шалгалтын загвар (блюпринтээр, 31 асуулт, 41 мин)</button>
    <button class="btn ghost" onclick="startMistakes()">🔁 Алдааны давталт (${mistakeIds().length})</button>
    <button class="btn ghost" onclick="startAll()">🎲 Санамсаргүй 20 асуулт</button></div>
  <div class="card"><h2>Сэдвээр</h2><p class="mute">Сэдэв дээр дарж тухайн сэдвийн бүх асуултыг ажиллана.</p>
  ${TOPICS.map(t => { const a = topicAcc(t.id); return `<div class="topic" onclick="startTopic(${t.id})"><div class="n">${t.id}</div><div class="t">${t.name}<div class="bar" style="margin-top:5px"><i class="${col(a.p)}" style="width:${a.p || 0}%"></i></div></div><div class="p">${a.p === null ? 'эхлээгүй' : a.p + '%'}<br>${a.seen}/${a.tot}</div></div>`; }).join('')}</div>`;
}
const col = p => p === null ? '' : p >= 80 ? 'g' : p >= 60 ? 'y' : 'r';
function begin(mode, ids, title, limitMin) {
  if (!ids.length) return toast('Асуулт алга байна.');
  // сонголтын байрлалыг холино — зөв хариулт үргэлж нэг үсэг дээр байхгүй
  sess = { mode, ids, title, i: 0, c: 0, res: [], start: Date.now(), limit: limitMin ? limitMin * 60 : 0, perm: ids.map(() => shuffle([0, 1, 2, 3, 4])) };
  if (sess.limit) sess.timer = setInterval(tick, 1000);
  view = 'quiz'; renderQ();
}
function startTopic(t) { begin('topic', shuffle(Q.filter(q => q.t === t).map(q => q.id)), TOPICS[t - 1].name); }
function startAll() { begin('mix', shuffle(Q.map(q => q.id)).slice(0, 20), 'Санамсаргүй 20'); }
function startMistakes() { begin('mist', shuffle(mistakeIds()), 'Алдааны давталт'); }
function startMock() {
  const ids = [];
  TOPICS.forEach(t => { const k = Math.max(2, Math.round(t.n / 2)); ids.push(...shuffle(Q.filter(q => q.t === t.id).map(q => q.id)).slice(0, k)); });
  begin('mock', ids, 'Шалгалтын загвар', Math.round(ids.length * 80 / 60));
}
function startDaily() {
  const mist = shuffle(mistakeIds()).slice(0, 6);
  // сул ба үзээгүй асуултыг блюпринтийн жингээр эрэмбэлнэ
  const score = q => { const a = S.ans[q.id], tp = TOPICS[q.t - 1].pct; if (!a) return 100 + tp + Math.random() * 10; return (1 - a.c / a.n) * 80 + tp + Math.random() * 15 - Math.min(30, (Date.now() - a.last) < 864e5 ? 30 : 0); };
  const rest = Q.filter(q => !mist.includes(q.id)).sort((a, b) => score(b) - score(a)).slice(0, Math.max(6, 12 - mist.length)).map(q => q.id);
  begin('daily', shuffle([...mist, ...rest]), 'Өнөөдрийн даалгавар');
}
function tick() {
  if (!sess || !sess.limit) return;
  const left = sess.limit - Math.floor((Date.now() - sess.start) / 1000);
  const el = $('#tmr'); if (el) el.textContent = `⏱ ${Math.floor(Math.max(0, left) / 60)}:${pad(Math.max(0, left) % 60)}`;
  if (left <= 0) { clearInterval(sess.timer); toast('Хугацаа дууслаа!'); finish(); }
}
function renderQ() {
  const q = QMAP[sess.ids[sess.i]], n = sess.ids.length;
  app.innerHTML = `<div class="card">
   <div class="top"><span>${esc(sess.title)} · ${sess.i + 1}/${n}</span><span id="tmr" class="timer"></span></div>
   <div class="prog"><i style="width:${100 * sess.i / n}%"></i></div>
   <span class="tag">${q.t}. ${TOPICS[q.t - 1].name.split('(')[0]}</span><span class="tag lv">${LEVELS[q.lv]}</span>${S.mist[q.id] ? '<span class="tag" style="background:var(--badbg);color:var(--bad)">өмнө алдсан</span>' : ''}
   <div class="q">${esc(q.q)}</div>
   ${sess.perm[sess.i].map((k, j) => `<button class="opt" id="o${j}" onclick="answer(${j})"><b>${L[j]}</b><span>${esc(q.o[k])}</span></button>`).join('')}
   <div id="after"></div></div>
   <button class="btn ghost" onclick="if(confirm('Тестийг дуусгах уу?'))finish()">Тестийг дуусгах</button>`;
  tick();
}
const PRAISE = ['Зөв! 👏', 'Гайхалтай! 🌟', 'Яг зөв! 💪', 'Сайн байна! 🔥', 'Мундаг! ✅'];
function answer(j) {
  const q = QMAP[sess.ids[sess.i]], perm = sess.perm[sess.i], k = perm[j], ok = k === q.a, cd = perm.indexOf(q.a);
  document.querySelectorAll('.opt').forEach(b => b.disabled = true);
  $('#o' + cd).classList.add('ok'); if (!ok) $('#o' + j).classList.add('bad');
  // бүртгэл
  const a = S.ans[q.id] = S.ans[q.id] || { n: 0, c: 0, last: 0 }; a.n++; if (ok) a.c++; a.last = Date.now();
  const d = dayObj(); d.q++; if (ok) d.c++;
  let note = '';
  if (ok) {
    sess.c++;
    if (S.mist[q.id]) {
      S.mist[q.id].s++;
      if (S.mist[q.id].s >= 2) { delete S.mist[q.id]; S.fixed++; note = '🎯 Энэ алдаагаа бүрэн засчихлаа! Давталтаас хасагдлаа.'; }
      else note = 'Нэг удаа зөв хариуллаа. Дахиад нэг удаа зөв хариулбал давталтаас гарна.';
    }
  } else {
    S.mist[q.id] = { s: 0, w: ((S.mist[q.id] || {}).w || 0) + 1, t: Date.now() };
    note = '🔁 Алдааны давталтад нэмэгдлээ. 2 удаа дараалан зөв хариулбал гарна. Номын хуудсыг заавал уншаарай.';
  }
  sess.res.push({ id: q.id, ok, k, kd: j, cd });
  save(); hdr();
  $('#after').innerHTML = `<div class="exp"><b>${ok ? pick(PRAISE) : `Буруу. Зөв хариулт: ${L[cd]}. ${esc(q.o[q.a])}`}</b><br>${esc(q.e)}<br><br>${bookLink(q.r)}${note ? `<p class="mute" style="margin:8px 0 0">${note}</p>` : ''}</div>
   <button class="btn sm ghost" onclick="clipNote('${q.id}')">📒 Тэмдэглэлд хадгалах</button>
   <button class="btn" onclick="next()">${sess.i + 1 < sess.ids.length ? 'Дараагийн асуулт →' : 'Дүн харах'}</button>`;
  $('#after').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function next() { sess.i++; if (sess.i >= sess.ids.length) finish(); else { renderQ(); window.scrollTo(0, 0); } }
function finish() {
  if (!sess) return; if (sess.timer) clearInterval(sess.timer);
  const n = sess.res.length; if (!n) return go('test');
  const p = Math.round(100 * sess.c / n), g = grade(p), byT = {};
  sess.res.forEach(r => { const t = QMAP[r.id].t; byT[t] = byT[t] || [0, 0]; byT[t][0]++; if (r.ok) byT[t][1]++; });
  S.tests.push({ d: Date.now(), mode: sess.mode, n, c: sess.c, p, g }); if (S.tests.length > 200) S.tests.shift(); save();
  const prev = S.tests.filter(t => t.mode === sess.mode).slice(-2, -1)[0];
  const diff = prev ? p - prev.p : null;
  const msg = p >= 90 ? 'Шалгалтад бэлэн боллоо! Энэ хэмнэлээ барь. 🏆' : p >= 75 ? 'Маш сайн ахиц! Алдсан асуултаа давтаад А руу тэмүүл. 💪' : p >= 60 ? 'Суурь нь тавигдсан. Улаан сэдвүүдийн номын хуудсыг уншаад дахин оролдоорой. 📖' : 'Эхлэл үргэлж хэцүү. Алдаа бүр давталтад орсон тул маргааш илүү сайн болно. 🌱';
  const wrong = sess.res.filter(r => !r.ok);
  app.innerHTML = `<div class="card" style="text-align:center"><div class="mute">${esc(sess.title)}</div>
   <div class="grade">${g}</div><div><b>${gradeWord(g)}</b> · ${sess.c}/${n} зөв · ${p}%</div>
   ${diff !== null ? `<p class="mute">Өмнөх ижил тестээс ${diff >= 0 ? '▲ +' + diff : '▼ ' + diff}%</p>` : ''}
   <p>${msg}</p></div>
   <div class="card"><h2>Сэдвээр</h2>${Object.keys(byT).map(t => { const [a, b] = byT[t], pp = Math.round(100 * b / a); return `<div class="topic"><div class="n">${t}</div><div class="t">${TOPICS[t - 1].name}<div class="bar" style="margin-top:5px"><i class="${col(pp)}" style="width:${pp}%"></i></div></div><div class="p">${b}/${a}</div></div>`; }).join('')}</div>
   ${wrong.length ? `<div class="card"><h2>Алдсан асуултууд (${wrong.length})</h2>${wrong.map(r => { const q = QMAP[r.id]; return `<p style="font-size:14.5px"><b>${esc(q.q.split('\n')[0])}</b><br><span style="color:var(--bad)">Таны хариулт: ${L[r.kd]}. ${esc(q.o[r.k])}</span><br><span style="color:var(--ok)">Зөв: ${L[r.cd]}. ${esc(q.o[q.a])}</span><br>${bookLink(q.r)}</p>`; }).join('')}
   <button class="btn" onclick="startMistakes()">🔁 Одоо алдаагаа давтах</button></div>` : ''}
   <button class="btn ghost" onclick="go('test')">Тест рүү буцах</button>`;
  sess = null; hdr(); window.scrollTo(0, 0);
}
function clipNote(id) {
  const q = QMAP[id], k = 't' + q.t, b = BOOKS[q.r[0]];
  S.notes[k] = (S.notes[k] ? S.notes[k] + '\n' : '') + `• ${q.o[q.a]} — ${q.e} (${b.name}, х.${q.r[1]})`;
  save(); toast('📒 Тэмдэглэлд хадгаллаа');
}

// ── КАРТ ──
let cq = [], cflip = false;
function cardsView() {
  hdr(); cq = shuffle(dueCards()); cflip = false;
  const learned = Object.values(S.cards).filter(c => c.b >= 3).length;
  if (!cq.length) {
    app.innerHTML = `<div class="card" style="text-align:center"><h2>🎉 Өнөөдрийн картууд дууслаа</h2><p class="mute">Сайн цээжилсэн: ${learned}/${CARDS.length}. Дараагийн картууд товлосон өдрөө гарч ирнэ.</p><button class="btn" onclick="cramAll()">Бүх картыг дахин давтах</button></div>`; return;
  }
  renderCard();
}
function cramAll() { cq = shuffle(CARDS.map((c, i) => i)); cflip = false; renderCard(); }
function renderCard() {
  if (!cq.length) return cardsView();
  const i = cq[0], c = CARDS[i];
  app.innerHTML = `<div class="top" style="margin-bottom:6px"><span>Үлдсэн: ${cq.length}</span><span>${c[0]}. ${TOPICS[c[0] - 1].name.split('(')[0]}</span></div>
   <div class="flash ${cflip ? 'back' : ''}" onclick="cflip=!cflip;renderCard()">${cflip ? esc(c[2]) : esc(c[1])}</div>
   <p class="mute" style="text-align:center">${cflip ? 'Хэр сайн санасан бэ?' : 'Хариуг санаад, карт дээр дарж эргүүлнэ үү'}</p>
   ${cflip ? `<div class="row"><button class="btn" style="background:var(--bad)" onclick="rate(0)">😕 Мэдээгүй</button><button class="btn" style="background:var(--gold);color:#1c1300" onclick="rate(1)">🤔 Эргэлзсэн</button><button class="btn" style="background:var(--ok)" onclick="rate(2)">😎 Мэдсэн</button></div>` : ''}
   <p class="mute" style="margin-top:14px">Ухаалаг давтлага: мэдсэн карт 1 → 3 → 7 → 14 → 30 хоногийн дараа, мэдээгүй карт тэр дороо дахин гарна.</p>`;
}
function rate(r) {
  const i = cq.shift(), c = S.cards[i] || { b: 0, due: 0 };
  if (r === 0) { c.b = 0; cq.splice(Math.min(3, cq.length), 0, i); }
  else if (r === 1) { c.b = Math.max(1, c.b); }
  else c.b = Math.min(BOX_DAYS.length - 1, c.b + 1);
  c.due = Date.now() + (r === 0 ? 0 : BOX_DAYS[c.b] * 864e5 - 36e5);
  S.cards[i] = c; dayObj().k++; save(); hdr(); cflip = false; renderCard();
}

// ── ТЭМДЭГЛЭЛ ──
function notesView() {
  hdr();
  const k = selTopic ? 't' + selTopic : 'free';
  const t = selTopic ? TOPICS[selTopic - 1] : null;
  app.innerHTML = `<div class="card"><h2>📒 Тэмдэглэл</h2>
   <div class="chips"><button class="chip ${selTopic ? '' : 'on'}" onclick="selTopic=0;notesView()">Ерөнхий</button>${TOPICS.map(x => `<button class="chip ${selTopic === x.id ? 'on' : ''}" onclick="selTopic=${x.id};notesView()">${x.id}${S.notes['t' + x.id] ? ' •' : ''}</button>`).join('')}</div>
   <h3>${t ? t.id + '. ' + t.name : 'Ерөнхий тэмдэглэл'}</h3>
   ${t ? `<p class="mute">Номын хуудас: ${t.books.map(b => bookLink(b)).join(' · ')}</p>` : '<p class="mute">Он цагийн шугам, өөрийн санах арга, асуултууд…</p>'}
   <textarea id="nt" placeholder="Жишээ нь: Шалтгаан → үйл явдал → үр дагавар…">${esc(S.notes[k] || '')}</textarea>
   <p class="mute">Автоматаар хадгалагдана. Тестийн тайлбарыг «📒 Тэмдэглэлд хадгалах» товчоор энд нэмж болно.</p></div>
   <div class="card"><h2>💾 Нөөцлөх</h2><p class="mute">Бүх явц, тэмдэглэл энэ төхөөрөмжид хадгалагддаг. Утсаа солих бол нөөц файлаа татаж аваад шинэ утсандаа оруулна уу.</p>
   <button class="btn ghost" onclick="exportData()">⬇ Нөөц файл татах</button>
   <label class="btn ghost" style="cursor:pointer">⬆ Нөөцөөс сэргээх<input type="file" accept=".json" class="hide" onchange="importData(this)"></label></div>`;
  $('#nt').oninput = e => { S.notes[k] = e.target.value; save(); };
}
function exportData() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `tuuh-esh-noots-${today()}.json`; a.click(); }
function importData(inp) {
  const f = inp.files[0]; if (!f) return;
  f.text().then(t => { const d = JSON.parse(t); if (!d.ans) throw 0; S = Object.assign(blank(), d); save(); toast('✅ Сэргээлээ'); go('home'); }).catch(() => toast('Файл буруу байна'));
}

// ── ЯВЦ ──
function statsView() {
  hdr();
  const tot = Object.values(S.ans).reduce((s, a) => s + a.n, 0), cor = Object.values(S.ans).reduce((s, a) => s + a.c, 0);
  const pr = predicted(), allP = tot ? Math.round(100 * cor / tot) : null;
  const seen = Object.keys(S.ans).length, learned = Object.values(S.cards).filter(c => c.b >= 3).length;
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
  const mx = Math.max(S.goal, ...days.map(d => dayCount(dstr(d))));
  const tests = S.tests.slice(-10);
  const weak = TOPICS.map(t => ({ t, a: topicAcc(t.id) })).filter(x => x.a.p !== null).sort((a, b) => a.a.p - b.a.p).slice(0, 3);
  app.innerHTML = `<div class="card" style="text-align:center"><div class="mute">Блюпринтээр жигнэсэн таамаглах гүйцэтгэл</div>
   <div class="grade">${pr === null ? '—' : grade(pr)}</div><div>${pr === null ? 'Тест ажилласны дараа гарна' : `<b>${pr}%</b> · ${gradeWord(grade(pr))}`}</div>
   <p class="mute">A ≥ 90% · B ≥ 80% · C ≥ 70% · D ≥ 60% · F &lt; 60%</p></div>
   <div class="g2">
    <div class="stat"><b>${seen}/${Q.length}</b><small>үзсэн асуулт</small></div>
    <div class="stat"><b>${allP === null ? '—' : allP + '%'}</b><small>нийт зөв</small></div>
    <div class="stat"><b>${S.fixed}</b><small>засагдсан алдаа</small></div>
    <div class="stat"><b>${learned}/${CARDS.length}</b><small>цээжилсэн карт</small></div></div>
   <div class="card"><h2>Сүүлийн 14 хоног</h2>
    <div class="days">${days.map(d => { const v = dayCount(dstr(d)); return `<div class="${v ? '' : 'z'}" title="${v}" style="height:${Math.max(3, 100 * v / mx)}%"></div>`; }).join('')}</div>
    <div class="dl">${days.map(d => `<span>${d.getDate()}</span>`).join('')}</div>
    <p class="mute">🔥 Цуврал: ${streak()} өдөр · Өдрийн зорилго: ${S.goal}</p></div>
   ${tests.length ? `<div class="card"><h2>Тестийн түүх</h2><div class="days">${tests.map(t => `<div style="height:${Math.max(3, t.p)}%;background:var(--${t.p >= 80 ? 'ok' : t.p >= 60 ? 'gold' : 'bad'})" title="${t.p}%"></div>`).join('')}</div>
    <div class="dl">${tests.map(t => `<span>${t.g}</span>`).join('')}</div>
    <p class="mute">Сүүлийн ${tests.length} тест. Сүүлийнх: ${tests[tests.length - 1].p}% (${tests[tests.length - 1].g})</p></div>` : ''}
   <div class="card"><h2>Сэдэв бүрээр</h2><p class="mute">Баруун талын тоо — шалгалтад эзлэх хувь. Их хувьтай, улаан сэдвийг эхэлж давт.</p>
    ${TOPICS.map(t => { const a = topicAcc(t.id); return `<div class="topic" onclick="startTopic(${t.id})"><div class="n">${t.id}</div><div class="t">${t.name}<div class="bar" style="margin-top:5px"><i class="${col(a.p)}" style="width:${a.p || 0}%"></i></div></div><div class="p">${a.p === null ? '—' : a.p + '%'}<br><b>${t.pct}%</b></div></div>`; }).join('')}</div>
   <div class="card"><h2>Танин мэдэхүйн түвшнээр</h2>
    ${[1, 2, 3, 4].map(l => { const p = levelAcc(l); return `<div style="margin:8px 0"><div class="top"><span>${LEVELS[l]} <span class="tag">${[20, 30, 30, 20][l - 1]}%</span></span><span>${p === null ? '—' : p + '%'}</span></div><div class="bar"><i class="${col(p)}" style="width:${p || 0}%"></i></div></div>`; }).join('')}</div>
   ${weak.length ? `<div class="card"><h2>🎯 Дараагийн алхам</h2><p>Хамгийн сул сэдвүүд: ${weak.map(w => `<b>${w.t.id}. ${w.t.name.split('(')[0]}</b> (${w.a.p}%)`).join(', ')}.</p><p class="mute">Эдгээрийн номын хуудсыг уншаад сэдвийн тестийг дахин ажилла.</p>${weak.map(w => `<button class="btn sm" onclick="startTopic(${w.t.id})">${w.t.id}-р сэдэв давтах</button>`).join('')}</div>` : ''}
   <button class="btn ghost" onclick="if(confirm('Бүх явцыг устгах уу? Буцаах боломжгүй.')){S=blank();save();go('home')}">Явцыг тэглэх</button>`;
}

// ── эхлүүлэх ──
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => { syncLite(); checkReminder(); }).catch(() => {});
go(new URLSearchParams(location.search).get('v') || 'home');
