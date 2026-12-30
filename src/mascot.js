/* ---------- mascot: a little implant that reacts to what was just done ---------- */
const HAPPY = '<path class="ln" d="M69 86q9-12 18 0M113 86q9-12 18 0"/>', OPEN = '<g class="blink"><ellipse cx="78" cy="83" rx="7" ry="9"/><ellipse cx="122" cy="83" rx="7" ry="9"/></g><circle cx="80.500" cy="79" r="2.500" fill="#fff"/><circle cx="124.500" cy="79" r="2.500" fill="#fff"/>';
const LAUGH = '<path d="M84 99h32q-2 19-16 19t-16-19z"/><path d="M92 113q8-6 16 0-8 7-16 0z" fill="#e8798a"/>', SMILE = '<path class="ln" d="M86 101q14 13 28 0"/>';
const arm = (cls, x, y, bx, by, flip) => `<g ${flip ? 'transform="matrix(-1 0 0 1 200 0)"' : ''}><g class="arm ${cls}"><path class="limb" d="M44 116Q${bx} ${by} ${x} ${y}"/><circle class="hand" cx="${x}" cy="${y}" r="12"/></g></g>`;
const POSES = {
  clap: { face: HAPPY + LAUGH, arms: arm('clapping', 90, 164, 40, 160) + arm('clapping', 90, 164, 40, 160, 1), extra: '<path class="pop" d="M100 138v-9M80 142l-6-7M120 142l6-7"/>' },
  party: { face: HAPPY + LAUGH, arms: arm('cheer', 12, 58, 8, 100) + arm('cheer', 12, 58, 8, 100, 1) },
  wave: { face: OPEN + SMILE, arms: arm('', 34, 168, 20, 146) + arm('waving', 10, 60, 8, 100, 1) },
  sad: { face: OPEN + '<path class="ln" d="M88 109q12-10 24 0M66 70l17-6M134 70l-17-6"/><path class="tear" d="M136 92q9 13 0 15-9-2 0-15z"/>', arms: arm('', 34, 168, 20, 146) + arm('', 34, 168, 20, 146, 1) }
};
const palSVG = p => `<svg viewBox="-6 8 212 226"><ellipse class="shade" cx="100" cy="222" rx="42" ry="7"/><g class="body">
  <path d="M75 152h50l-7 52q-18 13-36 0z" fill="#86aaa5"/><path class="ln thin" d="M77 166l46-5M79 181l42-5M81 196l38-5"/><path class="ln" d="M75 152h50l-7 52q-18 13-36 0z"/>
  <rect class="edge" x="68" y="138" width="64" height="15" rx="5" fill="#d3a652"/>
  <path class="edge" d="M100 40C82 23 36 22 31 62 28 92 40 118 52 139h96c12-21 24-47 21-77-5-40-51-39-69-22z" fill="#fbfefd"/><path d="M44 58q3-18 20-19" fill="none" stroke="#cfe3df" stroke-width="6" stroke-linecap="round"/>
  <g fill="#f3aab5"><ellipse cx="59" cy="99" rx="9" ry="6"/><ellipse cx="141" cy="99" rx="9" ry="6"/></g><g fill="#12302f">${p.face}</g>${p.arms}</g>${p.extra || ''}</svg>`;
const CHEERS = {
  clap: ['الله ينوّر يا دكتور', 'عاش يا دكتور', 'تسلم إيدك', 'شغل نضيف'], crown: ['التركيب تم، مبروك!'], finished: ['الحالة خلصت، ألف مبروك!'],
  newCase: ['حالة جديدة، بالتوفيق!', 'على بركة الله يا دكتور'], booked: ['الميعاد اتحجز، بالتوفيق!', 'تمام، مستنيينه'],
  sad: ['ولا يهمك، تتظبط', 'حصل خير يا دكتور'], failed: ['معلش يا دكتور، الجاية أحسن']
};
let palMuted = false; // keeps the choice where storage is blocked
const palOn = () => (store.get(PAL) || (palMuted ? 'off' : 'on')) !== 'off';
function hidePal() {
  const el = $('pal');
  clearTimeout(hidePal.t);
  if (el.hidePopover) { try { el.hidePopover(); } catch (_) {} }
  el.hidden = true; el.innerHTML = '';
}
function cheer(pose, words) {
  if (!palOn()) return;
  hidePal();
  const el = $('pal'), list = CHEERS[words || pose];
  const bits = pose !== 'party' ? '' : Array.from({ length: 26 }, (_, n) => `<i style="--x:${Math.round(-230 + Math.random() * 300)}px;--y:${Math.round(-150 - Math.random() * 260)}px;--r:${Math.round(Math.random() * 900 - 450)}deg;--d:${(Math.random() * .5).toFixed(2)}s;background:${['#d3a652', '#1f8a80', '#e8798a', '#5b7fd6', '#f1c75b'][n % 5]}"></i>`).join('');
  el.className = 'pal ' + pose;
  el.innerHTML = `<p>${list[Math.floor(Math.random() * list.length)]}</p>${palSVG(POSES[pose])}${bits}`;
  el.hidden = false;
  if (el.showPopover) el.showPopover();
  hidePal.t = setTimeout(hidePal, pose === 'party' ? 4600 : 3200);
}
/* A step was marked: applaud, throw a party for a crown, or cheer up. */
function cheerStep(step, mark, c) {
  if (!mark) return hidePal();
  if (mark === 'bad') return cheer('sad');
  if (step === 'crown') return cheer('party', tracksOf(c).every(t => t.done.crown) ? 'finished' : 'crown');
  cheer('clap');
}
const palHTML = () => `<div class="block"><h3>الشخصية المتحركة</h3><p class="muted">بتسقف لما تعلّم متابعة إنها تمت، وبتحتفل مع التركيب.</p><div class="chips"><button type="button" class="pill" data-act="pal" data-on="1" aria-pressed="${palOn()}">شغالة</button><button type="button" class="pill" data-act="pal" data-on="" aria-pressed="${!palOn()}">مقفولة</button></div></div>`;
