/* ---------- new look: navigation, the mouth map, home, cases, one case ---------- */
const ico = (cls, d) => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  back: ico('', '<path d="M9 5l7 7-7 7"/>'), go: ico('go', '<path d="M15 6l-6 6 6 6"/>'),
  call: ico('', '<path d="M6 3h3l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>'),
  chat: ico('', '<path d="M4 20l1.300-4A8 8 0 1 1 8 18.700z"/><path d="M9 10.500h6M9 13.500h4"/>'),
  edit: ico('', '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>'), card: ico('', '<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4"/>'),
  bin: ico('', '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'), check: ico('tick', '<path pathLength="1" d="M5 12.500l4.500 4.500L19 7.500"/>'), cross: ico('tick', '<path pathLength="1" d="M7 7l10 10M17 7L7 17"/>')
};
const vib = n => { try { navigator.vibrate?.(n); } catch (_) {} };
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- home ---------- */
let agendaTab = '', agendaPicked = false;
const status = (c, t) => t.done.crown ? 'done' : dueItems({ ...c, implants: t.implants }).some(d => d.date < today()) ? 'late' : 'on';
function renderHome(late, tod, soon) {
  const now = today(), lots = { late, today: tod, soon }, sum = { on: 0, late: 0, done: 0 }, h = new Date().getHours();
  state.cases.forEach(c => tracksOf(c).forEach(t => { sum[status(c, t)] += t.implants.length; }));
  const all = sum.on + sum.late + sum.done;
  $('greet').textContent = (h > 3 && h < 12 ? 'صباح الخير' : 'مساء الخير') + ' يا دكتور';
  $('todayText').textContent = `${DAYS[dow(now)]}، ${longDate(now)}`;
  $('totals').innerHTML = `<div class="two"><button type="button" data-act="stat" data-f="all"><b class="num">${state.cases.length}</b><span>حالة</span></button><button type="button" data-act="stat" data-f="all"><b class="num">${all}</b><span>زرعة</span></button></div>
    ${all ? `<div class="bar" aria-hidden="true">${['done', 'on', 'late'].filter(k => sum[k]).map(k => `<i class="${k}" style="flex-grow:${sum[k]}"></i>`).join('')}</div><p class="split">${[['done', 'مكتملة'], ['on', 'شغالة'], ['late', 'متأخرة']].map(([k, t]) => `<span><i class="${k}"></i>${sum[k]} ${t}</span>`).join('')}</p>` : ''}`;
  if (!agendaTab || (!lots[agendaTab].length && !agendaPicked)) agendaTab = late.length ? 'late' : tod.length ? 'today' : 'soon';
  const names = { late: 'متأخر', today: 'النهارده', soon: 'الأسبوع الجاي' }, none = { late: 'مفيش حاجة متأخرة، عاش!', today: 'مفيش متابعات النهارده.', soon: 'مفيش متابعات الأسبوع ده.' }, keys = Object.keys(names);
  $('agendaTabs').style.setProperty('--at', keys.indexOf(agendaTab));
  if (!$('agendaTabs').firstChild) $('agendaTabs').innerHTML = `<i class="slide"></i>${keys.map(k => `<button type="button" data-act="agenda" data-k="${k}" class="${k}">${names[k]}<b></b></button>`).join('')}`; // kept, so the slider can glide
  $('agendaTabs').querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.k === agendaTab); b.lastChild.textContent = lots[b.dataset.k].length; });
  $('agendaCols').innerHTML = lots[agendaTab].map((d, i) => `<div class="swipe" style="--i:${Math.min(i, 8)}"><div class="under">${I.check}<span>تم</span></div><div class="due ${agendaTab}" data-swipe><button type="button" class="who" data-act="goto" data-id="${esc(d.c.id)}"><span class="mini">${palmer(d.t.implants[0])}</span><span class="txt"><strong>${esc(d.c.patientName)}</strong><span>${d.s.label}، ${agendaTab === 'today' ? esc(d.c.clinicName) : relDay(d.date)}</span></span></button>
    <button type="button" class="tickbtn" data-act="step" data-id="${esc(d.c.id)}" data-track="${esc(d.t.id)}" data-step="${d.s.key}" aria-label="تم: ${d.s.label}، ${esc(d.c.patientName)}">${I.check}</button></div></div>`).join('') || `<p class="none">${none[agendaTab]}</p>`;
  const cs = state.cases, stat = (n, t, f) => `<button type="button" data-act="stat" data-f="${f}"><b class="num" data-n="${n}">${n}</b><span>${t}</span></button>`;
  $('kpis').innerHTML = stat(cs.filter(isComplete).length, 'حالات مكتملة', 'done') + stat(cs.filter(c => FILTERS.abut(c)).length, 'Abutment بره', 'abut') + stat(cs.filter(hasFailure).length, 'فشل / إعادة', 'fail');
}
function countUp() {
  if (calm()) return;
  document.querySelectorAll('#homeView .num').forEach(el => {
    const to = +el.textContent, t0 = performance.now();
    if (!to) return;
    const f = t => { const p = Math.min(1, (t - t0) / 650); el.textContent = Math.round(to * (1 - (1 - p) ** 3)); if (p < 1 && el.isConnected) requestAnimationFrame(f); };
    el.textContent = 0; requestAnimationFrame(f);
  });
}

