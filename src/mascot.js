/* ---------- mascot: a little implant that walks around the app and reacts to what was just done ---------- */
const eye = x => `<ellipse cx="${x}" cy="88" rx="12" ry="14" fill="#fff" stroke="#1f4d4a" stroke-width="2.500"/><g class="look"><circle cx="${x}" cy="90" r="7.500" fill="#173b39"/><circle cx="${x + 2.5}" cy="86.500" r="2.800" fill="#fff"/></g>`;
const dollar = x => `<circle cx="${x}" cy="88" r="15" fill="url(#palGold)" stroke="#7d5711" stroke-width="2.500"/><text x="${x}" y="97" text-anchor="middle" font-family="Arial,sans-serif" font-size="25" font-weight="900" fill="#14613a">$</text>`;
const OPEN = `<g class="blink">${eye(77)}${eye(123)}</g>`, HAPPY = '<path class="ln" d="M66 90q11-14 22 0M112 90q11-14 22 0"/>';
const LAUGH = '<path d="M83 106h34q-2 21-17 21t-17-21z" fill="#7c2433" stroke="#1f4d4a" stroke-width="2.500" stroke-linejoin="round"/><path d="M91 122q9-7 18 0-9 8-18 0z" fill="#f08c9b"/><path d="M87 107.500h26v4H87z" fill="#fff"/>', SMILE = '<path class="ln" d="M86 109q14 12 28 0"/>';
const arm = (cls, x, y, bx, by, flip) => `<g ${flip ? 'transform="matrix(-1 0 0 1 200 0)"' : ''}><g class="arm ${cls}"><path class="limb" d="M72 154Q${bx} ${by} ${x} ${y}"/><circle class="glove" cx="${x}" cy="${y}" r="11"/></g></g>`;
const leg = (cls, x) => `<g class="leg ${cls}" style="transform-origin:${x}px 194px"><path class="limb" d="M${x} 194v36"/><path class="shoe" d="M${x - 9} 242v-7q0-9 9-9 6 0 9 4l8 4q6 2 6 8z"/></g>`;
const down = arm('swing', 50, 186, 54, 168) + arm('swing back', 50, 186, 54, 168, 1);
const POSES = {
  walk: { face: OPEN + SMILE, arms: down },
  idle: { face: OPEN + SMILE, arms: arm('', 50, 186, 54, 168) + arm('', 50, 186, 54, 168, 1) },
  held: { face: OPEN + '<ellipse cx="100" cy="114" rx="6" ry="7" fill="#7c2433"/>', arms: arm('cheer', 26, 134, 44, 160) + arm('cheer', 26, 134, 44, 160, 1) },
  clap: { face: HAPPY + LAUGH, arms: arm('clapping', 91, 176, 52, 188) + arm('clapping', 91, 176, 52, 188, 1), extra: '<path class="pop" d="M100 152v-8M84 156l-6-6M116 156l6-6"/>' },
  party: { face: HAPPY + LAUGH, arms: arm('cheer', 16, 104, 34, 150) + arm('cheer', 16, 104, 34, 150, 1) },
  money: { face: dollar(77) + dollar(123) + LAUGH, arms: arm('throw', 16, 104, 34, 150) + arm('throw back', 16, 104, 34, 150, 1) },
  wave: { face: OPEN + LAUGH, arms: arm('', 50, 186, 54, 168) + arm('cheer', 16, 104, 34, 150, 1) },
  sad: { face: OPEN + '<path class="ln" d="M88 118q12-11 24 0M64 73l18-7M136 73l-18-7"/><path class="tear" d="M139 98q9 14 0 16-9-2 0-16z"/>', arms: arm('', 50, 186, 54, 168) + arm('', 50, 186, 54, 168, 1) }
};
const palSVG = p => `<svg viewBox="0 12 200 240"><defs>
  <linearGradient id="palTooth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f4faf9"/><stop offset="1" stop-color="#c4dcd8"/></linearGradient>
  <linearGradient id="palMetal"><stop offset="0" stop-color="#64827f"/><stop offset=".35" stop-color="#dfeae8"/><stop offset=".6" stop-color="#9fb9b5"/><stop offset="1" stop-color="#4f6c69"/></linearGradient>
  <linearGradient id="palGold"><stop offset="0" stop-color="#b98528"/><stop offset=".4" stop-color="#ffe6a3"/><stop offset="1" stop-color="#b07c20"/></linearGradient></defs>
  <ellipse class="shade" cx="100" cy="243" rx="44" ry="6"/><g class="legs">${leg('', 88)}${leg('back', 112)}</g><g class="body">
  <path class="edge" d="M72 146h56l-9 48q-19 9-38 0z" fill="url(#palMetal)"/><path class="thread" d="M75 160q25 7 50-2M78 173q23 7 45-2M80 186q21 6 40-2"/>
  <rect class="edge" x="66" y="137" width="68" height="13" rx="5" fill="url(#palGold)"/>
  <path class="edge" d="M100 38C82 21 36 20 31 60 28 92 40 119 52 138h96c12-19 24-46 21-78-5-40-51-39-69-22z" fill="url(#palTooth)"/><path d="M41 84q-3-24 9-37" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
  <path d="M33 58q67-19 134 0" fill="none" stroke="#17605a" stroke-width="9"/><circle class="edge" cx="100" cy="46" r="15" fill="url(#palMetal)"/><circle cx="100" cy="46" r="5" fill="#1f4d4a"/>
  <g fill="#f5a9b5" opacity=".75"><ellipse cx="56" cy="109" rx="9" ry="6"/><ellipse cx="144" cy="109" rx="9" ry="6"/></g><g class="face">${p.face}</g>${p.arms}</g>${p.extra || ''}</svg>`;
