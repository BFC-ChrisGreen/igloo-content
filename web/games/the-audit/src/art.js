// Canvas artwork shared between the 3D room and the close-up panels.
import { rng, noiseFill, rr, T, fitT, wrap, UI, HAND, MONO } from './util.js';
import * as D from './data.js';

// ---------------------------------------------------------------- paper documents (design width 1000)
function docHead(x, w, h, title, sub, col) {
  const s = w / 1000;
  x.fillStyle = '#fdfdf9'; x.fillRect(0, 0, w, h);
  x.fillStyle = col; x.fillRect(0, 0, w, 120 * s);
  fitT(x, title, 50 * s, 52 * s, 900 * s, 50 * s, '#ffffff', 700);
  fitT(x, sub, 50 * s, 96 * s, 900 * s, 26 * s, 'rgba(255,255,255,0.85)', 400);
  return s;
}
export const DOCS = [
  {
    id: 'fire', title: 'Fire warden roll', h: 1300, draw(x, w, h) {
      const s = docHead(x, w, h, 'FIRE WARDEN ROLL', 'Head office · everyone in the building · updated 1 October 2026', '#c3262c');
      let y = 190;
      for (const [area, names] of D.FIRE_ROLL) {
        fitT(x, area, 60 * s, y * s, 880 * s, 34 * s, '#c3262c', 700); y += 52;
        for (const n of names) { x.strokeStyle = '#555'; x.lineWidth = 3 * s; x.strokeRect(70 * s, (y - 16) * s, 30 * s, 30 * s); fitT(x, n, 125 * s, y * s, 800 * s, 38 * s, '#1b1b1b', 500); y += 50; }
        y += 18;
      }
      wrap(x, 'Staff on leave are not listed. Fire wardens: Zoe Lambert (office), Sam Okoro (warehouse).', 60 * s, (h / s - 90) * s, 880 * s, 28 * s, 36 * s, '#555', 400);
    },
  },
  {
    id: 'hr', title: 'HR news', h: 1300, draw(x, w, h) {
      const s = docHead(x, w, h, 'HR NEWS · October', 'From Zoe Lambert, HR', '#2a7d4f');
      fitT(x, 'Congratulations, Helen!', 60 * s, 200 * s, 880 * s, 50 * s, '#2a7d4f', 700);
      let y = 260;
      y += wrap(x, 'Congratulations to Helen Price (Accounts) on the arrival of baby Ava! Helen is on maternity leave until April 2027 and is still on the payroll for statutory maternity pay.', 60 * s, y * s, 880 * s, 36 * s, 50 * s, '#1b1b1b') * 50 + 50;
      fitT(x, 'Joiners and leavers this year', 60 * s, y * s, 880 * s, 44 * s, '#2a7d4f', 700); y += 66;
      y += wrap(x, 'Joined: Leah Ford, Customer Service (January).\nLeft: no leavers.\nNo other new starters so far this year.', 60 * s, y * s, 880 * s, 36 * s, 50 * s, '#1b1b1b') * 50 + 50;
      fitT(x, 'Reminder', 60 * s, y * s, 880 * s, 44 * s, '#2a7d4f', 700); y += 66;
      wrap(x, 'Every new employee needs a signed contract and an HR file BEFORE they are added to the payroll.', 60 * s, y * s, 880 * s, 36 * s, 50 * s, '#1b1b1b');
    },
  },
  {
    id: 'suppliers', title: 'Approved suppliers', h: 1300, draw(x, w, h) {
      const s = docHead(x, w, h, 'APPROVED SUPPLIER LIST', 'Approved by Mark Ellison, Finance Director · 2026', '#1d4fb8');
      let y = 205;
      wrap(x, 'Only these suppliers may be set up and paid. New suppliers must be approved by the Finance Director first.', 60 * s, y * s, 880 * s, 32 * s, 44 * s, '#333'); y += 130;
      D.SUPPLIERS.forEach((n, i) => {
        rr(x, 60 * s, (y - 32) * s, 880 * s, 64 * s, 8 * s, i % 2 ? '#ffffff' : '#eef3fb');
        fitT(x, `${i + 1}.  ${n}`, 80 * s, y * s, 840 * s, 38 * s, '#1b1b1b', 500); y += 76;
      });
    },
  },
  {
    id: 'purchasing', title: 'Purchasing policy', h: 1300, draw(x, w, h) {
      const s = docHead(x, w, h, 'PURCHASING POLICY', 'How we buy and how we pay', '#4b3a8f');
      const items = [
        'Every purchase needs an approved purchase order (PO) before anything is ordered.',
        'The warehouse signs a goods received note (GRN) when the goods arrive.',
        'Only pay an invoice when it matches its PO and its GRN: same supplier, same goods, same amount. This is the "three-way match".',
        'Exception: utilities and business rates paid by direct debit don\'t need a PO or GRN.',
        'New suppliers must be approved by the Finance Director and added to the approved supplier list.',
      ];
      let y = 210;
      items.forEach((t, i) => {
        x.fillStyle = '#4b3a8f'; x.beginPath(); x.arc(85 * s, (y + 4) * s, 26 * s, 0, 7); x.fill();
        T(x, String(i + 1), 85 * s, (y + 6) * s, 30 * s, '#fff', 700, 'center');
        y += wrap(x, t, 135 * s, y * s, 800 * s, 34 * s, 46 * s, '#1b1b1b') * 46 + 40;
      });
    },
  },
  {
    id: 'expenses', title: 'Expenses policy', h: 1300, draw(x, w, h) {
      const s = docHead(x, w, h, 'EXPENSES POLICY', 'Corporate cards and expense claims', '#b06a00');
      const items = [
        ['Approval limit', 'Any claim of £500 or more must be approved by the Finance Director (the Managing Director for the FD\'s own claims).'],
        ['Receipts', 'Attach a receipt to every claim over £25.'],
        ['Splitting', 'Never split one purchase into smaller claims to stay under the approval limit. This is a disciplinary offence.'],
        ['Checks', 'Internal audit runs Benford\'s law analysis on every card each year.'],
      ];
      let y = 210;
      for (const [k, v] of items) { fitT(x, k, 60 * s, y * s, 880 * s, 40 * s, '#b06a00', 700); y += 56; y += wrap(x, v, 60 * s, y * s, 880 * s, 34 * s, 46 * s, '#1b1b1b') * 46 + 40; }
    },
  },
];

