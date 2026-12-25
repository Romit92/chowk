/* Chowk — 3D hall for the seat page.
   Reads the rendered seat map from the DOM, builds a real hall in three.js,
   and writes selection back by clicking the app's own seat buttons. */
import * as THREE from './vendor/three.module.min.js';

const BAND = {
  classic:  { color: 0x39414e, back: 0x4b5464 },
  prime:    { color: 0x8090b0, back: 0x93a3c2 },
  recliner: { color: 0x8a74a6, back: 0x9a86b8 }
};
const GOLD = 0xffe49b;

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
    rows.push({ label: rowEl.dataset.row || '', cat: rowEl.dataset.cat || 'classic', seats, ri });
  });
  return rows;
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  canvasHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);

  scene.add(new THREE.AmbientLight(0xb9c6dd, 1.15));
  scene.add(new THREE.HemisphereLight(0xa9bcdc, 0x0a0b0f, 1.1));
  const key = new THREE.DirectionalLight(0xfff2d0, 1.9);
  key.position.set(6, 18, 6);
  scene.add(key);
  const glow = new THREE.PointLight(0xf4c65a, 0.5, 60);
  glow.position.set(0, 3, -2);
  scene.add(glow);

  // screen
  const screenW = 10, screenH = 5.4;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ color: 0xdfe7f5 })
  );
  screen.position.set(0, 3.9, 0);
  scene.add(screen);
  const frame = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW + 0.5, screenH + 0.5),
    new THREE.MeshBasicMaterial({ color: 0x0d0f14 })
  );
  frame.position.set(0, 3.9, -0.05);
  scene.add(frame);

  // floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({ color: 0x0c0e13, roughness: 1, metalness: 0 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 12);
  scene.add(floor);

  const seatGeo = new THREE.BoxGeometry(0.52, 0.34, 0.5);
  const backGeo = new THREE.BoxGeometry(0.52, 0.62, 0.16);

  const groups = {};
  Object.keys(BAND).forEach((b) => { groups[b] = { seat: [] }; });

  const rowGap = 0.85, seatGap = 0.56, rake = 0.46;

  rows.forEach((row, ri) => {
    const band = BAND[row.cat] ? row.cat : 'classic';
    const n = row.seats.length;
    const y = 0.35 + ri * rake;
    const z = 2.4 + ri * rowGap;
    row.seats.forEach((seat, si) => {
      groups[band].seat.push({ x: (si - (n - 1) / 2) * seatGap, y, z, seat });
    });
  });

  const meshes = [];
  const seatRefs = [];
  const goldColor = new THREE.Color(GOLD);

  Object.entries(groups).forEach(([band, g]) => {
    if (!g.seat.length) return;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.06 });
    const backMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.08 });
    const bandColor = new THREE.Color(BAND[band].color);
    const backColor = new THREE.Color(BAND[band].back);
    const takenColor = new THREE.Color(0x1d222b);
    const seatMesh = new THREE.InstancedMesh(seatGeo, mat, g.seat.length);
    const backMesh = new THREE.InstancedMesh(backGeo, backMat, g.seat.length);
    const m = new THREE.Matrix4();
    g.seat.forEach((s, i) => {
      m.makeTranslation(s.x, s.y, s.z);
      seatMesh.setMatrixAt(i, m);
      m.makeTranslation(s.x, s.y + 0.36, s.z - 0.18);
      backMesh.setMatrixAt(i, m);
      const base = s.seat.taken ? takenColor : bandColor;
      seatMesh.setColorAt(i, base);
      backMesh.setColorAt(i, s.seat.taken ? takenColor : backColor);
      seatRefs.push({ mesh: seatMesh, i, base, seat: s.seat });
    });
    seatMesh.instanceMatrix.needsUpdate = true;
    backMesh.instanceMatrix.needsUpdate = true;
    seatMesh.userData = { band, list: g.seat.map((s) => s.seat) };
    backMesh.userData = { band, list: g.seat.map((s) => s.seat), isBack: true };
    scene.add(seatMesh, backMesh);
    meshes.push(seatMesh, backMesh);
  });

  const positions = {};
  rows.forEach((row, ri) => {
    const n = row.seats.length;
    row.seats.forEach((seat, si) => {
      positions[seat.id] = { x: (si - (n - 1) / 2) * seatGap, y: 0.35 + ri * rake, z: 2.4 + ri * rowGap };
    });
  });

  const hiGeo = new THREE.ConeGeometry(0.24, 0.56, 4);
  const hiMat = new THREE.MeshBasicMaterial({ color: 0xffe49b, depthTest: false, transparent: true, opacity: 0.96 });
  const highlights = [];
  for (let i = 0; i < 8; i++) {
    const mesh = new THREE.Mesh(hiGeo, hiMat);
    mesh.rotation.x = Math.PI;
    mesh.renderOrder = 999;
    mesh.visible = false;
    scene.add(mesh);
    highlights.push(mesh);
  }

  let raf = 0;
  function render() {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; renderer.render(scene, camera); });
  }

  function syncSelection() {
    const sel = [];
    seatRefs.forEach((r) => {
      const on = r.seat.el.classList.contains('sel');
      r.mesh.setColorAt(r.i, on ? goldColor : r.base);
      if (on) sel.push(r.seat);
    });
    meshes.forEach((m) => { if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    highlights.forEach((h, i) => {
      const s = sel[i];
      const p = s && positions[s.id];
      if (!p) { h.visible = false; return; }
      h.position.set(p.x, p.y + 1.7, p.z + 0.02);
      h.visible = true;
    });
    render();
  }

  // ---- camera orbit
  const state = { theta: Math.PI / 2, phi: 0.72, radius: 20, target: new THREE.Vector3(0, 4.0, 9.2) };
  function applyCamera() {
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
    const h = canvasHost.clientHeight || 320;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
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
        state.radius = Math.max(10, Math.min(48, state.radius * (pinchStart / d)));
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
    state.theta += dx * 0.006;
    state.phi = Math.max(0.3, Math.min(1.42, state.phi - dy * 0.004));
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
    state.radius = Math.max(10, Math.min(48, state.radius + e.deltaY * 0.02));
    applyCamera(); render();
  }, { passive: false });

  const obs = new MutationObserver(() => syncSelection());
  room.querySelectorAll('.seat').forEach((s) => obs.observe(s, { attributes: true, attributeFilter: ['class'] }));

  applyCamera();
  resize();
  syncSelection();
  window.addEventListener('resize', resize);

  return {
    wrap,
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
  toggle.innerHTML = '<button type="button" data-view="3d" class="on">3D hall</button><button type="button" data-view="plan">Plan</button>';
  room.insertBefore(toggle, room.querySelector('.hall3d'));
  toggle.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const three = b.dataset.view === '3d';
    room.classList.toggle('hall3d-on', three);
    toggle.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    if (three) view.resize();
  });
}

const app = document.getElementById('app');
if (app) {
  new MutationObserver(() => setTimeout(mount, 60)).observe(app, { childList: true });
  setTimeout(mount, 400);
}
