// Azure Ring Run — an original offline flight game.
// Fly through golden rings over a procedurally built island before time runs out.
// Everything (terrain, aircraft, trees, houses, clouds, sounds) is generated in
// code; the game loads no network assets and runs from static files.
import * as THREE from 'three';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');           // deterministic screenshot poses
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfe0f2, 700, 3400);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 9000);

// ---------- sky, sun, light ----------
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(4200, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x2e7fd9) },
      mid: { value: new THREE.Color(0x8ecdf2) },
      bot: { value: new THREE.Color(0xeaf7ff) },
      sunDir: { value: new THREE.Vector3(0.55, 0.62, -0.45).normalize() },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 top, mid, bot, sunDir;
      void main(){ float h = clamp(vDir.y, -0.12, 1.0);
        vec3 col = h > 0.22 ? mix(mid, top, smoothstep(0.22, 0.85, h))
                            : mix(bot, mid, smoothstep(-0.12, 0.22, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        col += vec3(1.0, 0.9, 0.65) * (pow(s, 350.0) * 1.4 + pow(s, 18.0) * 0.28);
        gl_FragColor = vec4(col, 1.0); }`,
  }));
scene.add(sky);

const sun = new THREE.DirectionalLight(0xfff2d8, 3.1);
sun.position.set(900, 1100, -750);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -260; sun.shadow.camera.right = 260;
sun.shadow.camera.top = 260; sun.shadow.camera.bottom = -260;
sun.shadow.camera.far = 3200; sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xbfe3ff, 0x3d7a4a, 0.95));

// ---------- island terrain ----------
function noise2(x, z) {
  return Math.sin(x * 0.011 + z * 0.017) * 0.5
       + Math.sin(x * 0.023 - z * 0.013 + 1.7) * 0.3
       + Math.sin((x + z) * 0.041 + 4.1) * 0.2;
}
function terrainH(x, z) {
  const d = Math.hypot(x, z);
  const island = Math.max(0, 1 - Math.pow(d / 980, 2.1));
  const ridge = Math.max(0, noise2(x, z)) * 95 + Math.max(0, noise2(x * 0.4 + 300, z * 0.4)) * 130;
  let h = island * (26 + ridge) - 14;
  // flatten a coastal shelf for the runway on the south shore
  const rw = Math.exp(-Math.pow((x + 60) / 150, 2) - Math.pow((z - 700) / 90, 2));
  h = h * (1 - rw * 0.92) + 3.2 * rw * 0.92;
  return h;
}
{
  const SIZE = 2600, SEG = 190;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color(0xe8d29a), cGrass = new THREE.Color(0x4fae4e),
        cForest = new THREE.Color(0x2e7d3c), cRock = new THREE.Color(0x8a7f72),
        cSnow = new THREE.Color(0xf4f8fb), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = terrainH(x, z);
    pos.setY(i, h);
    if (h < 2.2) tmp.copy(cSand);
    else if (h < 48) tmp.copy(cGrass).lerp(cForest, (h - 2) / 52);
    else if (h < 108) tmp.copy(cForest).lerp(cRock, (h - 48) / 66);
    else if (h < 140) tmp.copy(cRock);
    else tmp.copy(cRock).lerp(cSnow, Math.min(1, (h - 140) / 30));
    const shade = 0.94 + noise2(x * 2.3, z * 2.3) * 0.07;
    colors[i * 3] = tmp.r * shade; colors[i * 3 + 1] = tmp.g * shade; colors[i * 3 + 2] = tmp.b * shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  scene.add(ground);
}
// ocean
const oceanMat = new THREE.MeshStandardMaterial({
  color: 0x1478b8, roughness: 0.32, metalness: 0.05, transparent: true, opacity: 0.93 });
const ocean = new THREE.Mesh(new THREE.CircleGeometry(4200, 64), oceanMat);
ocean.rotation.x = -Math.PI / 2; ocean.position.y = 0;
scene.add(ocean);
// foam ring hugging the shore
{
  const foam = new THREE.Mesh(new THREE.RingGeometry(880, 1010, 96),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, depthWrite: false }));
  foam.rotation.x = -Math.PI / 2; foam.position.y = 0.35;
  scene.add(foam);
}

// trees + houses (instanced, procedural)
{
  const rand = mulberry(1234567);
  const spots = [];
  for (let i = 0; i < 9000 && spots.length < 1500; i++) {
    const x = (rand() - 0.5) * 1900, z = (rand() - 0.5) * 1900, h = terrainH(x, z);
    if (h > 4 && h < 62 && Math.hypot(x + 60, z - 700) > 190) spots.push([x, h, z]);
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 3.4, 6),
    new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 1 }), spots.length);
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(3.1, 9.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x2c7a38, roughness: 1 }), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
  spots.forEach(([x, h, z], i) => {
    const sc = 0.75 + rand() * 0.9;
    q.setFromAxisAngle(v.set(0, 1, 0), rand() * Math.PI * 2);
    m.compose(new THREE.Vector3(x, h + 1.7 * sc, z), q, s.set(sc, sc, sc)); trunk.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(x, h + (3.4 + 4.4) * sc, z), q, s.set(sc, sc, sc)); crown.setMatrixAt(i, m);
  });
  crown.castShadow = true;
  scene.add(trunk, crown);

  const houseSpots = [];
  for (let i = 0; i < 4000 && houseSpots.length < 90; i++) {
    const a = rand() * Math.PI * 2, r = 560 + rand() * 300;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = terrainH(x, z);
    if (h > 3 && h < 20) houseSpots.push([x, h, z, rand() * Math.PI]);
  }
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(9, 6, 8),
    new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.9 }), houseSpots.length);
  const roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(7.6, 4.4, 4),
    new THREE.MeshStandardMaterial({ color: 0xc2503a, roughness: 0.9 }), houseSpots.length);
  houseSpots.forEach(([x, h, z, rot], i) => {
    q.setFromAxisAngle(v.set(0, 1, 0), rot);
    m.compose(new THREE.Vector3(x, h + 3, z), q, s.set(1, 1, 1)); walls.setMatrixAt(i, m);
    q.setFromAxisAngle(v.set(0, 1, 0), rot + Math.PI / 4);
    m.compose(new THREE.Vector3(x, h + 8.1, z), q, s.set(1, 1, 1)); roofs.setMatrixAt(i, m);
  });
  walls.castShadow = roofs.castShadow = true;
  scene.add(walls, roofs);
}
function mulberry(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// runway on the south shore
{
  const g = new THREE.Group();
  const strip = new THREE.Mesh(new THREE.BoxGeometry(34, 0.6, 300),
    new THREE.MeshStandardMaterial({ color: 0x3c4148, roughness: 0.95 }));
  strip.position.y = 0.3; strip.receiveShadow = true; g.add(strip);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = -6; i <= 6; i++) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.15, 14), dashMat);
    dash.position.set(0, 0.68, i * 22); g.add(dash);
  }
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd75e });
  for (let i = -7; i <= 7; i++) for (const side of [-19, 19]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), lampMat);
    lamp.position.set(side, 1.1, i * 21); g.add(lamp);
  }
  g.position.set(-60, 3.4, 700); g.rotation.y = 0.12;
  scene.add(g);
}

// clouds
const cloudGroup = new THREE.Group();
{
  const rand = mulberry(777);
  const puff = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x9db8c8, emissiveIntensity: 0.55, roughness: 1, transparent: true, opacity: 0.94 }), 340);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  let idx = 0;
  for (let c = 0; c < 46 && idx < 340; c++) {
    const cx = (rand() - 0.5) * 3200, cz = (rand() - 0.5) * 3200, cy = 300 + rand() * 190;
    const puffs = 5 + Math.floor(rand() * 5);
    for (let p = 0; p < puffs && idx < 340; p++, idx++) {
      const r = 26 + rand() * 46;
      m.compose(new THREE.Vector3(cx + (rand() - 0.5) * 150, cy + (rand() - 0.5) * 22, cz + (rand() - 0.5) * 70),
        q, s.set(r * 1.55, r * 0.72, r));
      puff.setMatrixAt(idx, m);
    }
  }
  puff.count = idx;
  cloudGroup.add(puff);
  scene.add(cloudGroup);
}

// ---------- the aircraft (all procedural) ----------
const plane = new THREE.Group();
let propeller;
{
  const paint = new THREE.MeshStandardMaterial({ color: 0xf2f5f7, roughness: 0.35, metalness: 0.25 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xe2483d, roughness: 0.4, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22303c, roughness: 0.6, metalness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1c4d6e, roughness: 0.08, metalness: 0.7 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.55, 7.6, 8, 18), paint);
  body.rotation.x = Math.PI / 2; body.castShadow = true; plane.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 18), accent);
  nose.rotation.x = -Math.PI / 2; nose.position.z = -6.2; nose.castShadow = true; plane.add(nose);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.58, 1.1, 18, 1, true), accent);
  stripe.rotation.x = Math.PI / 2; stripe.position.z = 1.4; plane.add(stripe);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.32, 20, 14), glass);
  canopy.scale.set(0.92, 0.78, 1.9); canopy.position.set(0, 1.05, -1.5); plane.add(canopy);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 1.7); wingShape.lineTo(8.6, 0.55); wingShape.lineTo(8.9, -0.5);
  wingShape.lineTo(0, -1.5); wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.34, bevelEnabled: false });
  for (const side of [1, -1]) {
    const wing = new THREE.Mesh(wingGeo, paint);
    wing.rotation.x = Math.PI / 2; wing.scale.x = side;
    wing.position.set(0, -0.25, -0.6); wing.castShadow = true; plane.add(wing);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 1.5), accent);
    tip.position.set(side * 8.75, -0.1, -0.55); plane.add(tip);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
      new THREE.MeshBasicMaterial({ color: side > 0 ? 0x2bff6a : 0xff4040 }));
    light.position.set(side * 8.9, -0.1, -0.55); plane.add(light);
  }
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 1.35), accent);
  tailWing.position.set(0, 0.4, 5.7); tailWing.castShadow = true; plane.add(tailWing);
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(2.6, 0.4); finShape.lineTo(2.2, 3.1); finShape.lineTo(0.5, 3.3); finShape.closePath();
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.3, bevelEnabled: false }), accent);
  fin.rotation.y = Math.PI / 2; fin.position.set(0.15, 0.4, 3.4); fin.castShadow = true; plane.add(fin);

  propeller = new THREE.Group();
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 14), dark);
  spinner.rotation.x = -Math.PI / 2; propeller.add(spinner);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.1, 0.12), dark);
    blade.position.y = 1.45;
    const holder = new THREE.Group(); holder.add(blade);
    holder.rotation.z = i * Math.PI * 2 / 3; propeller.add(holder);
  }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.1, 32),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.10, side: THREE.DoubleSide, depthWrite: false }));
  propeller.add(disc);
  propeller.position.z = -7.7;
  plane.add(propeller);
  scene.add(plane);
}
// speed streaks
const streaks = (() => {
  const N = 260, posArr = new Float32Array(N * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  const lines = new THREE.LineSegments(geo,
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
  lines.frustumCulled = false;
  scene.add(lines);
  return { lines, posArr, N };
})();

// ---------- rings course ----------
const RING_R = 17;
const coursePts = [
  [-60, 120, 430], [-330, 150, 260], [-620, 190, -60], [-520, 250, -470],
  [-120, 300, -640], [330, 265, -560], [640, 210, -240], [700, 160, 190],
  [430, 130, 540], [60, 105, 700], [-260, 95, 760], [-190, 112, 585],
].map(p => new THREE.Vector3(...p));
const rings = coursePts.map((p, i) => {
  const next = coursePts[(i + 1) % coursePts.length];
  const prev = coursePts[(i + coursePts.length - 1) % coursePts.length];
  const facing = p.clone().add(next.clone().sub(prev));
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffc93e, emissive: 0xff9d1c, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 1.15, 14, 48), mat);
  ring.position.copy(p);
  ring.lookAt(facing);
  scene.add(ring);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(RING_R - 2.6, 0.4, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.8 }));
  inner.position.copy(p); inner.lookAt(facing); scene.add(inner);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.6, 420, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd75e, transparent: true, opacity: 0.16,
      side: THREE.DoubleSide, depthWrite: false }));
  beacon.position.set(p.x, p.y + 210, p.z); beacon.visible = false; scene.add(beacon);
  return { mesh: ring, inner, beacon, center: p, normal: next.clone().sub(prev).normalize(), done: false };
});

// ---------- sound (procedural, starts on first click) ----------
let audio = null, muted = false;
function initAudio() {
  if (audio) return;
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 72;
  const osc2 = ctx.createOscillator(); osc2.type = 'square'; osc2.frequency.value = 36;
  const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = 0.0;
  osc.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(ctx.destination);
  osc.start(); osc2.start();
  audio = { ctx, osc, osc2, gain };
}
function chime(combo) {
  if (!audio || muted) return;
  const { ctx } = audio, t = ctx.currentTime;
  [660, 880, 1320].forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f * (1 + combo * 0.03);
    g.gain.setValueAtTime(0.16, t + i * 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.4);
    o.connect(g); g.connect(ctx.destination); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.45);
  });
}

// ---------- game state ----------
const state = {
  mode: 'menu',           // menu | flying | paused | crashed | finished
  pos: new THREE.Vector3(-60, 128, 640),
  yaw: 0, pitch: 0.02, roll: 0, speed: 62,
  score: 0, ringIdx: 0, combo: 1, comboTimer: 0, time: 90,
  camMode: 0, shake: 0, msgTimer: 0,
};
const keys = {};
let mouseX = 0, mouseY = 0, mouseSeen = false;
addEventListener('keydown', e => { keys[e.code] = true;
  if (e.code === 'KeyR') restart();
  if (e.code === 'KeyC') state.camMode = (state.camMode + 1) % 2;
  if (e.code === 'KeyM') muted = !muted;
  if (e.code === 'KeyP' && (state.mode === 'flying' || state.mode === 'paused'))
    state.mode = state.mode === 'flying' ? 'paused' : 'flying';
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('mousemove', e => {
  mouseX = (e.clientX / innerWidth - 0.5) * 2;
  mouseY = (e.clientY / innerHeight - 0.5) * 2;
  mouseSeen = true;
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const $ = id => document.getElementById(id);
function showMsg(text) { $('msg').textContent = text; $('msg').style.opacity = 1; state.msgTimer = 1.6; }
function restart() {
  state.pos.set(-60, 128, 640); state.yaw = 0; state.pitch = 0.02; state.roll = 0;
  state.speed = 62; state.score = 0; state.ringIdx = 0; state.combo = 1; state.time = 90;
  rings.forEach(r => { r.done = false; r.mesh.visible = r.inner.visible = true;
    r.mesh.material.emissiveIntensity = 0.55; });
  if (state.mode !== 'menu') state.mode = 'flying';
  $('panel').classList.add('hidden');
}
$('startbtn').addEventListener('click', () => { initAudio(); restart(); state.mode = 'flying'; });

function forwardVec() {
  return new THREE.Vector3(
    -Math.sin(state.yaw) * Math.cos(state.pitch),
    Math.sin(state.pitch),
    -Math.cos(state.yaw) * Math.cos(state.pitch));
}

// deterministic poses for screenshots: ?shot=1..4
function applyShot(n) {
  state.mode = 'flying';
  $('panel').classList.add('hidden');
  if (n === 1) { state.pos.set(-95, 118, 560); state.yaw = -0.26; state.pitch = -0.03; state.roll = 0.18; state.ringIdx = 0; }
  if (n === 2) { state.pos.set(-300, 146, 300); state.yaw = 0.64; state.pitch = 0.02; state.roll = -0.42; state.ringIdx = 1; state.score = 300; state.combo = 2; }
  if (n === 3) { state.pos.set(560, 225, -330); state.yaw = -2.42; state.pitch = -0.04; state.roll = 0.3; state.ringIdx = 6; state.score = 1800; state.combo = 4; state.speed = 104; }
  if (n === 4) { state.pos.set(240, 330, 880); state.yaw = 0.79; state.pitch = -0.3; state.roll = -0.15; state.ringIdx = 9; state.score = 2600; state.combo = 3; }
  rings.forEach((r, i) => { r.done = i < state.ringIdx; r.mesh.visible = r.inner.visible = !r.done; });
  state.time = 74; state.comboTimer = 99;
}
if (SHOT) applyShot(parseInt(SHOT, 10) || 1);

// ---------- HUD ----------
const horizon = $('horizon').getContext('2d');
const minimap = $('minimap').getContext('2d');
function drawHorizon() {
  const c = horizon, W = 184, cx = W / 2, cy = W / 2;
  c.clearRect(0, 0, W, W);
  c.save();
  c.beginPath(); c.arc(cx, cy, 88, 0, Math.PI * 2); c.clip();
  c.translate(cx, cy); c.rotate(state.roll);
  const off = state.pitch * 130;
  c.fillStyle = '#3d9be9'; c.fillRect(-140, -140 + off, 280, 140);
  c.fillStyle = '#8a6a45'; c.fillRect(-140, off, 280, 140);
  c.fillStyle = '#fff'; c.fillRect(-140, off - 2, 280, 4);
  c.restore();
  c.strokeStyle = '#ffd75e'; c.lineWidth = 5; c.beginPath();
  c.moveTo(cx - 44, cy); c.lineTo(cx - 14, cy); c.lineTo(cx, cy + 10);
  c.lineTo(cx + 14, cy); c.lineTo(cx + 44, cy); c.stroke();
  c.fillStyle = '#ffd75e'; c.beginPath(); c.arc(cx, cy, 4, 0, Math.PI * 2); c.fill();
}
function drawMap() {
  const c = minimap, W = 300, cx = W / 2, cy = W / 2, scale = W / 2400;
  c.clearRect(0, 0, W, W);
  c.fillStyle = 'rgba(20,110,170,0.55)'; c.beginPath(); c.arc(cx, cy, 146, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#57b25e'; c.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.12) {
    // shoreline approx: radius where terrain crosses sea level
    let r = 980;
    for (let d = 200; d < 1200; d += 40)
      if (terrainH(Math.cos(a) * d, Math.sin(a) * d) < 0) { r = d; break; }
    const x = cx + Math.cos(a) * r * scale, y = cy + Math.sin(a) * r * scale;
    a === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
  }
  c.closePath(); c.fill();
  rings.forEach((r, i) => {
    if (r.done) return;
    c.fillStyle = i === state.ringIdx ? '#ffd75e' : 'rgba(255,255,255,0.75)';
    c.beginPath(); c.arc(cx + r.center.x * scale, cy + r.center.z * scale, i === state.ringIdx ? 7 : 4, 0, Math.PI * 2); c.fill();
  });
  c.save();
  c.translate(cx + state.pos.x * scale, cy + state.pos.z * scale);
  c.rotate(-state.yaw + Math.PI);
  c.fillStyle = '#fff'; c.strokeStyle = '#e2483d'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, -11); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath();
  c.fill(); c.stroke(); c.restore();
}
function updateHUD() {
  $('score').textContent = state.score;
  $('rings').textContent = `${Math.min(state.ringIdx, 12)} / 12`;
  $('time').textContent = Math.max(0, Math.ceil(state.time));
  $('combo').textContent = 'x' + state.combo;
  $('alt').textContent = Math.max(0, Math.round(state.pos.y));
  $('spd').textContent = Math.round(state.speed * 3.6);
  const hdg = ((THREE.MathUtils.radToDeg(-state.yaw) % 360) + 360) % 360;
  $('hdg').textContent = String(Math.round(hdg)).padStart(3, '0');
  drawHorizon(); drawMap();
  const ring = rings[state.ringIdx];
  const mark = $('ringmark');
  if (ring && state.mode !== 'menu') {
    const v = ring.center.clone().project(camera);
    const behind = v.z > 1;
    const x = THREE.MathUtils.clamp((v.x * 0.5 + 0.5) * innerWidth, 50, innerWidth - 50);
    const y = THREE.MathUtils.clamp((-v.y * 0.5 + 0.5) * innerHeight, 90, innerHeight - 70);
    mark.style.left = x + 'px'; mark.style.top = y + 'px';
    mark.style.opacity = behind ? 0.45 : 1;
    mark.dataset.dist = Math.round(state.pos.distanceTo(ring.center)) + ' m';
    mark.classList.remove('hidden');
  } else mark.classList.add('hidden');
}

// ---------- main loop ----------
let lastT = performance.now();
let fpsAcc = 0, fpsN = 0, fpsTimer = 0, elapsed = 0;
const prevPos = state.pos.clone();

function step(dt) {
  elapsed += dt;
  const flying = state.mode === 'flying';
  const menu = state.mode === 'menu';

  if (flying || menu) {
    // steering: mouse position + keys; menu flies a gentle autopilot circuit
    let pitchIn = 0, rollIn = 0;
    if (menu) {
      const target = rings[state.ringIdx % rings.length].center;
      const to = target.clone().sub(state.pos);
      const wantYaw = Math.atan2(-to.x, -to.z);
      let dy = wantYaw - state.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      rollIn = THREE.MathUtils.clamp(dy * 1.4, -0.7, 0.7);
      pitchIn = THREE.MathUtils.clamp((target.y - state.pos.y) * 0.004, -0.35, 0.35);
      state.speed += (58 - state.speed) * dt * 0.5;
    } else {
      if (mouseSeen) { rollIn = mouseX * 0.95; pitchIn = -mouseY * 0.55; }
      if (keys.KeyA || keys.ArrowLeft) rollIn -= 0.9;
      if (keys.KeyD || keys.ArrowRight) rollIn += 0.9;
      if (keys.ArrowUp) pitchIn += 0.5;
      if (keys.ArrowDown) pitchIn -= 0.5;
      if (keys.KeyW) state.speed += 26 * dt;
      if (keys.KeyS) state.speed -= 30 * dt;
      if (keys.Space) state.speed += 42 * dt;
      state.speed = THREE.MathUtils.clamp(state.speed, 30, keys.Space ? 118 : 92);
    }
    state.roll += (THREE.MathUtils.clamp(rollIn, -1.15, 1.15) - state.roll) * Math.min(1, dt * 3.2);
    state.yaw -= state.roll * dt * 0.85;
    state.pitch += (THREE.MathUtils.clamp(pitchIn, -0.62, 0.62) - state.pitch) * Math.min(1, dt * 2.4);
    if (state.speed < 40) state.pitch -= (40 - state.speed) * dt * 0.012; // stall sink
    prevPos.copy(state.pos);
    state.pos.addScaledVector(forwardVec(), state.speed * dt);
    state.pos.y = Math.min(state.pos.y, 640);
    const dCenter = Math.hypot(state.pos.x, state.pos.z);
    if (dCenter > 2100) state.yaw += dt * 0.6; // soft turn back toward the island
  }

  if (flying) {
    state.time -= dt;
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 1;
    const ring = rings[state.ringIdx];
    if (ring) {
      const dPrev = prevPos.clone().sub(ring.center).dot(ring.normal);
      const dNow = state.pos.clone().sub(ring.center).dot(ring.normal);
      if (dPrev < 0 && dNow >= 0) {
        const hit = state.pos.clone().addScaledVector(ring.normal, -dNow);
        if (hit.distanceTo(ring.center) < RING_R - 1) {
          ring.done = true; ring.mesh.visible = ring.inner.visible = ring.beacon.visible = false;
          const gained = 100 * state.combo;
          state.score += gained; state.time += 4;
          showMsg(`+${gained}  RING ${state.ringIdx + 1}/12`);
          chime(state.combo);
          state.combo = Math.min(8, state.combo + 1); state.comboTimer = 9;
          state.ringIdx++;
          if (state.ringIdx >= rings.length) {
            state.mode = 'finished';
            showMsg(`COURSE CLEAR!  ${state.score}`);
            $('panel').querySelector('h1').textContent = 'COURSE CLEAR!';
            $('panel').querySelector('p').textContent =
              `All 12 rings threaded. Final score ${state.score}. Press R or take off again.`;
            $('startbtn').textContent = 'FLY AGAIN';
            $('panel').classList.remove('hidden');
          }
        } else {
          showMsg('MISSED — CIRCLE BACK');
          state.combo = 1;
        }
      }
    }
    const groundY = Math.max(terrainH(state.pos.x, state.pos.z), 0);
    if (state.pos.y < groundY + 2.2) {
      state.mode = 'crashed'; state.shake = 1;
      showMsg('CRASHED');
      $('panel').querySelector('h1').textContent = 'CRASHED';
      $('panel').querySelector('p').textContent =
        `Score ${state.score} · rings ${state.ringIdx}/12. Press R to try again.`;
      $('startbtn').textContent = 'TRY AGAIN';
      $('panel').classList.remove('hidden');
    }
    if (state.time <= 0 && state.mode === 'flying') {
      state.mode = 'finished';
      showMsg('TIME UP');
      $('panel').querySelector('h1').textContent = 'TIME UP';
      $('panel').querySelector('p').textContent =
        `Score ${state.score} · rings ${state.ringIdx}/12. Press R to fly again.`;
      $('startbtn').textContent = 'FLY AGAIN';
      $('panel').classList.remove('hidden');
    }
  }

  // aircraft transform + propeller + shadow follow
  plane.position.copy(state.pos);
  plane.rotation.order = 'YXZ';
  plane.rotation.set(state.pitch, state.yaw, -state.roll);
  propeller.rotation.z += dt * (14 + state.speed * 0.55);
  sun.position.set(state.pos.x + 900, 1100, state.pos.z - 750);
  sun.target.position.copy(state.pos);

  // next-ring pulse + beacon
  rings.forEach((r, i) => {
    const active = i === state.ringIdx && !r.done;
    r.beacon.visible = active;
    if (active) {
      const s = 1 + Math.sin(elapsed * 4.2) * 0.045;
      r.mesh.scale.setScalar(s); r.inner.scale.setScalar(s);
      r.mesh.material.emissiveIntensity = 1.15 + Math.sin(elapsed * 4.2) * 0.4;
    } else if (!r.done) { r.mesh.scale.setScalar(1); r.inner.scale.setScalar(1); }
  });

  // camera: chase or cockpit
  const fwd = forwardVec();
  if (state.camMode === 1) {
    camera.position.copy(state.pos).add(new THREE.Vector3(0, 1.7, 0))
      .addScaledVector(fwd, 1.5);
    camera.lookAt(state.pos.clone().addScaledVector(fwd, 120));
    camera.rotateZ(-state.roll * 0.85);
    plane.visible = false;
  } else {
    plane.visible = true;
    const back = new THREE.Vector3(0, 5.2, 21)
      .applyEuler(new THREE.Euler(state.pitch * 0.55, state.yaw, 0, 'YXZ'));
    const want = state.pos.clone().add(back);
    camera.position.lerp(want, Math.min(1, dt * (SHOT ? 60 : 5.5)));
    if (SHOT) camera.position.copy(want);
    const look = state.pos.clone().addScaledVector(fwd, 55); look.y += 2.5;
    camera.lookAt(look);
    camera.rotateZ(-state.roll * 0.28);
  }
  if (state.shake > 0) {
    state.shake = Math.max(0, state.shake - dt * 1.4);
    camera.position.x += (Math.random() - 0.5) * state.shake * 2.2;
    camera.position.y += (Math.random() - 0.5) * state.shake * 2.2;
  }
  camera.fov += (((keys.Space && flying) ? 70 : 62) - camera.fov) * Math.min(1, dt * 3);
  camera.updateProjectionMatrix();

  // speed streaks at boost / high speed
  const streakAmt = THREE.MathUtils.clamp((state.speed - 74) / 44, 0, 1);
  streaks.lines.material.opacity = streakAmt * 0.3;
  if (streakAmt > 0.02) {
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd);
    for (let i = 0; i < streaks.N; i++) {
      const a = Math.random() * Math.PI * 2, rad = 7 + Math.random() * 26;
      const base = state.pos.clone()
        .addScaledVector(right, Math.cos(a) * rad)
        .addScaledVector(up, Math.sin(a) * rad)
        .addScaledVector(fwd, -Math.random() * 30);
      const tail = base.clone().addScaledVector(fwd, 4 + state.speed * 0.06);
      streaks.posArr.set([base.x, base.y, base.z, tail.x, tail.y, tail.z], i * 6);
    }
    streaks.lines.geometry.attributes.position.needsUpdate = true;
  }

  cloudGroup.position.x = Math.sin(elapsed * 0.004) * 60;
  oceanMat.color.offsetHSL(0, 0, Math.sin(elapsed * 0.7) * 0.0006);

  if (audio) {
    const on = flying && !muted;
    audio.gain.gain.value += ((on ? 0.028 + state.speed * 0.00035 : 0) - audio.gain.gain.value) * Math.min(1, dt * 4);
    audio.osc.frequency.value = 52 + state.speed * 0.85;
    audio.osc2.frequency.value = 26 + state.speed * 0.42;
  }
  if (state.msgTimer > 0) { state.msgTimer -= dt; if (state.msgTimer <= 0) $('msg').style.opacity = 0; }

  updateHUD();
  renderer.render(scene, camera);

  fpsAcc += dt; fpsN++; fpsTimer += dt;
  if (fpsTimer > 0.5) {
    $('fps').textContent = Math.round(fpsN / fpsAcc) + ' FPS';
    fpsAcc = 0; fpsN = 0; fpsTimer = 0;
  }
}

if (SHOT) {
  // settle the pose, then render a few frames so shadows/foam are stable
  for (let i = 0; i < 8; i++) step(1 / 60);
  window.__shotReady = true;
}
renderer.setAnimationLoop(() => { const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 0.05); lastT = now;
  step(SHOT ? 0 : dt); });
