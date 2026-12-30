/* ---------- account and sync ----------
   Each case is one Firestore document under users/<uid>/items. The device keeps a full copy, so
   everything works offline. `base` is what the device and the account last agreed on; comparing
   against it tells which side changed, and edits on both sides are merged field by field. */
const SESSION = KEY + '_session', BASE = KEY + '_base';
const cloudOn = !!(CLOUD.apiKey && CLOUD.projectId);
const API = CLOUD.api || { auth: 'https://identitytoolkit.googleapis.com/v1', token: 'https://securetoken.googleapis.com/v1', db: 'https://firestore.googleapis.com/v1' };
let session = cloudOn ? store.json(SESSION, null) : null, idToken = null, idTokenEnds = 0;
let syncState = 'wait', lastSync = 0, syncTimer = 0;
const locked = () => cloudOn && !session;

class CloudError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }
async function call(url, body, token, form) {
  const res = await fetch(url, {
    method: 'POST', signal: AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined,
    headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: form ? new URLSearchParams(body) : JSON.stringify(body)
  });
  const out = await res.json().catch(() => ({}));
  const err = out.error || (Array.isArray(out) && out[0]?.error);
  if (!res.ok || err) throw new CloudError(String(err?.status && !url.startsWith(API.auth) ? err.status : err?.message || err || res.status), res.status);
  return out;
}
async function signIn(email, password) {
  const r = await call(`${API.auth}/accounts:signInWithPassword?key=${CLOUD.apiKey}`, { email, password, returnSecureToken: true });
  idToken = r.idToken; idTokenEnds = Date.now() + (r.expiresIn - 120) * 1000;
  return { uid: r.localId, email: r.email, refresh: r.refreshToken };
}
async function token() {
  if (idToken && Date.now() < idTokenEnds) return idToken;
  try {
    const r = await call(`${API.token}/token?key=${CLOUD.apiKey}`, { grant_type: 'refresh_token', refresh_token: session.refresh }, null, true);
    idToken = r.id_token; idTokenEnds = Date.now() + (r.expires_in - 120) * 1000;
    if (session && r.refresh_token !== session.refresh) { session.refresh = r.refresh_token; store.set(SESSION, JSON.stringify(session)); }
    return idToken;
  } catch (e) {
    if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(e.code)) { lock(); throw new CloudError('SIGNED_OUT'); }
    throw e;
  }
}

/* ---------- merging ---------- */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const itemKey = x => isObj(x) ? ('quad' in x ? `${x.num}|${x.quad}|${x.tooth}` : 'id' in x ? x.id : null) : null;
function merge3(b, l, r) {
  if (same(l, r) || same(r, b)) return l;
  if (same(l, b)) return r;
  if (isObj(l) && isObj(r)) {
    const o = {};
    new Set([...Object.keys(l), ...Object.keys(r)]).forEach(k => { const v = merge3(b?.[k], l[k], r[k]); if (v !== undefined) o[k] = v; });
    return o;
  }
  if (Array.isArray(l) && Array.isArray(r) && [...l, ...r].every(x => itemKey(x) !== null)) {
    const by = a => new Map((Array.isArray(a) ? a : []).map(x => [itemKey(x), x])), B = by(b), Lm = by(l), Rm = by(r);
    return [...new Set([...Lm.keys(), ...Rm.keys()])].map(k => merge3(B.get(k), Lm.get(k), Rm.get(k))).filter(x => x !== undefined);
  }
  // Both sides changed the same value: this device wins, except that a deletion never beats an edit.
  return l === undefined ? r : l;
}
const SETTINGS = 'settings';
const settingsOf = s => ({ clinics: s.clinics, systems: s.systems, nextImplantNum: s.nextImplantNum });
const HOURS = 'h:hours', WEEKLY = 'w:week';
/* Calendar documents carry `evAt` instead of `at`: a device still running the version from before
   the calendar never receives them, so it cannot mistake them for cases. */
const isCal = k => k === HOURS || k.startsWith('e:');
// Per-day hours, then notes (`n:` + case id) and timing (`t:` + case id) per implant, came later still, so each gets a stamp of their own for the same reason.
const stampOf = k => k.startsWith('n:') ? 'ntAt' : k.startsWith('t:') ? 'tmAt' : k === WEEKLY ? 'wkAt' : isCal(k) ? 'evAt' : 'at';
const itemsOf = s => new Map([[SETTINGS, settingsOf(s)], [HOURS, s.hours], [WEEKLY, s.week], ...s.cases.map(c => ['c:' + c.id, c]), ...s.events.map(e => ['e:' + e.id, e]), ...Object.entries(s.notes).map(([id, v]) => ['n:' + id, v]), ...Object.entries(s.timing).map(([id, v]) => ['t:' + id, v])]);
const docId = k => 'k' + encodeURIComponent(k).replace(/\./g, '%2E');

