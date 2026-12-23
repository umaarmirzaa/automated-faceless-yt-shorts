// Short 01 (worked example): "In This Town, Fear Makes You Shrink". 20 shots. Sol is scared of everything; only someone that small can reach Bee under the floor.
import { K, hsh, M, GM, BM, bx, rbx, sph, cyl, cone, grp, plane, dyn, show, on, particles, fall, finish } from './anime.js';
const { THREE, scene, avatar, put, clamp, lerp, ease } = K;

// ---------- cast ----------
const sol = avatar({ skin: '#f2cfb0', hair: '#2a1a14', style: 'tousled', eyes: 'anime', iris: '#3a7ac8', faceOpts: 'shade', shirt: '#3f9a6a', pants: '#2d3b55', scale: 0.8, shadow: 0 });
const bee = avatar({ skin: '#f4d6c4', hair: '#8a4a22', style: 'bobcut', eyes: 'anime', iris: '#8a4ac8', shirt: '#ffb23a', pants: '#c0486a', scale: 0.62, shadow: 0 });
const dad = avatar({ skin: '#e8b48a', hair: '#3a2416', style: 'sidepart', eyes: 'calm', shirt: '#2c5f9a', pants: '#333844', scale: 1.15, shadow: 0 });
const brave = [['sidepart', '#111111', '#8d5a3b', '#c0392b'], ['pony', '#5a3a1e', '#f0d0b8', '#8e44ad'], ['messy', '#14110f', '#e8b48a', '#e0a824']].map(([style, hair, skin, shirt]) => avatar({ skin, hair, style, shirt, scale: 1.2, shadow: 0 }));
const size = (a, s) => { a.scale = s; a.root.scale.setScalar(s); };
const stand = (a, x, z, ry, t, face = 'neutral', o = {}) => put(a, { x, z, ry, face, t, shadow: 0, ...o });
const shake = (t, k = 0.05) => Math.sin(t * 38) * k;

// ---------- the street ----------
const R = { x: 1200, z: 900 };
bx(70, 0.1, 60, M('#8fbf6a', { roughness: 1 }), R.x, 0.04, R.z); bx(70, 0.06, 11, M('#c9c5bd', { roughness: 1 }), R.x, 0.12, R.z);
for (let i = -4; i <= 4; i++) { const x = R.x + i * 8.4, h = 6 + hsh(i, 1) * 3, c = ['#e8d7b0', '#d9886a', '#9cc2d9', '#b9d48c', '#e7b7c8'][(i + 4) % 5];
  K.solid(bx(7, h, 5, M(c), x, h / 2, R.z - 11)); const r = cone(5.4, 3, M('#8b3a2f'), x, h + 1.5, R.z - 11, scene, 4); r.rotation.y = Math.PI / 4;
  bx(1.5, 2.8, 0.1, M('#5a3d2b'), x - 1.6, 1.4, R.z - 8.45); bx(1.7, 1.7, 0.1, M('#bfe4ff', { emissive: '#7ab8e8', emissiveIntensity: 0.3 }), x + 1.4, 3, R.z - 8.45); }
const dog = dyn(grp()); const brown = M('#a8672e'), nose = M('#1b1b1b');
rbx(2.6, 1.3, 1.2, brown, 0, 1.5, 0, dog, 0.5); rbx(1.2, 1.15, 1.15, brown, 1.6, 2.5, 0, dog, 0.4); rbx(0.7, 0.55, 0.7, brown, 2.4, 2.25, 0, dog, 0.2); sph(0.14, nose, 2.8, 2.4, 0, dog);
for (const z of [-0.3, 0.3]) { sph(0.12, nose, 2.2, 2.8, z, dog); cone(0.24, 0.7, M('#7a4620'), 1.4, 3.3, z * 1.6, dog); }
for (const x of [-0.9, 0.9]) for (const z of [-0.4, 0.4]) rbx(0.36, 1, 0.36, brown, x, 0.5, z, dog, 0.14);
const tail = rbx(0.25, 1.1, 0.25, brown, -1.5, 2.3, 0, dog, 0.1); tail.rotation.z = 0.7;

