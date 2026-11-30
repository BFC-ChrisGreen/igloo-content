// Subtitles for the owner's voice: one caption band at each quarter of the room, just below eye
// level, so whoever is facing wherever can read what she says. Drawn under the close-up panels.
import * as THREE from 'three';

export function createSubs(rig) {
  const W = 2048, H = 300;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
  const group = new THREE.Group(); group.visible = false;
  const geo = new THREE.PlaneGeometry(3.4, 3.4 * H / W);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2, m = new THREE.Mesh(geo, mat); // front, right, behind, left: between the corner banners
    m.position.set(Math.sin(a) * 3.0, -0.62, -Math.cos(a) * 3.0);
    m.lookAt(0, -0.62, 0); m.renderOrder = 800; group.add(m);
  }
  rig.add(group);
  let until = 0, shown = 0;
  function draw(who, text) {
    x.clearRect(0, 0, W, H);
    x.fillStyle = 'rgba(38,26,20,0.92)'; x.strokeStyle = '#e0894f'; x.lineWidth = 6;
    x.beginPath(); x.roundRect(6, 6, W - 12, H - 12, 30); x.fill(); x.stroke();
    let lsize = 40; x.font = `700 ${lsize}px "Segoe UI", Arial, sans-serif`;
    const label = who.toUpperCase() + '  ·  VOICE MESSAGE';
    while (x.measureText(label).width > W - 120 && lsize > 20) { lsize -= 2; x.font = `700 ${lsize}px "Segoe UI", Arial, sans-serif`; }
    x.fillStyle = '#e0894f'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, W / 2, 50);
    // largest size where the whole line fits in at most three lines
    let size = 66, lines = [];
    for (; size >= 28; size -= 2) {
      x.font = `600 ${size}px "Segoe UI", Arial, sans-serif`;
      lines = []; let line = '';
      for (const w of text.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > W - 120 && line) { lines.push(line); line = w; } else line = t; }
      if (line) lines.push(line);
      if (lines.length * size * 1.15 <= H - 100 && lines.every((l) => x.measureText(l).width <= W - 120)) break;
    }
    const lh = size * 1.15, y0 = 90 + (H - 100 - lines.length * lh) / 2 + lh / 2;
    x.fillStyle = '#f6efe0';
    lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * lh));
    tex.needsUpdate = true;
  }
  return {
    // long lines (the voicemail) are paged so each page stays big enough to read
    show(who, text, secs) {
      if (!who) { until = 0; return; }
      const words = text.split(/\s+/), pages = [];
      for (let i = 0; i < words.length;) { let n = Math.min(16, words.length - i); if (words.length - i - n > 0 && words.length - i - n < 6) n = Math.ceil((words.length - i) / 2); pages.push(words.slice(i, i + n).join(' ')); i += n; }
      const per = (secs * 1000) / pages.length, t0 = performance.now(), id = ++shown;
      pages.forEach((p, i) => setTimeout(() => { if (id === shown && until) draw(who, p); }, per * i));
      draw(who, pages[0]); until = t0 + secs * 1000 + 600; group.visible = true;
    },
    update(dt) {
      const on = performance.now() < until;
      mat.opacity += ((on ? 1 : 0) - mat.opacity) * Math.min(1, dt * 6);
      group.visible = mat.opacity > 0.01;
    },
    get showing() { return performance.now() < until; },
  };
}
