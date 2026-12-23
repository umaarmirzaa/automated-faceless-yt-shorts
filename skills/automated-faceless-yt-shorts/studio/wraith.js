// A hooded, ragged, floating wraith: organic shapes, not Roblox blocks.
// wraith() -> { g, set(x, y, z, ry, scale, t, { mouth, reach, lean }) }. Origin = the bottom of the trailing cloak.
import { K, hsh, M, BM, sph, cyl, cone, grp, dyn } from './anime.js';
const { THREE, clamp } = K;

// ragged cloth alpha: solid at the top, torn into strips and holes toward the bottom
const rag = (seed, holes) => { const t = K.ctex(256, 512, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 512); g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0);
  for (let i = 16; i >= 0; i--) { const x = i * 16, tip = 340 + hsh(i, seed) * 170, notch = 230 + hsh(i, seed + 1) * 130; g.lineTo(x, notch); g.lineTo(x - 8, i % 2 ? tip : 512 - hsh(i, seed + 2) * 40); }
  g.lineTo(0, 0); g.fill(); g.fillStyle = '#000';
  for (let i = 0; i < holes; i++) { g.beginPath(); g.ellipse(hsh(i, seed + 3) * 256, 230 + hsh(i, seed + 4) * 220, 4 + hsh(i, seed + 5) * 11, 14 + hsh(i, seed + 6) * 46, hsh(i, 7) * 0.6 - 0.3, 0, 7); g.fill(); } }); t.colorSpace = THREE.NoColorSpace; return t; };
const weave = K.ctex(256, 256, g => { g.fillStyle = '#12131b'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1400; i++) { g.fillStyle = ['#07080d', '#1d1f2b', '#262938', '#0b0c12'][i % 4]; g.fillRect(hsh(i, 1) * 256, hsh(i, 2) * 256, 2, 6 + hsh(i, 3) * 22); } });
const cloth = (alpha) => new THREE.MeshStandardMaterial({ map: weave, alphaMap: alpha, alphaTest: alpha ? 0.5 : 0, side: THREE.DoubleSide, roughness: 1 });
const hideTex = K.ctex(256, 256, g => { g.fillStyle = '#6a6560'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 170; i++) { g.strokeStyle = i % 3 ? '#453f3b' : '#807a73'; g.lineWidth = 1 + hsh(i, 4) * 2; const x = hsh(i, 1) * 256, y = hsh(i, 2) * 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + hsh(i, 5) * 30 - 15, y + 26, x + hsh(i, 6) * 24 - 12, y + 30 + hsh(i, 3) * 50); g.stroke(); } });
const puffTex = K.ctex(128, 128, g => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(10,11,18,.85)'); r.addColorStop(1, 'rgba(10,11,18,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

// a cloth mesh that ripples: keeps its rest positions and bends them every frame
const waving = (geo, mat, parent, amp, phase) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false; parent.add(m);
  const p = geo.attributes.position, rest = p.array.slice(); let lo = 1e9, hi = -1e9; for (let i = 1; i < rest.length; i += 3) { lo = Math.min(lo, rest[i]); hi = Math.max(hi, rest[i]); }
  m.userData.wave = t => { for (let i = 0; i < p.count; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], k = ((hi - y) / (hi - lo || 1)) ** 1.5;
      p.setXYZ(i, x + k * amp * Math.sin(t * 2.6 + y * 1.3 + phase), y, z + k * amp * 1.3 * Math.sin(t * 2.1 + y * 1.1 + x * 2 + phase)); } p.needsUpdate = true; geo.computeVertexNormals(); };
  return m; };

