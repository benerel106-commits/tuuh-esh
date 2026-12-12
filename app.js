/* ЭЕШ — Ухаалаг давтлага (CFG-ээр хичээлээ тохируулна). Бүх өгөгдөл зөвхөн энэ төхөөрөмжид (localStorage) хадгалагдана. */
'use strict';
const KEY = CFG.key;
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
  caches.open(CFG.id + '-state').then(c => c.put('state', new Response(JSON.stringify({ done: dayDone(today()), day: today(), remindTime: S.remindTime })))).catch(() => {});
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
  if (!r) return '';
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
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === (v === 'notes' ? 'learn' : v)));
  ({ home, test: testMenu, cards: cardsView, learn: learnView, notes: () => { learnTab = 'notes'; learnView(); }, stats: statsView })[v]();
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
    <button class="btn ghost" onclick="startMock()">⏱ Шалгалтын загвар (31 сонгох + 2 харгалзуулах, 50 мин)</button>
    <button class="btn ghost" onclick="learnTab='sum';go('learn')">📄 Сэдвийн хураангуй${TIMELINE.length ? ' · 🕰 Он цагийн хэлхээс' : ' · ⚖️ Харьцуулалт'}</button>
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
    <p class="mute"><b>Huawei (Huawei Browser):</b> доод талын ☰ цэс → «Нүүр дэлгэцэд нэмэх». <b>Chrome:</b> баруун дээд ⋮ → «Апп суулгах» эсвэл «Нүүр дэлгэцэд нэмэх». Суулгасны дараа «${CFG.name}» гэсэн icon нүүр дэлгэцэнд гарч, интернэтгүй ч ажиллана.</p>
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
  const p = new URLSearchParams({ action: 'TEMPLATE', text: '📚 ' + CFG.name + ' — өдрийн давтлага', details: `Өнөөдрийн даалгавраа хийгээрэй: ${location.href}`, dates: `${f(d, h, m)}/${f(end, h + Math.floor(em / 60), em % 60)}`, ctz: 'Asia/Ulaanbaatar', recur: 'RRULE:FREQ=DAILY' });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}
