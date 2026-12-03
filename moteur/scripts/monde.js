/* Monde 3D « en blocs » (style ville low-poly) pour contes narrés à la 1re personne.
   render(t) : place la caméra, l'heure du jour, les personnages du beat, puis rend.
   Sous-titres : un mot à la fois, mots-clés en vert (marqués *ainsi* dans "say"). */
'use strict';
const T = window.THREE;
const W = 720, H = 1280;
let STORY = null, TL = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
function rnd(s) { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/* ---------- rendu ---------- */
const R = new T.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H, false); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = T.SRGBColorSpace;
const SC = new T.Scene();
const CAM = new T.PerspectiveCamera(55, W / H, 0.1, 2000);
const hemi = new T.HemisphereLight('#ffffff', '#5a7a3a', 1.2); SC.add(hemi);
const sun = new T.DirectionalLight('#fff4e0', 2.2); sun.position.set(-60, 120, 80); SC.add(sun);
const lampLights = []; for (let i = 0; i < 6; i++) { const l = new T.PointLight('#ffcf7a', 0, 26, 1.6); SC.add(l); lampLights.push(l); }
const lanternLight = new T.PointLight('#ffd27a', 0, 140, 1.2); SC.add(lanternLight);
const fill = new T.DirectionalLight('#c8d4ff', 0); SC.add(fill); SC.add(fill.target);

/* ---------- textures canvas ---------- */
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
const MAT = {}; function M(color, o = {}) { const k = color + JSON.stringify(o); return MAT[k] || (MAT[k] = new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, o))); }
const BOX = new T.BoxGeometry(1, 1, 1);
function box(w, h, d, mat, x, y, z, parent) { const m = new T.Mesh(BOX, mat); m.scale.set(w, h, d); m.position.set(x, y, z); (parent || SC).add(m); return m; }

const stoneTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#d9dde2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9aa3ad'; g.lineWidth = 3;
  for (let i = 0; i < 70; i++) { const x = rnd(i) * w, y = rnd(i + 99) * h, r = 30 + rnd(i + 7) * 30; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + rnd(i + k); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.stroke(); }
}); stoneTex.wrapS = stoneTex.wrapT = T.RepeatWrapping;
const grassTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5fb84a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = rnd(i) > .5 ? '#58ad45' : '#67c152'; g.fillRect(rnd(i + 3) * w, rnd(i + 5) * h, 3, 6); } });
grassTex.wrapS = grassTex.wrapT = T.RepeatWrapping; grassTex.repeat.set(60, 60);
const woodTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#8b5a33'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6e4426'; g.lineWidth = 2; for (let y = 0; y < h; y += 7) { g.beginPath(); g.moveTo(0, y + Math.sin(y) * 2); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 3); g.stroke(); } });

/* ---------- ciel ---------- */
const SKY = {
  day: ['#2f74d6', '#9fd0ff', '#e8f6ff'], dusk: ['#3b2f7a', '#e9789a', '#ffc58f'], night: ['#03061a', '#0d1540', '#1d2a5e'], dawn: ['#6a8fd6', '#ffd0b0', '#fff0d8'],
};
const skyTex = {}; for (const k in SKY) skyTex[k] = canvasTex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, SKY[k][0]); gr.addColorStop(0.6, SKY[k][1]); gr.addColorStop(1, SKY[k][2]); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const skyGeo = new T.SphereGeometry(900, 32, 16); const skyMat = new T.MeshBasicMaterial({ map: skyTex.day, side: T.BackSide, fog: false }); const skyMesh = new T.Mesh(skyGeo, skyMat); SC.add(skyMesh);
const starPos = []; for (let i = 0; i < 1200; i++) { const a = rnd(i) * Math.PI * 2, b = rnd(i + 0.5) * 0.45 + 0.05; starPos.push(Math.cos(a) * Math.cos(b) * 800, Math.sin(b) * 800, Math.sin(a) * Math.cos(b) * 800); }
const stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(starPos, 3)), new T.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true }));
SC.add(stars);
SC.fog = new T.Fog('#cfe8ff', 120, 700);

/* ---------- monde ---------- */
const ground = new T.Mesh(new T.PlaneGeometry(2000, 2000), new T.MeshStandardMaterial({ map: grassTex, roughness: 1 })); ground.rotation.x = -Math.PI / 2; SC.add(ground);
function stoneStrip(w, d, x, z) { const tx = stoneTex.clone(); tx.needsUpdate = true; tx.repeat.set(w / 10, d / 10); const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: tx, roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); SC.add(m); }
const plaza = new T.Mesh(new T.CircleGeometry(20, 48), new T.MeshStandardMaterial({ map: (() => { const t = stoneTex.clone(); t.needsUpdate = true; t.repeat.set(4, 4); return t; })(), roughness: 0.95 })); plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.03; SC.add(plaza);
stoneStrip(11, 120, 0, 75); stoneStrip(240, 10, 0, 0);

