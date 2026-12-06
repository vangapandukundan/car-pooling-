// 3D Claymorphism Carpool Hero Scene (Three.js + GSAP)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const host = document.getElementById('s3d');
if (host && window.gsap) {
  try {
  const W = () => host.clientWidth || 600;
  const H = () => host.clientHeight || 260;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(W(), H());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe6eef7, 26, 62);
  const camera = new THREE.PerspectiveCamera(24, W() / H(), 0.1, 200);
  camera.position.set(0, 7.6, 19);
  camera.lookAt(0, 1, 0);

  scene.add(new THREE.HemisphereLight(0xeef5ff, 0xd5e6d6, 1.15));
  const sun = new THREE.DirectionalLight(0xfffaf0, 1.7);
  sun.position.set(-8, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 1024);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 10, bottom: -10, near: 1, far: 50 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  scene.add(sun);

  const std = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 80), std(0xdcf0df, 1));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  [[-16, -20, 9, 0xc9dfd0], [2, -24, 12, 0xd2e3ea], [18, -19, 8, 0xc5dccc], [-30, -26, 12, 0xd4e4ec]].forEach(([x, z, r, c]) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), std(c, 1));
    h.scale.set(1.4, 0.32, 0.6);
    h.position.set(x, 0, z);
    scene.add(h);
  });

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-26, 0, 1.5),
    new THREE.Vector3(-14, 0, -1.2),
    new THREE.Vector3(-4, 0, 1.6),
    new THREE.Vector3(6, 0, -0.6),
    new THREE.Vector3(15, 0, 1.4),
    new THREE.Vector3(26, 0, -0.8),
  ]);

  function ribbon(c, w, y, segs = 260) {
    const pos = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, p = c.getPointAt(t), tg = c.getTangentAt(t);
      const n = new THREE.Vector3(-tg.z, 0, tg.x).normalize().multiplyScalar(w / 2);
      pos.push(p.x + n.x, y, p.z + n.z, p.x - n.x, y, p.z - n.z);
      if (i < segs) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  const curb = new THREE.Mesh(ribbon(curve, 3.9, 0.015), std(0xf8fafc, 0.8));
  curb.receiveShadow = true;
  scene.add(curb);
  const road = new THREE.Mesh(ribbon(curve, 3.3, 0.03), std(0xc5ced9, 0.95));
  road.receiveShadow = true;
  scene.add(road);

  const dashM = std(0xffffff, 0.6);
  for (let t = 0; t < 1; t += 0.012) {
    const p = curve.getPointAt(t), tg = curve.getTangentAt(t);
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.09), dashM);
    d.position.set(p.x, 0.045, p.z);
    d.rotation.y = -Math.atan2(tg.z, tg.x);
    scene.add(d);
  }

  function pin(color) {
    const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.6 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.14, 40), std(0xffffff, 0.6));
    base.position.y = 0.07; base.receiveShadow = true; base.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 32, 24), m);
    head.position.y = 2.05;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.25, 32), m);
    cone.rotation.x = Math.PI; cone.position.y = 1.35;
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), std(0xffffff, 0.5));
    hole.position.set(0, 2.08, 0.42);
    [head, cone].forEach((o) => (o.castShadow = true));
    g.add(base, head, cone, hole);
    return g;
  }

  const tA = 0.24, tB = 0.78;
  const pA = pin(0x34d399), pB = pin(0xf59e0b);
  pA.position.copy(curve.getPointAt(tA).clone().add(new THREE.Vector3(0, 0, -2.6)));
  pB.position.copy(curve.getPointAt(tB).clone().add(new THREE.Vector3(0, 0, -2.6)));
  scene.add(pA, pB);

  function tree(x, z, s = 1, c = 0x8cc79b) {
    const g = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.7, 10), std(0xa48466));
    tr.position.y = 0.35;
    const cr = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 18), std(c, 0.95));
    cr.position.y = 1.15; cr.scale.set(1, 1.25, 1);
    tr.castShadow = cr.castShadow = true;
    g.add(tr, cr); g.position.set(x, 0, z); g.scale.setScalar(s);
    scene.add(g);
  }
  function bush(x, z, s = 1, c = 0x9fd1aa) {
    [[0, 0, 0.5], [0.5, 0.1, 0.38], [-0.45, 0.15, 0.34]].forEach(([dx, dz, r]) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), std(c, 1));
      b.position.set(x + dx * s, r * s * 0.75, z + dz * s);
      b.scale.setScalar(s); b.castShadow = true;
      scene.add(b);
    });
  }
  [[-19, -4, 1.1], [-9, -4.6, 0.9, 0x7fbf8f], [-6, -5.5, 1.2], [3, -3.8, 1, 0x9cd2a6], [9, -5, 1.3, 0x7fbf8f], [20, -4.4, 1], [23, -6, 1.2, 0x9cd2a6], [-23, -6, 1.3]].forEach((a) => tree(...a));
  [[-16, 4.2, 1], [-2, 4.6, 0.9], [8, 4.3, 1.1], [18, 4.8, 0.9], [-11, -3.2, 0.7], [13, -3, 0.8]].forEach((a) => bush(...a));

  function makeCar() {
    const car = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ color: 0x3b82f6, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.15 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(3.5, 0.78, 1.66, 5, 0.3), paint);
    body.position.y = 0.66;
    const nose = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.5, 1.6, 4, 0.22), paint);
    nose.position.set(1.35, 0.9, 0);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xd6eaff, roughness: 0.05, transparent: true, opacity: 0.26, depthWrite: false });
    const cabin = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.74, 1.5, 5, 0.26), glass);
    cabin.position.set(-0.3, 1.36, 0);
    const frame = std(0x2c5fc9, 0.4);
    [[-1.36, 0.5], [0.76, 0.5]].forEach(([x]) => [0.7, -0.7].forEach((z) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.66, 0.07), frame);
      p.position.set(x, 1.34, z); p.castShadow = true; car.add(p);
    }));
    [0.7, -0.7].forEach((z) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.08), frame);
      r.position.set(-0.3, 1.7, z); car.add(r);
    });
    const seatM = std(0x475569, 0.8);
    const shirts = [0x2dd4bf, 0xfbbf24, 0xa78bfa, 0xfb7185], skins = [0x8d5a3b, 0xc68642, 0xe0ac69, 0xa0663f];
    [[0.25, 0.38], [0.25, -0.38], [-0.8, 0.38], [-0.8, -0.38]].forEach(([x, z], i) => {
      const seat = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.72, 0.46, 3, 0.06), seatM); seat.position.set(x - 0.24, 1.18, z);
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.28, 6, 12), std(shirts[i], 0.85)); torso.position.set(x, 1.08, z);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), std(skins[i], 0.7)); head.position.set(x + 0.02, 1.46, z);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2), std(0x2a1f1a, 0.9)); hair.position.set(x - 0.01, 1.48, z);
      car.add(seat, torso, head, hair);
    });
    const tire = std(0x1f2937, 0.8), hubM = std(0xe5e7eb, 0.3);
    const wheels = [];
    [[1.12, 0.8], [1.12, -0.8], [-1.12, 0.8], [-1.12, -0.8]].forEach(([x, z]) => {
      const w = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.28, 28), tire); t.rotation.x = Math.PI / 2;
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 16), hubM); h.rotation.x = Math.PI / 2;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.31), std(0x94a3b8, 0.4));
      t.castShadow = true; w.add(t, h, sp); w.position.set(x, 0.37, z); car.add(w); wheels.push(w);
    });
    const hl = new THREE.MeshStandardMaterial({ color: 0xfffbea, emissive: 0xfff3c4, emissiveIntensity: 0.6 });
    const tl = new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xef4444, emissiveIntensity: 0.3 });
    [0.52, -0.52].forEach((z) => {
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.34), hl); a.position.set(1.78, 0.82, z);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.3), tl); b.position.set(-1.76, 0.86, z);
      car.add(a, b);
    });
    [body, nose].forEach((o) => { o.castShadow = true; });
    car.add(body, nose, cabin);
    car.userData.wheels = wheels;
    return car;
  }

  const car = makeCar();
  car.scale.setScalar(1.15);
  scene.add(car);

  const st = { t: tA, prev: tA };
  const L = curve.getLength();
  function place() {
    const p = curve.getPointAt(st.t), tg = curve.getTangentAt(st.t);
    car.position.set(p.x, 0.03 + Math.abs(Math.sin(st.t * 120)) * 0.025, p.z);
    car.rotation.y = -Math.atan2(tg.z, tg.x);
    const d = (st.t - st.prev) * L;
    st.prev = st.t;
    car.userData.wheels.forEach((w) => (w.rotation.z -= d / 0.37));
  }
  place();

  let tl;
  function drive() {
    if (tl) tl.kill();
    st.t = tA; st.prev = tA; place();
    tl = window.gsap.to(st, { t: tB - 0.04, duration: 7, ease: 'sine.inOut', onUpdate: place, onComplete: () => { car.position.y = 0.03; } });
  }

  const lblA = document.getElementById('lblA'), lblB = document.getElementById('lblB');
  const v = new THREE.Vector3();
  function lbl(el, obj) {
    if (!el) return;
    v.copy(obj.position); v.y += 2.85; v.project(camera);
    el.style.left = ((v.x + 1) / 2) * W() + 'px';
    el.style.top = ((1 - v.y) / 2) * H() + 'px';
  }

  window.gsap.ticker.add(() => { renderer.render(scene, camera); lbl(lblA, pA); lbl(lblB, pB); });
  new ResizeObserver(() => { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); }).observe(host);
  requestAnimationFrame(() => { host.classList.add('on'); drive(); });
  document.getElementById('replay')?.addEventListener('click', drive);
  } catch (e) { console.warn('3D scene skipped:', e); }
}