export function drawRegister(x, w, h) { // clipboard: corporate card register
  const s = docHead(x, w, h, 'CORPORATE CARD REGISTER', 'Who holds which company card · keep up to date', '#3a4450');
  let y = 220;
  fitT(x, 'Card', 60 * s, y * s, 230 * s, 32 * s, '#555', 700); fitT(x, 'Cardholder', 330 * s, y * s, 300 * s, 32 * s, '#555', 700); fitT(x, 'Job', 640 * s, y * s, 300 * s, 32 * s, '#555', 700);
  y += 40; x.fillStyle = '#999'; x.fillRect(60 * s, y * s, 880 * s, 3 * s); y += 60;
  for (const [c, n, j] of D.REGISTER) {
    fitT(x, c, 60 * s, y * s, 250 * s, 40 * s, '#1b1b1b', 700, 'left', MONO);
    fitT(x, n, 330 * s, y * s, 290 * s, 40 * s, '#1b1b1b', 500);
    fitT(x, j, 640 * s, y * s, 310 * s, 32 * s, '#444', 400);
    y += 90; x.fillStyle = '#ddd'; x.fillRect(60 * s, (y - 45) * s, 880 * s, 2 * s);
  }
  wrap(x, 'Cards are issued by the Finance Manager. Report lost cards to finance straight away.', 60 * s, (y + 30) * s, 880 * s, 30 * s, 40 * s, '#555');
  T(x, 'Last checked: J.B.', 940 * s, (h / s - 60) * s, 34 * s, '#1d4fb8', 400, 'right', HAND);
}

