// 한강공원 러닝 3D — index.html에서 분리한 게임 스크립트
// 더블클릭(file://)으로도 실행되도록 일반 스크립트 + 동적 import 사용
(async () => {
'use strict';
const THREE = await import('three');

/* =====================================================================
   0. 공통 헬퍼
   ===================================================================== */
const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fmtPace = secPerKm => `${Math.floor(secPerKm / 60)}'${String(Math.round(secPerKm % 60)).padStart(2, '0')}"`;

const WORLD_X = 500;               // 공원 길이: x = -500 ~ 500
const LEN = WORLD_X * 2 + 400;

// 바닥에 까는 평면
function flat(w, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), color.isMaterial ? color : mat(color));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true;
  scene.add(m);
  return m;
}
// 같은 모양을 여러 개: InstancedMesh  (items: [{x,y,z, sx,sy,sz, ry, color}])
function instances(geo, material, items, { cast = false } = {}) {
  const im = new THREE.InstancedMesh(geo, material, items.length);
  const c = new THREE.Color(), e = new THREE.Euler();
  items.forEach((it, i) => {
    tmpQ.setFromEuler(e.set(it.rx || 0, it.ry || 0, 0));
    im.setMatrixAt(i, tmpM.compose(V(it.x, it.y, it.z), tmpQ, V(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1)));
    if (it.color !== undefined) im.setColorAt(i, c.set(it.color));
  });
  im.castShadow = cast;
  scene.add(im);
  return im;
}
function textTexture(text, bg, fg) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.fillStyle = fg; g.font = 'bold 64px "Malgun Gothic", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* =====================================================================
   1. WORLD — 렌더러 · 조명 · 시간대 · 지형 · 구역
   ===================================================================== */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));  // 휴대폰은 조금 낮춰 덜 버벅이게
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0xffffff, 120, 650);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2000);

const hemi = new THREE.HemisphereLight();
const sun = new THREE.DirectionalLight();
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 250 });
sun.shadow.bias = -0.0005;
scene.add(hemi, sun, sun.target);

// --- 시간대 (낮 / 저녁 / 밤) : 목표값으로 부드럽게 바뀜 ---
const TIMES = {
  day:     { label: '☀️ 낮',   sky: 0xa8d4f2, hemiSky: 0xdff0ff, hemiGround: 0x5a7a3a, hemiI: 0.9,  sun: 0xfff3dd, sunI: 1.6,  sunOff: V(40, 70, 30),   water: 0x3d7fa8, glow: 0 },
  evening: { label: '🌇 저녁', sky: 0xf0a070, hemiSky: 0xffc9a0, hemiGround: 0x4a4636, hemiI: 0.6,  sun: 0xff9a5a, sunI: 1.15, sunOff: V(-90, 22, -50), water: 0x6a6f9a, glow: 0.45 },
  night:   { label: '🌙 밤',   sky: 0x0d1530, hemiSky: 0x3a4a7a, hemiGround: 0x15151d, hemiI: 0.38, sun: 0x9fb4ff, sunI: 0.35, sunOff: V(30, 80, -40),  water: 0x1c2b4a, glow: 1 },
};
const TIME_ORDER = ['day', 'evening', 'night'];
const tod = {  // 현재 값 (보간됨)
  sky: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), sun: new THREE.Color(), water: new THREE.Color(),
  hemiI: 0, sunI: 0, sunOff: V(0, 0, 0), glow: 0, key: 'day',
};
function setTimeOfDay(key, instant = false) {
  tod.key = key;
  if (instant) applyTime(1);
  document.querySelectorAll('.tod button').forEach(b => b.classList.toggle('on', b.dataset.tod === key));
}
function applyTime(k) {
  const T = TIMES[tod.key];
  for (const c of ['sky', 'hemiSky', 'hemiGround', 'sun', 'water']) tod[c].lerp(new THREE.Color(T[c]), k);
  for (const n of ['hemiI', 'sunI', 'glow']) tod[n] += (T[n] - tod[n]) * k;
  tod.sunOff.lerp(T.sunOff, k);
  scene.background.copy(tod.sky);
  scene.fog.color.copy(tod.sky);
  hemi.color.copy(tod.hemiSky); hemi.groundColor.copy(tod.hemiGround); hemi.intensity = tod.hemiI;
  sun.color.copy(tod.sun); sun.intensity = tod.sunI;
  waterMat.color.copy(tod.water);
  lampHeadMat.color.setRGB(0.85 + 0.15 * tod.glow, 0.85 + 0.12 * tod.glow, 0.8 - 0.1 * tod.glow);
  lampGlowMat.opacity = tod.glow * 0.4;
  buildingMat.emissiveIntensity = tod.glow * 0.55;
  starMat.opacity = Math.max(0, tod.glow - 0.4) / 0.6;
}

// --- 지형 ---
flat(LEN, 190, 0x6aa84f, 0, 0, 66);                    // 잔디
const bank = flat(LEN, 6, 0xa9a397, 0, -1.3, -30.6);    // 강변 석축
bank.rotation.x = -Math.PI / 2 - 0.5;
flat(LEN, 6, 0xb5563f, 0, 0.02, 0);                     // 러닝 도로 (z -3 ~ 3)
flat(LEN, 5, 0x55606a, 0, 0.02, 8.5);                   // 자전거 도로 (z 6 ~ 11)
flat(LEN, 2.2, 0xd8c9a3, 0, 0.02, -7.5);                // 산책로 (z -8.6 ~ -6.4)
{
  const dashGeo = new THREE.PlaneGeometry(3, 0.15);
  const dashes = z => Array.from({ length: Math.floor(LEN / 6) }, (_, i) => ({ x: -LEN / 2 + i * 6, y: 0.03, z, rx: -Math.PI / 2 }));
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  instances(dashGeo, white, dashes(0));
  instances(dashGeo, new THREE.MeshBasicMaterial({ color: 0xf2c94c }), dashes(8.5));
  for (const z of [-3, 3, 6, 11]) flat(LEN, 0.12, white, 0, 0.03, z);
}

// --- 한강 ---
const waterGeo = new THREE.PlaneGeometry(WORLD_X * 2 + 800, 420, 120, 50);
waterGeo.rotateX(-Math.PI / 2);
const waterMat = new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.95 });
const water = new THREE.Mesh(waterGeo, waterMat);
water.position.set(0, -2.6, -240);
scene.add(water);
const waterBase = waterGeo.attributes.position.array.slice();

// --- 별 (밤에만 보임) ---
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false });
{
  const pts = [];
  for (let i = 0; i < 900; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.random() * 1.3;
    pts.push(V(Math.cos(th) * Math.sin(ph) * 900, Math.cos(ph) * 900 + 40, Math.sin(th) * Math.sin(ph) * 900));
  }
  const stars = new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), starMat);
  scene.add(stars);
}

