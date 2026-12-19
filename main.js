import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SVGRenderer } from 'three/addons/renderers/SVGRenderer.js';
import { FACE_ORDER, FACE_INFO, SLOTS, moveSpec, det, identity } from './cube.js';

window.addEventListener('error', (e) => showErr(e.message));
window.addEventListener('unhandledrejection', (e) => showErr(String(e.reason)));
function showErr(msg) {
  const el = document.getElementById('err');
  if (el) { el.textContent = msg; el.hidden = false; }
}

/* ---------- panel ---------- */
const $ = (id) => document.getElementById(id);
const fmt = (v) => (v < 0 ? '−' + Math.abs(v) : String(v));

let current = { P: identity(48), perm: [...Array(48).keys()] };

function showMove(m) {
  const R = m ? m.R : identity(3);
  const P = m ? m.P : identity(48);
  $('moveName').textContent = m ? m.name : '—';
  $('rmat').innerHTML = R.flat().map((v) => `<span class="${v === 0 ? 'z' : ''}">${fmt(v)}</span>`).join('');
  const dR = det(R), dP = det(P);
  $('detR').textContent = fmt(dR);
  $('detP').textContent = fmt(dP);
  $('detP').className = m ? (dP < 0 ? 'neg' : 'pos') : '';
  current = { P, perm: m ? m.perm : [...Array(48).keys()] };
  hoverCell = null;
  $('hover').innerHTML = '&nbsp;';
  drawP();
}

/* ---------- 48×48 matrix canvas ---------- */
const pc = $('pmat');
const pctx = pc.getContext('2d');
const N = 48;
let geo = null;
let hoverCell = null;

function layoutP() {
  const w = pc.clientWidth;
  const band = 16;
  const cell = Math.floor((w - band - 2) / N * 100) / 100;
  const size = band + cell * N + 2;
  pc.style.height = size + 'px';
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  pc.width = Math.round(w * dpr);
  pc.height = Math.round(size * dpr);
  pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  geo = { band, cell, x0: band + 1, y0: band + 1 };
}

function drawP() {
  if (!geo) return;
  const { band, cell, x0, y0 } = geo;
  const W = pc.width, H = pc.height;
  pctx.clearRect(0, 0, W, H);

  // face bands
  pctx.font = '600 10px ui-monospace, Menlo, monospace';
  pctx.textAlign = 'center';
  pctx.textBaseline = 'middle';
  FACE_ORDER.forEach((f, i) => {
    const c = FACE_INFO[f].color;
    pctx.fillStyle = c;
    pctx.fillRect(x0 + i * 8 * cell, 2, 8 * cell - 1, band - 5);
    pctx.fillRect(2, y0 + i * 8 * cell, band - 5, 8 * cell - 1);
    pctx.fillStyle = (f === 'U' || f === 'D') ? '#555' : '#fff';
    pctx.fillText(f, x0 + (i + 0.5) * 8 * cell, 2 + (band - 5) / 2 + 0.5);
    pctx.fillText(f, 2 + (band - 5) / 2, y0 + (i + 0.5) * 8 * cell + 0.5);
  });

  // background
  pctx.fillStyle = '#fbfbfa';
  pctx.fillRect(x0, y0, cell * N, cell * N);

  // hover cross
  if (hoverCell) {
    pctx.fillStyle = 'rgba(24,24,27,0.07)';
    pctx.fillRect(x0, y0 + hoverCell.r * cell, cell * N, cell);
    pctx.fillRect(x0 + hoverCell.c * cell, y0, cell, cell * N);
  }

  // grid
  pctx.lineWidth = 1;
  for (let i = 0; i <= N; i++) {
    const strong = i % 8 === 0;
    pctx.strokeStyle = strong ? '#b9b9b6' : '#ececea';
    const p = Math.round(x0 + i * cell) + 0.5;
    const q = Math.round(y0 + i * cell) + 0.5;
    if (!strong) {
      pctx.beginPath(); pctx.moveTo(p, y0); pctx.lineTo(p, y0 + cell * N); pctx.stroke();
      pctx.beginPath(); pctx.moveTo(x0, q); pctx.lineTo(x0 + cell * N, q); pctx.stroke();
    }
  }
  for (let i = 0; i <= N; i += 8) {
    pctx.strokeStyle = '#b9b9b6';
    const p = Math.round(x0 + i * cell) + 0.5;
    const q = Math.round(y0 + i * cell) + 0.5;
    pctx.beginPath(); pctx.moveTo(p, y0); pctx.lineTo(p, y0 + cell * N); pctx.stroke();
    pctx.beginPath(); pctx.moveTo(x0, q); pctx.lineTo(x0 + cell * N, q); pctx.stroke();
  }

  // ones
  const pad = Math.max(0.6, cell * 0.12);
  current.perm.forEach((r, c) => {
    pctx.fillStyle = r === c ? '#c4c4c8' : '#18181b';
    pctx.fillRect(x0 + c * cell + pad, y0 + r * cell + pad, cell - 2 * pad, cell - 2 * pad);
  });

  if (hoverCell) {
    pctx.strokeStyle = '#d62839';
    pctx.lineWidth = 1.5;
    pctx.strokeRect(x0 + hoverCell.c * cell + 0.75, y0 + hoverCell.r * cell + 0.75, cell - 1.5, cell - 1.5);
  }
}

