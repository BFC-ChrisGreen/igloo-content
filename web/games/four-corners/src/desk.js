// Desktop edition helpers: an ordinary first-person view on a PC or laptop screen.
// Panels zoom to fill the view; in-world screens zoom in on the first click.
import * as THREE from 'three';
import { DESKTOP } from './engine.js';

export function setupDesktop(E, ui, opts = {}) {
  const off = { click: () => false, hover: () => {}, active: false };
  if (!DESKTOP) return off;
  const canvas = E.renderer.domElement;
  // close-up panels: 2.4 x 1.5 m at 2 m, slightly below eye level
  const open0 = ui.open.bind(ui);
  ui.open = (app, dir) => {
    const r = open0(app, dir);
    if (dir) E.zoomTo(new THREE.Vector3(dir.x, -0.07, dir.z).normalize().multiplyScalar(2), 2.5, 1.6, 2, 'ui');
    return r;
  };
  // the OS cursor is visible, so only draw the in-scene reticle when it carries a label
  const pointer0 = ui.pointer.bind(ui);
  let overThing = false, labelOn = false;
  ui.pointer = (dir, label) => { labelOn = !!label; return pointer0(label ? dir : null, label); };
  const ray = new THREE.Raycaster();
  const camPos = new THREE.Vector3();
  function hitMesh(dir) {
    const meshes = (opts.meshes && opts.meshes()) || [];
    if (!dir || !meshes.length) return null;
    E.dCam.getWorldPosition(camPos);
    ray.set(camPos, dir.clone().normalize());
    const h = ray.intersectObjects(meshes.filter((m) => m.visible !== false || m.userData.deskHit), false)[0];
    return h ? h.object : null;
  }
  function zoomOnto(m) {
    m.updateMatrixWorld();
    E.dCam.getWorldPosition(camPos);
    const c = new THREE.Vector3(); m.getWorldPosition(c); c.sub(camPos);
    const g = m.geometry.parameters || {}, s = new THREE.Vector3(); m.getWorldScale(s);
    const w = (g.width || 1.5) * s.x, h = (g.height || 1) * s.y;
    E.zoomTo(c, w, h, c.length(), m.uuid);
  }
  function tick() {
    if (E.pView.zoomed === 'ui' && !ui.app) E.unzoom();
    E.pView.blockKeys = !!ui.app || !!(opts.blockKeys && opts.blockKeys());
    canvas.style.cursor = (ui.app ? ui.hover : overThing || labelOn) ? 'pointer' : 'default';
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return {
    active: true,
    // call first in onClick (when no panel is open). Returns true if the click was used to zoom.
    click(dir) {
      const m = hitMesh(dir);
      if (m && E.pView.zoomed !== m.uuid) { zoomOnto(m); return true; }
      return false;
    },
    // tell the cursor whether the pointer is over something clickable
    hover(on) { overThing = !!on; },
    hitMesh,
  };
}
