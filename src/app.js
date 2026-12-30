(function () {
'use strict';
/*CONFIG*/
const KEY = 'dental_palmer_tracker_v3', OLD_KEY = 'dental_palmer_tracker_pwa_v2';
const SNAP = KEY + '_snapshots', BAD = KEY + '_damaged', META = KEY + '_meta', THEME = KEY + '_theme', SKIN = KEY + '_skin', PAL = KEY + '_pal';
const $ = id => document.getElementById(id);

const QUADS = [
  { key: 'ur', label: 'UR', name: 'علوي يمين', teeth: [8,7,6,5,4,3,2,1] },
  { key: 'ul', label: 'UL', name: 'علوي يسار', teeth: [1,2,3,4,5,6,7,8] },
  { key: 'lr', label: 'LR', name: 'سفلي يمين', teeth: [8,7,6,5,4,3,2,1] },
  { key: 'll', label: 'LL', name: 'سفلي يسار', teeth: [1,2,3,4,5,6,7,8] }
];
const STEPS = [
  { key: 'placement', label: 'وضع الزرعة', short: 'الوضع', days: 0 },
  { key: 'fu1', label: 'متابعة 1', short: 'متابعة 1', days: 14 },
  { key: 'fu2', label: 'متابعة 2', short: 'متابعة 2', days: 30 },
  { key: 'fu3', label: 'متابعة 3', short: 'متابعة 3', days: 60 },
  { key: 'healing', label: 'Healing Abutment', short: 'Healing', days: 90 },
  { key: 'impression', label: 'المقاس', short: 'المقاس', days: 105 },
  { key: 'crown', label: 'التركيب النهائي', short: 'التركيب', days: 120 }
];
const LOCATIONS = ['معايا', 'في العيادة', 'في المعمل', 'لم يصل'];

/* ---------- helpers ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const latinDigits = s => String(s ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0);
const cleanDim = v => latinDigits(v).replace(/[٫,،]/g, '.').replace(/[x×*]/gi, '').trim();
const cleanPhone = v => latinDigits(v).trim();
const norm = s => latinDigits(s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
const squash = s => norm(s).replace(/[\s\-+()]/g, '');
// Isolated so width always reads before length inside Arabic text.
const sizeText = o => (o.width && o.length) ? `\u2066${o.width} × ${o.length}\u2069` : (o.width || o.length || '-');
const quadOf = k => QUADS.find(q => q.key === k) || QUADS[0];
const palmer = i => `<span class="palmer p-${esc(i.quad)}" title="${quadOf(i.quad).name}">${esc(i.tooth)}</span>`;

function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
}
const iso = s => parseISO(s) ? String(s).trim() : '';
function addDays(s, n) { const d = parseISO(s); if (!d) return ''; d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function localISO(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const today = () => localISO();
const dayDiff = (a, b) => Math.round((parseISO(a) - parseISO(b)) / 864e5);
const longFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const longDate = s => { const d = parseISO(s); return d ? longFmt.format(d) : '-'; };
const shortDate = s => { const d = parseISO(s); return d ? `<span class="ltr">${d.getUTCDate()}/${d.getUTCMonth() + 1}</span>` : '-'; };
const daysWord = n => n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوم`;
function relDay(s) {
  const n = dayDiff(s, today());
  return n === 0 ? 'النهارده' : n === 1 ? 'بكرة' : n > 0 ? `بعد ${daysWord(n)}` : `متأخر ${daysWord(-n)}`;
}
function telOf(p) { return latinDigits(p).replace(/[^\d+]/g, ''); }
function waOf(p) {
  let d = latinDigits(p).replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  else if (/^01\d{9}$/.test(d)) d = '2' + d;
  else if (/^1\d{9}$/.test(d)) d = '20' + d;
  return 'https://wa.me/' + d;
}

/* ---------- data model ----------
   case.timeline / case.done : the dates shared by the case's implants.
   implant.track {timeline, done} : an implant's own dates (null = shared).
   implant.failures[] : one entry per failure; `undo` puts the implant back as it was. */
const emptyTimeline = () => Object.fromEntries(STEPS.map(s => [s.key, '']));
const emptyDone = () => Object.fromEntries(STEPS.map(s => [s.key, false]));
const emptyTrack = () => ({ timeline: emptyTimeline(), done: emptyDone() });
const timelineFrom = p => Object.fromEntries(STEPS.map(s => [s.key, addDays(p, s.days)]));
const normTimeline = r => Object.fromEntries(STEPS.map(s => [s.key, iso(r?.[s.key])]));
/* A step is false (open), true (done) or, for these four only, 'bad' (marked wrong). */
const CAN_FAIL = ['fu1', 'fu2', 'fu3', 'healing'];
const normDone = r => Object.fromEntries(STEPS.map(s => { const v = r?.[s.key]; return [s.key, v === true || (v === 'bad' && CAN_FAIL.includes(s.key) ? 'bad' : false)]; }));
const nextMark = (key, v) => !v ? true : v === true && CAN_FAIL.includes(key) ? 'bad' : false;
const markWord = v => v === 'bad' ? 'غلط' : v ? 'تم' : 'لسه';
const normTrack = t => isObj(t) ? { timeline: normTimeline(t.timeline), done: normDone(t.done) } : null;
const str = v => String(v ?? '').trim();

function defaults() {
  const d = (...a) => a.map(([width, length]) => ({ width, length }));
  return {
    version: 3, nextImplantNum: 1, notes: {}, timing: {}, cases: [], events: [], hours: { from: '10:00', to: '22:00', off: [] }, week: Array.from({ length: 7 }, () => [{ from: '10:00', to: '22:00' }]),
    clinics: [{ id: 'cl1', name: 'عيادة بنها', area: 'القليوبية' }, { id: 'cl2', name: 'عيادة فيصل', area: 'الجيزة' }],
    systems: {
      'Osstem TSIII': d(['3.5','10'], ['4.0','10'], ['4.5','10'], ['5.0','11.5']),
      'Dentium SuperLine': d(['3.6','10'], ['4.0','10'], ['4.5','12']),
      'Straumann BLX': d(['3.75','10'], ['4.5','10'])
    }
  };
}
function normSize(z) {
  if (isObj(z)) return { width: cleanDim(z.width), length: cleanDim(z.length) };
  const p = String(z || '').split(/[x×*]/i);
  return { width: cleanDim(p[0]), length: cleanDim(p[1]) };
}
function normFailure(f) {
  return {
    removalDate: iso(f.removalDate), reason: str(f.reason), previousPlacement: iso(f.previousPlacement),
    newImplantDate: iso(f.newImplantDate),
    system: str(f.system), width: cleanDim(f.width), length: cleanDim(f.length),
    undo: isObj(f.undo) ? { track: normTrack(f.undo.track) } : null
  };
}
const time = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : '';
function normEvent(e) {
  const kind = e.kind === 'busy' ? 'busy' : 'implant', allDay = kind === 'busy' && !!e.allDay, repeat = kind === 'busy' && !!e.repeat;
  return {
    id: str(e.id) || uid('e_'), kind, title: str(e.title), phone: cleanPhone(e.phone), clinicName: str(e.clinicName), date: iso(e.date),
    start: allDay ? '' : time(e.start), end: allDay ? '' : time(e.end), allDay, repeat, until: repeat ? iso(e.until) : '',
    skip: (Array.isArray(e.skip) ? e.skip : []).map(iso).filter(Boolean), notes: str(e.notes), caseId: str(e.caseId)
  };
}
/* Data written before the calendar existed (an old tab, an old backup) has no `events`: that means
   "unknown", not "none", so the appointments already known are kept. */
let knownEvents = null, knownWeek = null, knownNotes = null, knownTiming = null;
const remember = s => { knownEvents = s.events; knownWeek = s.week; knownNotes = s.notes; knownTiming = s.timing; };
function keptEvents() {
  if (knownEvents) return clone(knownEvents);
  const b = store.json(KEY + '_base', null);
  return Object.entries(b?.items || {}).filter(([k, x]) => k.startsWith('e:') && x.v).map(([, x]) => x.v);
}
/* notes[case id][quad + tooth] = what was written about that implant. Kept beside the cases, not inside
   them, so a device still on an older version cannot drop them when it saves a case. */
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const noteKey = i => i.quad + i.tooth;
const noteOf = (c, i) => state.notes[c.id]?.[noteKey(i)] || '';
/* timing[case id][quad + tooth] = when that implant went in. `@n` on the key is the one lost in failure n. Kept apart for the same reason. */
const TIMING = { immediate: 'Immediate', delayed: 'Delayed' };
const timingOf = (c, i, n) => state.timing[c.id]?.[noteKey(i) + (n === undefined ? '' : '@' + n)] || '';
function kept(known, prefix) {
  if (known) return known;
  const b = store.json(KEY + '_base', null);
  return Object.fromEntries(Object.entries(b?.items || {}).filter(([k, x]) => k.startsWith(prefix) && x.v).map(([k, x]) => [k.slice(2), x.v]));
}
/* Keeps only what belongs to an implant that exists, always in the same order. */
function perImplant(all, cases, keys, clean) {
  const out = {};
  cases.forEach(c => {
    const mine = own(all, c.id) && isObj(all[c.id]) ? all[c.id] : {};
    const list = [...new Set(c.implants.flatMap(keys))].sort().filter(k => clean(mine[k])).map(k => [k, clean(mine[k])]);
    if (list.length) out[c.id] = Object.fromEntries(list);
  });
  return out;
}
/* week[day] = that day's shifts, 0 = Sunday. No shifts = day off. */
const oneShift = h => Array.from({ length: 7 }, (_, d) => h.off.includes(d) ? [] : [{ from: h.from, to: h.to }]);
const goodShifts = a => a.every(x => time(x.from) && time(x.to) && x.from < x.to) && (a.length < 2 || a[0].to <= a[1].from);
function normWeek(w) {
  if (!Array.isArray(w) || w.length !== 7) return null;
  return w.map(a => { const r = (Array.isArray(a) ? a : []).filter(isObj).slice(0, 2).map(x => ({ from: x.from, to: x.to })); return goodShifts(r) ? r : r.filter(x => goodShifts([x])).slice(0, 1); });
}
function normalize(raw) {
  const s = defaults();
  s.events = (Array.isArray(raw.events) ? raw.events : keptEvents()).filter(isObj).map(normEvent).filter(e => e.date && (e.allDay || (e.start && e.end > e.start)));
  if (isObj(raw.hours) && time(raw.hours.from) && time(raw.hours.to) && raw.hours.to > raw.hours.from) s.hours = { from: raw.hours.from, to: raw.hours.to, off: [...new Set((Array.isArray(raw.hours.off) ? raw.hours.off : []).filter(d => Number.isInteger(d) && d >= 0 && d < 7))].sort() };
  // `hours` is what the first calendar version stored; it only seeds `week` and is kept so that version keeps working.
  s.week = normWeek(raw.week) || knownWeek || normWeek(store.json(KEY + '_base', null)?.items?.['w:week']?.v) || oneShift(s.hours);
  if (isObj(raw.systems)) {
    s.systems = {};
    Object.keys(raw.systems).forEach(k => {
      s.systems[k] = (Array.isArray(raw.systems[k]) ? raw.systems[k] : []).map(normSize).filter(d => d.width || d.length);
    });
  }
  if (Array.isArray(raw.clinics)) s.clinics = raw.clinics.filter(c => c && str(c.name)).map(c => ({ id: str(c.id) || uid('cl_'), name: str(c.name), area: str(c.area) }));
  const ids = new Set();
  s.cases = (raw.cases || []).filter(isObj).map(c => {
    let id = str(c.id);
    if (!id || ids.has(id)) id = uid('c_');
    ids.add(id);
    const out = {
      id, patientName: str(c.patientName), patientPhone: cleanPhone(c.patientPhone), clinicName: str(c.clinicName),
      timeline: normTimeline(c.timeline), done: normDone(c.done), notes: str(c.notes),
      implants: (Array.isArray(c.implants) ? c.implants : []).filter(isObj).map(i => ({
        num: Number(i.num) || 0, quad: quadOf(i.quad).key, tooth: Math.min(8, Math.max(1, Math.trunc(Number(i.tooth)) || 1)),
        system: str(i.system), ...((i.width || i.length) ? normSize({ width: i.width, length: i.length }) : normSize(i.size)),
        abutmentLocation: str(i.abutmentLocation) || LOCATIONS[0],
        track: normTrack(i.track), failures: (Array.isArray(i.failures) ? i.failures : []).filter(isObj).map(normFailure)
      }))
    };
    // Old files stored one failure for the whole case.
    const old = isObj(c.legacyFailure) ? c.legacyFailure : (isObj(c.failure) && c.failure.enabled ? c.failure : null);
    if (old) {
      const rec = normFailure(old);
      if (out.implants.length === 1) attachOldFailure(out, out.implants[0], rec);
      else out.legacyFailure = rec;
    }
    return out;
  });
  s.notes = perImplant(isObj(raw.notes) ? raw.notes : kept(knownNotes, 'n:'), s.cases, noteKey, str);
  s.timing = perImplant(isObj(raw.timing) ? raw.timing : kept(knownTiming, 't:'), s.cases, i => [noteKey(i), ...i.failures.map((_, n) => noteKey(i) + '@' + n)], v => typeof v === 'string' && own(TIMING, v) ? v : '');
  const min = maxNum(s.cases) + 1, n = Number(raw.nextImplantNum);
  s.nextImplantNum = Number.isInteger(n) && n > min ? n : min;
  return s;
}
function attachOldFailure(c, imp, rec) {
  imp.failures.push({ ...rec, undo: null });
  if (!imp.track) imp.track = { timeline: clone(c.timeline), done: clone(c.done) };
}
const maxNum = cases => cases.reduce((m, c) => c.implants.reduce((k, i) => Number.isInteger(i.num) ? Math.max(k, i.num) : k, m), 0);

/* Tracks to show on a card: the shared one (if any implant uses it), then each separate one. */
function tracksOf(c) {
  const out = [], shared = c.implants.filter(i => !i.track);
  if (shared.length) out.push({ id: 'shared', implants: shared, timeline: c.timeline, done: c.done });
  c.implants.filter(i => i.track).forEach(i => out.push({ id: String(i.num), implants: [i], timeline: i.track.timeline, done: i.track.done }));
  return out;
}
const waiting = t => t.id !== 'shared' && t.implants[0].failures.length > 0 && !t.timeline.placement && !t.done.crown;
const isComplete = c => c.implants.length > 0 && tracksOf(c).every(t => t.done.crown);
const hasFailure = c => !!c.legacyFailure || c.implants.some(i => i.failures.length);
const abutmentOut = (c, i) => !(i.track ? i.track.done : c.done).crown && i.abutmentLocation !== 'في العيادة';
function dueItems(c) {
  return tracksOf(c).filter(t => !t.done.crown).flatMap(t => STEPS
    .filter(s => !t.done[s.key] && t.timeline[s.key]).map(s => ({ c, t, s, date: t.timeline[s.key] })));
}

/* ---------- storage ---------- */
let memoryOnly = false, blocked = false;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (_) { memoryOnly = true; return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (_) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} },
  json(k, fallback) { try { return JSON.parse(this.get(k)) || fallback; } catch (_) { return fallback; } }
};
function parseState(raw) {
  const p = JSON.parse(raw);
  if (!isObj(p) || !Array.isArray(p.cases)) throw new Error('no cases');
  return normalize(p);
}
const snapshots = () => { const a = store.json(SNAP, []); return Array.isArray(a) ? a : []; };
function load() {
  const raw = store.get(KEY) ?? store.get(OLD_KEY);
  if (raw === null) return defaults();
  try { return parseState(raw); } catch (_) {
    // Never overwrite data we could not read: put it aside first. With an account, the good copy comes from there.
    const signedIn = CLOUD.apiKey && store.get(KEY + '_session');
    store.del(KEY + '_base');
    if (!store.set(BAD, raw)) { store.del(SNAP); if (!store.set(BAD, raw)) blocked = true; }
    if (!signedIn) for (const s of snapshots()) { try { return parseState(s.data); } catch (_) {} }
    return defaults();
  }
}
let state = load();
if (CLOUD.demo && store.get(KEY) === null) state = normalize(CLOUD.demo());
remember(state);