const WALLS = ['#f4f1e8', '#ffd7e8', '#cfe6ff', '#fff3c4', '#d9f2d0', '#f7d9c4', '#e6dcff', '#ffffff'];
const ROOFS = ['#2f5fb5', '#c8423b', '#4a4a5a', '#7a4a2a', '#2f8f6a', '#b5492f'];
const roofGeo = (() => { const s = new T.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 0.55); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; })();
const winMat = new T.MeshStandardMaterial({ color: '#9fd8ff', roughness: 0.2, emissive: '#ffd27a', emissiveIntensity: 0 });
const HOUSES = [];
function house(x, z, face, seed, detail = true) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = face; SC.add(g);
  const w = 8 + rnd(seed) * 3, h = 5 + rnd(seed + 1) * 2, d = 7;
  box(w, h, d, M(WALLS[Math.floor(rnd(seed + 2) * WALLS.length)]), 0, h / 2, 0, g);
  const rf = new T.Mesh(roofGeo, M(ROOFS[Math.floor(rnd(seed + 3) * ROOFS.length)])); rf.scale.set(w + 1.2, 6, d + 1); rf.position.set(0, h, 0); g.add(rf);
  if (detail) {
    const wins = [];
    for (const wx of [-w / 3.2, w / 3.2]) { box(1.8, 1.8, 0.2, M('#ffffff'), wx, h * 0.55, d / 2 + 0.05, g); const wm = box(1.4, 1.4, 0.25, winMat.clone(), wx, h * 0.55, d / 2 + 0.08, g); wins.push(wm); }
    box(1.6, 2.8, 0.25, M('#7a4a2a'), 0, 1.4, d / 2 + 0.06, g);
    for (let i = -6; i <= 6; i++) box(0.25, 1.1, 0.12, M('#ffffff'), i * 0.75, 0.55, d / 2 + 3, g);
    box(9.5, 0.18, 0.12, M('#ffffff'), 0, 0.85, d / 2 + 3, g);
    HOUSES.push({ g, wins, seed });
  }
  return g;
}
for (let i = 0; i < 6; i++) { house(-15, 25 + i * 13, Math.PI / 2, i * 7 + 1); house(15, 25 + i * 13, -Math.PI / 2, i * 7 + 3); }
for (let i = 0; i < 8; i++) { const x = -110 + i * 30; if (Math.abs(x) < 24) continue; house(x, -14, 0, i * 11 + 50); house(x, 14, Math.PI, i * 11 + 70); }
for (let gx = -6; gx <= 6; gx++) for (let gz = 0; gz < 7; gz++) { if (Math.abs(gx) <= 1) continue; const x = gx * 26, z = 40 + gz * 26; if (Math.abs(x) < 40 && z < 110) continue; house(x + (rnd(gx * 9 + gz) - 0.5) * 6, z, (gx > 0 ? -1 : 1) * Math.PI / 2, gx * 31 + gz * 7 + 200, false); }

// tour de l'horloge (place)
const clockCanvas = document.createElement('canvas'); clockCanvas.width = clockCanvas.height = 256; const clockTex = new T.CanvasTexture(clockCanvas); clockTex.colorSpace = T.SRGBColorSpace;
let clockShown = -1;
function drawClock(hh, mm) { const k = hh * 60 + mm; if (k === clockShown) return; clockShown = k; const g = clockCanvas.getContext('2d'); g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = '#3a2a1a'; g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = 6; g.beginPath(); g.moveTo(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); g.lineTo(128 + Math.sin(a) * 115, 128 - Math.cos(a) * 115); g.stroke(); } const ah = ((hh % 12) + mm / 60) / 12 * Math.PI * 2, am = mm / 60 * Math.PI * 2; g.strokeStyle = '#111'; g.lineCap = 'round'; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(ah) * 60, 128 - Math.cos(ah) * 60); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(am) * 92, 128 - Math.cos(am) * 92); g.stroke(); clockTex.needsUpdate = true; }
drawClock(6, 0);
const tower = new T.Group(); SC.add(tower);
box(4, 14, 4, new T.MeshStandardMaterial({ map: woodTex, roughness: 0.9 }), 0, 7, 0, tower);
const roofT = new T.Mesh(new T.ConeGeometry(3.6, 4, 4), M('#6e4426')); roofT.position.y = 16; roofT.rotation.y = Math.PI / 4; tower.add(roofT);
const bell = new T.Mesh(new T.CylinderGeometry(0.6, 1.2, 1.6, 16, 1, true), M('#d4a531', { metalness: 0.6, roughness: 0.35, side: T.DoubleSide })); bell.position.y = 13.2; tower.add(bell);
for (const [rx, rz, ry] of [[0, 2.03, 0], [0, -2.03, Math.PI], [2.03, 0, Math.PI / 2], [-2.03, 0, -Math.PI / 2]]) { const f = new T.Mesh(new T.CircleGeometry(1.6, 40), new T.MeshStandardMaterial({ map: clockTex, roughness: 0.6 })); f.position.set(rx, 10.4, rz); f.rotation.y = ry; tower.add(f); }

