import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const canvas = document.getElementById('game');
const ui = {
  score: document.getElementById('score'),
  coins: document.getElementById('coins'),
  distance: document.getElementById('distance'),
  chaseFill: document.getElementById('chaseFill'),
  chaseText: document.getElementById('chaseText'),
  startScreen: document.getElementById('startScreen'),
  gameOverScreen: document.getElementById('gameOverScreen'),
  pauseScreen: document.getElementById('pauseScreen'),
  controlsScreen: document.getElementById('controlsScreen'),
  startBtn: document.getElementById('startBtn'),
  restartBtn: document.getElementById('restartBtn'),
  gameOverHomeBtn: document.getElementById('gameOverHomeBtn'),
  pauseBtn: document.getElementById('pauseBtn'),
  resumeBtn: document.getElementById('resumeBtn'),
  pauseRestartBtn: document.getElementById('pauseRestartBtn'),
  pauseHomeBtn: document.getElementById('pauseHomeBtn'),
  controlsBtn: document.getElementById('controlsBtn'),
  controlsCloseBtn: document.getElementById('controlsCloseBtn'),
  finalScore: document.getElementById('finalScore'),
  finalCoins: document.getElementById('finalCoins'),
  finalDistance: document.getElementById('finalDistance'),
  gameOverReason: document.getElementById('gameOverReason'),
  toast: document.getElementById('toast'),
};

const LANES = [-2.2, 0, 2.2];
const LANE_SWITCH_SPEED = 14;
const GRAVITY = -42;
const JUMP_VELOCITY = 15.5;
const SLIDE_DURATION = 0.7;
const BASE_SPEED = 14;
const MAX_SPEED = 34;
const TRACK_SEGMENT_LENGTH = 24;
const SEGMENT_COUNT = 14;
const MAX_CHASE = 100;

const state = {
  mode: 'home', // home | intro | playing | paused | gameover
  score: 0,
  coins: 0,
  distance: 0,
  speed: BASE_SPEED,
  chase: 72,
  lane: 1,
  targetX: LANES[1],
  y: 0,
  vy: 0,
  jumping: false,
  sliding: false,
  slideTimer: 0,
  spawnZ: -40,
  elapsed: 0,
  invulnerable: 0,
  hitCooldown: 0,
  introTimer: 0,
  introPhase: 0,
};

const clock = new THREE.Clock();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7ec8ff);
scene.fog = new THREE.Fog(0x7ec8ff, 35, 140);

const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(0, 5.2, 8.5);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const hemi = new THREE.HemisphereLight(0xdff3ff, 0x6b7b5a, 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 1.35);
sun.position.set(8, 18, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -20;
sun.shadow.camera.right = 20;
sun.shadow.camera.top = 20;
sun.shadow.camera.bottom = -20;
sun.shadow.camera.far = 80;
scene.add(sun);
scene.add(sun.target);

const world = new THREE.Group();
scene.add(world);

const groundMat = new THREE.MeshLambertMaterial({ color: 0x786d5f });
const roadMat = new THREE.MeshLambertMaterial({ color: 0x3a3f48 });
const shoulderMat = new THREE.MeshLambertMaterial({ color: 0x8f8778 });
const markingMat = new THREE.MeshBasicMaterial({ color: 0xf2f2f2 });
const grassMat = new THREE.MeshLambertMaterial({ color: 0x6d8f52 });
const buildingMats = [0xc9d6df, 0xf4d8a8, 0xb7c4b0, 0xe8c1c5, 0xbfc9f2, 0xf2e6c9].map(c => new THREE.MeshLambertMaterial({ color: c }));
const accentMats = {
  yellow: new THREE.MeshLambertMaterial({ color: 0xf4c430 }),
  black: new THREE.MeshLambertMaterial({ color: 0x22252b }),
  red: new THREE.MeshLambertMaterial({ color: 0xd64545 }),
  blue: new THREE.MeshLambertMaterial({ color: 0x3f6fd8 }),
  green: new THREE.MeshLambertMaterial({ color: 0x3f8f5b }),
  skin: new THREE.MeshLambertMaterial({ color: 0xc98b61 }),
  khaki: new THREE.MeshLambertMaterial({ color: 0xb8894a }),
  darkKhaki: new THREE.MeshLambertMaterial({ color: 0x8b6532 }),
  white: new THREE.MeshLambertMaterial({ color: 0xf3f3f3 }),
  orange: new THREE.MeshLambertMaterial({ color: 0xff8a3d }),
  coin: new THREE.MeshStandardMaterial({ color: 0xffcc2f, emissive: 0x332200, metalness: 0.7, roughness: 0.25 }),
};

const player = createPlayer();
player.position.set(LANES[1], 0, 2.5);
scene.add(player);

const cop = createCop();
cop.position.set(LANES[1], 0, 7.2);
scene.add(cop);

const homeScene = new THREE.Group();
scene.add(homeScene);
let homeBuilt = false;
let audioCtx = null;

function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}