/* ---------- cases ---------- */
function nextOf(c) {
  const ts = tracksOf(c), now = today();
  if (isComplete(c)) return { cls: 'done', text: 'الحالة مكتملة' };
  const d = dueItems(c).sort((a, b) => a.date < b.date ? -1 : 1)[0];
  if (!d) return { cls: '', text: ts.some(waiting) ? 'مستنية ميعاد إعادة الزراعة' : 'مفيش مواعيد متسجلة' };
  return { cls: d.date < now ? 'late' : d.date === now ? 'today' : '', text: `${d.s.label}، ${relDay(d.date)}` };
}
/* The dial: seven parts, one per step, filled up to where the case stands, with the days to the next step inside. */
const RING = 'pathLength="70" cx="50" cy="50" r="44"';
function dialHTML(c) {
  const ts = tracksOf(c), n = STEPS.filter(k => ts.every(t => t.done.crown || t.done[k.key])).length, d = dueItems(c).sort((a, b) => a.date < b.date ? -1 : 1)[0];
  const days = d ? Math.round((parseISO(d.date) - parseISO(today())) / 864e5) : 0;
  const mid = isComplete(c) ? I.check : !d ? '<span class="w">بلا ميعاد</span>' : days === 0 ? '<span class="w">النهارده</span>' : days === 1 ? '<span class="w">بكرة</span>' : `<span><b>${Math.abs(days)}</b>${days < 0 ? 'تأخير' : Math.abs(days) < 11 ? 'أيام' : 'يوم'}</span>`;
  return `<span class="dial"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="t" ${RING} stroke-dasharray="8.2 1.8"/>${n ? `<circle class="p" ${RING} stroke-dasharray="${'8.2 1.8 '.repeat(n - 1)}8.2 99"/>` : ''}</svg>${mid}</span>`;
}
function rowHTML(c, i) {
  const nx = nextOf(c), top = c.implants.reduce((a, b) => b.num > a.num ? b : a, c.implants[0]);
  return `<button type="button" class="case ${nx.cls}" id="case-${esc(c.id)}" data-act="goto" data-id="${esc(c.id)}" style="--i:${Math.min(i, 9)}"><span class="cap"><span class="ltr">${c.implants.map(x => '#' + x.num).join(' ')}</span>${top ? palmer(top) : ''}</span>
    ${dialHTML(c)}<span class="nm"><strong>${esc(c.patientName)}</strong><span class="nx">${nx.text.split('، ')[0]}${hasFailure(c) ? '، فشل / إعادة' : ''}</span><span class="nx">${esc(c.clinicName || '')}</span></span></button>`;
}