// réverbères
const LAMPS = [];
const glassGeo = new T.BoxGeometry(0.9, 1.1, 0.9);
const glowTex = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,220,140,1)'); gr.addColorStop(0.3, 'rgba(255,190,90,0.5)'); gr.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
function lamp(x, z, special) {
  const g = new T.Group(); g.position.set(x, 0, z); SC.add(g);
  const pole = new T.Mesh(new T.CylinderGeometry(0.16, 0.22, 6, 10), M('#22252e', { metalness: 0.5, roughness: 0.5 })); pole.position.y = 3; g.add(pole);
  box(1.1, 0.15, 1.1, M('#22252e'), 0, 6.05, 0, g); box(1.3, 0.25, 1.3, M('#22252e'), 0, 7.25, 0, g);
  const gm = new T.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffc864', emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.9 });
  const glass = new T.Mesh(glassGeo, gm); glass.position.y = 6.65; g.add(glass);
  const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); halo.scale.set(7, 7, 1); halo.position.y = 6.65; g.add(halo);
  const L = { g, gm, halo, pos: new T.Vector3(x, 6.65, z), special: special || null, phase: rnd(x * 3 + z) };
  LAMPS.push(L); return L;
}
for (let i = 0; i < 6; i++) { lamp(-6.8, 22 + i * 13); lamp(6.8, 28 + i * 13); }
for (let i = 0; i < 12; i++) { const x = -104 + i * 19; if (Math.abs(x) < 22) continue; lamp(x, i % 2 ? 6.5 : -6.5); }
for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; lamp(Math.cos(a) * 18.5, Math.sin(a) * 18.5); }
const LAMP_TOM = lamp(-9.5, 64, 'tom'), LAMP_MAMIE = lamp(9.5, 51, 'mamie');

