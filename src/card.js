/* ---------- case card: drawn once, used for both print and PDF ----------
   Leaves out the healing, impression and crown appointments by request. */
const CARD = { w: 559, h: 794, scale: 3, pad: 34, steps: ['placement', 'fu1', 'fu2', 'fu3'] };
async function drawCard(c) {
  await Promise.all(['400 14px "Readex"', '600 14px "Readex"', '600 14px "Readex"'].map(f => document.fonts.load(f, 'حA1').catch(() => {})));
  const { w, h, scale, pad } = CARD, R = w - pad, L = pad, pages = [];
  const C = { ink: '#15230f', muted: '#5d6c56', line: '#dde7d6', brand: '#3a6b2c', bar: '#23381f', gold: '#cdf25a', rose: '#c62a3a', roseSoft: '#ffe6e8' };
  let g, y;
  const font = (size, bold, head) => { g.font = `${bold ? 600 : 400} ${size}px ${head ? '"Readex",' : ''}"Readex",Tahoma,sans-serif`; };
  const text = (s, x, yy, { size = 13, bold, head, color = C.ink, align = 'right', dir = 'rtl' } = {}) => {
    font(size, bold, head); g.fillStyle = color; g.textAlign = align; g.direction = dir; g.fillText(s, x, yy); return g.measureText(s).width;
  };
  const rule = yy => { g.fillStyle = C.line; g.fillRect(L, yy, w - 2 * pad, 1); };
  function wrap(s, max, size, bold) {
    font(size, bold);
    const out = [];
    String(s).split(/\n/).forEach(par => {
      let line = '';
      par.split(/\s+/).forEach(word => {
        while (g.measureText(word).width > max) {
          let n = word.length; while (n > 1 && g.measureText(word.slice(0, n)).width > max) n--;
          if (line) { out.push(line); line = ''; }
          out.push(word.slice(0, n)); word = word.slice(n);
        }
        const next = line ? line + ' ' + word : word;
        if (g.measureText(next).width > max) { out.push(line); line = word; } else line = next;
      });
      out.push(line);
    });
    return out;
  }
  function page() {
    const cv = document.createElement('canvas'); cv.width = w * scale; cv.height = h * scale;
    g = cv.getContext('2d'); g.scale(scale, scale);
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = C.bar; g.fillRect(0, 0, w, 62);
    g.fillStyle = C.gold; g.fillRect(0, 62, w, 3);
    text('كارت متابعة زراعة', R, 39, { size: 19, bold: true, head: true, color: '#fff' });
    // Logo, same shapes as src/mark.svg
    g.save(); g.translate(L + 20, 31); g.scale(.105, .105); g.lineWidth = 26;
    for (let i = 0; i < 7; i++) { g.strokeStyle = i > 4 ? '#536b3a' : C.gold; g.beginPath(); g.arc(0, 0, 170, (-90 + i * 360 / 7 + 5.5) * Math.PI / 180, (-90 + (i + 1) * 360 / 7 - 5.5) * Math.PI / 180); g.stroke(); }
    g.fillStyle = '#fff';
    g.fill(new Path2D('M0-98C-18-114-62-114-66-76C-69-52-56-32-48-16H48C56-32 69-52 66-76C62-114 18-114 0-98zM-42 20H42L39 42H-39zM-37 54H37L33 76H-33zM-31 88H31Q20 118 0 118T-31 88z'));
    g.fillStyle = C.gold; g.fillRect(-30, -8, 60, 19);
    g.restore();
    const name = { size: 13, bold: true, head: true, color: '#fff', align: 'left', dir: 'ltr' };
    const n = text('Implant', L + 50, 30, name);
    text('Log', L + 50 + n, 30, { ...name, color: C.gold });
    text(longDate(today()), L + 50, 48, { size: 11, color: '#d0dec7', align: 'left' });
    pages.push(cv); y = 98;
    if (pages.length > 1) { text(c.patientName + ' (تابع)', R, y, { size: 13, bold: true }); y += 26; }
  }
  const need = n => { if (y + n > h - 40) page(); };
  const para = (s, o = {}) => wrap(s, w - 2 * pad - (o.inset || 0) * 2, o.size || 12.5, o.bold).forEach(l => { need(20); text(l, R - (o.inset || 0), y, { size: 12.5, ...o }); y += 20; });

  page();
  wrap(c.patientName, w - 2 * pad, 25, true).forEach(l => { text(l, R, y + 4, { size: 22, bold: true, head: true }); y += 31; });
  if (c.clinicName) { para('العيادة: ' + c.clinicName, { color: C.muted, size: 13 }); }
  if (c.patientPhone) { const x = text('التليفون: ', R, y, { size: 13, color: C.muted }); text(c.patientPhone, R - x, y, { size: 13, color: C.muted, dir: 'ltr' }); y += 20; }
  y += 2;

  tracksOf(c).forEach(t => {
    need(48 + 32 * CARD.steps.length + 20);
    rule(y); y += 30;
    t.implants.forEach(i => {
      need(56);
      const q = i.quad, x = R - 30, top = y - 19;
      text(String(i.tooth), x + 15, y, { size: 17, bold: true, head: true, align: 'center', dir: 'ltr' });
      g.fillStyle = C.ink;
      g.fillRect(q[1] === 'r' ? x + 28 : x, top, 2, 28);
      g.fillRect(x, q[0] === 'u' ? top + 26 : top, 30, 2);
      const n = text(`زرعة \u2066#${i.num}\u2069`, x - 12, y - 4, { size: 14, bold: true });
      text(quadOf(q).name, x - 12 - n - 10, y - 4, { size: 12, color: C.muted });
      text(`${i.system || '-'}   ${sizeText(i)}`, L, y - 4, { size: 13, bold: true, align: 'left', dir: 'ltr' });
      text(`${timingOf(c, i) ? `\u2068${TIMING[timingOf(c, i)]}\u2069، ` : ''}مكان الـ Abutment: ${i.abutmentLocation}`, x - 12, y + 14, { size: 12, color: C.muted });
      if (noteOf(c, i)) { y += 33; para('ملاحظات: ' + noteOf(c, i), { size: 12, inset: 42 }); y += 13; } else y += 48;
    });
    y -= 8;
    CARD.steps.forEach(k => {
      need(32);
      const s = STEPS.find(z => z.key === k), d = t.timeline[k], done = t.done[k];
      g.beginPath(); g.arc(R - 9, y - 5, 8, 0, 7); g.lineWidth = 1.5; g.strokeStyle = done === 'bad' ? C.rose : done ? C.brand : '#b3c2a8'; g.stroke();
      if (done) {
        g.fillStyle = done === 'bad' ? C.rose : C.brand; g.fill(); g.beginPath();
        if (done === 'bad') { g.moveTo(R - 12, y - 8); g.lineTo(R - 6, y - 2); g.moveTo(R - 6, y - 8); g.lineTo(R - 12, y - 2); }
        else { g.moveTo(R - 13, y - 5); g.lineTo(R - 10, y - 2); g.lineTo(R - 5, y - 8); }
        g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.stroke();
      }
      text(s.label, R - 28, y, { size: 13, bold: true });
      text(d ? longDate(d) : 'لسه ما اتحددش', w / 2 + 20, y, { size: 13, color: d ? C.ink : C.muted });
      text(done ? markWord(done) : '', L, y, { size: 12.5, bold: true, color: done === 'bad' ? C.rose : C.brand, align: 'left' });
      y += 28;
    });
    t.implants.forEach(i => i.failures.forEach((f, k) => failure(f, `فشل ${k + 1} للزرعة \u2066#${i.num}\u2069${timingOf(c, i, k) ? ` (\u2068${TIMING[timingOf(c, i, k)]}\u2069)` : ''}`)));
    y += 2;
  });
  function failure(f, title) {
    const lines = [f.removalDate && `الإزالة: ${longDate(f.removalDate)}`, f.previousPlacement && `كانت متحطة: ${longDate(f.previousPlacement)}`, f.system && `الزرعة القديمة: \u2066${f.system} ${sizeText(f)}\u2069`, f.reason && `السبب: ${f.reason}`].filter(Boolean);
    const all = lines.flatMap(l => wrap(l, w - 2 * pad - 24, 12)), box = 30 + all.length * 18;
    if (box < h - 180) need(box + 6);
    const fits = y + box <= h - 40;
    if (fits) { g.fillStyle = C.roseSoft; g.fillRect(L, y - 14, w - 2 * pad, box); }
    text(title, R - 12, y + 5, { size: 12.5, bold: true, color: C.rose }); y += 24;
    all.forEach(l => { need(18); text(l, R - 12, y, { size: 12 }); y += 18; });
    y += 14;
  }
  if (c.legacyFailure) failure(c.legacyFailure, 'فشل مسجل من النسخة القديمة');
  if (c.notes) { need(56); rule(y); y += 26; text(c.implants.length > 1 ? 'ملاحظات على الحالة كلها' : 'ملاحظات', R, y, { size: 13.5, bold: true }); y += 21; para(c.notes); }
  if (pages.length > 1) pages.forEach((cv, k) => { g = cv.getContext('2d'); text(`${k + 1} / ${pages.length}`, w / 2, h - 16, { size: 11, color: C.muted, align: 'center', dir: 'ltr' }); });
  return pages.map(cv => cv.toDataURL('image/jpeg', 0.93));
}
/* One full-page JPEG per A5 page: Arabic shaping stays exactly as drawn. */
function makePDF(images) {
  const enc = new TextEncoder(), parts = [], at = [];
  let size = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n, head, body) => { at[n] = size; put(`${n} 0 obj\n${head}`); if (body) { put('\nstream\n'); put(body); put('\nendstream'); } put('\nendobj\n'); };
  const W = 419.53, H = 595.28;
  put('%PDF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Count ${images.length}/Kids[${images.map((_, k) => `${3 + k * 3} 0 R`).join(' ')}]>>`);
  images.forEach((url, k) => {
    const n = 3 + k * 3, bytes = Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0)), draw = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /I Do Q`);
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`);
    obj(n + 1, `<</Type/XObject/Subtype/Image/Width ${CARD.w * CARD.scale}/Height ${CARD.h * CARD.scale}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${bytes.length}>>`, bytes);
    obj(n + 2, `<</Length ${draw.length}>>`, draw);
  });
  const start = size, count = at.length;
  put(`xref\n0 ${count}\n0000000000 65535 f \n${at.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${count}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
let card = null;
async function openCard(id) {
  const c = findCase(state, id);
  if (!c) return;
  const images = await drawCard(c);
  const file = new File([makePDF(images)], `كارت ${c.patientName.replace(/[\\/:*?"<>|]/g, ' ')} ${today()}.pdf`, { type: 'application/pdf' });
  card = { images, file };
  $('cardPages').innerHTML = images.map((u, k) => `<img src="${u}" alt="كارت ${esc(c.patientName)}، صفحة ${k + 1}">`).join('');
  let share = false;
  try { share = matchMedia('(pointer:coarse)').matches && navigator.canShare({ files: [file] }); } catch (_) {}
  $('cardShare').hidden = !share;
  $('cardDlg').showModal();
  $('cardDlg').querySelector('.d-body').scrollTop = 0;
}
async function printCard() {
  $('printArea').innerHTML = `<style>@page{size:A5 portrait;margin:0}@media print{html,body{background:#fff!important;margin:0;padding:0!important}body>*{display:none!important}body>#printArea{display:block!important}#printArea img{display:block;width:148mm;height:209.5mm;break-after:page}#printArea img:last-child{break-after:auto}}</style>` + card.images.map(u => `<img src="${u}" alt="">`).join('');
  await Promise.all([...$('printArea').querySelectorAll('img')].map(i => i.decode().catch(() => {})));
  window.print();
}
$('cardDlg').addEventListener('close', () => { card = null; $('printArea').innerHTML = ''; $('cardPages').innerHTML = ''; });
$('cardDlg').addEventListener('mousedown', e => { if (e.target === $('cardDlg')) $('cardDlg').close(); });