export function drawAccess(x, w, h) { // printout: system access review (landscape, design width 1000)
  const s = docHead(x, w, h, 'FINANCE SYSTEM ACCESS REVIEW · Q3 2026', 'Who can do what in the finance system · prepared by IT', '#30363d');
  const c0 = 60, c1 = 330, cw = 124;
  let y = 180;
  D.RIGHTS.forEach((r, i) => wrap(x, r, (c1 + i * cw + cw / 2) * s, (y + 40) * s, (cw - 10) * s, 22 * s, 26 * s, '#333', 700, UI, 'center'));
  y += 110;
  for (const [n, role, r] of D.ACCESS) {
    fitT(x, n, c0 * s, (y - 10) * s, 260 * s, 30 * s, '#1b1b1b', 700);
    fitT(x, role, c0 * s, (y + 22) * s, 260 * s, 22 * s, '#555', 400);
    r.forEach((v, i) => { const cx = (c1 + i * cw + cw / 2) * s; if (v) T(x, '✔', cx, y * s, 40 * s, '#1e7a3a', 700, 'center'); else T(x, '–', cx, y * s, 34 * s, '#aaa', 400, 'center'); });
    y += 70; x.fillStyle = '#e2e2e2'; x.fillRect(c0 * s, (y - 32) * s, 880 * s, 2 * s);
  }
  rr(x, 50 * s, (y + 5) * s, 900 * s, 150 * s, 10 * s, '#fff4ce', '#e0a400', 3 * s);
  wrap(x, 'Reviewer\'s note: J. Barker was given temporary full access during the system upgrade in February. Remove it as soon as possible.  Status: NOT YET DONE', 75 * s, (y + 45) * s, 850 * s, 26 * s, 34 * s, '#3b2f00', 600);
}

// The shredded letter: design 1200 x 880. A colour band runs across the top so the strips can be lined up.
export const LETTER_W = 1200, LETTER_H = 880;
export function drawLetter(x, w, h) {
  const s = w / LETTER_W;
  x.save(); x.scale(s, s);
  x.fillStyle = '#fbfbf7'; x.fillRect(0, 0, LETTER_W, LETTER_H);
  const g = x.createLinearGradient(0, 0, LETTER_W, 0);
  g.addColorStop(0, '#0f8f8f'); g.addColorStop(0.5, '#1d4fb8'); g.addColorStop(1, '#6a2fb0');
  x.fillStyle = g; x.fillRect(0, 0, LETTER_W, 26);
  fitT(x, 'NORTHBANK', 60, 95, 440, 64, '#1d4fb8', 800);
  fitT(x, 'Business Banking · 14 Park Row, Leeds LS1 5HD', 1140, 82, 560, 26, '#444', 400, 'right');
  T(x, '3 March 2026', 1140, 122, 30, '#444', 400, 'right');
  ['Ms J Barker', '7 Kirkstall Court', 'Leeds LS5 3AB'].forEach((l, i) => T(x, l, 60, 200 + i * 44, 34, '#1b1b1b', 400));
  T(x, 'Your new business account: APEX FACILITY SERVICES', 60, 380, 40, '#1b1b1b', 700);
  fitT(x, 'Sort code 20-45-77     Account number 63018442', 60, 440, 1080, 40, '#c3262c', 700, 'left', MONO);
  wrap(x, 'Dear Ms Barker, thank you for opening a business current account with us for Apex Facility Services. You are the only person who can sign for this account. Your debit card will arrive separately within five working days.', 60, 530, 1080, 34, 50, '#1b1b1b');
  T(x, 'Yours sincerely,   The Business Banking Team', 60, 760, 34, '#1b1b1b', 400);
  x.fillStyle = 'rgba(29,79,184,0.25)'; x.fillRect(0, 846, LETTER_W, 34);
  x.restore();
}