function playWhistle(type = 'player') {
  ensureAudio();
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const seq = type === 'cop' ? [880, 1174, 988, 1318] : [660, 784, 880];
  seq.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.12);
    gain.gain.setValueAtTime(0.0001, now + i * 0.12);
    gain.gain.exponentialRampToValueAtTime(type === 'cop' ? 0.08 : 0.04, now + i * 0.12 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.11);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(now + i * 0.12);
    osc.stop(now + i * 0.12 + 0.12);
  });
}

function buildHomeScene() {
  if (homeBuilt) return;
  homeBuilt = true;
  const road = box(20, 0.2, 16, roadMat);
  road.position.set(0, -0.22, 0);
  road.receiveShadow = true;
  homeScene.add(road);
  const ground = box(30, 0.4, 20, groundMat);
  ground.position.set(0, -0.45, 0);
  ground.receiveShadow = true;
  homeScene.add(ground);
  const wall = box(8, 2.8, 0.5, new THREE.MeshLambertMaterial({ color: 0xb9a27d }));
  wall.position.set(0, 1.15, -1.8);
  homeScene.add(wall);
  const wallTrim = box(8.2, 0.2, 0.6, new THREE.MeshLambertMaterial({ color: 0x8f7a58 }));
  wallTrim.position.set(0, 2.55, -1.8);
  homeScene.add(wallTrim);
  const sign = box(1.4, 0.7, 0.08, accentMats.blue);
  sign.position.set(2.2, 1.9, -1.52);
  homeScene.add(sign);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: 0x6fa8dc, transparent: true, opacity: 0.45 }));
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0.35, -0.1, -0.65);
  homeScene.add(puddle);
  const pole = cyl(0.06, 0.06, 3, 8, accentMats.black);
  pole.position.set(-3.8, 1.25, -0.8);
  const board = box(1.1, 0.5, 0.08, accentMats.yellow);
  board.position.set(-3.8, 2.85, -0.8);
  homeScene.add(pole, board);
}

function setHomePose() {
  buildHomeScene();
  homeScene.visible = true;
  world.visible = false;
  ui.chaseMeterWrap = ui.chaseMeterWrap || document.getElementById('chaseMeterWrap');
  document.getElementById('chaseMeterWrap').style.display = 'none';
  document.getElementById('hud').style.display = 'none';
  player.visible = true;
  cop.visible = true;
  player.position.set(0, 0, -0.2);
  player.rotation.set(0, Math.PI, 0);
  player.scale.set(1, 1, 1);
  cop.position.set(6, 0, 2.8);
  cop.rotation.set(0, -Math.PI / 2, 0);
  const p = player.userData.parts;
  p.torso.rotation.x = 0.25;
  p.legL.rotation.x = 0.05;
  p.legR.rotation.x = -0.15;
  p.armL.rotation.x = -0.2;
  p.armR.rotation.x = -0.2;
  const c = cop.userData.parts;
  c.legL.rotation.x = 0; c.legR.rotation.x = 0; c.armL.rotation.x = 0; c.armR.rotation.x = 0;
}

function setPlayPose() {
  homeScene.visible = false;
  world.visible = true;
  document.getElementById('chaseMeterWrap').style.display = '';
  document.getElementById('hud').style.display = '';
  player.rotation.set(0, 0, 0);
  cop.rotation.set(0, 0, 0);
  const p = player.userData.parts;
  p.torso.rotation.x = 0;
}

const segments = [];
const obstacles = [];
const coins = [];
const scenery = [];

