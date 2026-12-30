/* ---------- calendar ----------
   state.events: implant appointments and personal busy times. Free time = the day's shifts (state.week) minus both. */
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const WEEK = [6, 0, 1, 2, 3, 4, 5];
const dow = d => parseISO(d).getUTCDay();
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3);
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const clock = t => { const m = mins(t), h = Math.floor(m / 60); return `\u2067\u2066${h % 12 || 12}:${String(m % 60).padStart(2, '0')}\u2069 ${h < 12 ? 'ص' : 'م'}\u2069`; };
const span = (a, b) => `${clock(a)} لحد ${clock(b)}`;
const lengthText = m => m < 60 ? `${m} دقيقة` : `${{ 60: 'ساعة', 120: 'ساعتين' }[m - m % 60] || `${Math.floor(m / 60)} ساعات`}${m % 60 === 30 ? ' ونص' : m % 60 ? ` و${m % 60} دقيقة` : ''}`;
const monthFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric', timeZone: 'UTC' });
let view = 'cases', calDay = today(), calMonth = today().slice(0, 7);

const occurs = (e, d) => !e.skip.includes(d) && (e.date === d || (e.repeat && d > e.date && dow(d) === dow(e.date) && (!e.until || d <= e.until)));
const eventsOn = (d, except) => state.events.filter(e => e.id !== except && occurs(e, d)).sort((a, b) => (b.allDay - a.allDay) || (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
const isOff = d => !state.week[dow(d)].length;
function freeGaps(d, except) {
  const now = today(), ev = eventsOn(d, except), out = [];
  if (d < now || ev.some(e => e.allDay)) return [];
  const t = new Date(), soonest = d === now ? Math.ceil((t.getHours() * 60 + t.getMinutes()) / 15) * 15 : 0;
  state.week[dow(d)].forEach(({ from, to }) => {
    const end = mins(to);
    let at = Math.max(mins(from), soonest);
    ev.forEach(e => {
      if (mins(e.start) > at) out.push([at, Math.min(end, mins(e.start))]);
      at = Math.max(at, mins(e.end));
    });
    out.push([at, end]);
  });
  return out.filter(([a, b]) => b - a >= 15);
}
const slotsFor = (d, len, except) => freeGaps(d, except).flatMap(([a, b]) => { const r = []; for (let t = a; t + len <= b; t = t % 30 ? t + 30 - t % 30 : t + 30) r.push(hhmm(t)); return r; });
function nextFree(len) {
  for (let i = 0, d = today(); i < 90; i++, d = addDays(d, 1)) { const s = slotsFor(d, len); if (s.length) return { d, t: s[0] }; }
  return null;
}
const eventTitle = e => e.title || (e.kind === 'busy' ? 'مشغول' : 'ميعاد زراعة');

function renderCalendar() {
  const first = calMonth + '-01', lead = WEEK.indexOf(dow(first)), now = today();
  const count = new Date(Date.UTC(+calMonth.slice(0, 4), +calMonth.slice(5), 0)).getUTCDate();
  const due = {};
  state.cases.flatMap(dueItems).forEach(x => { (due[x.date] = due[x.date] || []).push(x); });
  let cells = '<span></span>'.repeat(lead);
  for (let n = 1; n <= count; n++) {
    const d = `${calMonth}-${String(n).padStart(2, '0')}`, ev = eventsOn(d), im = ev.filter(e => e.kind === 'implant'), bz = ev.length - im.length, fu = (due[d] || []).length;
    const full = d >= now && !isOff(d) && !freeGaps(d).length;
    cells += `<button type="button" class="cell ${d === now ? 'now' : ''} ${d < now ? 'past' : ''} ${isOff(d) ? 'off' : ''}" data-act="cal-day" data-day="${d}" aria-pressed="${d === calDay}" aria-label="${longDate(d)}، ${im.length} زراعة، ${bz} مشغول، ${fu} متابعة${full ? '، مفيش وقت متاح' : ''}">
      <b>${n}</b><span class="dots">${im.map(() => '<i class="im"></i>').slice(0, 4).join('')}${bz ? '<i class="bz"></i>' : ''}${fu ? '<i class="fu"></i>' : ''}</span>
      <span class="minis">${ev.slice(0, 2).map(e => `<span class="${e.kind}">${esc(eventTitle(e))}</span>`).join('')}${ev.length > 2 ? `<span>+${ev.length - 2}</span>` : ''}</span></button>`;
  }
  const ev = eventsOn(calDay), gaps = freeGaps(calDay), rows = [];
  ev.forEach(e => rows.push([e.allDay ? -1 : mins(e.start), `<div class="slot ${e.kind}"><button type="button" class="who" data-act="ev-edit" data-id="${esc(e.id)}" data-day="${calDay}"><span class="muted">${e.allDay ? 'اليوم كله' : span(e.start, e.end)}</span><strong>${esc(eventTitle(e))}</strong><span class="muted">${[e.kind === 'busy' ? (e.title ? 'مشغول' : '') : esc(e.clinicName), e.repeat ? 'كل أسبوع' : '', esc(e.notes)].filter(Boolean).join('، ')}</span></button>
    ${e.kind === 'implant' ? `<span class="chips">${waOf(e.phone) ? `<a class="btn sm" href="${esc(waOf(e.phone))}" target="_blank" rel="noopener noreferrer">واتساب</a>` : ''}${e.caseId && findCase(state, e.caseId) ? `<button type="button" class="btn sm" data-act="ev-open" data-id="${esc(e.caseId)}">افتح الحالة</button>` : `<button type="button" class="btn sm" data-act="ev-case" data-id="${esc(e.id)}">سجّلها كحالة</button>`}</span>` : ''}</div>`]));
  gaps.forEach(([a, b]) => rows.push([a, `<button type="button" class="slot free" data-act="ev-new" data-day="${calDay}" data-start="${hhmm(a)}"><span>متاح ${span(hhmm(a), hhmm(b))}</span><b>احجز</b></button>`]));
  rows.sort((x, y) => x[0] - y[0]);
  const why = calDay < now ? '' : isOff(calDay) ? 'ده يوم إجازتك.' : !gaps.length ? 'مفيش وقت متاح في اليوم ده.' : '';
  const nf = nextFree(60);
  $('calView').innerHTML = `<div class="cal">
    <section class="month" aria-label="الشهر"><div class="month-head"><button type="button" class="btn icon" data-act="cal-move" data-by="-1" aria-label="الشهر اللي فات"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button><h2>${monthFmt.format(parseISO(first))}</h2><button type="button" class="btn icon" data-act="cal-move" data-by="1" aria-label="الشهر الجاي"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button></div>
      <div class="grid7 names">${WEEK.map(k => `<span>${DAYS[k].replace('ال', '')}</span>`).join('')}</div><div class="grid7">${cells}</div>
      <div class="legend"><span><i class="im"></i>زراعة</span><span><i class="bz"></i>مشغول</span><span><i class="fu"></i>متابعة</span></div>
      <div class="chips cal-tools"><button type="button" class="btn sm" data-act="cal-today">النهارده</button>${nf ? `<button type="button" class="btn sm" data-act="cal-goto" data-day="${nf.d}">أقرب وقت متاح: ${nf.d === now ? 'النهارده' : `${DAYS[dow(nf.d)]} ${parseISO(nf.d).getUTCDate()}/${parseISO(nf.d).getUTCMonth() + 1}`} ${clock(nf.t)}</button>` : ''}<button type="button" class="btn sm" data-act="hours">ساعات الشغل</button></div></section>
    <section class="dayview" aria-label="مواعيد اليوم"><h2>${DAYS[dow(calDay)]}، ${longDate(calDay)}</h2>
      ${rows.map(r => r[1]).join('')}${why ? `<p class="muted">${why}</p>` : ''}${!rows.length && !why ? '<p class="muted">مفيش مواعيد في اليوم ده.</p>' : ''}
      <div class="chips"><button type="button" class="btn sm main" data-act="ev-new" data-day="${calDay}">ميعاد زراعة</button><button type="button" class="btn sm" data-act="ev-new" data-kind="busy" data-day="${calDay}">وقت مشغول</button></div>
      ${(due[calDay] || []).length ? `<h3>متابعات اليوم</h3>${due[calDay].map(x => `<div class="due"><button type="button" class="who" data-act="ev-open" data-id="${esc(x.c.id)}"><strong>${esc(x.c.patientName)}</strong><span class="muted">${x.s.label}، ${esc(x.c.clinicName)}</span></button></div>`).join('')}` : ''}</section></div>`;
}
function setView(v) {
  view = v;
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
  $('casesView').hidden = v !== 'cases'; $('calView').hidden = v !== 'calendar';
  $('fab').textContent = v === 'cases' ? 'حالة جديدة' : 'ميعاد جديد';
  $('fab').dataset.act = v === 'cases' ? 'new' : 'ev-new';
  render();
}
function gotoDay(d) { calDay = d; calMonth = d.slice(0, 7); renderCalendar(); }

/* ---------- appointment form ---------- */
let evId = null, evKind = 'implant', evDay = '', evOriginal = '';
const EV = ['evTitle', 'evPhone', 'evClinic', 'evDate', 'evStart', 'evLen', 'evEnd', 'evUntil', 'evNotes'];
guardForm('evDlg', () => JSON.stringify([evKind, $('evAll').checked, $('evRepeat').checked, ...EV.map(k => $(k).value)]));
function evShape() {
  const busy = evKind === 'busy', all = busy && $('evAll').checked;
  document.querySelectorAll('[data-evkind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.evkind === evKind));
  $('evTitleText').textContent = busy ? 'السبب (اختياري)' : 'اسم المريض';
  document.querySelectorAll('.ev-implant').forEach(e => { e.hidden = busy; });
  document.querySelectorAll('.ev-busy').forEach(e => { e.hidden = !busy; });
  $('evStartBox').hidden = all; $('evEndBox').hidden = !busy || all;
  $('evUntilBox').hidden = !busy || !$('evRepeat').checked;
  const len = +$('evLen').value, d = iso($('evDate').value), box = $('evSlots');
  box.hidden = busy;
  if (busy) return;
  const slots = d ? slotsFor(d, len, evId) : [];
  box.innerHTML = `<h3>المواعيد المتاحة${d ? ` يوم ${DAYS[dow(d)]}` : ''}</h3>` + (slots.length ? `<div class="chips">${slots.map(t => `<button type="button" class="pill" data-slot="${t}" aria-pressed="${t === $('evStart').value}">${clock(t)}</button>`).join('')}</div>`
    : `<p class="muted">${!d ? 'اختار التاريخ الأول.' : d < today() ? 'التاريخ ده فات.' : isOff(d) ? 'ده يوم إجازتك.' : `مفيش ${lengthText(len)} فاضية في اليوم ده.`}</p>`);
}
function openEvent(id, pre = {}) {
  const e = id ? state.events.find(x => x.id === id) : null;
  if (id && !e) return;
  evId = id || null; evOriginal = e ? JSON.stringify(e) : ''; evKind = e ? e.kind : pre.kind || 'implant'; evDay = pre.day || e?.date || today();
  $('evHead').textContent = e ? 'تعديل الميعاد' : 'ميعاد جديد';
  const names = clinicNames(), len = e && !e.allDay ? mins(e.end) - mins(e.start) : 60;
  if (e?.clinicName && !names.includes(e.clinicName)) names.push(e.clinicName);
  $('evClinic').innerHTML = `<option value="">اختار العيادة</option>${names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}`;
  $('evLen').innerHTML = [...new Set([30, 60, 90, 120, 150, 180, 240, len])].sort((a, b) => a - b).map(m => `<option value="${m}">${lengthText(m)}</option>`).join('');
  $('evLen').value = len;
  $('evTitle').value = e?.title || ''; $('evPhone').value = e?.phone || ''; $('evClinic').value = e?.clinicName || (names.length === 1 ? names[0] : '');
  $('evDate').value = e ? e.date : evDay;
  const start = e ? (e.allDay ? '' : e.start) : pre.start || slotsFor(evDay, 60)[0] || '';
  $('evStart').value = start; $('evEnd').value = e ? (e.allDay ? '' : e.end) : start && mins(start) < 1380 ? hhmm(mins(start) + 60) : '';
  $('evAll').checked = !!e?.allDay; $('evRepeat').checked = !!e?.repeat; $('evUntil').value = e?.until || ''; $('evNotes').value = e?.notes || '';
  $('evDelete').hidden = !e; $('evSkip').hidden = !(e?.repeat);
  $('evDelete').textContent = e?.repeat ? 'حذف كل الأسابيع' : 'حذف';
  $('evSeries').hidden = !(e?.repeat);
  evShape();
  forms.evDlg.open();
}
$('evForm').addEventListener('click', e => {
  const k = e.target.closest('[data-evkind]'), s = e.target.closest('[data-slot]');
  if (k) { evKind = k.dataset.evkind; if (evKind === 'busy' && $('evStart').value && !$('evEnd').value) $('evEnd').value = hhmm(Math.min(1439, mins($('evStart').value) + 60)); evShape(); }
  if (s) { $('evStart').value = s.dataset.slot; evShape(); }
});
$('evForm').addEventListener('change', evShape);
/* Dates to check a new time against: the day itself, or 12 weeks of a repeating one. */
function clash(ev) {
  const span2 = e => e.allDay ? [0, 1440] : [mins(e.start), mins(e.end)], [a, b] = span2(ev);
  const from = ev.repeat && ev.date < today() ? today() : ev.date;
  for (let i = 0; i < (ev.repeat ? 84 : 1); i++) {
    const d = addDays(from, i);
    if (!occurs(ev, d)) continue;
    const hit = eventsOn(d, ev.id).find(e => { const [x, y] = span2(e); return x < b && a < y; });
    if (hit) return { d, hit };
  }
  return null;
}
$('evForm').addEventListener('submit', async e => {
  e.preventDefault();
  const busy = evKind === 'busy', all = busy && $('evAll').checked, date = iso($('evDate').value), start = $('evStart').value, title = $('evTitle').value.trim();
  if (!date) return toast('اختار التاريخ');
  if (!busy && !title) return toast('اكتب اسم المريض');
  if (!busy && !$('evClinic').value) return toast('اختار العيادة');
  if (!all && !start) return toast('اختار الساعة');
  const end = all ? '' : busy ? $('evEnd').value : mins(start) + +$('evLen').value > 1439 ? '' : hhmm(mins(start) + +$('evLen').value);
  if (!all && (!end || end <= start)) return toast(busy ? 'وقت النهاية لازم يكون بعد البداية' : 'الميعاد بيعدي نص الليل، اختار ساعة أبدر');
  const repeat = busy && $('evRepeat').checked, until = repeat ? iso($('evUntil').value) : '';
  if (until && until < date) return toast('تاريخ آخر أسبوع لازم يكون بعد البداية');
  const old = evOriginal ? JSON.parse(evOriginal) : null;
  const ev = { id: evId || uid('e_'), kind: evKind, title, phone: busy ? '' : cleanPhone($('evPhone').value), clinicName: busy ? '' : $('evClinic').value, date, start: all ? '' : start, end, allDay: all, repeat, until, skip: old && old.date === date && repeat ? old.skip : [], notes: $('evNotes').value.trim(), caseId: busy ? '' : old?.caseId || '' };
  const c = clash(ev);
  if (c && !(await ask(`الوقت ده متعارض مع "${eventTitle(c.hit)}" يوم ${DAYS[dow(c.d)]} ${longDate(c.d)}${c.hit.allDay ? ' (اليوم كله)' : ` من ${span(c.hit.start, c.hit.end)}`}. تحفظه برضه؟`, { title: 'ميعاد متعارض', ok: 'احفظه برضه', danger: true }))) return;
  commit(s => { const at = s.events.findIndex(x => x.id === ev.id); if (at > -1) s.events[at] = ev; else s.events.push(ev); });
  forms.evDlg.close();
  gotoDay(old?.repeat && occurs(ev, evDay) ? evDay : date);
  if (!memoryOnly && !blocked) toast(busy ? 'الوقت المشغول اتحفظ' : 'الميعاد اتحفظ');
  if (!busy && !old) cheer('wave', 'booked');
});
$('evDelete').onclick = async () => {
  const e = state.events.find(x => x.id === evId);
  if (!e || !(await ask(e.repeat ? `حذف "${eventTitle(e)}" من كل الأسابيع؟` : `حذف "${eventTitle(e)}" يوم ${longDate(e.date)}؟`, { title: 'حذف ميعاد', ok: 'حذف', danger: true }))) return;
  commit(s => { s.events = s.events.filter(x => x.id !== e.id); });
  forms.evDlg.close(); toast('الميعاد اتحذف');
};
$('evSkip').onclick = () => {
  commit(s => { const e = s.events.find(x => x.id === evId); if (!e) return false; e.skip.push(evDay); });
  forms.evDlg.close(); toast(`اتشال من يوم ${longDate(evDay)} بس`);
};

/* ---------- working hours (settings tab) ---------- */
const shiftInput = (d, n, k, v) => `<input class="field" type="time" data-shift="${n}" data-end="${k}" value="${v}" aria-label="${DAYS[d]}، ${n ? 'الفترة التانية' : 'الفترة الأولى'}، ${k === 'from' ? 'من' : 'لحد'}">`;
const shiftsBefore = {}; // a day's hours before it was marked off, so unticking brings them back
const hoursHTML = () => `<h3>ساعات الشغل</h3><p class="muted">المواعيد المتاحة في الكالندر بتتحسب من هنا. أي تغيير بيتحفظ لوحده.</p>${WEEK.map(d => { const a = state.week[d]; return `<div class="row hday" data-hday="${d}">
  <div class="row-head"><b>${DAYS[d]}</b><label class="dayoff"><input type="checkbox" data-off aria-label="${DAYS[d]} إجازة" ${a.length ? '' : 'checked'}>إجازة</label></div>
  ${a.length ? `<div class="row-head"><select class="field" data-shifts aria-label="فترات ${DAYS[d]}">${['فترة واحدة', 'فترتين'].map((t, n) => `<option value="${n + 1}" ${n + 1 === a.length ? 'selected' : ''}>${t}</option>`).join('')}</select><button type="button" class="btn sm" data-act="hours-copy" data-day="${d}">انسخه لأيام الشغل</button></div>` : ''}
  ${a.map((x, n) => `<div class="shift"><span class="muted">${a.length > 1 ? (n ? 'التانية' : 'الأولى') : ''} من</span>${shiftInput(d, n, 'from', x.from)}<span class="muted">لحد</span>${shiftInput(d, n, 'to', x.to)}</div>`).join('')}<p class="hmsg" role="alert"></p></div>`; }).join('')}`;
$('settingsBody').addEventListener('change', e => {
  const row = e.target.closest('[data-hday]');
  if (!row) return;
  const d = +row.dataset.hday, now = state.week[d];
  if (e.target.matches('[data-off]')) {
    if (e.target.checked) shiftsBefore[d] = now;
    const next = e.target.checked ? [] : shiftsBefore[d] || state.week.find(a => a.length) || [{ from: '10:00', to: '22:00' }];
    commit(s => { s.week[d] = clone(next); });
    renderSettings();
    return document.querySelector(`[data-hday="${d}"] [data-off]`).focus();
  }
  if (e.target.matches('[data-shifts]')) {
    const n = +e.target.value, one = now[0];
    const next = n === 1 ? [one] : one.to <= '18:00' ? [one, { from: '18:00', to: '22:00' }] : [{ from: '10:00', to: '14:00' }, { from: '18:00', to: '22:00' }];
    commit(s => { s.week[d] = next; });
    renderSettings();
    return document.querySelector(`[data-hday="${d}"] [data-shifts]`).focus();
  }
  const a = now.map((_, n) => Object.fromEntries(['from', 'to'].map(k => [k, row.querySelector(`[data-shift="${n}"][data-end="${k}"]`).value])));
  const bad = a.some(x => !x.from || !x.to) ? 'اكتب البداية والنهاية.' : a.some(x => x.from >= x.to) ? 'النهاية لازم تكون بعد البداية. لو بتخلص 12 بالليل اكتب 11:59 م.' : !goodShifts(a) ? 'الفترة التانية لازم تبدأ بعد ما الأولى تخلص.' : '';
  row.querySelector('.hmsg').textContent = bad && bad + ' لسه ما اتحفظش.';
  if (!bad) commit(s => { s.week[d] = a; });
});
settingsActs['hours-copy'] = async d => {
  const a = state.week[d.day];
  if (await ask(`كل الأيام هتبقى زي ${DAYS[d.day]}: ${a.map(x => 'من ' + span(x.from, x.to)).join('، و')}، وأيام الإجازة هتفضل إجازة.`, { title: 'نسخ لكل الأيام', ok: 'انسخ' })) commit(s => { s.week = s.week.map(x => x.length ? clone(a) : x); });
};
const calendarActs = {
  view: d => setView(d.view),
  'cal-day': d => gotoDay(d.day), 'cal-goto': d => gotoDay(d.day), 'cal-today': () => gotoDay(today()),
  'cal-move': d => { const x = new Date(Date.UTC(+calMonth.slice(0, 4), +calMonth.slice(5) - 1 + +d.by, 1)); calMonth = x.toISOString().slice(0, 7); renderCalendar(); },
  'ev-new': d => openEvent(null, { day: d.day || calDay, kind: d.kind, start: d.start }),
  'ev-edit': d => openEvent(d.id, { day: d.day }),
  'ev-open': d => { setView('cases'); acts.goto({ id: d.id }); },
  'ev-case': d => { const e = state.events.find(x => x.id === d.id); if (e) openCase(null, e); },
  'close-ev': () => forms.evDlg.tryClose(),
  hours: () => { tab = 'hours'; acts.settings(); }
};
