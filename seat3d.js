/* Chowk — 3D hall for the seat page.
   Reads the rendered seat map from the DOM, builds a real hall in three.js,
   and writes selection back by clicking the app's own seat buttons. */
import * as THREE from './vendor/three.module.min.js';

const BAND = {
  classic:  { color: 0x3d4654, back: 0x505a6b, cush: 0x4a5462 },
  prime:    { color: 0x8494b4, back: 0x97a7c6, cush: 0x8d9dbd },
  recliner: { color: 0x8e78aa, back: 0x9e8abc, cush: 0x977fb4 }
};
const GOLD = 0xffe49b;
const ROW_GAP = 0.95;
const SEAT_GAP = 0.58;
const RAKE = 0.56;

let view = null;

function readHall(room) {
  const rows = [];
  room.querySelectorAll('.row').forEach((rowEl, ri) => {
    const seats = [];
    rowEl.querySelectorAll('.seat').forEach((s) => {
      seats.push({
        id: s.dataset.seat,
        price: Number(s.dataset.price || 0),
        taken: s.classList.contains('taken'),
        el: s
      });
    });
    rows.push({
      label: rowEl.dataset.row || '',
      cat: rowEl.dataset.cat || 'classic',
      seats,
      ri
    });
  });
  return rows;
}

/* seat numbers skip where the hall has an aisle, so honour the gap */
function rowLayout(seats, seatGap) {
  const items = seats.map((s, i) => {
    const n = parseInt(String(s.id).replace(/^[^0-9]*/, ''), 10);
    return { s, num: Number.isNaN(n) ? i + 1 : n };
  });
  const xs = [];
  let x = 0;
  items.forEach((it, i) => {
    if (i > 0) {
      const step = it.num - items[i - 1].num;
      x += seatGap + (step > 1 ? seatGap * 1.7 : 0);
    }
    xs.push(x);
  });
  const mid = (xs[0] + xs[xs.length - 1]) / 2 || 0;
  return items.map((it, i) => ({ seat: it.s, x: xs[i] - mid }));
}

function filmTitle(room) {
  const a = document.querySelector('.seat-head a.link-more');
  const t = a ? a.textContent.replace(/^\s*\u2190\s*/, '').trim() : '';
  return t || 'Chowk';
}

function screenLabel(room) {
  const el = room.querySelector('.screen-label');
  return el ? el.textContent.trim() : '';
}

