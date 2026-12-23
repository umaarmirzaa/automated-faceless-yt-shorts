// Shared set pieces for stadium / arena shorts: stands with fans, and thought-bubble sprites.
import * as K from './kit.js';
const { THREE, scene, box, put, clamp, lerp } = K;

// A stand of `rows` steps. dir = +1: it lies on the +z side of the pitch edge cz and its fans face -z; dir = -1: the opposite.
export function stand(cx, cz, w, rows, dir = 1, rowH = 1.4, rowD = 2.6, c1 = '#aab3bd', c2 = '#9aa3ad') {
  for (let r = 0; r < rows; r++) box(w, rowH * (r + 1), rowD, r % 2 ? c2 : c1, cx, rowH * (r + 1) / 2, cz + dir * (1.3 + r * rowD));
  box(w, rowH * rows + 5, 0.6, '#5b6572', cx, (rowH * rows + 5) / 2, cz + dir * (rows * rowD + 1.3));
  return { cx, cz, w, rows, dir, rowH, rowD };
}
// Seat the avatars in `list` on the stand around x = cx. mode: sit | cheer | chant | cover | stand
export function fans(S, list, t, mode = 'sit', cx = S.cx, gap = 2.6, n = list.length) {
  const cols = Math.ceil(Math.min(n, list.length) / Math.min(S.rows, 5));
  list.slice(0, n).forEach((a, i) => {
    const r = i % Math.min(S.rows, 5), c = Math.floor(i / Math.min(S.rows, 5));
    const x = cx + (c - (cols - 1) / 2) * gap + (r % 2) * 0.9, z = S.cz + S.dir * (1.0 + r * S.rowD), y = S.rowH * (r + 1);
    const w = Math.sin(t * 7 + i * 1.7);
    const pose = mode === 'cheer' ? { armL: -2.7 + 0.3 * w, armR: -2.7 - 0.3 * w, face: 'laugh' }
      : mode === 'chant' ? { armL: i % 2 ? -2.7 : -0.4 + 0.3 * w, armR: i % 2 ? -0.4 : -2.7, face: 'yell' }
      : mode === 'cover' ? { armL: -1.75, armR: -1.75, face: 'shock', armLz: -0.5, armRz: 0.5 }
      : mode === 'gasp' ? { armL: -0.8, armR: -0.8, face: 'shock' }
      : mode === 'sad' ? { armL: 0, armR: 0, face: 'sad' }
      : { face: 'neutral', armL: 0, armR: 0 };
    put(a, { x, y, z, ry: S.dir > 0 ? Math.PI : 0, shadow: 0, sit: mode !== 'stand' && mode !== 'cheer' && mode !== 'chant', seatY: 1.1, t: t + i * 0.3, ...pose });
  });
}

// Thought bubbles: camera-facing sprites with text on them.
export function makeBubbles(n) {
  return Array.from({ length: n }, () => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 320; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); sp.visible = false; scene.add(sp);
    sp.userData = { c, tex, text: null, color: null }; return sp;
  });
}
export function setBubble(sp, text, x, y, z, s = 1, color = '#ffffff', ink = '#111111') {
  const u = sp.userData;
  if (u.text !== text || u.color !== color) {
    u.text = text; u.color = color; const g = u.c.getContext('2d'); g.clearRect(0, 0, 512, 320);
    g.fillStyle = color; g.strokeStyle = '#222'; g.lineWidth = 8;
    g.beginPath(); g.ellipse(256, 125, 235, 105, 0, 0, 7); g.fill(); g.stroke();
    for (const [cx, cy, r] of [[150, 255, 24], [112, 300, 14]]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.stroke(); }
    g.beginPath(); g.ellipse(256, 125, 231, 101, 0, 0, 7); g.fill();
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = text.split(' '), lines = text.length > 11 && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [text];
    const fs = lines.length > 1 ? 66 : text.length > 7 ? 74 : 110; g.font = `900 ${fs}px Arial Black, sans-serif`;
    lines.forEach((ln, i) => g.fillText(ln, 256, 125 + (i - (lines.length - 1) / 2) * (fs * 1.05)));
    u.tex.needsUpdate = true;
  }
  sp.visible = true; sp.position.set(x, y, z); sp.scale.set(5.0 * s, 3.1 * s, 1);
}
export const hideBubbles = pool => pool.forEach(b => b.visible = false);
