// ── СУРАХ: хураангуй, он цагийн хэлхээс, харьцуулалт, тэмдэглэл ──
let learnTab = 'sum', tlEra = 0;
const ERAS = [['Бүгд', 0, 99], ['Эртний үе', 1, 3], ['Эзэнт гүрэн', 4, 4], ['XIV–XVIII зуун', 5, 7], ['1911 оноос', 8, 10]];
function learnTopic(t) { selTopic = +t; learnTab = 'sum'; go('learn'); }
function learnView() {
  hdr();
  const tabs = [['sum', '📄 Хураангуй'], ['tl', '🕰 Он цаг'], ['cmp', '⚖️ Харьцуулалт'], ['notes', '📒 Тэмдэглэл']];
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
  <button class="btn ghost" onclick="tlEra=${ERAS.findIndex(e => t.id >= e[1] && t.id <= e[2] && e[1])};learnTab='tl';learnView()">🕰 Энэ үеийн он цагийн хэлхээс</button>`;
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