// colline + forêt
const hill = new T.Mesh(new T.SphereGeometry(70, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ map: grassTex, roughness: 1 })); hill.scale.set(1, 0.34, 0.8); hill.position.set(0, 0, -150); SC.add(hill);
const pathM = new T.Mesh(new T.PlaneGeometry(4, 90), M('#9b7b52')); pathM.rotation.x = -Math.PI / 2 + 0.16; pathM.position.set(0, 9, -112); SC.add(pathM);
const treeCone = new T.ConeGeometry(3.2, 9, 7), trunk = new T.CylinderGeometry(0.5, 0.6, 2.5, 6);
for (let i = 0; i < 160; i++) {
  const x = (rnd(i) - 0.5) * 360, z = -150 - rnd(i + 40) * 130; if (Math.abs(x) < 50 && z > -190) continue;
  const s = 0.8 + rnd(i + 9) * 1.1; const tg = new T.Group(); tg.position.set(x, 0, z); tg.scale.setScalar(s); SC.add(tg);
  const c = new T.Mesh(treeCone, M(rnd(i + 2) > .5 ? '#2f6b3a' : '#24573a')); c.position.y = 6.5; tg.add(c);
  const tr = new T.Mesh(trunk, M('#5a3a22')); tr.position.y = 1.2; tg.add(tr);
}
// yeux du Noir
const eyeTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(230,240,255,0.9)'); gr.addColorStop(1, 'rgba(200,220,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const EYES = [];
for (let i = 0; i < 9; i++) { const x = -70 + i * 17 + rnd(i) * 6, z = -195 + rnd(i + 3) * 12, y = 3 + rnd(i + 5) * 5; for (const dx of [-0.7, 0.7]) { const s = new T.Sprite(new T.SpriteMaterial({ map: eyeTex, transparent: true, opacity: 0, depthWrite: false, fog: false })); s.scale.set(1.3, 0.8, 1); s.position.set(x + dx, y, z); SC.add(s); EYES.push({ s, base: new T.Vector3(x + dx, y, z), i }); } }

// chambre (décor intérieur, loin du village) : fenêtre qui donne sur un réverbère
const ROOM = new T.Group(); ROOM.position.set(500, 0, 0); SC.add(ROOM);
const wallMat = new T.MeshStandardMaterial({ map: woodTex, roughness: 0.95 });
box(16, 0.3, 14, M('#7a1f24'), 0, 0, 0, ROOM);
box(0.3, 10, 14, wallMat, -8, 5, 0, ROOM); box(0.3, 10, 14, wallMat, 8, 5, 0, ROOM);
// mur du fond avec trou de fenêtre (x -2..2, y 3.5..7.5)
box(6, 10, 0.3, wallMat, -5, 5, -7, ROOM); box(6, 10, 0.3, wallMat, 5, 5, -7, ROOM); box(4, 3.5, 0.3, wallMat, 0, 1.75, -7, ROOM); box(4, 2.5, 0.3, wallMat, 0, 8.75, -7, ROOM);
box(4.4, 0.35, 0.6, M('#5a3a22'), 0, 3.4, -6.8, ROOM); box(4.4, 0.35, 0.5, M('#5a3a22'), 0, 7.6, -6.9, ROOM); box(0.25, 4, 0.4, M('#5a3a22'), 0, 5.5, -6.9, ROOM); box(4, 0.2, 0.4, M('#5a3a22'), 0, 5.5, -6.9, ROOM);
box(6, 1.4, 4, M('#3b4a8a'), 4, 0.9, 3, ROOM); box(6, 0.4, 4, M('#e9e3f5'), 4, 1.8, 3, ROOM); box(1.6, 0.6, 3.2, M('#ffffff'), 6.3, 2.2, 3, ROOM);
const roomLamp = lamp(500, -16, 'chambre');
const roomLight = new T.PointLight('#9fb4ff', 0, 30, 1.5); roomLight.position.set(500, 8, 2); SC.add(roomLight);

/* ---------- personnages en blocs ---------- */
const CAST = {
  noe: { skin: '#f7dcb8', hair: '#c9452f', hairStyle: 'spiky', shirt: '#c8423b', stripe: '#1c1c22', pants: '#2b2f45', glasses: false, h: 1 },
  mamie: { skin: '#f3d6bd', hair: '#f2f2f2', hairStyle: 'bun', shirt: '#7a5ac8', stripe: null, pants: '#5a4a6a', glasses: true, h: 0.95, coat: '#8a5a3a' },
  tom: { skin: '#e0b48c', hair: '#3a2416', hairStyle: 'cap', cap: '#2e8f6a', shirt: '#f2a03a', stripe: null, pants: '#3a5aa5', glasses: false, h: 1.12 },
  voisin: { skin: '#f0cfa8', hair: '#5a3a22', hairStyle: 'short', shirt: '#4fa3c8', stripe: null, pants: '#333', h: 1 },
};
const faceCache = {};
function faceTex(skin, expr, glasses) {
  const key = skin + expr + glasses; if (faceCache[key]) return faceCache[key];
  return faceCache[key] = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = skin; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff8f9a'; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(52, 170, 26, 14, 0, 0, 7); g.ellipse(204, 170, 26, 14, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    const eye = (x, y) => {
      if (expr === 'closed' || expr === 'happy') { g.strokeStyle = '#1a1a1a'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); if (expr === 'happy') g.arc(x, y + 8, 18, Math.PI * 1.15, Math.PI * 1.85); else { g.moveTo(x - 18, y + 4); g.lineTo(x + 18, y + 4); } g.stroke(); return; }
      const ry = expr === 'scared' || expr === 'shock' ? 30 : 24, rx = expr === 'scared' ? 17 : 15;
      g.fillStyle = '#141414'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 5, y - 9, expr === 'scared' ? 4 : 6, 0, 7); g.fill();
      if (expr === 'sad' || expr === 'tears') { g.fillStyle = skin; g.beginPath(); g.moveTo(x - 24, y - 28); g.lineTo(x + 24, y - 34); g.lineTo(x + 24, y - 12); g.lineTo(x - 24, y - 4); g.fill(); }
      if (expr === 'sus' || expr === 'angry') { g.fillStyle = skin; g.fillRect(x - 24, y - 36, 48, 26); }
    };
    eye(84, 118); eye(172, 118);
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 8; g.lineCap = 'round';
    if (expr === 'angry') { g.beginPath(); g.moveTo(60, 78); g.lineTo(104, 96); g.moveTo(196, 78); g.lineTo(152, 96); g.stroke(); }
    if (expr === 'sad' || expr === 'tears' || expr === 'scared') { g.beginPath(); g.moveTo(62, 92); g.lineTo(104, 80); g.moveTo(194, 92); g.lineTo(152, 80); g.stroke(); }
    g.lineWidth = 8;
    if (expr === 'smile' || expr === 'happy') { g.fillStyle = '#4a1a1f'; g.beginPath(); g.moveTo(98, 176); g.quadraticCurveTo(128, 222, 158, 176); g.closePath(); g.fill(); }
    else if (expr === 'shock' || expr === 'scared') { g.fillStyle = '#4a1a1f'; g.beginPath(); g.ellipse(128, 192, 14, expr === 'shock' ? 20 : 12, 0, 0, 7); g.fill(); }
    else if (expr === 'sad' || expr === 'tears' || expr === 'angry') { g.beginPath(); g.moveTo(104, 200); g.quadraticCurveTo(128, 178, 152, 200); g.stroke(); }
    else if (expr === 'sus') { g.beginPath(); g.moveTo(104, 194); g.lineTo(152, 188); g.stroke(); }
    else { g.beginPath(); g.moveTo(108, 190); g.quadraticCurveTo(128, 200, 148, 190); g.stroke(); }
    if (expr === 'tears') { g.fillStyle = '#7fd0ff'; g.beginPath(); g.moveTo(170, 140); g.quadraticCurveTo(182, 172, 170, 182); g.quadraticCurveTo(158, 172, 170, 140); g.fill(); }
    if (glasses) { g.strokeStyle = '#141414'; g.lineWidth = 11; g.beginPath(); g.arc(84, 118, 38, 0, 7); g.moveTo(210, 118); g.arc(172, 118, 38, 0, 7); g.moveTo(122, 112); g.lineTo(134, 112); g.stroke(); }
  });
}
const stripeCache = {};
function shirtMat(base, stripe) { if (!stripe) return M(base); const k = base + stripe; if (stripeCache[k]) return stripeCache[k]; const t = canvasTex(64, 64, (g) => { g.fillStyle = base; g.fillRect(0, 0, 64, 64); g.fillStyle = stripe; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 8); }); return stripeCache[k] = new T.MeshStandardMaterial({ map: t, roughness: 0.85 }); }
const gloveTex = canvasTex(64, 64, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#111'; for (const x of [18, 30, 42]) g.fillRect(x, 10, 5, 34); });
const gloveMat = new T.MeshStandardMaterial({ map: gloveTex, roughness: 0.6 });

class Bloc {
  constructor(spec) {
    const p = this.p = Object.assign({}, CAST[spec.who] || CAST.voisin, spec);
    const g = this.g = new T.Group(); SC.add(g);
    const sh = shirtMat(p.coatOn ? p.coat : p.shirt, p.coatOn ? null : p.stripe);
    this.hip = new T.Group(); this.hip.position.y = 2; g.add(this.hip);
    this.legL = new T.Group(); this.legR = new T.Group(); this.legL.position.set(-0.27, 2, 0); this.legR.position.set(0.27, 2, 0); g.add(this.legL, this.legR);
    for (const L of [this.legL, this.legR]) { box(0.5, 1.9, 0.55, M(p.pants), 0, -0.95, 0, L); box(0.55, 0.3, 0.75, M('#ffffff'), 0, -1.85, 0.1, L); }
    this.torso = box(1.15, 1.6, 0.62, sh, 0, 0.8, 0, this.hip);
    this.armL = new T.Group(); this.armR = new T.Group(); this.armL.position.set(-0.8, 1.45, 0); this.armR.position.set(0.8, 1.45, 0); this.hip.add(this.armL, this.armR);
    for (const A of [this.armL, this.armR]) { box(0.42, 1.25, 0.45, sh, 0, -0.6, 0, A); box(0.62, 0.62, 0.62, gloveMat, 0, -1.45, 0, A); }
    this.head = new T.Group(); this.head.position.set(0, 2.15, 0); this.hip.add(this.head);
    const skinM = M(p.skin); this.faceMats = [skinM, skinM, skinM, skinM, new T.MeshStandardMaterial({ map: faceTex(p.skin, 'neutral', p.glasses), roughness: 0.7 }), skinM];
    const hd = new T.Mesh(BOX, this.faceMats); hd.scale.set(1.25, 1.2, 1.2); this.head.add(hd);
    const hm = M(p.hair);
    if (p.hairStyle === 'spiky') { box(1.35, 0.35, 1.3, hm, 0, 0.72, -0.02, this.head); for (let i = 0; i < 7; i++) { const s = box(0.38, 0.45, 0.38, hm, -0.5 + (i % 4) * 0.33, 0.95 + (i > 3 ? 0.12 : 0), -0.3 + (i > 3 ? 0.35 : 0), this.head); s.rotation.z = (rnd(i) - 0.5) * 0.6; } box(1.32, 0.9, 0.3, hm, 0, 0.25, -0.62, this.head); }
    else if (p.hairStyle === 'bun') { box(1.33, 0.4, 1.28, hm, 0, 0.72, 0, this.head); box(1.33, 1.0, 0.3, hm, 0, 0.2, -0.62, this.head); box(0.6, 0.55, 0.6, hm, 0, 1.15, -0.2, this.head); }
    else if (p.hairStyle === 'cap') { box(1.35, 0.42, 1.3, M(p.cap), 0, 0.78, 0, this.head); box(1.2, 0.1, 0.7, M(p.cap), 0, 0.6, 0.85, this.head); }
    else { box(1.33, 0.35, 1.28, hm, 0, 0.72, 0, this.head); box(1.32, 0.7, 0.28, hm, 0, 0.3, -0.62, this.head); }
    this.shadow = new T.Mesh(new T.CircleGeometry(1.1, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false })); this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.05; g.add(this.shadow);
    this.expr = null;
  }
  setExpr(e) { if (e === this.expr) return; this.expr = e; this.faceMats[4].map = faceTex(this.p.skin, e, this.p.glasses); this.faceMats[4].needsUpdate = true; }
  pose(s, lt) {
    const p = this.p, g = this.g;
    g.visible = s.visible !== false;
    g.position.set(s.pos[0], s.pos[1] || 0, s.pos[2]); g.rotation.y = s.rot || 0; g.scale.setScalar((s.scale || 1) * p.h);
    this.setExpr(s.expr || 'neutral');
    const pose = s.pose || 'stand';
    let la = 0, ra = 0, ll = 0, rl = 0, bob = Math.sin(lt * 2.2) * 0.03, hy = 0, hx = 0, lz = 0.12, rz = -0.12;
    if (pose === 'wave') { ra = Math.PI * 0.92; rz = -0.35 - Math.sin(lt * 9) * 0.35; }
    if (pose === 'walk' || pose === 'run') { const sp = pose === 'run' ? 11 : 6, am = pose === 'run' ? 0.9 : 0.5; la = Math.sin(lt * sp) * am; ra = -la; ll = -la; rl = la; bob = Math.abs(Math.sin(lt * sp)) * (pose === 'run' ? 0.25 : 0.1); }
    if (pose === 'lookup') { hx = -0.45; }
    if (pose === 'arms') { la = ra = Math.PI * 0.85; lz = 0.4; rz = -0.4; }
    if (pose === 'scared') { la = ra = 2.4; lz = 0.6; rz = -0.6; bob += Math.sin(lt * 30) * 0.02; }
    if (s.move) { const k = clamp(lt / (s.move.dur || 1.5), 0, 1); g.position.x = lerp(s.pos[0], s.move.to[0], k); g.position.z = lerp(s.pos[2], s.move.to[2], k); }
    this.armL.rotation.set(-la, 0, lz); this.armR.rotation.set(-ra, 0, rz); this.legL.rotation.x = ll; this.legR.rotation.x = rl;
    this.hip.position.y = 2 + bob; this.head.rotation.set(s.headX ?? hx, s.headY ?? hy, 0);
  }
}
const CHARS = {};

