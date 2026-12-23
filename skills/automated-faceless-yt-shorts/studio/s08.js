// Prompt: "Make a rainy neon street loop for my lo-fi music channel."
// One shot that loops: everything moves in whole cycles of u (0 to 1 through the shot), so the last frame meets the first.
import { K, M, BM, hsh, bx, rbx, cyl, sph, grp, plane, finish } from './anime.js';
const { THREE, scene, ctex } = K, TAU = Math.PI * 2, bright = (k, c = '#ffffff') => new THREE.Color(c).multiplyScalar(k);

K.clearWorld();
K.LOOKS.neon = { top: '#05060f', mid: '#3a2a62', bot: '#3a2a62', fog: '#241f48', hs: '#5a68b8', hg: '#2a1830', hemi: 0.45, sunC: '#7fb0ff', sun: 0.3, exp: 1.1, glow: 0 };
K.SUN.set(0.2, 0.6, -0.8).normalize(); scene.fog.near = 34; scene.fog.far = 150;
const PINK = '#ff2b79', CYAN = '#18c4ff', AMBER = '#ffa040', VIOLET = '#8d5cff', MINT = '#2dffb0', RED = '#ff4030';
const trim = M('#20222e', { roughness: 0.5 }), metal = M('#8a90a4', { roughness: 0.45, metalness: 0.5 });
const lathe = (pts, m, p, n = 40) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), n), m); p.add(o); return o; };