// ---------- the house: Sol's room, floor boards with a crack ----------
const H = { x: 1320, z: 900 }, WZ = H.z - 7;
const wood = M('#b07c48', { roughness: 0.9 }), woodB = M('#9a6a3c', { roughness: 0.9 }), dk = M('#3a2416'), wall = M('#8fa6c4', { roughness: 0.95 });
bx(44, 0.1, 34, dk, H.x, 0.02, H.z);
for (let i = -15; i <= 15; i++) bx(1.34, 0.12, 30, i % 2 ? wood : woodB, H.x + i * 1.4, 0.07, H.z);
for (const [x, w, y, h] of [[-10.5, 15, 6, 12], [10.5, 15, 6, 12], [0, 6, 1.5, 3], [0, 6, 10.5, 3]]) K.solid(bx(w, h, 0.6, wall, H.x + x, y, WZ));
for (const x of [-18, 18]) K.solid(bx(0.6, 12, 26, wall, H.x + x, 6, H.z + 6));
for (const [w, h, x, y] of [[6.3, 0.25, 0, 3], [6.3, 0.25, 0, 9], [0.25, 6, -3, 6], [0.25, 6, 3, 6], [0.15, 6, 0, 6], [6, 0.15, 0, 6]]) bx(w, h, 0.4, M('#f4efe6'), H.x + x, y, WZ + 0.1);
const skyMat = BM('#1a2448'); plane(8, 8, skyMat, H.x, 6, WZ - 1.2);
const bolt = dyn(grp(H.x, 0, WZ - 1)); for (const [x, y, a] of [[0.6, 8.1, 0.5], [0.1, 6.7, -0.6], [0.5, 5.3, 0.5], [0, 4, -0.2]]) { const s = bx(0.22, 1.8, 0.06, GM('#e8f4ff', 3), x, y, 0, bolt); s.rotation.z = a; }
const flash = new THREE.PointLight('#cfe4ff', 0, 40); flash.position.set(H.x, 7, H.z - 3); scene.add(flash);
const rain = particles(90, [0.05, 0.6, 0.05], [BM('#9fc4ff')]);
// bed
rbx(5, 1.2, 8, M('#7a4a28'), H.x - 11, 0.7, H.z - 2); rbx(4.7, 0.7, 7.6, M('#e8e8f0'), H.x - 11, 1.55, H.z - 2); rbx(4.8, 0.3, 5, M('#c8506a'), H.x - 11, 2, H.z - 0.8); rbx(3.4, 0.5, 1.5, M('#ffffff'), H.x - 11, 2.1, H.z - 5);
const rug = dyn(cyl(3.2, 3.2, 0.06, M('#b8505a', { roughness: 1 }), H.x - 3.5, 0.16, H.z + 1, scene, 40));
// the crack: a jagged black split between two boards
const CR = { x: H.x + 1.4, z: H.z + 2 };
for (let i = -5; i <= 5; i++) { const s = bx(0.5 - Math.abs(i) * 0.07, 0.02, 0.5, BM('#050308'), CR.x + (hsh(i, 2) - 0.5) * 0.2, 0.14, CR.z + i * 0.42); s.castShadow = false; }
for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const sp = cone(0.07, 0.5, M('#d8a868'), CR.x + sx * 0.32, 0.18, CR.z - 1.5 + i + sx * 0.3, scene, 5); sp.rotation.z = sx * Math.PI / 2; }
// table and the giant chair
const table = dyn(grp(H.x + 6, 0, H.z - 1)); rbx(6, 0.4, 4, wood, 0, 3.4, 0, table); for (const x of [-2.6, 2.6]) for (const z of [-1.6, 1.6]) rbx(0.5, 3.3, 0.5, woodB, x, 1.65, z, table);
const chair = dyn(grp(H.x + 6, 0, H.z + 1)); rbx(3, 0.4, 3, M('#c0482c'), 0, 3, 0, chair); rbx(3, 4, 0.4, M('#c0482c'), 0, 5, -1.35, chair); for (const x of [-1.25, 1.25]) for (const z of [-1.25, 1.25]) rbx(0.4, 2.9, 0.4, M('#9a3420'), x, 1.45, z, chair);
// dad's fingers stuck in the crack
const fingers = dyn(grp()); const skin = M('#e8b48a'); rbx(0.9, 0.5, 1.5, skin, 0, 1.2, 0, fingers, 0.2); for (let i = 0; i < 4; i++) rbx(0.28, 1.3, 0.3, skin, 0, 0.55, -0.55 + i * 0.37, fingers, 0.13); rbx(0.7, 3, 0.8, M('#2c5f9a'), 0.5, 2.6, 0, fingers, 0.25).rotation.z = -0.35;
// boards lifting as the kids grow
const lifted = dyn(grp(CR.x, 0, CR.z)); const halves = [-1, 1].map(sx => { const g = grp(sx * 2.2, 0.2, 0, lifted); rbx(1.8, 0.2, 4.6, wood, -sx * 0.9, 0, 0, g, 0.05); return g; }); bx(3.6, 0.03, 4.6, BM('#050308'), 0, 0.15, 0, lifted);
const glow = new THREE.PointLight('#ffd08a', 0, 18); scene.add(glow);

