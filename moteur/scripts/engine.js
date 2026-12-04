/* Moteur de rendu "histoire narrée" format TikTok 1080x1920.
   render(t) dessine l'image à l'instant t (secondes) à partir de STORY + TL.
   Tout est en SVG reconstruit à chaque image : déterministe, pas d'horloge. */
'use strict';
const W = 1080, H = 1920;
let STORY = null, TL = null, UID = 0;
const COL = { y: '#FFD23F', p: '#FF5FA2', g: '#7CFF6B', b: '#5CC8FF', o: '#FF9A3C', w: '#FFFFFF', r: '#FF4D4D' };
const INK = '#1c1426';

function setData(story, tl) { STORY = story; TL = tl; }

/* ---------- utilitaires ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
const easeOut = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
function popScale(lt, delay = 0, d = 0.22) { // 0 -> 1.12 -> 1
  const k = (lt - delay) / d; if (k <= 0) return 0; if (k >= 1) return 1;
  return k < 0.6 ? lerp(0.4, 1.14, k / 0.6) : lerp(1.14, 1, (k - 0.6) / 0.4);
}
function rnd(seed) { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function shade(hex, f) { // f<0 assombrit, f>0 éclaircit
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, k = Math.abs(f);
  r = Math.round(lerp(r, t, k)); g = Math.round(lerp(g, t, k)); b = Math.round(lerp(b, t, k));
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

/* ---------- personnages ---------- */
const CAST = {
  tim:   { build: 'fort', skin: '#F2C9A5', hair: '#4A2F22', hairStyle: 'mop', top: '#E9B44C', pants: '#2F3E6B', shoes: '#F4F4F4', glasses: true, straps: '#C8423B', eye: '#3a2a1e' },
  kylian:{ skin: '#C98E62', hair: '#17110f', hairStyle: 'fade', top: '#22223a', stripe: '#ffffff', pants: '#6b6f7e', shoes: '#ffffff', cap: '#D23B3B', eye: '#2a1a10', tall: 1.08 },
  ines:  { skin: '#8D5A3B', hair: '#1E1414', hairStyle: 'bun', top: '#9C7BE0', pants: '#2b2b44', shoes: '#ffffff', eye: '#20120c' },
  mom:   { skin: '#F0C3A0', hair: '#6b3b2a', hairStyle: 'long', top: '#4FA3A5', pants: '#333', shoes: '#fff', eye: '#3a2a1e' },
  mystery: { skin: '#C98E62', hair: '#111', hairStyle: 'short', top: '#23212e', pants: '#1b1a24', shoes: '#2a2a2a', eye: '#222', tall: 1.12, mood: 'sus' },
  coach: { skin: '#B87D55', hair: '#1a1210', hairStyle: 'short', beard: true, top: '#23212e', stripe: '#2EC4B6', pants: '#1b1a24', shoes: '#ffffff', eye: '#2a1a10', tall: 1.12, whistle: true },
  lady:  { skin: '#F0C3A0', hair: '#7a4a32', hairStyle: 'short', hairnet: true, top: '#7FB2E5', apron: true, pants: '#333', shoes: '#fff', eye: '#3a2a1e' },
  kid:   { skin: '#d9a07a', hair: '#2b1d18', hairStyle: 'short', top: '#3d6fb6', pants: '#333', shoes: '#fff', eye: '#222' },
};

function ik(S, T, L1, L2, bendSign) {
  let dx = T[0] - S[0], dy = T[1] - S[1]; let d = Math.hypot(dx, dy);
  const dm = Math.min(d, L1 + L2 - 1); if (d < 1e-3) d = 1e-3;
  const a = Math.atan2(dy, dx);
  const cosB = clamp((L1 * L1 + dm * dm - L2 * L2) / (2 * L1 * dm), -1, 1);
  const b = Math.acos(cosB) * bendSign;
  const E = [S[0] + L1 * Math.cos(a + b), S[1] + L1 * Math.sin(a + b)];
  const H2 = [S[0] + dx / d * dm, S[1] + dy / d * dm];
  return [E, H2];
}

function hairPath(style, sil) {
  // tête centrée en (0,0), rx 100, ry 110
  if (style === 'mop') {
    let d = 'M -104 10 ';
    const n = 13;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * (1 + i / n); const r = 122 + (i % 2 ? 10 : -6);
      d += `L ${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r * 0.98 - 4).toFixed(1)} `;
    }
    d += 'L 104 10 Q 96 -30 70 -40 L 58 -22 L 44 -44 L 22 -30 L 6 -52 L -14 -30 L -34 -50 L -50 -26 L -70 -44 Q -96 -34 -104 10 Z';
    return d;
  }
  if (style === 'fade') return 'M -102 -10 Q -104 -112 0 -116 Q 104 -112 102 -10 Q 92 -60 60 -66 Q 0 -76 -60 -66 Q -92 -60 -102 -10 Z';
  if (style === 'short') return 'M -104 0 Q -110 -118 0 -122 Q 110 -118 104 0 Q 96 -52 70 -60 Q 30 -40 0 -66 Q -40 -44 -74 -58 Q -98 -46 -104 0 Z';
  if (style === 'bun') return 'M -108 30 Q -122 -120 0 -124 Q 122 -120 108 30 Q 104 -40 76 -66 Q 30 -86 0 -60 Q -30 -86 -76 -66 Q -104 -40 -108 30 Z';
  if (style === 'long') return 'M -112 150 Q -132 -120 0 -124 Q 132 -120 112 150 L 90 150 Q 100 -30 70 -60 Q 0 -90 -70 -60 Q -100 -30 -90 150 Z';
  return '';
}

function face(o, mood, lt, id) {
  // visage centré en (0,0)
  const sk = o.skin, out = [];
  const blink = o.blink || 0;
  const look = o.look || [0, 0];
  const M = {
    neutral: { lid: 0.18, slant: 0, brow: 0, mouth: 'flat' },
    sad:     { lid: 0.38, slant: -0.25, brow: 1, mouth: 'frown' },
    verysad: { lid: 0.48, slant: -0.35, brow: 1.4, mouth: 'frown2' },
    happy:   { lid: 0.12, slant: 0.05, brow: -0.2, mouth: 'smile' },
    soft:    { lid: 0.25, slant: -0.1, brow: 0.5, mouth: 'smallsmile' },
    shock:   { lid: 0.0, slant: 0, brow: 1.2, mouth: 'o' },
    smirk:   { lid: 0.45, slant: 0.2, brow: -0.6, mouth: 'smirk' },
    laugh:   { lid: 0.7, slant: 0.25, brow: -0.4, mouth: 'laugh' },
    eat:     { lid: 0.42, slant: -0.2, brow: 0.8, mouth: 'chew' },
    hurt:    { lid: 0.55, slant: -0.3, brow: 1.2, mouth: 'wince' },
    determined: { lid: 0.3, slant: 0.25, brow: -1.1, mouth: 'flat' },
  }[mood] || { lid: 0.2, slant: 0, brow: 0, mouth: 'flat' };
  const lid = clamp(Math.max(M.lid, blink), 0, 1);
  // oreilles
  out.push(`<ellipse cx="${o.build === 'fort' ? -110 : -100}" cy="4" rx="18" ry="26" fill="${sk}" stroke="${INK}" stroke-width="5"/>`);
  out.push(`<ellipse cx="${o.build === 'fort' ? 110 : 100}" cy="4" rx="18" ry="26" fill="${sk}" stroke="${INK}" stroke-width="5"/>`);
  // tête
  if (o.build === 'fort') out.push(`<path d="M -112 -10 Q -128 80 -60 116 Q 0 138 60 116 Q 128 80 112 -10 Q 112 -116 0 -116 Q -112 -116 -112 -10 Z" fill="url(#skin_${id})" stroke="${INK}" stroke-width="6"/>`);
  else out.push(`<ellipse cx="0" cy="0" rx="100" ry="110" fill="url(#skin_${id})" stroke="${INK}" stroke-width="6"/>`);
  if (o.build === 'fort') out.push(`<path d="M -50 106 Q 0 126 50 106" stroke="${shade(sk, -0.3)}" stroke-width="5" fill="none" stroke-linecap="round"/>`);
  // joues
  out.push(`<ellipse cx="-58" cy="34" rx="20" ry="11" fill="#ff7a8a" opacity="0.28"/><ellipse cx="58" cy="34" rx="20" ry="11" fill="#ff7a8a" opacity="0.28"/>`);
  // yeux
  for (const s of [-1, 1]) {
    const cx = s * 38, cy = -4;
    out.push(`<clipPath id="eye_${id}_${s}"><ellipse cx="${cx}" cy="${cy}" rx="19" ry="23"/></clipPath>`);
    out.push(`<ellipse cx="${cx}" cy="${cy}" rx="19" ry="23" fill="#fff"/>`);
    const px = cx + look[0] * 7, py = cy + 3 + look[1] * 6;
    out.push(`<g clip-path="url(#eye_${id}_${s})"><circle cx="${px}" cy="${py}" r="11.5" fill="${o.eye || '#2a1f2e'}"/><circle cx="${px}" cy="${py}" r="6" fill="#0d0a10"/><circle cx="${px - 4}" cy="${py - 5}" r="3.4" fill="#fff"/>`);
    // paupière supérieure inclinée (slant<0 : coin extérieur tombant = triste)
    const top = cy - 26, lidY = cy - 23 + lid * 46;
    const tilt = M.slant * 22 * s;
    out.push(`<path d="M ${cx - 24} ${top} L ${cx + 24} ${top} L ${cx + 24} ${lidY + tilt} L ${cx - 24} ${lidY - tilt} Z" fill="${shade(sk, -0.08)}"/>`);
    out.push(`<path d="M ${cx - 24} ${lidY - tilt} L ${cx + 24} ${lidY + tilt}" stroke="${INK}" stroke-width="3.5"/></g>`);
    out.push(`<ellipse cx="${cx}" cy="${cy}" rx="19" ry="23" fill="none" stroke="${INK}" stroke-width="3.5"/>`);
    // sourcils
    const b = M.brow; const inner = -42 - b * 9, outer = -40 + b * 6;
    out.push(`<path d="M ${s * 18} ${inner} Q ${s * 38} ${(inner + outer) / 2 - 8} ${s * 58} ${outer}" stroke="${o.hair}" stroke-width="9" stroke-linecap="round" fill="none"/>`);
  }
  // nez
  out.push(`<path d="M -6 10 Q 0 30 12 26" stroke="${shade(sk, -0.3)}" stroke-width="5" fill="none" stroke-linecap="round"/>`);
  // bouche
  const my = 52; let m = '';
  const chew = Math.sin(lt * 14) * 4;
  switch (M.mouth) {
    case 'flat': m = `<path d="M -16 ${my} Q 0 ${my + 2} 16 ${my}" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>`; break;
    case 'frown': m = `<path d="M -18 ${my + 6} Q 0 ${my - 6} 18 ${my + 6}" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>`; break;
    case 'frown2': m = `<path d="M -22 ${my + 9} Q 0 ${my - 9} 22 ${my + 9}" stroke="${INK}" stroke-width="5.5" fill="none" stroke-linecap="round"/>`; break;
    case 'smile': m = `<path d="M -26 ${my - 4} Q 0 ${my + 22} 26 ${my - 4} Z" fill="#7a2a33" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`; break;
    case 'smallsmile': m = `<path d="M -16 ${my} Q 0 ${my + 10} 16 ${my}" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>`; break;
    case 'o': m = `<ellipse cx="0" cy="${my + 4}" rx="11" ry="15" fill="#5a1f28" stroke="${INK}" stroke-width="5"/>`; break;
    case 'smirk': m = `<path d="M -20 ${my + 2} Q 6 ${my + 10} 26 ${my - 8}" stroke="${INK}" stroke-width="5.5" fill="none" stroke-linecap="round"/>`; break;
    case 'laugh': { const op = 16 + Math.abs(Math.sin(lt * 16)) * 10; m = `<path d="M -30 ${my - 6} Q 0 ${my + op + 14} 30 ${my - 6} Z" fill="#6b1d27" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M -22 ${my - 3} L 22 ${my - 3}" stroke="#fff" stroke-width="6"/>`; break; }
    case 'chew': m = `<ellipse cx="0" cy="${my + 2}" rx="${14 + chew}" ry="${7 - chew * 0.6}" fill="#5a1f28" stroke="${INK}" stroke-width="4.5"/>`; break;
    case 'wince': m = `<path d="M -22 ${my + 4} L -10 ${my - 2} L 0 ${my + 4} L 10 ${my - 2} L 22 ${my + 4}" stroke="${INK}" stroke-width="5" fill="none" stroke-linejoin="round"/>`; break;
  }
  out.push(m);
  // larmes
  if (o.tears) {
    const k = (lt * 0.6) % 1;
    for (const s of [-1, 1]) {
      const ty = 18 + k * 60;
      out.push(`<path d="M ${s * 50} ${ty - 12} Q ${s * 50 + 9} ${ty + 4} ${s * 50} ${ty + 8} Q ${s * 50 - 9} ${ty + 4} ${s * 50} ${ty - 12} Z" fill="#8fd3ff" stroke="#3a7fb6" stroke-width="2" opacity="${(1 - k).toFixed(2)}"/>`);
      out.push(`<path d="M ${s * 48} 20 Q ${s * 50} 50 ${s * 52} 80" stroke="#bfe6ff" stroke-width="5" opacity="0.55" fill="none"/>`);
    }
  }
  // cheveux
  if (o.hairStyle === 'bun') out.push(`<circle cx="0" cy="-128" r="40" fill="${o.hair}" stroke="${INK}" stroke-width="6"/>`);
  out.push(`<path d="${hairPath(o.hairStyle)}" fill="url(#hair_${id})" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`);
  if (o.cap) {
    out.push(`<path d="M -104 -40 Q -100 -124 0 -128 Q 100 -124 104 -40 Q 0 -62 -104 -40 Z" fill="${o.cap}" stroke="${INK}" stroke-width="6"/>`);
    out.push(`<path d="M 40 -62 Q 120 -70 150 -40 Q 110 -36 70 -44 Z" fill="${shade(o.cap, -0.25)}" stroke="${INK}" stroke-width="5"/>`);
  }
  // lunettes
  if (o.glasses) {
    const ga = o.glassesAskew ? 9 : 0, gy = o.glassesAskew ? 10 : 0;
    out.push(`<g transform="translate(0 ${gy}) rotate(${ga})"><circle cx="-38" cy="-4" r="31" fill="#bfe3ff" fill-opacity="0.16" stroke="#241a2e" stroke-width="7"/><circle cx="38" cy="-4" r="31" fill="#bfe3ff" fill-opacity="0.16" stroke="#241a2e" stroke-width="7"/><path d="M -8 -8 Q 0 -14 8 -8" stroke="#241a2e" stroke-width="6" fill="none"/><path d="M -69 -10 L -98 -14 M 69 -10 L 98 -14" stroke="#241a2e" stroke-width="6"/><path d="M -56 -22 Q -46 -30 -34 -30" stroke="#fff" stroke-width="5" opacity="0.7" fill="none" stroke-linecap="round"/><path d="M 20 -22 Q 30 -30 42 -30" stroke="#fff" stroke-width="5" opacity="0.7" fill="none" stroke-linecap="round"/></g>`);
  }
  return out.join('');
}