function takeSnapshot(force) {
  const cur = store.get(KEY);
  if (!cur) return;
  try { parseState(cur); } catch (_) { return; }
  const list = snapshots();
  if (!force && list[0] && localISO(new Date(list[0].at)) === today()) return;
  list.unshift({ at: Date.now(), data: cur });
  let keep = list.slice(0, 5);
  while (keep.length && !store.set(SNAP, JSON.stringify(keep))) keep = keep.slice(0, -1);
}
/* Every change starts from what is stored now, so a second tab cannot wipe it. */
function commit(change) {
  if (!blocked) { const raw = store.get(KEY); if (raw) { try { state = parseState(raw); } catch (_) {} } }
  if (change(state) === false) { render(); return false; }
  state = normalize(state);
  remember(state);
  if (!blocked) {
    takeSnapshot(false);
    const data = JSON.stringify(state);
    let ok = store.set(KEY, data);
    if (!ok) { store.del(SNAP); ok = store.set(KEY, data); }
    memoryOnly = !ok;
  }
  const m = store.json(META, {});
  m.changes = (m.changes || 0) + 1;
  m.since = m.since || Date.now();
  store.set(META, JSON.stringify(m));
  render();
  syncSoon();
  return true;
}
window.addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return;
  try { state = parseState(e.newValue); render(); if ($('settingsDlg').open) renderSettings(); } catch (_) {}
});