function rand(min, max) { return Math.random() * (max - min) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function box(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, seg, mat) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function createPlayer() {
  const g = new THREE.Group();
  const torso = box(0.9, 1.1, 0.5, new THREE.MeshLambertMaterial({ color: 0x2f6df6 }));
  torso.position.y = 1.55;
  const legs = box(0.75, 0.9, 0.45, new THREE.MeshLambertMaterial({ color: 0x24314f }));
  legs.position.y = 0.65;
  const head = box(0.55, 0.55, 0.55, accentMats.skin);
  head.position.y = 2.35;
  const hair = box(0.58, 0.2, 0.58, accentMats.black);
  hair.position.y = 2.68;
  const backpack = box(0.45, 0.55, 0.25, accentMats.orange);
  backpack.position.set(0, 1.55, -0.35);
  const armL = box(0.18, 0.75, 0.18, accentMats.skin);
  armL.position.set(-0.58, 1.55, 0);
  const armR = armL.clone();
  armR.position.x = 0.58;
  const legL = box(0.22, 0.8, 0.22, new THREE.MeshLambertMaterial({ color: 0x24314f }));
  legL.position.set(-0.2, 0.2, 0);
  const legR = legL.clone();
  legR.position.x = 0.2;
  const shoeL = box(0.26, 0.16, 0.38, accentMats.white);
  shoeL.position.set(-0.2, -0.18, 0.06);
  const shoeR = shoeL.clone();
  shoeR.position.x = 0.2;
  g.add(torso, legs, head, hair, backpack, armL, armR, legL, legR, shoeL, shoeR);
  g.userData.parts = { armL, armR, legL, legR, torso, head };
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}

function createCop() {
  const g = new THREE.Group();
  const torso = box(0.95, 1.15, 0.55, accentMats.khaki);
  torso.position.y = 1.55;
  const legs = box(0.8, 0.9, 0.48, accentMats.darkKhaki);
  legs.position.y = 0.65;
  const head = box(0.55, 0.55, 0.55, accentMats.skin);
  head.position.y = 2.35;
  const capBrim = box(0.72, 0.08, 0.72, accentMats.darkKhaki);
  capBrim.position.y = 2.67;
  const capTop = box(0.5, 0.22, 0.5, accentMats.darkKhaki);
  capTop.position.y = 2.8;
  const badge = box(0.12, 0.12, 0.02, accentMats.yellow);
  badge.position.set(0, 1.72, 0.29);
  const armL = box(0.18, 0.75, 0.18, accentMats.skin);
  armL.position.set(-0.58, 1.55, 0);
  const armR = armL.clone();
  armR.position.x = 0.58;
  const whistle = cyl(0.06, 0.06, 0.12, 10, accentMats.white);
  whistle.rotation.z = Math.PI / 2;
  whistle.position.set(0.72, 1.85, 0.2);
  const legL = box(0.22, 0.8, 0.22, accentMats.darkKhaki);
  legL.position.set(-0.2, 0.2, 0);
  const legR = legL.clone();
  legR.position.x = 0.2;
  g.add(torso, legs, head, capBrim, capTop, badge, armL, armR, whistle, legL, legR);
  g.userData.parts = { armL, armR, legL, legR };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function createRoadSegment(z) {
  const g = new THREE.Group();
  g.position.z = z;
  const ground = box(44, 0.4, TRACK_SEGMENT_LENGTH, groundMat);
  ground.position.y = -0.45;
  ground.receiveShadow = true;
  g.add(ground);
  const road = box(9.2, 0.2, TRACK_SEGMENT_LENGTH, roadMat);
  road.position.y = -0.22;
  road.receiveShadow = true;
  g.add(road);
  const shoulderL = box(0.8, 0.26, TRACK_SEGMENT_LENGTH, shoulderMat);
  shoulderL.position.set(-5, -0.2, 0);
  const shoulderR = shoulderL.clone(); shoulderR.position.x = 5;
  g.add(shoulderL, shoulderR);

  for (let i = -4; i < 4; i++) {
    for (const x of [-1.1, 1.1]) {
      const dash = box(0.18, 0.03, 1.8, markingMat);
      dash.position.set(x, -0.11, i * 3);
      g.add(dash);
    }
  }
  // side grass strips
  const grassL = box(10, 0.22, TRACK_SEGMENT_LENGTH, grassMat);
  grassL.position.set(-14.5, -0.3, 0);
  const grassR = grassL.clone(); grassR.position.x = 14.5;
  g.add(grassL, grassR);

  addBuildings(g);
  return g;
}

function addBuildings(segment) {
  for (const side of [-1, 1]) {
    const count = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i++) {
      const h = rand(3, 9);
      const w = rand(2.2, 4.2);
      const d = rand(2.2, 4.5);
      const b = box(w, h, d, pick(buildingMats));
      const x = side * rand(8.5, 15);
      const z = rand(-TRACK_SEGMENT_LENGTH / 2 + 1.5, TRACK_SEGMENT_LENGTH / 2 - 1.5);
      b.position.set(x, h / 2 - 0.25, z);
      segment.add(b);
      // windows
      const winRows = Math.floor(h / 1.2);
      for (let r = 0; r < winRows; r++) {
        if (Math.random() < 0.45) continue;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.35), new THREE.MeshBasicMaterial({ color: Math.random() < 0.3 ? 0xfff2a8 : 0x7ea4c7 }));
        win.position.set(x + (side > 0 ? -w / 2 - 0.01 : w / 2 + 0.01), 0.4 + r * 1.1, z + rand(-d * 0.25, d * 0.25));
        win.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        segment.add(win);
      }
      if (Math.random() < 0.18) addStreetProp(segment, side, z);
    }
  }
}