function downloadIcs() {
  const [h, m] = S.remindTime.split(':').map(Number);
  const d = new Date(); d.setDate(d.getDate() + 1);
  const ds = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//' + CFG.id + '//MN', 'BEGIN:VEVENT', `UID:${CFG.id}-daily-${ds}@${CFG.id}`, `DTSTAMP:${ds}T000000Z`, `DTSTART:${ds}T${pad(h)}${pad(m)}00`, 'DURATION:PT30M', 'RRULE:FREQ=DAILY', 'SUMMARY:📚 ' + CFG.name + ' — өдрийн давтлага', `DESCRIPTION:${location.href}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Давтлагаа хийх цаг боллоо!', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = CFG.id + '-sanuulga.ics'; a.click();
}
async function askNotify() {
  if (!('Notification' in window)) return toast('Энэ хөтөч мэдэгдэл дэмждэггүй. Календарийн сануулгыг ашиглаарай.');
  const p = await Notification.requestPermission();
  if (p !== 'granted') return toast('Мэдэгдэл зөвшөөрөгдсөнгүй.');
  try {
    const reg = await navigator.serviceWorker.ready;
    if ('periodicSync' in reg) await reg.periodicSync.register('daily-reminder', { minInterval: 6 * 3600 * 1000 });
    reg.showNotification(CFG.name, { body: 'Мэдэгдэл асаалаа! Өдөр бүр давтлагаа сануулна.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
  } catch (e) {}
  toast('🔔 Мэдэгдэл асаалаа');
}
function checkReminder() { // апп нээгдэх үед: сануулах цаг өнгөрсөн, зорилго биелээгүй бол мэдэгдэл
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const [h, m] = S.remindTime.split(':').map(Number), now = new Date();
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m || dayDone(today()) || S.notified === today()) return;
  S.notified = today(); save();
  navigator.serviceWorker && navigator.serviceWorker.ready.then(r => r.showNotification('📚 ' + CFG.name, { body: `Өнөөдрийн давтлага хийгдээгүй байна. 🔥 ${streak()} өдрийн цувралаа бүү тасал!`, icon: 'icons/icon-192.png' }));
}
async function doInstall() { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; home(); }
function strategy() {
  view = 'strategy';
  app.innerHTML = `<div class="card"><h2>🎯 Бэлтгэлийн стратеги</h2>
  <h3>1. Блюпринтээ мэд (2026, БҮТ)</h3>
  <p class="mute">${CFG.exam}</p>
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
  const nm = Q.filter(q => q.m).length;
  app.innerHTML = `<div class="card"><h2>Тестийн төрөл</h2>
    <button class="btn gold" onclick="startDaily()">✨ Ухаалаг холимог (сул сэдэв + алдаа)</button>
    <button class="btn" onclick="startMock()">⏱ Шалгалтын загвар (1-р хэсэг + 2-р хэсгийн харгалзуулах)</button>
    <button class="btn ghost" onclick="startMistakes()">🔁 Алдааны давталт (${mistakeIds().length})</button>
    <button class="btn ghost" onclick="startMatch()">🧩 Харгалзуулах даалгавар — 2-р хэсэг (${nm})</button>
    ${TLQ.length ? '<button class="btn ghost" onclick="startTimeline()">🕰 Он цагийн зэрэгцүүлэлт: Монгол ба дэлхий</button>' : ''}
    <button class="btn ghost" onclick="startHard()">🎯 Хэрэглэх, задлан шинжлэх түвшин (20)</button>
    <button class="btn ghost" onclick="startAll()">🎲 Санамсаргүй 20 асуулт</button>
    <p class="mute">Нийт ${Q.length} асуулт${TLQ.length ? ` + ${TLQ.length} он цагийн асуулт` : ''}.</p></div>
  <div class="card"><h2>Сэдвээр</h2><p class="mute">Сэдэв дээр дарж тухайн сэдвийн бүх асуултыг ажиллана.</p>
  ${TOPICS.map(t => { const a = topicAcc(t.id); return `<div class="topic" onclick="startTopic(${t.id})"><div class="n">${t.id}</div><div class="t">${t.name}<div class="bar" style="margin-top:5px"><i class="${col(a.p)}" style="width:${a.p || 0}%"></i></div></div><div class="p">${a.p === null ? 'эхлээгүй' : a.p + '%'}<br>${a.seen}/${a.tot}</div></div>`; }).join('')}</div>`;
}
const col = p => p === null ? '' : p >= 80 ? 'g' : p >= 60 ? 'y' : 'r';

// Он цагийн хэлхээснээс автоматаар үүсгэх «зэрэгцсэн үйл явдал» асуултууд
const TLQ = TIMELINE.map((row, i) => {
  const far = TIMELINE.map((r, j) => j).filter(j => Math.abs(j - i) >= 3);
  return { id: 'tl-' + i, t: row[3], lv: 3, tl: i, far,
    q: `Монголд: «${row[1]}» (${row[0]}).\nЯг энэ үед дэлхийд болж байсан үйл явдлыг сонгоно уу.`,
    e: `${row[0]} — Монголд: ${row[1]}. Дэлхийд: ${row[2]}. Монгол ба дэлхийн түүхийг «Сурах → Он цагийн хэлхээс» хүснэгтээс зэрэгцүүлж давтаарай.`,
    r: TOPICS[row[3] - 1].books[0] };
});
TLQ.forEach(q => QMAP[q.id] = q);
function tlOptions(q) { // зөв + 4 өөр үеийн дэлхийн үйл явдал
  const others = shuffle(q.far).slice(0, 4).map(j => TIMELINE[j][2]);
  q.o = [TIMELINE[q.tl][2], ...others]; q.a = 0;
}

function begin(mode, ids, title, limitMin) {
  if (!ids.length) return toast('Асуулт алга байна.');
  ids.forEach(id => { const q = QMAP[id]; if (q.tl !== undefined) tlOptions(q); });
  // сонголтын байрлалыг холино — зөв хариулт үргэлж нэг үсэг дээр байхгүй
  sess = { mode, ids, title, i: 0, c: 0, res: [], start: Date.now(), limit: limitMin ? limitMin * 60 : 0,
    perm: ids.map(id => QMAP[id].m ? shuffle(QMAP[id].R.map((_, k) => k)) : shuffle([0, 1, 2, 3, 4])) };
  if (sess.limit) sess.timer = setInterval(tick, 1000);
  view = 'quiz'; renderQ();
}
const MCQ = () => Q.filter(q => !q.m);
function startTopic(t) { begin('topic', shuffle(Q.filter(q => q.t === t).map(q => q.id)), TOPICS[t - 1].name); }
function startAll() { begin('mix', shuffle(MCQ().map(q => q.id)).slice(0, 20), 'Санамсаргүй 20'); }
function startHard() { begin('hard', shuffle(MCQ().filter(q => q.lv >= 3).map(q => q.id)).slice(0, 20), 'Хэрэглэх, задлан шинжлэх'); }
function startMatch() { begin('match', shuffle(Q.filter(q => q.m).map(q => q.id)).slice(0, 4), 'Харгалзуулах (2-р хэсэг)'); }
function startTimeline() { begin('tl', shuffle(TLQ.map(q => q.id)).slice(0, 10), 'Он цагийн зэрэгцүүлэлт'); }
function startMistakes() { begin('mist', shuffle(mistakeIds()), 'Алдааны давталт'); }
function startMock() {
  // 1-р хэсэг: блюпринтийн жингээр 31 асуулт; 2-р хэсэг: 2 харгалзуулах даалгавар
  const ids = [];
  TOPICS.forEach(t => { const k = Math.max(2, Math.round(t.n / 2)); ids.push(...shuffle(MCQ().filter(q => q.t === t.id).map(q => q.id)).slice(0, k)); });
  const part2 = shuffle(Q.filter(q => q.m).map(q => q.id)).slice(0, 2);
  begin('mock', [...shuffle(ids), ...part2], 'Шалгалтын загвар', 50);
}
function startDaily() {
  const mist = shuffle(mistakeIds()).slice(0, 6);
  // сул ба үзээгүй асуултыг блюпринтийн жингээр эрэмбэлнэ
  const score = q => { const a = S.ans[q.id], tp = TOPICS[q.t - 1].pct; if (!a) return 100 + tp + Math.random() * 10; return (1 - a.c / a.n) * 80 + tp + Math.random() * 15 - ((Date.now() - a.last) < 864e5 ? 30 : 0); };
  const rest = MCQ().filter(q => !mist.includes(q.id)).sort((a, b) => score(b) - score(a)).slice(0, Math.max(6, 11 - mist.length)).map(q => q.id);
  const extra = TLQ.length ? [shuffle(TLQ.map(q => q.id))[0]] : [];
  const m = Q.filter(q => q.m && !mist.includes(q.id)); if (m.length) extra.push(shuffle(m)[0].id);
  const tl1 = TLQ.length ? extra.splice(0, 1) : [];
  begin('daily', [...shuffle([...mist, ...rest, ...tl1]), ...extra], 'Өнөөдрийн даалгавар');
}
function tick() {
  if (!sess || !sess.limit) return;
  const left = sess.limit - Math.floor((Date.now() - sess.start) / 1000);
  const el = $('#tmr'); if (el) el.textContent = `⏱ ${Math.floor(Math.max(0, left) / 60)}:${pad(Math.max(0, left) % 60)}`;
  if (left <= 0) { clearInterval(sess.timer); toast('Хугацаа дууслаа!'); finish(); }
}
function renderQ() {
  const q = QMAP[sess.ids[sess.i]], n = sess.ids.length, perm = sess.perm[sess.i];
  const body = q.m
    ? `<p class="mute">Зүүн талын мөр бүрт тохирох хариултыг сонгоод «Шалгах» товч дарна уу. Хос бүр 1 оноо.</p>
       ${q.L.map((l, i) => `<div class="mrow" id="mr${i}"><div class="ml"><b>${'abcdefg'[i]}.</b> ${esc(l)}</div>
         <select id="ms${i}"><option value="">— сонгох —</option>${perm.map((k, j) => `<option value="${k}">${j + 1}. ${esc(q.R[k])}</option>`).join('')}</select></div>`).join('')}
       <button class="btn" id="mchk" onclick="answerMatch()">Шалгах</button>`
    : perm.map((k, j) => `<button class="opt" id="o${j}" onclick="answer(${j})"><b>${L[j]}</b><span>${esc(q.o[k])}</span></button>`).join('');
  app.innerHTML = `<div class="card">
   <div class="top"><span>${esc(sess.title)} · ${sess.i + 1}/${n}</span><span id="tmr" class="timer"></span></div>
   <div class="prog"><i style="width:${100 * sess.i / n}%"></i></div>
   <span class="tag">${q.t}. ${TOPICS[q.t - 1].name.split('(')[0]}</span><span class="tag lv">${q.m ? `Харгалзуулах · ${q.L.length} оноо` : q.tl !== undefined ? 'Он цагийн зэрэгцүүлэлт' : LEVELS[q.lv]}</span>${S.mist[q.id] ? '<span class="tag" style="background:var(--badbg);color:var(--bad)">өмнө алдсан</span>' : ''}
   <div class="q">${esc(q.q)}</div>
   ${body}
   <div id="after"></div></div>
   <button class="btn ghost" onclick="if(confirm('Тестийг дуусгах уу?'))finish()">Тестийг дуусгах</button>`;
  tick();
}
const PRAISE = ['Зөв! 👏', 'Гайхалтай! 🌟', 'Яг зөв! 💪', 'Сайн байна! 🔥', 'Мундаг! ✅'];
// Хариултыг бүртгэх: frac = 0..1 (харгалзуулахад зөв хосын хувь)
function record(q, frac) {
  const ok = frac === 1;
  const a = S.ans[q.id] = S.ans[q.id] || { n: 0, c: 0, last: 0 }; a.n++; a.c += frac; a.last = Date.now();
  const d = dayObj(); d.q++; d.c += frac;
  sess.c += frac;
  let note = '';
  if (ok) {
    if (S.mist[q.id]) {
      S.mist[q.id].s++;
      if (S.mist[q.id].s >= 2) { delete S.mist[q.id]; S.fixed++; note = '🎯 Энэ алдаагаа бүрэн засчихлаа! Давталтаас хасагдлаа.'; }
      else note = 'Нэг удаа зөв хариуллаа. Дахиад нэг удаа зөв хариулбал давталтаас гарна.';
    }
  } else {
    S.mist[q.id] = { s: 0, w: ((S.mist[q.id] || {}).w || 0) + 1, t: Date.now() };
    note = '🔁 Алдааны давталтад нэмэгдлээ. 2 удаа дараалан бүрэн зөв хариулбал гарна. Номын хуудсыг заавал уншаарай.';
  }
  save(); hdr();
  return note;
}
function afterHtml(q, head, note) {
  $('#after').innerHTML = `<div class="exp"><b>${head}</b><br>${esc(q.e)}<br><br>${bookLink(q.r)}${note ? `<p class="mute" style="margin:8px 0 0">${note}</p>` : ''}</div>
   <button class="btn sm ghost" onclick="clipNote('${q.id}')">📒 Тэмдэглэлд хадгалах</button>
   <button class="btn" onclick="next()">${sess.i + 1 < sess.ids.length ? 'Дараагийн асуулт →' : 'Дүн харах'}</button>`;
  $('#after').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function answer(j) {
  const q = QMAP[sess.ids[sess.i]], perm = sess.perm[sess.i], k = perm[j], ok = k === q.a, cd = perm.indexOf(q.a);
  document.querySelectorAll('.opt').forEach(b => b.disabled = true);
  $('#o' + cd).classList.add('ok'); if (!ok) $('#o' + j).classList.add('bad');
  const note = record(q, ok ? 1 : 0);
  sess.res.push({ id: q.id, ok, k, kd: j, cd, o: q.o.slice(), a: q.a });
  afterHtml(q, ok ? pick(PRAISE) : `Буруу. Зөв хариулт: ${L[cd]}. ${esc(q.o[q.a])}`, note);
}
function answerMatch() {
  const q = QMAP[sess.ids[sess.i]];
  const pick6 = q.L.map((_, i) => $('#ms' + i).value);
  if (pick6.some(v => v === '') && !confirm('Зарим мөрийг сонгоогүй байна. Шалгах уу?')) return;
  let good = 0;
  q.L.forEach((_, i) => {
    const ok = +pick6[i] === i && pick6[i] !== '';
    if (ok) good++;
    const row = $('#mr' + i); row.classList.add(ok ? 'ok' : 'bad'); $('#ms' + i).disabled = true;
    if (!ok) row.insertAdjacentHTML('beforeend', `<div class="mfix">✔ ${esc(q.R[i])}</div>`);
  });
  $('#mchk').remove();
  const n6 = q.L.length, note = record(q, good / n6);
  sess.res.push({ id: q.id, ok: good === n6, good });
  afterHtml(q, good === n6 ? `${n6}/${n6} — ` + pick(PRAISE) : `${good}/${n6} хос зөв (${good} оноо)`, note);
}
function next() { sess.i++; if (sess.i >= sess.ids.length) finish(); else { renderQ(); window.scrollTo(0, 0); } }
function finish() {
  if (!sess) return; if (sess.timer) clearInterval(sess.timer);
  const n = sess.res.length; if (!n) return go('test');
  const c = Math.round(sess.c * 10) / 10, p = Math.round(100 * sess.c / n), g = grade(p), byT = {};
  sess.res.forEach(r => { const t = QMAP[r.id].t; byT[t] = byT[t] || [0, 0]; byT[t][0]++; byT[t][1] += r.good !== undefined ? r.good / QMAP[r.id].L.length : r.ok ? 1 : 0; });
  S.tests.push({ d: Date.now(), mode: sess.mode, n, c, p, g }); if (S.tests.length > 200) S.tests.shift(); save();
  const prev = S.tests.filter(t => t.mode === sess.mode).slice(-2, -1)[0];
  const diff = prev ? p - prev.p : null;
  const msg = p >= 90 ? 'Шалгалтад бэлэн боллоо! Энэ хэмнэлээ барь. 🏆' : p >= 75 ? 'Маш сайн ахиц! Алдсан асуултаа давтаад А руу тэмүүл. 💪' : p >= 60 ? 'Суурь нь тавигдсан. Улаан сэдвүүдийн хураангуйг уншаад дахин оролдоорой. 📖' : 'Эхлэл үргэлж хэцүү. Алдаа бүр давталтад орсон тул маргааш илүү сайн болно. 🌱';
  const wrong = sess.res.filter(r => !r.ok);
  app.innerHTML = `<div class="card" style="text-align:center"><div class="mute">${esc(sess.title)}</div>
   <div class="grade">${g}</div><div><b>${gradeWord(g)}</b> · ${c}/${n} оноо · ${p}%</div>
   ${diff !== null ? `<p class="mute">Өмнөх ижил тестээс ${diff >= 0 ? '▲ +' + diff : '▼ ' + diff}%</p>` : ''}
   <p>${msg}</p></div>
   <div class="card"><h2>Сэдвээр</h2>${Object.keys(byT).map(t => { const [a, b] = byT[t], pp = Math.round(100 * b / a); return `<div class="topic" onclick="learnTopic(${t})"><div class="n">${t}</div><div class="t">${TOPICS[t - 1].name}<div class="bar" style="margin-top:5px"><i class="${col(pp)}" style="width:${pp}%"></i></div></div><div class="p">${Math.round(b * 10) / 10}/${a}<br><span style="font-size:11px">хураангуй →</span></div></div>`; }).join('')}</div>
   ${wrong.length ? `<div class="card"><h2>Алдсан асуултууд (${wrong.length})</h2>${wrong.map(r => { const q = QMAP[r.id];
     if (r.good !== undefined) return `<p style="font-size:14.5px"><b>${esc(q.q)}</b><br><span style="color:var(--bad)">${r.good}/${q.L.length} хос зөв</span><br>${q.L.map((l, i) => `${esc(l)} → <span style="color:var(--ok)">${esc(q.R[i])}</span>`).join('<br>')}<br>${bookLink(q.r)}</p>`;
     return `<p style="font-size:14.5px"><b>${esc(q.q.split('\n')[0])}</b><br><span style="color:var(--bad)">Таны хариулт: ${L[r.kd]}. ${esc(r.o[r.k])}</span><br><span style="color:var(--ok)">Зөв: ${L[r.cd]}. ${esc(r.o[r.a])}</span><br>${bookLink(q.r)}</p>`; }).join('')}
   <button class="btn" onclick="startMistakes()">🔁 Одоо алдаагаа давтах</button></div>` : ''}
   <button class="btn ghost" onclick="go('test')">Тест рүү буцах</button>`;
  sess = null; hdr(); window.scrollTo(0, 0);
}
function clipNote(id) {
  const q = QMAP[id], k = 't' + q.t, b = q.r && BOOKS[q.r[0]];
  const head = q.m ? q.L.map((l, i) => `${l} → ${q.R[i]}`).join('; ') : q.o[q.a];
  S.notes[k] = (S.notes[k] ? S.notes[k] + '\n' : '') + `• ${head} — ${q.e}${b ? ` (${b.name}, х.${q.r[1]})` : ''}`;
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
function notesView(head = '') {
  hdr();
  const k = selTopic ? 't' + selTopic : 'free';
  const t = selTopic ? TOPICS[selTopic - 1] : null;
  app.innerHTML = head + `<div class="card"><h2>📒 Тэмдэглэл</h2>
   <div class="chips"><button class="chip ${selTopic ? '' : 'on'}" onclick="selTopic=0;learnView()">Ерөнхий</button>${TOPICS.map(x => `<button class="chip ${selTopic === x.id ? 'on' : ''}" onclick="selTopic=${x.id};learnView()">${x.id}${S.notes['t' + x.id] ? ' •' : ''}</button>`).join('')}</div>
   <h3>${t ? t.id + '. ' + t.name : 'Ерөнхий тэмдэглэл'}</h3>
   ${t ? `<p class="mute">Номын хуудас: ${t.books.map(b => bookLink(b)).join(' · ')}</p>` : '<p class="mute">Он цагийн шугам, өөрийн санах арга, асуултууд…</p>'}
   <textarea id="nt" placeholder="Жишээ нь: Шалтгаан → үйл явдал → үр дагавар…">${esc(S.notes[k] || '')}</textarea>
   <p class="mute">Автоматаар хадгалагдана. Тестийн тайлбарыг «📒 Тэмдэглэлд хадгалах» товчоор энд нэмж болно.</p></div>
   <div class="card"><h2>💾 Нөөцлөх</h2><p class="mute">Бүх явц, тэмдэглэл энэ төхөөрөмжид хадгалагддаг. Утсаа солих бол нөөц файлаа татаж аваад шинэ утсандаа оруулна уу.</p>
   <button class="btn ghost" onclick="exportData()">⬇ Нөөц файл татах</button>
   <label class="btn ghost" style="cursor:pointer">⬆ Нөөцөөс сэргээх<input type="file" accept=".json" class="hide" onchange="importData(this)"></label></div>`;
  $('#nt').oninput = e => { S.notes[k] = e.target.value; save(); };
}
function exportData() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `${CFG.id}-noots-${today()}.json`; a.click(); }
function importData(inp) {
  const f = inp.files[0]; if (!f) return;
  f.text().then(t => { const d = JSON.parse(t); if (!d.ans) throw 0; S = Object.assign(blank(), d); save(); toast('✅ Сэргээлээ'); go('home'); }).catch(() => toast('Файл буруу байна'));
}

// ── СУРАХ: хураангуй, он цагийн хэлхээс, харьцуулалт, тэмдэглэл ──
let learnTab = 'sum', tlEra = 0;
const ERAS = [['Бүгд', 0, 99], ['Эртний үе', 1, 3], ['Эзэнт гүрэн', 4, 4], ['XIV–XVIII зуун', 5, 7], ['1911 оноос', 8, 10]];
function learnTopic(t) { selTopic = +t; learnTab = 'sum'; go('learn'); }
function learnView() {
  hdr();
  const tabs = [['sum', '📄 Хураангуй'], ['tl', '🕰 Он цаг'], ['cmp', '⚖️ Харьцуулалт'], ['notes', '📒 Тэмдэглэл']].filter(x => x[0] !== 'tl' || TIMELINE.length);
  const head = `<div class="chips" style="margin-bottom:10px">${tabs.map(([k, n]) => `<button class="chip ${learnTab === k ? 'on' : ''}" onclick="learnTab='${k}';learnView()">${n}</button>`).join('')}</div>`;
  if (learnTab === 'notes') { notesView(head); return; }
  app.innerHTML = head + ({ sum: summaryHtml, tl: timelineHtml, cmp: compareHtml })[learnTab]();
  window.scrollTo(0, 0);
}
function topicChips(onclick) {
  return `<div class="chips">${TOPICS.map(x => `<button class="chip ${selTopic === x.id ? 'on' : ''}" onclick="${onclick}(${x.id})">${x.id}</button>`).join('')}</div>`;
}
function selSum(t) { selTopic = t; learnView(); }
function summaryHtml() {
  if (!selTopic) selTopic = 4;
  const t = TOPICS[selTopic - 1], s = SUMMARY[selTopic], a = topicAcc(t.id);
  return `<div class="card">${topicChips('selSum')}
   <h2 style="margin-top:10px">${t.id}. ${t.name}</h2>
   <p><span class="tag lv">Шалгалтад ${t.pct}% · ${t.n} даалгавар</span><span class="tag">Таны гүйцэтгэл: ${a.p === null ? '—' : a.p + '%'}</span></p>
   <p>${s.o}</p>
   <p class="mute">Номын хуудас: ${t.books.map(b => bookLink(b)).join(' · ')}</p></div>
  <div class="card"><h2>🔑 Түлхүүр үг</h2>
   <table class="tbl">${s.k.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join('')}</table></div>
  <div class="card"><h2>🔗 Шалтгаан → Үйл явдал → Үр дагавар</h2>
   ${s.c.map(([c, e, r]) => `<div class="chain"><div><small>Шалтгаан</small>${esc(c)}</div><span>→</span><div class="ev"><small>Үйл явдал</small>${esc(e)}</div><span>→</span><div><small>Үр дагавар</small>${esc(r)}</div></div>`).join('')}
   <p class="mute">Задлан шинжлэх асуулт ихэвчлэн энэ гинжний аль нэг холбоосыг асуудаг. Дунд талын үйл явдлыг хараад шалтгаан, үр дагаврыг нь өөрөө хэлж үзээрэй.</p></div>
  <div class="card"><h2>📅 Гол он</h2><div class="chips">${s.d.map(d => `<span class="chip">${esc(d)}</span>`).join('')}</div>
   <h3>👤 Гол хүмүүс, газар</h3><div class="chips">${s.p.map(d => `<span class="chip">${esc(d)}</span>`).join('')}</div></div>
  <button class="btn gold" onclick="startTopic(${t.id})">📝 Энэ сэдвээр тест ажиллах</button>
  ${TIMELINE.length ? '' : '<!--'}<button class="btn ghost" onclick="tlEra=${ERAS.findIndex(e => t.id >= e[1] && t.id <= e[2] && e[1])};learnTab='tl';learnView()">🕰 Энэ үеийн он цагийн хэлхээс</button>${TIMELINE.length ? '' : '-->'}`;
}
function timelineHtml() {
  const [, lo, hi] = ERAS[tlEra];
  const rows = TIMELINE.filter(r => r[3] >= lo && r[3] <= hi);
  return `<div class="card"><h2>🕰 Монгол ба дэлхий — зэрэгцсэн он цаг</h2>
   <p class="mute">Нэг үед Монголд болон дэлхийд юу болж байсныг зэрэгцүүлэн харна. Шалгалтад «аль нь эрт болсон», «тухайн үед аль улсад юу болж байв» гэсэн асуулт гардаг.</p>
   <div class="chips">${ERAS.map((e, i) => `<button class="chip ${tlEra === i ? 'on' : ''}" onclick="tlEra=${i};learnView()">${e[0]}</button>`).join('')}</div></div>
   <div class="tl">${rows.map(r => `<div class="tlr"><div class="tly">${esc(r[0])}</div><div class="tlm"><small>🇲🇳 Монгол</small>${esc(r[1])}</div><div class="tlw"><small>🌍 Дэлхий</small>${esc(r[2])}</div></div>`).join('')}</div>
   <button class="btn gold" onclick="startTimeline()">🕰 Он цагийн зэрэгцүүлэлтийн тест (10)</button>`;
}
function compareHtml() {
  return COMPARE.map(c => `<div class="card"><h2>${esc(c.title)}</h2><div class="tscroll"><table class="tbl cmp"><tr>${c.cols.map(h => `<th>${esc(h)}</th>`).join('')}</tr>
   ${c.rows.map(r => `<tr>${r.map((v, i) => i ? `<td>${esc(v)}</td>` : `<td><b>${esc(v)}</b></td>`).join('')}</tr>`).join('')}</table></div>
   <button class="btn sm ghost" onclick="learnTopic(${c.t})">${c.t}-р сэдвийн хураангуй →</button></div>`).join('')
   + `<p class="mute">Хүснэгтийг хажуу тийш гүйлгэж харна. Харьцуулах даалгаварт мөр биш, багана тус бүрээр (жишээ нь «мөхсөн шалтгаан») ялгааг нь хайгаарай.</p>`;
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
    ${[1, 2, 3, 4].map(l => { const p = levelAcc(l); return `<div style="margin:8px 0"><div class="top"><span>${LEVELS[l]} ${CFG.levelPct ? `<span class="tag">${CFG.levelPct[l - 1]}%</span>` : ''}</span><span>${p === null ? '—' : p + '%'}</span></div><div class="bar"><i class="${col(p)}" style="width:${p || 0}%"></i></div></div>`; }).join('')}</div>
   ${weak.length ? `<div class="card"><h2>🎯 Дараагийн алхам</h2><p>Хамгийн сул сэдвүүд: ${weak.map(w => `<b>${w.t.id}. ${w.t.name.split('(')[0]}</b> (${w.a.p}%)`).join(', ')}.</p><p class="mute">Эдгээрийн номын хуудсыг уншаад сэдвийн тестийг дахин ажилла.</p>${weak.map(w => `<button class="btn sm" onclick="startTopic(${w.t.id})">${w.t.id}-р сэдэв давтах</button>`).join('')}</div>` : ''}
   <button class="btn ghost" onclick="if(confirm('Бүх явцыг устгах уу? Буцаах боломжгүй.')){S=blank();save();go('home')}">Явцыг тэглэх</button>`;
}

// ── эхлүүлэх ──
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => { syncLite(); checkReminder(); }).catch(() => {});
go(new URLSearchParams(location.search).get('v') || 'home');