export function wraith(seed = 1) {
  const g = dyn(grp()), body = grp(0, 0, 0, g), waves = [];
  // robe: a folded, torn cone
  const prof = [[2.2, 0], [1.75, 1.2], [1.25, 2.6], [1.05, 3.8], [1.15, 4.9], [1.35, 5.8], [0.95, 6.5], [0.45, 6.9]].map(([r, y]) => new THREE.Vector2(r, y));
  const robe = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(40), 72), rp = robe.attributes.position;
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), a = Math.atan2(x, z), f = 1 + (0.16 * Math.sin(a * 9 + y * 1.4 + seed) + 0.07 * Math.sin(a * 23 - y * 3)) * clamp((6.2 - y) / 3);
    rp.setXYZ(i, x * f, y, z * f * 0.72 - ((6.9 - y) / 6.9) ** 2 * 1.6); }   // the tail drifts back
  const uv = robe.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, clamp(rp.getY(i) / 6.9));
  const robeA = rag(seed, 34); robeA.wrapS = THREE.RepeatWrapping;
  waves.push(waving(robe, cloth(robeA), body, 0.35, seed));
  const inner = cyl(0.7, 0.9, 3.4, M('#050509', { roughness: 1 }), 0, 4.6, -0.35, body); inner.scale.z = 0.6;
  // loose torn strips from the shoulders and arms
  const strip = [rag(seed + 11, 14), rag(seed + 23, 20), rag(seed + 37, 9)].map(cloth);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + hsh(i, seed) * 0.3, len = 3.6 + hsh(i, seed + 1) * 3, geo = new THREE.PlaneGeometry(0.8 + hsh(i, 2) * 0.8, len, 4, 16); geo.translate(0, -len / 2, 0);
    const holder = grp(Math.sin(a) * 1.2, 5.9 - hsh(i, 3) * 0.7, Math.cos(a) * 0.75 - 0.2, body); holder.rotation.set(-Math.cos(a) * 0.22 + 0.2, a, Math.sin(a) * 0.12); if (Math.cos(a) > 0.8) holder.position.x += Math.sign(Math.sin(a) || 1) * 0.6;
    waves.push(waving(geo, strip[i % 3], holder, 0.5, i * 1.7 + seed)); }
  // head: ribbed neck, grey wrinkled face with no eyes, a round open mouth, a deep hood
  const head = grp(0, 6.75, 0.15, body); const hide = M('#ffffff', { map: hideTex, roughness: 0.75 }), black = BM('#030204');
  for (let i = 0; i < 4; i++) { const n = new THREE.Mesh(new THREE.TorusGeometry(0.2 - i * 0.008, 0.075, 8, 24), M('#8a847c', { map: hideTex, roughness: 0.9 })); n.rotation.x = Math.PI / 2; n.position.set(0, -0.05 + i * 0.17, 0.2); head.add(n); }
  const fg = new THREE.SphereGeometry(0.62, 64, 48), fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i), k = 1 + 0.045 * Math.sin(x * 23 + Math.sin(y * 9) * 2) * Math.sin(y * 7 + z * 11) - 0.12 * Math.exp(-((Math.abs(x) - 0.38) ** 2 + (y + 0.12) ** 2) * 28); fp.setXYZ(i, x * k * (y < 0 ? 1 + y * 0.35 : 1), y * k, z * k); }
  fg.computeVertexNormals(); const face = new THREE.Mesh(fg, hide); face.position.set(0, 1.05, 0.18); face.scale.set(0.92, 1.28, 0.8); head.add(face);
  for (const sx of [-1, 1]) { const hollow = sph(0.17, M('#241c17', { roughness: 1 }), sx * 0.23, 1.38, 0.6, head); hollow.scale.set(1.15, 0.7, 0.3); hollow.rotation.z = sx * 0.35; const brow = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 18, Math.PI), M('#4a423c')); brow.position.set(sx * 0.23, 1.42, 0.65); brow.rotation.z = sx * -0.2; head.add(brow); }
  const mouth = grp(0, 0.76, 0.67, head); const ring = (r, th, color, z, rough) => { const geo = new THREE.TorusGeometry(r, th, 16, 64), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), k = 1 + 0.07 * Math.sin(a * 7 + seed) + 0.05 * Math.sin(a * 17); p.setXYZ(i, x * k, y * k, p.getZ(i) * (1 + 0.5 * Math.sin(a * 23))); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, M(color, { roughness: rough })); m.position.z = z; mouth.add(m); };
  ring(0.235, 0.06, '#6e5552', 0, 0.8); ring(0.185, 0.035, '#8a4a50', 0.035, 0.4); ring(0.11, 0.022, '#2c1216', 0.03, 0.9);
  const throat = sph(0.19, black, 0, 0, -0.045, mouth); throat.scale.z = 0.35;
  const hoodM = cloth(null); const hood = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32, Math.PI * 0.5 + 0.92, Math.PI * 2 - 1.84), hoodM); hood.scale.set(0.92, 1.18, 0.98); hood.position.set(0, 1.18, 0.05); head.add(hood);
  const peak = cone(0.55, 0.9, hoodM, 0, 2.15, -0.25, head, 24); peak.rotation.x = -0.7;
  for (const sx of [-1, 1]) { const drape = new THREE.PlaneGeometry(0.9, 1.9, 3, 8); drape.translate(0, -0.95, 0); const h = grp(sx * 0.72, 0.95, 0.35, head); h.rotation.set(0, sx * 0.5, sx * 0.12); waves.push(waving(drape, strip[1], h, 0.12, sx * 3)); }
  // long arms with grey clawed hands
  const grey = M('#b9bcb8', { roughness: 0.55 }), claw = M('#d8d6cc', { roughness: 0.35 });
  const arms = [-1, 1].map(sx => { const arm = grp(sx * 1.25, 5.7, 0.1, body);
    const up = cyl(0.3, 0.46, 1.7, cloth(null), 0, -0.75, 0, arm); up.rotation.z = sx * 0.05;
    const fore = grp(0, -1.55, 0, arm); fore.rotation.x = -1.25; cyl(0.2, 0.34, 1.4, cloth(null), 0, -0.6, 0, fore); cyl(0.09, 0.13, 0.8, grey, 0, -1.55, 0, fore);
    const hand = grp(0, -2, 0, fore); sph(0.2, grey, 0, 0, 0, hand).scale.set(1.2, 1.1, 0.55);
    for (let i = 0; i < 4; i++) { const f = grp((i - 1.5) * 0.13, -0.12, 0, hand); f.rotation.z = (i - 1.5) * 0.2; cyl(0.05, 0.065, 0.46, grey, 0, -0.23, 0, f, 8); const tip = grp(0, -0.46, 0, f); tip.rotation.x = -0.45; cyl(0.035, 0.05, 0.4, grey, 0, -0.2, 0, tip, 8); const c = cone(0.04, 0.3, claw, 0, -0.52, 0, tip, 8); c.rotation.x = Math.PI; }
    const th = grp(-sx * 0.25, 0, 0.05, hand); th.rotation.z = -sx * 0.9; cyl(0.045, 0.06, 0.4, grey, 0, -0.2, 0, th, 8);
    return arm; });
  const puffs = Array.from({ length: 22 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0.55 })); g.add(s); return s; });
  const set = (x, y, z, ry, s, t, { mouth: mo = 1, reach = 0, lean = 0, bare = false } = {}) => {
    g.visible = true; g.position.set(x, y + Math.sin(t * 1.7 + seed) * 0.25 * s, z); g.rotation.set(0, ry, 0); g.scale.setScalar(s);
    head.visible = inner.visible = !bare; arms.forEach(a => a.visible = !bare); body.rotation.set(lean, 0, Math.sin(t * 1.1 + seed) * 0.04); waves.forEach(w => w.userData.wave(t));
    mouth.scale.set(mo, mo * 1.2, 1); head.rotation.z = Math.sin(t * 0.8 + seed) * 0.07;
    arms.forEach((a, i) => { a.rotation.set(-reach * 1.1 + Math.sin(t * 1.9 + i * 2) * 0.07, 0, (i ? 1 : -1) * (0.22 - reach * 0.1)); });
    puffs.forEach((p, i) => { const k = (t * 0.22 + hsh(i, seed)) % 1; p.position.set((hsh(i, 1) - 0.5) * (2 + 3 * k), 2.6 - 3 * k, -0.4 - k * 2.6 + (hsh(i, 2) - 0.5)); p.scale.setScalar(0.8 + 2 * k); p.material.opacity = 0.6 * (1 - k); });
  };
  return { g, set };
}