const CHEERS = {
  clap: ['الله ينوّر يا دكتور', 'عاش يا دكتور', 'تسلم إيدك', 'شغل نضيف'], crown: ['التركيب تم، مبروك!'], finished: ['الحالة خلصت، ألف مبروك!'],
  money: ['زرعة جديدة، مبروك!', 'رزق جديد يا دكتور', 'الخير جاي!'], booked: ['الميعاد اتحجز، بالتوفيق!', 'تمام، مستنيينه'],
  sad: ['ولا يهمك، تتظبط', 'حصل خير يا دكتور'], failed: ['معلش يا دكتور، الجاية أحسن']
};
/* x is the left edge and up is the height above the bottom of the screen, both in px. */
const pal = { el: $('pal'), x: 0, seen: false, up: +store.get(PAL + '_up') || 8, muted: false, pose: '', busy: false, timer: 0 };
const PAL_W = 66, PAL_H = 79;
const palOn = () => (store.get(PAL) || (pal.muted ? 'off' : 'on')) !== 'off';
const still = matchMedia('(prefers-reduced-motion:reduce)');
const within = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
function palPose(pose) { if (pal.pose !== pose) { pal.pose = pose; pal.el.className = 'pal app-only ' + pose; pal.el.querySelector('.fig').innerHTML = palSVG(POSES[pose]); } }
function palPlace(x, ms = 0) {
  const vw = document.documentElement.clientWidth;
  pal.up = within(pal.up, 0, innerHeight - PAL_H - 4);
  pal.x = within(x, 0, vw - PAL_W);
  pal.el.style.transition = ms ? `transform ${ms}ms linear` : 'none';
  pal.el.style.transform = `translate(${pal.x}px,${-pal.up}px)`;
}
function palHalt() { clearTimeout(pal.timer); palPlace(pal.el.getBoundingClientRect().left); }
/* Where it may stand at its current height: the add button is kept clear. */
function palRange() {
  const fab = $('fab').getBoundingClientRect(), vw = document.documentElement.clientWidth, low = fab.width && innerHeight - pal.up > fab.top;
  return [low && fab.left < vw / 2 ? fab.right + 4 : 0, (low && fab.left >= vw / 2 ? fab.left - 4 : vw) - PAL_W];
}
/* Walk to a new spot, take a short breath, and go again. */
function palWalk() {
  clearTimeout(pal.timer);
  if (pal.busy || pal.el.hidden) return;
  if (still.matches || document.hidden) return palPose('idle');
  const [min, max] = palRange();
  let to = min + Math.random() * (max - min);
  if (Math.abs(to - pal.x) < 70) to = pal.x - min > max - pal.x ? min : max;
  const ms = Math.max(300, Math.abs(to - pal.x) * 26);
  palPose('walk');
  pal.el.style.setProperty('--dir', to < pal.x ? -1 : 1);
  palPlace(to, ms);
  pal.timer = setTimeout(() => { palPose('idle'); pal.timer = setTimeout(palWalk, 700 + Math.random() * 900); }, ms);
}
function palStart() {
  pal.busy = false; clearTimeout(pal.timer);
  if (pal.el.hidden) pal.seen = false;
  pal.el.hidden = !palOn() || locked();
  pal.el.querySelector('p').hidden = true; pal.el.querySelector('.bits').innerHTML = '';
  if (!pal.el.hidden) { palPlace(pal.seen ? pal.el.getBoundingClientRect().left : 1e4); pal.seen = true; palWalk(); }
}
function cheer(pose, words) {
  if (!palOn() || locked()) return;
  palStart(); palHalt(); palPlace(within(pal.x, ...palRange()));
  pal.busy = true; pal.pose = '';
  palPose(pose);
  const list = CHEERS[words || pose], p = pal.el.querySelector('p'), vw = document.documentElement.clientWidth, top = innerHeight - pal.up - PAL_H;
  p.textContent = list[Math.floor(Math.random() * list.length)];
  p.className = (pal.x + PAL_W / 2 < vw / 2 ? 'at-left' : 'at-right') + (top < 60 ? ' under' : '');
  p.hidden = false;
  if (pal.up < 160) $('toast').style.bottom = pal.up + 140 + 'px'; // keep the two messages apart
  const money = pose === 'money', count = still.matches ? 0 : money ? 24 : pose === 'party' ? 26 : 0;
  const rnd = (a, b) => Math.round(a + Math.random() * (b - a));
  pal.el.querySelector('.bits').innerHTML = Array.from({ length: count }, (_, n) => {
    const coin = money && n % 4 === 3, mid = pal.x + PAL_W / 2;
    return `<i class="${coin ? 'coin' : money ? 'bill' : ''}" style="--x:${rnd(Math.max(-230, 16 - mid), Math.min(230, vw - 16 - mid))}px;--y:${rnd(-Math.min(330, Math.max(60, top)), -40)}px;--r:${rnd(-360, 360)}deg;--d:${(Math.random() * (money ? 1.8 : .5)).toFixed(2)}s${money ? '' : `;background:${['#d3a652', '#1f8a80', '#e8798a', '#5b7fd6', '#f1c75b'][n % 5]}`}">${money ? '$' : ''}</i>`;
  }).join('');
  pal.timer = setTimeout(palStart, count ? 4800 : 3200);
}
/* A step was marked: applaud, throw a party for a crown, or cheer up. */
function cheerStep(step, mark, c) {
  if (!mark) return palStart();
  if (mark === 'bad') return cheer('sad');
  if (step === 'placement') return cheer('money');
  if (step === 'crown') return cheer('party', tracksOf(c).every(t => t.done.crown) ? 'finished' : 'crown');
  cheer('clap');
}
const palHTML = () => `<div class="block"><h3>الشخصية المتحركة</h3><p class="muted">بتتمشى في البرنامج وتتفاعل مع شغلك. اسحبها بصباعك لأي مكان وهتكمّل مشي من عنده.</p><div class="chips"><button type="button" class="pill" data-act="pal" data-on="1" aria-pressed="${palOn()}">شغالة</button><button type="button" class="pill" data-act="pal" data-on="" aria-pressed="${!palOn()}">مقفولة</button></div></div>`;
/* Drag to move. A plain tap goes through to whatever is behind. */
pal.el.addEventListener('pointerdown', e => {
  if (e.button) return;
  e.preventDefault();
  const box = pal.el.getBoundingClientRect(), dx = e.clientX - box.left, dy = box.bottom - e.clientY, from = [e.clientX, e.clientY];
  let moved = false;
  try { pal.el.setPointerCapture(e.pointerId); } catch (_) {}
  const move = m => {
    if (!moved && Math.hypot(m.clientX - from[0], m.clientY - from[1]) < 7) return;
    if (!moved) { moved = true; palStart(); clearTimeout(pal.timer); pal.busy = true; palPose('held'); }
    pal.up = innerHeight - m.clientY - dy; palPlace(m.clientX - dx);
  };
  const end = u => {
    ['pointermove', 'pointerup', 'pointercancel'].forEach(t => pal.el.removeEventListener(t, t === 'pointermove' ? move : end));
    if (moved) { store.set(PAL + '_up', Math.round(pal.up)); return palStart(); }
    if (u.type !== 'pointerup') return;
    const under = document.elementsFromPoint(u.clientX, u.clientY).find(x => !pal.el.contains(x));
    const t = under?.closest('button,a,input,select,label');
    if (!t) return;
    t.focus({ preventScroll: true });
    if (t.matches('select') && t.showPicker) { try { t.showPicker(); } catch (_) {} } else t.click();
  };
  pal.el.addEventListener('pointermove', move); pal.el.addEventListener('pointerup', end); pal.el.addEventListener('pointercancel', end);
});
document.addEventListener('visibilitychange', () => { if (!pal.busy) { palHalt(); palWalk(); } });
window.addEventListener('resize', () => { if (!pal.busy) { palHalt(); palWalk(); } });
still.addEventListener?.('change', palStart);
