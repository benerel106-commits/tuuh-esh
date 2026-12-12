function testMenu() {
  hdr();
  const nm = Q.filter(q => q.m).length;
  app.innerHTML = `<div class="card"><h2>Тестийн төрөл</h2>
    <button class="btn gold" onclick="startDaily()">✨ Ухаалаг холимог (сул сэдэв + алдаа)</button>
    <button class="btn" onclick="startMock()">⏱ Шалгалтын загвар (1-р хэсэг + 2-р хэсгийн харгалзуулах)</button>
    <button class="btn ghost" onclick="startMistakes()">🔁 Алдааны давталт (${mistakeIds().length})</button>
    <button class="btn ghost" onclick="startMatch()">🧩 Харгалзуулах даалгавар — 2-р хэсэг (${nm})</button>
    <button class="btn ghost" onclick="startTimeline()">🕰 Он цагийн зэрэгцүүлэлт: Монгол ба дэлхий</button>
    <button class="btn ghost" onclick="startHard()">🎯 Хэрэглэх, задлан шинжлэх түвшин (20)</button>
    <button class="btn ghost" onclick="startAll()">🎲 Санамсаргүй 20 асуулт</button>
    <p class="mute">Нийт ${Q.length} асуулт + ${TLQ.length} он цагийн асуулт.</p></div>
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
    perm: ids.map(id => QMAP[id].m ? shuffle([0, 1, 2, 3, 4, 5]) : shuffle([0, 1, 2, 3, 4])) };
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
  const extra = [shuffle(TLQ.map(q => q.id))[0]];
  const m = Q.filter(q => q.m && !mist.includes(q.id)); if (m.length) extra.push(shuffle(m)[0].id);
  begin('daily', [...shuffle([...mist, ...rest, extra[0]]), ...extra.slice(1)], 'Өнөөдрийн даалгавар');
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
       ${q.L.map((l, i) => `<div class="mrow" id="mr${i}"><div class="ml"><b>${'abcdef'[i]}.</b> ${esc(l)}</div>
         <select id="ms${i}"><option value="">— сонгох —</option>${perm.map((k, j) => `<option value="${k}">${j + 1}. ${esc(q.R[k])}</option>`).join('')}</select></div>`).join('')}
       <button class="btn" id="mchk" onclick="answerMatch()">Шалгах</button>`
    : perm.map((k, j) => `<button class="opt" id="o${j}" onclick="answer(${j})"><b>${L[j]}</b><span>${esc(q.o[k])}</span></button>`).join('');
  app.innerHTML = `<div class="card">
   <div class="top"><span>${esc(sess.title)} · ${sess.i + 1}/${n}</span><span id="tmr" class="timer"></span></div>
   <div class="prog"><i style="width:${100 * sess.i / n}%"></i></div>
   <span class="tag">${q.t}. ${TOPICS[q.t - 1].name.split('(')[0]}</span><span class="tag lv">${q.m ? 'Харгалзуулах · 6 оноо' : q.tl !== undefined ? 'Он цагийн зэрэгцүүлэлт' : LEVELS[q.lv]}</span>${S.mist[q.id] ? '<span class="tag" style="background:var(--badbg);color:var(--bad)">өмнө алдсан</span>' : ''}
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
  const note = record(q, good / 6);
  sess.res.push({ id: q.id, ok: good === 6, good });
  afterHtml(q, good === 6 ? '6/6 — ' + pick(PRAISE) : `${good}/6 хос зөв (${good} оноо)`, note);
}
function next() { sess.i++; if (sess.i >= sess.ids.length) finish(); else { renderQ(); window.scrollTo(0, 0); } }
function finish() {
  if (!sess) return; if (sess.timer) clearInterval(sess.timer);
  const n = sess.res.length; if (!n) return go('test');
  const c = Math.round(sess.c * 10) / 10, p = Math.round(100 * sess.c / n), g = grade(p), byT = {};
  sess.res.forEach(r => { const t = QMAP[r.id].t; byT[t] = byT[t] || [0, 0]; byT[t][0]++; byT[t][1] += r.good !== undefined ? r.good / 6 : r.ok ? 1 : 0; });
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
     if (r.good !== undefined) return `<p style="font-size:14.5px"><b>${esc(q.q)}</b><br><span style="color:var(--bad)">${r.good}/6 хос зөв</span><br>${q.L.map((l, i) => `${esc(l)} → <span style="color:var(--ok)">${esc(q.R[i])}</span>`).join('<br>')}<br>${bookLink(q.r)}</p>`;
     return `<p style="font-size:14.5px"><b>${esc(q.q.split('\n')[0])}</b><br><span style="color:var(--bad)">Таны хариулт: ${L[r.kd]}. ${esc(r.o[r.k])}</span><br><span style="color:var(--ok)">Зөв: ${L[r.cd]}. ${esc(r.o[r.a])}</span><br>${bookLink(q.r)}</p>`; }).join('')}
   <button class="btn" onclick="startMistakes()">🔁 Одоо алдаагаа давтах</button></div>` : ''}
   <button class="btn ghost" onclick="go('test')">Тест рүү буцах</button>`;
  sess = null; hdr(); window.scrollTo(0, 0);
}
function clipNote(id) {
  const q = QMAP[id], k = 't' + q.t, b = BOOKS[q.r[0]];
  const head = q.m ? q.L.map((l, i) => `${l} → ${q.R[i]}`).join('; ') : q.o[q.a];
  S.notes[k] = (S.notes[k] ? S.notes[k] + '\n' : '') + `• ${head} — ${q.e} (${b.name}, х.${q.r[1]})`;
  save(); toast('📒 Тэмдэглэлд хадгаллаа');
}