function addStreetProp(segment, side, z) {
  if (Math.random() < 0.5) {
    const pole = cyl(0.07, 0.07, 3.2, 8, accentMats.black);
    pole.position.set(side * 6.2, 1.35, z);
    const board = box(1.3, 0.6, 0.1, pick([accentMats.red, accentMats.blue, accentMats.green, accentMats.yellow]));
    board.position.set(side * 6.2, 3.05, z);
    segment.add(pole, board);
  } else {
    const trunk = cyl(0.12, 0.16, 1.1, 8, new THREE.MeshLambertMaterial({ color: 0x7a5230 }));
    trunk.position.set(side * 6.8, 0.3, z);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 10), new THREE.MeshLambertMaterial({ color: 0x4f8a3d }));
    crown.position.set(side * 6.8, 1.25, z);
    crown.castShadow = true;
    segment.add(trunk, crown);
  }
}

function makeObstacle(type) {
  const g = new THREE.Group();
  g.userData.type = type;
  if (type === 'cow') {
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xf3efe6 });
    const spotMat = new THREE.MeshLambertMaterial({ color: 0x5a4636 });
    const body = box(1.5, 1.0, 2.3, bodyMat);
    body.position.y = 0.95;
    const hump = box(0.55, 0.25, 0.5, bodyMat);
    hump.position.set(0, 1.55, -0.25);
    const head = box(0.7, 0.65, 0.8, bodyMat);
    head.position.set(0, 1.25, -1.35);
    const snout = box(0.55, 0.35, 0.25, new THREE.MeshLambertMaterial({ color: 0xd8b7a0 }));
    snout.position.set(0, 1.1, -1.75);
    const hornL = cyl(0.03, 0.05, 0.28, 8, new THREE.MeshLambertMaterial({ color: 0xd9d2c0 }));
    hornL.position.set(-0.22, 1.65, -1.25); hornL.rotation.z = 0.35;
    const hornR = hornL.clone(); hornR.position.x = 0.22; hornR.rotation.z = -0.35;
    const earL = box(0.22, 0.1, 0.12, bodyMat); earL.position.set(-0.45, 1.32, -1.25); earL.rotation.z = -0.3;
    const earR = earL.clone(); earR.position.x = 0.45; earR.rotation.z = 0.3;
    const legGeo = new THREE.BoxGeometry(0.18, 0.75, 0.18);
    for (const [x, z] of [[-0.45, 0.75], [0.45, 0.75], [-0.45, -0.75], [0.45, -0.75]]) {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(x, 0.38, z);
      leg.castShadow = true;
      g.add(leg);
    }
    const spot1 = box(0.45, 0.35, 0.05, spotMat); spot1.position.set(0.35, 1.0, 0.6);
    const spot2 = box(0.35, 0.3, 0.05, spotMat); spot2.position.set(-0.4, 0.85, -0.4);
    const tail = cyl(0.03, 0.03, 0.7, 6, bodyMat); tail.position.set(0, 1.0, 1.25); tail.rotation.x = 0.6;
    g.add(body, hump, head, snout, hornL, hornR, earL, earR, spot1, spot2, tail);
    // Cow requires ducking/sliding: collision box sits high so standing hits but sliding clears.
    g.userData.bounds = { w: 1.6, h: 0.95, d: 2.4, y: 1.55, requiresSlide: true };
  } else if (type === 'auto') {
    const body = box(1.8, 0.95, 2.3, accentMats.yellow);
    body.position.y = 0.78;
    const cabin = box(1.45, 0.75, 1.25, accentMats.black);
    cabin.position.set(0, 1.45, -0.05);
    const front = box(1.2, 0.45, 0.35, accentMats.yellow);
    front.position.set(0, 0.65, -1.15);
    const windshield = box(1.2, 0.45, 0.08, new THREE.MeshLambertMaterial({ color: 0xaed7ff }));
    windshield.position.set(0, 1.45, -0.72);
    const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 12);
    for (const [x, z] of [[-0.78, 0.8], [0.78, 0.8], [0, -0.95]]) {
      const w = new THREE.Mesh(wheelGeo, accentMats.black);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.3, z);
      g.add(w);
    }
    g.add(body, cabin, front, windshield);
    g.userData.bounds = { w: 1.8, h: 1.7, d: 2.3, y: 0.85 };
  } else { // Indian car
    const colors = [0xe84b4b, 0x2f6fd6, 0xf5f5f5, 0x3e9c5b];
    const paint = new THREE.MeshLambertMaterial({ color: pick(colors) });
    const body = box(1.9, 0.75, 3.2, paint);
    body.position.y = 0.72;
    const top = box(1.45, 0.65, 1.5, paint);
    top.position.set(0, 1.32, -0.1);
    const windowMat = new THREE.MeshLambertMaterial({ color: 0x9fd0ff });
    const frontWin = box(1.25, 0.45, 0.08, windowMat); frontWin.position.set(0, 1.32, -0.88);
    const rearWin = box(1.25, 0.4, 0.08, windowMat); rearWin.position.set(0, 1.3, 0.68);
    const bumperF = box(1.7, 0.2, 0.18, accentMats.black); bumperF.position.set(0, 0.35, -1.6);
    const bumperR = bumperF.clone(); bumperR.position.z = 1.6;
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff2a6 });
    const hlL = box(0.25, 0.12, 0.05, lightMat); hlL.position.set(-0.55, 0.62, -1.63);
    const hlR = hlL.clone(); hlR.position.x = 0.55;
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
    for (const [x, z] of [[-0.85, 1.05], [0.85, 1.05], [-0.85, -1.05], [0.85, -1.05]]) {
      const w = new THREE.Mesh(wheelGeo, accentMats.black);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.32, z);
      g.add(w);
    }
    g.add(body, top, frontWin, rearWin, bumperF, bumperR, hlL, hlR);
    g.userData.bounds = { w: 1.9, h: 1.5, d: 3.2, y: 0.75 };
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