// ---------- glow, signs and neon tubes ----------
const air = grp(); // see-through things: glow, steam, rain
const soft = ctex(256, 256, g => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); [[0, 1], [0.25, 0.42], [0.6, 0.09], [1, 0]].forEach(([k, a]) => r.addColorStop(k, `rgba(255,255,255,${a})`)); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
const glow = (x, y, z, c, w, h, k) => plane(w, h, BM(c, { map: soft, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), x, y, z, air);
// a wall sign: neon outlines on a dark board, or (lit) a glowing panel with dark letters. Tall signs stack their letters
function sign(text, c, x, y, z, w, h, k, lit = false) {
  const face = ctex(w * 160, h * 160, (g, W, H) => { const rows = h > w ? [...text] : [text], size = Math.min(W * 0.8 / rows[0].length ** 0.8, H / rows.length * 0.8);
    g.fillStyle = lit ? c : '#0a0a14'; g.fillRect(0, 0, W, H); g.font = `900 ${size}px "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    rows.forEach((s, i) => { const Y = H * (i + 0.5) / rows.length + size * 0.05; if (lit) { g.fillStyle = '#16081c'; g.fillText(s, W / 2, Y); return; }
      for (const [wide, col] of [[0.2, c + '30'], [0.12, c + '50'], [0.055, c], [0.02, '#ffffff']]) { g.lineWidth = size * wide; g.strokeStyle = col; g.strokeText(s, W / 2, Y); } }); });
  rbx(w + 0.3, h + 0.3, 0.5, trim, x, y, z, scene, 0.08); plane(w, h, BM(bright(k), { map: face }), x, y, z + 0.27); glow(x, y, z + 0.4, c, w * 3 + 4, h * 1.7 + 4, 0.13);
}
sign('TEA', MINT, -6.6, 12.7, -4, 2.1, 5.5, 1.7); sign('BOOKS', '#ffd9a0', -6.3, 16.6, -14, 1.9, 7.6, 0.95, true); sign('24H', RED, -5, 23.6, -22, 2.8, 2.6, 2);
sign('ARCADE', VIOLET, -6.2, 18, -34, 2.8, 11, 2); sign('RAMEN', AMBER, 6.3, 8.4, -26, 2.2, 7.6, 1.8); sign('CAFE', CYAN, 6.3, 13, -46, 2, 6.4, 2); sign('OPEN', MINT, 5.7, 5.5, -70, 3.2, 1.7, 2);

// a glass tube: white-hot in the middle, coloured at the edge. The soft edge also keeps it smooth at 4K
const neon = c => { const m = M('#000000', { emissive: c, emissiveIntensity: 2.6 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'float core = saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance = totalEmissiveRadiance * (.25 + .8 * core * core) + .5 * pow(core, 12.);'); }; return m; };
const arc = (x, y, rx, ry, a0 = 0, a1 = TAU, n = 18) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (a1 - a0 < TAU ? n - 1 : n); return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; });
const tube = (m, r, closed, pts) => cat.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), closed, 'centripetal'), pts.length * 10, r, 12, closed), m));
// the hero sign: a sleepy cat with headphones
const cat = grp(4, 13.2, -3), pink = neon(PINK), cyan = neon(CYAN), warm = neon('#ff9838'); cat.rotation.y = -0.12;
const cheek = [[0.8, 1.68], [1.2, 1.78], [1.62, 2.28], [2.02, 2.62], [2.2, 2.55], [2.38, 1.9], [2.5, 1], [2.56, 0.1], [2.42, -0.75], [1.98, -1.42], [1.2, -1.86]];
tube(pink, 0.1, true, [[0, 1.62], ...cheek, [0, -2.02], ...cheek.map(([x, y]) => [-x, y]).reverse()]); tube(cyan, 0.1, false, arc(0, 0.95, 3.1, 2.75, 0, Math.PI)); tube(warm, 0.07, true, [[-0.2, -0.5], [0.2, -0.5], [0, -0.74]]);
for (const s of [-1, 1]) { tube(pink, 0.09, false, arc(s * 1.1, 0.12, 0.5, 0.42, Math.PI, TAU - 0.001)); tube(pink, 0.07, false, arc(s * 0.32, -0.78, 0.32, 0.3, Math.PI, TAU - 0.001)); tube(cyan, 0.1, true, arc(s * 3.1, 0, 0.4, 0.98)); tube(cyan, 0.06, true, arc(s * 3.1, 0, 0.12, 0.6));
  tube(pink, 0.05, false, [[s * 1.75, -0.5], [s * 2.95, -0.3]]); tube(pink, 0.05, false, [[s * 1.72, -0.85], [s * 2.9, -1.1]]); }
tube(warm, 0.1, true, arc(-0.55, -3.45, 0.68, 0.78));
for (const [x0, y0, x1, y1] of [[-2.6, -2.7, -2.6, -4.2], [-2.6, -4.2, -1.75, -4.2], [0.6, -3.45, 1.2, -3.45], [1.75, -2.7, 1.75, -4.2], [1.75, -2.7, 2.65, -2.7], [1.75, -3.4, 2.45, -3.4], [3.2, -2.7, 3.2, -4.2]]) tube(warm, 0.1, false, [[x0, y0], [x1, y1]]); // L, -, F, I
for (const y of [2, -0.9, -3.8]) bx(9, 0.12, 0.12, trim, 1.4, y, -0.35, cat);
glow(4, 13.2, -2.6, PINK, 19, 19, 0.1);

// ---------- the buildings ----------
const tiles = ctex(1024, 1024, (g, w) => { g.fillStyle = '#55555c'; g.fillRect(0, 0, w, w); for (let i = 0; i < 512; i++) { const v = 150 + hsh(i, 1) * 60, j = i >> 4; g.fillStyle = `rgb(${v},${v},${v + 6})`; g.fillRect((i % 16) * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28); } });
const wall = (w, h, c) => { const t = tiles.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 7, h / 7); return M(c, { map: t, bumpMap: t, bumpScale: 1.5, roughness: 0.5 }); };
const lights = ['#ffc27a', '#ffdca8', '#9fd4ff', '#ffb0d0', '#ffd08a', '#bfe6ff'].map((c, i) => BM(bright(0.7), { map: ctex(256, 256, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, c); s.addColorStop(1, '#5a3a30'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 20; k++) { g.fillStyle = `rgba(40,16,40,${0.3 + 0.3 * hsh(k, i)})`; if (i % 3 === 0) g.fillRect(0, k * 13, w, 5); else if (i % 3 === 1) g.fillRect(k * 13 + (k > 6 && k < 14 ? 999 : 0), 0, 9, h); else g.fillRect(16 + k * 40, h - 40 - hsh(k, i) * 90, 28, h); } // blinds, curtains, or things on the sill
  g.fillStyle = '#0c0d16'; g.fillRect(w / 2 - 5, 0, 10, h); g.fillRect(0, h * 0.3, w, 7); }) }));
const fanUnit = M('#aab0c4', { roughness: 0.5, map: ctex(128, 96, (g, w, h) => { g.fillStyle = '#7c8296'; g.fillRect(0, 0, w, h); g.fillStyle = '#23252f'; g.beginPath(); g.arc(50, 48, 36, 0, 7); g.fill(); g.strokeStyle = '#7c8296'; for (let r = 6; r < 36; r += 5) { g.beginPath(); g.arc(50, 48, r, 0, 7); g.stroke(); } for (let y = 12; y < 86; y += 9) { g.fillStyle = '#3a3e4c'; g.fillRect(98, y, 22, 4); } }) });
const darkGlass = M('#0d1220', { roughness: 0.12, metalness: 0.4 });
for (const side of [-1, 1]) for (let i = 0, z = 16; i < 11; i++) { const id = i * 2 + (side + 1) / 2, len = 9 + hsh(id, 1) * 6, tall = 36 + hsh(id, 2) * 34, x = side * (8.2 + hsh(id, 3) * 1.4), mid = z - len / 2, n = Math.floor(len / 4); z -= len;
  K.solid(bx(10, tall, len - 0.2, wall(len, tall, ['#3c4058', '#4a3d55', '#2f4658', '#54445a', '#39394c'][id % 5]), x + side * 5, tall / 2, mid)); for (const k of [0.1, 0.9]) cyl(0.13, 0.13, tall, trim, x - side * 0.2, tall / 2, z + len * k, scene, 8);
  for (let y = 8; y < tall; y += 7.4) { bx(0.7, 0.4, len - 0.1, trim, x, y, mid); for (let k = 0; k < n; k++) { const at = mid + (k - (n - 1) / 2) * 4, q = hsh(id * 9 + y, k); bx(0.4, 4, 3, trim, x, y + 3.6, at);
    plane(2.6, 3.6, q < 0.4 ? lights[Math.floor(q * 15)] : darkGlass, x - side * 0.22, y + 3.6, at).rotation.y = -side * Math.PI / 2; if (hsh(id * 7 + y, k + 5) < 0.4) bx(1, 1.2, 1.7, fanUnit, x - side * 0.6, y + 0.9, at + 1); } } }
// the far end: a hazy crossing full of small lights, so the eye has somewhere to go
plane(70, 70, BM('#ffffff', { fog: false, map: ctex(1024, 1024, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0b0a1e'); s.addColorStop(0.6, '#33245c'); s.addColorStop(1, '#a85a98'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { const x = i * 66 - 20, top = 250 + 480 * hsh(i, 1); g.fillStyle = `rgba(30,20,64,${0.3 + 0.3 * hsh(i, 2)})`; g.fillRect(x, top, 50 + 40 * hsh(i, 3), h);
    for (let k = 0; k < 72; k++) if (hsh(i * 80 + k, 4) < 0.5) { g.fillStyle = ['#ffd09a', '#a8dcff', '#ffa8d0'][k % 3] + 'a0'; g.fillRect(x + 6 + (k % 4) * 14, top + 14 + (k >> 2) * 24, 7, 11); } } }) }), 0, 34, -124);
glow(3, 5, -100, '#ff9ac8', 46, 30, 0.35); glow(1, 0.5, -62, '#ff9ac8', 40, 9, 0.45);
const pole = grp(4.3, 0, -37); cyl(0.3, 0.4, 25, trim, 0, 12.5, 0, pole); cyl(0.75, 0.75, 2.2, trim, 1, 17, 0, pole); for (const y of [19.5, 21.5]) bx(5, 0.25, 0.25, trim, 0, y, 0, pole);

// ---------- cables, two of them with small bulbs ----------
for (let i = 0; i < 16; i++) { const z = 2 - i * 5, y = 17 + hsh(i, 1) * 14, a = new THREE.Vector3(-9, y, z), b = new THREE.Vector3(9, y + (hsh(i, 2) - 0.5) * 9, z - (hsh(i, 3) - 0.5) * 14), sag = a.clone().lerp(b, 0.5); sag.y -= 2 + hsh(i, 4) * 3;
  const line = new THREE.QuadraticBezierCurve3(a, sag, b); scene.add(new THREE.Mesh(new THREE.TubeGeometry(line, 30, 0.05, 6), trim)); if (i % 5 === 1) for (let k = 0; k < 17; k++) { const q = line.getPoint(k / 16); sph(0.11, BM(bright(2.5, '#ffc080')), q.x, q.y - 0.2, q.z); } }

// ---------- the noodle stand ----------
const stand = grp(-3.45, 0, 1.5); stand.rotation.y = 0.36; stand.scale.setScalar(0.89);
const [wood, pale] = [['#8a5630', '50,26,12'], ['#c08a50', '90,50,22']].map(c => M('#ffffff', { map: K.woodGrainTex(...c), roughness: 0.45 })), roofM = M('#23566a', { roughness: 0.55 });
bx(7.9, 3.1, 3.2, wood, 0, 1.75, 0, stand); for (let i = -4; i < 5; i++) rbx(0.86, 3.1, 0.2, wood, i * 0.89, 1.75, 1.7, stand, 0.05);
rbx(8.8, 0.3, 4.6, pale, 0, 3.45, 0.3, stand, 0.08); bx(8, 0.3, 0.3, wood, 0, 7.9, 1.7, stand); bx(7.6, 0.12, 0.7, pale, 0, 5.15, -1.15, stand); for (const x of [-3.9, 3.9]) for (const z of [-1.6, 1.6]) bx(0.24, 5, 0.24, wood, x, 5.8, z, stand);
for (const s of [-1, 1]) { const r = grp(0, 8.75, s * 1.55, stand); r.rotation.x = s * 0.42; bx(10, 0.16, 3.6, roofM, 0, 0, 0, r); for (let i = 0; i < 26; i++) bx(0.12, 0.12, 3.62, roofM, (i - 12.5) * 0.39, 0.1, 0, r); }
plane(7.6, 4.2, M('#ffffff', { roughness: 0.6, map: ctex(1024, 560, (g, w, h) => { for (let x = 0; x < w; x += 64) { g.fillStyle = `hsl(22,50%,${20 + 8 * hsh(x, 1)}%)`; g.fillRect(x, 0, 62, h); } // planks and paper menus
  for (let i = 0; i < 9; i++) { g.fillStyle = '#ecd8ae'; g.fillRect(66 + i * 102, 70, 66, 130); for (let k = 0; k < 14; k++) { g.fillStyle = k < 7 ? '#3a1c10' : '#a8303a'; g.fillRect(78 + i * 102 + (k > 6 ? 26 : 0), 82 + (k % 7) * 15, 8 + 10 * hsh(i * 20 + k, 2), 7); } } }) }), 0, 5.6, -1.5, stand);
const bottle = [[0, 0], [0.15, 0], [0.16, 0.5], [0.06, 0.72], [0.06, 0.95], [0, 0.95]]; for (let i = 0; i < 24; i++) lathe(bottle, M(['#2f7a4a', '#b8452a', '#d8a040', '#e8e0d0', '#3a4a8a'][Math.floor(hsh(i, 3) * 5)], { roughness: 0.15 }), stand, 20).position.set(i < 21 ? -3.5 + i * 0.35 : -3 + (i - 21) * 0.4, i < 21 ? 5.21 : 3.6, i < 21 ? -1.1 : 0.9);
for (const x of [-1.6, 0.6, 2.6]) lathe([[0, 0], [0.28, 0], [0.3, 0.08], [0.52, 0.26], [0.66, 0.6], [0.6, 0.58], [0.45, 0.4], [0, 0.36]], M('#e8e2d8', { roughness: 0.25 }), stand).position.set(x, 3.6, 1.6);
for (const x of [-1.4, 1.2]) cyl(0.95, 0.95, 1.2, metal, x, 4.2, -0.4, stand, 48);
for (const x of [-2.6, 0, 2.6]) { cyl(0.75, 0.75, 0.25, M('#b83a3a', { roughness: 0.35 }), x, 2, 3.9, stand, 40); cyl(0.12, 0.12, 1.9, metal, x, 1, 3.9, stand, 16); cyl(0.55, 0.6, 0.1, metal, x, 0.05, 3.9, stand, 40); }
const cloths = [...'NOODLES'].map((c, i) => { const t = ctex(136, 200, (g, w, h) => { g.fillStyle = '#b01c2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffedd0'; g.font = '900 104px "Arial Black", sans-serif'; g.textAlign = 'center'; g.fillText(c, w / 2, 132); }), o = plane(1.04, 1.5, M('#ffffff', { map: t, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.25 }), (i - 3) * 1.09, 7.05, 1.95, stand);
  o.geometry = new THREE.PlaneGeometry(1.04, 1.5, 16, 1); const p = o.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, 0.07 * Math.sin(p.getX(k) * 9 + i * 2)); o.geometry.computeVertexNormals(); return o; }); // soft folds
const paper = BM(bright(1.5), { map: ctex(64, 256, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#a81410'); s.addColorStop(0.5, '#ff5a28'); s.addColorStop(1, '#a81410'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(60,0,0,.4)'; for (let y = 0; y < h; y += 20) g.fillRect(0, y, w, 4); }) });
const lanterns = [-4.35, 4.5].map(x => { const g = grp(x, 7.6, 2.3, stand), b = new THREE.Mesh(new THREE.SphereGeometry(0.75, 48, 32), paper); b.scale.y = 1.25; b.position.y = -1.1; g.add(b); for (const y of [-0.2, -2]) cyl(0.35, 0.35, 0.16, trim, 0, y, 0, g, 32); return g; });
for (const x of [-1.8, 1.8]) sph(0.24, BM(bright(3, '#ffb468')), x, 6.9, 0.6, stand);
for (const [k, d, ...at] of [[30, 16, 0, 6.4, 1.2], [150, 34, 0.5, 7, 8]]) { const l = new THREE.PointLight('#ffa050', k, d); l.position.set(...at); stand.add(l); }
const steam = Array.from({ length: 12 }, () => glow(0, 0, 0, '#ffb890', 1, 1, 1));

// ---------- a drinks machine: cool light against the warm stand ----------
const machine = grp(6, 0, 1); machine.rotation.y = -0.5; rbx(3, 6, 2.4, M('#8fa4c8', { roughness: 0.35 }), 0, 3.1, 0, machine, 0.12);
plane(2.6, 5.5, BM(bright(0.8), { map: ctex(520, 1100, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#f4fbff'); s.addColorStop(1, '#8fb0d0'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#1b5fd0'; g.fillRect(0, 0, w, 130); g.fillStyle = '#fff'; g.font = '900 64px "Arial Black", sans-serif'; g.textAlign = 'center'; g.fillText('HOT & COLD', w / 2, 90, w - 40);
  for (let i = 0; i < 21; i++) { const x = 34 + (i % 7) * 66, y = 170 + Math.floor(i / 7) * 200; g.fillStyle = ['#d8322a', '#2f8f4a', '#f0b020', '#2a5ac0', '#8a4a24', '#e86a9a'][Math.floor(hsh(i, 2) * 6)]; g.beginPath(); g.roundRect(x, y + 34, 46, 116, 10); g.roundRect(x + 13, y + 14, 20, 30, 4); g.fill(); g.fillStyle = '#f4f4f0'; g.fillRect(x + 11, y, 24, 14); g.fillRect(x, y + 80, 46, 30);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 6, y + 40, 6, 100); g.fillStyle = '#6f88a4'; g.fillRect(x - 12, y + 150, 66, 10); g.fillStyle = i < 14 ? '#2a7aff' : '#ff4a2a'; g.fillRect(x + 4, y + 164, 38, 12); }
  g.fillStyle = '#1c2230'; g.beginPath(); g.roundRect(50, 860, 300, 150, 14); g.roundRect(390, 800, 90, 210, 10); g.fill(); g.fillStyle = '#7affb0'; g.fillRect(404, 820, 62, 30); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(300, 130); g.lineTo(460, 130); g.lineTo(150, 780); g.lineTo(-10, 780); g.fill(); }) }), 0, 3.15, 1.22, machine);
const cool = new THREE.PointLight('#bfe4ff', 30, 22); cool.position.set(0, 4, 3.4); machine.add(cool);

// ---------- somebody waiting under an umbrella ----------
const person = grp(2.1, 0, -24), coat = M('#141626', { roughness: 0.6 }); for (const x of [-0.24, 0.24]) cyl(0.17, 0.13, 1.8, coat, x, 0.9, 0, person);
lathe([[0.72, 1.5], [0.6, 2.6], [0.62, 3.6], [0.5, 4.1], [0.2, 4.35], [0, 4.35]], coat, person); sph(0.42, coat, 0, 4.75, 0, person);
const umbrella = grp(0.25, 4.4, 0, person), dome = new THREE.Mesh(new THREE.SphereGeometry(2.1, 8, 10, 0, TAU, 0, 1.05), M('#d8304c', { side: THREE.DoubleSide, flatShading: true, emissive: '#d8304c', emissiveIntensity: 0.15 })); dome.scale.y = 0.75; dome.position.y = 0.6; umbrella.add(dome); cyl(0.04, 0.04, 2.8, metal, 0, 0.7, 0, umbrella);

// ---------- the wet road: a mirror picture of the street, broken up by the pebbles, clear in the puddles ----------
const pebbles = ctex(1024, 1024, (g, w) => { g.fillStyle = 'rgb(40,128,128)'; g.fillRect(0, 0, w, w); // red = how shiny, green and blue = which way the pebble leans
  for (let i = 0; i < 24000; i++) { const c = k => Math.floor(hsh(i, k) * 256); g.fillStyle = `rgb(${c(1)},${c(2)},${c(3)})`; g.beginPath(); g.ellipse(hsh(i, 4) * w, hsh(i, 5) * w, 2 + 5 * hsh(i, 6), 2 + 3 * hsh(i, 7), c(8), 0, 7); g.fill(); } }, [1, 1]); pebbles.colorSpace = THREE.NoColorSpace;
const mirror = new THREE.WebGLRenderTarget(K.W, K.H, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const below = new THREE.PerspectiveCamera(67, K.W / K.H, 0.1, 400), wet = { pebbles: { value: pebbles }, mirrorMap: { value: mirror.texture }, mirrorMatrix: { value: new THREE.Matrix4() }, loop: { value: 0 } };
const road = plane(80, 220, M('#08090d'), 0, 0, -70); road.rotation.x = -Math.PI / 2;
road.material.onBeforeCompile = s => { Object.assign(s.uniforms, wet);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPos = (modelMatrix * vec4(position, 1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vPos; uniform sampler2D mirrorMap, pebbles; uniform mat4 mirrorMatrix; uniform float loop;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
    vec2 rings(vec2 p) { vec2 sum = vec2(0.); // how the water tilts around each raindrop: one growing ring per cell, three layers
      for (float k = 0.; k < 3.; k++) { vec2 q = p * (.8 + .3 * k) + 17.3 * k, c = floor(q), d = fract(q) - .5 - .4 * (vec2(hash(c), hash(c + 9.)) - .5); float age = fract(hash(c + 5.) + loop * 5.), r = length(d), x = (r - age * .3) * 40.; sum += d / (r + .001) * sin(x) * exp(-x * x * .07) * (1. - age); }
      return sum; }`)
    .replace('#include <map_fragment>', `
      vec2 p = vPos.xz, near = (p - vec2(.6, 25.8)) / vec2(1.7, 2.); vec3 stone = texture2D(pebbles, p * .2).rgb, seen = normalize(vPos - cameraPosition), mirrored = vec3(0.);
      float puddle = smoothstep(.47, .53, noise(p * vec2(.3, .2) + 2.) * .5 + noise(p * vec2(1.1, .6)) * .3 + noise(p * 2.3) * .2 + .4 * exp(-dot(near, near)) + .06 * stone.r), rough = mix(.045, .003, puddle), turn = hash(gl_FragCoord.xy) * 6.283;
      vec2 tilt = mix((stone.gb - .5) * .11, rings(p) * .035, puddle);
      for (float i = .5; i < 24.; i++) { float a = i * 2.4 + turn, r = rough * sqrt(i / (24.5 - i)); vec3 ray = reflect(seen, normalize(vec3(tilt.x + cos(a) * r, 1., tilt.y + sin(a) * r))); ray.y = abs(ray.y);
        vec4 q = mirrorMatrix * vec4(vPos + ray * 24., 1.); mirrored += min(textureLod(mirrorMap, q.xy / q.w, rough * 45.).rgb, 5.) / 24.; } // many slightly turned rays = a soft, long reflection
      float shine = mix(.2, 1., pow(1. + seen.y, 4.)) * mix(.3 + stone.r, 1., puddle); diffuseColor.rgb *= mix(.4 + 1.2 * stone.r, .3, puddle);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .9;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += mirrored * shine;'); };
function drawMirror() { // the street seen from under the road is exactly what a mirror on the ground shows
  const c = K.camera.position, l = K.LAST_LOOK; below.position.set(c.x, -c.y, c.z); below.lookAt(l.x, -l.y, l.z); below.updateMatrixWorld();
  wet.mirrorMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(below.projectionMatrix).multiply(below.matrixWorldInverse);
  road.visible = falling.visible = false; K.renderer.setRenderTarget(mirror); K.renderer.clear(); K.renderer.render(scene, below); K.renderer.setRenderTarget(null); road.visible = falling.visible = true;
}

// ---------- rain and splashes ----------
const falling = grp(0, 0, 0, air), dummy = new THREE.Object3D(), many = (n, map) => { const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), BM('#ffffff', { map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), n); o.frustumCulled = false; falling.add(o); return o; };
const drops = many(2600, ctex(16, 128, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#fff0'); s.addColorStop(0.7, '#fffc'); s.addColorStop(1, '#fff0'); g.fillStyle = s; g.fillRect(4, 0, 8, h); }));
const splashes = many(260, ctex(64, 64, g => { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.ellipse(32, 54, 22, 5, 0, 0, 7); for (let i = -2; i < 3; i++) { g.moveTo(32 + i * 7, 48); g.lineTo(32 + i * 11, 26 + i * i * 4); } g.stroke(); }));
const place = (o, i, x, y, z, w, h, c) => { dummy.position.set(x, y, z); dummy.scale.set(w, h, 1); dummy.updateMatrix(); o.setMatrixAt(i, dummy.matrix); o.setColorAt(i, c); };
function letItRain(u) {
  for (let i = 0; i < drops.count; i++) { const z = 25 - hsh(i, 1) * 80, far = 30 - z, y = 34 * (1 - ((hsh(i, 2) + u * (4 + i % 3)) % 1)), x = (hsh(i, 3) - 0.5) * (4 + far * 0.6); // whole numbers of falls per loop
    dummy.rotation.z = -0.04; place(drops, i, x + y * 0.04, y, z, 0.016 + far * 0.0011, 1 + hsh(i, 5), bright(0.15 + 0.35 * hsh(i, 6), z > -4 && z < 9 && x < 1 ? '#ffc890' : x > 0 && z < 4 && i % 2 ? '#ff9ac8' : '#9cc4ff')); }
  for (let i = 0; i < splashes.count; i++) { const z = 24 - hsh(i, 11) * 40, age = (hsh(i, 12) + u * 6) % 1, size = 0.06 + 0.16 * age; dummy.rotation.z = 0; place(splashes, i, (hsh(i, 13) - 0.5) * (30 - z) * 0.62, size * 0.4, z, size, size, bright(0.32 * (1 - age), '#cfe0ff')); }
  for (const o of [drops, splashes]) o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true;
}

for (const [c, x, y, z, k, d] of [[PINK, 3, 13, 1, 160, 34], [MINT, -4, 14, -2, 40, 24], [AMBER, 4, 10, -22, 80, 30], [VIOLET, -3, 16, -30, 90, 34], [CYAN, 3, 9, -44, 80, 34]]) { const l = new THREE.PointLight(c, k, d); l.position.set(x, y, z); scene.add(l); } // what the signs throw on the walls
scene.onBeforeRender = () => { air.visible = !scene.overrideMaterial; }; // the lens blur reads a depth picture: rain and glow must not be in it

// ---------- the shot ----------
const S = [];
S[1] = {
  stage: (s, u) => { wet.loop.value = u; letItRain(u); const swing = (i, k) => k * Math.sin(TAU * (u - i));
    lanterns.forEach((l, i) => { l.rotation.z = swing(i * 0.3, 0.05); }); cloths.forEach((c, i) => { c.rotation.x = swing(i * 0.12, 0.06); }); umbrella.rotation.z = -0.12 + swing(0, 0.03);
    steam.forEach((p, i) => { const k = (i / steam.length + u * 2) % 1; p.position.set(-1.5 + 0.5 * Math.sin(TAU * (k + i * 0.37)) + k, 3.6 + k * 7, 3.4); p.scale.setScalar(1 + k * 4); p.material.opacity = 0.35 * Math.sin(Math.PI * k) * (1 - k); });
  },
  cam: (s, u) => { const p = [0.35 * Math.sin(TAU * u), 1.3 + 0.05 * Math.sin(2 * TAU * u), 30], l = [0.15, 2.1, 0]; K.cam(0, p, p, l, l, 55); drawMirror(); },
  post: { bloom: { strength: 0.5, radius: 0.7, threshold: 0.9 }, dof: { aperture: 0.00016 } },
};
finish(S, { look: () => 'neon', fillAt: () => 0, hl: { song: '#ff7ab0', bowl: '#ffc06a', rain: '#7fe0ff' } });
air.traverse(o => { o.castShadow = o.receiveShadow = false; });