function screenTexture(title, label) {
  const W = 1024, H = 540;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#1a2230');
  base.addColorStop(0.55, '#0d121b');
  base.addColorStop(1, '#06080c');
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);

  const glow = g.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.42, W * 0.62);
  glow.addColorStop(0, 'rgba(244,198,90,.30)');
  glow.addColorStop(0.45, 'rgba(190,160,110,.10)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  g.textAlign = 'center';
  g.fillStyle = 'rgba(244,198,90,.92)';
  g.font = '600 21px ui-monospace, SFMono-Regular, Menlo, monospace';
  if ('letterSpacing' in g) g.letterSpacing = '7px';
  g.fillText('NOW SHOWING', W / 2, H * 0.34);

  let size = 96;
  const family = '"Gambetta", Georgia, "Times New Roman", serif';
  do {
    g.font = '600 ' + size + 'px ' + family;
    if (g.measureText(title).width < W * 0.78) break;
    size -= 4;
  } while (size > 34);
  g.fillStyle = '#f7f1e4';
  g.shadowColor = 'rgba(255,236,196,.5)';
  g.shadowBlur = 34;
  g.fillText(title, W / 2, H * 0.53);
  g.shadowBlur = 0;

  g.fillStyle = 'rgba(244,198,90,.75)';
  g.fillRect(W / 2 - 46, H * 0.60, 92, 2);

  if (label) {
    g.fillStyle = 'rgba(226,232,244,.62)';
    g.font = '500 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    if ('letterSpacing' in g) g.letterSpacing = '4px';
    g.fillText(label.toUpperCase(), W / 2, H * 0.70);
  }

  const vig = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,.72)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function spillTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  r.addColorStop(0, 'rgba(255,246,224,.85)');
  r.addColorStop(0.35, 'rgba(214,222,245,.34)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function floorTexture() {
  const W = 256, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0c11';
  g.fillRect(0, 0, W, H);
  const r = g.createRadialGradient(W / 2, 0, 8, W / 2, 0, H * 0.95);
  r.addColorStop(0, 'rgba(198,210,240,.42)');
  r.addColorStop(0.4, 'rgba(120,132,164,.14)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function build(room) {
  const rows = readHall(room);
  if (!rows.length) return null;

  const wrap = document.createElement('div');
  wrap.className = 'hall3d';
  const canvasHost = document.createElement('div');
  canvasHost.className = 'hall3d-canvas';
  wrap.appendChild(canvasHost);
  room.insertBefore(wrap, room.querySelector('.seat-scene'));

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  canvasHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x06070b, 20, 62);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);

  scene.add(new THREE.AmbientLight(0xa8b8d4, 1.15));
  scene.add(new THREE.HemisphereLight(0xa9bede, 0x090a0f, 1.15));
  const key = new THREE.DirectionalLight(0xfff1d2, 1.5);
  key.position.set(-8, 22, 14);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fb6e8, 0.7);
  rim.position.set(10, 12, -6);
  scene.add(rim);

  // ---- hall geometry from the real rows
  const layouts = rows.map((r) => rowLayout(r.seats, SEAT_GAP));
  const rowWidths = layouts.map((l) => (l.length ? l[l.length - 1].x - l[0].x : 0));
  const hallW = Math.max(...rowWidths) + SEAT_GAP;
  const R = rows.length;
  const depth = (R - 1) * ROW_GAP;
  const zFront = 2.6;
  const zBack = zFront + depth;
  const screenW = Math.max(hallW * 1.02, 6);
  const screenH = Math.min(screenW * 0.46, 5.6);
  const screenBottom = 1.15;
  const screenCY = screenBottom + screenH / 2;
  const wallX = hallW / 2 + 1.9;
  const ceilY = screenCY + screenH / 2 + 2.2;

  // screen
  const title = filmTitle(room);
  const label = screenLabel(room);
  const screenTex = screenTexture(title, label);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })
  );
  screen.position.set(0, screenCY, 0);
  scene.add(screen);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const t2 = screenTexture(title, label);
      screen.material.map.dispose();
      screen.material.map = t2;
      screen.material.needsUpdate = true;
      render();
    }).catch(() => {});
  }

  // light spill around the screen
  const spillMat = new THREE.MeshBasicMaterial({
    map: spillTexture(), transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  });
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(screenW * 2.1, screenH * 2.6), spillMat);
  spill.position.set(0, screenCY, -0.02);
  scene.add(spill);

  const frame = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW + 0.9, screenH + 0.9),
    new THREE.MeshBasicMaterial({ color: 0x05060a })
  );
  frame.position.set(0, screenCY, -0.06);
  scene.add(frame);

  // front wall
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1a1f28, roughness: 0.94, metalness: 0.05 });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(wallX * 2 + 3, ceilY + 2), new THREE.MeshStandardMaterial({ color: 0x0e1116, roughness: 0.98 }));
  front.position.set(0, (ceilY + 2) / 2 - 1, -0.35);
  scene.add(front);

  // side walls
  const sideGeo = new THREE.PlaneGeometry(90, ceilY + 2);
  [-1, 1].forEach((sgn) => {
    const w = new THREE.Mesh(sideGeo, wallMat);
    w.rotation.y = sgn * Math.PI / 2;
    w.position.set(sgn * wallX, (ceilY + 2) / 2 - 1, zBack / 2 - 4);
    scene.add(w);
  });

  // ceiling
  const ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(wallX * 2, 90),
    new THREE.MeshStandardMaterial({ color: 0x151922, roughness: 1 })
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, ceilY, zBack / 2 - 4);
  scene.add(ceil);

  // back wall
  const back = new THREE.Mesh(new THREE.PlaneGeometry(wallX * 2 + 3, ceilY + 2), wallMat);
  back.position.set(0, (ceilY + 2) / 2 - 1, zBack + 4.4);
  back.rotation.y = Math.PI;
  scene.add(back);

  // floor with light spill from the screen
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.92, metalness: 0.06 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, zBack / 2 - 4);
  scene.add(floor);

  // screen light on the room
  const wash = new THREE.PointLight(0xdfe8ff, 1.7, screenW * 3.4, 2);
  wash.position.set(0, screenCY, 1.6);
  scene.add(wash);
  const goldWash = new THREE.PointLight(0xf4c65a, 0.55, 34, 2);
  goldWash.position.set(0, 4.2, zFront + depth * 0.5);
  scene.add(goldWash);

  // cove lighting along both walls: gives the room its edges
  const coveMat = new THREE.MeshBasicMaterial({ color: 0xf6d99a, transparent: true, opacity: 0.5, toneMapped: false });
  [-1, 1].forEach((sgn) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, zBack + 26), coveMat);
    strip.position.set(sgn * (wallX - 0.12), ceilY - 0.55, zBack / 2 - 6);
    scene.add(strip);
    const lamp = new THREE.PointLight(0xf3cd85, 0.5, 18, 2);
    lamp.position.set(sgn * (wallX - 0.5), ceilY - 0.9, zFront + depth * 0.35);
    scene.add(lamp);
  });

  // ---- seats
  const seatGeo = new THREE.BoxGeometry(0.5, 0.24, 0.46);
  const backGeo = new THREE.BoxGeometry(0.5, 0.56, 0.13);
  const armGeo = new THREE.BoxGeometry(0.09, 0.16, 0.44);
  const topGeo = new THREE.BoxGeometry(0.46, 0.03, 0.42);

  const groups = {};
  Object.keys(BAND).forEach((b) => { groups[b] = []; });
  const positions = {};

  rows.forEach((row, ri) => {
    const band = BAND[row.cat] ? row.cat : 'classic';
    const layout = layouts[ri];
    const y = 0.42 + ri * RAKE;
    const z = zFront + ri * ROW_GAP;
    layout.forEach((item) => {
      const rec = { x: item.x, y, z, seat: item.seat, ri, cat: band };
      groups[band].push(rec);
      positions[item.seat.id] = rec;
    });
  });

  const meshes = [];
  const seatRefs = [];
  const goldColor = new THREE.Color(GOLD);

  Object.entries(groups).forEach(([band, list]) => {
    if (!list.length) return;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.05 });
    const backMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.66, metalness: 0.07 });
    const armMat = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.7, metalness: 0.15 });
    const bandColor = new THREE.Color(BAND[band].color);
    const backColor = new THREE.Color(BAND[band].back);
    const takenColor = new THREE.Color(0x1a1e25);
    const seatMesh = new THREE.InstancedMesh(seatGeo, mat, list.length);
    const backMesh = new THREE.InstancedMesh(backGeo, backMat, list.length);
    const armMesh = new THREE.InstancedMesh(armGeo, armMat, list.length * 2);
    const topMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.08 });
    const topMesh = new THREE.InstancedMesh(topGeo, topMat, list.length);
    const topColor = new THREE.Color(BAND[band].cush).multiplyScalar(1.25);
    const m = new THREE.Matrix4();
    const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.16);
    const one = new THREE.Vector3(1, 1, 1);
    list.forEach((s, i) => {
      m.makeTranslation(s.x, s.y, s.z);
      seatMesh.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(s.x, s.y + 0.34, s.z + 0.2), tilt, one);
      backMesh.setMatrixAt(i, m);
      m.makeTranslation(s.x - 0.29, s.y + 0.14, s.z);
      armMesh.setMatrixAt(i * 2, m);
      m.makeTranslation(s.x + 0.29, s.y + 0.14, s.z);
      armMesh.setMatrixAt(i * 2 + 1, m);
      m.makeTranslation(s.x, s.y + 0.125, s.z);
      topMesh.setMatrixAt(i, m);
      topMesh.setColorAt(i, s.seat.taken ? takenColor : topColor);
      const base = s.seat.taken ? takenColor : bandColor;
      seatMesh.setColorAt(i, base);
      backMesh.setColorAt(i, s.seat.taken ? takenColor : backColor);
      seatRefs.push({ mesh: seatMesh, i, base, seat: s.seat });
    });
    seatMesh.instanceMatrix.needsUpdate = true;
    backMesh.instanceMatrix.needsUpdate = true;
    armMesh.instanceMatrix.needsUpdate = true;
    topMesh.instanceMatrix.needsUpdate = true;
    if (topMesh.instanceColor) topMesh.instanceColor.needsUpdate = true;
    seatMesh.userData = { list: list.map((s) => s.seat) };
    backMesh.userData = { list: list.map((s) => s.seat), isBack: true };
    armMesh.userData = { list: null };
    scene.add(seatMesh, backMesh, armMesh, topMesh);
    meshes.push(seatMesh, backMesh);
  });

  // ---- selected seats: a gold seat drawn on top plus an in-scene light beam
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd777, emissive: 0xffb32e, emissiveIntensity: 0.85,
    roughness: 0.34, metalness: 0.35
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff0c8, transparent: true, opacity: 0.11,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffe49b, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  });
  const selMarks = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const cush = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.27, 0.5), goldMat);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.6, 0.15), goldMat);
    bk.position.set(0, 0.36, 0.2);
    bk.rotation.x = 0.16;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.2, 3.4, 16, 1, true), beamMat);
    beam.position.set(0, 2.0, 0);
    g.add(cush, bk, beam);
    g.visible = false;
    g.renderOrder = 990;
    scene.add(g);
    selMarks.push(g);
  }

  let raf = 0;
  function render() {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; renderer.render(scene, camera); });
  }

  let prevSel = [];
  let lastSel = [];
  function placeMarks() {
    selMarks.forEach((g, i) => {
      const s = lastSel[i];
      const p = s && positions[s.id];
      if (!p || (seatView.on && s.id === seatView.seat)) { g.visible = false; return; }
      g.position.set(p.x, p.y, p.z);
      g.visible = true;
    });
  }
  function syncSelection() {
    const sel = [];
    seatRefs.forEach((r) => {
      const on = r.seat.el.classList.contains('sel');
      r.mesh.setColorAt(r.i, on ? goldColor : r.base);
      if (on) sel.push(r.seat);
    });
    meshes.forEach((m) => { if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    lastSel = sel;
    placeMarks();
    const ids = sel.map((s) => s.id);
    const added = ids.filter((id) => prevSel.indexOf(id) === -1);
    prevSel = ids;
    if (seatView.on) {
      if (ids.indexOf(seatView.seat) === -1) exitSeat();
      else if (added.length) enterSeat(added[added.length - 1]);
    }
    render();
  }

  // dim fill from the back of the hall so the audience silhouettes read
  const backFill = new THREE.PointLight(0xf6d9a4, 0.5, 34, 2);
  backFill.position.set(0, 3.4, zBack + 1.4);
  scene.add(backFill);

  // ---- view from this seat
  const silMat = new THREE.MeshStandardMaterial({ color: 0x12161d, roughness: 1.0, metalness: 0.0 });
  const headMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 16, 12), silMat, 400);
  const shMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.52, 0.3, 0.26), silMat, 400);
  headMesh.count = 0; shMesh.count = 0;
  headMesh.frustumCulled = false; shMesh.frustumCulled = false;
  scene.add(headMesh, shMesh);

  const seatView = { on: false, seat: null, yaw: 0, pitch: 0, fov: 58 };
  const screenCentre = new THREE.Vector3(0, screenCY, 0);
  const allSeats = Object.values(positions);

  function updateHeads(seatId) {
    const p = positions[seatId];
    if (!p) { headMesh.count = 0; shMesh.count = 0; return; }
    const m = new THREE.Matrix4();
    let n = 0;
    for (let k = 0; k < allSeats.length && n < 400; k++) {
      const r = allSeats[k];
      if (r.ri >= p.ri) continue;               // only the rows between this seat and the screen
      m.compose(new THREE.Vector3(r.x, r.y + 0.75, r.z + 0.04), new THREE.Quaternion(), new THREE.Vector3(1, 1.08, 1.02)); headMesh.setMatrixAt(n, m);
      m.makeTranslation(r.x, r.y + 0.44, r.z + 0.03); shMesh.setMatrixAt(n, m);
      n++;
    }
    headMesh.count = n; shMesh.count = n;
    headMesh.instanceMatrix.needsUpdate = true;
    shMesh.instanceMatrix.needsUpdate = true;
  }

  function seatInfo(seatId) {
    const p = positions[seatId];
    if (!p) return null;
    const eyeY = p.y + 0.62;
    const el = p.seat.el;
    const cat = (el.dataset.cat || p.cat || 'classic').toLowerCase();
    const price = Number(el.dataset.price || 0);
    const dist = Math.max(0.5, p.z);
    const up = Math.atan2(screenCY - eyeY, dist) * 180 / Math.PI;
    const fill = 2 * Math.atan((screenW / 2) / dist) * 180 / Math.PI;
    return { id: seatId, cat, price, dist, up, fill };
  }

  function applySeatCamera() {
    const p = positions[seatView.seat];
    if (!p) return;
    camera.position.set(p.x, p.y + 0.62, p.z - 0.16);
    const dir = screenCentre.clone().sub(camera.position).normalize();
    dir.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), seatView.yaw));
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    dir.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(right, seatView.pitch));
    camera.lookAt(camera.position.clone().add(dir));
    camera.fov = seatView.fov;
    camera.updateProjectionMatrix();
  }

  function enterSeat(seatId) {
    if (!positions[seatId]) return false;
    seatView.on = true; seatView.seat = seatId;
    seatView.yaw = 0; seatView.pitch = 0; seatView.fov = 58;
    updateHeads(seatId);
    placeMarks();
    applyCamera(); render();
    wrap.dispatchEvent(new CustomEvent('hall3d:seatview', { bubbles: true, detail: { on: true, info: seatInfo(seatId) } }));
    return true;
  }

  function exitSeat() {
    seatView.on = false; seatView.seat = null;
    headMesh.count = 0; shMesh.count = 0;
    camera.fov = 40;
    state.radius = state.fit;
    placeMarks();
    applyCamera(); render();
    wrap.dispatchEvent(new CustomEvent('hall3d:seatview', { bubbles: true, detail: { on: false } }));
  }

  // ---- camera
  const focus = new THREE.Box3(
    new THREE.Vector3(-hallW / 2 - 0.7, 0, -0.5),
    new THREE.Vector3(hallW / 2 + 0.7, screenCY + screenH / 2 + 0.5, zBack + 0.7)
  );
  const center = focus.getCenter(new THREE.Vector3());
  const sphere = focus.getBoundingSphere(new THREE.Sphere());

  const target = new THREE.Vector3(0, screenCY * 0.60, zFront + depth * 0.30);
  const eye = new THREE.Vector3(hallW * 0.15, zBack + 5.0 - RAKE * 0.6, zBack + 6.4);
  const dv = eye.clone().sub(target);
  const baseTheta = Math.atan2(dv.z, dv.x);
  const state = {
    theta: baseTheta,
    phi: Math.acos(Math.max(-1, Math.min(1, dv.y / dv.length()))),
    radius: dv.length(),
    target: target.clone(),
    fit: dv.length()
  };

  function fitRadius() {
    // keep the derived framing, but back off when the card is very narrow
    const aspect = Math.max(camera.aspect, 0.3);
    return aspect < 1.0 ? (state.fit / Math.max(aspect, 0.62)) * 0.9 : state.fit;
  }

  function applyCamera() {
    if (seatView.on) { applySeatCamera(); return; }
    const r = state.radius;
    camera.position.set(
      state.target.x + r * Math.sin(state.phi) * Math.cos(state.theta),
      state.target.y + r * Math.cos(state.phi),
      state.target.z + r * Math.sin(state.phi) * Math.sin(state.theta)
    );
    camera.lookAt(state.target);
  }

  function resize() {
    const w = canvasHost.clientWidth || 340;
    const h = canvasHost.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const fit = fitRadius();
    state.fit = fit;
    state.radius = fit;
    applyCamera();
    render();
  }

  // ---- input
  const pointers = new Map();
  let moved = 0, last = null, pinchStart = 0;

  canvasHost.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = 0; last = { x: e.clientX, y: e.clientY };
    canvasHost.setPointerCapture?.(e.pointerId);
    if (pointers.size === 2) {
      const p = [...pointers.values()];
      pinchStart = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    }
  });

  canvasHost.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const p = [...pointers.values()];
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (pinchStart) {
        if (seatView.on) {
          seatView.fov = Math.max(20, Math.min(64, seatView.fov * (pinchStart / d)));
        } else {
          state.radius = Math.max(state.fit * 0.42, Math.min(state.fit * 2.1, state.radius * (pinchStart / d)));
        }
        pinchStart = d;
        applyCamera(); render();
      }
      moved += 10;
      return;
    }
    if (!last) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y;
    last = { x: e.clientX, y: e.clientY };
    moved += Math.abs(dx) + Math.abs(dy);
    if (seatView.on) {
      seatView.yaw = Math.max(-0.85, Math.min(0.85, seatView.yaw - dx * 0.004));
      seatView.pitch = Math.max(-0.4, Math.min(0.4, seatView.pitch - dy * 0.003));
      applyCamera(); render();
      return;
    }
    state.theta = Math.max(baseTheta - 0.95, Math.min(baseTheta + 0.95, state.theta + dx * 0.006));
    state.phi = Math.max(0.30, Math.min(1.44, state.phi - dy * 0.004));
    applyCamera(); render();
  });

  function endPointer(e) {
    const wasTap = pointers.size === 1 && moved < 12;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) { last = null; pinchStart = 0; }
    if (!wasTap) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) return;
    const seat = hit.object.userData.list?.[hit.instanceId];
    if (!seat || seat.taken) return;
    seat.el.click();
    setTimeout(syncSelection, 40);
  }
  canvasHost.addEventListener('pointerup', endPointer);
  canvasHost.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));

  canvasHost.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (seatView.on) {
      seatView.fov = Math.max(20, Math.min(64, seatView.fov + e.deltaY * 0.04));
    } else {
      state.radius = Math.max(state.fit * 0.42, Math.min(state.fit * 2.1, state.radius + e.deltaY * 0.02));
    }
    applyCamera(); render();
  }, { passive: false });

  const obs = new MutationObserver(() => syncSelection());
  room.querySelectorAll('.seat').forEach((s) => obs.observe(s, { attributes: true, attributeFilter: ['class'] }));

  resize();
  syncSelection();

  // one-time speed check: on a genuinely slow GPU drop resolution, and if it is
  // unusable hand the page back to the plan map
  const forced = new URLSearchParams(location.search).get('hall') === 'on';
  let slowFrames = 0, probeT0 = 0, probeN = 0;
  function probe() {
    if (probeN === 0) probeT0 = performance.now();
    probeN++;
    renderer.render(scene, camera);
    if (probeN < 24) { requestAnimationFrame(probe); return; }
    const ms = (performance.now() - probeT0) / probeN;
    if (ms > 34 && dpr > 1) { dpr = 1; renderer.setPixelRatio(1); resize(); }
    if (ms > 70) slowFrames++;
    if (slowFrames && !forced) {
      // too slow to be worth it: leave the plan map in place
      wrap.dataset.slow = '1';
      wrap.dispatchEvent(new CustomEvent('hall3d:slow', { bubbles: true }));
    }
    render();
  }
  requestAnimationFrame(probe);

  window.addEventListener('resize', resize);

  return {
    wrap,
    debug: () => ({
      cam: camera.position.toArray().map((v) => +v.toFixed(2)),
      fov: camera.fov,
      dir: camera.getWorldDirection(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)),
      seat: seatView.seat,
      pos: seatView.seat ? positions[seatView.seat] && { x: +positions[seatView.seat].x.toFixed(2), y: +positions[seatView.seat].y.toFixed(2), z: +positions[seatView.seat].z.toFixed(2), ri: positions[seatView.seat].ri } : null,
      screenCY: +screenCY.toFixed(2), heads: headMesh.count, hallW: +hallW.toFixed(2), zBack: +zBack.toFixed(2)
    }),
    enterSeat,
    exitSeat,
    seatInfo,
    isSeatView: () => seatView.on,
    dispose() {
      obs.disconnect();
      window.removeEventListener('resize', resize);
      renderer.dispose();
      wrap.remove();
    },
    resize
  };
}

