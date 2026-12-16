// Engine: renders the world through a cube camera, reprojects it to the
// Igloo output layout (equirectangular, or cylinder strip with optional floor),
// adds bloom, and optionally shows a laptop preview of the room.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) && q.get(k) !== '' ? parseFloat(q.get(k)) : d);

// ?alpha=1: the page is see-through where it is black (for an ICE WebView with Use Alpha on),
// so the launcher's opening can fade in over whatever layer is underneath. E.setSolid(0..1)
// fades from keyed (black = see-through) to fully solid.
export const ALPHA = q.get('alpha') === '1';
export const CFG = {
  mode: q.get('mode') || window.DEFAULT_MODE || 'auto', // auto | igloo | preview | desktop
  layout: q.get('layout') || 'equirect',  // equirect | strip | strip-floor-below | strip-floor-right
  cube: num('cube', 1536),                // cube face resolution
  wallR: num('radius', 3.5),              // room radius (m) - strip layouts and preview
  wallH: num('height', 3.0),              // wall height (m)
  eyeH: num('eye', 1.6),                  // viewer eye height (m)
  floorFrac: num('floorfrac', 0.4),       // strip-floor-below: share of height used by floor
  floorRot: num('floorrot', 0) * Math.PI / 180,
  yaw: num('yaw', 0) * Math.PI / 180,     // rotate the whole experience around the room
  bloom: num('bloom', NaN),
  stage: num('stage', 0),
  seek: num('seek', 0),
  speed: num('speed', 1),
  previewRes: num('previewres', 4096),
};
const LAYOUTS = { equirect: 0, strip: 1, 'strip-floor-below': 1, 'strip-floor-right': 1 };
if (!(CFG.layout in LAYOUTS)) CFG.layout = 'equirect';
if (CFG.mode === 'auto') CFG.mode = innerWidth / innerHeight >= 1.95 ? 'igloo' : 'preview';
export const PREVIEW = CFG.mode === 'preview';
export const DESKTOP = CFG.mode === 'desktop';

function rects(W, H) {
  const L = CFG.layout;
  if (L === 'strip-floor-below') {
    const ff = CFG.floorFrac, s = H * ff;
    return { wall: [0, ff, 1, 1 - ff], floor: [(W - s) / 2 / W, 0, s / W, ff], has: 1 };
  }
  if (L === 'strip-floor-right') {
    const s = Math.min(H, W / 2);
    return { wall: [0, 0, (W - s) / W, 1], floor: [(W - s) / W, (H - s) / 2 / H, s / W, s / H], has: 1 };
  }
  return { wall: [0, 0, 1, 1], floor: [0, 0, 0, 0], has: 0 };
}

function previewSize() {
  const res = CFG.previewRes, asp = (2 * Math.PI * CFG.wallR) / CFG.wallH;
  if (CFG.layout === 'equirect') return [res, res / 2];
  if (CFG.layout === 'strip') return [res, Math.round(res / asp)];
  if (CFG.layout === 'strip-floor-below') return [res, Math.round(res / asp / (1 - CFG.floorFrac))];
  const h = Math.round(res / asp);
  return [Math.round(h * (asp + 1)), h];
}

const COMMON = /* glsl */`
  uniform int layoutMode; uniform float wallR, wallH, eyeH, yaw, floorRot, hasFloor, floorSpin, floorEdge;
  uniform vec4 wallRect, floorRect;
  const float PI = 3.14159265359;
`;