/* ---------- one case ---------- */
let openId = null, justNow = null;
function detailHTML(c) {
  const ts = tracksOf(c), tel = telOf(c.patientPhone), wa = waOf(c.patientPhone), now = today(), id = esc(c.id);
  return `<header class="case-hero" id="openFace"><div class="case-bar"><button type="button" class="round" data-act="case-close" aria-label="رجوع">${I.back}</button><span class="txt"></span>
    ${tel ? `<a class="round" href="tel:${esc(tel)}" aria-label="اتصال">${I.call}</a>` : ''}${wa ? `<a class="round" href="${esc(wa)}" target="_blank" rel="noopener noreferrer" aria-label="واتساب">${I.chat}</a>` : ''}</div><div class="who2 ${nextOf(c).cls}">${dialHTML(c)}<div class="txt"><h2>${esc(c.patientName)}</h2><p>${nextOf(c).text}</p><p>${esc(c.clinicName || '')}</p></div></div></header>
  <div class="case-body">${ts.map(t => {
    const nx = STEPS.find(s => !t.done[s.key] && t.timeline[s.key]);
    return `<section class="group">${t.implants.map(i => { const loc = i.abutmentLocation, when = timingOf(c, i); return `<div class="implant">${palmer(i)}<div class="txt"><b><span class="ltr">#${i.num}</span> <span class="ltr">${esc(i.system || '-')} ${esc(sizeText(i))}</span></b>
      <span class="tags">${when ? `<span class="tag ltr">${TIMING[when]}</span>` : ''}<span class="tag ${loc === 'في العيادة' ? 'ok' : loc === 'لم يصل' ? 'rose' : 'gold'}">Abutment ${esc(loc)}</span></span>${noteOf(c, i) ? `<p class="inote">${esc(noteOf(c, i))}</p>` : ''}</div>
      <button type="button" class="link rose" data-act="fail" data-id="${id}" data-num="${i.num}">تسجيل فشل</button></div>`; }).join('')}
    ${waiting(t) ? '<p class="none">مستنية ميعاد إعادة الزراعة.</p>' : ''}
    <ol class="line">${STEPS.map((s, n) => {
      const d = t.timeline[s.key], done = t.done[s.key], st = done === 'bad' ? 'bad' : done ? 'done' : t.done.crown || !d ? '' : d < now ? 'late' : d === now ? 'today' : '';
      const just = justNow === `${c.id}|${t.id}|${s.key}` ? 'just' : '';
      return `<li><button type="button" class="step ${st} ${just} ${s === nx && !t.done.crown ? 'next' : ''}" style="--i:${n}" data-act="step" data-id="${id}" data-track="${esc(t.id)}" data-step="${s.key}" aria-label="${s.label}، ${longDate(d)}، ${markWord(done)}"><span class="dot">${done === 'bad' ? I.cross : I.check}</span><span class="txt"><b>${s.label}</b><span>${d ? longDate(d) : 'من غير تاريخ'}</span></span><span class="rel">${done ? markWord(done) : d && !t.done.crown ? relDay(d) : ''}</span></button></li>`;
    }).join('')}</ol>
    ${t.implants.some(i => i.failures.length) ? `<div class="fails">${t.implants.flatMap(i => i.failures.map((f, n) => failureLine(f, n + 1, timingOf(c, i, n)))).join('')}</div>` : ''}</section>`;
  }).join('')}
  ${c.legacyFailure ? `<div class="fails">${failureLine(c.legacyFailure, '')}<div>الفشل ده جاي من النسخة القديمة. حصل في أنهي زرعة؟</div><div class="chips">${c.implants.map(i => `<button type="button" class="btn sm" data-act="assign" data-id="${id}" data-num="${i.num}">#${i.num}</button>`).join('')}</div></div>` : ''}
  ${c.notes ? `<p class="inote">${c.implants.length > 1 ? 'على الحالة كلها: ' : ''}${esc(c.notes)}</p>` : ''}</div>
  <footer class="case-tools"><button type="button" data-act="edit" data-id="${id}">${I.edit}تعديل</button><button type="button" data-act="card" data-id="${id}">${I.card}الكارت</button><button type="button" class="rose" data-act="del" data-id="${id}">${I.bin}حذف</button></footer>`;
}
function renderDetail() {
  const c = findCase(state, openId), box = $('caseView');
  if (!c) { closeCaseView(); return; }
  const top = box.querySelector('.case-body')?.scrollTop || 0;
  box.innerHTML = `<div class="sheet">${detailHTML(c)}</div>`; box.append(pal.el);
  box.querySelector('.case-body').scrollTop = top;
  justNow = null;
}
/* The card turns over: its face swings away towards the middle of the screen, and the open case swings in as its
   back. Closing turns it over again. The two are swapped edge-on, so their different shapes never show. */