function makeCoin() {
  const g = new THREE.Group();
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 20), accentMats.coin);
  coin.rotation.x = Math.PI / 2;
  coin.castShadow = true;
  g.add(coin);
  g.userData.bounds = { w: 0.7, h: 0.7, d: 0.7, y: 1.0 };
  g.userData.bob = Math.random() * Math.PI * 2;
  return g;
}

function initTrack() {
  for (let i = 0; i < SEGMENT_COUNT; i++) {
    const z = -i * TRACK_SEGMENT_LENGTH;
    const seg = createRoadSegment(z);
    world.add(seg);
    segments.push(seg);
  }
  state.spawnZ = -(SEGMENT_COUNT - 2) * TRACK_SEGMENT_LENGTH;
  for (let i = 0; i < 18; i++) spawnRow(state.spawnZ - i * 8);
}

function clearObjects(arr) {
  while (arr.length) {
    const o = arr.pop();
    world.remove(o);
  }
}

function resetGame() {
  clearObjects(obstacles);
  clearObjects(coins);
  clearObjects(scenery);
  clearObjects(segments);
  state.score = 0;
  state.coins = 0;
  state.distance = 0;
  state.speed = BASE_SPEED;
  state.chase = 72;
  state.lane = 1;
  state.targetX = LANES[1];
  state.y = 0;
  state.vy = 0;
  state.jumping = false;
  state.sliding = false;
  state.slideTimer = 0;
  state.elapsed = 0;
  state.invulnerable = 0;
  state.hitCooldown = 0;
  state.spawnZ = -40;
  player.position.set(LANES[1], 0, 2.5);
  player.rotation.set(0, 0, 0);
  player.scale.set(1, 1, 1);
  cop.position.set(LANES[1], 0, 7.2);
  cop.rotation.set(0, 0, 0);
  setPlayPose();
  initTrack();
  updateHUD();
}

function spawnRow(z) {
  // Place obstacles/coins on lanes at given world z
  const lanePattern = [0,1,2].map(() => Math.random());
  let obstacleCount = Math.random() < 0.78 ? 1 : 2;
  if (state.distance < 120) obstacleCount = Math.random() < 0.55 ? 1 : 0;
  const lanesShuffled = [0,1,2].sort(() => Math.random() - 0.5);
  const blocked = new Set();

  for (let i = 0; i < obstacleCount; i++) {
    const lane = lanesShuffled[i];
    blocked.add(lane);
    const types = ['cow', 'auto', 'car'];
    const type = pick(types);
    const obs = makeObstacle(type);
    obs.position.set(LANES[lane], 0, z);
    obs.userData.lane = lane;
    world.add(obs);
    obstacles.push(obs);
  }

  // coins in free lanes
  for (let lane = 0; lane < 3; lane++) {
    if (blocked.has(lane)) continue;
    if (Math.random() < 0.55) {
      const count = 1 + Math.floor(Math.random() * 3);
      for (let c = 0; c < count; c++) {
        const coin = makeCoin();
        coin.position.set(LANES[lane], 0, z - c * 1.6);
        coin.userData.lane = lane;
        world.add(coin);
        coins.push(coin);
      }
    }
  }
}

function showToast(text, ms = 1400) {
  ui.toast.textContent = text;
  ui.toast.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => ui.toast.classList.remove('show'), ms);
}

function beginRun() {
  resetGame();
  state.mode = 'playing';
  ui.startScreen.classList.remove('show');
  ui.gameOverScreen.classList.remove('show');
  ui.pauseScreen.classList.remove('show');
  showToast('Whistle! The cop spotted you - run!');
}

