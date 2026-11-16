// Faces and documents, drawn on canvas. The same code draws the rulebook's badge guide.
import { rr, T, fitT, wrap, UI, MONO, HAND } from './util.js';
import { PAL, LEVEL_COL } from './data.js';

const SERIF = "Georgia, 'Times New Roman', serif";
// ---------------------------------------------------------------- a face from traits
export function portrait(x, cx, cy, s, t, outfit = '#2a3a4a', extra = {}) {
  x.save(); x.translate(cx, cy); x.scale(s / 100, s / 100);
  const skin = PAL.SKIN[t.skin], hair = PAL.HAIR[t.hairCol];
  // shoulders
  x.fillStyle = outfit; x.beginPath(); x.ellipse(0, 118, 92, 60, 0, Math.PI, 0); x.fill(); x.fillRect(-92, 118, 184, 40);
  if (extra.hivis) { x.fillStyle = '#d8e030'; x.fillRect(-60, 90, 22, 70); x.fillRect(38, 90, 22, 70); x.fillStyle = '#e8e8e8'; x.fillRect(-60, 120, 22, 8); x.fillRect(38, 120, 22, 8); }
  if (extra.tie) { x.fillStyle = '#e8e8e8'; x.beginPath(); x.moveTo(-18, 70); x.lineTo(18, 70); x.lineTo(0, 110); x.fill(); x.fillStyle = '#7a1a2a'; x.beginPath(); x.moveTo(-6, 76); x.lineTo(6, 76); x.lineTo(8, 130); x.lineTo(0, 140); x.lineTo(-8, 130); x.fill(); }
  // neck and head
  x.fillStyle = skin; x.fillRect(-16, 40, 32, 34);
  // long hair behind the head
  if (t.hair === 3 || t.hair === 5) { x.fillStyle = hair; x.beginPath(); x.ellipse(0, 18, 56, t.hair === 5 ? 78 : 64, 0, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = skin; x.beginPath(); x.ellipse(0, 0, 44, 56, 0, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(-44, 4, 8, 13, 0, 0, 7); x.ellipse(44, 4, 8, 13, 0, 0, 7); x.fill();
  // hair on top
  x.fillStyle = hair;
  if (t.hair === 0) { x.beginPath(); x.ellipse(0, -30, 46, 30, 0, Math.PI, 0); x.fill(); }
  else if (t.hair === 1) { x.beginPath(); x.ellipse(0, -28, 48, 36, 0, Math.PI * 1.02, -0.02); x.fill(); x.beginPath(); x.ellipse(-30, -32, 24, 18, -0.6, 0, 7); x.fill(); }
  else if (t.hair === 2) { for (let k = 0; k < 9; k++) { x.beginPath(); x.arc(-40 + k * 10, -40 + Math.abs(k - 4) * 3, 15, 0, 7); x.fill(); } }
  else if (t.hair === 3) { x.beginPath(); x.ellipse(0, -30, 48, 32, 0, Math.PI, 0); x.fill(); }
  else if (t.hair === 4) { x.beginPath(); x.ellipse(0, -46, 30, 10, 0, Math.PI, 0); x.fill(); }
  else { x.beginPath(); x.ellipse(0, -28, 48, 34, 0, Math.PI, 0); x.fill(); x.beginPath(); x.arc(0, -66, 18, 0, 7); x.fill(); }
  // face
  x.fillStyle = '#1a1410'; x.beginPath(); x.ellipse(-16, 0, 4.5, 5.5, 0, 0, 7); x.ellipse(16, 0, 4.5, 5.5, 0, 0, 7); x.fill();
  x.strokeStyle = 'rgba(40,20,10,0.6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(-24, -14); x.lineTo(-9, -16); x.moveTo(9, -16); x.lineTo(24, -14); x.stroke();
  x.strokeStyle = 'rgba(60,30,20,0.4)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, 2); x.lineTo(-5, 18); x.lineTo(2, 20); x.stroke();
  x.strokeStyle = '#7a3a30'; x.lineWidth = 3; x.beginPath(); x.arc(0, 26, 12, 0.25, Math.PI - 0.25); x.stroke();
  if (t.beard) { x.fillStyle = t.beard === 1 ? hair + '88' : hair; x.beginPath(); x.moveTo(-42, 8); x.quadraticCurveTo(-36, 60, 0, 62); x.quadraticCurveTo(36, 60, 42, 8); x.quadraticCurveTo(30, 40, 0, 42); x.quadraticCurveTo(-30, 40, -42, 8); x.fill(); if (t.beard === 2) { x.beginPath(); x.ellipse(0, 33, 14, 5, 0, 0, 7); x.fill(); } x.strokeStyle = '#7a3a30'; x.beginPath(); x.arc(0, 30, 9, 0.3, Math.PI - 0.3); x.stroke(); }
  if (t.glasses) { x.strokeStyle = '#1a1a1a'; x.lineWidth = 3.5; if (t.glasses === 1) { x.beginPath(); x.arc(-16, 0, 12, 0, 7); x.moveTo(28, 0); x.arc(16, 0, 12, 0, 7); x.stroke(); } else { x.strokeRect(-30, -10, 26, 20); x.strokeRect(4, -10, 26, 20); } x.beginPath(); x.moveTo(-4, -2); x.lineTo(4, -2); x.stroke(); }
  if (extra.cap) { x.fillStyle = extra.cap; x.beginPath(); x.ellipse(0, -36, 48, 26, 0, Math.PI, 0); x.fill(); x.fillRect(-10, -40, 70, 10); }
  x.restore();
}
export const outfitFor = (role) => (role === 'courier' ? { col: '#3a3a3a', hivis: true, cap: '#2a2a2a' } : role === 'contractor' ? { col: '#2a4a7a', hivis: true } : role === 'staff' ? { col: '#3a4450', tie: false } : role === 'official' ? { col: '#1a2030', tie: true } : { col: '#5a4a3a' });

// ---------------------------------------------------------------- the Northgate logo
export function logo(x, X, Y, s, col = '#1e3a6a', letter = '#ffffff') {
  x.save(); x.translate(X, Y); x.scale(s / 100, s / 100);
  x.fillStyle = col; x.beginPath(); x.moveTo(0, -40); x.lineTo(34, -26); x.lineTo(30, 14); x.quadraticCurveTo(18, 36, 0, 44); x.quadraticCurveTo(-18, 36, -30, 14); x.lineTo(-34, -26); x.closePath(); x.fill();
  x.fillStyle = letter; x.font = `900 40px ${UI}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', 0, 2);
  x.restore();
}
// ---------------------------------------------------------------- documents (all drawn at their own natural size; the caller scales)
export const DOC_SIZE = { badge: [540, 860], photoid: [860, 540], contractor: [860, 540], workorder: [760, 980], delivery: [760, 980], letter: [760, 980] };
function holo(x, X, Y) {
  const g = x.createLinearGradient(X - 34, Y - 34, X + 34, Y + 34);
  ['#d8d8e8', '#f8f0ff', '#b8e8f0', '#f0f8d0', '#e8c8f0', '#d0d8e8'].forEach((c, i) => g.addColorStop(i / 5, c));
  x.fillStyle = g; x.beginPath(); x.arc(X, Y, 34, 0, 7); x.fill(); x.strokeStyle = 'rgba(120,120,140,0.6)'; x.lineWidth = 2; x.stroke();
  x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 3; x.beginPath(); x.arc(X, Y, 20, 0.5, 2.6); x.stroke();
  fitT(x, 'NG', X, Y + 2, 40, 18, 'rgba(90,90,120,0.8)', 900, 'center', UI);
}
export function drawDoc(x, d) {
  const [w, h] = DOC_SIZE[d.type];
  if (d.type === 'badge') {
    rr(x, 0, 0, w, h, 34, '#f8f8f4'); x.strokeStyle = '#c8c8c0'; x.lineWidth = 3; rr(x, 2, 2, w - 4, h - 4, 32, null, '#c8c8c0', 3);
    rr(x, w / 2 - 50, 22, 100, 20, 10, '#d8d8d0');
    x.fillStyle = LEVEL_COL[d.level]; x.fillRect(0, 60, w, 120);
    logo(x, 80, 120, 90, '#ffffff', LEVEL_COL[d.level]);
    fitT(x, 'NORTHGATE', 140, 108, 360, 52, '#ffffff', 900, 'left', UI); fitT(x, 'DATA CENTRE', 142, 152, 360, 26, '#ffffffd0', 700, 'left', UI);
    rr(x, 120, 210, 300, 350, 10, '#d8e0e8'); x.save(); x.beginPath(); x.rect(120, 210, 300, 350); x.clip(); portrait(x, 270, 380, 170, d.photo, '#3a4450'); x.restore();
    fitT(x, d.name, w / 2, 610, w - 60, 46, '#111', 800, 'center', UI);
    fitT(x, d.dept, w / 2, 656, w - 60, 28, '#444', 600, 'center', UI);
    fitT(x, d.id, w / 2, 708, w - 60, 38, '#111', 700, 'center', MONO);
    rr(x, 40, 750, 250, 70, 10, LEVEL_COL[d.level]); fitT(x, `ACCESS ${d.level}`, 165, 786, 230, 30, '#fff', 900, 'center', UI);
    fitT(x, `EXPIRES ${d.expiry}`, 330, 786, 200, 24, '#333', 700, 'left', MONO);
    if (d.holo) holo(x, w - 70, 670);
  } else if (d.type === 'photoid') {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#e4ecf4'); g.addColorStop(1, '#c8d8e8'); rr(x, 0, 0, w, h, 26, g);
    for (let i = 0; i < 18; i++) { x.strokeStyle = 'rgba(80,120,170,0.12)'; x.lineWidth = 2; x.beginPath(); x.arc(w * 0.7, h * 0.6, 40 + i * 18, 0, 7); x.stroke(); }
    x.fillStyle = '#2a4a7a'; x.fillRect(0, 0, w, 74); fitT(x, 'PHOTOCARD IDENTITY CARD', 30, 38, w - 60, 34, '#fff', 800, 'left', UI);
    rr(x, 30, 100, 250, 310, 8, '#e8eef4', '#90a0b0', 2); x.save(); x.beginPath(); x.rect(30, 100, 250, 310); x.clip(); portrait(x, 155, 250, 150, d.photo, '#4a4a4a'); x.restore();
    [['NAME', d.name], ['DATE OF BIRTH', d.dob], ['VALID UNTIL', d.expiry], ['CARD No.', 'ID' + d.name.length * 731 + '2296']].forEach(([k, v], i) => { fitT(x, k, 320, 130 + i * 86, 500, 20, '#4a6a8a', 700, 'left', UI); fitT(x, v, 320, 162 + i * 86, 500, 34, '#111', 700, 'left', i === 0 ? UI : MONO); });
    x.font = `400 30px ${HAND}`; fitT(x, d.name.split(' ')[0], 60, 470, 220, 34, '#1a2a6a', 400, 'left', HAND);
  } else if (d.type === 'contractor') {
    rr(x, 0, 0, w, h, 26, '#fafaf6'); x.fillStyle = d.col; x.fillRect(0, 0, w, 90);
    fitT(x, d.company.toUpperCase(), 30, 48, w - 60, 38, '#fff', 900, 'left', UI);
    rr(x, 30, 120, 250, 310, 8, '#e8eef4', '#b0b8c0', 2); x.save(); x.beginPath(); x.rect(30, 120, 250, 310); x.clip(); portrait(x, 155, 270, 150, d.photo, '#2a4a7a', { hivis: true }); x.restore();
    fitT(x, 'CONTRACTOR', 320, 150, 500, 28, d.col, 900, 'left', UI);
    fitT(x, d.name, 320, 210, 500, 42, '#111', 800, 'left', UI);
    fitT(x, 'Company', 320, 280, 500, 20, '#666', 700, 'left', UI); fitT(x, d.company, 320, 312, 500, 28, '#111', 700, 'left', UI);
    fitT(x, 'Valid on client sites with a work order', 320, 380, 500, 20, '#666', 500, 'left', UI);
    x.fillStyle = d.col; x.fillRect(0, h - 40, w, 40);
  } else if (d.type === 'workorder' || d.type === 'delivery' || d.type === 'letter') {
    x.fillStyle = '#fbfaf3'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d8d4c0'; x.lineWidth = 3; x.strokeRect(2, 2, w - 4, h - 4);
    if (d.type === 'workorder') {
      x.fillStyle = d.col; x.fillRect(0, 0, w, 100); fitT(x, d.company, 40, 52, w - 80, 40, '#fff', 900, 'left', UI);
      fitT(x, 'WORK ORDER', 40, 160, 400, 48, '#111', 900, 'left', UI); fitT(x, d.wo, w - 40, 160, 300, 40, '#111', 700, 'right', MONO);
      [['Site', 'Northgate Data Centre'], ['Date of visit', d.date], ['Booked by (host)', d.host], ['Work', d.task]].forEach(([k, v], i) => { fitT(x, k, 40, 250 + i * 110, 300, 24, '#777', 700, 'left', UI); x.strokeStyle = '#ccc'; x.beginPath(); x.moveTo(40, 300 + i * 110); x.lineTo(w - 40, 300 + i * 110); x.stroke(); fitT(x, v, 40, 284 + i * 110, w - 80, 34, '#1a2a6a', 400, 'left', i === 3 ? UI : HAND); });
      fitT(x, 'Authorised signature', 40, 760, 300, 22, '#777', 700, 'left', UI);
      if (d.signed) { x.strokeStyle = '#1a2a6a'; x.lineWidth = 4; x.beginPath(); x.moveTo(60, 860); for (let k = 0; k < 9; k++) x.quadraticCurveTo(80 + k * 40, 800 + (k % 2) * 90, 100 + k * 40, 850); x.stroke(); }
      x.strokeStyle = '#999'; x.beginPath(); x.moveTo(40, 880); x.lineTo(500, 880); x.stroke();
    } else if (d.type === 'delivery') {
      x.fillStyle = d.col; x.fillRect(0, 0, w, 100); fitT(x, d.courier.toUpperCase(), 40, 52, w - 80, 42, '#fff', 900, 'left', UI);
      fitT(x, 'DELIVERY NOTE', 40, 160, 500, 46, '#111', 900, 'left', UI);
      for (let i = 0; i < 26; i++) { x.fillStyle = '#111'; x.fillRect(w - 300 + i * 10, 130, i % 3 ? 4 : 7, 60); }
      [['Deliver to', d.to], ['Department', d.dept], ['Address', 'Northgate Data Centre, gatehouse']].forEach(([k, v], i) => { fitT(x, k, 40, 250 + i * 100, 300, 24, '#777', 700, 'left', UI); fitT(x, v, 40, 288 + i * 100, w - 80, 36, '#111', 700, 'left', UI); });
      fitT(x, 'Contents', 40, 560, 300, 24, '#777', 700, 'left', UI);
      wrap(x, d.item, 40, 600, w - 80, 32, 42, d.usb ? '#a01810' : '#111', 700, UI);
      if (d.usb) { rr(x, 40, 760, 220, 90, 12, '#2a2a2a'); rr(x, 260, 785, 60, 40, 6, '#b8b8b8'); fitT(x, 'FREE GIFT!', 150, 806, 200, 30, '#ffd040', 900, 'center', UI); }
    } else {
      x.fillStyle = '#8a1a10'; x.fillRect(0, 0, w, 14);
      fitT(x, d.org.toUpperCase(), 40, 80, w - 80, 34, '#8a1a10', 900, 'left', SERIF);
      fitT(x, 'NOTICE OF INSPECTION', 40, 170, w - 80, 40, '#111', 800, 'left', SERIF);
      wrap(x, `This is to certify that ${d.name} is authorised to carry out an unannounced fire safety inspection of these premises, including all plant and server rooms. Please give the inspector full and immediate access.`, 40, 250, w - 80, 28, 40, '#222', 400, SERIF);
      wrap(x, `To verify, telephone the duty officer on ${d.phone}.`, 40, 560, w - 80, 28, 40, '#222', 700, SERIF);
      x.strokeStyle = '#1a2a6a'; x.lineWidth = 4; x.beginPath(); x.moveTo(60, 760); for (let k = 0; k < 7; k++) x.quadraticCurveTo(80 + k * 40, 700 + (k % 2) * 80, 100 + k * 40, 750); x.stroke();
      fitT(x, 'Chief Fire Officer', 40, 820, 400, 24, '#555', 600, 'left', SERIF);
      x.strokeStyle = 'rgba(140,20,20,0.5)'; x.lineWidth = 6; x.beginPath(); x.arc(w - 160, 780, 80, 0, 7); x.stroke(); fitT(x, 'OFFICIAL', w - 160, 782, 130, 26, 'rgba(140,20,20,0.6)', 900, 'center', SERIF);
    }
  }
}