// --- 구역 (RPG의 "마을" 단위) ---
const ZONES = [
  { id: 'dock',      name: '선착장',     icon: '⛴️', rect: [-130, -100, -46, -24], color: '#a0784f' },
  { id: 'plaza',     name: '잔디 광장',  icon: '⛲', circle: [0, 60, 28],          color: '#d9d2c3' },
  { id: 'store',     name: '편의점 앞',  icon: '🏪', rect: [69, 96, 13, 31],       color: '#9aa0a6' },
  { id: 'run',       name: '러닝 코스',  icon: '🏃', rect: [-520, 520, -3.2, 3.2] },
  { id: 'walk',      name: '산책로',     icon: '🐕', rect: [-520, 520, -8.8, -6.2] },
  { id: 'bike',      name: '자전거 도로', icon: '🚲', rect: [-520, 520, 5.8, 11.2] },
  { id: 'riverside', name: '강변 잔디',  icon: '🌊', rect: [-520, 520, -30, -3.2] },
];
const ZONE_DEFAULT = { id: 'forest', name: '공원 숲길', icon: '🌳' };
const inRect = (x, z, [x0, x1, z0, z1], pad = 0) => x >= x0 - pad && x <= x1 + pad && z >= z0 - pad && z <= z1 + pad;
const inCircle = (x, z, [cx, cz, r], pad = 0) => Math.hypot(x - cx, z - cz) <= r + pad;
const zoneAt = (x, z) => ZONES.find(zn => zn.rect ? inRect(x, z, zn.rect) : inCircle(x, z, zn.circle)) || ZONE_DEFAULT;
const zoneById = id => ZONES.find(z => z.id === id);

// 구역 바닥
{
  const plaza = zoneById('plaza').circle;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(plaza[2], 48), mat(0xd9d2c3));
  ground.rotation.x = -Math.PI / 2; ground.position.set(plaza[0], 0.025, plaza[1]); ground.receiveShadow = true;
  scene.add(ground);
  const ring = new THREE.Mesh(new THREE.RingGeometry(plaza[2] - 0.6, plaza[2], 64), mat(0xa89f8c));
  ring.rotation.x = -Math.PI / 2; ring.position.set(plaza[0], 0.03, plaza[1]);
  scene.add(ring);
  flat(4, 21, 0xd9d2c3, 0, 0.025, 21.5);                // 자전거길 → 광장 연결길

  const [sx0, sx1, sz0, sz1] = zoneById('store').rect;   // 편의점 부지 (건물은 2단계)
  flat(sx1 - sx0, sz1 - sz0, 0x9aa0a6, (sx0 + sx1) / 2, 0.025, (sz0 + sz1) / 2);
  flat(3, 1.6, 0x9aa0a6, 82.5, 0.025, 12);

  const [dx0, dx1, dz0, dz1] = zoneById('dock').rect;    // 선착장 데크
  const deck = new THREE.Mesh(new THREE.BoxGeometry(dx1 - dx0, 0.3, dz1 - dz0 + 2), mat(0xa0784f));
  deck.position.set((dx0 + dx1) / 2, -0.15, (dz0 + dz1) / 2 - 1);
  deck.receiveShadow = deck.castShadow = true;
  scene.add(deck);
  const posts = [];
  for (let x = dx0 + 1; x <= dx1 - 1; x += 7) for (let z = dz0 + 1; z <= -28; z += 6) posts.push({ x, y: -2.3, z });
  instances(new THREE.CylinderGeometry(0.25, 0.25, 4.2, 8), mat(0x5d4430), posts);
}

// 걸을 수 있는 곳인지 (강은 X, 선착장 데크는 O)
const DOCK_WALK = [-129.5, -100.5, -45.5, -24];
const walkable = (x, z) => Math.abs(x) <= WORLD_X && z <= 150 && (z >= -26 || inRect(x, z, DOCK_WALK));
// 나무·벤치를 피해서 놓을 곳 (광장, 연결길, 편의점, 선착장 주변)
const keepClear = (x, z) => inCircle(x, z, zoneById('plaza').circle, 4) || inRect(x, z, [-4, 4, 11, 34])
  || inRect(x, z, zoneById('store').rect, 4) || inRect(x, z, [-138, -92, -40, -8]);

/* =====================================================================
   2. PROPS — 다리 · 건물 · 나무 · 가로등 · 벤치 · 표지판 · 장애물
   ===================================================================== */
// --- 다리 ---
function makeBridge(x) {
  const g = new THREE.Group();
  const concrete = mat(0xd8d4cc);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 2, 440), concrete);
  deck.position.set(0, 12, -230);
  g.add(deck);
  for (let z = -30; z >= -440; z -= 45) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(6, 16, 4), concrete);
    pier.position.set(0, 3, z);
    g.add(pier);
  }
  const archMat = mat(0x5d8fb8, { roughness: 0.5 });
  for (let i = 0; i < 4; i++) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(48, 1.2, 8, 30, Math.PI), archMat);
    arch.position.set(i % 2 ? -10 : 10, 12, -110 - Math.floor(i / 2) * 140);
    arch.rotation.y = Math.PI / 2;
    g.add(arch);
  }
  g.position.x = x;
  scene.add(g);
}
makeBridge(260);
makeBridge(-420);

// --- 스카이라인 / 아파트 / 산 ---
const buildingMat = mat(0xffffff, { roughness: 0.8, emissive: 0xffc870, emissiveIntensity: 0 });
{
  const colors = [0xd9dde3, 0xc4ccd6, 0xe8e2d6, 0xb9c3cf, 0xf0ede6];
  const build = (count, zMin, zMax, hMin, hMax) => instances(new THREE.BoxGeometry(1, 1, 1), buildingMat,
    Array.from({ length: count }, (_, i) => {
      const h = hMin + Math.random() * (hMax - hMin);
      return { x: -WORLD_X - 300 + Math.random() * (WORLD_X * 2 + 600), y: h / 2 - 2, z: zMin + Math.random() * (zMax - zMin),
               sx: 15 + Math.random() * 25, sy: h, sz: 12 + Math.random() * 15, color: colors[i % colors.length] };
    }));
  build(110, -470, -560, 20, 110);
  build(60, 175, 230, 40, 90);
  const mountMat = mat(0x6f8f7a);
  for (let i = 0; i < 9; i++) {
    const mt = new THREE.Mesh(new THREE.ConeGeometry(120 + Math.random() * 80, 90 + Math.random() * 60, 7), mountMat);
    mt.position.set(-700 + i * 175, 30, -700 - Math.random() * 80);
    scene.add(mt);
  }
}

// --- 나무 ---
{
  const trees = [];
  while (trees.length < 260) {
    const r = Math.random();
    const z = r < 0.35 ? -11 - Math.random() * 14 : r < 0.6 ? 14.5 + Math.random() * 10 : 30 + Math.random() * 130;
    const x = -WORLD_X - 150 + Math.random() * (WORLD_X * 2 + 300);
    if (keepClear(x, z)) continue;
    trees.push({ x, z, s: 0.8 + Math.random() * 0.6 });
  }
  instances(new THREE.CylinderGeometry(0.2, 0.3, 2.5, 6), mat(0x7a5233),
    trees.map(t => ({ x: t.x, y: 1.25 * t.s, z: t.z, sx: t.s, sy: t.s, sz: t.s })), { cast: true });
  const leaf = new THREE.Color();
  instances(new THREE.IcosahedronGeometry(1.8, 0), mat(0xffffff, { flatShading: true }),
    trees.map(t => ({ x: t.x, y: 3.4 * t.s, z: t.z, sx: t.s, sy: t.s * 1.2, sz: t.s,
                      color: leaf.setHSL(0.27 + Math.random() * 0.06, 0.45, 0.32 + Math.random() * 0.1).getHex() })), { cast: true });
}