function goHome() {
  resetGame();
  setHomePose();
  state.mode = 'home';
  ui.startScreen.classList.add('show');
  ui.pauseScreen.classList.remove('show');
  ui.gameOverScreen.classList.remove('show');
  ui.controlsScreen.classList.remove('show');
}

function startIntro() {
  if (state.mode !== 'home') return;
  ensureAudio();
  state.mode = 'intro';
  state.introTimer = 0;
  state.introPhase = 0;
  ui.startScreen.classList.remove('show');
  showToast('The cop noticed...', 1200);
}

function pauseGame() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  ui.pauseScreen.classList.add('show');
}

function resumeGame() {
  if (state.mode !== 'paused') return;
  state.mode = 'playing';
  ui.pauseScreen.classList.remove('show');
  clock.getDelta(); // avoid large dt spike after pause
}

function togglePause() {
  if (state.mode === 'playing') pauseGame();
  else if (state.mode === 'paused') resumeGame();
}

function gameOver(reason) {
  state.mode = 'gameover';
  ui.pauseScreen.classList.remove('show');
  ui.finalScore.textContent = Math.floor(state.score).toString();
  ui.finalCoins.textContent = state.coins.toString();
  ui.finalDistance.textContent = Math.floor(state.distance) + ' m';
  ui.gameOverReason.textContent = reason;
  ui.gameOverScreen.classList.add('show');
}

function updateHUD() {
  ui.score.textContent = Math.floor(state.score).toString();
  ui.coins.textContent = state.coins.toString();
  ui.distance.textContent = Math.floor(state.distance) + ' m';
  ui.chaseFill.style.width = clamp(state.chase, 0, 100) + '%';
  ui.chaseText.textContent = state.chase > 65 ? 'Safe' : state.chase > 35 ? 'Close!' : 'Danger!';
  ui.chaseFill.style.filter = state.chase < 35 ? 'saturate(1.4)' : 'none';
}

function moveLane(dir) {
  if (state.mode !== 'playing') return;
  state.lane = clamp(state.lane + dir, 0, 2);
  state.targetX = LANES[state.lane];
}
function jump() {
  if (state.mode !== 'playing') return;
  if (!state.jumping && !state.sliding) {
    state.vy = JUMP_VELOCITY;
    state.jumping = true;
  }
}
function slide() {
  if (state.mode !== 'playing') return;
  if (state.jumping) {
    state.vy = -24; // fast fall
    return;
  }
  if (!state.sliding) {
    state.sliding = true;
    state.slideTimer = SLIDE_DURATION;
  }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','a','d','w','s','A','D','W','S'].includes(e.key)) e.preventDefault();
  if (e.key === 'Escape') { e.preventDefault(); togglePause(); return; }
  if (state.mode === 'home' && (e.key === 'Enter' || e.key === ' ')) { startIntro(); return; }
  if (state.mode === 'gameover' && (e.key === 'Enter' || e.key === ' ')) { beginRun(); return; }
  if (state.mode === 'paused' || state.mode === 'intro' || state.mode === 'home') return;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') moveLane(-1);
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') moveLane(1);
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') jump();
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') slide();
});

ui.startBtn.addEventListener('click', startIntro);
ui.restartBtn.addEventListener('click', beginRun);
ui.gameOverHomeBtn.addEventListener('click', goHome);
ui.pauseBtn.addEventListener('click', pauseGame);
ui.resumeBtn.addEventListener('click', resumeGame);
ui.pauseRestartBtn.addEventListener('click', beginRun);
ui.pauseHomeBtn.addEventListener('click', goHome);
ui.controlsBtn.addEventListener('click', () => { ui.controlsScreen.classList.add('show'); });
ui.controlsCloseBtn.addEventListener('click', () => { ui.controlsScreen.classList.remove('show'); });