function cellAt(e) {
  if (!geo) return null;
  const rect = pc.getBoundingClientRect();
  const c = Math.floor((e.clientX - rect.left - geo.x0) / geo.cell);
  const r = Math.floor((e.clientY - rect.top - geo.y0) / geo.cell);
  if (c < 0 || r < 0 || c >= N || r >= N) return null;
  return { r, c };
}
function onHover(e) {
  const hc = cellAt(e);
  hoverCell = hc;
  if (hc) {
    const v = current.P[hc.r][hc.c];
    $('hover').textContent = `P(${SLOTS[hc.r].label}, ${SLOTS[hc.c].label}) = ${v}`;
  } else {
    $('hover').innerHTML = '&nbsp;';
  }
  drawP();
}
pc.addEventListener('pointermove', onHover);
pc.addEventListener('pointerdown', onHover);
pc.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hoverCell = null; $('hover').innerHTML = '&nbsp;'; drawP(); } });


/* ---------- 3D ---------- */
let renderer = null, camera = null, controls = null;
const stage = document.getElementById('stage');

function init3D() {
  /* ---------- scene ---------- */
  let lite = false;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (err) {
    // no WebGL: draw with SVG instead (simpler shapes)
    lite = true;
    renderer = new SVGRenderer();
    renderer.setClearColor(0xf6f6f4);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  stage.appendChild(renderer.domElement);
  const dom = renderer.domElement;

  const scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(5.6, 4.6, 7.2);
  const camHash = /cam=(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)/.exec(location.hash);
  if (camHash) camera.position.set(+camHash[1], +camHash[2], +camHash[3]);

  if (lite) scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  else scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9a9a, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.3);
  sun.position.set(4, 8, 6);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.45);
  fill.position.set(-6, -3, -4);
  scene.add(fill);

  const cubeGroup = new THREE.Group();
  scene.add(cubeGroup);

  function roundedRect(size, r) {
    const s = size / 2, sh = new THREE.Shape();
    sh.moveTo(-s + r, -s);
    sh.lineTo(s - r, -s); sh.quadraticCurveTo(s, -s, s, -s + r);
    sh.lineTo(s, s - r); sh.quadraticCurveTo(s, s, s - r, s);
    sh.lineTo(-s + r, s); sh.quadraticCurveTo(-s, s, -s, s - r);
    sh.lineTo(-s, -s + r); sh.quadraticCurveTo(-s, -s, -s + r, -s);
    return new THREE.ShapeGeometry(sh, 6);
  }

  const bodyGeo = lite ? new THREE.BoxGeometry(0.96, 0.96, 0.96) : new RoundedBoxGeometry(0.96, 0.96, 0.96, 3, 0.09);
  const bodyMat = lite
    ? new THREE.MeshBasicMaterial({ color: 0x17171b })
    : new THREE.MeshStandardMaterial({ color: 0x17171b, roughness: 0.55, metalness: 0.05 });
  const stickerGeo = lite ? new THREE.PlaneGeometry(0.9, 0.9) : roundedRect(0.8, 0.11);
  const stickerMats = {};
  for (const f of FACE_ORDER) {
    stickerMats[f] = lite
      ? new THREE.MeshBasicMaterial({ color: FACE_INFO[f].color })
      : new THREE.MeshStandardMaterial({ color: FACE_INFO[f].color, roughness: 0.35, metalness: 0.0 });
  }

  let cubies = [];
  const stickers = [];

  function buildCube() {
    for (const c of cubies) cubeGroup.remove(c);
    cubies = [];
    stickers.length = 0;
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (x === 0 && y === 0 && z === 0) continue;
      const cubie = lite ? new THREE.Group() : new THREE.Mesh(bodyGeo, bodyMat);
      cubie.position.set(x, y, z);
      for (const f of FACE_ORDER) {
        const n = FACE_INFO[f].n;
        if (n[0] * x + n[1] * y + n[2] * z !== 1) continue;
        const st = new THREE.Mesh(stickerGeo, stickerMats[f]);
        const nv = new THREE.Vector3(...n);
        st.position.copy(nv).multiplyScalar(lite ? 0.5 : 0.483);
        st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nv);
        st.userData.localNormal = nv.clone();
        st.userData.cubie = cubie;
        cubie.add(st);
        stickers.push(st);
      }
      cubeGroup.add(cubie);
      cubies.push(cubie);
    }
  }
  buildCube();

  /* ---------- controls ---------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let drag = null;
  let animating = false;

  // registered before OrbitControls so it can switch them off for cube drags
  dom.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    const hit = pick(e);
    if (!hit) return;
    controls.enabled = false;
    try { dom.setPointerCapture(e.pointerId); } catch (_) {}
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, hit, done: false };
  });

  controls = new OrbitControls(camera, dom);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 6;
  controls.maxDistance = 18;
  controls.rotateSpeed = 0.8;

  dom.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId || drag.done) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) < 10) return;
    drag.done = true;
    if (!animating) decideMove(drag.hit, dx, dy);
  });
  function endDrag(e) {
    if (!drag || drag.id !== e.pointerId) return;
    drag = null;
    controls.enabled = true;
  }
  dom.addEventListener('pointerup', endDrag);
  dom.addEventListener('pointercancel', endDrag);

  function pick(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(cubies, true);
    if (!hits.length) return null;
    const h = hits[0];
    const cubie = h.object.userData.cubie || h.object;
    let normal;
    if (h.object.userData.localNormal) {
      normal = h.object.userData.localNormal.clone().applyQuaternion(cubie.quaternion);
    } else {
      // body hit: use the largest component of the hit point's offset from cubie center
      const d = h.point.clone().sub(cubie.position);
      const ax = ['x', 'y', 'z'].reduce((a, b) => (Math.abs(d[a]) >= Math.abs(d[b]) ? a : b));
      normal = new THREE.Vector3(); normal[ax] = Math.sign(d[ax]);
    }
    normal.set(Math.round(normal.x), Math.round(normal.y), Math.round(normal.z));
    const pos = cubie.position.clone().round();
    return { point: h.point.clone(), normal, pos };
  }

  function toScreen(v) {
    const p = v.clone().project(camera);
    const r = dom.getBoundingClientRect();
    return new THREE.Vector2((p.x + 1) / 2 * r.width, (1 - p.y) / 2 * r.height);
  }

  function decideMove(hit, dx, dy) {
    const n = hit.normal;
    const dragDir = new THREE.Vector2(dx, dy).normalize();
    const p0 = toScreen(hit.point);
    let best = null;
    for (const t of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const tv = new THREE.Vector3(...t);
      if (Math.abs(tv.dot(n)) > 0.5) continue;
      const s = toScreen(hit.point.clone().addScaledVector(tv, 0.5)).sub(p0);
      if (s.length() < 1e-6) continue;
      const score = s.normalize().dot(dragDir);
      if (!best || score > best.score) best = { score, tv };
    }
    if (!best) return;
    // rotating +90° about a = n × t moves the touched surface point along t
    const a = new THREE.Vector3().crossVectors(n, best.tv);
    const comps = [a.x, a.y, a.z];
    const axis = comps.findIndex((v) => Math.abs(v) > 0.5);
    const q = Math.sign(comps[axis]);
    const layer = Math.round([hit.pos.x, hit.pos.y, hit.pos.z][axis]);
    turn(axis, layer, q);
  }

  /* ---------- turning ---------- */
  const AXIS_VEC = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

  function turn(axis, layer, q) {
    animating = true;
    const pivot = new THREE.Group();
    cubeGroup.add(pivot);
    const k = ['x', 'y', 'z'][axis];
    const moving = cubies.filter((c) => Math.round(c.position[k]) === layer);
    for (const c of moving) pivot.attach(c);
    const target = q * Math.PI / 2;
    const start = performance.now(), dur = 230;
    function step(now) {
      const t = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      pivot.quaternion.setFromAxisAngle(AXIS_VEC[axis], target * e);
      if (t < 1) { requestAnimationFrame(step); return; }
      for (const c of moving) {
        cubeGroup.attach(c);
        c.position.round();
        const m = new THREE.Matrix4().makeRotationFromQuaternion(c.quaternion);
        const el = m.elements;
        for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) el[i] = Math.round(el[i]);
        c.quaternion.setFromRotationMatrix(m);
      }
      cubeGroup.remove(pivot);
      animating = false;
      showMove(moveSpec(axis, layer, q));
    }
    requestAnimationFrame(step);
  }

  document.getElementById('reset').addEventListener('click', () => {
    if (animating) return;
    buildCube();
    showMove(null);
  });

  window.__cube = { turn: (a, l, q) => turn(a, l, q) };
  const frame = () => {
    controls.update();
    renderer.render(scene, camera);
  };
  if (renderer.setAnimationLoop) renderer.setAnimationLoop(frame);
  else (function loop() { frame(); requestAnimationFrame(loop); })();
}

function resize() {
  if (renderer) {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  layoutP();
  drawP();
}

try {
  init3D();
} catch (e) {
  renderer = null;
  const msg = document.createElement('div');
  msg.className = 'nogl';
  msg.textContent = '這個瀏覽器無法顯示 3D';
  stage.appendChild(msg);
  showErr(String(e && e.message || e));
}
window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(stage);
resize();
showMove(null);
