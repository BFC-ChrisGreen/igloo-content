// Close-up panels that open in front of the group, plus the pointer reticle and hover label.
import * as THREE from 'three';
import { canvasTex, redraw, rr, T, UI } from './util.js';

export const CW = 1600, CH = 1000;

// The rig moves round the building, so everything here is placed in the rig's own space and
// turned to face the rig's centre (the eye) with local maths, never with world lookAt targets.
const _m = new THREE.Matrix4(), _o = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export function faceEye(obj, y = 0) { _o.set(0, y, 0); _m.lookAt(_o, obj.position, _up); obj.quaternion.setFromRotationMatrix(_m); }

export function createUI(rig) {
  const PW = 2.4, PH = PW * CH / CW, DIST = 2.0, PY = -0.07;
  const tex = canvasTex(CW, CH);
  const ctx = tex.userData.ctx;
  const panelMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, color: new THREE.Color(0.93, 0.93, 0.93) });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), panelMat);
  panel.renderOrder = 901; panel.visible = false;
  rig.add(panel);
  const dimMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.BackSide });
  const dim = new THREE.Mesh(new THREE.SphereGeometry(2.6, 32, 16), dimMat);
  dim.renderOrder = 900; dim.visible = false;
  rig.add(dim);

  const retMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.3), transparent: true, depthTest: false, depthWrite: false });
  const ret = new THREE.Group();
  const r1 = new THREE.Mesh(new THREE.RingGeometry(0.022, 0.032, 32), retMat);
  const r2 = new THREE.Mesh(new THREE.CircleGeometry(0.006, 16), retMat);
  ret.add(r1, r2); r1.renderOrder = r2.renderOrder = 1000; ret.visible = false;
  rig.add(ret);
  const tipTex = canvasTex(768, 112);
  const tip = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.0905), new THREE.MeshBasicMaterial({ map: tipTex, transparent: true, depthTest: false, depthWrite: false }));
  tip.renderOrder = 1001; tip.visible = false;
  rig.add(tip);

  let app = null, regions = [], hoverId = null, dirty = false, liveT = 0, target = 0;
  const raycaster = new THREE.Raycaster(), O = new THREE.Vector3();
  const eye = () => rig.getWorldPosition(O);
  const ui = {
    region(x, y, w, h, id, fn) { regions.push({ x, y, w, h, id, fn }); return hoverId === id; },
    get hover() { return hoverId; },
    dirty() { dirty = true; },
  };
  function draw() {
    if (!app) return;
    regions = [];
    redraw(tex, (x) => {
      app.draw(x, ui, CW, CH);
      if (!app.noClose) {
        const h = ui.region(CW - 112, 0, 112, 72, '__close', close);
        x.fillStyle = h ? '#c42b1c' : 'rgba(0,0,0,0)'; x.fillRect(CW - 112, 0, 112, 72);
        x.strokeStyle = h ? '#fff' : (app.closeCol || '#ffffff'); x.lineWidth = 4;
        x.beginPath(); x.moveTo(CW - 70, 22); x.lineTo(CW - 42, 50); x.moveTo(CW - 42, 22); x.lineTo(CW - 70, 50); x.stroke();
      }
    });
    dirty = false;
  }
  function open(a, dir) {
    if (app && app.onClose) app.onClose();
    app = a; hoverId = null;
    const h = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    panel.position.copy(h).multiplyScalar(DIST); panel.position.y = PY;
    faceEye(panel, PY);
    panel.visible = dim.visible = true; target = 1; tip.visible = false;
    if (a.onOpen) a.onOpen();
    draw();
  }
  function close() {
    if (!app) return;
    if (app.onClose) app.onClose();
    app = null; target = 0;
  }
  function panelHit(dir) {
    if (!app || panelMat.opacity < 0.5) return null;
    raycaster.set(eye(), dir);
    panel.updateMatrixWorld();
    const h = raycaster.intersectObject(panel)[0];
    if (!h) return null;
    return [h.uv.x * CW, (1 - h.uv.y) * CH];
  }
  function regionAt(p) {
    for (let i = regions.length - 1; i >= 0; i--) {
      const r = regions[i];
      if (p[0] >= r.x && p[0] <= r.x + r.w && p[1] >= r.y && p[1] <= r.y + r.h) return r;
    }
    return null;
  }
  return {
    get app() { return app; },
    get regions() { return regions; },
    open, close, redraw: () => { dirty = true; },
    // returns true if the pointer is over the panel
    move(dir) {
      const p = dir && panelHit(dir);
      const id = p ? (regionAt(p) || {}).id || null : null;
      if (id !== hoverId) { hoverId = id; dirty = true; }
      if (p && app && app.move) app.move(p, ui);
      return !!p;
    },
    click(dir) {
      const p = dir && panelHit(dir);
      if (!p) return false;
      const r = regionAt(p);
      if (r && r.fn) r.fn(p);
      else if (app && app.clickAt) app.clickAt(p, ui);
      dirty = true;
      return true;
    },
    key(e) { if (app && app.key) { app.key(e); dirty = true; return true; } return false; },
    pointer(dir, label) {
      if (!dir) { ret.visible = tip.visible = false; return; }
      const d = dir.clone().normalize();
      ret.position.copy(d).multiplyScalar(1.5); faceEye(ret); ret.visible = true;
      retMat.color.set(label ? 0xffc040 : 0xffffff).multiplyScalar(label ? 1.4 : 0.9);
      if (label && !app) {
        if (tip.userData.label !== label) {
          tip.userData.label = label;
          redraw(tipTex, (x, w, h) => {
            x.font = `600 46px ${UI}`;
            const tw = Math.min(w - 8, x.measureText(label).width + 60);
            rr(x, (w - tw) / 2, 6, tw, h - 12, 18, 'rgba(8,12,18,0.82)', 'rgba(255,192,64,0.9)', 3);
            T(x, label, w / 2, h / 2 + 2, 46, '#ffffff', 600, 'center');
          });
        }
        const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3().crossVectors(d, up).normalize();
        const p = d.clone().applyAxisAngle(side, 0.07).multiplyScalar(1.45);
        tip.position.copy(p); faceEye(tip); tip.visible = true;
      } else tip.visible = false;
    },
    update(dt) {
      panelMat.opacity += (target - panelMat.opacity) * Math.min(1, dt * 7);
      dimMat.opacity = panelMat.opacity * 0.6;
      if (target === 0 && panelMat.opacity < 0.01) panel.visible = dim.visible = false;
      if (app && app.live) { liveT += dt; if (liveT > 0.25) { liveT = 0; dirty = true; } }
      if (dirty) draw();
    },
  };
}
