/* Personnages en 3D (three.js) — même repère local que la version 2D :
   pieds en (0,0), y vers le BAS en coordonnées "monde" ; ici on retourne y. */
'use strict';
(function () {
  const T = window.THREE;
  const G = {
    sph: new T.SphereGeometry(1, 36, 26),
    cyl: new T.CylinderGeometry(1, 1, 1, 26, 1, true),
    cap: new T.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    box: new T.BoxGeometry(1, 1, 1),
    circ: new T.CircleGeometry(1, 36),
    tor: new T.TorusGeometry(1, 0.15, 14, 44),
  };
  const MC = {};
  function mat(color, o = {}) {
    const k = color + JSON.stringify(o);
    if (!MC[k]) MC[k] = new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.62, metalness: 0 }, o));
    return MC[k];
  }
  const trash = [];
  let R, SC, CAM, hemi, key, rim, glow;

  function init(canvas) {
    R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.setSize(1080, 1920, false); R.setClearColor(0x000000, 0);
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.outputColorSpace = T.SRGBColorSpace;
    SC = new T.Scene();
    CAM = new T.PerspectiveCamera(22, 1080 / 1920, 50, 30000);
    hemi = new T.HemisphereLight('#fff6ea', '#4a3a6a', 1.15); SC.add(hemi);
    key = new T.DirectionalLight('#fff1e0', 2.5); key.position.set(-700, 1000, 1400); SC.add(key);
    rim = new T.DirectionalLight('#b9d8ff', 2.2); rim.position.set(1000, 700, -900); SC.add(rim);
    glow = new T.PointLight('#8fe3ff', 0, 900, 1.2); SC.add(glow);
  }

  const LIGHT = {
    toilet: { hemi: ['#eafff8', '#3c5a55', 1.2], key: ['#f2fffb', 2.3], rim: ['#c8fff0', 2.0] },
    hallway: { hemi: ['#f3e9ff', '#3a2870', 1.15], key: ['#fff0e2', 2.4], rim: ['#c9a8ff', 2.4] },
    gym: { hemi: ['#fff4e0', '#5a3a20', 1.2], key: ['#fff3e0', 2.5], rim: ['#ffd9a0', 2.0] },
    classroom: { hemi: ['#fff1dc', '#6b4a2a', 1.2], key: ['#fff1e0', 2.4], rim: ['#ffe2b0', 1.8] },
    bedroom: { hemi: ['#9fb4ff', '#1a1c40', 0.75], key: ['#a9bcff', 1.3], rim: ['#7fa0ff', 2.4], glow: 2.2 },
    cantine: { hemi: ['#fff8e8', '#6a5a3a', 1.2], key: ['#fff6e6', 2.4], rim: ['#ffe9b8', 1.8] },
    trash: { hemi: ['#f3e9ff', '#3a2870', 1.1], key: ['#fff0e2', 2.3], rim: ['#c9a8ff', 2.2] },
    street: { hemi: ['#ffe2cc', '#2a2850', 1.15], key: ['#ffd2a6', 2.4], rim: ['#9fb6ff', 2.4] },
    street_night: { hemi: ['#9fb4ff', '#1a1c40', 0.85], key: ['#ffe7a8', 1.8], rim: ['#7fa0ff', 2.4] },
  };

  function V(x, y, z = 0) { return new T.Vector3(x, -y, z); }
  function add(g, geo, m, pos, scl, rot) {
    const me = new T.Mesh(geo, m); me.position.copy(pos);
    if (scl) me.scale.set(scl[0], scl[1], scl[2]);
    if (rot) me.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
    g.add(me); return me;
  }
  function limb(g, a, b, r, m, caps = true) {
    const d = new T.Vector3().subVectors(b, a); const len = d.length();
    const me = new T.Mesh(G.cyl, m); me.position.copy(a).addScaledVector(d, 0.5);
    me.scale.set(r, len, r); me.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); g.add(me);
    if (caps) { add(g, G.sph, m, a, [r, r, r]); add(g, G.sph, m, b, [r, r, r]); }
  }
  function flat(g, shape, m, z) {
    const geo = new T.ShapeGeometry(shape, 12); trash.push(geo);
    const me = new T.Mesh(geo, m); me.position.z = z; g.add(me); return me;
  }

  const MOODS = {
    neutral: { lid: 0.18, slant: 0, brow: 0, mouth: 'flat' }, sad: { lid: 0.38, slant: -0.25, brow: 1, mouth: 'frown' },
    verysad: { lid: 0.48, slant: -0.35, brow: 1.4, mouth: 'frown2' }, happy: { lid: 0.1, slant: 0.05, brow: -0.2, mouth: 'smile' },
    soft: { lid: 0.25, slant: -0.1, brow: 0.5, mouth: 'smallsmile' }, shock: { lid: 0.0, slant: 0, brow: 1.3, mouth: 'o' },
    smirk: { lid: 0.42, slant: 0.2, brow: -0.6, mouth: 'smirk' }, laugh: { lid: 0.72, slant: 0.25, brow: -0.4, mouth: 'laugh' },
    eat: { lid: 0.42, slant: -0.2, brow: 0.8, mouth: 'chew' }, hurt: { lid: 0.55, slant: -0.3, brow: 1.2, mouth: 'wince' },
    determined: { lid: 0.3, slant: 0.25, brow: -1.1, mouth: 'flat' }, sus: { lid: 0.55, slant: 0.1, brow: -0.8, mouth: 'smirk' },
  };

  function mouthShape(kind, lt) {
    const s = new T.Shape(); // coordonnées du visage, y vers le haut ici
    const y = -52;
    const line = (pts, w) => { // trait épais -> forme
      const up = pts.map(([x, yy]) => [x, yy + w / 2]), dn = pts.map(([x, yy]) => [x, yy - w / 2]).reverse();
      s.moveTo(up[0][0], up[0][1]); up.slice(1).forEach(p => s.lineTo(p[0], p[1])); dn.forEach(p => s.lineTo(p[0], p[1])); s.closePath(); return s;
    };
    const arc = (x0, x1, yc, bend, n = 10) => { const p = []; for (let i = 0; i <= n; i++) { const k = i / n; p.push([x0 + (x1 - x0) * k, yc + bend * 4 * k * (1 - k)]); } return p; };
    switch (kind) {
      case 'flat': return line(arc(-17, 17, y, -1), 6);
      case 'frown': return line(arc(-19, 19, y - 5, 11), 6);
      case 'frown2': return line(arc(-23, 23, y - 8, 16), 6.5);
      case 'smallsmile': return line(arc(-17, 17, y, -9), 6);
      case 'smirk': return line([[-20, y - 1], [-4, y - 6], [12, y - 3], [26, y + 7]], 6.5);
      case 'wince': return line([[-22, y - 4], [-11, y + 2], [0, y - 4], [11, y + 2], [22, y - 4]], 6);
      case 'o': s.absellipse(0, y - 4, 11, 15, 0, Math.PI * 2); return s;
      case 'chew': { const c = Math.sin(lt * 14) * 4; s.absellipse(0, y - 2, 14 + c, 7 - c * 0.6, 0, Math.PI * 2); return s; }
      case 'smile': s.moveTo(-26, y + 4); s.quadraticCurveTo(0, y - 30, 26, y + 4); s.closePath(); return s;
      case 'laugh': { const op = 16 + Math.abs(Math.sin(lt * 16)) * 10; s.moveTo(-30, y + 6); s.quadraticCurveTo(0, y - op - 18, 30, y + 6); s.closePath(); return s; }
    }
    return line(arc(-16, 16, y, -1), 6);
  }

  function head(o, lt, H) {
    const g = new T.Group();
    const sk = mat(o.skin, { roughness: 0.55 }), skD = mat(shade(o.skin, -0.1), { roughness: 0.6 });
    const hairM = mat(o.hair, { roughness: 0.8 });
    const fort = o.build === 'fort';
    const rx = fort ? 110 : 100, ry = 110, rz = 96;
    const fzH = (x, y) => rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2));
    const fzJ = (x, y) => { const q = 1 - (x / 96) ** 2 - ((y - 52) / 66) ** 2; return q > 0 ? 6 + 86 * Math.sqrt(q) : -999; };
    const fz = (x, y) => fort ? Math.max(fzH(x, y), fzJ(x, y)) : fzH(x, y);
    if (o.who === 'mystery' && !o.hoodDown) {
      const hm = mat(o.top, { roughness: 0.9 });
      add(g, G.sph, hm, V(0, -8, -6), [128, 138, 118]);
      add(g, G.sph, mat('#07060b', { roughness: 1 }), V(0, 8, 64), [82, 92, 50]);
      const gl = mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.9 });
      add(g, G.sph, gl, V(-26, -2, 112), [7, 5, 3]); add(g, G.sph, gl, V(26, -2, 112), [7, 5, 3]);
      return g;
    }
    // crâne + joues
    add(g, G.sph, sk, V(0, 0, 0), [rx, ry, rz]);
    if (fort) add(g, G.sph, sk, V(0, 52, 6), [96, 66, 86]);
    for (const s of [-1, 1]) add(g, G.sph, sk, V(s * (rx - 2), 4, -6), [17, 25, 14]);
    // nez
    add(g, G.sph, skD, V(0, 20, fz(0, 20) + 4), [13, 11, 12]);
    // joues roses
    const blush = mat('#ff6f86', { transparent: true, opacity: 0.32, roughness: 1 });
    for (const s of [-1, 1]) add(g, G.circ, blush, V(s * 60, 34, fz(s * 60, 34) + 1.5), [21, 11, 1]);
    const M = MOODS[o.mood] || MOODS.neutral;
    const lid = Math.max(M.lid, o.blink || 0);
    const look = o.look || [0, 0];
    for (const s of [-1, 1]) {
      const ex = s * 38, ey = -4, ez = fz(ex, ey) - 6;
      add(g, G.sph, mat('#ffffff', { roughness: 0.25 }), V(ex, ey, ez), [19, 23, 12]);
      const px = ex + look[0] * 6, py = ey + 3 + look[1] * 6;
      add(g, G.sph, mat(o.eye || '#2a1f2e', { roughness: 0.2 }), V(px, py, ez + 9), [11, 11, 4]);
      add(g, G.sph, mat('#0b080d', { roughness: 0.2 }), V(px, py, ez + 11), [6, 6, 2]);
      add(g, G.sph, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }), V(px - 4, py - 5, ez + 13), [3.2, 3.2, 1]);
      // paupière (calotte qui descend)
      const lm = add(g, G.cap, mat(shade(o.skin, -0.06), { roughness: 0.55 }), V(ex, ey, ez + 1), [22, 26, 14]);
      lm.rotation.set(-Math.PI / 2 + clamp(lid, 0, 1) * Math.PI * 0.98, 0, -M.slant * 0.55 * s);
      // sourcil
      const b = M.brow, inner = -42 - b * 9, outer = -40 + b * 6;
      limb(g, V(s * 17, inner, fz(s * 17, inner) + 4), V(s * 58, outer, fz(s * 58, outer) + 4), 5.5, hairM);
    }
    // bouche
    const mm = mat('#5a1f28', { roughness: 0.5 });
    const kind = M.mouth;
    const mz = fz(0, 52) + 3;
    const mouth = flat(g, mouthShape(kind, lt), (kind === 'flat' || kind === 'frown' || kind === 'frown2' || kind === 'smallsmile' || kind === 'smirk' || kind === 'wince') ? mat('#3a1a22') : mm, mz);
    if (kind === 'laugh' || kind === 'smile') add(g, G.box, mat('#ffffff'), V(0, 47, mz + 1), [44, 6, 1]);
    // larmes
    if (o.tears) { const k = (lt * 0.6) % 1; for (const s of [-1, 1]) add(g, G.sph, mat('#9fdcff', { roughness: 0.1, transparent: true, opacity: 1 - k }), V(s * 50, 20 + k * 60, fz(s * 50, 20) + 6), [6, 9, 4]); }
    // barbe (coach)
    if (o.beard) { const bm = mat(o.hair, { roughness: 0.95 }); const bb = add(g, G.cap, bm, V(0, 62, 2), [rx * 0.97, 58, rz * 0.93]); bb.rotation.x = Math.PI; add(g, G.sph, bm, V(0, 38, fz(0, 38) - 2), [30, 7, 6]); }
    // cheveux
    const hs = o.hairStyle;
    if (hs === 'mop') {
      const N = 90;
      for (let i = 0; i < N; i++) {
        const yy = 1 - (i / (N - 1)) * 1.25; const r = Math.sqrt(Math.max(0, 1 - yy * yy)); const th = i * 2.399963;
        const dx = Math.cos(th) * r, dz = Math.sin(th) * r, dy = yy;
        if (dy < -0.25) continue; if (dz > 0.45 && dy < 0.5) continue;
        const j = rnd(i * 3.1);
        add(g, G.sph, hairM, new T.Vector3(dx * (rx + 4), dy * (ry + 6) + 6, dz * (rz + 4)), [30 + j * 10, 28 + j * 8, 30 + j * 10]);
      }
      for (let i = 0; i < 7; i++) { const x = -78 + i * 26, y = -66 + (i % 2) * 8; add(g, G.sph, hairM, V(x, y, fz(x, y) - 8), [26, 22, 18]); }
    } else if (hs === 'fade' || hs === 'short') {
      const hc = add(g, G.cap, hairM, V(0, hs === 'fade' ? -14 : -18, -2), [rx + 3, ry * 0.95, rz + 4]); hc.rotation.x = -0.22;
    } else if (hs === 'bun') {
      const hc = add(g, G.cap, hairM, V(0, -12, -2), [rx + 5, ry + 4, rz + 4]); hc.rotation.x = -0.25;
      add(g, G.sph, hairM, V(0, -128, -20), [42, 40, 40]);
    } else if (hs === 'long') {
      const hc = add(g, G.cap, hairM, V(0, -12, -2), [rx + 6, ry + 4, rz + 4]); hc.rotation.x = -0.25;
      add(g, G.box, hairM, V(0, 70, -60), [rx * 2 + 10, 200, 60]);
    }
    if (o.hairnet) { const hn = add(g, G.cap, mat('#ffffff', { roughness: 0.9 }), V(0, -16, -2), [rx + 8, ry * 0.9, rz + 8]); hn.rotation.x = -0.3; }
    if (o.cap) {
      const cm = mat(o.cap, { roughness: 0.7 });
      const cc = add(g, G.cap, cm, V(0, -50, -6), [rx + 6, 74, rz + 8]); cc.rotation.x = -0.22;
      add(g, G.cyl, cm, V(0, -52, -110), [62, 7, 42], [0.25, 0, 0]);
    }
    if (o.glasses) {
      const gg = new T.Group(); const gm = mat('#1d1622', { roughness: 0.35 });
      for (const s of [-1, 1]) {
        add(gg, G.tor, gm, V(s * 38, -4, fz(s * 38, -4) + 12), [31, 31, 30]);
        add(gg, G.circ, mat('#cfeaff', { transparent: true, opacity: 0.13, roughness: 0.05 }), V(s * 38, -4, fz(s * 38, -4) + 12), [29, 29, 1]);
        limb(gg, V(s * 68, -8, fz(s * 68, -8) + 8), V(s * (rx + 2), -12, -10), 3.6, gm, false);
      }
      limb(gg, V(-9, -8, fz(0, -8) + 13), V(9, -8, fz(0, -8) + 13), 4, gm, false);
      if (o.glassesAskew) { gg.rotation.z = -0.16; gg.position.y = -8; }
      g.add(gg);
    }
    return g;
  }

  function person(p, lt) {
    const g = new T.Group();
    const s = (p.s || 1) * (p.tall || 1);
    const pose = p.pose || 'stand';
    const drop = pose === 'sit' ? 80 : pose === 'floor' ? 240 : 0;
    const fort = p.build === 'fort', wx = fort ? 1.42 : 1;
    const breath = Math.sin(lt * 2.4 + (p.seed || 0)) * 0.012;
    const topM = mat(p.top, { roughness: 0.85 }), topD = mat(shade(p.top, -0.18), { roughness: 0.85 });
    const pantsM = mat(p.pants, { roughness: 0.85 }), shoeM = mat(p.shoes, { roughness: 0.5 }), soleM = mat('#d7d7d7', { roughness: 0.6 });
    const sk = mat(p.skin, { roughness: 0.55 });
    const legR = fort ? 40 : 31, lx = (fort ? 46 : 38);
    const sh = -460 + drop, hip = -250 + drop;
    // jambes
    if (pose === 'stand') {
      for (const sd of [-1, 1]) {
        limb(g, V(sd * lx, hip + 10, 0), V(sd * lx * 0.95, -40, 4), legR, pantsM);
        add(g, G.sph, shoeM, V(sd * lx, -20, 22), [44, 25, 60]); add(g, G.sph, soleM, V(sd * lx, -8, 22), [46, 10, 62]);
      }
    } else if (pose === 'sit') {
      for (const sd of [-1, 1]) {
        limb(g, V(sd * lx, hip + 16, 0), V(sd * (lx + 6), hip + 22, 135), legR, pantsM);
        limb(g, V(sd * (lx + 6), hip + 22, 135), V(sd * (lx + 8), -40, 140), legR * 0.92, pantsM);
        add(g, G.sph, shoeM, V(sd * (lx + 8), -20, 165), [44, 25, 58]);
      }
    } else if (pose === 'run') {
      // course : jambes en ciseaux (p.runPh = phase)
      const ph = p.runPh || lt * 9;
      for (const sd of [-1, 1]) {
        const a = Math.sin(ph) * sd, lift = Math.max(0, a);
        const ky = hip + 125 - lift * 45, kz = 18 + a * 40, fy = -40 - lift * 60, fz = 4 + a * 26 - lift * 20;
        limb(g, V(sd * lx, hip + 10, 0), V(sd * lx, ky, kz), legR, pantsM); limb(g, V(sd * lx, ky, kz), V(sd * lx * 0.95, fy, fz), legR * 0.95, pantsM);
        add(g, G.sph, shoeM, V(sd * lx, fy + 20, fz + 18), [44, 25, 60]); add(g, G.sph, soleM, V(sd * lx, fy + 32, fz + 18), [46, 10, 62]);
      }
    } else if (pose === 'floor') {
      for (const sd of [-1, 1]) {
        limb(g, V(sd * lx, hip + 14, 0), V(sd * (lx + 26), 30, 230), legR, pantsM);
        add(g, G.sph, shoeM, V(sd * (lx + 30), 30, 270), [40, 46, 26]); add(g, G.sph, soleM, V(sd * (lx + 30), 32, 286), [34, 40, 8]);
      }
    }
    // buste (tour)
    const pts = [];
    const prof = [[0, sh - 10], [58, sh - 8], [84, sh + 10], [90, sh + 46], [88, sh + 120], [84, hip - 40], [80, hip - 6], [62, hip + 14], [0, hip + 20]];
    for (const [r, y] of prof) {
      let rr = r; if (fort) rr += 18 * Math.exp(-(((y - (hip - 70)) / 70) ** 2));
      pts.push(new T.Vector2(rr, -y));
    }
    const lathe = new T.LatheGeometry(pts, 36); trash.push(lathe);
    const torso = new T.Mesh(lathe, topM); torso.scale.set(wx, 1 + breath, fort ? 0.92 : 0.72); g.add(torso);
    const dz = (fort ? 0.92 : 0.72);
    if (p.stripe) for (const sd of [-1, 1]) add(g, G.box, mat(p.stripe), V(sd * 30, (sh + hip) / 2, 88 * dz + 2), [10, hip - sh - 10, 4]);
    else add(g, G.sph, topD, V(0, hip - 42, (fort ? 104 : 86) * dz - 4), [58 * (fort ? 1.15 : 1), 34, 10]);
    add(g, G.tor, topD, V(0, sh - 4, -6), [62 * wx, 40, 40], [Math.PI / 2 - 0.25, 0, 0]);
    if (!p.stripe && p.who !== 'ines' && p.who !== 'mom' && p.who !== 'lady') for (const sd of [-1, 1]) limb(g, V(sd * 16, sh + 20, 70 * dz), V(sd * 20, sh + 92, 88 * dz), 3, mat('#f6efe2'), false);
    if (p.straps) for (const sd of [-1, 1]) limb(g, V(sd * 70 * wx, sh + 4, 30), V(sd * 66 * wx, hip - 30, 82 * dz), 9, mat(p.straps), false);
    if (p.apron) add(g, G.box, mat('#ffffff', { roughness: 0.9 }), V(0, (sh + hip) / 2 + 30, 86 * dz), [130 * wx, hip - sh - 40, 6]);
    if (p.whistle) { limb(g, V(-30, sh + 10, 60), V(0, sh + 70, 80), 2, mat('#222'), false); add(g, G.sph, mat('#c0c4cc', { metalness: 0.7, roughness: 0.3 }), V(0, sh + 74, 84), [10, 7, 7]); }
    // cou
    limb(g, V(0, sh - 6, 0), V(0, sh - 40, 0), fort ? 34 : 27, sk, false);
    // bras (IK identique à la 2D)
    const hx = 112 + (wx - 1) * 130;
    const hands = Object.assign({ L: [-hx, -212], R: [hx, -212] }, p.hands || {});
    const armR = fort ? 33 : 26;
    const hp = {};
    for (const [side, sd] of [['L', -1], ['R', 1]]) {
      const S = [sd * 80 * wx, sh + 26]; const Tt = [hands[side][0], hands[side][1] + drop];
      const [E, Hh] = ik(S, Tt, 118, 116, sd === 1 ? -1 : 1);
      const hz = Tt[1] < sh - 20 ? 70 : (Math.abs(Tt[0]) < 80 * wx ? 70 : 18);
      limb(g, V(S[0], S[1], 8), V(E[0], E[1], (8 + hz) / 2), armR, topM);
      limb(g, V(E[0], E[1], (8 + hz) / 2), V(Hh[0], Hh[1], hz), armR * 0.92, topM);
      add(g, G.sph, sk, V(Hh[0], Hh[1] + 6, hz + 4), [25, 25, 23]);
      hp[side] = [Hh[0], Hh[1], hz];
    }
    // tête
    const hg = head(p, lt);
    hg.position.copy(V(0, sh - 122, 6)); hg.rotation.z = -(p.tilt || 0) * Math.PI / 180;
    g.add(hg);
    // accessoires
    const pr = p.prop;
    if (pr === 'sandwich') {
      const [x, y, z] = hp.R; const sg = new T.Group(); sg.position.copy(V(x - 6, y - 26, z + 34)); sg.rotation.z = 0.2;
      add(sg, G.sph, mat('#E8B872', { roughness: 0.8 }), V(0, 14, 0), [50, 13, 34]);
      add(sg, G.cyl, mat('#7BC96F', { roughness: 0.7 }), V(0, 2, 0), [52, 7, 36]);
      add(sg, G.cyl, mat('#F08A7C', { roughness: 0.5 }), V(0, -6, 0), [48, 7, 32]);
      const tp = add(sg, G.cap, mat('#E8B872', { roughness: 0.8 }), V(0, -10, 0), [50, 22, 34]);
      g.add(sg);
    } else if (pr === 'phone') {
      const x = (hp.L[0] + hp.R[0]) / 2, y = (hp.L[1] + hp.R[1]) / 2 - 20, z = Math.max(hp.L[2], hp.R[2]) + 30;
      add(g, G.box, mat('#15131f', { roughness: 0.3 }), V(x, y, z), [70, 124, 10], [0.25, 0, 0]);
      add(g, G.box, mat('#9be7ff', { emissive: '#9be7ff', emissiveIntensity: 1.3 }), V(x, y, z + 2), [58, 108, 10], [0.25, 0, 0]);
    } else if (pr === 'tray') {
      add(g, G.box, mat('#8fa3b8', { roughness: 0.4, metalness: 0.2 }), V(0, hip - 70, 130), [230, 10, 150]);
      add(g, G.sph, mat('#E9B44C'), V(-50, hip - 84, 130), [34, 14, 30]); add(g, G.sph, mat('#7BC96F'), V(40, hip - 82, 120), [30, 12, 26]);
    }
    g.position.set(p.x, -p.y, p.z || 0);
    g.scale.set(p.flip ? -s : s, s, s);
    return g;
  }

  function render(chars, cam, sceneName, lt) {
    while (SC.children.length > 4) SC.remove(SC.children[4]);
    trash.splice(0).forEach(x => x.dispose());
    const L = LIGHT[sceneName] || LIGHT.hallway;
    hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
    key.color.set(L.key[0]); key.intensity = L.key[1]; rim.color.set(L.rim[0]); rim.intensity = L.rim[1];
    glow.intensity = 0;
    for (const c of chars) {
      const gp = person(c, lt); SC.add(gp);
      if (L.glow && c.prop === 'phone') { glow.position.set(c.x, -(c.y - 420 * (c.s || 1)), 260); glow.intensity = L.glow * 400000; }
    }
    const vh = 1920 / cam.z, D = vh / 2 / Math.tan(11 * Math.PI / 180);
    CAM.position.set(cam.x, -cam.y, D); CAM.lookAt(cam.x, -cam.y, 0); CAM.near = D * 0.3; CAM.far = D * 3; CAM.updateProjectionMatrix();
    R.render(SC, CAM);
  }
  window.ENGINE3D = { init, render };
})();