// Touch swipe controls
let touchStart = null;
window.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  touchStart = { x: t.clientX, y: t.clientY, time: Date.now() };
}, { passive: true });
window.addEventListener('touchend', (e) => {
  if (!touchStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  const adx = Math.abs(dx), ady = Math.abs(dy);
  if (Math.max(adx, ady) < 24) return;
  if (adx > ady) moveLane(dx > 0 ? 1 : -1);
  else dy < 0 ? jump() : slide();
  touchStart = null;
}, { passive: true });

function playerBounds() {
  const h = state.sliding ? 1.0 : 2.2;
  const y = state.y + h / 2;
  return { x: player.position.x, y, z: player.position.z, w: 0.8, h, d: 0.8 };
}
function intersects(a, b) {
  return Math.abs(a.x - b.x) * 2 < (a.w + b.w) &&
         Math.abs(a.y - b.y) * 2 < (a.h + b.h) &&
         Math.abs(a.z - b.z) * 2 < (a.d + b.d);
}

function animatePlayer(dt, t) {
  // lane movement
  player.position.x += (state.targetX - player.position.x) * Math.min(1, LANE_SWITCH_SPEED * dt);
  // jump/slide
  if (state.jumping) {
    state.vy += GRAVITY * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) { state.y = 0; state.vy = 0; state.jumping = false; }
  }
  if (state.sliding) {
    state.slideTimer -= dt;
    if (state.slideTimer <= 0) { state.sliding = false; state.slideTimer = 0; }
  }
  const targetScaleY = state.sliding ? 0.55 : 1;
  player.scale.y += (targetScaleY - player.scale.y) * Math.min(1, 12 * dt);
  player.position.y = state.y;

  const parts = player.userData.parts;
  const run = state.jumping ? 0.4 : 1;
  const swing = Math.sin(t * 12) * 0.7 * run;
  parts.legL.rotation.x = swing;
  parts.legR.rotation.x = -swing;
  parts.armL.rotation.x = -swing * 0.8;
  parts.armR.rotation.x = swing * 0.8;
  parts.torso.rotation.z = (state.targetX - player.position.x) * -0.03;
  if (state.sliding) {
    parts.torso.rotation.x = -0.45;
  } else {
    parts.torso.rotation.x += (0 - parts.torso.rotation.x) * Math.min(1, 10 * dt);
  }
}

function animateCop(dt, t) {
  const targetZ = player.position.z + 3.2 + (state.chase / MAX_CHASE) * 6.5;
  cop.position.z += (targetZ - cop.position.z) * Math.min(1, 4 * dt);
  cop.position.x += (player.position.x - cop.position.x) * Math.min(1, 3.5 * dt);
  const parts = cop.userData.parts;
  const swing = Math.sin(t * 11) * 0.6;
  parts.legL.rotation.x = swing;
  parts.legR.rotation.x = -swing;
  parts.armL.rotation.x = -swing * 0.7;
  parts.armR.rotation.x = swing * 0.7 + Math.sin(t * 6) * 0.2;
  cop.position.y = 0;
}

function recycleWorld() {
  // move segments forward relative to player by moving world objects? easier: move world toward camera and keep player near z=2.5
  // We'll move everything in world +Z by speed*dt, and also advance logical distance.
}

function update(dt) {
  if (state.mode !== 'playing') return;
  state.elapsed += dt;
  state.speed = Math.min(MAX_SPEED, BASE_SPEED + state.distance * 0.012);
  const move = state.speed * dt;
  state.distance += move;
  state.score += move * 2;
  state.chase = clamp(state.chase - dt * 1.8 + (state.speed - BASE_SPEED) * 0.002, 0, MAX_CHASE);
  state.invulnerable = Math.max(0, state.invulnerable - dt);
  state.hitCooldown = Math.max(0, state.hitCooldown - dt);

  // move world objects toward player (+z)
  for (const arr of [segments, obstacles, coins, scenery]) {
    for (const obj of arr) obj.position.z += move;
  }

  // recycle segments
  for (const seg of segments) {
    if (seg.position.z > TRACK_SEGMENT_LENGTH * 2) {
      // find min z
      let minZ = Infinity;
      for (const s of segments) minZ = Math.min(minZ, s.position.z);
      seg.position.z = minZ - TRACK_SEGMENT_LENGTH;
      // clear old children buildings? keep static; spawn new obstacles/coins at this new far position
      spawnRow(seg.position.z + rand(-6, 6));
    }
  }

  // coins
  const pb = playerBounds();
  for (let i = coins.length - 1; i >= 0; i--) {
    const c = coins[i];
    c.rotation.y += dt * 4;
    c.position.y = 1.0 + Math.sin(state.elapsed * 3 + c.userData.bob) * 0.12;
    const cb = { x: c.position.x, y: c.position.y, z: c.position.z, ...c.userData.bounds };
    if (intersects(pb, cb)) {
      world.remove(c);
      coins.splice(i, 1);
      state.coins += 1;
      state.score += 30;
      state.chase = clamp(state.chase + 1.5, 0, MAX_CHASE);
      continue;
    }
    if (c.position.z > 14) { world.remove(c); coins.splice(i, 1); }
  }

  // obstacles
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    const b = o.userData.bounds;
    const ob = { x: o.position.x, y: b.y, z: o.position.z, w: b.w, h: b.h, d: b.d };
    if (state.hitCooldown <= 0 && intersects(pb, ob)) {
      const mustSlide = b.requiresSlide;
      const avoided = mustSlide && state.sliding;
      if (!avoided) {
        state.hitCooldown = 0.8;
        state.invulnerable = 1.0;
        state.chase -= 22;
        state.speed = Math.max(BASE_SPEED, state.speed * 0.72);
        if (o.userData.type === 'cow') showToast('Duck under cows! Slide next time.');
        else if (o.userData.type === 'auto') showToast('Auto rickshaw hit! The cop is closer!');
        else showToast('Car hit! The cop is closer!');
        if (state.chase <= 0) { updateHUD(); gameOver('Caught by the Mumbai cop!'); return; }
      }
    }
    if (o.position.z > 14) { world.remove(o); obstacles.splice(i, 1); }
  }

  if (state.chase <= 0) { gameOver('Caught by the Mumbai cop!'); return; }
  updateHUD();
}