/* ---------- toast and dialogs ---------- */
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.style.bottom = '';
  t.hidden = false;
  if (t.showPopover) { try { t.hidePopover(); } catch (_) {} t.showPopover(); }
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { if (t.hidePopover) { try { t.hidePopover(); } catch (_) {} } t.hidden = true; }, 3500);
}
/*MASCOT*/
let answer = null;
function ask(msg, { title = 'تأكيد', ok = 'تأكيد', danger = false } = {}) {
  $('confirmTitle').textContent = title;
  $('confirmMsg').textContent = msg;
  $('confirmOk').textContent = ok;
  $('confirmOk').className = 'btn ' + (danger ? 'danger solid' : 'main');
  $('confirmDlg').showModal();
  return new Promise(r => { answer = r; });
}
function reply(v) { const r = answer; answer = null; if ($('confirmDlg').open) $('confirmDlg').close(); if (r) r(v); }
$('confirmOk').onclick = () => reply(true);
$('confirmNo').onclick = () => reply(false);
$('confirmDlg').addEventListener('close', () => reply(false));

/* Forms: closing with unsaved changes always asks first. */
const forms = {};
function guardForm(id, snapshot) {
  const dlg = $(id), g = forms[id] = { clean: '', leaving: false };
  g.open = () => { g.clean = snapshot(); g.leaving = false; dlg.showModal(); dlg.querySelector('.d-body').scrollTop = 0; };
  g.close = () => { g.leaving = true; dlg.close(); };
  g.tryClose = async () => {
    if (g.asking) return;
    if (snapshot() !== g.clean) {
      g.asking = true;
      const yes = await ask('فيه تعديلات لسه ما اتحفظتش. تقفل من غير حفظ؟', { title: 'تعديلات مش محفوظة', ok: 'اقفل من غير حفظ', danger: true });
      g.asking = false;
      if (!yes) return;
    }
    g.close();
  };
  dlg.addEventListener('cancel', e => { if (e.target === dlg) { e.preventDefault(); g.tryClose(); } });
  dlg.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); g.tryClose(); } });
  dlg.addEventListener('mousedown', e => { if (e.target === dlg) g.tryClose(); });
  // Some browsers close anyway (Android back): bring the form back with its contents.
  dlg.addEventListener('close', () => { if (!g.leaving && snapshot() !== g.clean) { dlg.showModal(); g.tryClose(); } });
}

/* ---------- main screen ---------- */
let filter = 'all';
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const FILTERS = {
  all: () => true,
  due: c => dueItems(c).some(d => d.date <= today()),
  fail: hasFailure,
  abut: c => c.implants.some(i => abutmentOut(c, i)),
  done: isComplete
};
function matches(c, q) {
  if (!q) return true;
  const n = norm(q), s = squash(q);
  const num = /^#(\d+)$/.exec(s);
  if (num) return c.implants.some(i => i.num === +num[1]);
  if (norm(c.patientName).includes(n) || norm(c.clinicName).includes(n) || norm(c.notes).includes(n) || c.implants.some(i => norm(noteOf(c, i)).includes(n) || (n.length > 3 && timingOf(c, i).startsWith(n)))) return true;
  if (s && squash(c.patientPhone).includes(s)) return true;
  return c.implants.some(i => {
    const Q = quadOf(i.quad);
    return String(i.num) === s || norm(i.system).includes(n) || (s && (Q.key + i.tooth).includes(s)) || (i.tooth + Q.key) === s || norm(Q.name).includes(n);
  });
}
const kpi = (label, v, alert) => `<div class="kpi ${alert && v ? 'alert' : ''}"><div class="num">${v}</div><span>${label}</span></div>`;