/* ---------- l'Allumeur ---------- */
const ALL = new T.Group(); SC.add(ALL);
(() => {
  const robe = new T.Mesh(new T.ConeGeometry(2.4, 13, 12), M('#101018', { roughness: 0.95 })); robe.position.y = 6.5; ALL.add(robe);
  box(3.2, 0.9, 1.4, M('#101018'), 0, 12.4, 0, ALL);
  const neck = new T.Mesh(new T.CylinderGeometry(0.25, 0.3, 1.2, 8), M('#2a2a30')); neck.position.y = 13.3; ALL.add(neck);
  ALL.userData.armL = new T.Group(); ALL.userData.armR = new T.Group(); ALL.userData.armL.position.set(-1.6, 12.4, 0); ALL.userData.armR.position.set(1.6, 12.4, 0); ALL.add(ALL.userData.armL, ALL.userData.armR);
  for (const A of [ALL.userData.armL, ALL.userData.armR]) { const a = new T.Mesh(new T.CylinderGeometry(0.22, 0.18, 7, 8), M('#101018')); a.position.y = -3.5; A.add(a); for (let f = 0; f < 4; f++) { const fi = new T.Mesh(new T.CylinderGeometry(0.06, 0.05, 1.6, 5), M('#e8e8f0')); fi.position.set(-0.3 + f * 0.2, -7.6, 0); A.add(fi); } }
  const frame = M('#b08a3a', { metalness: 0.7, roughness: 0.35 });
  box(2.2, 0.3, 2.2, frame, 0, 14.0, 0, ALL); box(2.4, 0.4, 2.4, frame, 0, 16.9, 0, ALL);
  const top = new T.Mesh(new T.ConeGeometry(1.5, 1.2, 4), frame); top.position.y = 17.7; top.rotation.y = Math.PI / 4; ALL.add(top);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.18, 2.7, 0.18, frame, x, 15.45, z, ALL);
  const gm = new T.MeshStandardMaterial({ color: '#fff4c8', emissive: '#ffbf4a', emissiveIntensity: 2.2, transparent: true, opacity: 0.85 });
  const glass = box(1.9, 2.5, 1.9, gm, 0, 15.45, 0, ALL); ALL.userData.gm = gm;
  const flame = new T.Mesh(new T.SphereGeometry(0.45, 12, 8), new T.MeshBasicMaterial({ color: '#fff3b0' })); flame.position.y = 15.3; ALL.add(flame); ALL.userData.flame = flame;
  const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending })); halo.scale.set(16, 16, 1); halo.position.y = 15.45; ALL.add(halo); ALL.userData.halo = halo;
})();
ALL.visible = false;