function updateCamera(dt) {
  let camTarget, look;
  if (state.mode === 'home' || state.mode === 'intro') {
    camTarget = new THREE.Vector3(-2.8, 2.2, 6.2);
    look = new THREE.Vector3(0.6, 1.2, 0.5);
  } else {
    camTarget = new THREE.Vector3(player.position.x * 0.35, 4.8 + state.y * 0.25, 8.8);
    look = new THREE.Vector3(player.position.x * 0.45, 1.4 + state.y * 0.2, -8);
  }
  camera.position.lerp(camTarget, 1 - Math.pow(0.001, dt));
  camera.lookAt(look);
  sun.position.set(player.position.x + 8, 18, 10);
  sun.target.position.set(player.position.x, 0, -10);
  sun.target.updateMatrixWorld();
}

function animateHome(dt, t) {
  setHomePose();
  // casual pee/whistle idle: small body bob, head tilt, occasional whistle tone handled by timer
  player.position.y = Math.sin(t * 1.8) * 0.02;
  const p = player.userData.parts;
  p.torso.rotation.x = 0.22 + Math.sin(t * 1.4) * 0.03;
  p.head.rotation.y = Math.sin(t * 0.8) * 0.15;
  p.armL.rotation.x = -0.15;
  p.armR.rotation.x = -0.15;
  cop.position.x = 6 + Math.sin(t * 0.5) * 0.2;
  cop.position.z = 2.8;
  const c = cop.userData.parts;
  c.legL.rotation.x = 0; c.legR.rotation.x = 0;
  c.armR.rotation.x = Math.sin(t * 1.2) * 0.05;
}

function animateIntro(dt, t) {
  setHomePose();
  state.introTimer += dt;
  const p = player.userData.parts;
  const c = cop.userData.parts;
  // Phase 0: cop spots player and whistles
  if (state.introPhase === 0) {
    cop.position.x += (3.2 - cop.position.x) * Math.min(1, dt * 2.5);
    cop.rotation.y = -Math.PI / 2;
    c.armR.rotation.x = -0.8 + Math.sin(t * 10) * 0.2;
    player.position.y = Math.sin(t * 2) * 0.02;
    if (state.introTimer > 0.2 && !state._introWhistled) { playWhistle('cop'); state._introWhistled = true; }
    if (state.introTimer > 1.2) { state.introPhase = 1; state.introTimer = 0; showToast('Run!', 900); }
  } else if (state.introPhase === 1) {
    // player turns and starts running off
    player.rotation.y += (0 - player.rotation.y) * Math.min(1, dt * 6);
    p.torso.rotation.x += (0 - p.torso.rotation.x) * Math.min(1, dt * 6);
    player.position.z += dt * 7;
    player.position.x += (LANES[1] - player.position.x) * Math.min(1, dt * 3);
    const swing = Math.sin(t * 14) * 0.8;
    p.legL.rotation.x = swing; p.legR.rotation.x = -swing;
    p.armL.rotation.x = -swing; p.armR.rotation.x = swing;
    cop.position.x += (1.8 - cop.position.x) * Math.min(1, dt * 3);
    cop.position.z += dt * 6.5;
    const cs = Math.sin(t * 13) * 0.7;
    c.legL.rotation.x = cs; c.legR.rotation.x = -cs; c.armL.rotation.x = -cs; c.armR.rotation.x = cs;
    if (state.introTimer > 1.0) {
      state._introWhistled = false;
      beginRun();
    }
  }
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (state.mode === 'playing') {
    animatePlayer(dt, t);
    animateCop(dt, t);
    update(dt);
  } else if (state.mode === 'paused') {
    // keep camera stable while paused
  } else if (state.mode === 'home') {
    animateHome(dt, t);
  } else if (state.mode === 'intro') {
    animateIntro(dt, t);
  } else {
    // idle animation
    player.position.y = Math.sin(t * 2) * 0.03;
    cop.position.y = 0;
    const cp = cop.userData.parts;
    cp.armR.rotation.x = Math.sin(t * 4) * 0.3;
  }
  updateCamera(dt);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

resetGame();
setHomePose();
state.mode = 'home';
ui.startScreen.classList.add('show');
ui.pauseScreen.classList.remove('show');
ui.gameOverScreen.classList.remove('show');
updateHUD();
frame();