// ---------------------------------------------------------------- posters and signs
export function drawPosterTriangle(x, w, h) {
  const s = w / 600;
  x.fillStyle = '#16212e'; x.fillRect(0, 0, w, h);
  fitT(x, 'THE FRAUD TRIANGLE', w / 2, 52 * s, 540 * s, 40 * s, '#ffc040', 800, 'center');
  const A = [300, 205], B = [80, 560], C = [520, 560];
  x.strokeStyle = '#ffc040'; x.lineWidth = 8 * s; x.beginPath(); x.moveTo(A[0] * s, A[1] * s); x.lineTo(B[0] * s, B[1] * s); x.lineTo(C[0] * s, C[1] * s); x.closePath(); x.stroke();
  const lab = (t, sub, px, py) => { fitT(x, t, px * s, py * s, 260 * s, 34 * s, '#ffffff', 800, 'center'); fitT(x, sub, px * s, (py + 36) * s, 260 * s, 22 * s, '#b9c6d3', 400, 'center'); };
  lab('PRESSURE', 'money worries, targets', 300, 128);
  lab('OPPORTUNITY', 'weak controls', 150, 620);
  lab('RATIONALISATION', '"I\'ll pay it back"', 450, 620);
  wrap(x, 'Fraud happens when all three meet. Controls remove the opportunity.', w / 2, 730 * s, 520 * s, 26 * s, 36 * s, '#d6dde6', 400, UI, 'center');
}
export function drawPosterValues(x, w, h) {
  const s = w / 600;
  x.fillStyle = '#f4efe6'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#7a1f2b'; x.fillRect(0, 0, w, 150 * s);
  fitT(x, 'HARTLEY & FINCH', w / 2, 60 * s, 540 * s, 46 * s, '#ffffff', 800, 'center');
  fitT(x, 'Catering supplies since 1987', w / 2, 112 * s, 540 * s, 26 * s, '#f4d6db', 400, 'center');
  ['Honesty', 'Teamwork', 'Service', 'Value'].forEach((v, i) => {
    fitT(x, v.toUpperCase(), w / 2, (230 + i * 145) * s, 500 * s, 50 * s, '#7a1f2b', 800, 'center');
    x.fillStyle = '#d9cbb3'; x.fillRect(150 * s, (270 + i * 145) * s, 300 * s, 3 * s);
  });
}
export function drawDoorSign(x, w, h) {
  x.fillStyle = '#f2f2ee'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#7a1f2b'; x.fillRect(0, 0, w, h * 0.45);
  fitT(x, 'FINANCE', w / 2, h * 0.24, w * 0.9, h * 0.26, '#fff', 800, 'center');
  fitT(x, 'Staff only beyond this point', w / 2, h * 0.64, w * 0.86, h * 0.12, '#333', 600, 'center');
  fitT(x, 'Please keep this door closed', w / 2, h * 0.83, w * 0.86, h * 0.1, '#555', 400, 'center');
}
export function drawSticky(x, w, h) {
  x.fillStyle = '#fbe36a'; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(0,0,0,0.06)'; x.fillRect(0, 0, w, h * 0.12);
  const lines = ['Apex invoices:', 'Jo says pay them', 'straight away,', 'she\'s approved them', '— C'];
  lines.forEach((l, i) => fitT(x, l, w * 0.08, h * (0.27 + i * 0.15), w * 0.84, h * 0.12, '#1d2b55', 400, 'left', HAND));
}
export function drawNotice(x, w, h, docCanvases) { // cork board with the documents pinned on
  noiseFill(x, w, h, '#b88a55', 40, 31);
  const R = rng(8);
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '60,35,10' : '230,190,140'},0.25)`; x.fillRect(R() * w, R() * h, 3, 3); }
  const n = docCanvases.length, dw = w / (n + 0.6), dh = dw * 1.3;
  docCanvases.forEach((c, i) => {
    const px = dw * 0.3 + i * dw + dw * 0.04, py = (h - dh) / 2 + (i % 2 ? 18 : -10), rot = (R() - 0.5) * 0.06;
    x.save(); x.translate(px + dw * 0.46, py + dh / 2); x.rotate(rot);
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(-dw * 0.46 + 6, -dh / 2 + 8, dw * 0.92, dh);
    x.drawImage(c, -dw * 0.46, -dh / 2, dw * 0.92, dh);
    x.fillStyle = ['#c3262c', '#1d4fb8', '#2a9d4a', '#e0a400', '#7a3fa0'][i % 5]; x.beginPath(); x.arc(0, -dh / 2 + 14, 10, 0, 7); x.fill();
    x.restore();
  });
}
export function drawTV(x, w, h, t) { // rolling business news, scenery only
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d2340'); g.addColorStop(1, '#081426');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#b3121f'; x.fillRect(0, h * 0.72, w, h * 0.14);
  T(x, 'BUSINESS NEWS', w * 0.04, h * 0.1, h * 0.07, '#ffffff', 800);
  fitT(x, 'Payroll fraud: firm\'s "ghost workers" cost £1m', w * 0.04, h * 0.3, w * 0.92, h * 0.07, '#ffffff', 700);
  wrap(x, 'Auditors say fake employees went unnoticed for three years because nobody checked the payroll against real staff.', w * 0.04, h * 0.42, w * 0.92, h * 0.045, h * 0.065, '#cfe0f5');
  const tick = 'FTSE 100 ▲ 0.4%  ·  Pound $1.27  ·  Inflation 2.6%  ·  Interest rates held at 4%  ·  Small firms "losing 5% of revenue to fraud", survey says  ·  ';
  x.font = `700 ${h * 0.06}px ${UI}`; const tw = x.measureText(tick).width, off = (t * 60) % tw;
  x.save(); x.beginPath(); x.rect(0, h * 0.72, w, h * 0.14); x.clip();
  for (let k = -1; k < 3; k++) T(x, tick, k * tw - off, h * 0.79, h * 0.06, '#ffffff', 700);
  x.restore();
  T(x, 'LIVE', w * 0.96, h * 0.1, h * 0.06, '#ff5050', 800, 'right');
}
export function drawBinders(x, w, h) {
  const R = rng(14), cols = ['#1d4fb8', '#7a1f2b', '#2a9d4a', '#e0a400', '#4b4f57', '#7a3fa0', '#e9e9e4'];
  const labels = ['PAYROLL 2026', 'VAT', 'BANK', 'PURCHASE LEDGER', 'SALES LEDGER', 'PAYROLL 2025', 'EXPENSES', 'BUDGETS', 'AUDIT 2025', 'INSURANCE', 'SUPPLIERS', 'FIXED ASSETS', 'HMRC'];
  let px = 0, k = 0;
  x.fillStyle = '#2a1d12'; x.fillRect(0, 0, w, h);
  while (px < w - 20) {
    const bw = 40 + R() * 40, bh = h * (0.75 + R() * 0.22), col = cols[Math.floor(R() * cols.length)];
    x.fillStyle = col; x.fillRect(px, h - bh, bw - 3, bh);
    x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(px + 6, h - bh + 20, bw - 15, bh * 0.45);
    x.save(); x.translate(px + bw / 2 - 1, h - bh + 20 + bh * 0.225); x.rotate(-Math.PI / 2);
    fitT(x, labels[k++ % labels.length], 0, 0, bh * 0.42, Math.min(18, bw * 0.4), '#222', 700, 'center'); x.restore();
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(px + bw / 2, h - bh * 0.2, 7, 0, 7); x.fill();
    px += bw;
  }
}
export function drawPhotoFrame(x, w, h) { // holiday snap on Raj's desk, scenery
  x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h);
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f6b26b'); g.addColorStop(0.55, '#fbe3b8'); g.addColorStop(0.56, '#2e7fb8'); g.addColorStop(1, '#1d5a86');
  x.fillStyle = g; x.fillRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
  x.fillStyle = '#ffd34d'; x.beginPath(); x.arc(w * 0.7, h * 0.45, h * 0.1, 0, 7); x.fill();
  x.fillStyle = '#3b2a1e'; [[0.3, 0.13], [0.42, 0.16], [0.52, 0.11]].forEach(([px, r]) => { x.beginPath(); x.arc(w * px, h * 0.62, h * r * 0.5, 0, 7); x.fill(); x.fillRect(w * px - h * r * 0.4, h * 0.62, h * r * 0.8, h * 0.3); });
}

export function drawCity(x, w, h) {
  const R = rng(9);
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#060b1a'); g.addColorStop(0.7, '#1a2140'); g.addColorStop(1, '#3a2a3a');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i++) { x.fillStyle = `rgba(255,255,255,${R() * 0.5})`; x.fillRect(R() * w, R() * h * 0.4, 2, 2); }
  for (let layer = 0; layer < 3; layer++) {
    let bx = -20;
    while (bx < w) {
      const bw = 40 + R() * 110, bh = h * (0.25 + R() * 0.45) * (1 - layer * 0.2), top = h - bh;
      const shade = 12 + layer * 8;
      x.fillStyle = `rgb(${shade},${shade + 3},${shade + 10})`; x.fillRect(bx, top, bw, bh);
      for (let wy = top + 10; wy < h - 6; wy += 14) for (let wx = bx + 6; wx < bx + bw - 8; wx += 12) {
        if (R() < 0.33 - layer * 0.08) { x.fillStyle = R() < 0.8 ? '#ffd98a' : '#bfe4ff'; x.fillRect(wx, wy, 6, 8); }
      }
      if (R() < 0.3) { x.fillStyle = '#ff3b3b'; x.fillRect(bx + bw / 2 - 2, top - 4, 4, 4); }
      bx += bw + R() * 10;
    }
  }
}
export function drawCarpet(x, w, h) {
  noiseFill(x, w, h, '#3d434b', 26, 3);
  const R = rng(4), n = 4, t = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    x.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * 0.04})`;
    x.fillRect(i * t, j * t, t, t);
    x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 1;
    const vert = (i + j) % 2 === 0;
    for (let k = 0; k < 40; k++) {
      x.beginPath();
      const o = R() * t;
      if (vert) { x.moveTo(i * t + o, j * t); x.lineTo(i * t + o, j * t + t); } else { x.moveTo(i * t, j * t + o); x.lineTo(i * t + t, j * t + o); }
      x.stroke();
    }
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 2; x.strokeRect(i * t, j * t, t, t);
  }
}
export function drawCeiling(x, w, h) {
  noiseFill(x, w, h, '#e3e1dc', 14, 6);
  const R = rng(2);
  for (let i = 0; i < 900; i++) { x.fillStyle = 'rgba(0,0,0,0.07)'; x.fillRect(R() * w, R() * h, 2, 2); }
  x.strokeStyle = '#b9b6ae'; x.lineWidth = 6; x.strokeRect(0, 0, w, h);
}
export function drawWood(x, w, h) {
  noiseFill(x, w, h, '#b48c5c', 18, 8);
  const R = rng(12);
  for (let i = 0; i < 70; i++) {
    x.strokeStyle = `rgba(${R() < 0.5 ? '90,60,30' : '210,170,120'},${0.08 + R() * 0.12})`; x.lineWidth = 1 + R() * 3;
    const y0 = R() * h;
    x.beginPath(); x.moveTo(0, y0);
    for (let xx = 0; xx <= w; xx += 40) x.lineTo(xx, y0 + Math.sin(xx * 0.01 + i) * 6);
    x.stroke();
  }
}
export function drawKeyboard(x, w, h) {
  x.fillStyle = '#1b1d21'; x.fillRect(0, 0, w, h);
  const rows = 5, cols = 15, kw = w / cols, kh = h / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (r === 4 && c > 3 && c < 11) { if (c === 4) rr(x, c * kw + 2, r * kh + 2, kw * 7 - 4, kh - 4, 3, '#2e3137'); continue; }
    rr(x, c * kw + 2, r * kh + 2, kw - 4, kh - 4, 3, '#2e3137');
  }
}
export function drawSign(x, w, h, text, col) {
  x.fillStyle = '#060606'; x.fillRect(0, 0, w, h);
  for (let yy = 4; yy < h; yy += 8) for (let xx = 4; xx < w; xx += 8) { x.fillStyle = 'rgba(255,255,255,0.03)'; x.fillRect(xx, yy, 4, 4); }
  x.shadowColor = col; x.shadowBlur = 18;
  fitT(x, text, w / 2, h / 2 + 4, w * 0.92, h * 0.56, col, 700, 'center', MONO);
  x.shadowBlur = 0;
}
export function drawClock(x, w, h, date) {
  const c = w / 2;
  x.fillStyle = '#f7f7f4'; x.beginPath(); x.arc(c, c, c * 0.98, 0, 7); x.fill();
  x.strokeStyle = '#1b1b1b'; x.lineWidth = w * 0.04; x.stroke();
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, r1 = c * 0.86, r2 = i % 5 ? c * 0.82 : c * 0.74;
    x.lineWidth = i % 5 ? w * 0.006 : w * 0.02;
    x.beginPath(); x.moveTo(c + Math.sin(a) * r1, c - Math.cos(a) * r1); x.lineTo(c + Math.sin(a) * r2, c - Math.cos(a) * r2); x.stroke();
  }
  const hand = (a, len, lw, col) => { x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.sin(a) * len, c - Math.cos(a) * len); x.stroke(); };
  const s = date.getSeconds(), m = date.getMinutes() + s / 60, hr = (date.getHours() % 12) + m / 60;
  hand(hr / 12 * Math.PI * 2, c * 0.5, w * 0.035, '#1b1b1b');
  hand(m / 60 * Math.PI * 2, c * 0.72, w * 0.025, '#1b1b1b');
  hand(s / 60 * Math.PI * 2, c * 0.78, w * 0.01, '#c3262c');
}