// --- 가로등 (밤에 불 켜짐: 등 색 + 바닥 빛 웅덩이) ---
const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xdddddd });
const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
{
  const xs = Array.from({ length: Math.floor((WORLD_X * 2) / 30) + 1 }, (_, i) => -WORLD_X + i * 30);
  instances(new THREE.CylinderGeometry(0.08, 0.1, 5, 6), mat(0x37474f), xs.map(x => ({ x, y: 2.5, z: -4.2 })), { cast: true });
  instances(new THREE.SphereGeometry(0.3, 8, 6), lampHeadMat, xs.map(x => ({ x, y: 5.1, z: -4.2 })));
  instances(new THREE.CircleGeometry(4, 24), lampGlowMat, xs.map(x => ({ x, y: 0.05, z: -3.4, rx: -Math.PI / 2 })));
}

// --- 벤치 ---
const benchSpots = [];  // {x, z, ry} — ry 0 = 앉으면 +z 방향을 봄 (3단계 '벤치에 앉기'에서 사용)
{
  for (let x = -WORLD_X + 15; x < WORLD_X; x += 45) benchSpots.push({ x, z: -5.2, ry: 0 });
  for (let x = -WORLD_X + 30; x < WORLD_X; x += 38) benchSpots.push({ x: x + Math.random() * 6, z: -9.4, ry: Math.PI });
  for (let x = -WORLD_X + 5; x < WORLD_X; x += 50) benchSpots.push({ x: x + Math.random() * 10, z: 12.6, ry: Math.PI });
  while (benchSpots.length < 110) {
    const x = -WORLD_X + Math.random() * WORLD_X * 2, z = 30 + Math.random() * 120;
    if (!keepClear(x, z)) benchSpots.push({ x, z, ry: Math.random() * Math.PI * 2 });
  }
  benchSpots.splice(0, benchSpots.length, ...benchSpots.filter(b => !keepClear(b.x, b.z)));
  const wood = mat(0x9c6b3f), iron = mat(0x3d3d3d);
  const parts = [
    [new THREE.BoxGeometry(1.8, 0.08, 0.5), wood, 0, 0.47, 0],
    [new THREE.BoxGeometry(1.8, 0.4, 0.06), wood, 0, 0.82, -0.25],
    [new THREE.BoxGeometry(0.08, 0.45, 0.45), iron, -0.75, 0.22, 0],
    [new THREE.BoxGeometry(0.08, 0.45, 0.45), iron, 0.75, 0.22, 0],
  ].map(([geo, m, ...off]) => {
    const im = new THREE.InstancedMesh(geo, m, benchSpots.length);
    im.castShadow = true;
    scene.add(im);
    return { im, off: new THREE.Matrix4().makeTranslation(...off) };
  });
  const base = new THREE.Matrix4(), rot = new THREE.Matrix4();
  benchSpots.forEach((b, i) => {
    base.makeTranslation(b.x, 0, b.z).multiply(rot.makeRotationY(b.ry));
    for (const p of parts) p.im.setMatrixAt(i, tmpM.multiplyMatrices(base, p.off));
  });
}

// --- 반환점 표지 ---
for (const side of [-1, 1]) {
  const x = side * (WORLD_X + 1);
  for (const z of [-3.4, 3.4]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 4.4, 8), mat(0x333333));
    p.position.set(x, 2.2, z); p.castShadow = true;
    scene.add(p);
  }
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 7),
    new THREE.MeshStandardMaterial({ map: textTexture('↩ 반환점', '#ff5a36', '#ffffff') }));
  banner.position.set(x, 3.8, 0);
  banner.castShadow = true;
  scene.add(banner);
}

// --- 장애물 ---
const obstacles = [];  // { x, z, hx, hz, h }
{
  const red = mat(0xe74c3c), white = mat(0xf5f5f5), cone = mat(0xff7f1f), yellow = mat(0xf1c40f), black = mat(0x222222);
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; scene.add(mesh); };
  const hurdle = x => {
    for (const z of [-2.7, 2.7]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6), white), x, 0.35, z);
    for (let i = 0; i < 7; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.8), i % 2 ? white : red), x, 0.62, -2.4 + i * 0.8);
    obstacles.push({ x, z: 0, hx: 0.12, hz: 2.8, h: 0.7 });
  };
  const cones = (x, z) => {
    for (const dz of [-0.65, 0, 0.65]) {
      add(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 10), cone), x, 0.3, z + dz);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.08, 10), white), x, 0.33, z + dz);
    }
    obstacles.push({ x, z, hx: 0.25, hz: 0.95, h: 0.6 });
  };
  const barricade = (x, z) => {
    for (let i = 0; i < 4; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.5), i % 2 ? black : yellow), x, 0.4, z - 0.75 + i * 0.5);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.28, 2.1), mat(0x777777)), x, 0.14, z);
    obstacles.push({ x, z, hx: 0.3, hz: 1.05, h: 0.55 });
  };
  for (let x = -WORLD_X + 25; x < WORLD_X - 20; x += 26 + Math.random() * 22) {
    if (Math.abs(x) < 20) continue;
    const r = Math.random();
    if (r < 0.35) hurdle(x);
    else if (r < 0.7) cones(x, -2 + Math.random() * 4);
    else barricade(x, -1.9 + Math.random() * 3.8);
  }
}

/* =====================================================================
   3. CHARACTERS — 사람 · 강아지 · 플레이어 · NPC
   ===================================================================== */