// ---------- under the floor ----------
const U = { x: 1450, z: 900 };
const soil = M('#3a281c', { roughness: 1 });
bx(60, 0.1, 40, soil, U.x, 0.04, U.z); K.solid(bx(60, 24, 0.6, M('#1c120e', { roughness: 1 }), U.x, 12, U.z - 9));
for (const x of [-9, 8.5]) K.solid(bx(2.4, 20, 3, M('#5a3a22', { roughness: 1 }), U.x + x, 10, U.z - 5));
for (let i = -6; i <= 6; i++) if (i) bx(2.7, 1, 22, M('#4a3020'), U.x + i * 2.9, 13.5, U.z - 2);
for (let i = 0; i < 60; i++) sph(0.1 + hsh(i, 5) * 0.35, M(i % 3 ? '#5a4434' : '#7a6450'), U.x + (hsh(i, 1) - 0.5) * 24, 0.15, U.z + (hsh(i, 2) - 0.5) * 14);
const button = grp(U.x - 3.8, 2.3, U.z - 3); button.rotation.x = -0.25; const bm = M('#c8383c', { roughness: 0.4 }); cyl(2.2, 2.2, 0.6, bm, 0, 0, 0, button, 40).rotation.x = Math.PI / 2; const rim = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.24, 10, 40), bm); rim.position.z = 0.3; button.add(rim); for (const x of [-0.45, 0.45]) for (const y of [-0.45, 0.45]) sph(0.24, M('#2a0c10'), x, y, 0.28, button).scale.z = 0.3;
const nail = grp(U.x + 4.6, 0, U.z - 2.5); cyl(0.2, 0.2, 5, M('#9aa0aa', { metalness: 0.6, roughness: 0.35 }), 0, 2.5, 0, nail); cyl(0.7, 0.7, 0.2, M('#9aa0aa', { metalness: 0.6, roughness: 0.35 }), 0, 5, 0, nail); nail.rotation.z = -0.3;
const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 3.2, 14, 24, 1, true), BM('#ffe2a8', { transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide })); shaft.position.set(U.x, 7, U.z - 3.5); scene.add(shaft);
const under = new THREE.PointLight('#ffd7a0', 90, 30); under.position.set(U.x + 1, 8, U.z + 4); scene.add(under);
const motes = particles(40, [0.07, 0.07, 0.07], [BM('#ffe2a8')]), sweat = particles(8, [0.08, 0.18, 0.08], [BM('#9fd8ff')]), tears = particles(6, [0.07, 0.2, 0.07], [BM('#9fd8ff')]);