/* ---------- heure du jour ---------- */
function setTime(name, k = 1) {
  skyMat.map = skyTex[name] || skyTex.day; skyMat.needsUpdate = true;
  const fogC = { day: '#cfe8ff', dusk: '#e8a39a', night: '#0c1230', dawn: '#ffe0c8', room: '#0c1230' }[name] || '#cfe8ff';
  SC.fog.color.set(fogC); SC.fog.near = name === 'night' ? 40 : 120; SC.fog.far = name === 'night' ? 260 : 700;
  stars.material.opacity = name === 'night' ? 1 : 0;
  const S = { day: [1.25, 2.4, '#fff4e0', '#ffffff', '#5a7a3a'], dawn: [1.0, 1.6, '#ffd8b0', '#ffe8d8', '#6a7a4a'], dusk: [0.85, 1.3, '#ff9a6a', '#ffd0c0', '#4a3a5a'], night: [0.55, 0.35, '#8a9aff', '#5a6aaa', '#141836'] }[name] || [1, 2, '#fff', '#fff', '#555'];
  hemi.intensity = S[0]; sun.intensity = S[1]; sun.color.set(S[2]); hemi.color.set(S[3]); hemi.groundColor.set(S[4]);
  R.toneMappingExposure = name === 'night' ? 1.25 : 1.0;
}

