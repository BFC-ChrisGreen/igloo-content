// 24 keypad symbols drawn with canvas paths, so the Igloo and the printed manual show exactly the same shapes.
export const GLYPH_COUNT = 24;
export function glyph(x, id, cx, cy, s, col = '#111') {
  x.save(); x.translate(cx, cy); x.scale(s / 100, s / 100);
  x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 8; x.lineCap = 'round'; x.lineJoin = 'round';
  const P = (pts, close = false) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); if (close) x.closePath(); x.stroke(); };
  const C = (a, b, r, fill = false) => { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); fill ? x.fill() : x.stroke(); };
  switch (id) {
    case 0: C(0, 0, 36); C(0, 0, 8, true); break; // circle with dot
    case 1: P([[0, -40], [38, 32], [-38, 32]], true); break; // triangle
    case 2: { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 17 : 42; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } P(pts, true); break; } // star
    case 3: x.beginPath(); x.arc(0, 0, 38, 0.6, Math.PI * 2 - 0.6); x.arc(14, 0, 28, Math.PI * 2 - 0.9, 0.9, true); x.closePath(); x.stroke(); break; // crescent
    case 4: { x.beginPath(); for (let t = 0; t < 14; t += 0.1) { const r = t * 3, a = t; t ? x.lineTo(Math.cos(a) * r, Math.sin(a) * r) : x.moveTo(0, 0); } x.stroke(); break; } // spiral
    case 5: P([[-30, -38], [30, -38], [-30, 38], [30, 38]], true); break; // hourglass
    case 6: P([[0, 40], [0, -36]]); P([[-24, -12], [0, -38], [24, -12]]); P([[-28, 40], [28, 40]]); break; // arrow on a bar
    case 7: P([[10, -42], [-18, 4], [8, 4], [-10, 42], [22, -6], [-4, -6], [10, -42]]); break; // lightning
    case 8: x.beginPath(); x.moveTo(-42, 0); x.quadraticCurveTo(0, -36, 42, 0); x.quadraticCurveTo(0, 36, -42, 0); x.stroke(); C(0, 0, 11, true); break; // eye
    case 9: C(0, 0, 38); C(0, 0, 20); break; // target
    case 10: P([[0, 42], [0, -40]]); P([[-28, -40], [-28, -10], [28, -10], [28, -40]]); break; // trident
    case 11: C(0, 0, 36); P([[0, -36], [0, 36]]); P([[-36, 0], [36, 0]]); break; // circle cross
    case 12: P([[0, -42], [34, 0], [0, 42], [-34, 0]], true); C(0, 0, 8, true); break; // diamond with dot
    case 13: P([[-32, -32], [32, -32], [32, 32], [-32, 32]], true); P([[-32, -32], [32, 32]]); P([[32, -32], [-32, 32]]); break; // boxed X
    case 14: for (const yy of [-14, 14]) { x.beginPath(); for (let i = 0; i <= 40; i++) { const xx = -42 + (i * 84) / 40; i ? x.lineTo(xx, yy + Math.sin(i / 3.2) * 10) : x.moveTo(xx, yy); } x.stroke(); } break; // waves
    case 15: x.beginPath(); x.moveTo(0, 36); x.bezierCurveTo(-60, -6, -24, -50, 0, -18); x.bezierCurveTo(24, -50, 60, -6, 0, 36); x.stroke(); break; // heart
    case 16: P([[0, -40], [0, 34]]); P([[-20, -22], [20, -22]]); x.beginPath(); x.arc(0, 4, 32, 0.2, Math.PI - 0.2); x.stroke(); break; // anchor
    case 17: x.beginPath(); x.moveTo(0, 40); x.bezierCurveTo(-40, 30, -30, -10, -6, -42); x.bezierCurveTo(0, -16, 12, -20, 14, -30); x.bezierCurveTo(38, 0, 32, 34, 0, 40); x.stroke(); break; // flame
    case 18: C(0, 0, 18); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; P([[Math.cos(a) * 28, Math.sin(a) * 28], [Math.cos(a) * 42, Math.sin(a) * 42]]); } break; // sun
    case 19: C(-20, 0, 16); P([[-4, 0], [40, 0]]); P([[30, 0], [30, 16]]); P([[18, 0], [18, 12]]); break; // key
    case 20: x.beginPath(); x.arc(0, -4, 30, Math.PI * 0.75, Math.PI * 2.25); x.stroke(); P([[-21, 17], [-34, 36], [-16, 36]]); P([[21, 17], [34, 36], [16, 36]]); break; // omega
    case 21: P([[-14, -40], [-14, 40]]); P([[14, -40], [14, 40]]); P([[-38, -14], [38, -14]]); P([[-38, 14], [38, 14]]); break; // hash
    case 22: P([[-38, -30], [38, -30], [0, 38]], true); P([[-38, -44], [38, -44]]); break; // triangle down under a bar
    case 23: x.beginPath(); for (let i = 0; i <= 80; i++) { const t = (i / 80) * Math.PI * 2, d = 1 + Math.sin(t) ** 2; const xx = (42 * Math.cos(t)) / d, yy = (42 * Math.sin(t) * Math.cos(t)) / d; i ? x.lineTo(xx, yy) : x.moveTo(xx, yy); } x.stroke(); break; // infinity
    default: break;
  }
  x.restore();
}
