/* ---------- mascot: a small flying robot with a face on its screen ---------- */
const eyes = d => [72, 128].map(x => `<g transform="translate(${x} 78)">${d}</g>`).join('');
const OPEN = `<g class="blink">${eyes('<rect x="-9" y="-14" width="18" height="28" rx="9"/>')}</g>`, HAPPY = eyes('<path class="ln" d="M-13 6Q0-14 13 6"/>');
const SMILE = '<path class="ln" d="M88 98q12 9 24 0"/>', LAUGH = '<path d="M84 94h32q-3 17-16 17T84 94z"/>';
const mitt = (cls, x, y) => `<g class="mitt ${cls}" style="transform-origin:${x < 100 ? 66 : 134}px 158px"><circle cx="${x}" cy="${y}" r="14"/></g>`;
const POSES = {
  fly: { face: OPEN + SMILE, hands: mitt('l trail', 40, 162) + mitt('r trail', 160, 162) },
  idle: { face: OPEN + SMILE, hands: mitt('l', 36, 158) + mitt('r', 164, 158) },
  rest: { face: OPEN + SMILE, hands: mitt('l', 42, 172) + mitt('r', 158, 172) },
  hide: { face: SMILE, hands: mitt('l big', 72, 80) + mitt('r big', 128, 80) },
  held: { face: eyes('<path class="ln" d="M-9-9L9 9M9-9L-9 9"/>') + '<ellipse cx="100" cy="102" rx="7" ry="6"/>', hands: mitt('l flap', 26, 132) + mitt('r flap', 174, 132) },
  clap: { face: HAPPY + LAUGH, hands: mitt('l clapl', 84, 162) + mitt('r clapr', 116, 162) },
  party: { face: eyes('<path class="star" d="M0-17L5-5 17-4 8 4 11 16 0 9-11 16-8 4-17-4-5-5z"/>') + LAUGH, hands: mitt('l flap', 24, 116) + mitt('r flap', 176, 116) },
  money: { face: eyes('<text class="usd" y="15">$</text>') + LAUGH, hands: mitt('l flap', 24, 122) + mitt('r flap', 176, 122) },
  wave: { face: HAPPY + SMILE, hands: mitt('l', 36, 158) + mitt('r hi', 178, 112) },
  sad: { face: eyes('<path class="ln" d="M-13-3Q0 13 13-3"/>') + '<path class="ln" d="M88 106q12-11 24 0"/><rect class="drip" x="68" y="86" width="8" height="12" rx="4"/>', hands: mitt('l', 44, 176) + mitt('r', 156, 176) }
};
const palSVG = p => `<svg viewBox="0 -8 200 226"><g class="jet"><path d="M82 186h36q-4 20-18 32-14-12-18-32z" style="fill:var(--sun)"/><path d="M90 186h20q-2 11-10 19-8-8-10-19z" fill="#fff"/></g>
  <path class="bd ant" d="M100 26V10"/><circle class="bulb" cx="100" cy="4" r="9"/>
  <rect class="bd blue" x="64" y="134" width="72" height="54" rx="25"/><path class="plus" d="M100 149v22M89 160h22"/>
  <rect class="bd sun" x="14" y="62" width="22" height="38" rx="10"/><rect class="bd sun" x="164" y="62" width="22" height="38" rx="10"/>
  <rect class="bd" x="24" y="24" width="152" height="114" rx="46"/><path class="sheen" d="M44 62q4-22 28-24"/><rect class="scr" x="40" y="48" width="120" height="74" rx="32"/><g class="face">${p.face}</g>${p.hands}</svg>`;