function makeRunner({ shirt, shorts, skin = 0xf1c27d, hair = 0x222222, shoes = 0xffffff }) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const add = (parent, geo, color, x, y, z) => {
    const mesh = new THREE.Mesh(geo, mat(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  add(body, new THREE.BoxGeometry(0.5, 0.65, 0.28), shirt, 0, 1.25, 0);
  add(body, new THREE.BoxGeometry(0.48, 0.22, 0.27), shorts, 0, 0.86, 0);
  const head = add(body, new THREE.SphereGeometry(0.2, 12, 10), skin, 0, 1.78, 0);
  add(head, new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair, 0, 0.03, -0.02);
  add(body, new THREE.CylinderGeometry(0.07, 0.08, 0.12, 8), skin, 0, 1.6, 0);
  const limb = (x, y, len, w, upperColor, lowerColor, footColor) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    body.add(pivot);
    add(pivot, new THREE.BoxGeometry(w, len / 2, w), upperColor, 0, -len / 4, 0);
    const knee = new THREE.Group();
    knee.position.y = -len / 2;
    pivot.add(knee);
    add(knee, new THREE.BoxGeometry(w * 0.9, len / 2, w * 0.9), lowerColor, 0, -len / 4, 0);
    if (footColor !== undefined) add(knee, new THREE.BoxGeometry(w * 1.1, 0.1, w * 1.9), footColor, 0, -len / 2, 0.06);
    return { pivot, knee };
  };
  root.userData = {
    body,
    legL: limb(-0.13, 0.8, 0.8, 0.17, shorts, skin, shoes),
    legR: limb(0.13, 0.8, 0.8, 0.17, shorts, skin, shoes),
    armL: limb(-0.33, 1.52, 0.62, 0.12, shirt, skin),
    armR: limb(0.33, 1.52, 0.62, 0.12, shirt, skin),
    phase: Math.random() * 10, y: 0, vy: 0,
  };
  return root;
}

function animateRunner(r, speed, dt) {
  const u = r.userData;
  if (speed < 2) {   // 걷기 / 서 있기
    const a = Math.min(speed / 1.2, 1);
    u.phase += dt * (2 + speed * 3.5);
    const s = Math.sin(u.phase);
    u.legL.pivot.rotation.x = s * 0.5 * a;
    u.legR.pivot.rotation.x = -s * 0.5 * a;
    u.legL.knee.rotation.x = -Math.max(0, -s) * 0.5 * a;
    u.legR.knee.rotation.x = -Math.max(0, s) * 0.5 * a;
    u.armL.pivot.rotation.x = -s * 0.4 * a;
    u.armR.pivot.rotation.x = s * 0.4 * a;
    u.armL.knee.rotation.x = u.armR.knee.rotation.x = -0.15;
    u.body.position.y = Math.abs(Math.cos(u.phase)) * 0.03 * a;
    u.body.rotation.x = 0;
    return;
  }
  const run = Math.min(speed / 3.5, 1.3);
  u.phase += dt * (4 + speed * 1.6);
  const s = Math.sin(u.phase);
  const amp = 0.9 * run;
  u.legL.pivot.rotation.x = s * amp;
  u.legR.pivot.rotation.x = -s * amp;
  u.legL.knee.rotation.x = -Math.max(0, -s) * 1.4 * run - 0.1 * run;
  u.legR.knee.rotation.x = -Math.max(0, s) * 1.4 * run - 0.1 * run;
  u.armL.pivot.rotation.x = -s * amp * 0.9;
  u.armR.pivot.rotation.x = s * amp * 0.9;
  u.armL.knee.rotation.x = u.armR.knee.rotation.x = -1.3 * Math.min(run, 1) - 0.1;
  u.body.position.y = Math.abs(Math.cos(u.phase)) * 0.08 * run;
  u.body.rotation.x = 0.12 * run;
}
function airPose(r) {
  const u = r.userData;
  u.legL.pivot.rotation.x = -0.9; u.legL.knee.rotation.x = -0.3;
  u.legR.pivot.rotation.x = 0.6;  u.legR.knee.rotation.x = -1.2;
  u.armL.pivot.rotation.x = 0.7;  u.armR.pivot.rotation.x = -1.0;
  u.body.rotation.x = 0.25;
}
// 점프 물리 (플레이어·NPC 공용)
function stepJump(u, dt) {
  u.vy -= 18 * dt;
  u.y = Math.max(0, u.y + u.vy * dt);
  if (u.y === 0) u.vy = Math.max(u.vy, 0);
}

function makeDog(color, scale) {
  const root = new THREE.Group();
  const add = (parent, geo, c, x, y, z) => {
    const m = new THREE.Mesh(geo, mat(c));
    m.position.set(x, y, z); m.castShadow = true;
    parent.add(m);
    return m;
  };
  const dark = new THREE.Color(color).multiplyScalar(0.6).getHex();
  add(root, new THREE.BoxGeometry(0.3, 0.28, 0.7), color, 0, 0.45, 0);
  const head = new THREE.Group(); head.position.set(0, 0.66, 0.4); root.add(head);
  add(head, new THREE.BoxGeometry(0.26, 0.26, 0.26), color, 0, 0, 0);
  add(head, new THREE.BoxGeometry(0.15, 0.13, 0.16), color, 0, -0.05, 0.19);
  add(head, new THREE.BoxGeometry(0.06, 0.05, 0.04), 0x111111, 0, -0.01, 0.28);
  for (const s of [-1, 1]) {
    add(head, new THREE.BoxGeometry(0.06, 0.14, 0.08), dark, s * 0.11, 0.15, -0.03);
    add(head, new THREE.BoxGeometry(0.04, 0.04, 0.02), 0x111111, s * 0.07, 0.05, 0.13);
  }
  add(root, new THREE.BoxGeometry(0.32, 0.06, 0.08), 0xe74c3c, 0, 0.58, 0.3);
  const tail = new THREE.Group(); tail.position.set(0, 0.55, -0.35); root.add(tail);
  add(tail, new THREE.BoxGeometry(0.06, 0.06, 0.25), color, 0, 0.06, -0.1).rotation.x = 0.7;
  const legs = [];
  for (const [x, z] of [[-0.1, 0.25], [0.1, 0.25], [-0.1, -0.25], [0.1, -0.25]]) {
    const p = new THREE.Group(); p.position.set(x, 0.33, z); root.add(p);
    add(p, new THREE.BoxGeometry(0.08, 0.33, 0.08), color, 0, -0.165, 0);
    legs.push(p);
  }
  root.scale.setScalar(scale);
  root.userData = { legs, tail, head, phase: Math.random() * 10 };
  return root;
}
function animateDog(d, speed, dt, t) {
  const u = d.userData;
  u.phase += dt * speed * 9;
  const s = Math.sin(u.phase) * 0.6;
  u.legs[0].rotation.x = s; u.legs[3].rotation.x = s;
  u.legs[1].rotation.x = -s; u.legs[2].rotation.x = -s;
  u.tail.rotation.y = Math.sin(t * 12) * 0.6;
  u.head.rotation.x = Math.sin(t * 0.7 + u.phase * 0.05) > 0.85 ? 0.5 : 0;
}

// --- 플레이어 ---
const player = makeRunner({ shirt: 0xff5a36, shorts: 0x1b1f3b, hair: 0x3b2314, shoes: 0x35d0ff });
scene.add(player);
const P = { heading: Math.PI / 2, headingTarget: Math.PI / 2, strafe: 0, speed: 0, stumbleT: 0, hitCooldown: 0, jumpBuffer: 0 };

// --- 같이 달리는 러너 ---
const npcs = [
  { shirt: 0x2e86de, shorts: 0x222222, hair: 0x111111 },
  { shirt: 0xf6e58d, shorts: 0x30336b, skin: 0xe0ac69, hair: 0x5a3825 },
  { shirt: 0x6ab04c, shorts: 0x2d3436, hair: 0x111111 },
  { shirt: 0xe056fd, shorts: 0x130f40, skin: 0xffdbac, hair: 0x7b4a2a },
  { shirt: 0xffffff, shorts: 0x0984e3, hair: 0x222222 },
  { shirt: 0x222f3e, shorts: 0x576574, skin: 0xc68642, hair: 0x111111 },
].map((style, i) => {
  const r = makeRunner(style);
  const dir = i % 2 === 0 ? 1 : -1;
  Object.assign(r.userData, { dir, lane: dir > 0 ? -1.4 + Math.random() * 0.5 : 1.0 + Math.random() * 0.6, speed: 2.6 + Math.random() * 1.6 });
  r.position.set(-60 + i * 25 + Math.random() * 10, 0, r.userData.lane);
  r.rotation.y = dir * Math.PI / 2;
  scene.add(r);
  return r;
});

// --- 강아지 산책하는 사람 ---
const leashMat = new THREE.LineBasicMaterial({ color: 0x222222 });
const walkers = [
  { style: { shirt: 0xa29bfe, shorts: 0x2d3436, hair: 0x111111 }, dog: [0xc68e4e, 1.0] },
  { style: { shirt: 0xfab1a0, shorts: 0x636e72, skin: 0xffdbac, hair: 0x6d4c41 }, dog: [0xf5f5f0, 0.75] },
  { style: { shirt: 0x00b894, shorts: 0x2d3436, skin: 0xe0ac69, hair: 0x222222 }, dog: [0x2b2b2b, 1.25] },
  { style: { shirt: 0xfdcb6e, shorts: 0x0c2461, hair: 0x3b2314 }, dog: [0xe0b062, 1.1] },
  { style: { shirt: 0x74b9ff, shorts: 0x34495e, skin: 0xc68642, hair: 0x111111 }, dog: [0x8d6e63, 0.85] },
].map((def, i) => {
  const w = makeRunner(def.style);
  const dog = makeDog(...def.dog);
  const dir = i % 2 === 0 ? 1 : -1;
  const leash = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 10 }, () => V(0, 0, 0))), leashMat);
  leash.frustumCulled = false;
  Object.assign(w.userData, { dir, speed: 1.1 + Math.random() * 0.4, dog, leash, wob: Math.random() * 10 });
  w.position.set(-200 + i * 90 + Math.random() * 20, 0, -7.1);
  w.rotation.y = dir * Math.PI / 2;
  dog.rotation.y = w.rotation.y;
  scene.add(w, dog, leash);
  return w;
});