function mount() {
  const room = document.querySelector('.seat-room');
  if (!room) {
    if (view) { view.dispose(); view = null; }
    return;
  }
  if (view) return;
  const hallParam = new URLSearchParams(location.search).get('hall');
  if (hallParam === 'off') return;
  try {
    view = build(room);
  } catch (err) {
    view = null;
    return;   // the plan view stays as the fallback
  }
  if (!view) return;
  room.classList.add('hall3d-on');

  const toggle = document.createElement('div');
  toggle.className = 'hall3d-toggle';
  toggle.innerHTML = '<button type="button" data-view="3d" class="on">3D hall</button>'
    + '<button type="button" data-view="plan">Plan</button>'
    + '<button type="button" data-view="seat" class="seat-cta" disabled>View from seat</button>';
  room.insertBefore(toggle, room.querySelector('.hall3d'));

  const hint = document.createElement('div');
  hint.className = 'hall3d-hint';
  hint.textContent = 'Drag to orbit \xB7 pinch to zoom \xB7 tap a seat';
  room.insertBefore(hint, toggle.nextSibling);

  const cap = document.createElement('div');
  cap.className = 'hall3d-seatcap';
  view.wrap.appendChild(cap);

  const seatBtn = toggle.querySelector('[data-view="seat"]');
  const CAT = { classic: 'Classic', prime: 'Prime', recliner: 'Recliner' };

  function refreshSeatBtn() {
    const sel = room.querySelectorAll('.seat.sel');
    const last = sel.length ? sel[sel.length - 1].dataset.seat : '';
    seatBtn.dataset.seat = last || '';
    seatBtn.disabled = !last;
    seatBtn.classList.toggle('on', view.isSeatView());
  }
  room.querySelectorAll('.seat').forEach((el) => {
    new MutationObserver(refreshSeatBtn).observe(el, { attributes: true, attributeFilter: ['class'] });
  });

  view.wrap.addEventListener('hall3d:seatview', (e) => {
    const d = e.detail || {};
    if (d.on && d.info) {
      const i = d.info;
      cap.innerHTML = '<b>From ' + i.id + '</b><span>' + (CAT[i.cat] || 'Classic') + ' \xB7 \u20B9' + i.price + '</span>'
        + '<span>screen ' + i.dist.toFixed(1) + ' m ahead \xB7 ' + Math.abs(i.up).toFixed(0) + '\u00B0 ' + (i.up >= 0 ? 'up' : 'down') + '</span>';
      cap.classList.add('on');
      hint.textContent = 'Drag to look \xB7 tap a seat to compare';
      room.classList.add('hall3d-on');
    } else {
      cap.classList.remove('on');
      hint.textContent = 'Drag to orbit \xB7 pinch to zoom \xB7 tap a seat';
    }
    refreshSeatBtn();
  });

  toggle.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const v = b.dataset.view;
    if (v === 'seat') {
      const id = b.dataset.seat || '';
      if (!id) return;
      room.classList.add('hall3d-on');
      toggle.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b || x.dataset.view === '3d'));
      view.enterSeat(id);
      return;
    }
    if (view.isSeatView()) view.exitSeat();
    const three = v === '3d';
    room.classList.toggle('hall3d-on', three);
    toggle.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    if (three) view.resize();
  });

  refreshSeatBtn();
  window.__hall3d = view;

  view.wrap.addEventListener('hall3d:slow', () => {
    room.classList.remove('hall3d-on');
    toggle.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.view === 'plan'));
    room.dataset.hall3dSlow = '1';
  });
}

const app = document.getElementById('app');
if (app) {
  new MutationObserver(() => setTimeout(mount, 60)).observe(app, { childList: true });
  setTimeout(mount, 400);
}