const CHEERS = {
  clap: ['الله ينوّر يا دكتور', 'عاش يا دكتور', 'تسلم إيدك', 'شغل نضيف'], crown: ['التركيب تم، مبروك!'], finished: ['الحالة خلصت، ألف مبروك!'],
  money: ['زرعة جديدة، مبروك!', 'رزق جديد يا دكتور', 'الخير جاي!'], booked: ['الميعاد اتحجز، بالتوفيق!', 'تمام، مستنيينه'],
  sad: ['ولا يهمك، تتظبط', 'حصل خير يا دكتور'], failed: ['معلش يا دكتور، الجاية أحسن']
};
/* x is the left edge and up is the height above the bottom of the screen, both in px. */
const pal = { el: $('pal'), x: 0, seen: false, up: +store.get(PAL + '_up') || 96, muted: false, pose: '', busy: false, timer: 0, stop: !!store.get(PAL + '_stop') };
const PAL_W = 64, PAL_H = 72;
const palOn = () => (store.get(PAL) || (pal.muted ? 'off' : 'on')) !== 'off';
const still = matchMedia('(prefers-reduced-motion:reduce)');
const within = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
function palPose(pose) { if (pal.pose !== pose) { pal.pose = pose; pal.el.className = 'pal app-only ' + pose; pal.el.querySelector('.fig').innerHTML = palSVG(POSES[pose]); } }
function palPlace(x, ms = 0, dy = 0) {
  const vw = document.documentElement.clientWidth;
  pal.up = within(pal.up, 0, innerHeight - PAL_H - 4);
  pal.x = within(x, 0, vw - PAL_W);
  pal.el.style.transition = ms ? `transform ${ms}ms cubic-bezier(.45,.05,.3,1)` : 'none';
  pal.el.style.transform = `translate(${pal.x}px,${-within(pal.up + dy, 0, innerHeight - PAL_H - 4)}px)`;
}
function palHalt() { clearTimeout(pal.timer); const r = pal.el.getBoundingClientRect(); palPlace(r.left, 0, innerHeight - r.bottom - pal.up); }
/* Where it may stand at its current height: the add button is kept clear. */
function palRange() {
  const fab = $('fab').getBoundingClientRect(), vw = document.documentElement.clientWidth, low = fab.width && innerHeight - pal.up > fab.top;
  return [low && fab.left < vw / 2 ? fab.right + 4 : 0, (low && fab.left >= vw / 2 ? fab.left - 4 : vw) - PAL_W];
}
/* Glide to a new spot on a gentle curve, hover, sometimes roll over, and go again. */
function palWalk() {
  clearTimeout(pal.timer);
  if (pal.busy || pal.el.hidden) return;
  if (pal.stop) return palPose('rest');
  if (still.matches || document.hidden) return palPose('idle');
  const [min, max] = palRange();
  let to = min + Math.random() * (max - min);
  if (Math.abs(to - pal.x) < 70) to = pal.x - min > max - pal.x ? min : max;
  const ms = 700 + Math.abs(to - pal.x) * 9;
  palPose('fly');
  pal.el.style.setProperty('--dir', to < pal.x ? -1 : 1);
  palPlace(to, ms, Math.random() * 70);
  pal.timer = setTimeout(() => { palPose('idle'); if (Math.random() < .3) { pal.el.classList.add('roll'); } pal.timer = setTimeout(palWalk, 1200 + Math.random() * 1100); }, ms);
}
function palStart() {
  pal.busy = false; clearTimeout(pal.timer);
  if (pal.el.hidden) pal.seen = false;
  pal.el.hidden = !palOn() || locked();
  pal.el.querySelector('p').hidden = true; pal.el.querySelector('.bits').innerHTML = '';
  if (!pal.el.hidden) { palPlace(pal.seen ? (pal.stop ? Math.round : Number)(pal.el.getBoundingClientRect().left) : pal.stop ? +store.get(PAL + '_stop') : 1e4); pal.seen = true; palWalk(); }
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
    return `<i class="${coin ? 'coin' : money ? 'bill' : ''}" style="--x:${rnd(Math.max(-230, 16 - mid), Math.min(230, vw - 16 - mid))}px;--y:${rnd(-Math.min(330, Math.max(60, top)), -40)}px;--r:${rnd(-360, 360)}deg;--d:${(Math.random() * (money ? 1.8 : .5)).toFixed(2)}s${money ? '' : `;background:${['var(--sun)', '#3fce96', '#ff6470', 'var(--brand)', '#ffd577'][n % 5]}`}">${money ? '$' : ''}</i>`;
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
const palHTML = () => `<div class="block"><h3>الشخصية المتحركة</h3><p class="muted">روبوت صغير بيطير في البرنامج ويتفاعل مع شغلك. ضغطة عليه توقفه، وضغطة كمان تحركه. وتقدر تسحبه لأي مكان.</p><div class="chips"><button type="button" class="pill" data-act="pal" data-on="1" aria-pressed="${palOn()}">شغالة</button><button type="button" class="pill" data-act="pal" data-on="" aria-pressed="${!palOn()}">مقفولة</button></div></div>`;
/* A tap stops it where it is, another tap sends it off again. */
function palTap() {
  pal.stop = !pal.stop;
  const r = pal.el.getBoundingClientRect();
  if (pal.stop) { pal.up = Math.round(innerHeight - r.bottom); store.set(PAL + '_up', pal.up); }
  palKeep(); palStart();
}
const palKeep = () => { if (pal.stop) store.set(PAL + '_stop', Math.max(1, Math.round(pal.el.getBoundingClientRect().left))); else store.del(PAL + '_stop'); };
/* Drag to move, tap to stop or go. */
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
    if (moved) { store.set(PAL + '_up', Math.round(pal.up)); palKeep(); return palStart(); }
    if (u.type !== 'pointerup') return;
    palTap();
  };
  pal.el.addEventListener('pointermove', move); pal.el.addEventListener('pointerup', end); pal.el.addEventListener('pointercancel', end);
});
document.addEventListener('visibilitychange', () => { if (!pal.busy) { palHalt(); palWalk(); } });
window.addEventListener('resize', () => { if (!pal.busy) { palHalt(); palWalk(); } });
still.addEventListener?.('change', palStart);

/* ---------- opening and the robot on the login sheet ---------- */
const gateFace = pose => { const g = $('gatePal'); g.className = 'pal ' + pose; g.querySelector('.fig').innerHTML = palSVG(POSES[pose]); };
gateFace('wave');
$('loginPass').addEventListener('focus', () => gateFace('hide'));
$('loginPass').addEventListener('blur', () => gateFace('idle'));
$('loginEmail').addEventListener('focus', () => gateFace('idle'));
new MutationObserver(() => {
  const f = $('loginForm'); f.classList.remove('nope');
  if ($('loginMsg').textContent) { gateFace('sad'); void f.offsetWidth; f.classList.add('nope'); }
}).observe($('loginMsg'), { childList: true });
const introDone = () => $('intro').classList.add('off');
$('intro').addEventListener('animationend', e => { if (e.target === $('intro')) introDone(); });
function playIntro() { introDone(); void $('intro').offsetWidth; $('intro').classList.remove('off'); }
/* Try-out copy only: look at the login screen without an account. */
function demoGate(on) {
  $('gate').hidden = !on; $('appMain').hidden = on; document.body.classList.toggle('locked', on);
  document.querySelectorAll('.app-only').forEach(e => { e.hidden = on; });
  $('loginMsg').textContent = ''; scrollTo(0, 0);
  if (on) { $('loginPass').value = ''; gateFace('wave'); } else { palStart(); playIntro(); }
}