// ---------- shots ----------
const X = H.x, Z = H.z, E = Math.PI / 2;
const drop = (s, at = 0.45, d = 0.3) => ease(clamp((s - at) / d));
const solT = (a, x, z, ry, t, sc, face = 'sweat', o = {}) => { size(a, sc); stand(a, x + shake(t, 0.03 * sc), z, ry, t, face, { armL: -0.5, armR: -0.5, armLz: -0.15, armRz: 0.15, ...o }); };
const S = [];
// 1 a bark, and he drops to half size
S[1] = { stage: (s, u, t) => { const k = drop(s, 0.55); show(dog, R.x - 3.4 + 0.3 * Math.max(0, Math.sin(s * 14)), 0.1, R.z + 1); tail.rotation.z = 0.7 + 0.4 * Math.sin(t * 15); solT(sol, R.x + 1.6, R.z + 1, -E + 0.7, t, lerp(0.85, 0.42, k), s > 0.45 ? 'shock' : 'neutral'); }, cam: (s, u, t) => on(u, [R.x - 0.4, R.z + 1], 'full', { az: 0.1, el: 0.06, push: 0.9, dy: 2.4, w: 8.4, t }), shake: 0.55 };
// 2 brave people stay tall
S[2] = { stage: (s, u, t) => { brave.forEach((a, i) => stand(a, R.x - 6 + i * 4 + s * 2.2, R.z + (i % 2) * 1.6 - 0.5, E - 0.45, t, i % 2 ? 'content' : 'cool', { walk: 0.45, phase: s * 8 + i * 2 })); solT(sol, R.x + 1.4, R.z + 3, -0.2, t, 0.34); }, cam: (s, u, t) => K.cam(u, [R.x + 1, 1.2, R.z + 17], [R.x + 1, 1.6, R.z + 15], [R.x, 4.2, R.z], [R.x, 3.8, R.z], 44, undefined, t) };
// 3 I'm Sol
S[3] = { stage: (s, u, t) => { show(table, X + 6, 0, Z - 1); solT(sol, X + 3.2, Z + 0.9, 0.35, t, 0.4, 'sweat', { armR: -1.3, armRz: -0.5 }); fall(sweat, t, [X + 3.95, Z + 1.2], { r: 0.2, h: 0.7, speed: 1, floor: 1.4 }); }, cam: (s, u, t) => on(u, [X + 3.7, Z + 0.9], 'full', { az: -0.15, el: 0.08, push: 0.82, dy: 1.7, w: 4.6, t }) };
// 4 dogs, thunder, the dark: smaller every flash
S[4] = { stage: (s, u, t) => { const i = Math.min(2, Math.floor(u * 3)); const sc = [0.55, 0.4, 0.27][i]; if (i === 0) show(dog, X - 3.6, 0.1, Z + 1.5, 0.1, 1.1); if (i === 1) { show(bolt, X, 0, WZ - 1); flash.intensity = 60; } solT(sol, X + (i ? 0 : 0.6), Z + 1.5, 0, t, sc, 'shock', { armL: -1.6, armR: -1.6 }); }, cam: (s, u, t) => { const i = Math.min(2, Math.floor(u * 3)); if (i === 0) on(u, [X - 1, Z + 1.5], 'full', { dy: 2.2, w: 7.6, t }); else if (i === 1) K.cam(0, [X, 1.4, Z + 11], [X, 1.4, Z + 11], [X, 4, WZ], [X, 4, WZ], 42, undefined, t); else K.closeUp(u, [X, 1.15, Z + 1.5], [0.1, 0.18, 1], 5.5, 4.4, 30, t); } };
// 5 shorter than a chair
S[5] = { stage: (s, u, t) => { show(chair, X + 6, 0, Z + 1); solT(sol, X + 3.2, Z + 1.6, 0.25, t, 0.45, 'sad', { nod: -0.3 }); }, cam: (s, u, t) => K.cam(u, [X + 5, 0.9, Z + 14], [X + 4.8, 1.2, Z + 12], [X + 4.8, 3.2, Z + 1], [X + 4.6, 2.8, Z + 1], 42, undefined, t) };
// 6 just be brave: Dad's huge face
S[6] = { stage: (s, u, t) => { size(dad, 1.15); stand(dad, X + 1, Z + 0.2, 0, t, 'determined', { nod: 0.3, talking: true, talkRest: 'determined' }); dad.root.rotation.x = 0.22; solT(sol, X - 0.7, Z + 4, 2.5, t, 0.34); }, cam: (s, u, t) => K.cam(u, [X + 1.4, 2.2, Z + 13.5], [X + 1.2, 2.2, Z + 12], [X + 0.4, 3.5, Z + 0.5], [X + 0.5, 3.7, Z + 0.7], 44, undefined, t) };
// 7 puffs his chest, shrinks again
S[7] = { stage: (s, u, t) => { const brav = s < u * 0 + 0.7; const k = drop(s, 0.75, 0.35); size(sol, lerp(0.58, 0.32, k)); stand(sol, X, Z + 1.5, 0.15, t, brav ? 'determined' : 'sad', brav ? { armLz: 0.7, armRz: -0.7, nod: -0.2 } : { nod: 0.3 }); }, cam: (s, u, t) => on(u, [X, Z + 1.5], 'full', { az: 0.05, el: 0.08, push: 0.9, dy: 1.9, w: 4.2, t }) };
// 8 the storm
const storm = (s, t) => { fall(rain, t, [X, WZ - 0.8], { r: 3, h: 8, speed: 11, floor: 2 }); rain.userData.list.forEach(o => { o.position.z = WZ - 0.9; }); const on_ = s < 0.2 || (s > 0.42 && s < 0.55); if (on_) { show(bolt, X, 0, WZ - 1); flash.intensity = 75; } skyMat.color.set(on_ ? '#6a86c8' : '#1a2448'); };
S[8] = { stage: (s, u, t) => storm(s, t), cam: (s, u, t) => K.cam(u, [X - 4, 4, Z + 11], [X - 1.4, 5, Z + 5], [X, 5.6, WZ], [X, 6, WZ], 46, undefined, t), shake: 0.1 };
// 9 Bee shrinks to a bean on the rug
S[9] = { stage: (s, u, t) => { show(rug, X - 3.5, 0.16, Z + 1); storm((s + 0.2) % 1.6, t); const k = ease(clamp((s - 0.5) / 1.8)); size(bee, lerp(0.66, 0.13, k)); stand(bee, X - 3.5 + shake(t, 0.03), Z + 1, 0.15, t, 'shock', { y: 0.2, armL: -2.5, armR: -2.5, armLz: -0.4, armRz: 0.4 }); }, cam: (s, u, t) => K.cam(u, [X - 3, 4.2, Z + 10], [X - 3.4, 1.6, Z + 6], [X - 3.5, 2, Z + 1], [X - 3.5, 0.6, Z + 1], 38, undefined, t) };
// 10 she slips through the crack
S[10] = { stage: (s, u, t) => { const k = ease(clamp((s - 0.5) / 0.8)); size(bee, 0.2); put(bee, { x: CR.x, z: CR.z, y: lerp(0.15, -1.4, k), ry: 0.2, face: 'shock', t, shadow: 0, armL: -2.9, armR: -2.9 }); bee.dot.visible = false; }, cam: (s, u, t) => K.closeUp(u, [CR.x, 0.55, CR.z], [0.15, 0.55, 1], 6.5, 4.6, 32, t), shake: 0.5 };
// 11 Dad's hand will not fit
S[11] = { stage: (s, u, t) => show(fingers, CR.x + 0.05 + shake(t * 0.7, 0.06), 0.1 + 0.08 * Math.abs(Math.sin(s * 9)), CR.z), cam: (s, u, t) => K.closeUp(u, [CR.x, 0.9, CR.z], [-0.75, 0.55, 1], 8.5, 7, 32, t) };
// 12 too brave to shrink
const kneel = (t, face, o = {}) => { size(dad, 1.15); put(dad, { x: CR.x - 2.6, z: CR.z, y: -0.9, ry: E - 0.6, face, t, shadow: 0, armL: -0.9, armR: -0.9, nod: 0.25, ...o }); dad.dot.visible = false; };
S[12] = { stage: (s, u, t) => kneel(t, 'sweat', { y: -0.9 + shake(t, 0.04) }), cam: (s, u, t) => K.closeUp(u, [CR.x - 2.6, 3.9, CR.z], [0.75, 0.05, 1], 9.5, 8, 32, t) };
// 13 pitch black
S[13] = { stage: () => {}, cam: (s, u, t) => K.closeUp(u, [CR.x, 0.14, CR.z], [0.05, 1, 0.18], 5.5, 0.9, 40, t) };
// 14 his eyes
S[14] = { stage: (s, u, t) => solT(sol, X, Z + 2, 0, t, 0.8, 'shock'), cam: (s, u, t) => K.closeUp(u, [X, 3.75, Z + 2.5], [0.03, 0.02, 1], 5.6, 4.2, 28, t) };
// 15 shrinking: the room grows around him
S[15] = { stage: (s, u, t) => { const sc = lerp(0.8, 0.24, ease(u)); solT(sol, CR.x + 1.4, CR.z, -0.35, t, sc, 'sweat'); kneel(t, 'shock', { x: CR.x - 4, z: CR.z - 2.5 }); }, cam: (s, u, t) => K.cam(u, [CR.x + 2, 2, CR.z + 11], [CR.x + 1.6, 1.1, CR.z + 8], [CR.x + 0.6, 2.4, CR.z], [CR.x + 0.8, 1.6, CR.z], 42, undefined, t) };
// 16 until he fits
S[16] = { stage: (s, u, t) => { const walk = clamp(s / 0.35), sink = ease(clamp((s - 0.4) / 0.5)); size(sol, 0.2); put(sol, { x: lerp(CR.x + 1.1, CR.x, walk), z: CR.z, y: lerp(0.15, -1.2, sink), ry: -E + 0.9, walk: walk < 1 ? 1 : 0, phase: s * 16, face: 'determined', t, shadow: 0 }); sol.dot.visible = false; }, cam: (s, u, t) => K.closeUp(u, [CR.x + 0.2, 0.55, CR.z], [0.2, 0.45, 1], 6, 4.8, 32, t) };
// 17 Bee, crying by a lost button
const crying = (t, x, z, ry) => { size(bee, 0.7); put(bee, { x: U.x + x, z: U.z + z, y: 0.1, ry, sit: true, seatY: 0.45, face: 'sad', nod: 0.22, armL: -1.1, armR: -1.1, armLz: -0.35, armRz: 0.35, t, shadow: 0 }); fall(tears, t, [U.x + x, U.z + z + 0.7], { r: 0.45, h: 1.1, speed: 1.4, floor: 0.6 }); };
S[17] = { stage: (s, u, t) => { crying(t, -1, -1, 0.25); fall(motes, t, [U.x, U.z], { r: 5, h: 10, speed: 0.4, drift: 0.4 }); }, cam: (s, u, t) => K.cam(u, [U.x + 1.5, 5, U.z + 15], [U.x + 0.4, 3, U.z + 8.5], [U.x - 1.8, 2.6, U.z - 2], [U.x - 1.3, 2, U.z - 1], 40, undefined, t) };
// 18 I'm scared too, but I'm here
S[18] = { stage: (s, u, t) => { const k = ease(clamp(s / 1.2)); crying(t, -1.2, 0, 0.75); if (s > 1.9) put(bee, { x: U.x - 1.2, z: U.z, y: 0.1, ry: 0.75, sit: true, seatY: 0.45, face: 'neutral', armL: -1.3, t, shadow: 0 }); size(sol, 0.8); stand(sol, U.x + 1.3, U.z, -0.8, t, s < 1.9 ? 'sweat' : 'content', { y: 0.1, armR: -1.35 * k, armRz: -0.15, talking: s < 3, talkRest: 'sweat' }); fall(motes, t, [U.x, U.z], { r: 5, h: 10, speed: 0.4, drift: 0.4 }); }, cam: (s, u, t) => on(u, [U.x, U.z], 'waist', { az: 0.04, el: 0.05, push: 0.86, dy: 2.6, w: 6.4, t }) };
// 19 they grow, the boards open
S[19] = { stage: (s, u, t) => { const k = ease(clamp(s / 2.2)); show(lifted, CR.x, 0, CR.z); halves.forEach((g, i) => { g.rotation.z = (i ? -1 : 1) * 1.3 * k; }); glow.position.set(CR.x, 0.6, CR.z - 1); glow.intensity = 14 * k; size(sol, lerp(0.25, 0.8, k)); size(bee, lerp(0.18, 0.62, k)); stand(sol, CR.x + 0.8, CR.z, -0.35, t, 'content', { y: 0.2, armR: -0.4, armRz: -0.75 }); stand(bee, CR.x - 0.9, CR.z, 0.35, t, 'laugh', { y: 0.2, armL: -0.4, armLz: 0.75 }); kneel(t, 'shock', { x: CR.x - 4.4, z: CR.z - 3 }); fall(motes, t, [CR.x, CR.z], { r: 3, h: 7, speed: 0.8, drift: 0.5 }); }, cam: (s, u, t) => K.cam(u, [CR.x + 0.5, 3, CR.z + 10], [CR.x + 0.4, 4.2, CR.z + 14], [CR.x, 1, CR.z], [CR.x - 0.4, 2.8, CR.z], 42, undefined, t) };
// 20 morning: Dad holds them both
S[20] = { stage: (s, u, t) => { size(dad, 1.15); size(sol, 0.8); size(bee, 0.62); skyMat.color.set('#ffd9a0'); glow.position.set(X, 6, Z - 3); glow.intensity = 70; stand(dad, X, Z + 0.6, 0, t, 'content', { armL: -0.55, armR: -0.55, armLz: 0.5, armRz: -0.5, nod: 0.18 }); stand(sol, X + 1.9, Z + 1.8, -0.4, t, u < 0.5 ? 'content' : 'laugh', { armR: -0.8, armRz: -0.5 }); stand(bee, X - 1.8, Z + 1.8, 0.4, t, 'laugh', { armL: -0.8, armLz: 0.5 }); fall(motes, t, [X, Z + 2], { r: 6, h: 9, speed: 0.4, drift: 0.5 }); }, cam: (s, u, t) => K.cam(u, [X + 0.3, 3.8, Z + 13], [X + 0.4, 5, Z + 19], [X, 3.2, Z + 1], [X, 3.4, Z + 1], 38, undefined, t) };

finish(S, {
  look: k => k <= 2 ? 'day' : k <= 7 ? 'gold' : k === 20 ? 'gold' : 'night',
  fillAt: k => k === 13 ? 0 : k >= 8 && k <= 19 ? 1.2 : 0.7,
  hl: { shrink: '#8ec5ec', shrank: '#8ec5ec', scared: '#c9a8ff', brave: '#ffb13b', sol: '#7fe0a8', bee: '#ffd53a', dad: '#ff9aa4', fit: '#ffd53a', here: '#ffd53a', dark: '#c9a8ff' },
  reset: (t, k) => { flash.intensity = 0; glow.intensity = 0; skyMat.color.set(k <= 7 ? '#bfe4ff' : '#1a2448'); },
});