/* Applies what came from the account to `s`; returns the new state. */
function applyRemote(s, base, remote) {
  const local = itemsOf(s), order = s.cases.map(c => c.id), out = new Map(local);
  const fresh = new Set();
  s.cases.forEach(c => { const b = base['c:' + c.id]?.v; c.implants.forEach(i => { if (!b?.implants?.some(x => x.num === i.num)) fresh.add(c.id + '|' + itemKey(i)); }); });
  remote.forEach((r, k) => {
    const b = base[k]?.v, l = local.get(k);
    if (k === SETTINGS) {
      const v = b || !s.cases.length ? merge3(b ?? l, l, r.v) : { ...r.v, systems: { ...l.systems, ...r.v.systems }, clinics: [...r.v.clinics, ...l.clinics.filter(c => !r.v.clinics.some(x => x.name === c.name))] };
      out.set(k, { ...v, nextImplantNum: Math.max(l.nextImplantNum, r.v.nextImplantNum || 1) });
      return;
    }
    if ((k === HOURS || k === WEEKLY) && !b && r.v) { out.set(k, r.v); return; }
    const v = merge3(b, l, r.v ?? undefined);
    if (v === undefined) out.delete(k); else out.set(k, v);
    if (k.startsWith('c:')) r.v?.implants.forEach(i => fresh.delete(k.slice(2) + '|' + itemKey(i)));
  });
  const pick = p => [...out].filter(([k]) => k.startsWith(p)).map(([, v]) => v), cases = pick('c:');
  const byCase = p => Object.fromEntries([...out].filter(([k]) => k.startsWith(p)).map(([k, v]) => [k.slice(2), v]));
  const pos = c => { const n = order.indexOf(c.id); return n < 0 ? -1 : n; };
  cases.sort((a, b) => pos(a) - pos(b));
  const next = normalize({ version: 3, ...out.get(SETTINGS), hours: out.get(HOURS), week: out.get(WEEKLY), events: pick('e:'), notes: byCase('n:'), timing: byCase('t:'), cases });
  // Two devices can hand out the same number while offline: the newcomer on this device moves on.
  const used = new Set(), moved = [];
  next.cases.forEach(c => c.implants.forEach(i => { if (!fresh.has(c.id + '|' + itemKey(i))) used.add(i.num); }));
  next.cases.forEach(c => c.implants.forEach(i => {
    if (!fresh.has(c.id + '|' + itemKey(i))) return;
    if (used.has(i.num)) { const old = i.num; i.num = Math.max(next.nextImplantNum, ...used) + (used.has(next.nextImplantNum) ? 1 : 0); next.nextImplantNum = i.num + 1; moved.push([old, i.num]); }
    used.add(i.num);
  }));
  return { next: normalize(next), moved };
}