export function createEngine(opts = {}) {
  if (isNaN(CFG.bloom)) CFG.bloom = opts.bloom ?? 0.9;
  // preserveDrawingBuffer on the room output: the page only re-renders when something changes, and
  // a host that copies the canvas outside our frame (Cube Engine's mirror windows, a WebView capture)
  // must still read the last picture, not a cleared buffer
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: ALPHA, premultipliedAlpha: true, preserveDrawingBuffer: !PREVIEW && !DESKTOP });
  renderer.setPixelRatio(DESKTOP ? Math.min(devicePixelRatio || 1, 2) : 1);
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.domElement.dataset.cubeOutput = ''; // Cube Engine streams the canvas marked data-cube-output
  document.body.appendChild(renderer.domElement);

  const world = new THREE.Scene();
  world.background = new THREE.Color(0x000000);
  const rig = new THREE.Group();
  world.add(rig);
  const cubeRT = new THREE.WebGLCubeRenderTarget(CFG.cube, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cubeCam = new THREE.CubeCamera(0.05, 600, cubeRT);
  rig.add(cubeCam);

  const shared = {
    layoutMode: { value: LAYOUTS[CFG.layout] },
    floorSpin: { value: 0 }, floorEdge: { value: -Math.atan(CFG.eyeH / CFG.wallR) },
    wallR: { value: CFG.wallR }, wallH: { value: CFG.wallH }, eyeH: { value: CFG.eyeH },
    yaw: { value: CFG.yaw }, floorRot: { value: CFG.floorRot }, hasFloor: { value: 0 },
    wallRect: { value: new THREE.Vector4(0, 0, 1, 1) }, floorRect: { value: new THREE.Vector4() },
  };

  // --- Projection: cube map -> output layout ---
  const projMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, cube: { value: cubeRT.texture }, fade: { value: 1 }, flash: { value: 0 }, flashCol: { value: new THREE.Color(0.55, 0.85, 1) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: COMMON + /* glsl */`
      uniform samplerCube cube; uniform float fade, flash; uniform vec3 flashCol; varying vec2 vUv;
      bool inR(vec2 p, vec4 r){ return p.x>=r.x && p.x<=r.x+r.z && p.y>=r.y && p.y<=r.y+r.w; }
      void main(){
        vec3 d = vec3(0.); bool ok = true;
        if (layoutMode == 0) {
          float lon = (vUv.x - .5) * 2. * PI + yaw, lat = (vUv.y - .5) * PI;
          if (floorSpin > .5 && lat < floorEdge) lon += PI; // optional: rotate the floor image 180
          d = vec3(cos(lat) * sin(lon), sin(lat), -cos(lat) * cos(lon));
        } else if (inR(vUv, wallRect)) {
          vec2 l = (vUv - wallRect.xy) / wallRect.zw;
          float th = (l.x - .5) * 2. * PI + yaw;
          d = vec3(wallR * sin(th), l.y * wallH - eyeH, -wallR * cos(th));
        } else if (hasFloor > .5 && inR(vUv, floorRect)) {
          vec2 l = (vUv - floorRect.xy) / floorRect.zw * 2. - 1.;
          if (length(l) > 1.) ok = false;
          float c = cos(floorRot + yaw), s = sin(floorRot + yaw);
          l = vec2(c * l.x + s * l.y, -s * l.x + c * l.y);
          d = vec3(l.x * wallR, -eyeH, -l.y * wallR);
        } else ok = false;
        vec3 col = ok ? textureCube(cube, d).rgb : vec3(0.);
        gl_FragColor = vec4(col * fade + flashCol * flash, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const projScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), projMat);
  quad.frustumCulled = false;
  projScene.add(quad);
  const projCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let outW, outH, composer;
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), CFG.bloom, opts.bloomRadius ?? 0.55, opts.bloomThreshold ?? 0.85);
  function applyRects(W, H) {
    const r = rects(W, H);
    shared.wallRect.value.set(...r.wall);
    shared.floorRect.value.set(...r.floor);
    shared.hasFloor.value = r.has;
  }
  // desktop: an ordinary first-person camera, no cube map or projection
  const dCam = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 600);
  if (DESKTOP) rig.add(dCam);
  if (DESKTOP) {
    outW = innerWidth; outH = innerHeight;
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(world, dCam));
  } else if (PREVIEW) {
    [outW, outH] = previewSize();
    const rt = new THREE.WebGLRenderTarget(outW, outH, { type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, rt);
    composer.renderToScreen = false;
  } else {
    outW = innerWidth; outH = innerHeight;
    composer = new EffectComposer(renderer);
    // the finished picture stays in the composer's buffer and is copied to the screen every frame,
    // so a page that skips re-rendering a still scene (the launcher) still puts out a frame: the
    // Igloo's WebView shows black for any frame the page doesn't draw
    composer.renderToScreen = false;
  }
  if (!DESKTOP) composer.addPass(new RenderPass(projScene, projCam));
  if (CFG.bloom > 0) composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let deskPass = null;
  if (DESKTOP) composer.addPass(deskPass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, fade: projMat.uniforms.fade, flash: projMat.uniforms.flash, flashCol: projMat.uniforms.flashCol },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float fade, flash; uniform vec3 flashCol; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(c.rgb * fade + flashCol * flash, 1.); }',
  }));
  if (deskPass) { for (const k of ['fade', 'flash', 'flashCol']) deskPass.uniforms[k] = projMat.uniforms[k]; } // share, don't copy
  // alpha mode: alpha = brightest channel (black is see-through, light stays, like a screen blend), up to solid
  const solid = { value: 1 };
  if (ALPHA && !PREVIEW) {
    renderer.setClearColor(0x000000, 0);
    document.documentElement.style.background = document.body.style.background = 'transparent';
    const keyPass = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, solid: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform sampler2D tDiffuse; uniform float solid; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float a = clamp(max(solid, max(c.r, max(c.g, c.b)) * 1.6), 0., 1.); gl_FragColor = vec4(c, a); }',
    });
    keyPass.uniforms.solid = solid; // ShaderPass copies its uniforms: share ours so setSolid reaches the shader
    composer.addPass(keyPass);
  }
  composer.setSize(outW, outH);
  applyRects(outW, outH);

  // --- Preview: the room, textured with the output exactly as the Igloo would map it ---
  let pScene, pCam, pView = { yaw: 0, pitch: -0.05, fov: 80, outside: false, orbit: 0.6 };
  if (PREVIEW) {
    pScene = new THREE.Scene();
    pScene.background = new THREE.Color(0x0b0d12);
    pCam = new THREE.PerspectiveCamera(80, innerWidth / innerHeight, 0.05, 200);
    const pMat = (isFloor) => new THREE.ShaderMaterial({
      uniforms: { ...shared, tex: { value: null }, isFloor: { value: isFloor } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: COMMON + /* glsl */`
        uniform sampler2D tex; uniform float isFloor; varying vec3 vW;
        void main(){
          vec3 e = vec3(0., eyeH, 0.); vec2 uv; bool ok = true;
          if (layoutMode == 0) {
            vec3 d = normalize(vW - e);
            float lon = atan(d.x, -d.z) - yaw, lat = asin(clamp(d.y, -1., 1.));
            uv = vec2(fract(lon / (2. * PI) + .5), lat / PI + .5);
          } else if (isFloor < .5) {
            float th = atan(vW.x, -vW.z) - yaw;
            uv = wallRect.xy + vec2(fract(th / (2. * PI) + .5), clamp(vW.y / wallH, 0., 1.)) * wallRect.zw;
          } else {
            if (hasFloor < .5) ok = false;
            vec2 l = vec2(vW.x, -vW.z) / wallR;
            float c = cos(floorRot + yaw), s = sin(floorRot + yaw);
            l = vec2(c * l.x - s * l.y, s * l.x + c * l.y);
            uv = floorRect.xy + (l * .5 + .5) * floorRect.zw;
          }
          gl_FragColor = vec4(ok ? texture2D(tex, uv).rgb : vec3(.04, .045, .055), 1.);
        }`,
      side: isFloor ? THREE.DoubleSide : THREE.BackSide,
    });
    const wallG = new THREE.CylinderGeometry(CFG.wallR, CFG.wallR, CFG.wallH, 192, 1, true);
    wallG.translate(0, CFG.wallH / 2, 0);
    const wall = new THREE.Mesh(wallG, pMat(0));
    const floorG = new THREE.CircleGeometry(CFG.wallR, 192);
    floorG.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(floorG, pMat(1));
    pScene.add(wall, floor);
    const edge = new THREE.LineBasicMaterial({ color: 0x3a4250 });
    for (const y of [0.002, CFG.wallH]) {
      const pts = [];
      for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; pts.push(new THREE.Vector3(Math.sin(a) * CFG.wallR * 1.002, y, Math.cos(a) * CFG.wallR * 1.002)); }
      pScene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), edge));
    }
    const grid = new THREE.GridHelper(40, 40, 0x1c212b, 0x14181f);
    grid.position.y = -0.01;
    pScene.add(grid);
    const people = new THREE.Group();
    const pm = new THREE.MeshBasicMaterial({ color: 0x050608 });
    [[1.2, .3], [1.9, 1.5], [1.5, 2.7], [2.2, 3.8], [1.1, 4.7], [2.3, 5.6]].forEach(([r, a]) => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.1, 4, 12), pm);
      m.position.set(Math.cos(a) * r, 0.75, Math.sin(a) * r);
      people.add(m);
    });
    people.visible = false;
    pScene.add(people);
    pView.people = people;
    pView.mats = [wall.material, floor.material];

    let drag = false, lx = 0, ly = 0;
    renderer.domElement.addEventListener('pointerdown', (e) => { drag = true; lx = e.clientX; ly = e.clientY; });
    addEventListener('pointerup', () => { drag = false; });
    addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      if (pView.outside) pView.orbit -= dx * 0.005;
      else { pView.yaw -= dx * 0.004; pView.pitch = THREE.MathUtils.clamp(pView.pitch - dy * 0.004, -1.4, 1.4); }
    });
    addEventListener('wheel', (e) => { pView.fov = THREE.MathUtils.clamp(pView.fov + e.deltaY * 0.03, 35, 115); }, { passive: true });
  }

  // desktop look controls: drag to look, wheel to zoom, arrow keys or A/D to turn
  const keysDown = new Set();
  if (DESKTOP) {
    let drag = false, lx = 0, ly = 0;
    renderer.domElement.addEventListener('pointerdown', (e) => { drag = true; lx = e.clientX; ly = e.clientY; });
    addEventListener('pointerup', () => { drag = false; });
    addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      pView.yaw += dx * 0.0035; pView.pitch = THREE.MathUtils.clamp(pView.pitch - dy * 0.0035, -1.2, 1.2); pView.focus = null; unzoom();
    });
    addEventListener('wheel', (e) => { pView.fov = pView.fovTarget = THREE.MathUtils.clamp(pView.fov + e.deltaY * 0.03, 25, 95); }, { passive: true });
    addEventListener('keydown', (e) => { keysDown.add(e.key); });
    addEventListener('keyup', (e) => { keysDown.delete(e.key); });
    addEventListener('blur', () => keysDown.clear());
    pView.fov = pView.fovTarget = pView.baseFov = 65; pView.pitch = 0; pView.zoomed = null;
  }
  function unzoom() { if (pView.zoomed) { pView.zoomed = null; pView.fovTarget = pView.baseFov; } }
  // turn the view smoothly to face a direction (used when a panel opens)
  function zoomTo(dir, w, h, dist, id) {
    if (!DESKTOP) return;
    lookToward(dir);
    const asp = innerWidth / innerHeight, vFromH = 2 * Math.atan((h * 0.56) / dist), vFromW = 2 * Math.atan(Math.tan(Math.atan((w * 0.56) / dist)) / asp);
    pView.fovTarget = THREE.MathUtils.clamp(Math.max(vFromH, vFromW) * 180 / Math.PI, 22, pView.baseFov); pView.zoomed = id;
  }
  function lookToward(dir) { if (!DESKTOP || !dir) return; pView.focus = { yaw: Math.atan2(dir.x, -dir.z), pitch: Math.asin(THREE.MathUtils.clamp(dir.y / dir.length(), -1, 1)) }; }
  let lastT = performance.now();

  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    if (DESKTOP) { dCam.aspect = innerWidth / innerHeight; dCam.updateProjectionMatrix(); composer.setSize(innerWidth, innerHeight); return; }
    if (PREVIEW) { pCam.aspect = innerWidth / innerHeight; pCam.updateProjectionMatrix(); }
    else { outW = innerWidth; outH = innerHeight; composer.setSize(outW, outH); applyRects(outW, outH); }
  });

  const blitMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }',
    depthTest: false, depthWrite: false,
  });
  const blitScene = new THREE.Scene(), blitQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMat);
  blitQuad.frustumCulled = false; blitScene.add(blitQuad);
  // Igloo output: copy the last finished picture to the screen (cheap: one full-screen texture copy)
  function present() {
    if (DESKTOP || PREVIEW) return;
    blitMat.uniforms.t.value = composer.readBuffer.texture;
    renderer.setRenderTarget(null);
    renderer.render(blitScene, projCam);
  }

  function render() {
    if (DESKTOP) {
      const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
      const turn = (keysDown.has('ArrowLeft') || keysDown.has('a') || keysDown.has('A') ? -1 : 0) + (keysDown.has('ArrowRight') || keysDown.has('d') || keysDown.has('D') ? 1 : 0);
      if (turn && !pView.blockKeys) { pView.yaw += turn * dt * 1.6; pView.focus = null; unzoom(); }
      if (pView.focus) {
        let dy = pView.focus.yaw - pView.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        const k = Math.min(1, dt * 6); pView.yaw += dy * k; pView.pitch += (pView.focus.pitch - pView.pitch) * k;
        if (Math.abs(dy) < 0.002 && Math.abs(pView.focus.pitch - pView.pitch) < 0.002) pView.focus = null;
      }
      pView.fov += (pView.fovTarget - pView.fov) * Math.min(1, dt * 6);
      dCam.fov = pView.fov; dCam.updateProjectionMatrix();
      // yaw: clockwise from the front (-z), matching the room's bearings
      dCam.rotation.set(pView.pitch, -pView.yaw, 0, 'YXZ');
      composer.render();
      return;
    }
    cubeCam.update(renderer, world);
    composer.render();
    if (!PREVIEW) { present(); return; }
    {
      const tex = composer.readBuffer.texture;
      pView.mats.forEach((m) => { m.uniforms.tex.value = tex; });
      pView.people.visible = pView.outside;
      if (pView.outside) {
        pCam.fov = 50; pCam.position.set(Math.sin(pView.orbit) * 11, 7, Math.cos(pView.orbit) * 11);
        pCam.lookAt(0, 0.6, 0);
      } else {
        pCam.fov = pView.fov; pCam.position.set(0, CFG.eyeH, 0);
        pCam.rotation.set(pView.pitch, pView.yaw, 0, 'YXZ');
      }
      pCam.updateProjectionMatrix();
      renderer.setRenderTarget(null);
      renderer.render(pScene, pCam);
    }
  }

  // --- Pointer mapping: page coordinates -> direction in the world (from the eye) ---
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function dirFromUV(u, v) {
    const R = CFG.wallR, Hh = CFG.wallH, eh = CFG.eyeH, yaw = CFG.yaw;
    if (CFG.layout === 'equirect') {
      const lon = (u - 0.5) * 2 * Math.PI + yaw, lat = (v - 0.5) * Math.PI;
      return new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), -Math.cos(lat) * Math.cos(lon));
    }
    const w = shared.wallRect.value, f = shared.floorRect.value;
    if (u >= w.x && u <= w.x + w.z && v >= w.y && v <= w.y + w.w) {
      const lx = (u - w.x) / w.z, ly = (v - w.y) / w.w, th = (lx - 0.5) * 2 * Math.PI + yaw;
      return new THREE.Vector3(R * Math.sin(th), ly * Hh - eh, -R * Math.cos(th)).normalize();
    }
    if (shared.hasFloor.value > 0.5 && u >= f.x && u <= f.x + f.z && v >= f.y && v <= f.y + f.w) {
      const a = (u - f.x) / f.z * 2 - 1, b = (v - f.y) / f.w * 2 - 1;
      if (Math.hypot(a, b) > 1) return null;
      const c = Math.cos(CFG.floorRot + yaw), s = Math.sin(CFG.floorRot + yaw);
      const lx = c * a + s * b, ly = -s * a + c * b;
      return new THREE.Vector3(lx * R, -eh, -ly * R).normalize();
    }
    return null;
  }
  function pointerDir(cx, cy) {
    if (DESKTOP) {
      ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1);
      dCam.updateMatrixWorld(); ray.setFromCamera(ndc, dCam);
      return ray.ray.direction.clone();
    }
    if (PREVIEW) {
      if (pView.outside) return null;
      ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, pCam);
      return ray.ray.direction.clone();
    }
    return dirFromUV(cx / innerWidth, 1 - cy / innerHeight);
  }
  // equirect only: used by automated tests to click on an object
  function dirToClient(d) {
    if (DESKTOP) { dCam.updateMatrixWorld(); const p = d.clone().normalize().add(dCam.getWorldPosition(new THREE.Vector3())).project(dCam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }
    const lon = Math.atan2(d.x, -d.z) - CFG.yaw, lat = Math.asin(THREE.MathUtils.clamp(d.y / d.length(), -1, 1));
    const u = ((lon / (2 * Math.PI) + 0.5) % 1 + 1) % 1, v = lat / Math.PI + 0.5;
    return [u * innerWidth, (1 - v) * innerHeight];
  }

  return { renderer, world, rig, render, present, projMat, pView, pointerDir, dirToClient, shared, lookToward, zoomTo, unzoom, dCam, outSize: () => [outW, outH], setSolid(v) { solid.value = v; } };
}