/* ---------- sous-titres mot à mot ---------- */
function words(say) { return say.split(/\s+/).filter(Boolean).map(w => ({ hl: /\*/.test(w), w: w.replace(/\*/g, '') })); }
function captionAt(beat, tl, lt) {
  const ws = words(beat.say || ''); if (!ws.length) return null;
  const v0 = 0.04, vd = Math.max(0.2, tl.voice || tl.dur * 0.8);
  const weights = ws.map(x => x.w.replace(/[^\p{L}\p{N}]/gu, '').length + 2), tot = weights.reduce((a, b) => a + b, 0);
  let acc = v0; for (let i = 0; i < ws.length; i++) { const d = vd * weights[i] / tot; if (lt < acc + d || i === ws.length - 1) return { w: ws[i], k: (lt - acc) / 0.12 }; acc += d; }
  return null;
}
const fg = document.getElementById('fg');
function overlay(beat, tl, lt, t) {
  let html = '';
  const c = beat.noCap ? null : captionAt(beat, tl, lt);
  if (c) {
    const s = c.k < 1 ? lerp(0.75, 1, ease(c.k)) : 1;
    html += `<div style="position:absolute;left:0;right:0;top:${beat.capY ?? 46}%;text-align:center;transform:scale(${s.toFixed(3)});font-family:Montserrat,Inter,sans-serif;font-weight:800;font-size:58px;color:${c.w.hl ? '#3dff5e' : '#ffffff'};-webkit-text-stroke:9px #000;paint-order:stroke fill;text-shadow:0 5px 10px rgba(0,0,0,.45);letter-spacing:.5px">${c.w.w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</div>`;
  }
  if (STORY.hook && t < 3.2) html += `<div style="position:absolute;left:40px;right:40px;top:9%;padding:18px 16px;border-radius:20px;background:rgba(0,0,0,.72);text-align:center;font-family:Montserrat,sans-serif;font-weight:800;font-size:40px;line-height:1.2;color:#fff">${STORY.hook.split('|')[0]}<br><span style="color:#ffd23f">${STORY.hook.split('|')[1] || ''}</span></div>`;
  if (beat.card) html += `<div style="position:absolute;left:60px;right:60px;top:38%;padding:34px 20px;border-radius:28px;background:rgba(10,12,30,.82);border:4px solid #fff;text-align:center;font-family:Montserrat,sans-serif;font-weight:800;color:#fff;font-size:44px;line-height:1.25">${beat.card}</div>`;
  const fade = (beat.fadeIn ? Math.max(0, 1 - lt / 0.5) : 0), tot = TL[TL.length - 1].start + TL[TL.length - 1].dur, fo = Math.max(0, (t - (tot - 0.8)) / 0.8);
  const fl = beat.flash ? Math.max(0, 1 - lt / 0.3) : 0;
  html += `<div style="position:absolute;inset:0;background:#fff;opacity:${fl.toFixed(3)}"></div><div style="position:absolute;inset:0;background:#000;opacity:${Math.max(fade, fo).toFixed(3)}"></div>`;
  fg.innerHTML = html;
}