/* ---------- talking to Firestore ---------- */
const dbRoot = () => `projects/${CLOUD.projectId}/databases/(default)/documents`;
async function pull(b) {
  // Notes and timing first: they must never arrive ahead of their case, or they would look like they belong to none.
  const [n, t] = await Promise.all([pullBy('ntAt', b.noteCursor), pullBy('tmAt', b.timingCursor)]);
  const [a, c, w] = await Promise.all([pullBy('at', b.cursor), pullBy('evAt', b.calCursor), pullBy('wkAt', b.weekCursor)]);
  return { items: new Map([...a.items, ...c.items, ...w.items, ...n.items, ...t.items]), noteLast: n.last, timingLast: t.last, last: a.last, calLast: c.last, weekLast: w.last };
}
async function pullBy(stamp, cursor) {
  // A little overlap, so a write that landed late on another device is never skipped.
  const since = cursor ? new Date(Date.parse(cursor) - 5 * 60e3).toISOString() : null;
  const rows = await call(`${API.db}/${dbRoot()}/users/${session.uid}:runQuery`, { structuredQuery: {
    from: [{ collectionId: 'items' }], orderBy: [{ field: { fieldPath: stamp } }],
    ...(since ? { where: { fieldFilter: { field: { fieldPath: stamp }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: since } } } } : {})
  } }, await token());
  const items = new Map();
  let last = cursor;
  rows.forEach(({ document: d }) => {
    if (!d) return;
    const f = d.fields;
    items.set(f.k.stringValue, { v: f.del?.booleanValue ? null : JSON.parse(f.data.stringValue), rev: d.updateTime });
    last = f[stamp].timestampValue;
  });
  return { items, last };
}
async function push(list) {
  const r = await call(`${API.db}/${dbRoot()}:commit`, { writes: list.map(({ k, v, rev }) => ({
    update: { name: `${dbRoot()}/users/${session.uid}/items/${docId(k)}`, fields: { k: { stringValue: k }, del: { booleanValue: v === null }, data: { stringValue: v === null ? '' : JSON.stringify(v) } } },
    updateTransforms: [{ fieldPath: stampOf(k), setToServerValue: 'REQUEST_TIME' }],
    currentDocument: rev ? { updateTime: rev } : { exists: false }
  })) }, await token());
  return r.writeResults.map(w => w.updateTime || r.commitTime);
}
function storedState() { const raw = store.get(KEY); if (raw) { try { return parseState(raw); } catch (_) {} } return state; }
function readBase() {
  const b = store.json(BASE, null);
  // Without the matching local copy, an empty device would look like "everything was deleted".
  return b && b.uid === session?.uid && store.get(KEY) !== null ? b : { uid: session.uid, cursor: null, items: {} };
}
async function syncOnce() {
  for (let attempt = 0; attempt < 4; attempt++) {
    const who = session.uid, got = await pull(readBase());
    if (session?.uid !== who) return;
    // From here to the save nothing waits, so an edit cannot slip in between.
    const base = readBase(), before = storedState(), news = new Map();
    got.items.forEach((r, k) => { if (base.items[k]?.rev !== r.rev) news.set(k, r); });
    const { next, moved } = applyRemote(before, base.items, news);
    news.forEach((r, k) => { base.items[k] = { v: r.v, rev: r.rev }; });
    base.cursor = got.last; base.calCursor = got.calLast; base.weekCursor = got.weekLast; base.noteCursor = got.noteLast; base.timingCursor = got.timingLast;
    // `events` is missing when a tab from before the calendar wrote last: write it back.
    const raw = store.get(KEY) || '', changed = !same(next, before) || [/"events":\[/, /"week":\[/, /"notes":\{/, /"timing":\{/].some(x => !x.test(raw));
    if (changed && !store.set(KEY, JSON.stringify(next))) { store.del(SNAP); if (!store.set(KEY, JSON.stringify(next))) throw new CloudError('STORAGE'); }
    if (!store.set(BASE, JSON.stringify(base))) { store.del(SNAP); if (!store.set(BASE, JSON.stringify(base))) throw new CloudError('STORAGE'); }
    state = next; remember(next);
    if (moved.length) toast(`رقم زرعة اتكرر على جهاز تاني، فاتغير: ${moved.map(([a, b]) => `#${a} بقت #${b}`).join('، ')}`);
    if (changed) { render(); if (view === 'settings') renderSettings(); }

    const items = itemsOf(next), todo = [];
    items.forEach((v, k) => { if (!same(v, base.items[k]?.v)) todo.push({ k, v, rev: base.items[k]?.rev }); });
    Object.keys(base.items).forEach(k => { if (!items.has(k) && base.items[k].v !== null) todo.push({ k, v: null, rev: base.items[k].rev }); });
    try {
      for (let i = 0; i < todo.length; i += 200) {
        const part = todo.slice(i, i + 200), revs = await push(part);
        if (session?.uid !== who) return;
        const b = readBase();
        part.forEach((t, n) => { b.items[t.k] = { v: t.v, rev: revs[n] }; });
        if (!store.set(BASE, JSON.stringify(b))) throw new CloudError('STORAGE');
      }
      return;
    } catch (e) {
      // Another device wrote first: take its change, merge, try again.
      if (!/FAILED_PRECONDITION|ALREADY_EXISTS|ABORTED|NOT_FOUND/.test(e.code)) throw e;
    }
  }
  throw new CloudError('BUSY');
}
let running = null, again = false;
function sync() {
  if (!session || blocked) return Promise.resolve(false);
  if (running) { again = true; return running; }
  clearTimeout(syncTimer);
  setSync('busy');
  const job = () => syncOnce();
  running = (navigator.locks ? navigator.locks.request('implantlog-sync', job) : job())
    .then(() => { lastSync = Date.now(); setSync('ok'); return true; })
    .catch(e => { if (e.code !== 'SIGNED_OUT') setSync(e instanceof CloudError ? 'error' : 'offline', e.code); return false; })
    .finally(() => { running = null; if (again) { again = false; syncSoon(); } });
  return running;
}
function syncSoon(ms = 1200) { if (!session) return; clearTimeout(syncTimer); if (syncState === 'ok') setSync('wait'); syncTimer = setTimeout(sync, ms); }
const hasUnsynced = () => {
  if (!session) return false;
  const b = readBase().items, items = itemsOf(storedState());
  return [...items].some(([k, v]) => !same(v, b[k]?.v)) || Object.keys(b).some(k => !items.has(k) && b[k].v !== null);
};
function setSync(s, code) {
  syncState = s;
  const el = $('syncLine');
  el.hidden = !cloudOn || !session;
  el.dataset.state = s;
  el.textContent = { ok: 'متزامن مع حسابك', busy: 'بيزامن…', wait: 'فيه تعديل هيتزامن', offline: 'من غير نت، محفوظ على الجهاز', error: `المزامنة وقفت (${code || ''})، محفوظ على الجهاز` }[s];
}

/* ---------- login screen ----------
   Firebase accounts are emails, so a plain username stands for username@implantlog.example.com
   (example.com is reserved: no mail can ever be sent there). A real email works as it is. */
const USER_DOMAIN = '@implantlog.example.com';
const toEmail = u => { u = latinDigits(u).trim().toLowerCase(); return u.includes('@') ? u : u + USER_DOMAIN; };
const userName = e => e.endsWith(USER_DOMAIN) ? e.slice(0, -USER_DOMAIN.length) : e;
function showGate() {
  const on = locked();
  document.body.classList.toggle('locked', on);
  $('gate').hidden = !on;
  $('appMain').hidden = on;
  document.querySelectorAll('.app-only').forEach(e => { e.hidden = on; });
  if (on) {
    document.querySelectorAll('dialog[open]').forEach(d => { if (forms[d.id]) forms[d.id].leaving = true; d.close(); });
    ['cases', 'agendaCols', 'kpis', 'totals', 'agendaTabs', 'banners', 'draft', 'settingsBody', 'calView', 'evSlots'].forEach(id => { $(id).innerHTML = ''; });
  } else render();
  palStart();
  setSync(syncState);
}
function lock() { session = null; idToken = null; syncState = 'wait'; lastSync = 0; clearTimeout(syncTimer); store.del(SESSION); showGate(); }
const AUTH_TEXT = [
  [/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL/, 'اسم المستخدم أو الباسوورد غلط'],
  [/TOO_MANY_ATTEMPTS/, 'محاولات كتير. استنى شوية وجرّب تاني'],
  [/USER_DISABLED/, 'الحساب ده متوقف من Firebase'],
  [/OPERATION_NOT_ALLOWED|PASSWORD_LOGIN_DISABLED|CONFIGURATION_NOT_FOUND/, 'الدخول بالإيميل مش متفعّل في Firebase']
];
const authText = e => e instanceof CloudError ? (AUTH_TEXT.find(([r]) => r.test(e.code)) || [0, `الدخول ما نجحش (${e.code})`])[1] : 'مفيش اتصال بالنت. أول دخول على الجهاز محتاج نت';
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (CLOUD.demo) return demoGate(false);
  const user = $('loginEmail').value.trim(), email = toEmail(user), pass = $('loginPass').value, btn = $('loginBtn'), msg = $('loginMsg');
  if (!user || !pass) { msg.textContent = 'اكتب اسم المستخدم والباسوورد'; return; }
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || /[^\x21-\x7e]/.test(email)) { msg.textContent = 'اسم المستخدم حروف إنجليزي وأرقام من غير مسافات'; return; }
  btn.disabled = true; msg.textContent = '';
  try {
    const s = await signIn(email, pass), owner = store.json(BASE, null)?.uid;
    state = storedState();
    if (owner && owner !== s.uid) {
      if (!(await ask('الجهاز ده عليه حالات من حساب تاني. لو كملت هتتمسح من الجهاز، وأي تعديل منها ما اتزامنش هيضيع.', { title: 'حساب مختلف', ok: 'امسح وادخل', danger: true }))) { idToken = null; return; }
      wipeDevice();
    } else if (!owner && state.cases.length && !(await ask(`على الجهاز ده ${state.cases.length} حالة. هتتضاف لحسابك وتظهر على كل أجهزتك.`, { title: 'حالات على الجهاز', ok: 'ضيفها وادخل' }))) { idToken = null; return; }
    session = s;
    store.set(SESSION, JSON.stringify(s));
    $('loginPass').value = '';
    syncState = 'busy';
    showGate(); playIntro();
    sync().then(render);
  } catch (err) { msg.textContent = authText(err); } finally { btn.disabled = false; }
});
$('passForm').addEventListener('submit', async e => {
  e.preventDefault();
  const old = $('passOld').value, fresh = $('passNew').value, say = t => { $('passMsg').textContent = t; };
  if (fresh.length < 8) return say('الباسوورد الجديد لازم 8 حروف أو أكتر');
  if (fresh !== $('passAgain').value) return say('الباسوورد الجديد مش متطابق في الخانتين');
  $('passBtn').disabled = true; say('');
  try {
    const s = await signIn(session.email, old);
    const r = await call(`${API.auth}/accounts:update?key=${CLOUD.apiKey}`, { idToken, password: fresh, returnSecureToken: true });
    session = { ...s, refresh: r.refreshToken || s.refresh };
    if (r.idToken) { idToken = r.idToken; idTokenEnds = Date.now() + (r.expiresIn - 120) * 1000; }
    store.set(SESSION, JSON.stringify(session));
    $('passDlg').close(); toast('الباسوورد اتغير. باقي أجهزتك هتطلب الجديد');
  } catch (err) { say(/INVALID_LOGIN|INVALID_PASSWORD/.test(err.code) ? 'الباسوورد الحالي غلط' : /WEAK|PASSWORD_DOES/.test(err.code) ? 'الباسوورد الجديد ضعيف' : authText(err)); } finally { $('passBtn').disabled = false; }
});
$('passCancel').onclick = () => $('passDlg').close();
async function resetPassword(email, say) {
  if (!email.includes('@') || email.endsWith(USER_DOMAIN)) return say('لو لسه داخل على جهاز تاني، حالاتك عليه، فنزّل منه نسخة JSON. وبعدها اعمل مستخدم جديد من Firebase واستوردها.');
  try { await call(`${API.auth}/accounts:sendOobCode?key=${CLOUD.apiKey}`, { requestType: 'PASSWORD_RESET', email }); say('لو الإيميل ده عليه حساب، هيوصله لينك لتغيير الباسوورد'); }
  catch (e) { say(e instanceof CloudError && !/TOO_MANY/.test(e.code) ? 'لو الإيميل ده عليه حساب، هيوصله لينك لتغيير الباسوورد' : authText(e)); }
}
$('forgot').onclick = () => resetPassword($('loginEmail').value.trim(), t => { $('loginMsg').textContent = t; });
function wipeDevice() {
  [KEY, OLD_KEY, SNAP, BAD, META, BASE, SESSION].forEach(k => store.del(k));
  state = defaults(); knownEvents = []; knownWeek = null; knownNotes = {}; knownTiming = {};
}
async function signOut() {
  if (hasUnsynced()) await sync();
  const lost = hasUnsynced();
  if (!(await ask(lost ? 'فيه تعديلات لسه ما وصلتش لحسابك، ولو خرجت دلوقتي هتضيع. الأحسن تستنى لما النت يرجع.' : 'حالاتك هتتشال من الجهاز ده، وتفضل محفوظة في حسابك.', { title: 'تسجيل الخروج', ok: lost ? 'اخرج وضيّعها' : 'خروج', danger: lost }))) return;
  wipeDevice(); lock();
}
const accountHTML = () => cloudOn ? `<h3>الحساب</h3><p class="muted"><span class="ltr">${esc(userName(session.email))}</span>${lastSync ? `، آخر مزامنة ${new Date(lastSync).toTimeString().slice(0, 5)}` : ''}</p>
  <div class="chips" style="margin-bottom:20px"><button type="button" class="btn" data-act="sync-now">زامن دلوقتي</button><button type="button" class="btn" data-act="change-pass">تغيير الباسوورد</button><button type="button" class="btn danger" data-act="sign-out">تسجيل الخروج</button></div>` : '';
Object.assign(settingsActs, {
  async 'sync-now'() { toast(await sync() ? 'اتزامن' : 'المزامنة ما كملتش، وحالاتك محفوظة على الجهاز'); if (session) renderSettings(); },
  'change-pass'() { ['passOld', 'passNew', 'passAgain'].forEach(k => { $(k).value = ''; }); $('passMsg').textContent = ''; $('passDlg').showModal(); },
  'sign-out': signOut
});
if (cloudOn) {
  window.addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  setInterval(() => { if (!document.hidden) sync(); }, 60e3);
  window.addEventListener('storage', e => {
    if (e.key !== SESSION) return;
    const s = store.json(SESSION, null);
    if (s?.uid === session?.uid) { session = s; return; }
    session = s; idToken = null; state = s ? storedState() : defaults(); showGate();
  });
}