function person(o, lt) {
  /* o: who|preset, x,y,s, pose(stand|sit|floor), mood, tilt, look, hands {L:[x,y],R:[x,y]}, prop, flip, silhouette */
  const p = Object.assign({}, CAST[o.who || 'tim'] || {}, o);
  const id = (UID++);
  const s = (p.s || 1) * (p.tall || 1);
  const pose = p.pose || 'stand';
  const drop = pose === 'sit' ? 80 : pose === 'floor' ? 240 : 0;
  const breath = Math.sin(lt * 2.4 + id) * 0.012;
  const sil = p.silhouette;
  const F = c => sil ? sil : c;
  const stroke = sil ? sil : INK;
  const out = [];
  // blink déterministe
  const bp = (lt + rnd(id + (p.seed || 0)) * 3) % 3.4; p.blink = sil ? 0 : (bp < 0.13 ? 1 : 0);
  out.push(`<g transform="translate(${p.x} ${p.y}) scale(${p.flip ? -s : s} ${s})">`);
  out.push(`<defs><radialGradient id="skin_${id}" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="${shade(p.skin, 0.12)}"/><stop offset="0.65" stop-color="${p.skin}"/><stop offset="1" stop-color="${shade(p.skin, -0.18)}"/></radialGradient>
  <linearGradient id="hair_${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(p.hair, 0.18)}"/><stop offset="1" stop-color="${shade(p.hair, -0.15)}"/></linearGradient>
  <linearGradient id="top_${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(p.top, 0.1)}"/><stop offset="0.7" stop-color="${p.top}"/><stop offset="1" stop-color="${shade(p.top, -0.2)}"/></linearGradient></defs>`);
  // ombre au sol
  if (!sil && !p.noShadow) out.push(`<ellipse cx="0" cy="${pose === 'floor' ? 70 : 6}" rx="${pose === 'floor' ? 190 : 140}" ry="22" fill="#000" opacity="0.22"/>`);
  const wx = p.build === 'fort' ? 1.45 : 1;
  // jambes
  out.push(`<g transform="scale(${wx} 1)">`);
  if (pose === 'stand') {
    for (const sd of [-1, 1]) {
      out.push(`<path d="M ${sd * 8} -262 L ${sd * 70} -262 L ${sd * 58} -24 L ${sd * 18} -24 Z" fill="${F(p.pants)}" stroke="${stroke}" stroke-width="6" stroke-linejoin="round"/>`);
      out.push(`<path d="M ${sd * 10} -30 Q ${sd * 40} -48 ${sd * 72} -30 Q ${sd * 84} 0 ${sd * 40} 4 Q ${sd * 6} 6 ${sd * 10} -30 Z" fill="${F(p.shoes)}" stroke="${stroke}" stroke-width="6"/>`);
    }
  } else if (pose === 'sit') {
    for (const sd of [-1, 1]) {
      out.push(`<path d="M ${sd * 6} -200 L ${sd * 78} -200 L ${sd * 80} -140 L ${sd * 14} -140 Z" fill="${F(shade(p.pants, 0.12))}" stroke="${stroke}" stroke-width="6" stroke-linejoin="round"/>`);
      out.push(`<path d="M ${sd * 16} -146 L ${sd * 76} -146 L ${sd * 66} -24 L ${sd * 26} -24 Z" fill="${F(p.pants)}" stroke="${stroke}" stroke-width="6" stroke-linejoin="round"/>`);
      out.push(`<path d="M ${sd * 16} -30 Q ${sd * 46} -48 ${sd * 78} -30 Q ${sd * 90} 0 ${sd * 46} 4 Q ${sd * 10} 6 ${sd * 16} -30 Z" fill="${F(p.shoes)}" stroke="${stroke}" stroke-width="6"/>`);
    }
  } else if (pose === 'floor') {
    for (const sd of [-1, 1]) {
      out.push(`<path d="M ${sd * 6} -40 L ${sd * 80} -40 L ${sd * 104} 40 L ${sd * 24} 40 Z" fill="${F(p.pants)}" stroke="${stroke}" stroke-width="6" stroke-linejoin="round"/>`);
      out.push(`<ellipse cx="${sd * 70}" cy="58" rx="48" ry="40" fill="${F(p.shoes)}" stroke="${stroke}" stroke-width="6"/><ellipse cx="${sd * 70}" cy="62" rx="30" ry="22" fill="${F('#d8d8d8')}"/>`);
    }
  }
  out.push(`</g>`);
  // buste
  const sh = -460 + drop, hip = -250 + drop;
  out.push(`<g transform="translate(0 ${hip}) scale(${wx} ${1 + breath}) translate(0 ${-hip})">`);
  out.push(`<path d="M -88 ${sh + 14} Q -98 ${sh} -70 ${sh - 6} L 70 ${sh - 6} Q 98 ${sh} 88 ${sh + 14} L 82 ${hip} Q 0 ${hip + 22} -82 ${hip} Z" fill="${sil ? sil : `url(#top_${id})`}" stroke="${stroke}" stroke-width="6" stroke-linejoin="round"/>`);
  if (p.build === 'fort') out.push(`<path d="M -86 ${hip - 170} Q -122 ${hip - 40} -84 ${hip + 34} Q 0 ${hip + 74} 84 ${hip + 34} Q 122 ${hip - 40} 86 ${hip - 170} Z" fill="${sil ? sil : `url(#top_${id})`}" stroke="${stroke}" stroke-width="5" stroke-linejoin="round"/>`);
  if (!sil) {
    if (p.stripe) out.push(`<path d="M -30 ${sh - 4} L -30 ${hip + 8} M 30 ${sh - 4} L 30 ${hip + 8}" stroke="${p.stripe}" stroke-width="8"/>`);
    else out.push(`<path d="M -52 ${hip - 70} Q 0 ${hip - 82} 52 ${hip - 70} L 46 ${hip - 12} Q 0 ${hip - 4} -46 ${hip - 12} Z" fill="${shade(p.top, -0.12)}" stroke="${INK}" stroke-width="4" opacity="0.9"/>`);
    // capuche / col
    out.push(`<path d="M -60 ${sh - 4} Q 0 ${sh + 40} 60 ${sh - 4} Q 0 ${sh + 14} -60 ${sh - 4} Z" fill="${shade(p.top, -0.22)}" stroke="${INK}" stroke-width="4"/>`);
    if (!p.stripe && p.who !== 'ines' && p.who !== 'mom') out.push(`<path d="M -16 ${sh + 20} L -20 ${sh + 90} M 16 ${sh + 20} L 20 ${sh + 90}" stroke="#f6efe2" stroke-width="5" stroke-linecap="round"/>`);
    if (p.straps) out.push(`<path d="M -74 ${sh} Q -64 ${sh + 100} -70 ${hip - 20} M 74 ${sh} Q 64 ${sh + 100} 70 ${hip - 20}" stroke="${p.straps}" stroke-width="16" fill="none" stroke-linecap="round"/>`);
  }
  out.push(`</g>`);
  // bras (IK)
  const hx = 112 + (wx - 1) * 130;
  const hands = Object.assign({ L: [-hx, -212], R: [hx, -212] }, p.hands || {});
  const armOut = [];
  for (const [side, sd] of [['L', -1], ['R', 1]]) {
    const S = [sd * 80 * wx, sh + 22];
    let T = hands[side]; T = [T[0], T[1] + (p.handsFollowDrop === false ? 0 : drop)];
    const [E, Hh] = ik(S, T, 118, 116, sd === 1 ? -1 : 1);
    // si la main est au-dessus du coude, plier vers l'extérieur
    armOut.push(`<path d="M ${S[0]} ${S[1]} L ${E[0].toFixed(1)} ${E[1].toFixed(1)} L ${Hh[0].toFixed(1)} ${Hh[1].toFixed(1)}" stroke="${stroke}" stroke-width="${p.build === 'fort' ? 66 : 54}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
    armOut.push(`<path d="M ${S[0]} ${S[1]} L ${E[0].toFixed(1)} ${E[1].toFixed(1)} L ${Hh[0].toFixed(1)} ${Hh[1].toFixed(1)}" stroke="${F(p.top)}" stroke-width="${p.build === 'fort' ? 54 : 42}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
    armOut.push(`<circle cx="${Hh[0].toFixed(1)}" cy="${Hh[1].toFixed(1)}" r="24" fill="${F(p.skin)}" stroke="${stroke}" stroke-width="5"/>`);
    p['_h' + side] = Hh;
  }
  // tête
  const headY = sh - 122;
  const tilt = p.tilt || 0;
  let head = `<g transform="translate(0 ${headY}) rotate(${tilt})">`;
  head += `<rect x="-26" y="70" width="52" height="60" rx="16" fill="${F(shade(p.skin, -0.12))}" stroke="${stroke}" stroke-width="5"/>`;
  if (sil) {
    head += `<ellipse cx="0" cy="0" rx="104" ry="112" fill="${sil}"/>`;
    if (p.hairStyle === 'bun') head += `<circle cx="0" cy="-128" r="40" fill="${sil}"/>`;
    head += `<path d="${hairPath(p.hairStyle)}" fill="${sil}"/>`;
    if (p.cap) head += `<path d="M 40 -62 Q 120 -70 150 -40 Q 110 -36 70 -44 Z" fill="${sil}"/>`;
  } else head += face(p, p.mood || 'neutral', lt, id);
  head += `</g>`;
  // ordre : bras arrière si mains devant le visage => on dessine tête puis bras
  const handsUp = (hands.L[1] < -330 || hands.R[1] < -330);
  if (handsUp) { out.push(head); out.push(armOut.join('')); }
  else { out.push(armOut.join('')); out.push(head); }
  // accessoires tenus
  if (p.prop) out.push(propAt(p.prop, p._hR, p, lt));
  if (p.propL) out.push(propAt(p.propL, p._hL, p, lt));
  out.push(`</g>`);
  return out.join('');
}

function propAt(kind, h, p, lt) {
  const [x, y] = h;
  if (kind === 'sandwich') return `<g transform="translate(${x - 10} ${y - 30}) rotate(-12)"><path d="M -46 10 Q -50 -26 0 -30 Q 50 -26 46 10 Z" fill="#E8B872" stroke="${INK}" stroke-width="5"/><rect x="-48" y="6" width="96" height="12" rx="5" fill="#7BC96F" stroke="${INK}" stroke-width="4"/><rect x="-46" y="16" width="92" height="12" rx="5" fill="#F08A7C" stroke="${INK}" stroke-width="4"/><path d="M -46 28 L 46 28 Q 44 46 0 46 Q -44 46 -46 28 Z" fill="#E8B872" stroke="${INK}" stroke-width="5"/><circle cx="40" cy="-14" r="14" fill="#2b1d2b" opacity="0.0"/></g>`;
  if (kind === 'phone') {
    const glow = 0.55 + Math.sin(lt * 3) * 0.08;
    return `<g transform="translate(${x} ${y - 40}) rotate(-6)"><rect x="-34" y="-60" width="68" height="120" rx="12" fill="#15131f" stroke="${INK}" stroke-width="5"/><rect x="-27" y="-52" width="54" height="104" rx="6" fill="#9be7ff" opacity="${glow.toFixed(2)}"/></g>`;
  }
  return '';
}

/* ---------- décors (monde 1080x1920) ---------- */
function bgGrad(id, a, b) { return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`; }
function vignette(op = 0.55) { return `<rect x="-200" y="-200" width="1480" height="2320" fill="url(#vig)" opacity="${op}"/>`; }
function laughText(x, y, rot, lt, d = 0, txt = 'HAHA', col = '#FFD23F', size = 70) {
  const k = popScale(lt, d, 0.2); if (!k) return '';
  const wob = Math.sin(lt * 18 + x) * 3;
  return `<g transform="translate(${x} ${y + wob}) rotate(${rot}) scale(${k})"><text x="0" y="0" text-anchor="middle" font-family="Anton" font-size="${size}" fill="${col}" stroke="${INK}" stroke-width="10" paint-order="stroke" letter-spacing="2">${txt}</text></g>`;
}

function crowd(lt, n, y0, s0, color, seed = 1, laugh = false) {
  let o = '';
  const styles = ['short', 'fade', 'bun', 'long', 'short', 'mop'];
  for (let i = 0; i < n; i++) {
    const x = 90 + i * (900 / Math.max(1, n - 1)) + (rnd(i + seed) - 0.5) * 60;
    const yy = y0 + rnd(i * 3 + seed) * 40;
    const bob = laugh ? Math.abs(Math.sin(lt * 9 + i)) * 10 : 0;
    o += person({ who: 'kid', x, y: yy - bob, s: s0 * (0.9 + rnd(i * 7 + seed) * 0.2), silhouette: color, hairStyle: styles[(i + seed) % styles.length], cap: (i + seed) % 4 === 0 ? '#000' : null, noShadow: true }, lt);
  }
  return o;
}

let CHARS = [];
const TOK = '<!--CHAR-->';
function P(spec, lt) {
  const p = Object.assign({}, CAST[spec.who || 'tim'] || {}, spec);
  if (p.silhouette || !window.ENGINE3D || (STORY && STORY.flat2d)) return person(spec, lt);
  const bp = (lt + rnd(CHARS.length + 1 + (p.seed || 0)) * 3) % 3.4; p.blink = bp < 0.13 ? 1 : 0;
  CHARS.push(p);
  const s = (p.s || 1) * (p.tall || 1), pose = p.pose || 'stand';
  const sh = p.noShadow ? '' : `<ellipse cx="${p.x}" cy="${p.y + (pose === 'floor' ? 70 : 8) * s}" rx="${(pose === 'floor' ? 210 : p.build === 'fort' ? 175 : 140) * s}" ry="${26 * s}" fill="#000" opacity="0.28" filter="url(#soft)"/>`;
  return sh + TOK;
}
const SCENES = {};

SCENES.toilet = (b, lt) => {
  let o = `<rect x="-200" y="-200" width="1480" height="2320" fill="#9DB8AA"/>`;
  // carrelage mur du fond
  for (let y = 0; y < 1500; y += 90) for (let x = 180; x < 900; x += 90) o += `<rect x="${x + 3}" y="${y + 3}" width="84" height="84" fill="${(x / 90 + y / 90) % 2 ? '#A8C4B6' : '#A2BEB0'}"/>`;
  // cloisons latérales (perspective)
  o += `<path d="M -200 -200 L 180 0 L 180 1520 L -200 1900 Z" fill="#6F8F8C" stroke="${INK}" stroke-width="6"/>`;
  o += `<path d="M 1280 -200 L 900 0 L 900 1520 L 1280 1900 Z" fill="#668784" stroke="${INK}" stroke-width="6"/>`;
  // graffitis
  o += `<g transform="translate(60 700) rotate(-8) skewY(12)"><text font-family="Anton" font-size="78" fill="none" stroke="#1b1b1b" stroke-width="4" opacity="0.75">TIM TOMBE</text><text y="70" font-family="Inter" font-weight="800" font-size="40" fill="#1b1b1b" opacity="0.6">ptdr</text></g>`;
  o += `<g transform="translate(940 560) rotate(10) skewY(-12)"><text font-family="Inter" font-weight="800" font-size="42" fill="#1b1b1b" opacity="0.55">K + S</text><path d="M 0 30 q 40 30 90 0" stroke="#1b1b1b" stroke-width="4" fill="none" opacity="0.5"/></g>`;
  // patère + sac
  o += `<rect x="930" y="620" width="40" height="16" rx="6" fill="#ccc" stroke="${INK}" stroke-width="4"/>`;
  o += `<path d="M 920 640 Q 900 700 905 840 Q 990 880 1060 840 Q 1065 700 1000 640 Z" fill="#2E4A8A" stroke="${INK}" stroke-width="6"/><rect x="925" y="740" width="110" height="70" rx="16" fill="#26407a" stroke="${INK}" stroke-width="5"/>`;
  // sol
  o += `<path d="M -200 1900 L 180 1520 L 900 1520 L 1280 1900 L 1280 2120 L -200 2120 Z" fill="#7d8c90"/>`;
  for (let i = 0; i < 9; i++) o += `<path d="M ${180 + i * 90} 1520 L ${-200 + i * 185} 2120" stroke="#6b787c" stroke-width="4"/>`;
  // WC
  o += `<path d="M 400 1160 L 680 1160 L 680 1260 L 400 1260 Z" fill="#F2F2F2" stroke="${INK}" stroke-width="6"/>`;
  o += `<path d="M 370 1500 Q 360 1420 400 1380 L 680 1380 Q 720 1420 710 1500 L 650 1700 L 430 1700 Z" fill="#F7F7F7" stroke="${INK}" stroke-width="6"/>`;
  o += `<ellipse cx="540" cy="1390" rx="190" ry="40" fill="#e9e9e9" stroke="${INK}" stroke-width="6"/>`;
  // Timothée assis
  const t = Object.assign({ who: 'tim', x: 540, y: 1650, s: 1.25, pose: 'sit', mood: 'eat', look: [0.3, 0.2], prop: 'sandwich' }, b.tim || {});
  if (t.prop === 'sandwich') {
    const k = (Math.sin(lt * 3.2) + 1) / 2;
    t.hands = { L: [-70, -250], R: [lerp(40, 22, k), lerp(-440, -545, k)] };
  }
  o += P(t, lt);
  // néon froid
  o += `<rect x="340" y="-40" width="400" height="40" rx="12" fill="#eaffff"/><rect x="-200" y="-200" width="1480" height="2320" fill="url(#neon)" opacity="0.55"/>`;
  o += vignette(0.7);
  return o;
};

SCENES.hallway = (b, lt) => {
  let o = `<defs>${bgGrad('hw', '#5B3E9C', '#3A2870')}</defs><rect x="-200" y="-200" width="1480" height="2320" fill="url(#hw)"/>`;
  // mur du fond + fenêtre
  o += `<rect x="330" y="560" width="420" height="640" fill="#4a3488" stroke="${INK}" stroke-width="6"/>`;
  o += `<rect x="410" y="640" width="260" height="300" rx="10" fill="#9fd3ff" stroke="${INK}" stroke-width="6"/><path d="M 540 640 L 540 940 M 410 790 L 670 790" stroke="${INK}" stroke-width="6"/>`;
  // casiers gauche et droite
  for (let i = 0; i < 6; i++) {
    const x0 = -200 + i * 90, x1 = x0 + 90;
    const yT0 = -100 + i * 110, yB0 = 1900 - i * 120;
    o += `<path d="M ${x0} ${yT0} L ${x1} ${yT0 + 110} L ${x1} ${yB0 - 120} L ${x0} ${yB0} Z" fill="${i % 2 ? '#7C5CD6' : '#7353CC'}" stroke="${INK}" stroke-width="5"/>`;
    o += `<path d="M ${x0 + 30} ${yT0 + 130} l 0 40 M ${x0 + 30} ${yT0 + 200} l 0 40" stroke="#2a1d55" stroke-width="5"/>`;
    const X0 = 1280 - i * 90, X1 = X0 - 90;
    o += `<path d="M ${X0} ${yT0} L ${X1} ${yT0 + 110} L ${X1} ${yB0 - 120} L ${X0} ${yB0} Z" fill="${i % 2 ? '#6E4FC4' : '#6447BA'}" stroke="${INK}" stroke-width="5"/>`;
  }
  o += `<path d="M 330 1200 L 750 1200 L 1280 1900 L 1280 2200 L -200 2200 L -200 1900 Z" fill="#2B1E52"/>`;
  o += `<path d="M 470 1200 L 610 1200 L 760 2200 L 320 2200 Z" fill="#fff" opacity="0.06"/>`;
  // affiche
  o += `<g transform="translate(250 640) skewY(-28)"><rect width="66" height="110" fill="#FF5FA2" stroke="${INK}" stroke-width="5"/><text x="33" y="60" text-anchor="middle" font-family="Anton" font-size="26" fill="#fff">CLUB</text></g>`;
  if (b.crowd) o += crowd(lt, 5, 1380, 0.62, '#1a1236', 3, b.crowd === 'laugh' || b.crowd === 'insult');
  const t = Object.assign({ who: 'tim', x: 540, y: 1700, s: 1.18, pose: 'stand', mood: 'neutral' }, b.tim || {});
  let ky = null, k2 = 0;
  if (b.kylian) {
    ky = Object.assign({ who: 'kylian', x: 830, y: 1720, s: 1.08, mood: b.act === 'laugh' ? 'laugh' : 'smirk', look: [-0.8, 0], hands: { L: [-150, -330], R: [112, -212] } }, b.kylian === true ? {} : b.kylian);
    if (b.act === 'shove') {
      const k = clamp(lt / 0.3, 0, 1); k2 = clamp((lt - 0.22) / 0.35, 0, 1);
      ky.x = lerp(1060, 760, easeOut(k)); ky.hands = { L: [lerp(-150, -300, k), -390], R: [lerp(150, -220, k), -360] };
      if (k2 > 0) { t.x -= 230 * easeOut(k2); t.tilt = -24 * easeOut(k2); t.mood = 'shock'; t.glassesAskew = k2 > 0.5; t.look = [0.8, 0]; }
    }
    if (b.act === 'laugh') ky.y -= Math.abs(Math.sin(lt * 9)) * 12;
  }
  if (b.tim !== false) o += P(t, lt);
  if (ky) o += P(ky, lt);
  if (b.coach) o += P(Object.assign({ who: b.coach === 'hood' ? 'mystery' : 'coach', x: 830, y: 1720, s: 1.05, look: [-0.7, 0], mood: 'soft' }, typeof b.coach === 'object' ? b.coach : {}), lt);
  if (k2 > 0) o += laughText(200, 1000, -14, lt, 0.22, 'BAM', '#fff', 110);
  if (b.crowd === 'insult') { const w = b.words || ['BOUFFON', 'LA HONTE', 'TIM-TOMBE', 'BINOCLARD']; const P = [[210, 1020, -12, '#FF5FA2'], [860, 960, 10, '#FFD23F'], [800, 1250, -6, '#FF5FA2'], [240, 1300, 8, '#FFD23F']];
    w.slice(0, 4).forEach((x, i) => { o += laughText(P[i][0], P[i][1], P[i][2], lt, 0.05 + i * 0.22, x, P[i][3], 62); }); }
  if (b.crowd === 'laugh') { o += laughText(200, 1060, -12, lt, 0.1) + laughText(860, 980, 10, lt, 0.25) + laughText(780, 1250, -6, lt, 0.4, 'MDR', '#FF5FA2'); }
  if (b.crowd === 'whisper') { o += laughText(230, 1100, -8, lt, 0.1, 'pss...', '#fff', 56) + laughText(850, 1060, 8, lt, 0.35, 'c lui', '#fff', 56); }
  o += vignette(0.6);
  return o;
};

SCENES.gym = (b, lt) => {
  let o = `<rect x="-200" y="-200" width="1480" height="2320" fill="#3B5BA8"/>`;
  for (let i = 0; i < 5; i++) o += `<rect x="${-100 + i * 260}" y="120" width="170" height="260" fill="#cfe8ff" stroke="${INK}" stroke-width="6"/><path d="M ${-15 + i * 260} 120 L ${-15 + i * 260} 380" stroke="${INK}" stroke-width="5"/>`;
  o += `<rect x="-200" y="700" width="1480" height="40" fill="#fff" opacity="0.85"/>`;
  o += `<rect x="440" y="420" width="200" height="140" fill="#fff" stroke="${INK}" stroke-width="6"/><rect x="500" y="490" width="80" height="50" fill="none" stroke="#e24a3b" stroke-width="6"/><path d="M 470 560 L 610 560 L 590 640 L 490 640 Z" fill="none" stroke="#eee" stroke-width="4"/>`;
  o += `<path d="M -200 1150 L 1280 1150 L 1280 2200 L -200 2200 Z" fill="#C98B4E"/>`;
  for (let i = 0; i < 14; i++) o += `<path d="M ${-200 + i * 110} 1150 L ${-500 + i * 160} 2200" stroke="#b77a40" stroke-width="5"/>`;
  o += `<ellipse cx="540" cy="1500" rx="300" ry="90" fill="none" stroke="#fff" stroke-width="8" opacity="0.8"/><path d="M -200 1500 L 1280 1500" stroke="#fff" stroke-width="8" opacity="0.8"/>`;
  const act = b.act || '';
  if (b.mats) o += `<path d="M 40 1380 L 1040 1380 L 1180 1900 L -100 1900 Z" fill="#2f6fd0" stroke="${INK}" stroke-width="8"/><path d="M 540 1380 L 540 1900" stroke="#255bb0" stroke-width="8"/>`;
  if (b.crowd) o += crowd(lt, 6, 1330, 0.55, '#24305e', 7, b.crowd === 'laugh');
  if (b.kylian) {
    const ky = Object.assign({ who: 'kylian', x: 830, y: 1620, s: 1.0, mood: b.crowd === 'laugh' || act === 'laugh' ? 'laugh' : 'smirk', look: [-0.8, 0], hands: { L: [-230, -470], R: [96, -260] } }, b.kylian === true ? {} : b.kylian);
    if (act === 'laugh') ky.y -= Math.abs(Math.sin(lt * 9)) * 12;
    o += P(ky, lt);
  }
  // Timothée
  let ball = '';
  let t = Object.assign({ who: 'tim', x: b.kylian ? 330 : 540, y: 1700, s: 1.1, pose: 'stand', mood: 'neutral', look: [-0.6, -0.2] }, b.tim || {});
  if (act === 'hit') {
    const k = clamp(lt / 0.55, 0, 1);
    // ballon qui arrive de la gauche
    const bx = lerp(-150, t.x - 10, easeOut(k)), by = lerp(700, 1700 - 700 * t.s, k);
    if (k < 1) ball += `<g transform="translate(${bx} ${by}) rotate(${lt * 600})"><circle r="70" fill="#E23B3B" stroke="${INK}" stroke-width="7"/><path d="M -70 0 Q 0 30 70 0 M 0 -70 Q -30 0 0 70" stroke="#a51d1d" stroke-width="6" fill="none"/></g>`;
    if (k >= 1) {
      const k2 = clamp((lt - 0.55) / 0.5, 0, 1);
      t.tilt = lerp(0, -28, easeOut(k2)); t.mood = 'shock'; t.glassesAskew = true;
      t.x += lerp(0, -30, k2);
      ball += `<g transform="translate(${lerp(t.x, t.x + 380, k2)} ${lerp(1700 - 720 * t.s, 1000, k2)}) rotate(${lt * 500})"><circle r="70" fill="#E23B3B" stroke="${INK}" stroke-width="7"/></g>`;
      ball += laughText(t.x - 120, 1700 - 860 * t.s, -15, lt, 0.55, 'BOUM', '#fff', 90);
    } else t.mood = 'shock';
  }
  // sac de frappe suspendu (b.bag : true | {x}) ; b.punch : Timothée frappe (le sac bouge si b.bagHit)
  if (b.bag) {
    const bx = (b.bag.x || 800), hk = b.bagHit ? clamp((lt - 0.18) / 1.6, 0, 1) : 0;
    const ang = b.bagHit && lt > 0.18 ? Math.sin(hk * 14) * 9 * (1 - hk) * (b.bagHit === 'big' ? 2 : 1) : 0;
    o += `<g transform="translate(${bx} 560) rotate(${ang.toFixed(2)})"><path d="M 0 -800 L 0 260" stroke="#555" stroke-width="12" stroke-dasharray="22 10"/><rect x="-120" y="260" width="240" height="560" rx="70" fill="#B7312C" stroke="${INK}" stroke-width="9"/><rect x="-120" y="330" width="240" height="40" fill="#8f2420" stroke="${INK}" stroke-width="6"/><rect x="-120" y="710" width="240" height="40" fill="#8f2420" stroke="${INK}" stroke-width="6"/><path d="M -70 420 Q -84 540 -70 660" stroke="#e46a63" stroke-width="12" fill="none" stroke-linecap="round"/></g>`;
  }
  if (b.punch) {
    const pk = b.punch === 'hold' ? 1 : clamp(Math.sin(clamp(lt / 0.32, 0, 1) * Math.PI), 0, 1);
    t.hands = { L: [-60, -400], R: [lerp(90, 250, pk), lerp(-400, -430, pk)] };
  }
  if (b.coach) o += P(Object.assign({ who: 'coach', x: 860, y: 1660, s: 1.0, look: [-0.7, 0], mood: 'soft' }, typeof b.coach === 'object' ? b.coach : {}), lt);
  if (b.tim !== false) o += P(t, lt);
  // gants de boxe rouges sur les mains de Timothée (dessinés devant)
  if (b.gloves && b.tim !== false) {
    const s = (t.s || 1), hx = 112, hd = Object.assign({ L: [-hx, -212], R: [hx, -212] }, t.hands || {});
    const pz = t.pose === 'floor' ? 0 : 0;
    for (const sd of ['L', 'R']) { const gx = t.x + hd[sd][0] * s, gy = t.y + (hd[sd][1] + pz) * s; o += `<g transform="translate(${gx.toFixed(1)} ${gy.toFixed(1)}) scale(${(0.62 * s).toFixed(2)}) ${sd === 'L' ? 'scale(-1 1)' : ''}">${ICONS.gant}</g>`; }
  }
  o += ball;
  if (b.hero) o += `<g filter="url(#herorim)">${person({ who: 'kid', x: 600, y: 1640, s: 1.25, silhouette: '#0b0a12', hairStyle: 'short', noShadow: true, hands: { L: [-150, -300], R: [150, -300] } }, lt)}</g>` + laughText(600, 560, 0, lt, 0.3, '???', '#FFD23F', 150);
  if (b.crowd === 'laugh') o += laughText(170, 1120, -10, lt, 0.05) + laughText(560, 1040, 6, lt, 0.2, 'MDRRR', '#FF5FA2') + laughText(930, 1150, 12, lt, 0.35);
  if (act === 'hit') { o += `<path d="M 330 960 l 0 0" />`; }
  o += vignette(0.55);
  return o;
};

SCENES.classroom = (b, lt) => {
  let o = `<rect x="-200" y="-200" width="1480" height="2320" fill="#E7C98F"/>`;
  o += `<rect x="-200" y="-200" width="1480" height="1100" fill="#D9B97E"/>`;
  o += `<rect x="120" y="180" width="840" height="430" rx="10" fill="#2E4A3E" stroke="#6b4a2a" stroke-width="22"/>`;
  o += `<text x="170" y="330" font-family="Inter" font-weight="700" font-size="46" fill="#f4f4ea" opacity="0.85">Mardi 14 octobre</text><text x="170" y="410" font-family="Inter" font-weight="700" font-size="40" fill="#f4f4ea" opacity="0.7">4e B — Histoire</text>`;
  o += `<path d="M 170 480 q 60 -30 120 0 t 120 0" stroke="#f4f4ea" stroke-width="5" fill="none" opacity="0.5"/>`;
  o += `<rect x="-200" y="900" width="1480" height="1400" fill="#B98552"/>`;
  // rangées de tables + silhouettes
  if (b.crowd !== false) o += crowd(lt, 5, 1080, 0.48, '#4b3424', 11, false);
  o += `<path d="M -40 1000 L 1120 1000 L 1140 1060 L -60 1060 Z" fill="#8a5a33" stroke="${INK}" stroke-width="5"/>`;
  if (b.ines) {
    const ip = Object.assign({ who: 'ines', x: 790, y: 1560, s: 0.95, pose: 'sit', mood: 'sad', look: [-0.8, 0] }, b.ines === true ? {} : b.ines);
    o += P(ip, lt);
  }
  const t = Object.assign({ who: 'tim', x: b.ines ? 300 : 540, y: 1640, s: 1.05, pose: 'sit', mood: 'sad', look: [0, 0.5], hands: { L: [-60, -300], R: [60, -300] } }, b.tim || {});
  if (b.tim !== false) o += P(t, lt);
  // table au premier plan
  o += `<path d="M -120 1440 L 1200 1440 L 1240 1560 L -160 1560 Z" fill="#a8743f" stroke="${INK}" stroke-width="6"/><rect x="-160" y="1560" width="1400" height="40" fill="#7a5028" stroke="${INK}" stroke-width="6"/>`;
  if (b.crowd === 'whisper') o += laughText(220, 930, -8, lt, 0.1, 'pss...', '#fff', 58) + laughText(560, 880, 4, lt, 0.3, 'tim-tombe', '#FF5FA2', 58) + laughText(880, 940, 9, lt, 0.5, 'hihi', '#fff', 58);
  o += vignette(0.5);
  return o;
};

SCENES.bedroom = (b, lt) => {
  let o = `<defs>${bgGrad('br', '#25295A', '#141633')}</defs><rect x="-200" y="-200" width="1480" height="2320" fill="url(#br)"/>`;
  // fenêtre lune
  o += `<rect x="640" y="200" width="330" height="420" rx="14" fill="#0d1030" stroke="${INK}" stroke-width="8"/><circle cx="860" cy="320" r="56" fill="#fff6d6"/><circle cx="838" cy="306" r="56" fill="#0d1030"/>`;
  for (let i = 0; i < 9; i++) { const tw = 0.5 + 0.5 * Math.sin(lt * 3 + i); o += `<circle cx="${670 + rnd(i) * 280}" cy="${230 + rnd(i + 9) * 360}" r="${3 + rnd(i + 3) * 3}" fill="#fff" opacity="${tw.toFixed(2)}"/>`; }
  o += `<path d="M 805 200 L 805 620 M 640 410 L 970 410" stroke="${INK}" stroke-width="8"/>`;
  // dessins de dragons au mur
  const torn = b.wallTorn;
  for (let i = 0; i < 3; i++) {
    const x = 110 + i * 170, y = 300 + (i % 2) * 90;
    o += `<g transform="translate(${x} ${y}) rotate(${(i - 1) * 5})"><rect width="140" height="180" fill="#f3ecd9" stroke="${INK}" stroke-width="5"/>${torn ? `<path d="M 0 90 L 20 80 L 40 100 L 60 78 L 80 98 L 100 82 L 120 100 L 140 86 L 140 180 L 0 180 Z" fill="#25295A"/>` : ''}${dragonDoodle(70, torn ? 50 : 90, 0.45)}</g>`;
  }
  // lit
  o += `<rect x="40" y="980" width="1000" height="160" rx="30" fill="#3b2a5a" stroke="${INK}" stroke-width="8"/>`;
  o += `<path d="M 250 1010 Q 540 960 830 1010 Q 850 1090 830 1150 Q 540 1110 250 1150 Q 230 1090 250 1010 Z" fill="#e9e3f5" stroke="${INK}" stroke-width="7"/>`;
  const t = Object.assign({ who: 'tim', x: 540, y: 1640, s: 1.2, pose: 'sit', mood: 'sad', look: [0, 0.6], prop: 'phone', hands: { L: [-30, -340], R: [30, -350] } }, b.tim || {});
  o += P(t, lt);
  // couverture sur les jambes
  o += `<path d="M -100 1330 Q 200 1250 540 1300 Q 880 1250 1180 1330 L 1180 2200 L -100 2200 Z" fill="#5B4B8A" stroke="${INK}" stroke-width="8"/>`;
  o += `<path d="M 100 1420 Q 540 1360 980 1420" stroke="#6d5da0" stroke-width="10" fill="none"/>`;
  // lueur du téléphone
  if (t.prop === 'phone') o += `<ellipse cx="540" cy="1000" rx="420" ry="520" fill="url(#phoneglow)" opacity="${(0.55 + Math.sin(lt * 3) * 0.06).toFixed(2)}"/>`;
  if (b.zzz) o += laughText(820, 900, 0, lt, 0.1, '23:47', '#9be7ff', 64);
  o += vignette(0.75);
  return o;
};

function dragonDoodle(cx, cy, s) {
  return `<g transform="translate(${cx} ${cy}) scale(${s})" fill="none" stroke="#2b5e3a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
  <path d="M -80 40 Q -40 -10 0 20 Q 40 50 80 10" fill="#7fd18b"/>
  <circle cx="90" cy="0" r="26" fill="#7fd18b"/><circle cx="98" cy="-6" r="5" fill="#222" stroke="none"/>
  <path d="M 104 -22 L 116 -44 M 84 -24 L 86 -48"/>
  <path d="M -20 10 L -60 -70 L 10 -20 L 30 -80 L 40 10" fill="#a4e3ac"/>
  <path d="M -80 40 Q -120 60 -110 20 Q -100 0 -120 -10"/>
  <path d="M 118 6 Q 140 0 150 -10 M 118 12 Q 145 14 156 6" stroke="#ff7a3c"/></g>`;
}

SCENES.cantine = (b, lt) => {
  let o = `<rect x="-200" y="-200" width="1480" height="2320" fill="#F1E3C4"/>`;
  for (let y = 0; y < 1100; y += 80) for (let x = -200; x < 1300; x += 80) o += `<rect x="${x + 3}" y="${y + 3}" width="74" height="74" fill="${(x / 80 + y / 80) % 2 ? '#EADBB9' : '#E5D4AF'}"/>`;
  o += `<rect x="-200" y="230" width="1480" height="70" fill="#C9423A"/><text x="540" y="282" text-anchor="middle" font-family="Anton" font-size="52" fill="#fff" letter-spacing="6">SELF · CANTINE</text>`;
  o += `<rect x="-200" y="1100" width="1480" height="1200" fill="#B9A27A"/>`;
  if (b.lady) {
    o += P(Object.assign({ who: 'lady', x: 540, y: 1760, s: 1.25, mood: 'neutral', look: [0, 0], hands: { L: [-150, -330], R: [150, -330] } }, b.lady === true ? {} : b.lady), lt);
    o += `<rect x="-200" y="1250" width="1480" height="90" fill="#c8ced6" stroke="${INK}" stroke-width="8"/><rect x="-200" y="1340" width="1480" height="900" fill="#9aa3ae" stroke="${INK}" stroke-width="8"/>`;
    for (let i = 0; i < 4; i++) o += `<g transform="translate(${130 + i * 270} 1270)"><rect x="-100" y="-30" width="200" height="60" rx="10" fill="#7d8794" stroke="${INK}" stroke-width="5"/><ellipse cx="0" cy="-34" rx="80" ry="26" fill="${['#E9B44C', '#7BC96F', '#E86A4A', '#F4E3B2'][i]}" stroke="${INK}" stroke-width="5"/></g>`;
    if (b.bubble) o += laughText(600, 720, 6, lt, 0.15, b.bubble, '#fff', 90);
  } else {
    o += `<path d="M 60 1180 L 1020 1180 L 1080 1260 L 0 1260 Z" fill="#9b7b52" stroke="${INK}" stroke-width="6"/>`;
    if (b.crowd !== false) o += crowd(lt, 5, 1250, 0.5, '#6b5638', 21, false);
    const t = Object.assign({ who: 'tim', x: 540, y: 1700, s: 1.1, pose: 'sit', mood: 'sad', look: [0, 0.5], hands: { L: [-90, -300], R: [90, -300] } }, b.tim || {});
    o += P(t, lt);
    o += `<path d="M -120 1460 L 1200 1460 L 1240 1580 L -160 1580 Z" fill="#c9b48c" stroke="${INK}" stroke-width="6"/><rect x="-160" y="1580" width="1400" height="40" fill="#8f7a55" stroke="${INK}" stroke-width="6"/>`;
    o += `<g transform="translate(540 1440)"><rect x="-170" y="-20" width="340" height="40" rx="8" fill="#8fa3b8" stroke="${INK}" stroke-width="6"/><ellipse cx="-70" cy="-26" rx="60" ry="22" fill="#E9B44C" stroke="${INK}" stroke-width="5"/><ellipse cx="70" cy="-26" rx="50" ry="20" fill="#7BC96F" stroke="${INK}" stroke-width="5"/></g>`;
  }
  o += vignette(0.5);
  return o;
};

SCENES.portrait = (b, lt) => {
  // fond pour photo de profil / miniature : rayons colorés + halo
  const c1 = b.bg1 || '#FFD23F', c2 = b.bg2 || '#FF9A3C';
  let o = `<rect x="-200" y="-200" width="1480" height="2320" fill="${c1}"/><g transform="translate(540 900)">`;
  for (let i = 0; i < 20; i++) { const a0 = i / 20 * 2 * Math.PI, a1 = (i + 0.5) / 20 * 2 * Math.PI; o += `<path d="M 0 0 L ${Math.cos(a0) * 2000} ${Math.sin(a0) * 2000} L ${Math.cos(a1) * 2000} ${Math.sin(a1) * 2000} Z" fill="${c2}"/>`; }
  o += `</g><circle cx="540" cy="900" r="430" fill="#fff" opacity="0.35"/>`;
  if (b.mysteryBack) o += P(Object.assign({ who: 'mystery', x: 860, y: 1900, s: 1.5, z: -500, look: [-0.5, 0] }, b.mysteryBack === true ? {} : b.mysteryBack), lt);
  o += P(Object.assign({ who: 'tim', x: 540, y: 1840, s: 1.62, mood: 'happy', look: [0, 0] }, b.tim || {}), lt);
  return o;
};

SCENES.trash = (b, lt) => {
  let o = `<defs>${bgGrad('tr', '#4a3488', '#2B1E52')}</defs><rect x="-200" y="-200" width="1480" height="2320" fill="url(#tr)"/>`;
  o += `<rect x="-200" y="1300" width="1480" height="1000" fill="#2B1E52"/>`;
  // sac qui dépasse
  o += `<g transform="translate(540 860) rotate(-14)"><path d="M -150 120 Q -170 -120 0 -150 Q 170 -120 150 120 Z" fill="#2E4A8A" stroke="${INK}" stroke-width="8"/><rect x="-100" y="-20" width="200" height="120" rx="26" fill="#26407a" stroke="${INK}" stroke-width="7"/><path d="M -120 -110 Q -200 -260 -60 -250" stroke="#C8423B" stroke-width="22" fill="none" stroke-linecap="round"/><text x="0" y="52" text-anchor="middle" font-family="Anton" font-size="40" fill="#E9B44C">TIM</text></g>`;
  // poubelle
  o += `<path d="M 290 960 L 790 960 L 740 1640 L 340 1640 Z" fill="#8f97a3" stroke="${INK}" stroke-width="8"/>`;
  for (let i = 0; i < 5; i++) o += `<path d="M ${360 + i * 90} 1010 L ${375 + i * 82} 1590" stroke="#7a828e" stroke-width="10"/>`;
  o += `<rect x="260" y="920" width="560" height="60" rx="14" fill="#a5adb9" stroke="${INK}" stroke-width="8"/>`;
  o += `<g transform="translate(330 900) rotate(-20)"><path d="M 0 0 L 90 -10 L 100 60 L 10 70 Z" fill="#f3ecd9" stroke="${INK}" stroke-width="5"/></g><g transform="translate(700 890) rotate(25)"><path d="M 0 0 L 80 0 L 70 60 L -6 54 Z" fill="#ffefb0" stroke="${INK}" stroke-width="5"/></g>`;
  o += vignette(0.6);
  return o;
};

SCENES.notebook = (b, lt) => {
  let o = `<rect x="-200" y="-200" width="1480" height="2320" fill="#8a5a33"/>`;
  for (let i = 0; i < 12; i++) o += `<path d="M -200 ${i * 200} Q 540 ${i * 200 + 40} 1280 ${i * 200}" stroke="#7a4e2b" stroke-width="10" fill="none"/>`;
  const closed = b.closed;
  if (closed) {
    o += `<g transform="translate(540 980) rotate(-6)"><rect x="-300" y="-400" width="600" height="800" rx="22" fill="#2f5f4a" stroke="${INK}" stroke-width="10"/><rect x="-300" y="-400" width="60" height="800" fill="#244a39" stroke="${INK}" stroke-width="8"/><rect x="-140" y="-250" width="340" height="120" rx="10" fill="#f3ecd9" stroke="${INK}" stroke-width="6"/><text x="30" y="-172" text-anchor="middle" font-family="Anton" font-size="56" fill="#2b2b2b">DRAGONS</text><text x="30" y="-90" text-anchor="middle" font-family="Inter" font-weight="800" font-size="34" fill="#f3ecd9" opacity="0.8">TOME 3</text></g>`;
  } else {
    const torn = b.torn, k = torn ? clamp(lt / 0.6, 0, 1) : 0;
    o += `<g transform="translate(540 960) rotate(-3)"><rect x="-420" y="-520" width="840" height="1040" rx="16" fill="#e9e1cc" stroke="${INK}" stroke-width="10"/><path d="M 0 -520 L 0 520" stroke="${INK}" stroke-width="6"/>`;
    for (let i = 0; i < 15; i++) o += `<path d="M -400 ${-440 + i * 64} L 400 ${-440 + i * 64}" stroke="#bcd1e6" stroke-width="3"/>`;
    o += `<g>${dragonDoodle(-200, -40, 1.25)}<text x="-210" y="300" text-anchor="middle" font-family="Inter" font-weight="800" font-size="34" fill="#5a4a3a" font-style="italic">Pyros — niv. 99</text></g>`;
    if (torn) {
      o += `<g transform="translate(${lerp(0, 260, easeOut(k))} ${lerp(0, -120, easeOut(k))}) rotate(${lerp(0, 16, easeOut(k))})"><path d="M 0 -520 L 400 -520 L 420 -508 L 420 520 L 0 520 L 20 440 L -10 360 L 18 280 L -12 200 L 16 120 L -14 40 L 14 -40 L -12 -120 L 16 -200 L -10 -280 L 16 -360 L -6 -440 Z" fill="#efe8d4" stroke="${INK}" stroke-width="8"/>${dragonDoodle(200, -40, 1.1)}</g>`;
      o += `<path d="M 0 -520 L -6 -440 L 16 -360 L -10 -280 L 16 -200 L -12 -120 L 14 -40 L -14 40 L 16 120 L -12 200 L 18 280 L -10 360 L 20 440 L 0 520" stroke="#d9cfb4" stroke-width="10" fill="none" opacity="${k.toFixed(2)}"/>`;
    } else o += `${dragonDoodle(200, 40, 1.0)}`;
    o += `</g>`;
  }
  o += vignette(0.6);
  return o;
};

// Rue à l'aube (6 h du matin) : b.sky night|dawn, b.run (Timothée court, décor qui défile), b.pigeon, b.runner (coureur
// à capuche orange au loin), b.oldman (papi + chien), b.ines, b.kylian, b.bus (le bus s'en va), b.clock "05:59"
function runSwing(t, lt, amp = 1, speed = 9) {
  const a = Math.sin(lt * speed + (t.seed || 0));
  t.pose = 'run'; t.runPh = lt * speed + (t.seed || 0);
  t.y = (t.y || 1700) - Math.abs(Math.cos(lt * speed + (t.seed || 0))) * 18 * amp;
  t.hands = t.hands || { L: [-120 - 20 * a, -300 + 70 * a], R: [120 - 20 * a, -300 - 70 * a] };
  return t;
}
SCENES.street = (b, lt) => {
  const night = b.sky === 'night';
  const top = night ? '#0d1030' : '#1d2a5c', mid = night ? '#1d2147' : '#7b5aa0', low = night ? '#2b2a55' : '#ff9e5e';
  let o = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="0.55" stop-color="${mid}"/><stop offset="1" stop-color="${low}"/></linearGradient>
  <radialGradient id="lampg"><stop offset="0" stop-color="#ffe7a8" stop-opacity="0.75"/><stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/></radialGradient></defs>`;
  o += `<rect x="-200" y="-200" width="1480" height="1400" fill="url(#sky)"/>`;
  if (!night) o += `<circle cx="760" cy="1120" r="150" fill="#ffd27a" opacity="0.85"/>`;
  else o += `<circle cx="820" cy="300" r="60" fill="#fff6d6"/><circle cx="798" cy="286" r="60" fill="${top}"/>`;
  const sc = b.run ? (lt * 260) % 1480 : 0;
  // immeubles (défilent en parallaxe quand il court)
  for (let r = 0; r < 2; r++) {
    const col = r ? (night ? '#14163a' : '#3b2f5e') : (night ? '#1c1f4a' : '#4c3d73');
    for (let i = -1; i < 9; i++) {
      const w = 190 + rnd(i * 5 + r) * 90, h = 380 + rnd(i * 11 + r * 3) * 420 - r * 120;
      let x = -200 + i * 220 + r * 80 - (sc * (r ? 0.5 : 0.25)) % 220;
      const y = 1180 - h;
      o += `<rect x="${x}" y="${y}" width="${w}" height="${h + 20}" fill="${col}" stroke="${INK}" stroke-width="5"/>`;
      for (let wy = y + 40; wy < 1130; wy += 80) for (let wx = x + 25; wx < x + w - 40; wx += 60) {
        const lit = rnd(Math.floor(wx * 0.37 + wy * 1.3 + i)) > (night ? 0.78 : 0.86);
        o += `<rect x="${wx}" y="${wy}" width="32" height="44" fill="${lit ? '#ffd77a' : (r ? '#241d40' : '#2e2552')}" opacity="${lit ? 0.95 : 0.8}"/>`;
      }
    }
  }
  // trottoir + route
  o += `<rect x="-200" y="1160" width="1480" height="200" fill="#3a3e55"/>`;
  for (let i = -1; i < 9; i++) { const x = -200 + i * 220 - (sc * 1.0) % 220; o += `<rect x="${x}" y="1250" width="120" height="16" fill="#e9e3c8" opacity="0.8"/>`; }
  o += `<rect x="-200" y="1360" width="1480" height="40" fill="#9a97a8" stroke="${INK}" stroke-width="6"/>`;
  o += `<rect x="-200" y="1400" width="1480" height="900" fill="#6f6c82"/>`;
  for (let i = -1; i < 12; i++) { const x = -200 + i * 160 - (sc * 1.6) % 160; o += `<path d="M ${x} 1400 L ${x - 120} 2200" stroke="#5f5c72" stroke-width="6"/>`; }
  // réverbères
  for (const lx0 of [80, 1000]) {
    const lx = b.run ? ((lx0 - sc * 1.2) % 1480 + 1680) % 1480 - 200 : lx0;
    o += `<rect x="${lx - 12}" y="520" width="24" height="880" fill="#2a2a3a" stroke="${INK}" stroke-width="5"/><path d="M ${lx} 530 q 0 -60 80 -60" stroke="#2a2a3a" stroke-width="20" fill="none"/><rect x="${lx + 50}" y="470" width="80" height="34" rx="10" fill="#ffe7a8" stroke="${INK}" stroke-width="5"/>`;
    o += `<ellipse cx="${lx + 90}" cy="700" rx="${night ? 260 : 170}" ry="${night ? 380 : 260}" fill="url(#lampg)" opacity="${night ? 0.9 : 0.5}"/>`;
  }
  if (b.clock) o += `<g transform="translate(860 300)"><rect x="-170" y="-80" width="340" height="150" rx="22" fill="#111" stroke="${INK}" stroke-width="8"/><text x="0" y="40" text-anchor="middle" font-family="Anton" font-size="110" fill="#ff4f4f">${esc(b.clock)}</text></g>`;
  if (b.bus) {
    const k = clamp(lt / 2.2, 0, 1), bx = lerp(620, 1500, k * k);
    o += `<g transform="translate(${bx} 1060)"><rect x="-260" y="-220" width="560" height="300" rx="30" fill="#2EA36B" stroke="${INK}" stroke-width="8"/>${[0, 1, 2, 3].map(i => `<rect x="${-230 + i * 130}" y="-190" width="105" height="110" rx="10" fill="#bfe6ff" stroke="${INK}" stroke-width="5"/>`).join('')}<text x="20" y="40" text-anchor="middle" font-family="Anton" font-size="52" fill="#fff">COLLÈGE</text><circle cx="-160" cy="90" r="46" fill="#222" stroke="${INK}" stroke-width="6"/><circle cx="180" cy="90" r="46" fill="#222" stroke="${INK}" stroke-width="6"/></g>`;
  }
  // personnages du fond
  if (b.runner) {
    const r = Object.assign({ who: 'mystery', top: '#FF7A1A', pants: '#1b1a24', x: 830, y: 1430, s: 0.62, look: [-0.4, 0], tall: 1.0 }, b.runner === true ? {} : b.runner);
    if (r.run !== false) runSwing(r, lt, 0.6, 8);
    o += P(r, lt);
  }
  if (b.oldman) {
    const om = Object.assign({ who: 'kid', skin: '#e6b896', hair: '#e8e8e8', hairStyle: 'short', beard: true, glasses: true, top: '#7a6a55', pants: '#4a4a55', x: 800, y: 1560, s: 0.85, mood: 'smirk', look: [-0.6, 0] }, b.oldman === true ? {} : b.oldman);
    if (om.run !== false) runSwing(om, lt, 0.5, 6);
    o += P(om, lt);
    const dx = om.x + 170, dy = om.y - 10 - Math.abs(Math.sin(lt * 12)) * 14;
    o += `<g transform="translate(${dx} ${dy})"><ellipse cx="0" cy="-60" rx="80" ry="42" fill="#c98b4e" stroke="${INK}" stroke-width="6"/><circle cx="70" cy="-100" r="38" fill="#c98b4e" stroke="${INK}" stroke-width="6"/><circle cx="84" cy="-108" r="6" fill="#111"/><path d="M 52 -136 q -16 -20 -4 -36" stroke="${INK}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M -50 -26 l -10 30 M -20 -22 l 0 30 M 30 -22 l 6 30 M 56 -26 l 12 28" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M -80 -70 q -40 -20 -50 -60" stroke="${INK}" stroke-width="8" fill="none"/></g>`;
  }
  if (b.ines) {
    const ip = Object.assign({ who: 'ines', top: '#FF7A1A', x: 760, y: 1680, s: 1.0, mood: 'neutral', look: [-0.7, 0] }, b.ines === true ? {} : b.ines);
    if (ip.run) runSwing(ip, lt, 0.8, 9);
    o += P(ip, lt);
  }
  if (b.kylian) {
    const ky = Object.assign({ who: 'kylian', x: 760, y: 1700, s: 1.05, mood: 'shock', look: [0.8, 0] }, b.kylian === true ? {} : b.kylian);
    if (ky.run) runSwing(ky, lt, 1, 11);
    o += P(ky, lt);
  }
  if (b.tim !== false) {
    const t = Object.assign({ who: 'tim', x: 540, y: 1700, s: 1.1, pose: 'stand', mood: 'determined', look: [0.6, 0] }, b.tim || {});
    if (b.run || t.run) runSwing(t, lt, 1, 9);
    o += P(t, lt);
  }
  if (b.pigeon) {
    const pg = Object.assign({ x: 300, y: 1760, s: 1, walk: true }, b.pigeon === true ? {} : b.pigeon);
    const px = pg.x + (pg.dx || 0) * clamp(lt / 1.6, 0, 1), hb = pg.walk ? Math.sin(lt * 14) * 10 : 0;
    o += `<g transform="translate(${px} ${pg.y}) scale(${pg.s})"><ellipse cx="0" cy="-70" rx="78" ry="56" fill="#8f97b0" stroke="${INK}" stroke-width="7"/><path d="M -60 -80 q -70 -10 -90 30 q 50 10 90 -6" fill="#757d96" stroke="${INK}" stroke-width="6"/><g transform="translate(${hb} 0)"><circle cx="70" cy="-130" r="34" fill="#8f97b0" stroke="${INK}" stroke-width="7"/><circle cx="82" cy="-138" r="7" fill="#ff7a1a"/><circle cx="83" cy="-138" r="3" fill="#111"/><path d="M 100 -126 l 26 6 l -26 8 Z" fill="#e9b44c" stroke="${INK}" stroke-width="4"/></g><path d="M 50 -104 q 12 20 0 40" stroke="#5fae8f" stroke-width="12" fill="none"/><path d="M -10 -16 l ${pg.walk ? Math.sin(lt * 14) * 10 : 0} 26 M 20 -16 l ${pg.walk ? -Math.sin(lt * 14) * 10 : 0} 26" stroke="#e98b6a" stroke-width="8" stroke-linecap="round"/></g>`;
  }
  if (b.sweat && b.tim !== false) for (let i = 0; i < 3; i++) { const k = ((lt * 1.4 + i / 3) % 1); o += `<path d="M ${640 + i * 40} ${830 + k * 120} q 12 22 0 34 q -12 -12 0 -34 Z" fill="#9be7ff" stroke="${INK}" stroke-width="4" opacity="${(1 - k).toFixed(2)}"/>`; }
  if (b.speedlines) for (let i = 0; i < 7; i++) { const y = 500 + rnd(i * 3) * 1200, x = ((rnd(i) * 1480 - lt * 2200) % 1480 + 1480) % 1480 - 200; o += `<rect x="${x}" y="${y}" width="${160 + rnd(i + 5) * 200}" height="8" rx="4" fill="#fff" opacity="0.45"/>`; }
  o += vignette(night ? 0.75 : 0.5);
  return o;
};

/* ---------- écrans UI (espace écran) ---------- */
function sunburst(lt, c1 = '#1d1b3f', c2 = '#24224c') {
  let o = `<rect width="${W}" height="${H}" fill="${c1}"/><g transform="translate(540 960) rotate(${lt * 6})">`;
  for (let i = 0; i < 18; i++) o += `<path d="M 0 0 L ${Math.cos(i / 18 * 2 * Math.PI) * 2000} ${Math.sin(i / 18 * 2 * Math.PI) * 2000} L ${Math.cos((i + 0.5) / 18 * 2 * Math.PI) * 2000} ${Math.sin((i + 0.5) / 18 * 2 * Math.PI) * 2000} Z" fill="${c2}"/>`;
  return o + `</g>`;
}

function wrapText(txt, maxChars) {
  const words = String(txt).split(' '); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > maxChars) { if (cur) lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) lines.push(cur); return lines;
}

function chatUI(b, lt) {
  const u = b.ui;
  let o = sunburst(lt);
  const x0 = 150, y0 = 190, w = 780, h = 1080;
  o += `<g transform="translate(0 ${lerp(40, 0, easeOut(lt / 0.25))})">`;
  o += `<rect x="${x0 + 14}" y="${y0 + 18}" width="${w}" height="${h}" rx="44" fill="#000" opacity="0.35"/>`;
  o += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="44" fill="#F6F0E2" stroke="${INK}" stroke-width="8"/>`;
  o += `<path d="M ${x0} ${y0 + 150} L ${x0 + w} ${y0 + 150}" stroke="${INK}" stroke-width="5"/>`;
  const ac = u.avatarColor || '#FF5FA2';
  o += `<circle cx="${x0 + 80}" cy="${y0 + 76}" r="42" fill="${ac}" stroke="${INK}" stroke-width="5"/><text x="${x0 + 80}" y="${y0 + 92}" text-anchor="middle" font-family="Anton" font-size="44" fill="#fff">${esc(u.initial || (u.title || '?')[0])}</text>`;
  o += `<text x="${x0 + 144}" y="${y0 + 72}" font-family="Anton" font-size="46" fill="${INK}" letter-spacing="1">${esc(u.title || '')}</text>`;
  o += `<text x="${x0 + 146}" y="${y0 + 114}" font-family="Inter" font-weight="700" font-size="28" fill="#7a6f88">${esc(u.sub || '')}</text>`;
  const msgs = u.msgs || []; const from = u.animateFrom ?? msgs.length;
  const nNew = msgs.length - from; const span = Math.max(0.35, (b._dur || 2) * 0.8);
  let y = y0 + 200;
  const items = [];
  msgs.forEach((m, i) => {
    let appear = i < from ? -1 : (i - from) * (span / Math.max(1, nNew));
    if (m.typing) appear = i < from ? -1 : appear;
    const k = appear < 0 ? 1 : popScale(lt, appear, 0.2);
    if (k <= 0) return;
    const lines = m.typing ? ['•••'] : wrapText(m.text, 24);
    const bh = 30 + lines.length * 46 + (m.name && !m.me ? 34 : 0);
    const bw = m.typing ? 140 : Math.min(600, 60 + Math.max(...lines.map(l => l.length)) * 23.5);
    const bx = m.me ? x0 + w - 40 - bw : x0 + 40;
    const fill = m.deleted ? '#ddd' : (m.me ? '#5CC8FF' : (m.color || '#FF8FC0'));
    items.push(`<g transform="translate(${bx + bw / 2} ${y + bh / 2}) scale(${k}) translate(${-bw / 2} ${-bh / 2})"><rect width="${bw}" height="${bh}" rx="26" fill="${fill}" stroke="${INK}" stroke-width="5"/>` +
      (m.name && !m.me ? `<text x="24" y="36" font-family="Inter" font-weight="800" font-size="24" fill="${INK}" opacity="0.65">${esc(m.name)}</text>` : '') +
      lines.map((l, j) => `<text x="24" y="${(m.name && !m.me ? 34 : 0) + 56 + j * 46}" font-family="Inter" font-weight="700" font-size="36" fill="${INK}" ${m.deleted ? 'text-decoration="line-through" opacity="0.5"' : ''}>${m.typing ? `<tspan opacity="${(0.4 + 0.6 * Math.abs(Math.sin(lt * 5))).toFixed(2)}">• • •</tspan>` : esc(l)}</text>`).join('') +
      (m.seen ? `<text x="${bw}" y="${bh + 34}" text-anchor="end" font-family="Inter" font-weight="700" font-size="24" fill="#7a6f88">${esc(m.seen)}</text>` : '') + `</g>`);
    y += bh + (m.seen ? 52 : 22);
  });
  // défilement si dépasse
  const over = Math.max(0, y - (y0 + h - 40));
  o += `<clipPath id="chatclip"><rect x="${x0}" y="${y0 + 154}" width="${w}" height="${h - 158}" rx="40"/></clipPath><g clip-path="url(#chatclip)"><g transform="translate(0 ${-over})">${items.join('')}</g></g>`;
  if (u.input) o += `<rect x="${x0 + 30}" y="${y0 + h - 110}" width="${w - 60}" height="80" rx="40" fill="#fff" stroke="${INK}" stroke-width="5"/><text x="${x0 + 70}" y="${y0 + h - 58}" font-family="Inter" font-weight="700" font-size="32" fill="#333">${esc(typedText(u.input, lt, b._dur))}<tspan fill="#5CC8FF">${Math.floor(lt * 2.5) % 2 ? '|' : ''}</tspan></text>`;
  o += `</g>`;
  return o;
}
function typedText(inp, lt, dur) {
  // inp: {text, mode:'type'|'erase'|'retype'}
  const t = inp.text || ''; const k = clamp(lt / Math.max(0.3, (dur || 1) * 0.85), 0, 1);
  if (inp.mode === 'erase') return t.slice(0, Math.round(t.length * (1 - k)));
  if (inp.mode === 'static') return t;
  return t.slice(0, Math.round(t.length * k));
}

function statUI(b, lt) {
  const u = b.ui; let o = sunburst(lt, '#1a1a3a', '#212148');
  const k = easeOut(lt / 0.6);
  o += `<g transform="translate(540 520) scale(${popScale(lt, 0, 0.3)})"><text text-anchor="middle" font-family="Anton" font-size="300" fill="${COL[u.color || 'p']}" stroke="${INK}" stroke-width="16" paint-order="stroke">${esc(u.big)}</text></g>`;
  o += `<text x="540" y="650" text-anchor="middle" font-family="Anton" font-size="58" fill="#fff" letter-spacing="2">${esc(u.label || '')}</text>`;
  const n = u.grid || 20, cols = 5, hi = u.highlight ?? 0;
  for (let i = 0; i < n; i++) {
    const cx = 540 + ((i % cols) - (cols - 1) / 2) * 150, cy = 800 + Math.floor(i / cols) * 170;
    const on = i === hi; const kk = popScale(lt, 0.25 + i * 0.03, 0.2); if (!kk) continue;
    const c = on ? '#FF5FA2' : '#5b5a8a';
    o += `<g transform="translate(${cx} ${cy}) scale(${kk * (on ? 1.15 + Math.sin(lt * 6) * 0.05 : 1)})"><circle cx="0" cy="-30" r="30" fill="${c}" stroke="${INK}" stroke-width="5"/><path d="M -42 50 Q -44 6 0 4 Q 44 6 42 50 Z" fill="${c}" stroke="${INK}" stroke-width="5"/></g>`;
  }
  if (u.source) o += `<text x="540" y="1640" text-anchor="middle" font-family="Inter" font-weight="700" font-size="28" fill="#a7a3d6">${esc(u.source)}</text>`;
  return o;
}

function barUI(b, lt) {
  const u = b.ui; let o = '';
  const v = lerp(u.from || 0, u.to || 50, easeOut(lt / Math.max(0.4, (b._dur || 1) * 0.8)));
  o += `<g transform="translate(70 230)"><rect width="760" height="96" rx="18" fill="#F6F0E2" stroke="${INK}" stroke-width="7"/><text x="30" y="64" font-family="Anton" font-size="44" fill="${INK}">${esc(u.label || 'COURAGE')}</text><rect x="270" y="26" width="380" height="44" rx="22" fill="#d8d2c4" stroke="${INK}" stroke-width="5"/><rect x="272" y="28" width="${(376 * v / 100).toFixed(1)}" height="40" rx="20" fill="${COL[u.color || 'g']}"/><text x="740" y="64" text-anchor="end" font-family="Anton" font-size="40" fill="${INK}">${Math.round(v)}%</text></g>`;
  return o;
}

function choiceUI(b, lt) {
  const u = b.ui; let o = sunburst(lt);
  const cards = u.cards || [];
  cards.forEach((c, i) => {
    const k = popScale(lt, (c.at ?? i * 0.3), 0.3); if (!k) return;
    const cx = i === 0 ? 300 : 780, cy = 940, rot = i === 0 ? -5 : 5;
    const wob = Math.sin(lt * 3 + i) * 2;
    o += `<g transform="translate(${cx} ${cy}) rotate(${rot + wob}) scale(${k})"><rect x="-210" y="-300" width="420" height="600" rx="30" fill="${COL[c.color] || c.color}" stroke="${INK}" stroke-width="9"/><rect x="-170" y="-260" width="340" height="340" rx="16" fill="#2a2450" stroke="${INK}" stroke-width="7"/>`;
    if (c.icon) o += `<g transform="translate(0 -90) rotate(${Math.sin(lt * 4 + i) * 6})">${ICONS[c.icon] || ''}</g>`;
    else o += `<g transform="translate(0 70) scale(0.5)">${person(Object.assign({ x: 0, y: 0, s: 1, mood: 'soft', noShadow: true }, c.person || { who: 'tim' }), lt)}</g>`;
    o += `<text x="0" y="170" text-anchor="middle" font-family="Anton" font-size="78" fill="${INK}">${esc(c.title)}</text><text x="0" y="230" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30" fill="${INK}" opacity="0.75">${esc(c.sub || '')}</text></g>`;
  });
  const ouK = cards.every(c => (c.at ?? 0) < 0) ? 1 : popScale(lt, 0.5, 0.25);
  if (cards.length === 2 && ouK) o += `<g transform="translate(540 960) scale(${ouK})"><circle r="62" fill="#fff" stroke="${INK}" stroke-width="8"/><text y="22" text-anchor="middle" font-family="Anton" font-size="60" fill="${INK}">OU</text></g>`;
  return o;
}

function endUI(b, lt) {
  const u = b.ui; let o = sunburst(lt, '#141433', '#1b1b45');
  const k = popScale(b._sceneT ?? lt, 0, 0.35);
  o += `<g transform="translate(540 760) scale(${k})"><rect x="-400" y="-330" width="800" height="760" rx="50" fill="#F6F0E2" stroke="${INK}" stroke-width="10"/><rect x="-400" y="-330" width="800" height="150" rx="50" fill="${COL.p}" stroke="${INK}" stroke-width="10"/><text x="0" y="-232" text-anchor="middle" font-family="Anton" font-size="62" fill="#fff" letter-spacing="2">${esc(u.head || '')}</text>`;
  o += `<text x="0" y="40" text-anchor="middle" font-family="Anton" font-size="250" fill="${INK}">${esc(u.big || '')}</text>`;
  (u.lines || []).forEach((l, i) => { o += `<text x="0" y="${150 + i * 66}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="40" fill="${INK}" opacity="${i ? 0.7 : 1}">${esc(l)}</text>`; });
  o += `</g>`;
  if (u.foot) o += `<text x="540" y="1520" text-anchor="middle" font-family="Inter" font-weight="700" font-size="32" fill="#a7a3d6">${esc(u.foot)}</text>`;
  return o;
}

const ICONS = {
  haltere: `<g stroke="${INK}" stroke-width="7" stroke-linejoin="round"><rect x="-110" y="-12" width="220" height="24" rx="10" fill="#c9ced8"/><rect x="-130" y="-70" width="44" height="140" rx="12" fill="#3a3f52"/><rect x="86" y="-70" width="44" height="140" rx="12" fill="#3a3f52"/><rect x="-158" y="-46" width="30" height="92" rx="10" fill="#555b72"/><rect x="128" y="-46" width="30" height="92" rx="10" fill="#555b72"/></g>`,
  gant: `<g stroke="${INK}" stroke-width="7" stroke-linejoin="round"><path d="M -70 -60 Q -80 -130 0 -130 Q 90 -130 86 -40 Q 84 30 40 50 L -50 50 Q -90 20 -70 -60 Z" fill="#E23B3B"/><path d="M -70 -20 Q -120 -30 -110 20 Q -100 50 -60 40" fill="#c62d2d"/><rect x="-56" y="50" width="100" height="70" rx="12" fill="#f4f4f4"/><path d="M -30 -100 Q 10 -110 50 -90" stroke="#ff8f8f" stroke-width="8" fill="none"/></g>`,
  course: `<g stroke="${INK}" stroke-width="7" stroke-linejoin="round"><path d="M -120 40 Q -120 -20 -60 -30 L 10 -60 Q 40 -40 60 -10 L 130 10 Q 150 40 120 60 L -110 60 Q -125 55 -120 40 Z" fill="#5CC8FF"/><path d="M -120 60 L 130 60" stroke-width="14"/></g>`,
  foot: `<g stroke="${INK}" stroke-width="7"><circle r="100" fill="#fff"/><path d="M 0 -40 L 38 -12 L 24 32 L -24 32 L -38 -12 Z" fill="#222"/></g>`,
};
const UIS = { chat: chatUI, stat: statUI, choice: choiceUI, end: endUI };

/* ---------- surimpressions ---------- */
function caption(cap, lt, hl) {
  if (!cap) return '';
  const parts = []; const re = /\*([^*]+)\*/g; let last = 0, m;
  while ((m = re.exec(cap))) { if (m.index > last) parts.push([cap.slice(last, m.index), 0]); parts.push([m[1], 1]); last = re.lastIndex; }
  if (last < cap.length) parts.push([cap.slice(last), 0]);
  const plain = parts.map(p => p[0]).join('');
  const size = plain.length > 26 ? 74 : plain.length > 20 ? 84 : 96;
  const k = popScale(lt, 0, 0.18);
  const col = COL[hl || 'y'];
  const spans = parts.map(([s, h]) => `<tspan fill="${h ? col : '#fff'}">${esc(s)}</tspan>`).join('');
  return `<g transform="translate(540 1400) scale(${k})"><text x="0" y="0" text-anchor="middle" font-family="Anton" font-size="${size}" stroke="#000" stroke-width="${size * 0.2}" stroke-linejoin="round" paint-order="stroke" letter-spacing="1" style="text-transform:uppercase" filter="url(#capshadow)">${spans}</text></g>`;
}

function tagBox(tg, lt, camT) {
  const d = tg.delay ?? 0.12; const k = popScale(lt, d, 0.22); if (!k) return '';
  const [bx, by] = tg.at;
  const c = COL[tg.c || 'y'];
  const v = String(tg.v), kk = String(tg.k || '');
  const w = Math.max(150, Math.max(v.length * 30 + 52, kk.length * 14 + 52)), h = 104;
  let line = '';
  if (tg.to) {
    const [tx, ty] = tg.ui ? tg.to : camT(tg.to);
    const ax = tx < bx ? bx : tx > bx + w ? bx + w : bx + w / 2, ay = ty < by ? by : by + h;
    const lk = clamp((lt - d) / 0.25, 0, 1);
    line = `<path d="M ${ax} ${ay} L ${lerp(ax, tx, lk)} ${lerp(ay, ty, lk)}" stroke="#111" stroke-width="4"/><circle cx="${tx}" cy="${ty}" r="${9 * lk}" fill="#fff" stroke="#111" stroke-width="4"/>`;
  }
  return line + `<g transform="translate(${bx + w / 2} ${by + h / 2}) scale(${k}) translate(${-w / 2} ${-h / 2})"><rect x="6" y="8" width="${w}" height="${h}" rx="10" fill="#000" opacity="0.3"/><rect width="${w}" height="${h}" rx="10" fill="#FFF8E7" stroke="#111" stroke-width="5"/><rect x="10" y="12" width="16" height="${h - 24}" rx="4" fill="${c}" stroke="#111" stroke-width="3"/><text x="38" y="36" font-family="Inter" font-weight="800" font-size="22" fill="#6b6573" letter-spacing="1">${esc(kk.toUpperCase())}</text><text x="38" y="86" font-family="Anton" font-size="46" fill="#111">${esc(v.toUpperCase())}</text></g>`;
}

function chip(txt, lt) {
  if (!txt) return '';
  const w = txt.length * 17 + 60;
  return `<g transform="translate(46 70)"><rect width="${w}" height="64" rx="12" fill="#FFF8E7" stroke="#111" stroke-width="5"/><rect x="10" y="12" width="14" height="40" rx="4" fill="${COL.p}" stroke="#111" stroke-width="3"/><text x="36" y="44" font-family="Anton" font-size="32" fill="#111" letter-spacing="1">${esc(txt)}</text></g>`;
}

const DEFS = `<defs>
<radialGradient id="vig" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="1"/></radialGradient>
<radialGradient id="neon" cx="0.5" cy="0" r="1"><stop offset="0" stop-color="#e8fff8" stop-opacity="0.5"/><stop offset="1" stop-color="#0a2a30" stop-opacity="0.35"/></radialGradient>
<radialGradient id="phoneglow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#8fe3ff" stop-opacity="0.55"/><stop offset="1" stop-color="#8fe3ff" stop-opacity="0"/></radialGradient>
<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
<filter id="herorim" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="10" flood-color="#ff9a3c" flood-opacity="1"/><feDropShadow dx="0" dy="0" stdDeviation="24" flood-color="#ff5fa2" flood-opacity="0.8"/></filter>
<filter id="capshadow" x="-20%" y="-50%" width="140%" height="200%"><feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#000" flood-opacity="0.55"/></filter>
</defs>`;

/* ---------- caméra ---------- */
const DEFAULT_SHOT = { x: 540, y: 960, z: 1 };
function camFor(beat, lt, dur) {
  const s = Object.assign({}, DEFAULT_SHOT, beat.shot || {});
  const k = clamp(lt / Math.max(dur, 0.1), 0, 1);
  let z = s.z * (1 + (beat.push ?? 0.05) * k);
  // punch à l'entrée
  z *= 1 + 0.035 * (1 - easeOut(lt / 0.18));
  let x = s.x + (s.dx || 0) * k + Math.sin(lt * 1.3) * 3, y = s.y + (s.dy || 0) * k + Math.cos(lt * 1.1) * 3;
  if (beat.shake) { const a = beat.shake * Math.max(0, 1 - lt / 0.4); x += Math.sin(lt * 90) * 18 * a; y += Math.cos(lt * 77) * 18 * a; }
  // garder le cadre dans le décor
  const hw = W / 2 / z, hh = H / 2 / z;
  x = clamp(x, hw - 60, W - hw + 60); y = clamp(y, hh - 60, H - hh + 60);
  return { x, y, z, T: p => [(p[0] - x) * z + W / 2, (p[1] - y) * z + H / 2], str: `translate(${W / 2} ${H / 2}) scale(${z}) translate(${-x} ${-y})` };
}

/* ---------- rendu ---------- */
function beatAt(t) {
  let i = 0; while (i < TL.length - 1 && t >= TL[i + 1].start) i++;
  return i;
}
function rewindFX(lt) {
  let o = `<rect width="${W}" height="${H}" fill="#1a1030" opacity="0.25"/>`;
  for (let y = 0; y < H; y += 8) o += `<rect y="${y}" width="${W}" height="3" fill="#000" opacity="0.18"/>`;
  const by = (lt * 900) % H;
  o += `<rect y="${by}" width="${W}" height="60" fill="#fff" opacity="0.12"/>`;
  o += `<g transform="translate(540 300)"><text text-anchor="middle" font-family="Anton" font-size="140" fill="#fff" stroke="#000" stroke-width="14" paint-order="stroke">◀◀</text></g>`;
  return o;
}
function render(t) {
  UID = 0; CHARS = [];
  const i = beatAt(t), beat = Object.assign({}, STORY.beats[i]); const tl = TL[i];
  let j = i; while (j > 0 && STORY.beats[j - 1].scene === beat.scene && !beat.cut && (STORY.beats[j - 1].ui?.type || '') === (beat.ui?.type || '')) { if (STORY.beats[j].cut) break; j--; }
  const sceneT = t - TL[j].start;
  const lt = t - tl.start; beat._dur = tl.dur; beat._sceneT = sceneT;
  // la jauge se pose sur la chambre
  let sceneName = beat.scene;
  if (beat.ui && beat.ui.type === 'bar') {
    sceneName = 'bedroom'; beat.shot = beat.shot || { x: 540, y: 1010, z: 1.3 };
    beat.tim = Object.assign({ mood: beat.ui.mood || 'soft', look: [0, 0.4], prop: 'phone', hands: { L: [-30, -340], R: [30, -350] } }, beat.tim || {});
  }
  const isUI = beat.ui && UIS[beat.ui.type];
  const cam = camFor(beat, lt, tl.dur);
  let bg = '', fg = '';
  if (isUI) bg = UIS[beat.ui.type](beat, lt);
  else {
    let world = (SCENES[sceneName] || SCENES.hallway)(beat, sceneT);
    // personnage mystère glissé dans le décor (derrière)
    if (beat.mystery) CHARS.push(Object.assign({}, CAST.mystery, { who: 'mystery', x: 880, y: 1330, s: 0.6, z: -350, look: [-0.6, 0] }, beat.mystery === true ? {} : beat.mystery));
    const k = world.lastIndexOf(TOK);
    const wbg = k < 0 ? world : world.slice(0, k).split(TOK).join(''), wfg = k < 0 ? '' : world.slice(k + TOK.length);
    bg = `<g transform="${cam.str}">${wbg}</g>`; fg = `<g transform="${cam.str}">${wfg}</g>`;
  }
  let over = '';
  if (beat.ui && beat.ui.type === 'bar') over += barUI(beat, lt);
  (beat.tags || []).forEach(tg => { over += tagBox(tg, lt, isUI ? (p => p) : cam.T); });
  if (beat.rewind) over += rewindFX(lt);
  if (beat.tint) over += `<rect width="${W}" height="${H}" fill="${beat.tint}" opacity="0.22"/>`;
  over += chip(beat.chip ?? STORY.chip, lt);
  over += caption(beat.cap, lt, beat.hl);
  // titre-accroche en haut de l'écran pendant les 3 premières secondes (STORY.hook)
  if (STORY.hook && t < 3.2) { const k = popScale(t, 0, 0.2); over += `<g transform="translate(540 300) scale(${k})"><rect x="-480" y="-95" width="960" height="190" rx="28" fill="#000" opacity="0.72"/><text y="-12" text-anchor="middle" font-family="Anton" font-size="${STORY.hook.length > 26 ? 60 : 76}" fill="#fff" letter-spacing="1">${esc(STORY.hook.split('|')[0])}</text><text y="68" text-anchor="middle" font-family="Anton" font-size="${STORY.hook.length > 26 ? 60 : 76}" fill="#FFD23F" letter-spacing="1">${esc(STORY.hook.split('|')[1] || '')}</text></g>`; }
  const fl = beat.flash ? Math.max(0, 1 - lt / 0.25) : 0;
  const fadeIn = 0; // jamais d'image noire au début : la 1re image doit accrocher (la moitié des gens part en 2 s)
  const tot = TL[TL.length - 1].start + TL[TL.length - 1].dur;
  const fadeOut = Math.max(0, (t - (tot - 0.6)) / 0.6);
  const grain = STORY.grain === false ? '' : `<image href="grain.png" x="-100" y="-100" width="1280" height="2120" opacity="0.05" preserveAspectRatio="none"/>`;
  const svg = c => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0">${DEFS}${c}</svg>`;
  document.getElementById('bg').innerHTML = svg(bg);
  document.getElementById('fg').innerHTML = svg(fg + over + grain + `<rect width="${W}" height="${H}" fill="#fff" opacity="${fl.toFixed(3)}"/><rect width="${W}" height="${H}" fill="#000" opacity="${Math.max(fadeIn, fadeOut).toFixed(3)}"/>`);
  const cv = document.getElementById('gl');
  if (window.ENGINE3D && CHARS.length && !isUI) { cv.style.display = 'block'; window.ENGINE3D.render(CHARS, cam, sceneName === 'street' && beat.sky === 'night' ? 'street_night' : sceneName, sceneT); }
  else cv.style.display = 'none';
  document.getElementById('stage').style.filter = beat.rewind ? 'grayscale(0.7) contrast(1.15)' : beat.tint ? 'saturate(1.2)' : 'none';
  return i;
}
window.setData = setData; window.render = render;