let moving = false;
const EASE = 'cubic-bezier(.22,1,.28,1)';
const rowOf = id => { const e = !$('casesView').hidden && $('case-' + id); if (!e) return null; const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight ? e : null; };
async function flip(row, open, pulled = 0) {
  const sheet = $('caseView').querySelector('.sheet');
  sheet.style.transform = '';
  const a = row.getBoundingClientRect(), b = sheet.getBoundingClientRect(), dx = (b.left + b.width / 2 - a.left - a.width / 2) / 2, dy = (b.top + b.height / 2 - a.top - a.height / 2) / 2, turn = dx > 0 ? 1 : -1;
  const at = (x, y, deg, size) => ({ transform: `translate(${x}px,${y}px) perspective(1100px) rotateY(${deg}deg) scale(${size})` }), run = [];
  const go = (el, frames, o) => { const x = el.animate(open ? frames : frames.reverse(), { fill: 'both', ...o }); run.push(x); return x.finished.catch(() => {}); };
  const front = () => go(row, [at(0, 0, 0, 1), at(dx, dy, turn * 90, 1.45)], { duration: open ? 210 : 300, easing: open ? 'cubic-bezier(.5,0,.9,.6)' : EASE });
  const back = () => go(sheet, [at(-dx, -dy, turn * -90, .62), at(0, open ? 0 : pulled, 0, 1)], { duration: open ? 440 : 190, easing: open ? EASE : 'cubic-bezier(.5,0,.9,.6)' });
  row.classList.add('turning');
  [...document.querySelectorAll('#cases .case')].filter(e => e !== row && (r => r.bottom > 0 && r.top < innerHeight)(e.getBoundingClientRect())).forEach(e => go(e, [{ opacity: 1, transform: 'none' }, { opacity: .25, transform: 'scale(.93)' }], { duration: open ? 260 : 420, easing: 'ease-out' }));
  if (open) { sheet.style.visibility = 'hidden'; await front(); sheet.style.visibility = ''; row.style.visibility = 'hidden'; await back(); }
  else { row.style.visibility = 'hidden'; await back(); sheet.style.visibility = 'hidden'; row.style.visibility = ''; await front(); }
  return () => { run.forEach(x => x.cancel()); row.style.visibility = ''; row.classList.remove('turning'); };
}
async function openCaseView(id) {
  const box = $('caseView');
  if (moving || !findCase(state, id)) return;
  const row = !box.open && !calm() && rowOf(id);
  openId = id; renderDetail(); if (!box.open) box.showModal();
  box.classList.add('enter'); setTimeout(() => box.classList.remove('enter'), 1000);
  if (row) { moving = true; try { (await flip(row, true))(); } finally { moving = false; } }
  else if (!calm()) box.animate([{ opacity: 0, transform: 'translateY(80px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: EASE });
}
async function closeCaseView(pulled) {
  const box = $('caseView');
  if (moving) return;
  if (!box.open) { openId = null; return; }
  const row = !calm() && findCase(state, openId) && rowOf(openId);
  moving = true;
  try {
    if (row) { const tidy = await flip(row, false, +pulled || 0); openId = null; box.close(); tidy(); }
    else { if (!calm()) await box.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(60px)' }], { duration: 200, easing: 'ease-in' }).finished.catch(() => {}); openId = null; box.close(); }
  } finally { moving = false; }
}
// Pull the open card down to put it back.
$('caseView').addEventListener('pointerdown', e => {
  const f = e.target.closest('#openFace');
  if (!f || e.button || moving || e.target.closest('button,a')) return;
  drag({ currentTarget: f, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId }, { axis: 'y', move: d => { f.parentElement.style.transform = `translateY(${Math.max(0, d) * .8}px)`; },
    end: (d, v) => { if (d > 80 || v > .6) closeCaseView(Math.max(0, d) * .8); else spring(f.parentElement, 'none'); } });
});
// On a computer the case is a window in the middle: a click outside closes it.
$('caseView').addEventListener('mousedown', e => { if (e.target === $('caseView')) closeCaseView(); });
$('caseView').addEventListener('cancel', e => { if (e.target === $('caseView')) { e.preventDefault(); closeCaseView(); } });
$('caseView').addEventListener('close', () => { openId = null; document.body.append(pal.el); $('caseView').innerHTML = ''; palStart(); });

/* ---------- moving between screens ---------- */
const SCREENS = { home: 'homeView', cases: 'casesView', calendar: 'calView', settings: 'setView' }, tops = {};
let view = 'home';
function setView(v) {
  const keys = Object.keys(SCREENS), same = v === view, dir = Math.sign(keys.indexOf(v) - keys.indexOf(view));
  if (same) { scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); return render(); }
  tops[view] = scrollY; view = v;
  if (v === 'settings') { clinicEdit = null; renderSettings(); }
  render(); showScreen();
  const el = $(SCREENS[v]);
  scrollTo(0, v === 'cases' ? tops[v] || 0 : 0);
  if (v === 'home') countUp();
  el.classList.add('enter'); clearTimeout(setView.t); setView.t = setTimeout(() => el.classList.remove('enter'), 900);
  if (!calm()) el.animate([{ opacity: 0, transform: `translateX(${-dir * 36}px)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.16,1,.3,1)' });
}
function showScreen() {
  const keys = Object.keys(SCREENS);
  keys.forEach(k => { $(SCREENS[k]).hidden = k !== view; });
  document.querySelectorAll('#nav [data-view]').forEach(b => b.dataset.view === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const slot = { home: 0, cases: 1, calendar: 3, settings: 4 }[view];
  $('nav').style.setProperty('--at', slot);
  document.body.dataset.view = view;
}
const adding = on => { document.body.classList.toggle('adding', on); $('fab').setAttribute('aria-expanded', on); $('addMenu').inert = !on; };
const uiActs = {
  view: d => { adding(false); setView(d.view); },
  add: () => { vib(8); adding(!document.body.classList.contains('adding')); },
  'add-close': () => adding(false),
  goto: d => openCaseView(d.id), 'case-close': () => closeCaseView(),
  agenda: d => { agendaTab = d.k; agendaPicked = true; vib(5); render(); $('agendaCols').classList.add('enter'); setTimeout(() => $('agendaCols').classList.remove('enter'), 700); },
  stat: d => { filter = d.f; $('clinicFilter').value = ''; $('search').value = ''; setView('cases'); },
  pane: d => setPane(+d.n), 'pane-by': d => setPane(pane + +d.by)
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') adding(false);
  const g = (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('g[role=button]');
  if (g) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});

/* ---------- the case form, one part at a time ---------- */
let pane = 0;
function setPane(n, quiet) {
  const old = pane; pane = Math.max(0, Math.min(2, n));
  document.querySelectorAll('.pane').forEach((p, i) => { p.hidden = i !== pane; });
  document.querySelectorAll('[data-act=pane]').forEach((b, i) => { b.setAttribute('aria-current', i === pane ? 'step' : 'false'); b.classList.toggle('past', i < pane); });
  $('paneBack').hidden = !pane; $('paneNext').hidden = pane === 2; $('caseSave').hidden = !editId && pane !== 2;
  $('caseForm').querySelector('.d-body').scrollTop = 0;
  if (!quiet && pane !== old && !calm()) document.querySelectorAll('.pane')[pane].animate([{ opacity: 0, transform: `translateX(${old < pane ? -32 : 32}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.16,1,.3,1)' });
}
// Runs before saveCase, so a missing answer is shown on its own part.
$('caseForm').addEventListener('submit', () => { if (!$('patientName').value.trim() || !$('clinicName').value.trim()) setPane(0); else if (!draft.length) setPane(1); });

/* ---------- gestures ---------- */
function drag(e, { axis, start = 8, move, end }) {
  const x0 = e.clientX, y0 = e.clientY, t0 = performance.now(), el = e.currentTarget;
  let on = false, frame = 0, d = 0;
  const mv = m => {
    const dx = m.clientX - x0, dy = m.clientY - y0, a = axis === 'x' ? dx : dy, o = axis === 'x' ? dy : dx;
    if (!on) { if (Math.abs(o) > start && Math.abs(o) > Math.abs(a)) return stop(); if (Math.abs(a) < start) return; on = true; try { el.setPointerCapture(e.pointerId); } catch (_) {} }
    d = a; if (!frame) frame = requestAnimationFrame(() => { frame = 0; move(d); });
  };
  const stop = u => {
    el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', stop); el.removeEventListener('pointercancel', stop); cancelAnimationFrame(frame);
    if (!on) return;
    const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60);
    end(u?.type === 'pointercancel' ? 0 : d, d / Math.max(1, performance.now() - t0));
  };
  el.addEventListener('pointermove', mv); el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
}
const spring = (el, to, ms = 320) => { el.style.transition = `transform ${ms}ms cubic-bezier(.2,1,.3,1)`; el.style.transform = to; setTimeout(() => { el.style.transition = ''; if (to === 'none') el.style.transform = ''; }, ms); };
// Swipe a follow-up sideways to mark it done.
$('agendaCols').addEventListener('pointerdown', e => {
  const row = e.target.closest('[data-swipe]');
  if (!row || e.button) return;
  drag({ currentTarget: row, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId }, { axis: 'x',
    move: d => { row.style.transform = `translateX(${d}px)`; row.parentElement.classList.toggle('ready', Math.abs(d) > row.offsetWidth * .32); },
    end: (d, v) => {
      if (Math.abs(d) < row.offsetWidth * .32 && Math.abs(v) < .7) { row.parentElement.classList.remove('ready'); return spring(row, 'none'); }
      vib(12); spring(row, `translateX(${Math.sign(d) * 110}%)`, 200);
      setTimeout(() => acts.step(row.querySelector('[data-act=step]').dataset), 190);
    } });
});
// Pull a sheet down by its head to close it.
document.querySelectorAll('dialog:not(.page) .d-head').forEach(h => h.addEventListener('pointerdown', e => {
  if (e.target.closest('button') || innerWidth > 640) return;
  const dlg = h.closest('dialog');
  drag(e, { axis: 'y', move: d => { dlg.style.transform = `translateY(${Math.max(0, d)}px)`; }, end: async (d, v) => {
    if (d < 110 && v < .6) return spring(dlg, 'none');
    dlg.style.transform = '';
    const f = forms[dlg.id]; f ? f.tryClose() : dlg.close();
  } });
}));
// Swipe the month.
$('calView').addEventListener('pointerdown', e => {
  const g = e.target.closest('.days');
  if (!g || e.button) return;
  drag({ currentTarget: g, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId }, { axis: 'x', move: d => { g.style.transform = `translateX(${d * .6}px)`; },
    end: (d, v) => { if (Math.abs(d) < 60 && Math.abs(v) < .5) return spring(g, 'none'); acts['cal-move']({ by: d > 0 ? 1 : -1 }); } });
});