/* ---------- boucle ---------- */
function setData(story, tl) { STORY = story; TL = tl; }
function beatAt(t) { let i = 0; while (i < TL.length - 1 && t >= TL[i + 1].start) i++; return i; }
const tmpV = new T.Vector3();
function render(t) {
  const i = beatAt(t), beat = STORY.beats[i], tl = TL[i], lt = t - tl.start, k = clamp(lt / tl.dur, 0, 1);
  // décor persistant : on hérite des réglages du beat précédent si absents
  const S = {}; for (let j = 0; j <= i; j++) { const b = STORY.beats[j]; for (const key of ['time', 'lamps', 'clock', 'eyes', 'room', 'windowsLit', 'tomLamp', 'mamieLamp', 'lampsKeep']) if (b[key] !== undefined) S[key] = b[key]; }
  setTime(S.time || 'day');
  if (S.clock) drawClock(S.clock[0], S.clock[1]);
  // réverbères
  const on = S.lamps === true || S.lamps === 'on';
  LAMP_TOM.g.visible = !!S.tomLamp; LAMP_MAMIE.g.visible = !!S.mamieLamp;
  for (const L of LAMPS) {
    let v = on ? 1 : 0;
    if (L.special === 'chambre') v = S.room ? 1 : 0;
    if (S.lampsKeep && L.special && S.lampsKeep.includes(L.special) && (L.special !== 'chambre' || S.room)) v = 1;
    if (beat.lampsOffSweep && !on && L.special !== 'chambre' && !(S.lampsKeep && S.lampsKeep.includes(L.special))) { const o = beat.lampsOffSweep, d = Math.hypot(L.pos.x - o[0], L.pos.z - o[1]); v = 1 - clamp((lt * (o[2] || 40) - d) / 8, 0, 1); }
    if (beat.blink && (L.special === beat.blink)) { const n = Math.floor(lt / 0.28); v = (n < 6 && n % 2 === 0) ? 0.15 : 1; }
    if (beat.lampsOnSweep && on) { const d = Math.hypot(L.pos.x - beat.lampsOnSweep[0], L.pos.z - beat.lampsOnSweep[1]); v = clamp((lt * (beat.lampsOnSweep[2] || 40) - d) / 8, 0, 1); }
    L.gm.emissiveIntensity = v * 2.4; L.halo.material.opacity = v * 0.75; L._v = v;
  }
  for (const h of HOUSES) for (const w of h.wins) w.material.emissiveIntensity = S.windowsLit ? (rnd(h.seed + w.id) > 0.3 ? 0.9 : 0) : 0;
  // caméra ("on": cadrage automatique sur un personnage, devant lui)
  const c = Object.assign({}, beat.cam || {});
  if (c.on) {
    const s = (beat.chars || []).find(x => (x.id || x.who) === c.on);
    if (s) {
      const sc = (s.scale || 1) * ((CAST[s.who] || {}).h || 1), py = s.pos[1] || 0;
      const fx = s.move ? lerp(s.pos[0], s.move.to[0], 0.5) : s.pos[0], fz = s.move ? lerp(s.pos[2], s.move.to[2], 0.5) : s.pos[2];
      const th = (s.rot || 0) + (c.a || 0), d = c.d || 6, d2 = c.d2 ?? d, hy = py + (c.ly ?? 4.1) * sc, cy = py + (c.y ?? 4.3) * sc;
      c.p = [fx + Math.sin(th) * d, cy, fz + Math.cos(th) * d]; c.p2 = [fx + Math.sin(th) * d2, cy, fz + Math.cos(th) * d2];
      c.l = [fx, hy, fz]; c.l2 = c.l;
    }
  }
  const p0 = c.p || [0, 30, 120], l0 = c.l || [0, 0, 0], p1 = c.p2 || p0, l1 = c.l2 || l0, ke = ease(k);
  CAM.position.set(lerp(p0[0], p1[0], ke), lerp(p0[1], p1[1], ke), lerp(p0[2], p1[2], ke));
  tmpV.set(lerp(l0[0], l1[0], ke), lerp(l0[1], l1[1], ke), lerp(l0[2], l1[2], ke));
  if (beat.shake) { const a = beat.shake * Math.max(0, 1 - lt / 0.5); CAM.position.x += Math.sin(lt * 70) * 0.4 * a; CAM.position.y += Math.cos(lt * 55) * 0.4 * a; }
  CAM.position.x += Math.sin(t * 0.7) * 0.05; CAM.position.y += Math.cos(t * 0.9) * 0.05;
  fill.position.copy(CAM.position); fill.target.position.copy(tmpV); fill.intensity = (S.time === 'night') ? 1.1 : (S.time === 'dusk' ? 0.4 : 0.15);
  CAM.lookAt(tmpV); CAM.fov = c.fov || beat.fov || 55; CAM.updateProjectionMatrix();
  // lumières des réverbères les plus proches du regard
  const near = LAMPS.filter(L => L.g.visible && L._v > 0.05).sort((a, b) => a.pos.distanceTo(tmpV) - b.pos.distanceTo(tmpV));
  lampLights.forEach((l, j) => { const L = near[j]; if (L) { l.position.copy(L.pos); l.intensity = L._v * 60; } else l.intensity = 0; });
  // personnages
  const seen = new Set();
  for (const s of (beat.chars || [])) { const id = s.id || s.who; seen.add(id); if (!CHARS[id]) CHARS[id] = new Bloc(s); if (s.coatOn !== undefined && CHARS[id].p.coatOn !== s.coatOn) { SC.remove(CHARS[id].g); CHARS[id] = new Bloc(s); } CHARS[id].pose(s, lt); }
  for (const id in CHARS) if (!seen.has(id)) CHARS[id].g.visible = false;
  // l'Allumeur
  let A = beat.allumeur !== undefined ? beat.allumeur : null;
  if (A) {
    ALL.visible = true; ALL.position.set(A.pos[0], A.pos[1] || 0, A.pos[2]); ALL.rotation.y = A.rot || 0; ALL.scale.setScalar(A.scale || 1);
    const dm = A.dim2 !== undefined ? lerp(A.dim ?? 1, A.dim2, ease(k)) : (A.dim ?? 1); A = Object.assign({}, A, { dim: dm });
    const fl = 1 + Math.sin(t * 13) * 0.06 + Math.sin(t * 7.3) * 0.05; const blink = A.blink ? (Math.floor(lt / 0.3) % 2 === 0 ? 0.25 : 1) : 1;
    const dd = Math.min(1, A.dim ?? 1); ALL.userData.gm.color.setRGB(lerp(0.12, 1, dd), lerp(0.12, 0.957, dd), lerp(0.14, 0.784, dd));
    ALL.userData.gm.emissiveIntensity = 2.4 * fl * blink * (A.dim ?? 1) * dd; ALL.userData.halo.material.opacity = 0.85 * fl * blink * (A.dim ?? 1); ALL.userData.flame.scale.setScalar(fl * blink * Math.max(0.05, dd));
    const arm = A.arms || 'down'; ALL.userData.armL.rotation.z = arm === 'up' ? -2.6 : arm === 'reach' ? -0.4 : 0.15; ALL.userData.armR.rotation.z = arm === 'up' ? 2.6 : -0.15; ALL.userData.armR.rotation.x = arm === 'reach' ? -1.1 : 0;
    lanternLight.position.set(A.pos[0], (A.pos[1] || 0) + 15.5 * (A.scale || 1), A.pos[2]); lanternLight.intensity = 1600 * blink * (A.dim ?? 1) * dd;
  } else { ALL.visible = false; lanternLight.intensity = 0; }
  // yeux du Noir
  const ev = S.eyes || 0; for (const E of EYES) { const tw = Math.sin(t * 2 + E.i) > 0.92 ? 0 : 1; E.s.material.opacity = (typeof ev === 'number' ? ev : ev.o) * tw; const esc = (typeof ev === 'object' && ev.s) || 1; E.s.scale.set(1.3 * esc, 0.8 * esc, 1); E.s.position.z = E.base.z + (typeof ev === 'object' ? (ev.z || 0) * ease(k) : 0);
    if (typeof ev === 'object' && ev.at) { const sp = ev.spread ?? 0.3; E.s.position.x = ev.at[0] + E.base.x * sp; E.s.position.z = ev.at[1] + (E.base.z + 190) * sp + (ev.z || 0) * ease(k); E.s.position.y = E.base.y * (ev.ys ?? 0.7); } else { E.s.position.x = E.base.x; E.s.position.y = E.base.y; } }
  roomLight.intensity = S.room ? 80 : 0;
  R.render(SC, CAM);
  overlay(beat, tl, lt, t);
  return i;
}
window.setData = setData; window.render = render;