function trackHTML(c, t, many) {
  const now = today();
  const next = STEPS.find(s => !t.done[s.key] && t.timeline[s.key]);
  const nd = next && t.timeline[next.key];
  const cls = !nd || t.done.crown ? '' : nd < now ? 'late' : nd === now ? 'today' : '';
  const head = t.done.crown ? '<b>تم التركيب النهائي</b>'
    : waiting(t) ? '<b>مستنية ميعاد إعادة الزراعة</b>'
    : next ? `<span>الجاي: <b>${next.label}</b>، ${longDate(nd)}</span><b>${relDay(nd)}</b>` : '<span>مفيش مواعيد متسجلة</span>';
  return `<div class="next ${cls}">${head}</div>
    <div class="track" role="group" aria-label="مراحل ${many ? 'الزرعة ' + t.implants.map(i => '#' + i.num).join('، ') : 'الحالة'}">${STEPS.map(s => {
      const d = t.timeline[s.key], done = t.done[s.key];
      const st = done === 'bad' ? 'bad' : done ? 'done' : t.done.crown || !d ? '' : d < now ? 'late' : d === now ? 'today' : '';
      return `<button type="button" class="step ${st}" data-act="step" data-id="${esc(c.id)}" data-track="${esc(t.id)}" data-step="${s.key}" aria-label="${s.label}، ${longDate(d)}، ${markWord(done)}" title="${s.label}، ${longDate(d)}"><span class="dot">${done === 'bad' ? CROSS : CHECK}</span>${s.short}<small>${shortDate(d)}</small></button>`;
    }).join('')}</div>`;
}
function failureLine(f, n, when) {
  return `<div><b>فشل${n ? ' ' + n : ''}:</b> ${f.removalDate ? 'اتشالت ' + longDate(f.removalDate) : 'تاريخ الإزالة مش متسجل'}${f.reason ? `، السبب: ${esc(f.reason)}` : ''}${f.previousPlacement ? `، كانت متحطة ${longDate(f.previousPlacement)}` : ''}${f.system ? ` <span class="ltr">(${esc(f.system)} ${esc(sizeText(f))})</span>` : ''}${when ? ` <span class="ltr">${TIMING[when]}</span>` : ''}</div>`;
}
function implantHTML(c, i) {
  const loc = i.abutmentLocation;
  return `<div class="implant">${palmer(i)}<b>#${i.num}</b><span class="ltr">${esc(i.system || '-')} ${esc(sizeText(i))}</span><i class="brk"></i>
    ${timingOf(c, i) ? `<span class="tag ltr">${TIMING[timingOf(c, i)]}</span>` : ''}<span class="tag ${loc === 'في العيادة' ? '' : loc === 'لم يصل' ? 'rose' : 'gold'}">Abutment ${esc(loc)}</span>
    <button type="button" class="btn sm danger" data-act="fail" data-id="${esc(c.id)}" data-num="${i.num}">تسجيل فشل</button>${noteOf(c, i) ? `<p class="inote">${esc(noteOf(c, i))}</p>` : ''}</div>`;
}
function cardHTML(c) {
  const ts = tracksOf(c), tel = telOf(c.patientPhone), wa = waOf(c.patientPhone);
  return `<article class="card" id="case-${esc(c.id)}">
    <div class="card-top"><div><h3>${esc(c.patientName)}</h3><div class="muted">${esc(c.clinicName || '-')}</div></div>
      <div class="chips">${isComplete(c) ? '<span class="tag full">مكتملة</span>' : ''}${hasFailure(c) ? '<span class="tag rose">فشل / إعادة</span>' : ''}</div></div>
    ${c.patientPhone ? `<div class="contact"><span class="ltr">${esc(c.patientPhone)}</span>${tel ? `<a href="tel:${esc(tel)}">اتصال</a>` : ''}${wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener noreferrer">واتساب</a>` : ''}</div>` : ''}
    ${ts.map(t => `<div class="group">${t.implants.map(i => implantHTML(c, i)).join('')}${trackHTML(c, t, ts.length > 1)}
      ${t.implants.some(i => i.failures.length) ? `<div class="fails">${t.implants.flatMap(i => i.failures.map((f, n) => failureLine(f, n + 1, timingOf(c, i, n)))).join('')}</div>` : ''}</div>`).join('')}
    ${c.legacyFailure ? `<div class="fails">${failureLine(c.legacyFailure, '')}<div>الفشل ده جاي من النسخة القديمة. حصل في أنهي زرعة؟</div><div class="chips">${c.implants.map(i => `<button type="button" class="btn sm" data-act="assign" data-id="${esc(c.id)}" data-num="${i.num}">#${i.num}</button>`).join('')}</div></div>` : ''}
    ${c.notes ? `<div class="muted inote">${c.implants.length > 1 ? 'على الحالة كلها: ' : ''}${esc(c.notes)}</div>` : ''}
    <footer><button type="button" class="btn sm" data-act="edit" data-id="${esc(c.id)}">تعديل</button><button type="button" class="btn sm" data-act="card" data-id="${esc(c.id)}">طباعة / PDF</button><button type="button" class="btn sm danger" data-act="del" data-id="${esc(c.id)}">حذف</button></footer>
  </article>`;
}
const openDays = new Set();
function dayHTML(key, title, list, none) {
  const max = 4, all = openDays.has(key), shown = all ? list : list.slice(0, max);
  return `<div class="day ${key}"><h3><span>${title}</span><span>${list.length}</span></h3>
    ${shown.map(d => `<div class="due"><button type="button" class="who" data-act="goto" data-id="${esc(d.c.id)}"><strong>${esc(d.c.patientName)}</strong><span class="muted">${d.s.label} ${d.t.implants.map(i => '#' + i.num).join(' ')}${key === 'today' ? '' : '، ' + relDay(d.date)}</span></button>
      <button type="button" class="btn sm" data-act="step" data-id="${esc(d.c.id)}" data-track="${esc(d.t.id)}" data-step="${d.s.key}" aria-label="تم: ${d.s.label}، ${esc(d.c.patientName)}">تم</button></div>`).join('') || `<p class="muted none">${none}</p>`}
    ${list.length > max ? `<button type="button" class="btn sm" data-act="more" data-key="${key}">${all ? 'عرض أقل' : `عرض الكل (${list.length})`}</button>` : ''}</div>`;
}
function render() {
  if (locked()) return;
  remember(state);
  if (view === 'calendar') renderCalendar();
  const now = today(), week = addDays(now, 7), cases = state.cases;
  const due = cases.flatMap(dueItems).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const late = due.filter(d => d.date < now), tod = due.filter(d => d.date === now), soon = due.filter(d => d.date > now && d.date <= week);
  $('kpis').innerHTML = kpi('حالات', cases.length) + kpi('زرعات', cases.reduce((n, c) => n + c.implants.length, 0)) + kpi('مكتملة', cases.filter(isComplete).length)
    + kpi('Abutment خارج العيادة', cases.reduce((n, c) => n + c.implants.filter(i => abutmentOut(c, i)).length, 0)) + kpi('حالات فشل / إعادة', cases.filter(hasFailure).length);
  $('agenda').hidden = !cases.length;
  $('agendaCols').innerHTML = dayHTML('late', 'متأخر', late, 'مفيش حاجة متأخرة.') + dayHTML('today', 'النهارده', tod, 'مفيش مواعيد النهارده.') + dayHTML('soon', 'السبع أيام الجاية', soon, 'مفيش مواعيد الأسبوع ده.');

  const sel = $('clinicFilter'), prev = sel.value;
  const names = clinicNames();
  sel.innerHTML = '<option value="">كل العيادات</option>' + names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
  sel.value = names.includes(prev) ? prev : '';
  const q = $('search').value;
  const list = cases.filter(c => FILTERS[filter](c) && (!sel.value || c.clinicName === sel.value) && matches(c, q)).sort((a, b) => maxNum([b]) - maxNum([a])); // newest implant number first
  document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === filter));
  $('cases').innerHTML = list.map(cardHTML).join('') || (cases.length
    ? '<div class="empty"><h3>مفيش حالات بالبحث ده</h3><p>جرّب كلمة تانية أو شيل التصفية.</p><button type="button" class="btn" data-act="clear">عرض كل الحالات</button></div>'
    : session && !lastSync && syncState === 'busy' ? '<div class="empty"><h3>بنجيب حالاتك من الحساب</h3><p>ثواني وتظهر.</p></div>'
    : '<div class="empty"><h3>لسه مفيش حالات</h3><p>سجّل أول حالة، أو استورد نسخة JSON من الملف القديم.</p><button type="button" class="btn main" data-act="new">حالة جديدة</button> <button type="button" class="btn" data-act="import">استيراد JSON</button></div>');
  renderBanners();
  if (navigator.setAppBadge) { const n = late.length + tod.length; (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); }
}
const clinicNames = () => [...new Set([...state.clinics.map(c => c.name), ...state.cases.map(c => c.clinicName)].filter(Boolean))];
function renderBanners() {
  const out = [], m = store.json(META, {});
  if (CLOUD.demo) { $('banners').innerHTML = '<div class="banner"><p><b>نسخة تجريبية ببيانات وهمية.</b> جرّب براحتك، مفيش حاجة هنا بتوصل لحسابك ولا للموقع. الطباعة والتنزيل مقفولين هنا.</p><button type="button" class="btn sm" data-act="demo-reset">ابدأ من الأول</button></div>'; return; }
  if (blocked || memoryOnly) out.push('<div class="banner bad" role="alert"><p><b>الحفظ مش شغال في المتصفح ده.</b> اللي بتكتبه هيضيع لما تقفل الصفحة. خد نسخة احتياطية دلوقتي.</p><button type="button" class="btn sm" data-act="backup">تنزيل نسخة</button></div>');
  if (store.get(BAD) !== null) out.push(`<div class="banner bad" role="alert"><p><b>البيانات المحفوظة كانت تالفة.</b> ${session ? 'هنرجّع آخر نسخة متزامنة من حسابك.' : state.cases.length ? 'رجّعنا آخر نسخة تلقائية سليمة، فراجع آخر تعديلاتك.' : 'مفيش نسخة تلقائية سليمة. لو معاك نسخة JSON استوردها.'} الأصل التالف متشال على جنب.</p><button type="button" class="btn sm" data-act="bad-save">تنزيل الأصل التالف</button><button type="button" class="btn sm" data-act="bad-drop">مسحه</button></div>`);
  const base = m.lastBackup || 0;
  if (!session && state.cases.length && m.changes > 0 && Date.now() - (base || m.since || 0) > (base ? 7 : 1) * 864e5)
    out.push(`<div class="banner"><p>${base ? `آخر نسخة احتياطية كانت ${longDate(localISO(new Date(base)))}` : 'لسه ما أخدتش نسخة احتياطية'}. البيانات على الجهاز ده بس.</p><button type="button" class="btn sm" data-act="backup">تنزيل نسخة</button></div>`);
  $('banners').innerHTML = out.join('');
}
const findCase = (s, id) => s.cases.find(c => c.id === id);
function toggleStep(id, track, step) {
  const want = nextMark(step, tracksOf(findCase(state, id) || { implants: [] }).find(t => t.id === track)?.done[step]);
  const ok = commit(s => {
    const c = findCase(s, id), t = c && tracksOf(c).find(x => x.id === track);
    if (!t) return false;
    t.done[step] = want;
  });
  if (!ok) return toast('الحالة اتغيرت في مكان تاني، راجعها');
  toast(`${STEPS.find(s => s.key === step).label}: ${want === 'bad' ? 'اتعلّم غلط' : want ? 'اتعلّم إنه تم' : 'العلامة اتشالت'}`);
  cheerStep(step, want, findCase(state, id));
}

/* ---------- case form ---------- */
const extraOf = (s, id) => JSON.stringify([s.notes[id] || {}, s.timing[id] || {}]);
let editId = null, draft = [], draftDone = emptyDone(), original = '', originalExtra = '', removedDraft = new Map();
const dateFields = (scope, t) => STEPS.map(s => `<label class="f">${s.label}${s.days ? ` <span class="muted">(+${s.days} يوم)</span>` : ''}<input type="date" class="field" data-scope="${scope}" data-step="${s.key}" value="${esc(t[s.key])}"></label>`).join('');
const readDates = scope => Object.fromEntries([...document.querySelectorAll(`[data-scope="${scope}"]`)].map(i => [i.dataset.step, i.value]));
const lastPlacement = {};
/* Moving the placement date moves every date that was still the automatic one. */
function placementChanged(scope, force) {
  const get = k => document.querySelector(`[data-scope="${scope}"][data-step="${k}"]`);
  const p = get('placement').value, old = lastPlacement[scope];
  if (!iso(p)) return;
  let kept = 0;
  STEPS.slice(1).forEach(s => {
    const f = get(s.key);
    if (force || !f.value || (old && f.value === addDays(old, s.days))) f.value = addDays(p, s.days);
    else if (f.value !== addDays(p, s.days)) kept++;
  });
  lastPlacement[scope] = p;
  if (kept) toast('المواعيد اللي عدّلتها بإيدك فضلت زي ما هي');
}
function setShared(t) { $('sharedDates').innerHTML = dateFields('shared', t); lastPlacement.shared = t.placement; }
function captureDraft() {
  draft.forEach((d, i) => { if (d.track && document.querySelector(`[data-scope="i${i}"]`)) d.track.timeline = readDates('i' + i); });
}
function renderChart() {
  $('chart').innerHTML = QUADS.map(q => `<div class="quad ${q.key}"><span>${q.name}</span><div class="teeth">${q.teeth.map(t =>
    `<button type="button" class="tooth" data-quad="${q.key}" data-tooth="${t}" aria-pressed="${draft.some(d => d.quad === q.key && d.tooth === t)}" aria-label="${q.name} ${t}">${t}</button>`).join('')}</div></div>`).join('');
}
function renderDraft() {
  let n = Math.max(state.nextImplantNum, maxNum(state.cases) + 1);
  const names = Object.keys(state.systems);
  $('draft').innerHTML = draft.map((d, i) => {
    const dims = state.systems[d.system] || [], at = dims.findIndex(z => z.width === d.width && z.length === d.length);
    return `<div class="row"><div class="row-head">${palmer(d)}<b>زرعة #${d.num || n++}</b><span class="muted">${quadOf(d.quad).name}</span></div>
      <div class="grid3">
        <label class="f wide">السيستم<select class="field" data-i="${i}" data-k="system">${d.system && !names.includes(d.system) ? `<option selected value="${esc(d.system)}">${esc(d.system)} (محذوف من الإعدادات)</option>` : ''}${!d.system ? '<option value="">اختار</option>' : ''}${names.map(s => `<option ${s === d.system ? 'selected' : ''} value="${esc(s)}">${esc(s)}</option>`).join('')}</select></label>
        <label class="f wide">مقاس جاهز<select class="field" data-i="${i}" data-k="preset"><option value="">مقاس تاني</option>${dims.map((z, k) => `<option value="${k}" ${k === at ? 'selected' : ''}>${esc(sizeText(z))}</option>`).join('')}</select></label>
        <label class="f">العرض<input class="field" dir="ltr" inputmode="decimal" data-i="${i}" data-k="width" value="${esc(d.width)}"></label>
        <label class="f">الطول<input class="field" dir="ltr" inputmode="decimal" data-i="${i}" data-k="length" value="${esc(d.length)}"></label>
        <label class="f wide">مكان الـ Abutment<select class="field" data-i="${i}" data-k="abutmentLocation">${[...new Set([...LOCATIONS, d.abutmentLocation])].map(l => `<option ${l === d.abutmentLocation ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      </div>
      <div class="timing" role="group" aria-label="توقيت الزراعة"><span>توقيت الزراعة</span>${Object.entries(TIMING).map(([k, t]) => `<button type="button" class="pill ltr" data-timing="${k}" data-at="${i}" aria-pressed="${d.timing === k}">${t}</button>`).join('')}</div>
      <label class="f" style="margin-top:12px">ملاحظات الزرعة دي<textarea class="field" rows="2" data-i="${i}" data-k="note">${esc(d.note || '')}</textarea></label>
      ${d.failures.length ? `<div class="fails">${d.failures.map((f, k) => failureLine(f, k + 1, d.lost?.[k])).join('')}${d.failures.at(-1).undo ? `<button type="button" class="btn sm" data-undo="${i}" style="margin-top:8px">التراجع عن آخر فشل</button>` : ''}</div>`
        : `<label class="check"><input type="checkbox" data-own="${i}" ${d.track ? 'checked' : ''}>مواعيد منفصلة للزرعة دي</label>`}
      ${d.track ? `<div class="grid3" style="margin-top:12px">${dateFields('i' + i, d.track.timeline)}</div>` : ''}
    </div>`;
  }).join('') || '<p class="muted">اختار سن أو أكتر من الرسم.</p>';
  draft.forEach((d, i) => { if (d.track) lastPlacement['i' + i] = d.track.timeline.placement; });
  renderOldNote();
  $('sharedBlock').hidden = draft.length > 0 && draft.every(d => d.track);
}
/* Notes written on the whole case, before every implant had its own, stay until they are moved. */
function renderOldNote() {
  $('oldNote').hidden = !$('notes').value.trim();
  $('oldNoteTo').innerHTML = draft.map((d, i) => `<button type="button" class="btn sm" data-note-to="${i}">انقلها لـ ${d.num ? '#' + d.num : quadOf(d.quad).label + ' ' + d.tooth}</button>`).join('');
}
function moveOldNote(i) {
  draft[i].note = [draft[i].note, $('notes').value.trim()].filter(Boolean).join('\n');
  $('notes').value = '';
}
function toggleTooth(quad, tooth) {
  captureDraft();
  const at = draft.findIndex(d => d.quad === quad && d.tooth === tooth), key = quad + tooth;
  if (at > -1) removedDraft.set(key, draft.splice(at, 1)[0]);
  else if (removedDraft.has(key)) draft.push(removedDraft.get(key));
  else {
    const system = Object.keys(state.systems)[0] || '', z = state.systems[system]?.[0] || { width: '', length: '' };
    // A tooth added after the case has started gets its own dates.
    const started = editId && Object.values(draftDone).some(Boolean);
    draft.push({ num: 0, quad, tooth, system, width: z.width, length: z.length, abutmentLocation: LOCATIONS[0], failures: [], track: started ? emptyTrack() : null });
  }
  renderChart(); renderDraft();
}
const FIELDS = ['patientName', 'patientPhone', 'clinicName', 'notes'];
guardForm('caseDlg', () => { captureDraft(); return JSON.stringify([FIELDS.map(f => $(f).value), draft, readDates('shared')]); });
let fromEvent = null;
function openCase(id, ev) {
  fromEvent = ev ? ev.id : null;
  const c = id ? findCase(state, id) : null;
  editId = c ? c.id : null;
  original = c ? JSON.stringify(c) : '';
  $('caseTitle').textContent = c ? 'تعديل الحالة' : 'حالة جديدة';
  FIELDS.forEach(f => { $(f).value = c ? c[f] : ''; });
  if (ev) $('clinicName').value = ev.clinicName;
  const names = clinicNames(), cur = $('clinicName').value;
  $('clinicPick').innerHTML = `<option value="">اختار العيادة</option>${names.map((n, k) => `<option value="${k}" ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="new">عيادة جديدة…</option>`;
  $('clinicNew').hidden = true;
  draft = c ? clone(c.implants).map(i => ({ ...i, note: noteOf(c, i), timing: timingOf(c, i), lost: i.failures.map((_, n) => timingOf(c, i, n)) })) : [];
  originalExtra = c ? extraOf(state, c.id) : '';
  if (draft.length === 1 && $('notes').value.trim()) moveOldNote(0);
  draftDone = c ? clone(c.done) : emptyDone();
  removedDraft = new Map();
  if (ev) { $('patientName').value = ev.title; $('patientPhone').value = ev.phone; }
  setShared(c ? c.timeline : ev ? timelineFrom(ev.date) : emptyTimeline());
  renderChart(); renderDraft();
  forms.caseDlg.open();
}
async function saveCase(e) {
  e.preventDefault();
  captureDraft();
  const name = $('patientName').value.trim(), clinic = $('clinicName').value.trim();
  if (!name || !clinic) return toast('اكتب اسم المريض والعيادة');
  if (!draft.length) return toast('اختار سن واحد على الأقل من الرسم');
  const before = original ? JSON.parse(original) : null;
  const gone = before ? before.implants.filter(i => !draft.some(d => d.num === i.num)) : [];
  if (gone.length && !(await ask(`هتشيل ${gone.map(i => '#' + i.num).join(' و ')} من الحالة بكل مواعيدها وسجلها. تكمل؟`, { title: 'شيل زرعة', ok: 'شيلها واحفظ', danger: true }))) return;
  if (before) {
    const raw = store.get(KEY);
    let cur = state;
    try { if (raw) cur = parseState(raw); } catch (_) {}
    if ((JSON.stringify(findCase(cur, editId)) !== original || extraOf(cur, editId) !== originalExtra) && !(await ask('الحالة دي اتعدّلت أو اتمسحت من مكان تاني وإنت فاتحها. تحفظ نسختك مكانها؟', { ok: 'احفظ نسختي', danger: true }))) return;
  }
  const shared = normTimeline(readDates('shared')), now = today();
  commit(s => {
    let n = Math.max(s.nextImplantNum, maxNum(s.cases) + 1);
    const past = t => { if (t.timeline.placement && t.timeline.placement < now) t.done.placement = true; };
    const obj = {
      id: editId || uid('c_'), patientName: name, patientPhone: cleanPhone($('patientPhone').value), clinicName: clinic,
      timeline: shared, done: draftDone, notes: $('notes').value.trim(),
      implants: draft.map(d => {
        const i = { ...clone(d), num: d.num || n++, width: cleanDim(d.width), length: cleanDim(d.length) };
        delete i.note; delete i.timing; delete i.lost;
        if (i.track) { i.track.timeline = normTimeline(i.track.timeline); if (!d.num) past(i.track); }
        return i;
      })
    };
    s.notes[obj.id] = Object.fromEntries(draft.map(d => [noteKey(d), d.note || '']));
    s.timing[obj.id] = Object.fromEntries(draft.flatMap(d => [[noteKey(d), d.timing || ''], ...(d.lost || []).map((v, n) => [noteKey(d) + '@' + n, v])]));
    if (!before) past(obj);
    if (before?.legacyFailure) obj.legacyFailure = before.legacyFailure;
    s.nextImplantNum = Math.max(s.nextImplantNum, n);
    if ((!before || before.clinicName !== clinic) && !s.clinics.some(c => c.name === clinic)) s.clinics.push({ id: uid('cl_'), name: clinic, area: '' });
    const at = s.cases.findIndex(c => c.id === obj.id);
    if (at > -1) s.cases[at] = obj; else s.cases.unshift(obj);
    const ev = fromEvent && s.events.find(x => x.id === fromEvent);
    if (ev) ev.caseId = obj.id;
  });
  forms.caseDlg.close();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if (!memoryOnly && !blocked) toast('الحالة اتحفظت');
  if (draft.length > (before ? before.implants.length : 0)) cheer('money');
}
$('caseForm').addEventListener('submit', saveCase);
$('chart').addEventListener('click', e => { const b = e.target.closest('.tooth'); if (b) toggleTooth(b.dataset.quad, +b.dataset.tooth); });
$('caseForm').addEventListener('change', e => {
  const t = e.target, d = draft[t.dataset.i];
  if (t.dataset.step === 'placement') return placementChanged(t.dataset.scope, false);
  if (t.dataset.own !== undefined) {
    captureDraft();
    const x = draft[t.dataset.own];
    x.track = t.checked ? { timeline: readDates('shared'), done: x.num ? clone(draftDone) : emptyDone() } : null;
    return renderDraft();
  }
  if (!d) return;
  captureDraft();
  if (t.dataset.k === 'system') { d.system = t.value; const z = state.systems[t.value]?.[0]; d.width = z?.width || ''; d.length = z?.length || ''; renderDraft(); }
  else if (t.dataset.k === 'preset') { const z = state.systems[d.system]?.[t.value]; if (t.value !== '' && z) { d.width = z.width; d.length = z.length; } renderDraft(); }
  else if (t.dataset.k === 'abutmentLocation') d.abutmentLocation = t.value;
});
$('caseForm').addEventListener('input', e => {
  const t = e.target, d = draft[t.dataset.i];
  if (d && t.dataset.k === 'note') { d.note = t.value; return; }
  if (!d || (t.dataset.k !== 'width' && t.dataset.k !== 'length')) return;
  d[t.dataset.k] = cleanDim(t.value);
  const at = (state.systems[d.system] || []).findIndex(z => z.width === d.width && z.length === d.length);
  document.querySelector(`[data-i="${t.dataset.i}"][data-k=preset]`).value = at < 0 ? '' : at;
});
$('caseForm').addEventListener('click', async e => {
  const to = e.target.closest('[data-note-to]');
  if (to) { captureDraft(); moveOldNote(+to.dataset.noteTo); renderDraft(); return document.querySelector(`[data-i="${to.dataset.noteTo}"][data-k=note]`).focus(); }
  const when = e.target.closest('[data-timing]');
  if (when) { // tapping the chosen one again clears it
    const d = draft[when.dataset.at];
    d.timing = d.timing === when.dataset.timing ? '' : when.dataset.timing;
    return when.parentElement.querySelectorAll('[data-timing]').forEach(x => x.setAttribute('aria-pressed', x.dataset.timing === d.timing));
  }
  const b = e.target.closest('[data-undo]');
  if (!b) return;
  if (!(await ask('هنشيل آخر فشل ونرجّع الزرعة بمواعيدها ومقاسها قبله. التراجع يتثبت لما تحفظ الحالة.', { title: 'التراجع عن الفشل', ok: 'تراجع' }))) return;
  captureDraft();
  const d = draft[b.dataset.undo], f = d.failures.pop();
  d.timing = d.lost?.[d.failures.length] || ''; d.lost = (d.lost || []).slice(0, d.failures.length);
  d.track = f.undo.track; d.system = f.system; d.width = f.width; d.length = f.length;
  renderDraft();
});
$('clinicPick').onchange = () => {
  const p = $('clinicPick'), fresh = p.value === 'new';
  $('clinicNew').hidden = !fresh;
  $('clinicName').value = fresh || !p.value ? '' : p.selectedOptions[0].textContent;
  if (fresh) $('clinicName').focus();
};
$('recalc').onclick = async () => {
  if (!iso(readDates('shared').placement)) return toast('اكتب تاريخ وضع الزرعة الأول');
  if (await ask('كل المواعيد المشتركة هتتحسب من جديد من تاريخ الوضع، حتى اللي عدّلتها بإيدك.', { title: 'إعادة حساب المواعيد', ok: 'احسب' })) placementChanged('shared', true);
};

/* ---------- failure form ---------- */
let failRef = null;
const FAIL = ['failRemoval', 'failReason', 'failNew', 'failSystem', 'failWidth', 'failLength'];
guardForm('failDlg', () => JSON.stringify(FAIL.map(f => $(f).value)));
function openFailure(id, num) {
  const c = findCase(state, id), i = c?.implants.find(x => x.num === num);
  if (!i) return;
  failRef = { id, num };
  $('failTitle').textContent = `فشل الزرعة #${num}، ${c.patientName}`;
  $('failNote').textContent = c.implants.length > 1 ? 'باقي زرعات الحالة مواعيدها وعلاماتها مش هتتغير.' : 'المراحل هتبدأ من الأول للزرعة الجديدة، والسجل القديم هيفضل محفوظ.';
  $('failRemoval').value = today(); $('failReason').value = ''; $('failNew').value = ''; $('failTiming').value = '';
  $('failSystem').innerHTML = [...new Set([i.system, ...Object.keys(state.systems)])].map(s => `<option value="${esc(s)}">${esc(s || '-')}</option>`).join('');
  $('failSystem').value = i.system; $('failWidth').value = i.width; $('failLength').value = i.length;
  forms.failDlg.open();
}
$('failForm').addEventListener('submit', e => {
  e.preventDefault();
  const removal = iso($('failRemoval').value), fresh = iso($('failNew').value);
  if (!removal) return toast('اكتب تاريخ إزالة الزرعة');
  if (fresh && fresh < removal) return toast('تاريخ الزرعة الجديدة لازم يكون بعد الإزالة');
  const ok = commit(s => {
    const c = findCase(s, failRef.id), i = c?.implants.find(x => x.num === failRef.num);
    if (!i) return false;
    i.failures.push({
      removalDate: removal, reason: $('failReason').value.trim(), newImplantDate: fresh,
      previousPlacement: (i.track ? i.track.timeline : c.timeline).placement,
      system: i.system, width: i.width, length: i.length, undo: { track: i.track }
    });
    i.track = { timeline: fresh ? timelineFrom(fresh) : emptyTimeline(), done: emptyDone() };
    if (fresh && fresh < today()) i.track.done.placement = true;
    s.timing[c.id] = { ...s.timing[c.id], [noteKey(i) + '@' + (i.failures.length - 1)]: timingOf(c, i), [noteKey(i)]: $('failTiming').value };
    i.system = $('failSystem').value; i.width = cleanDim($('failWidth').value); i.length = cleanDim($('failLength').value);
  });
  forms.failDlg.close();
  toast(ok ? 'الفشل اتسجل على الزرعة' : 'الزرعة دي مش موجودة، يمكن اتمسحت من مكان تاني');
  if (ok) cheer('sad', 'failed');
});

/* ---------- settings ---------- */
let tab = 'data', clinicEdit = null;
/* Themes: the colours live in style.css under [data-skin=<id>]; `bar` is the phone's status bar. */
const SKINS = [
  { id: 'classic', name: 'الأساسي', bar: '#0b3533', swatch: ['#0b3533', '#0e4a47', '#c79a45', '#eef2f1'] },
  { id: 'ramadan', name: 'رمضان', bar: '#1e1a4a', swatch: ['#1e1a4a', '#463a92', '#e2bd6a', '#d9574f'] }
];
function applySkin() {
  const s = SKINS.find(x => x.id === store.get(SKIN)) || SKINS[0];
  document.documentElement.dataset.skin = s.id;
  document.querySelector('meta[name=theme-color]').content = s.bar;
}
applySkin();
window.addEventListener('storage', e => { if (e.key === SKIN) applySkin(); });
const lookHTML = () => { const cur = document.documentElement.dataset, dark = cur.theme === 'dark'; return `<h3>الثيم</h3>
  <div class="skins">${SKINS.map(s => `<button type="button" class="skin" data-act="skin" data-skin="${s.id}" aria-pressed="${s.id === cur.skin}"><span class="swatch">${s.swatch.map(c => `<i style="background:${c}"></i>`).join('')}</span>${s.name}</button>`).join('')}</div>
  <div class="block"><h3>الإضاءة</h3><div class="chips"><button type="button" class="pill" data-act="mode" data-mode="light" aria-pressed="${!dark}">فاتح</button><button type="button" class="pill" data-act="mode" data-mode="dark" aria-pressed="${dark}">داكن</button></div></div>${palHTML()}
  <p class="muted">الاختيار بيتحفظ على الجهاز ده، فكل جهاز ممكن يبقى له ثيم. الكارت المطبوع مش بيتغير.</p>`; };
let drawnKey = '';
const settingsKey = () => JSON.stringify([state.week, state.systems, state.clinics, state.cases, clinicEdit, tab]);
function renderSettings() {
  drawnKey = settingsKey();
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  const names = Object.keys(state.systems);
  $('settingsBody').innerHTML = tab === 'look' ? lookHTML() : tab === 'hours' ? hoursHTML() : tab === 'data' ? `
    ${accountHTML()}<h3>النسخ الاحتياطي</h3><p class="muted">${session ? 'حالاتك على حسابك وعلى الجهاز ده. نسخة JSON كل فترة أمان زيادة لو حاجة اتمسحت بالغلط.' : 'بياناتك محفوظة على الجهاز ده بس ومش بتتبعت لأي مكان. نزّل نسخة كل أسبوع واحفظها بره الجهاز.'}</p>
    <div class="chips"><button type="button" class="btn main" data-act="backup">تنزيل نسخة JSON</button>${canShare() ? '<button type="button" class="btn" data-act="share">مشاركة النسخة</button>' : ''}<button type="button" class="btn" data-act="import">استيراد JSON</button><button type="button" class="btn" data-act="csv">تصدير CSV</button></div>
    <div class="block"><h3>النسخ التلقائية على الجهاز</h3>${snapshots().map((s, k) => `<div class="due"><span class="who" style="flex:1">${longDate(localISO(new Date(s.at)))}، <span class="ltr">${new Date(s.at).toTimeString().slice(0, 5)}</span></span><button type="button" class="btn sm" data-act="restore" data-k="${k}">رجوع ليها</button></div>`).join('') || '<p class="muted">أول نسخة هتتاخد مع تعديلاتك الجاية.</p>'}</div>
    <div class="block"><h3>تثبيت التطبيق</h3>${installEvent ? '<button type="button" class="btn main" data-act="install">تثبيت على الجهاز</button>' : `<p class="muted">${matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'التطبيق متثبت.' : 'التثبيت محتاج فتح التطبيق من رابط HTTPS. على الآيفون: زرار المشاركة في Safari، وبعدها "إضافة إلى الشاشة الرئيسية".'}</p>`}</div>`
  : tab === 'systems' ? `
    <div class="grid3"><label class="f wide">سيستم جديد<input class="field" id="sysName" placeholder="Straumann BLX"></label><label class="f">العرض<input class="field" id="sysW" dir="ltr" inputmode="decimal" placeholder="4.1"></label><label class="f">الطول<input class="field" id="sysL" dir="ltr" inputmode="decimal" placeholder="10"></label><button type="button" class="btn main" data-act="sys-add">إضافة السيستم</button></div>
    ${names.map((n, k) => `<div class="row"><div class="row-head"><b class="ltr">${esc(n)}</b><button type="button" class="btn sm danger" style="margin-inline-start:auto" data-act="sys-del" data-k="${k}">حذف</button></div>
      <div class="chips">${state.systems[n].map((z, j) => `<span class="chip"><span class="ltr">${esc(sizeText(z))}</span><button type="button" data-act="size-del" data-k="${k}" data-j="${j}" aria-label="حذف مقاس ${esc(sizeText(z))}">×</button></span>`).join('')}</div>
      <div class="grid3" style="margin-top:10px"><label class="f">العرض<input class="field" id="w${k}" dir="ltr" inputmode="decimal"></label><label class="f">الطول<input class="field" id="l${k}" dir="ltr" inputmode="decimal"></label><button type="button" class="btn" data-act="size-add" data-k="${k}">إضافة مقاس</button></div></div>`).join('')}`
  : `<div class="grid3"><label class="f">اسم العيادة<input class="field" id="clName"></label><label class="f">المنطقة<input class="field" id="clArea"></label><button type="button" class="btn main" data-act="cl-save">${clinicEdit ? 'حفظ التعديل' : 'إضافة العيادة'}</button>${clinicEdit ? '<button type="button" class="btn" data-act="cl-cancel">إلغاء</button>' : ''}</div>
    ${state.clinics.map(c => `<div class="row"><div class="row-head" style="margin:0"><b>${esc(c.name)}</b><span class="muted">${esc(c.area)}</span><span class="tag">${state.cases.filter(x => x.clinicName === c.name).length} حالة</span><span style="margin-inline-start:auto" class="chips"><button type="button" class="btn sm" data-act="cl-edit" data-id="${esc(c.id)}">تعديل</button><button type="button" class="btn sm danger" data-act="cl-del" data-id="${esc(c.id)}">حذف</button></span></div></div>`).join('')}`;
  const ce = tab === 'clinics' && clinicEdit && state.clinics.find(c => c.id === clinicEdit);
  if (ce) { $('clName').value = ce.name; $('clArea').value = ce.area; }
}
const settingsActs = {
  'sys-add'() {
    const n = $('sysName').value.trim(), z = normSize({ width: $('sysW').value, length: $('sysL').value }), has = z.width || z.length;
    if (!n) return toast('اكتب اسم السيستم');
    if (own(state.systems, n)) return toast('السيستم موجود، ضيف المقاس من عنده تحت');
    commit(s => { s.systems[n] = has ? [z] : []; }); toast('السيستم اتضاف');
  },
  async 'sys-del'(d) {
    const n = Object.keys(state.systems)[d.k], used = state.cases.filter(c => c.implants.some(i => i.system === n)).length;
    if (await ask(`حذف "${n}" من القائمة؟${used ? `\nمستخدم في ${used} حالة، وهيفضل مكتوب فيها.` : ''}`, { title: 'حذف سيستم', ok: 'حذف', danger: true })) commit(s => { delete s.systems[n]; });
  },
  'size-add'(d) {
    const n = Object.keys(state.systems)[d.k], z = normSize({ width: $('w' + d.k).value, length: $('l' + d.k).value });
    if (!z.width || !z.length) return toast('اكتب العرض والطول');
    if (state.systems[n].some(x => x.width === z.width && x.length === z.length)) return toast('المقاس ده موجود');
    commit(s => { if (!own(s.systems, n)) return false; s.systems[n].push(z); });
  },
  async 'size-del'(d) {
    const n = Object.keys(state.systems)[d.k], z = state.systems[n][d.j];
    if (await ask(`حذف مقاس ${sizeText(z)} من ${n}؟`, { title: 'حذف مقاس', ok: 'حذف', danger: true })) commit(s => { if (!own(s.systems, n)) return false; s.systems[n] = s.systems[n].filter(x => x.width !== z.width || x.length !== z.length); });
  },
  'cl-save'() {
    const name = $('clName').value.trim(), area = $('clArea').value.trim(), id = clinicEdit;
    if (!name) return toast('اكتب اسم العيادة');
    if (state.clinics.some(c => c.name === name && c.id !== id)) return toast('فيه عيادة بنفس الاسم');
    commit(s => {
      const c = s.clinics.find(x => x.id === id);
      if (!c) { s.clinics.push({ id: uid('cl_'), name, area }); return; }
      [...s.cases, ...s.events].forEach(x => { if (x.clinicName === c.name) x.clinicName = name; });
      c.name = name; c.area = area;
    });
    clinicEdit = null; toast('العيادة اتحفظت');
  },
  'cl-edit'(d) { clinicEdit = d.id; },
  'cl-cancel'() { clinicEdit = null; },
  async 'cl-del'(d) {
    const c = state.clinics.find(x => x.id === d.id), used = state.cases.filter(x => x.clinicName === c.name).length;
    if (await ask(`حذف "${c.name}" من القائمة؟${used ? `\nعليها ${used} حالة، والحالات هتفضل موجودة.` : ''}`, { title: 'حذف عيادة', ok: 'حذف', danger: true })) { commit(s => { s.clinics = s.clinics.filter(x => x.id !== d.id); }); if (clinicEdit === d.id) clinicEdit = null; }
  },
  async restore(d) {
    const s = snapshots()[d.k];
    let next;
    try { next = parseState(s.data); } catch (_) { return toast('النسخة دي مش سليمة'); }
    if (await ask(`الرجوع لنسخة فيها ${next.cases.length} حالة بدل ${state.cases.length} حالة دلوقتي؟ الوضع الحالي هيتحفظ كنسخة تلقائية.`, { title: 'الرجوع لنسخة', ok: 'رجوع' })) { replaceAll(next); toast('رجعنا للنسخة'); }
  }
};
function replaceAll(next) { takeSnapshot(true); commit(s => { Object.keys(s).forEach(k => delete s[k]); Object.assign(s, next); }); }

/* ---------- export / import ---------- */
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const backupName = () => `ImplantLog-backup-${today()}.json`;
const backupText = () => JSON.stringify(state, null, 2);
const markBackup = () => { store.set(META, JSON.stringify({ lastBackup: Date.now(), changes: 0 })); renderBanners(); };
const shareFile = () => new File([backupText()], backupName(), { type: 'application/json' });
function canShare() { try { return matchMedia('(pointer:coarse)').matches && !!navigator.canShare && navigator.canShare({ files: [shareFile()] }); } catch (_) { return false; } }
function csv() {
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [['Implant#','Patient','Phone','Clinic','Palmer','System','Width','Length','Abutment','Timing','Placement','FU1','FU2','FU3','Healing','Impression','Crown','CrownDone','CompletedSteps','WrongSteps','FailureCount','Failures','Notes','CaseNotes']];
  state.cases.forEach(c => c.implants.forEach(i => {
    const t = i.track || c, fs = [...i.failures, ...(c.legacyFailure ? [c.legacyFailure] : [])];
    rows.push(['#' + i.num, c.patientName, c.patientPhone, c.clinicName, quadOf(i.quad).label + ' ' + i.tooth, i.system, i.width, i.length, i.abutmentLocation, TIMING[timingOf(c, i)] || '',
      ...STEPS.map(s => t.timeline[s.key]), t.done.crown ? 'Yes' : 'No', ...[true, 'bad'].map(v => STEPS.filter(s => t.done[s.key] === v).map(s => s.label).join(' | ')),
      i.failures.length, fs.map(f => `${f.removalDate} ${f.reason}${f === c.legacyFailure ? ' (الزرعة غير محددة)' : ''}`.trim()).join(' | '), noteOf(c, i), c.notes]);
  }));
  download(new Blob(['\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), `ImplantLog-${today()}.csv`);
}
$('importFile').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  let next;
  try { next = parseState(await f.text()); } catch (_) { return toast('الملف ده مش نسخة JSON سليمة من التطبيق'); }
  if (!(await ask(`الملف فيه ${next.cases.length} حالة و${next.clinics.length} عيادة و${next.events.length} ميعاد. هيحل محل بياناتك الحالية (${state.cases.length} حالة)، والحالية هتتحفظ كنسخة تلقائية.`, { title: 'استيراد نسخة', ok: 'استيراد' }))) return;
  replaceAll(next);
  if ($('settingsDlg').open) renderSettings();
  toast('النسخة اتستوردت');
});

/*CARD*/
/*CALENDAR*/
/*SYNC*/
/* ---------- actions ---------- */
let installEvent = null;
const acts = {
  ...calendarActs,
  new: () => openCase(null),
  edit: d => openCase(d.id),
  fail: d => openFailure(d.id, +d.num),
  step: d => toggleStep(d.id, d.track, d.step),
  more: d => { openDays.has(d.key) ? openDays.delete(d.key) : openDays.add(d.key); render(); },
  clear: () => { filter = 'all'; $('search').value = ''; $('clinicFilter').value = ''; render(); },
  goto: d => {
    if (!$('case-' + d.id)) acts.clear();
    const el = $('case-' + d.id);
    el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600);
  },
  async del(d) {
    const c = findCase(state, d.id);
    if (await ask(`حذف حالة "${c.patientName}" وكل زرعاتها؟`, { title: 'حذف حالة', ok: 'حذف', danger: true })) { takeSnapshot(true); commit(s => { s.cases = s.cases.filter(x => x.id !== d.id); }); toast('الحالة اتحذفت. تقدر ترجّعها من النسخ التلقائية في الإعدادات'); }
  },
  assign: d => commit(s => {
    const c = findCase(s, d.id), i = c?.implants.find(x => x.num === +d.num);
    if (!i || !c.legacyFailure) return false;
    attachOldFailure(c, i, c.legacyFailure); delete c.legacyFailure;
  }),
  card: d => openCard(d.id),
  'card-close': () => $('cardDlg').close(),
  'card-print': printCard,
  'card-pdf': () => { download(card.file, card.file.name); toast('ملف الـ PDF اتنزّل'); },
  'card-share': async () => { try { await navigator.share({ files: [card.file] }); } catch (_) {} },
  settings: () => { clinicEdit = null; renderSettings(); $('settingsDlg').showModal(); },
  'close-settings': () => $('settingsDlg').close(),
  'close-case': () => forms.caseDlg.tryClose(),
  'close-fail': () => forms.failDlg.tryClose(),
  backup: () => { download(new Blob([backupText()], { type: 'application/json' }), backupName()); markBackup(); toast('النسخة اتنزّلت، احفظها بره الجهاز'); },
  share: async () => { try { await navigator.share({ files: [shareFile()] }); markBackup(); } catch (_) {} },
  import: () => $('importFile').click(),
  csv,
  'bad-save': () => download(new Blob([store.get(BAD) || ''], { type: 'text/plain' }), 'implants-damaged.txt'),
  'demo-reset': () => { knownEvents = knownWeek = knownNotes = knownTiming = null; [KEY, SNAP, META].forEach(k => store.del(k)); state = normalize(CLOUD.demo()); render(); toast('رجعت البيانات الوهمية زي ما كانت'); },
  'bad-drop': async () => { if (await ask('مسح الأصل التالف نهائي؟ نزّله الأول لو فيه حاجة محتاجها.', { ok: 'مسح', danger: true })) { store.del(BAD); renderBanners(); } },
  install: async () => { const e = installEvent; installEvent = null; await e.prompt(); renderSettings(); },
  skin: d => { store.set(SKIN, d.skin); applySkin(); renderSettings(); },
  pal: d => { pal.muted = !d.on; store.set(PAL, d.on ? 'on' : 'off'); renderSettings(); palStart(); },
  mode: d => { if ((document.documentElement.dataset.theme === 'dark') !== (d.mode === 'dark')) acts.theme(); renderSettings(); },
  theme: () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; store.set(THEME, t); }
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act],[data-filter],[data-tab]');
  if (!b) return;
  if (b.dataset.filter) { filter = b.dataset.filter; return render(); }
  if (b.dataset.tab) { tab = b.dataset.tab; clinicEdit = null; return renderSettings(); }
  const sa = settingsActs[b.dataset.act];
  if (sa) {
    const top = $('settingsBody').scrollTop;
    await sa(b.dataset);
    // A refused entry keeps what was typed: redraw only when something changed.
    if (!locked() && settingsKey() !== drawnKey) renderSettings();
    $('settingsBody').scrollTop = top;
    return;
  }
  const cell = b.dataset.act === 'cal-day' && b.dataset.day;
  const focus = b.dataset.act === 'step' && [b.dataset.id, b.dataset.track, b.dataset.step];
  await acts[b.dataset.act]?.(b.dataset);
  if (cell) document.querySelector(`.cell[data-day="${cell}"]`)?.focus({ preventScroll: true });
  if (focus) [...document.querySelectorAll('.step')].find(x => x.dataset.id === focus[0] && x.dataset.track === focus[1] && x.dataset.step === focus[2])?.focus({ preventScroll: true });
});
$('settingsDlg').addEventListener('mousedown', e => { if (e.target === $('settingsDlg')) $('settingsDlg').close(); });
$('search').addEventListener('input', render);
$('clinicFilter').addEventListener('change', render);
let day = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && day !== today()) { day = today(); render(); } });

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if ($('settingsDlg').open) renderSettings(); });
if (!CLOUD.demo && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {});
if (session) syncState = 'busy';
showGate();
if (session) sync().then(render);
})();