/* =====================================================================
   4. INPUT
   ===================================================================== */
const keys = {};
const isEnter = e => e.code === 'Enter' || e.code === 'NumpadEnter';
addEventListener('keydown', e => {
  if (state === 'play') {
    keys[e.code] = true;
    if (isEnter(e)) { e.preventDefault(); if (!e.repeat) P.jumpBuffer = 0.15; }
    else if (e.code === 'Escape') openMenu();
    else if (e.code === 'KeyT' && !e.repeat) cycleTime();
  } else if (state === 'dialog') {
    if ((isEnter(e) || e.code === 'KeyE' || e.code === 'Space') && !e.repeat) { e.preventDefault(); advanceDialog(); }
  } else if (state === 'menu') {
    if (e.code === 'Escape') closeMenu();
  }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { clearKeys(); if (state === 'play') openMenu(); });
function clearKeys() { for (const k in keys) keys[k] = false; }

// --- 모바일 터치 조작: 조이스틱·버튼이 위 keys 값을 대신 눌러 줌 ---
const stick = { id: null, x: 0, y: 0 }, STICK_R = 50;
let autoRun = false;
function applyStick() {
  if (state !== 'play') return;
  const { x, y } = stick, mag = Math.hypot(x, y);
  keys.KeyA = x < -0.35; keys.KeyD = x > 0.35;
  keys.KeyW = y < -0.35 || (autoRun && y <= 0.35);
  keys.KeyS = y > 0.35;
  keys.ShiftLeft = keys.KeyW && (mag > 0.85 || autoRun);   // 끝까지 밀거나 자동 달리기면 질주
  $('stick').classList.toggle('sprint', keys.ShiftLeft);
}
function moveStick(e) {
  const r = $('stick').getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > STICK_R) { dx *= STICK_R / d; dy *= STICK_R / d; }
  stick.x = dx / STICK_R; stick.y = dy / STICK_R;
  $('stickKnob').style.transform = `translate(${dx}px, ${dy}px)`;
  applyStick();
}
function releaseStick() {
  stick.id = null; stick.x = stick.y = 0;
  $('stickKnob').style.transform = '';
  applyStick();
}
$('stick').addEventListener('pointerdown', e => {
  e.preventDefault();
  stick.id = e.pointerId;
  $('stick').setPointerCapture(e.pointerId);
  moveStick(e);
});
$('stick').addEventListener('pointermove', e => { if (e.pointerId === stick.id) moveStick(e); });
$('stick').addEventListener('pointerup', e => { if (e.pointerId === stick.id) releaseStick(); });
$('stick').addEventListener('pointercancel', e => { if (e.pointerId === stick.id) releaseStick(); });
const tap = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
tap('tJump', () => { if (state === 'play') P.jumpBuffer = 0.15; });
tap('tAuto', () => {
  autoRun = !autoRun;
  $('tAuto').classList.toggle('on', autoRun);
  toast(autoRun ? '🏃 자동 달리기 켜짐' : '자동 달리기 꺼짐', 1);
  applyStick();
});
tap('tTime', () => { if (state === 'play') cycleTime(); });
tap('tMenu', () => { if (state === 'play') openMenu(); });
$('dialog').addEventListener('click', () => { if (state === 'dialog') advanceDialog(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') openMenu(); });

/* =====================================================================
   5. UI — HUD · 토스트 · 미니맵 · 대화창 · 메뉴 · 랭킹
   ===================================================================== */
let toastTimer = 0;
function toast(msg, dur = 1.6) { $('toast').textContent = msg; $('toast').style.opacity = 1; toastTimer = dur; }

const HELP = {
  run:     '<kbd>W</kbd> 앞 · <kbd>S</kbd> 뒤 · <kbd>A</kbd><kbd>D</kbd> 좌우 · <kbd>Shift</kbd> 질주 · <kbd>Enter</kbd> 점프 · <kbd>T</kbd> 시간대 · <kbd>Esc</kbd> 메뉴',
  explore: '<kbd>W</kbd> 앞 · <kbd>S</kbd> 뒤 · <kbd>A</kbd><kbd>D</kbd> 좌우 · <kbd>Shift</kbd> 질주 · <kbd>Enter</kbd> 점프 · <kbd>T</kbd> 시간대 · <kbd>Esc</kbd> 메뉴',
};
// 휴대폰·태블릿(손가락 터치)이면 터치 조작 화면과 안내 문구로 바꿈
const TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches;
document.body.classList.toggle('touch', TOUCH);
if (TOUCH) {
  document.querySelector('#dialog .hint').textContent = '화면을 탭하면 다음 ▶';
  document.querySelector('#startForm .sub').innerHTML =
    '러닝 챌린지로 목표 거리를 완주하거나, 자유 탐험으로 공원을 둘러보세요.<br>' +
    '왼쪽 조이스틱으로 달리고(끝까지 밀면 질주), 장애물은 <b>점프</b> 버튼으로 넘어요. 걸리면 1회당 +5초가 붙어요.';
  $('resumeBtn').textContent = '계속하기';
}

// --- 미니맵 (위에서 본 지도, 위쪽이 한강) ---
const mm = $('minimap').getContext('2d');
const MM = 180, MM_SCALE = 1;   // 1px = 1m, 화면 반경 90m
function drawMinimap() {
  const px = player.position.x, pz = player.position.z, c = MM / 2;
  const X = x => (x - px) * MM_SCALE + c, Z = z => (z - pz) * MM_SCALE + c;
  const band = (z0, z1, color) => { mm.fillStyle = color; mm.fillRect(0, Z(z0), MM, (z1 - z0) * MM_SCALE); };
  mm.fillStyle = '#5f9c48'; mm.fillRect(0, 0, MM, MM);
  band(-1000, -28, '#3d7fa8');
  band(-3, 3, '#b5563f'); band(6, 11, '#55606a'); band(-8.6, -6.4, '#d8c9a3');
  for (const zn of ZONES) {
    if (!zn.color) continue;
    mm.fillStyle = zn.color;
    if (zn.rect) { const [x0, x1, z0, z1] = zn.rect; mm.fillRect(X(x0), Z(z0), (x1 - x0) * MM_SCALE, (z1 - z0) * MM_SCALE); }
    else { mm.beginPath(); mm.arc(X(zn.circle[0]), Z(zn.circle[1]), zn.circle[2] * MM_SCALE, 0, Math.PI * 2); mm.fill(); }
  }
  mm.fillStyle = '#d9d2c3'; mm.fillRect(X(-2), Z(11), 4 * MM_SCALE, 21 * MM_SCALE);
  mm.fillStyle = '#ff5a36';
  for (const s of [-1, 1]) mm.fillRect(X(s * WORLD_X) - 1, Z(-4), 3, 8);
  mm.fillStyle = '#222';
  for (const o of obstacles) if (Math.abs(o.x - px) < 100) mm.fillRect(X(o.x) - 1, Z(o.z - o.hz), 2, o.hz * 2 * MM_SCALE);
  const dot = (x, z, r, color) => { mm.fillStyle = color; mm.beginPath(); mm.arc(X(x), Z(z), r, 0, Math.PI * 2); mm.fill(); };
  for (const n of npcs) dot(n.position.x, n.position.z, 2.5, '#ffffff');
  for (const w of walkers) { dot(w.position.x, w.position.z, 2.5, '#c8b6ff'); dot(w.userData.dog.position.x, w.userData.dog.position.z, 1.8, '#8d5a2b'); }
  // 플레이어 화살표
  const fx = Math.sin(P.heading), fz = Math.cos(P.heading);
  mm.save(); mm.translate(c, c); mm.rotate(Math.atan2(fz, fx));
  mm.fillStyle = '#ff9f43'; mm.strokeStyle = '#fff'; mm.lineWidth = 1.5;
  mm.beginPath(); mm.moveTo(7, 0); mm.lineTo(-5, -5); mm.lineTo(-2, 0); mm.lineTo(-5, 5); mm.closePath(); mm.fill(); mm.stroke();
  mm.restore();
}

// --- 대화창 (4단계 NPC 대화의 기반) ---
const dlg = { lines: [], i: 0, shown: 0, onEnd: null, prev: 'play' };
function showDialog(lines, onEnd) {
  Object.assign(dlg, { lines, i: 0, shown: 0, onEnd, prev: state });
  setState('dialog');
  $('dialog').classList.add('show');
  renderDialog();
}
function renderDialog() {
  const line = dlg.lines[dlg.i];
  $('dlgName').textContent = line.who;
  $('dlgText').textContent = line.text.slice(0, Math.floor(dlg.shown));
}
function advanceDialog() {
  const line = dlg.lines[dlg.i];
  if (dlg.shown < line.text.length) { dlg.shown = line.text.length; renderDialog(); return; }  // 글자 다 보여주기
  dlg.i++; dlg.shown = 0;
  if (dlg.i >= dlg.lines.length) {
    $('dialog').classList.remove('show');
    setState(dlg.prev);
    dlg.onEnd?.();
    return;
  }
  renderDialog();
}
function updateDialog(dt) {
  if (state !== 'dialog') return;
  const len = dlg.lines[dlg.i].text.length;
  if (dlg.shown < len) { dlg.shown = Math.min(len, dlg.shown + dt * 40); renderDialog(); }
}

// --- 메뉴 ---
function openMenu() {
  menuPrev = state;
  setState('menu');
  $('profileMenu').innerHTML = profileSummary();
  $('menuScreen').classList.add('show');
  saveProfile();
}
function closeMenu() {
  $('menuScreen').classList.remove('show');
  setState(menuPrev);
}
let menuPrev = 'play';
function cycleTime() {
  const next = TIME_ORDER[(TIME_ORDER.indexOf(tod.key) + 1) % TIME_ORDER.length];
  setTimeOfDay(next);
  profile.timeOfDay = next;
  saveProfile();
  toast(TIMES[next].label);
}

// --- 랭킹 표 ---
const RANK_KEY = 'hangang-run-rank-v1';
const loadRank = () => { try { return JSON.parse(localStorage.getItem(RANK_KEY)) || []; } catch { return []; } };
const saveRank = list => { try { localStorage.setItem(RANK_KEY, JSON.stringify(list)); } catch {} };
const gradeOf = pace => pace <= 165 ? 'S' : pace <= 210 ? 'A' : pace <= 270 ? 'B' : pace <= 360 ? 'C' : 'D';
const gradeColor = { S: '#ffd32a', A: '#ff9f43', B: '#7bed9f', C: '#70a1ff', D: '#dfe4ea' };
function renderRank(el, highlightId) {
  const list = loadRank();
  el.innerHTML = '';
  if (!list.length) { el.innerHTML = '<div class="empty">아직 기록이 없어요. 첫 기록을 세워보세요!</div>'; return; }
  const table = document.createElement('table');
  table.innerHTML = '<tr><th>순위</th><th>이름</th><th>거리</th><th>공식 기록</th><th>페이스</th><th>걸림</th><th>등급</th></tr>';
  list.slice(0, 10).forEach((r, i) => {
    const tr = document.createElement('tr');
    if (r.id === highlightId) tr.className = 'me';
    [['🥇', '🥈', '🥉'][i] || i + 1, r.name, r.km + 'km', fmt(r.final), fmtPace(r.pace), r.hits + '회', r.grade].forEach(v => {
      const td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
    });
    table.appendChild(tr);
  });
  el.appendChild(table);
}

/* =====================================================================
   6. GAME — 상태 · 저장 · 모드 · 충돌 · 업데이트 루프
   ===================================================================== */
// 상태: title(시작 화면) / play(조작 중) / dialog(대화 중) / menu(일시정지) / finished(완주 화면)
// 모드: run(러닝 챌린지) / explore(자유 탐험)
let state = 'title', mode = 'run';
function setState(s) {
  state = s; clearKeys();
  document.body.dataset.state = s;   // 터치 버튼은 play 상태에서만 보임 (CSS)
  if (s === 'play') applyStick();    // 조이스틱을 누른 채 대화가 끝나도 계속 달리게
}

// --- 저장 데이터 (프로필) ---
const PROFILE_KEY = 'hangang-rpg-profile-v1';
const DEFAULT_PROFILE = { name: '', level: 1, exp: 0, inventory: [], quests: {}, totalKm: 0, runs: 0, timeOfDay: 'day', visited: [] };
let profile;
try { profile = { ...DEFAULT_PROFILE, ...JSON.parse(localStorage.getItem(PROFILE_KEY)) }; } catch { profile = { ...DEFAULT_PROFILE }; }
function saveProfile() { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch {} }
addEventListener('beforeunload', saveProfile);
function profileSummary() {
  const nm = profile.name || '러너';
  return `<b>${nm.replace(/[<>&]/g, '')}</b> · Lv.${profile.level} · 누적 ${profile.totalKm.toFixed(2)} km · 완주 ${profile.runs}회 · 방문한 구역 ${profile.visited.length}/${ZONES.length + 1}`;
}

// --- 이번 판 기록 ---
let goalKm = 1, totalDist = 0, playTime = 0, hits = 0, currentZone = null, saveTimer = 0;

function resetPlayer(x = 0, z = 0) {
  player.position.set(x, 0, z);
  player.userData.y = player.userData.vy = 0;
  Object.assign(P, { heading: Math.PI / 2, headingTarget: Math.PI / 2, strafe: 0, speed: 0, stumbleT: 0, hitCooldown: 0, jumpBuffer: 0 });
  totalDist = 0; playTime = 0; hits = 0;
  camPos.set(x - 6.5, 3.2, z);
}

function beginMode(m) {
  mode = m;
  profile.name = $('nameInput').value.trim() || profile.name || '러너';
  document.body.classList.toggle('explore', m === 'explore');
  $('modeTag').textContent = m === 'run' ? '러닝 챌린지' : '자유 탐험';
  $('help').innerHTML = HELP[m];
  $('startScreen').classList.remove('show');
  document.activeElement?.blur();
  resetPlayer();
  currentZone = null;
  saveProfile();
}

function startRun() {
  const km = parseFloat($('kmInput').value);
  if (!(km >= 0.1 && km <= 42.195)) { $('kmInput').focus(); return; }
  goalKm = Math.round(km * 100) / 100;
  $('goal').textContent = goalKm.toFixed(2) + ' km';
  beginMode('run');
  setState('play');
  toast('출발! 🏁');
}

function startExplore() {
  beginMode('explore');
  setState('play');   // 대화가 끝나면 이 상태로 돌아옴
  const nm = profile.name;
  showDialog([
    { who: '📢 공원 안내방송', text: `${nm} 님, 한강공원에 오신 걸 환영합니다!` },
    { who: '📢 공원 안내방송', text: TOUCH
        ? '오른쪽 위 미니맵으로 지금 있는 구역을 확인할 수 있어요. 조이스틱을 오른쪽으로 밀면 공원 안쪽, 왼쪽으로 밀면 한강 쪽으로 이동해요.'
        : '오른쪽 위 미니맵으로 지금 있는 구역을 확인할 수 있어요. D키로 공원 안쪽, A키로 한강 쪽으로 이동해요.' },
    { who: '📢 공원 안내방송', text: TOUCH
        ? '잔디 광장, 편의점 앞, 선착장… 아직 준비 중인 곳도 있지만 천천히 둘러보세요. 위쪽 🌗 버튼으로 낮·저녁·밤을 바꿀 수 있어요.'
        : '잔디 광장, 편의점 앞, 선착장… 아직 준비 중인 곳도 있지만 천천히 둘러보세요. T키로 낮·저녁·밤을 바꿀 수 있어요.' },
  ], () => toast('🌳 자유 탐험 시작'));
}

function finishRun() {
  setState('finished');
  const final = playTime + hits * 5;
  const pace = final / goalKm;
  const grade = gradeOf(pace);
  const entry = { id: Date.now() + '-' + Math.random().toString(36).slice(2, 6), name: profile.name, km: goalKm,
                  time: playTime, hits, final, pace, grade, date: new Date().toISOString() };
  const list = loadRank();
  list.push(entry);
  list.sort((a, b) => a.pace - b.pace);
  saveRank(list.slice(0, 50));
  const pos = list.findIndex(r => r.id === entry.id) + 1;
  profile.runs++;
  saveProfile();

  $('resultSub').textContent = `${profile.name} 님, ${goalKm.toFixed(2)} km 완주를 축하해요!`;
  $('resultGrade').textContent = grade;
  $('resultGrade').style.color = gradeColor[grade];
  $('rTime').textContent = fmt(playTime);
  $('rHits').textContent = `${hits}회 (+${hits * 5}초)`;
  $('rFinal').textContent = fmt(final);
  $('rPace').textContent = fmtPace(pace);
  $('rRank').textContent = `— 전체 ${list.length}개 기록 중 ${pos}위 (페이스 기준)`;
  renderRank($('rankResult'), pos <= 10 ? entry.id : null);
  $('resultScreen').classList.add('show');
}

function goTitle() {
  for (const id of ['resultScreen', 'menuScreen']) $(id).classList.remove('show');
  $('dialog').classList.remove('show');
  document.body.classList.remove('explore');
  $('profileStart').innerHTML = profileSummary();
  $('nameInput').value = profile.name;
  renderRank($('rankStart'));
  $('startScreen').classList.add('show');
  $('help').innerHTML = HELP.run;
  resetPlayer();
  saveProfile();
  setState('title');
}

$('startForm').addEventListener('submit', e => { e.preventDefault(); startRun(); });
$('exploreBtn').addEventListener('click', startExplore);
document.querySelectorAll('.chips button').forEach(b => b.addEventListener('click', () => { $('kmInput').value = b.dataset.km; }));
document.querySelectorAll('.tod button').forEach(b => b.addEventListener('click', () => {
  setTimeOfDay(b.dataset.tod); profile.timeOfDay = b.dataset.tod; saveProfile();
}));
$('againBtn').addEventListener('click', goTitle);
$('resumeBtn').addEventListener('click', closeMenu);
$('toTitleBtn').addEventListener('click', goTitle);

// --- 구역 진입 ---
function updateZone() {
  const zn = zoneAt(player.position.x, player.position.z);
  if (zn === currentZone) return;
  currentZone = zn;
  $('zoneName').textContent = `${zn.icon} ${zn.name}`;
  if (state !== 'play' && state !== 'dialog') return;
  if (!profile.visited.includes(zn.id)) {
    profile.visited.push(zn.id);
    saveProfile();
    if (mode === 'explore') toast(`${zn.icon} ${zn.name} — 처음 와봤어요!`, 2);
  } else if (mode === 'explore') toast(`${zn.icon} ${zn.name}`, 1.2);
}

// --- 충돌 ---
const PR = 0.3;
function hitObstacle(prevX) {
  const p = player.position, py = player.userData.y;
  for (const o of obstacles) {
    if (Math.abs(p.x - o.x) > 3 || py >= o.h) continue;
    const cx = clamp(p.x, o.x - o.hx, o.x + o.hx), cz = clamp(p.z, o.z - o.hz, o.z + o.hz);
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= PR) continue;
    if (d > 1e-4) { p.x = cx + dx / d * PR; p.z = cz + dz / d * PR; }
    else p.x = prevX < o.x ? o.x - o.hx - PR : o.x + o.hx + PR;
    if (P.hitCooldown <= 0 && Math.abs(P.speed) > 1) {
      P.hitCooldown = 1.2; P.stumbleT = 0.7; P.speed = 0;
      if (mode === 'run') { hits++; toast('앗! 장애물에 걸렸어요 (+5초)'); }
      else toast('앗! 조심!');
    }
  }
}
function pushFrom(x, z, r) {
  const p = player.position, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
  if (d < r && d > 1e-4) { p.x = x + dx / d * r; p.z = z + dz / d * r; }
}

// --- 플레이어 ---
const camPos = V(-6.5, 3.2, 0), camLook = V(0, 0, 0), UP = V(0, 1, 0);
const fwd = V(0, 0, 1), right = V(1, 0, 0);
function updatePlayer(dt) {
  const pu = player.userData;
  const control = state === 'play' && P.stumbleT <= 0;

  // 방향은 고정, 반환점에서만 자동 U턴
  P.heading += (P.headingTarget - P.heading) * Math.min(1, dt * 6);
  let strafeTarget = 0, target = 0;
  if (control) {
    if (keys.KeyA) strafeTarget -= 3;
    if (keys.KeyD) strafeTarget += 3;
    if (keys.KeyW) target = keys.ShiftLeft || keys.ShiftRight ? 7.5 : 4;
    else if (keys.KeyS) target = -2;
  }
  P.strafe += (strafeTarget - P.strafe) * Math.min(1, dt * 10);
  P.speed += (target - P.speed) * Math.min(1, dt * (pu.y > 0 ? 1 : 4));
  P.stumbleT -= dt; P.hitCooldown -= dt; P.jumpBuffer -= dt;

  fwd.set(Math.sin(P.heading), 0, Math.cos(P.heading));
  right.set(-Math.cos(P.heading), 0, Math.sin(P.heading));
  const prevX = player.position.x, prevZ = player.position.z;
  player.position.addScaledVector(fwd, P.speed * dt).addScaledVector(right, P.strafe * dt);

  const dirX = Math.sign(Math.sin(P.headingTarget));
  if (state === 'play' && player.position.x * dirX >= WORLD_X) {
    P.headingTarget += Math.PI;
    toast('↩ 반환점! 방향을 돌려 계속 달려요');
  }
  // 걸을 수 없는 곳(강)으로는 못 감: 축별로 되돌리기
  const p = player.position;
  if (!walkable(p.x, p.z)) {
    if (walkable(p.x, prevZ)) p.z = prevZ;
    else if (walkable(prevX, p.z)) p.x = prevX;
    else { p.x = prevX; p.z = prevZ; }
  }

  for (const n of npcs) if (Math.abs(n.userData.y - pu.y) < 1.2) pushFrom(n.position.x, n.position.z, 0.7);
  for (const w of walkers) { pushFrom(w.position.x, w.position.z, 0.7); pushFrom(w.userData.dog.position.x, w.userData.dog.position.z, 0.6); }
  hitObstacle(prevX);

  if (P.jumpBuffer > 0 && pu.y === 0 && P.stumbleT <= 0) { pu.vy = 7.2; P.jumpBuffer = 0; }
  stepJump(pu, dt);
  player.position.y = pu.y;
  player.rotation.y = P.heading - P.strafe * 0.06;
  if (pu.y > 0) airPose(player);
  else animateRunner(player, Math.abs(P.speed), dt);
  if (P.stumbleT > 0) pu.body.rotation.x = 0.5 * Math.sin(Math.min(P.stumbleT, 0.7) / 0.7 * Math.PI);

  // 기록
  if (state === 'play') {
    const moved = Math.hypot(p.x - prevX, p.z - prevZ);
    totalDist += moved;
    profile.totalKm += moved / 1000;
    playTime += dt;
    if (mode === 'run' && totalDist >= goalKm * 1000) { totalDist = goalKm * 1000; finishRun(); }
  }
}

function updateHUD() {
  const kmh = Math.abs(P.speed) * 3.6;
  $('dist').textContent = (totalDist / 1000).toFixed(2) + ' km';
  $('barFill').style.width = Math.min(100, totalDist / (goalKm * 10)) + '%';
  $('time').textContent = fmt(playTime);
  $('speed').textContent = kmh.toFixed(1) + ' km/h';
  $('pace').textContent = kmh > 2 ? fmtPace(3600 / kmh) : `--'--"`;
  $('hits').textContent = hits + '회';
}

// --- NPC ---
function updateRunners(dt) {
  for (const n of npcs) {
    const u = n.userData;
    n.position.x += u.dir * u.speed * dt;
    const ahead = (player.position.x - n.position.x) * u.dir;
    let tz = u.lane;
    if (ahead > 0 && ahead < 4 && Math.abs(player.position.z - u.lane) < 0.9) tz = u.lane + (player.position.z > u.lane ? -1 : 1);
    n.position.z += (tz - n.position.z) * Math.min(1, dt * 3);
    if (u.y === 0) {
      for (const o of obstacles) {
        const a = (o.x - n.position.x) * u.dir;
        if (a > 0 && a < 1.3 && Math.abs(n.position.z - o.z) < o.hz + 0.3) { u.vy = 6.5; break; }
      }
    }
    stepJump(u, dt);
    n.position.y = u.y;
    if (n.position.x > WORLD_X + 20) n.position.x = -WORLD_X - 20;
    if (n.position.x < -WORLD_X - 20) n.position.x = WORLD_X + 20;
    if (u.y > 0) airPose(n); else animateRunner(n, u.speed, dt);
  }
}

const handPos = V(0, 0, 0), collarPos = V(0, 0, 0);
function updateWalkers(dt, t) {
  for (const w of walkers) {
    const u = w.userData, dog = u.dog;
    w.position.x += u.dir * u.speed * dt;
    if (w.position.x > WORLD_X + 20) w.position.x = -WORLD_X - 20;
    if (w.position.x < -WORLD_X - 20) w.position.x = WORLD_X + 20;
    animateRunner(w, u.speed, dt);
    u.armR.pivot.rotation.x = -0.55;
    u.armR.knee.rotation.x = -0.4;
    const wob = Math.sin(t * 0.8 + u.wob);
    dog.position.set(w.position.x + u.dir * (1.5 + Math.sin(t * 0.5 + u.wob) * 0.3), 0, -7.9 + wob * 0.35);
    dog.rotation.y = u.dir * Math.PI / 2 - Math.cos(t * 0.8 + u.wob) * 0.25 * u.dir;
    animateDog(dog, u.speed, dt, t + u.wob);
    w.updateMatrixWorld(true); dog.updateMatrixWorld(true);
    u.armR.knee.localToWorld(handPos.set(0, -0.31, 0));
    dog.localToWorld(collarPos.set(0, 0.6, 0.3));
    const arr = u.leash.geometry.attributes.position;
    for (let i = 0; i < 10; i++) {
      const k = i / 9;
      arr.setXYZ(i, handPos.x + (collarPos.x - handPos.x) * k,
                    handPos.y + (collarPos.y - handPos.y) * k - Math.sin(k * Math.PI) * 0.18,
                    handPos.z + (collarPos.z - handPos.z) * k);
    }
    arr.needsUpdate = true;
  }
}

function updateWater(t) {
  const pos = waterGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.array[i * 3 + 1] = Math.sin(waterBase[i * 3] * 0.05 + t * 1.2) * 0.25 + Math.cos(waterBase[i * 3 + 2] * 0.07 + t * 0.9) * 0.2;
  }
  pos.needsUpdate = true;
  waterGeo.computeVertexNormals();
}

function updateCamera(dt) {
  const y = player.userData.y;
  const desired = player.position.clone().setY(0).addScaledVector(fwd, -6.5).addScaledVector(UP, 3.2 + y * 0.5);
  camPos.lerp(desired, Math.min(1, dt * 5));
  camera.position.copy(camPos);
  camLook.copy(player.position).setY(y * 0.6).addScaledVector(fwd, 3).addScaledVector(UP, 1.4);
  camera.lookAt(camLook);
  sun.position.copy(player.position).add(tod.sunOff);
  sun.target.position.copy(player.position);
}

// --- 메인 루프 ---
const clock = new THREE.Clock();
let worldTime = 0;
function update(dt) {
  applyTime(Math.min(1, dt * 1.5));          // 시간대 전환은 일시정지 중에도 보이게
  if ($('toast').style.opacity === '1' && (toastTimer -= dt) <= 0) $('toast').style.opacity = 0;
  if (state === 'menu') return;              // 일시정지: 세계 멈춤
  worldTime += dt;
  updatePlayer(dt);
  updateRunners(dt);
  updateWalkers(dt, worldTime);
  updateWater(worldTime);
  updateCamera(dt);
  updateZone();
  updateHUD();
  updateDialog(dt);
  drawMinimap();
  if ((saveTimer += dt) > 5) { saveTimer = 0; if (state === 'play') saveProfile(); }
}

renderer.setAnimationLoop(() => {
  update(Math.min(clock.getDelta(), 0.05));
  renderer.render(scene, camera);
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// --- 시작 ---
setTimeOfDay(TIMES[profile.timeOfDay] ? profile.timeOfDay : 'day', true);
goTitle();
if (!TOUCH) $('nameInput').focus();   // 휴대폰에서는 키보드가 바로 튀어나오지 않게
})();
