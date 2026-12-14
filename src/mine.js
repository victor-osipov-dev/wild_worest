// Мини-игра «шахта»: после прыжка в яму игрок падает в вагонетку и катится
// по извилистым рельсам. Дорогу перекрывают ворота с механизмами (чека
// лебёдки, замок, бочка пороха) и два завала, которые нужно подорвать
// зарядом. В конце тоннеля — обвал: вагонетка срывается в провал.
// По пути: пыль, падающие камни, летучие мыши, кристаллы, таблички и три
// пасхалки, которые можно прострелить.
import * as BABYLON from "@babylonjs/core";
import { arrows, getFireTexture, burstAt, sparksAt } from "./entities.js";
import { t, onLangChange } from "./i18n.js";
import { sfx } from "./audio.js";

const FLOOR_Y = -60;
const BASE_SPEED = 10;
const ACCEL = 4;
const BRAKE = 10;
const SEG = 4;                 // длина сегмента тоннеля
const SECRETS_TOTAL = 2;
const STOP_DIST = 4.6;         // вагонетка тормозит за столько метров до препятствия
const GATE_S = [50, 128, 206];
const GATE_VARIANTS = ["pin", "lock", "keg"];
const OBSTACLE_S = [100, 180];
// Участки с выбитыми шпалами: вагонетку трясёт, из-под колёс летят искры.
const BUMPS = [{ s: 36, len: 9 }, { s: 252, len: 10 }];

function makeMat(scene, name, diffuse, emissive, specular) {
  const m = new BABYLON.StandardMaterial(name, scene);
  m.diffuseColor = diffuse;
  if (emissive) m.emissiveColor = emissive;
  if (specular) m.specularColor = specular;
  return m;
}

// ---------- Процедурные текстуры (без внешних файлов) ----------
function dynTex(scene, name, size, draw, mip = true) {
  const tex = new BABYLON.DynamicTexture(name, { width: size, height: size }, scene, mip);
  draw(tex.getContext(), size);
  tex.update();
  tex.wrapU = tex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
  // На длинных стенах без анизотропии текстура смазывается в полосы.
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

function texMat(scene, name, tex, u, v, spec = 0.06, emissive = 0.03) {
  tex.uScale = u; tex.vScale = v;
  const m = new BABYLON.StandardMaterial(name, scene);
  m.diffuseTexture = tex;
  m.specularColor = new BABYLON.Color3(spec, spec, spec);
  m.emissiveColor = new BABYLON.Color3(emissive, emissive * 0.85, emissive * 0.7);
  return m;
}

// Скала: крупные пятна, мелкая крошка и трещины. Без горизонтальных полос,
// иначе стена на длинном тоннеле читается как деревянный щит. Пятна и
// трещины дублируются со сдвигом на тайл, чтобы швы между повторами
// текстуры не были видны на стенах.
function drawRock(g, s) {
  g.fillStyle = "#4a443c"; g.fillRect(0, 0, s, s);
  const blob = (x, y, r, dark) => {
    const col = dark
      ? `rgba(26,22,18,${0.08 + Math.random() * 0.16})`
      : `rgba(150,136,112,${0.05 + Math.random() * 0.12})`;
    for (let ox = -s; ox <= s; ox += s) {
      for (let oy = -s; oy <= s; oy += s) {
        const px = x + ox, py = y + oy;
        if (px < -r || px > s + r || py < -r || py > s + r) continue;
        const gr = g.createRadialGradient(px, py, 0, px, py, r);
        gr.addColorStop(0, col);
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
      }
    }
  };
  for (let i = 0; i < 70; i++) {
    blob(Math.random() * s, Math.random() * s,
      s * (0.05 + Math.random() * 0.22), Math.random() < 0.55);
  }
  // Крошка и мелкие включения. Точки у краёв дублируются на противоположной
  // стороне, чтобы не было шва на стыке повторов текстуры.
  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    const r = 0.6 + Math.random() * 2.4;
    g.fillStyle = Math.random() < 0.55
      ? `rgba(20,17,14,${0.12 + Math.random() * 0.26})`
      : `rgba(174,158,132,${0.07 + Math.random() * 0.16})`;
    const xs = [x], ys = [y];
    if (x < r) xs.push(x + s);
    if (x > s - r) xs.push(x - s);
    if (y < r) ys.push(y + s);
    if (y > s - r) ys.push(y - s);
    for (const px of xs) for (const py of ys) {
      g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
    }
  }
  const crack = (pts, color, width) => {
    for (let ox = -s; ox <= s; ox += s) {
      for (let oy = -s; oy <= s; oy += s) {
        g.strokeStyle = color; g.lineWidth = width;
        g.beginPath();
        g.moveTo(pts[0].x + ox, pts[0].y + oy);
        for (let k = 1; k < pts.length; k++) g.lineTo(pts[k].x + ox, pts[k].y + oy);
        g.stroke();
      }
    }
  };
  for (let i = 0; i < 18; i++) {
    const pts = [];
    let x = Math.random() * s, y = Math.random() * s;
    pts.push({ x, y });
    for (let k = 0; k < 5; k++) {
      x += (Math.random() - 0.5) * s * 0.16;
      y += (Math.random() - 0.5) * s * 0.16;
      pts.push({ x, y });
    }
    crack(pts, `rgba(17,14,11,${0.3 + Math.random() * 0.32})`, 0.6 + Math.random() * 1.1);
  }
  for (let i = 0; i < 12; i++) {
    const pts = [];
    let x = Math.random() * s, y = Math.random() * s;
    pts.push({ x, y });
    for (let k = 0; k < 4; k++) {
      x += (Math.random() - 0.5) * s * 0.14;
      y += (Math.random() - 0.5) * s * 0.14;
      pts.push({ x, y });
    }
    crack(pts, `rgba(188,172,142,${0.07 + Math.random() * 0.1})`, 0.5 + Math.random() * 0.7);
  }
}

// Пол: утоптанная порода с гравием и камешками, а не гладкая плита.
function drawGravel(g, s) {
  g.fillStyle = "#332e27"; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 55; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    const r = s * (0.04 + Math.random() * 0.16);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, Math.random() < 0.5
      ? `rgba(14,12,10,${0.12 + Math.random() * 0.18})`
      : `rgba(105,92,74,${0.05 + Math.random() * 0.1})`);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 850; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    const r = 1 + Math.random() * 4;
    const rot = Math.random() * Math.PI;
    const c = 52 + Math.random() * 42 | 0;
    g.fillStyle = `rgb(${c + 10},${c + 2},${c - 8})`;
    g.beginPath(); g.ellipse(x, y, r, r * (0.55 + Math.random() * 0.3), rot, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(190,176,148,.075)";
    g.beginPath(); g.ellipse(x - r * 0.25, y - r * 0.25, r * 0.45, r * 0.28, rot, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(8,7,5,.28)";
    g.beginPath(); g.ellipse(x + r * 0.3, y + r * 0.3, r * 0.55, r * 0.32, rot, 0, Math.PI * 2); g.fill();
  }
}

function drawWood(g, s) {
  g.fillStyle = "#6a4824"; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1100; i++) {
    const y = Math.random() * s, h = 1 + Math.random() * 2.2;
    g.fillStyle = `rgba(${40 + Math.random() * 55 | 0},${25 + Math.random() * 32 | 0},${10 + Math.random() * 18 | 0},${0.07 + Math.random() * 0.2})`;
    g.fillRect(0, y, s, h);
  }
  for (let y = 0; y < s; y += 44) {
    g.fillStyle = "rgba(22,13,6,.6)"; g.fillRect(0, y, s, 2);
  }
  for (let i = 0; i < 7; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    g.strokeStyle = "rgba(28,16,7,.55)"; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y, 4 + Math.random() * 5, 2 + Math.random() * 3, 0, 0, Math.PI * 2); g.stroke();
  }
}

function drawMetal(g, s) {
  g.fillStyle = "#585d61"; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y++) {
    const a = 0.04 + Math.random() * 0.11;
    g.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    g.fillRect(0, y, s, 1);
  }
  for (let i = 0; i < 170; i++) {
    g.fillStyle = `rgba(150,88,38,${0.05 + Math.random() * 0.16})`;
    g.beginPath(); g.arc(Math.random() * s, Math.random() * s, 2 + Math.random() * 9, 0, Math.PI * 2); g.fill();
  }
  for (let y = 16; y < s; y += 64) for (let x = 16; x < s; x += 64) {
    g.fillStyle = "rgba(24,24,26,.85)"; g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(210,210,215,.22)"; g.beginPath(); g.arc(x - 1, y - 1, 1.2, 0, Math.PI * 2); g.fill();
  }
}

function drawDust(g, s) {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, "rgba(255,255,255,.85)");
  gr.addColorStop(0.45, "rgba(215,205,185,.35)");
  gr.addColorStop(1, "rgba(170,160,140,0)");
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
}

// ---------- Путь вагонетки: прямые и повороты ----------
// Точки с шагом 0.5 м: position/heading. По ним строятся сегменты тоннеля,
// рельсы, крепи и всё содержимое, поэтому повороты выглядят цельными.
function buildPath() {
  const points = [];
  let x = 0, z = 0, head = 0, s = 0;
  const push = () => points.push({ x, z, head, s });
  push();
  const advance = (ds) => {
    x += Math.sin(head) * ds;
    z += Math.cos(head) * ds;
    s += ds;
    push();
  };
  const line = (len) => {
    const n = Math.max(1, Math.ceil(len / 0.5));
    const ds = len / n;
    for (let i = 0; i < n; i++) advance(ds);
  };
  const arc = (radius, angle) => {
    const len = Math.abs(angle) * radius;
    const n = Math.max(1, Math.ceil(len / 0.5));
    const ds = len / n;
    const dh = angle / n;
    for (let i = 0; i < n; i++) { head += dh; advance(ds); }
  };
  // S-образный маршрут: три поворота, чтобы шахта не была прямой трубой.
  line(60);
  arc(13, -Math.PI / 2);
  line(62);
  arc(13, Math.PI / 2);
  line(58);
  arc(13, -Math.PI / 2);
  line(48);
  return points;
}

export function createMine({ scene, camera, player, toast, onFinish, onAchievement }) {
  const root = new BABYLON.TransformNode("MineRide", scene);
  root.setEnabled(false);

  const sunLight = scene.getLightByName("sun");
  const hemiLight = scene.getLightByName("hemi");
  const baseSun = sunLight ? sunLight.intensity : 0;
  const baseHemi = hemiLight ? hemiLight.intensity : 0;
  const fadeEl = document.getElementById("fade");

  const path = buildPath();
  const PATH_LEN = path[path.length - 1].s;
  const FALL_S = PATH_LEN - 8; // здесь кончается пол и начинается провал
  const BLOCKER_S = [...GATE_S, ...OBSTACLE_S];

  function pathAt(s) {
    if (s <= 0) s = 0;
    if (s >= PATH_LEN) s = PATH_LEN;
    let lo = 0, hi = path.length - 1;
    while (lo + 1 < hi) {
      const m = (lo + hi) >> 1;
      if (path[m].s <= s) lo = m; else hi = m;
    }
    const a = path[lo], b = path[hi];
    const k = (s - a.s) / Math.max(1e-6, b.s - a.s);
    const head = a.head + (b.head - a.head) * k;
    return {
      x: a.x + (b.x - a.x) * k,
      z: a.z + (b.z - a.z) * k,
      head,
      dx: Math.sin(head),
      dz: Math.cos(head),
      rx: Math.cos(head),
      rz: -Math.sin(head),
    };
  }

  function pathNode(s) {
    const p = pathAt(s);
    const n = new BABYLON.TransformNode("minePathPart", scene);
    n.position.set(p.x, FLOOR_Y, p.z);
    n.rotation.y = p.head;
    n.parent = root;
    return n;
  }

  // Растягивает цилиндр-трос между двумя точками в локальных координатах.
  const ropeUp = new BABYLON.Vector3(0, 1, 0);
  const ropeDir = new BABYLON.Vector3();
  const ropeQ = new BABYLON.Quaternion();
  const ropeTo = new BABYLON.Vector3();
  function stretchBetween(mesh, from, to) {
    ropeDir.copyFrom(to).subtractInPlace(from);
    const len = ropeDir.length();
    if (len < 0.02) { mesh.setEnabled(false); return; }
    mesh.setEnabled(true);
    mesh.position.copyFrom(from).addInPlace(to).scaleInPlace(0.5);
    ropeDir.scaleInPlace(1 / len);
    BABYLON.Quaternion.FromUnitVectorsToRef(ropeUp, ropeDir, ropeQ);
    if (!mesh.rotationQuaternion) mesh.rotationQuaternion = ropeQ.clone();
    else mesh.rotationQuaternion.copyFrom(ropeQ);
    mesh.scaling.y = len;
  }

  // UV по мировым координатам: иначе стандартная развёртка бокса растягивает
  // скалу вдоль тоннеля в «доски». Учитываем поворот сегмента.
  const uvTmpA = new BABYLON.Vector3(), uvTmpB = new BABYLON.Vector3(), uvTmpN = new BABYLON.Vector3();
  function applyWorldUV(mesh, tile) {
    const pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    const nor = mesh.getVerticesData(BABYLON.VertexBuffer.NormalKind);
    if (!pos || !nor) return;
    mesh.computeWorldMatrix(true);
    const wm = mesh.getWorldMatrix();
    const count = pos.length / 3;
    const uvs = new Array(count * 2);
    for (let i = 0; i < count; i++) {
      uvTmpA.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      BABYLON.Vector3.TransformCoordinatesToRef(uvTmpA, wm, uvTmpB);
      uvTmpA.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
      BABYLON.Vector3.TransformNormalToRef(uvTmpA, wm, uvTmpN);
      const nx = Math.abs(uvTmpN.x), ny = Math.abs(uvTmpN.y), nz = Math.abs(uvTmpN.z);
      let u, v;
      if (nx >= ny && nx >= nz) { u = uvTmpB.z; v = uvTmpB.y; }
      else if (ny >= nx && ny >= nz) { u = uvTmpB.x; v = uvTmpB.z; }
      else { u = uvTmpB.x; v = uvTmpB.y; }
      uvs[i * 2] = u / tile;
      uvs[i * 2 + 1] = v / tile;
    }
    mesh.setVerticesData(BABYLON.VertexBuffer.UVKind, uvs, false);
  }

  function localToWorld(node, x, y, z) {
    node.computeWorldMatrix(true);
    return BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(x, y, z), node.getWorldMatrix());
  }

  function mergeParts(parts, mat, name) {
    if (!parts.length) return null;
    const merged = BABYLON.Mesh.MergeMeshes(parts, true, true);
    if (!merged) return null;
    merged.name = name;
    merged.material = mat;
    merged.parent = root;
    // Стрелы должны попадать в породу, крепи и рельсы, а не пролетать сквозь них.
    merged.isPickable = true;
    return merged;
  }

  // ---------- Материалы ----------
  const wallMat = texMat(scene, "mineRockWallMat",
    dynTex(scene, "mineRockWallTex", 512, drawRock), 1, 1, 0.04, 0.03);
  const floorMat = texMat(scene, "mineRockFloorMat",
    dynTex(scene, "mineRockFloorTex", 512, drawGravel), 1, 1, 0.035, 0.02);
  const roofMat = texMat(scene, "mineRockRoofMat",
    dynTex(scene, "mineRockRoofTex", 512, drawRock), 1, 1, 0.03, 0.024);
  const woodMat = texMat(scene, "mineWoodMat",
    dynTex(scene, "mineWoodTex", 256, drawWood), 1.4, 1.4, 0.03, 0.03);
  const railMat = texMat(scene, "mineRailMat",
    dynTex(scene, "mineRailTex", 128, drawMetal), 1, 34, 0.16, 0.03);
  const gateMat = texMat(scene, "mineGateMat",
    dynTex(scene, "mineGateTex", 128, drawMetal), 1.6, 1.6, 0.15, 0.03);
  const cartMat = texMat(scene, "mineCartMat",
    dynTex(scene, "mineCartTex", 256, drawWood), 1.6, 1.6, 0.04, 0.03);
  const stoneMat = texMat(scene, "mineStoneMat",
    dynTex(scene, "mineStoneTex", 128, drawRock), 1.5, 1.5, 0.03, 0.02);

  const glowMat = makeMat(scene, "mineLamp",
    new BABYLON.Color3(0.4, 0.2, 0.05), new BABYLON.Color3(1, 0.55, 0.16));
  const redMat = new BABYLON.StandardMaterial("mineRedMech", scene);
  redMat.diffuseColor = new BABYLON.Color3(0.6, 0.07, 0.04);
  redMat.emissiveColor = new BABYLON.Color3(1, 0.16, 0.05);
  const darkMetalMat = makeMat(scene, "mineDarkMetal",
    new BABYLON.Color3(0.13, 0.14, 0.16), new BABYLON.Color3(0.03, 0.03, 0.04),
    new BABYLON.Color3(0.12, 0.12, 0.14));
  const boneMat = makeMat(scene, "mineBone",
    new BABYLON.Color3(0.72, 0.7, 0.6), new BABYLON.Color3(0.14, 0.13, 0.1));
  const crystalMat = makeMat(scene, "mineCrystal",
    new BABYLON.Color3(0.08, 0.34, 0.33), new BABYLON.Color3(0.08, 0.5, 0.48));
  const blackMat = makeMat(scene, "mineVoid",
    new BABYLON.Color3(0.005, 0.005, 0.008), new BABYLON.Color3(0, 0, 0));
  // Иначе фонарь даёт яркий блик на «пустоте» провала.
  blackMat.specularColor = BABYLON.Color3.Black();

  // ---------- Тоннель по пути ----------
  const floorParts = [], roofParts = [], wallParts = [], woodParts = [], railParts = [];
  let segIdx = 0;
  for (let s0 = 0; s0 < PATH_LEN - 0.01; s0 += SEG) {
    const segLen = Math.min(SEG, PATH_LEN - s0);
    const mid = s0 + segLen / 2;
    const p = pathAt(mid);
    const depth = segLen + 1.0;
    const eps = segIdx * 0.0007;
    if (s0 + segLen <= FALL_S - 0.4) {
      const f = BABYLON.MeshBuilder.CreateBox("mineFloor",
        { width: 11.4, height: 0.6, depth }, scene);
      f.position.set(p.x, FLOOR_Y - 0.3 - eps, p.z);
      f.rotation.y = p.head;
      applyWorldUV(f, 4); f.material = floorMat;
      floorParts.push(f);
    }
    const r = BABYLON.MeshBuilder.CreateBox("mineRoof",
      { width: 11.4, height: 0.6, depth }, scene);
    r.position.set(p.x, FLOOR_Y + 5.9 + eps, p.z);
    r.rotation.y = p.head;
    applyWorldUV(r, 6); r.material = roofMat;
    roofParts.push(r);
    for (const sx of [-1, 1]) {
      const w = BABYLON.MeshBuilder.CreateBox("mineWall",
        { width: 0.6, height: 6.6, depth }, scene);
      const off = sx * (5.8 + eps);
      w.position.set(p.x + p.rx * off, FLOOR_Y + 3, p.z + p.rz * off);
      w.rotation.y = p.head;
      applyWorldUV(w, 6); w.material = wallMat;
      wallParts.push(w);
    }
    segIdx++;
  }
  mergeParts(floorParts, floorMat, "mineFloorMerged");
  mergeParts(roofParts, roofMat, "mineRoofMerged");
  mergeParts(wallParts, wallMat, "mineWallsMerged");

  // Крепи и шпалы.
  for (let s = 10; s < FALL_S - 2; s += 12) {
    if (BLOCKER_S.some((b) => Math.abs(s - b) < 6)) continue;
    const p = pathAt(s);
    for (const sx of [-1, 1]) {
      const post = BABYLON.MeshBuilder.CreateBox("minePost",
        { width: 0.32, height: 5.2, depth: 0.36 }, scene);
      post.position.set(p.x + p.rx * sx * 4.7, FLOOR_Y + 2.6, p.z + p.rz * sx * 4.7);
      post.rotation.y = p.head;
      post.material = woodMat; woodParts.push(post);
    }
    const beam = BABYLON.MeshBuilder.CreateBox("mineBeam",
      { width: 9.9, height: 0.34, depth: 0.4 }, scene);
    beam.position.set(p.x, FLOOR_Y + 5.15, p.z);
    beam.rotation.y = p.head;
    beam.material = woodMat; woodParts.push(beam);
  }
  for (let s = 8; s < FALL_S - 2; s += 2.2) {
    if (BUMPS.some((b) => Math.abs(s - b.s) < b.len && Math.random() < 0.6)) continue;
    const p = pathAt(s);
    const sl = BABYLON.MeshBuilder.CreateBox("mineSleeper",
      { width: 2.5, height: 0.1, depth: 0.34 }, scene);
    sl.position.set(p.x, FLOOR_Y + 0.03, p.z);
    sl.rotation.y = p.head;
    sl.material = woodMat; woodParts.push(sl);
  }
  mergeParts(woodParts, woodMat, "mineWoodMerged");

  // Рельсы.
  for (let s0 = 0; s0 < FALL_S - 1.5; s0 += SEG) {
    const segLen = Math.min(SEG, FALL_S - 1.5 - s0);
    if (segLen <= 0.2) break;
    const mid = s0 + segLen / 2;
    const p = pathAt(mid);
    for (const rx of [-0.72, 0.72]) {
      const rail = BABYLON.MeshBuilder.CreateBox("mineRailMesh",
        { width: 0.13, height: 0.15, depth: segLen + 0.5 }, scene);
      rail.position.set(p.x + p.rx * rx, FLOOR_Y + 0.11 + (s0 % 2) * 0.0004, p.z + p.rz * rx);
      rail.rotation.y = p.head;
      rail.material = railMat;
      railParts.push(rail);
    }
  }
  mergeParts(railParts, railMat, "mineRailsMerged");

  // ---------- Фонари ----------
  function makeLantern(parent, x, y, z, side, hanging) {
    const grp = new BABYLON.TransformNode("mineLantern", scene);
    grp.position.set(x, y, z); grp.parent = parent;
    const cap = BABYLON.MeshBuilder.CreateCylinder("mineLanternCap",
      { diameterTop: 0.06, diameterBottom: 0.3, height: 0.17, tessellation: 10 }, scene);
    cap.position.y = 0.16; cap.material = darkMetalMat;
    cap.parent = grp; cap.isPickable = false;
    const bulb = BABYLON.MeshBuilder.CreateSphere("mineLanternBulb",
      { diameter: 0.19, segments: 10 }, scene);
    bulb.position.y = 0.01; bulb.scaling.y = 1.15;
    bulb.material = glowMat; bulb.parent = grp; bulb.isPickable = false;
    const ring = BABYLON.MeshBuilder.CreateTorus("mineLanternRing",
      { diameter: 0.25, thickness: 0.022, tessellation: 14 }, scene);
    ring.position.y = -0.11; ring.material = darkMetalMat;
    ring.parent = grp; ring.isPickable = false;
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * Math.PI * 2 + Math.PI / 4;
      const bar = BABYLON.MeshBuilder.CreateBox("mineLanternBar",
        { width: 0.016, height: 0.27, depth: 0.016 }, scene);
      bar.position.set(Math.cos(a) * 0.105, 0.01, Math.sin(a) * 0.105);
      bar.material = darkMetalMat; bar.parent = grp; bar.isPickable = false;
    }
    if (hanging) {
      const chain = BABYLON.MeshBuilder.CreateCylinder("mineLanternChain",
        { diameter: 0.025, height: 0.45, tessellation: 6 }, scene);
      chain.position.y = 0.45; chain.material = darkMetalMat;
      chain.parent = grp; chain.isPickable = false;
    } else {
      const arm = BABYLON.MeshBuilder.CreateBox("mineLanternArm",
        { width: 0.34, height: 0.045, depth: 0.045 }, scene);
      arm.position.set(side * 0.08, 0.22, 0);
      arm.material = darkMetalMat; arm.parent = grp; arm.isPickable = false;
    }
    return grp;
  }
  let lampSide = 1;
  for (let s = 26; s < FALL_S - 10; s += 26) {
    const n = pathNode(s);
    makeLantern(n, lampSide * 5.3, 2.9, 0, lampSide, false);
    lampSide = -lampSide;
  }

  // ---------- Таблички (только на активном языке) ----------
  const signRegistry = [];
  function paintSign(tex, main) {
    const W = 512, H = 256;
    const g = tex.getContext();
    g.clearRect(0, 0, W, H);
    g.fillStyle = "#15110d"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#2b2219"; g.fillRect(10, 10, W - 20, H - 20);
    g.strokeStyle = "#7d5f36"; g.lineWidth = 14; g.strokeRect(7, 7, W - 14, H - 14);
    g.strokeStyle = "rgba(255,224,160,.14)"; g.lineWidth = 3;
    g.strokeRect(24, 24, W - 48, H - 48);
    for (const [x, y] of [[28, 28], [W - 28, 28], [28, H - 28], [W - 28, H - 28]]) {
      g.fillStyle = "#a9854f"; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.arc(x + 2, y + 2, 4.5, 0, Math.PI * 2); g.fill();
    }
    const text = t(main);
    g.textAlign = "center"; g.textBaseline = "middle";
    const fs = text.length > 16 ? 40 : text.length > 13 ? 48
      : text.length > 10 ? 58 : text.length > 7 ? 70 : 84;
    g.fillStyle = "#f0d27a"; g.font = `bold ${fs}px Arial, sans-serif`;
    g.fillText(text, W / 2, H / 2);
    tex.update();
  }
  function makeSign(main, w, h) {
    const tex = new BABYLON.DynamicTexture("mineSignTex" + signRegistry.length,
      { width: 512, height: 256 }, scene, false);
    paintSign(tex, main);
    signRegistry.push({ tex, main });
    const mat = new BABYLON.StandardMaterial("mineSignMat" + signRegistry.length, scene);
    mat.emissiveTexture = tex;
    // emissiveColor прибавляется к emissiveTexture в шейдере: белый цвет
    // превращал табличку в сплошной белый прямоугольник.
    mat.emissiveColor = BABYLON.Color3.Black();
    mat.diffuseColor = BABYLON.Color3.Black();
    mat.specularColor = BABYLON.Color3.Black();
    mat.backFaceCulling = false;
    const p = BABYLON.MeshBuilder.CreatePlane("mineSign", { width: w, height: h }, scene);
    p.material = mat; p.isPickable = true;
    const board = BABYLON.MeshBuilder.CreateBox("mineSignBoard",
      { width: w + 0.14, height: h + 0.12, depth: 0.05 }, scene);
    board.material = woodMat; board.parent = p;
    // Передняя сторона плоскости смотрит в -Z, поэтому подложка — за ней (+Z).
    board.position.z = 0.04; board.isPickable = true;
    return p;
  }
  function wallSign(s, side, main, w, h, y) {
    const n = pathNode(s);
    const sign = makeSign(main, w, h);
    sign.parent = n;
    sign.position.set(side * 5.46, y, 0);
    sign.rotation.y = side * Math.PI / 2;
  }
  // Чуть раньше ворот и на противоположной стене: иначе табличку
  // закрывают стойка лебёдки и табличка «ЧЕКА ЛЕБЁДКИ».
  wallSign(42, 1, "ШАХТА №7", 1.8, 0.9, 3.4);
  wallSign(120, 1, "ОПАСНО", 1.5, 0.75, 3.6);
  wallSign(248, 1, "НЕ ОСТАНАВЛИВАЙСЯ", 1.9, 0.95, 3.4);
  wallSign(160, -1, "ЗДЕСЬ БЫЛ КОТ", 1.7, 0.85, 1.9);

  // ---------- Кристаллы ----------
  for (const [cs, side] of [[42, -1], [118, 1], [252, -1]]) {
    const n = pathNode(cs);
    for (let i = 0; i < 5; i++) {
      const h = 0.5 + Math.random() * 1.1;
      const c = BABYLON.MeshBuilder.CreateCylinder("mineCrystalMesh",
        { diameterTop: 0, diameterBottom: 0.1 + Math.random() * 0.13, height: h, tessellation: 6 }, scene);
      c.position.set(side * (5.36 + Math.random() * 0.06),
        0.8 + Math.random() * 3.6, (Math.random() - 0.5) * 5);
      c.rotation.z = side * (0.25 + Math.random() * 0.45);
      c.rotation.x = (Math.random() - 0.5) * 0.5;
      c.material = crystalMat; c.parent = n; c.isPickable = true;
    }
  }

  // ---------- Летучие мыши ----------
  const batMat = makeMat(scene, "mineBatMat",
    new BABYLON.Color3(0.12, 0.1, 0.11), new BABYLON.Color3(0.05, 0.04, 0.05));
  batMat.backFaceCulling = false;
  function makeBatMesh(index) {
    const grp = new BABYLON.TransformNode("mineBat", scene);
    grp.parent = root; grp.setEnabled(false);
    const hitMeta = { kind: "mineBat", index };
    const body = BABYLON.MeshBuilder.CreateSphere("mineBatBody",
      { diameter: 0.16, segments: 8 }, scene);
    body.scaling.set(0.8, 0.7, 1.5);
    body.material = batMat; body.parent = grp;
    body.metadata = hitMeta; body.isPickable = true;
    const head = BABYLON.MeshBuilder.CreateSphere("mineBatHead",
      { diameter: 0.1, segments: 6 }, scene);
    head.position.z = 0.11; head.material = batMat;
    head.parent = grp; head.metadata = hitMeta; head.isPickable = true;
    for (const sx of [-1, 1]) {
      const ear = BABYLON.MeshBuilder.CreateCylinder("mineBatEar",
        { diameterTop: 0, diameterBottom: 0.045, height: 0.07, tessellation: 4 }, scene);
      ear.position.set(sx * 0.03, 0.07, 0.12);
      ear.rotation.z = sx * 0.4;
      ear.material = batMat; ear.parent = grp;
      ear.metadata = hitMeta; ear.isPickable = true;
    }
    const wings = [];
    for (const sx of [-1, 1]) {
      const pivot = new BABYLON.TransformNode("mineBatWingPivot", scene);
      pivot.position.set(sx * 0.04, 0.01, 0);
      pivot.parent = grp;
      const wing = new BABYLON.Mesh("mineBatWing", scene);
      const vd = new BABYLON.VertexData();
      vd.positions = [0, 0, 0.02, sx * 0.44, 0.02, 0.18, sx * 0.34, 0.02, -0.16];
      vd.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0];
      vd.indices = [0, 1, 2];
      vd.applyToMesh(wing);
      wing.material = batMat; wing.metadata = hitMeta; wing.isPickable = true;
      wing.parent = pivot;
      wings.push(pivot);
    }
    // Невидимый сферический хитбокс: по тонкой модели мыши в полёте
    // почти невозможно попасть, а так стрела ловит её по крыльям.
    const hit = BABYLON.MeshBuilder.CreateSphere("mineBatHit",
      { diameter: 0.9, segments: 6 }, scene);
    hit.parent = grp; hit.visibility = 0;
    hit.isPickable = true; hit.metadata = hitMeta;
    grp.meta = {
      index, wings,
      phase: Math.random() * Math.PI * 2, r: 1.3 + Math.random() * 2.2,
      speed: 1.4 + Math.random() * 1.6, y: 1.3 + Math.random() * 2.6,
      dead: false, landed: false, fallVel: null, fallSpin: 0,
    };
    return grp;
  }
  const bats = [];
  for (let i = 0; i < 7; i++) bats.push(makeBatMesh(i));

  // ---------- Пыль ----------
  const dustTex = dynTex(scene, "mineDustTex", 64, drawDust);
  dustTex.hasAlpha = true;
  const dust = new BABYLON.ParticleSystem("mineCartDust", 600, scene);
  dust.particleTexture = dustTex;
  dust.emitter = null;
  dust.minEmitBox = new BABYLON.Vector3(-0.7, -0.05, -0.9);
  dust.maxEmitBox = new BABYLON.Vector3(0.7, 0.35, 0.6);
  dust.color1 = new BABYLON.Color4(0.45, 0.38, 0.3, 0.32);
  dust.color2 = new BABYLON.Color4(0.3, 0.26, 0.21, 0.2);
  dust.colorDead = new BABYLON.Color4(0.2, 0.18, 0.15, 0);
  dust.minSize = 0.25; dust.maxSize = 0.9;
  dust.minLifeTime = 0.35; dust.maxLifeTime = 1.3;
  dust.direction1 = new BABYLON.Vector3(-1.1, -0.1, -1.4);
  dust.direction2 = new BABYLON.Vector3(1.1, 0.8, 0.2);
  dust.minEmitPower = 0.2; dust.maxEmitPower = 1.2;
  dust.gravity = new BABYLON.Vector3(0, 0.25, 0);
  dust.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
  dust.emitRate = 0;
  dust.start();

  // Пылевой всплеск для обвалов/взрывов (огонь не подходит по смыслу).
  function dustBurst(pos, count = 40) {
    const ps = new BABYLON.ParticleSystem("mineDustBurst", count, scene);
    ps.particleTexture = dustTex;
    ps.emitter = pos.clone();
    ps.minEmitBox = new BABYLON.Vector3(-0.6, -0.2, -0.6);
    ps.maxEmitBox = new BABYLON.Vector3(0.6, 0.5, 0.6);
    ps.color1 = new BABYLON.Color4(0.42, 0.36, 0.28, 0.55);
    ps.color2 = new BABYLON.Color4(0.28, 0.24, 0.2, 0.4);
    ps.colorDead = new BABYLON.Color4(0.2, 0.18, 0.15, 0);
    ps.minSize = 0.4; ps.maxSize = 1.6;
    ps.minLifeTime = 0.6; ps.maxLifeTime = 1.6;
    ps.direction1 = new BABYLON.Vector3(-2, 0.2, -2);
    ps.direction2 = new BABYLON.Vector3(2, 2.6, 2);
    ps.minEmitPower = 0.4; ps.maxEmitPower = 2.2;
    ps.gravity = new BABYLON.Vector3(0, -0.6, 0);
    ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
    ps.manualEmitCount = count;
    ps.start();
    setTimeout(() => { ps.stop(); setTimeout(() => ps.dispose(), 1600); }, 250);
  }

  function flashAt(pos, color, power) {
    const l = new BABYLON.PointLight("mineBoom", pos.clone(), scene);
    l.diffuse = color;
    l.intensity = power; l.range = 15;
    setTimeout(() => l.dispose(), 340);
  }

  // ---------- Ворота с механизмом ----------
  const gates = [];
  GATE_S.forEach((gs, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const variant = GATE_VARIANTS[i];
    const base = pathNode(gs);
    base.computeWorldMatrix(true);

    const gRoot = new BABYLON.TransformNode("mineGate" + i, scene);
    gRoot.parent = base;
    for (let b = -4; b <= 4; b++) {
      const bar = BABYLON.MeshBuilder.CreateBox("mineGateBar",
        { width: 0.16, height: 5.1, depth: 0.18 }, scene);
      bar.position.set(b, 2.55, 0);
      bar.material = gateMat; bar.parent = gRoot;
      bar.metadata = { kind: "mineGate" };
    }
    for (const by of [1.1, 3.9]) {
      const beam = BABYLON.MeshBuilder.CreateBox("mineGateBeam",
        { width: 8.5, height: 0.2, depth: 0.22 }, scene);
      beam.position.set(0, by, 0);
      beam.material = gateMat; beam.parent = gRoot;
      beam.metadata = { kind: "mineGate" };
    }
    for (const sx of [-1, 1]) {
      const post = BABYLON.MeshBuilder.CreateBox("mineGatePost",
        { width: 0.5, height: 5.9, depth: 0.5 }, scene);
      post.position.set(sx * 4.55, 2.95, 0);
      post.material = woodMat; post.parent = base; post.isPickable = true;
    }
    const lintel = BABYLON.MeshBuilder.CreateBox("mineGateLintel",
      { width: 9.6, height: 0.5, depth: 0.5 }, scene);
    lintel.position.set(0, 5.75, 0);
    lintel.material = woodMat; lintel.parent = base; lintel.isPickable = true;

    // Механизм перед воротами на боковой стойке (локальные координаты).
    const mx = side * 5.0;
    const my = 3.1;
    const mz = -2.4;

    const mechPost = BABYLON.MeshBuilder.CreateBox("mineMechPost",
      { width: 0.24, height: 5.6, depth: 0.3 }, scene);
    mechPost.position.set(side * 5.36, 2.8, mz);
    mechPost.material = woodMat; mechPost.parent = base; mechPost.isPickable = true;

    const drum = BABYLON.MeshBuilder.CreateCylinder("mineWinchDrum",
      { diameter: 0.5, height: 0.34, tessellation: 14 }, scene);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(mx, my, mz);
    drum.material = gateMat; drum.parent = base; drum.isPickable = true;

    const pulley = BABYLON.MeshBuilder.CreateTorus("minePulley",
      { diameter: 0.5, thickness: 0.07, tessellation: 14 }, scene);
    pulley.position.set(mx, 5.25, mz);
    pulley.rotation.y = Math.PI / 2;
    pulley.material = darkMetalMat; pulley.parent = base; pulley.isPickable = true;

    for (const ay of [my, 5.25]) {
      const axle = BABYLON.MeshBuilder.CreateCylinder("mineAxle",
        { diameter: 0.07, height: 0.42, tessellation: 8 }, scene);
      axle.rotation.z = Math.PI / 2;
      axle.position.set(mx + side * 0.18, ay, mz);
      axle.material = darkMetalMat; axle.parent = base; axle.isPickable = true;
    }

    const ropeMat = makeMat(scene, "mineRope" + i,
      new BABYLON.Color3(0.32, 0.28, 0.2), new BABYLON.Color3(0.06, 0.05, 0.03));
    const rope1 = BABYLON.MeshBuilder.CreateCylinder("mineRope",
      { diameter: 0.05, height: 2.15, tessellation: 6 }, scene);
    rope1.position.set(mx, 4.18, mz);
    rope1.material = ropeMat; rope1.parent = base; rope1.isPickable = true;

    const weightY0 = 2.5;
    const weight = BABYLON.MeshBuilder.CreateBox("mineCounterweight",
      { width: 0.5, height: 0.7, depth: 0.42 }, scene);
    weight.position.set(mx, weightY0, mz);
    weight.material = stoneMat; weight.parent = base; weight.isPickable = true;
    const rope2 = BABYLON.MeshBuilder.CreateCylinder("mineRope",
      { diameter: 0.05, height: 1, tessellation: 6 }, scene);
    rope2.material = ropeMat; rope2.parent = base; rope2.isPickable = true;
    const pulleyPos = new BABYLON.Vector3(mx, 5.25, mz);
    stretchBetween(rope2, pulleyPos, new BABYLON.Vector3(mx, weightY0 + 0.35, mz));

    const markerMat = new BABYLON.StandardMaterial("mineMarkerMat" + i, scene);
    markerMat.diffuseColor = BABYLON.Color3.Black();
    markerMat.emissiveColor = new BABYLON.Color3(1, 0.22, 0.08);
    markerMat.alpha = 0.85;
    const marker = BABYLON.MeshBuilder.CreateTorus("mineMarker" + i,
      { diameter: 1.25, thickness: 0.045, tessellation: 24 }, scene);
    marker.rotation.x = Math.PI / 2;
    marker.bakeCurrentTransformIntoVertices();
    marker.rotation.set(0, 0, 0);
    marker.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    marker.material = markerMat; marker.parent = root; marker.isPickable = false;

    const parts = [];
    let targetLocal, markerLocal, labelTop;
    if (variant === "pin") {
      const pin = BABYLON.MeshBuilder.CreateBox("minePin",
        { width: 0.16, height: 0.6, depth: 0.16 }, scene);
      pin.position.set(mx - side * 0.26, my, mz + 0.05);
      pin.material = redMat; pin.parent = base;
      pin.metadata = { kind: "mineTarget", index: i };
      pin.isPickable = true;
      parts.push(pin);
      const ring = BABYLON.MeshBuilder.CreateTorus("minePinRing",
        { diameter: 0.24, thickness: 0.04, tessellation: 14 }, scene);
      ring.position.set(mx - side * 0.36, my - 0.38, mz + 0.05);
      ring.rotation.y = Math.PI / 2;
      ring.material = darkMetalMat; ring.parent = base; ring.isPickable = false;
      parts.push(ring);
      targetLocal = new BABYLON.Vector3(mx - side * 0.26, my + 0.1, mz - 0.45);
      markerLocal = new BABYLON.Vector3(mx - side * 0.26, my - 0.02, mz + 0.05);
      labelTop = "ЧЕКА ЛЕБЁДКИ";
    } else if (variant === "lock") {
      const lockRoot = new BABYLON.TransformNode("mineLockRoot" + i, scene);
      lockRoot.position.set(mx - side * 0.3, my - 0.3, mz + 0.12);
      lockRoot.rotation.y = side * Math.PI / 2;
      lockRoot.parent = base;
      const body = BABYLON.MeshBuilder.CreateBox("mineLockBody",
        { width: 0.3, height: 0.32, depth: 0.14 }, scene);
      body.material = redMat; body.parent = lockRoot;
      body.metadata = { kind: "mineTarget", index: i }; body.isPickable = true;
      const shackle = BABYLON.MeshBuilder.CreateTorus("mineLockShackle",
        { diameter: 0.26, thickness: 0.045, tessellation: 14 }, scene);
      shackle.position.y = 0.18; shackle.material = darkMetalMat;
      shackle.parent = lockRoot; shackle.isPickable = false;
      parts.push(body, shackle);
      targetLocal = new BABYLON.Vector3(mx - side * 0.3, my - 0.2, mz - 0.38);
      markerLocal = new BABYLON.Vector3(mx - side * 0.3, my - 0.28, mz + 0.12);
      labelTop = "ЗАМОК НА ЦЕПИ";
    } else {
      const keg = BABYLON.MeshBuilder.CreateCylinder("mineKeg",
        { diameter: 0.62, height: 0.78, tessellation: 16 }, scene);
      keg.position.set(mx, 0.42, -0.9);
      keg.material = cartMat; keg.parent = base;
      keg.metadata = { kind: "mineTarget", index: i }; keg.isPickable = true;
      const band = BABYLON.MeshBuilder.CreateCylinder("mineKegBand",
        { diameter: 0.65, height: 0.14, tessellation: 16 }, scene);
      band.position.copyFrom(keg.position); band.position.y += 0.05;
      band.material = redMat; band.parent = base; band.isPickable = false;
      const fuse = BABYLON.MeshBuilder.CreateCylinder("mineFuse",
        { diameter: 0.035, height: 0.42, tessellation: 6 }, scene);
      fuse.position.copyFrom(keg.position);
      fuse.position.y += 0.58;
      fuse.rotation.z = 0.35; fuse.material = ropeMat;
      fuse.parent = base; fuse.isPickable = false;
      parts.push(keg, band, fuse);
      targetLocal = new BABYLON.Vector3(keg.position.x, keg.position.y + 0.05, keg.position.z);
      markerLocal = new BABYLON.Vector3(keg.position.x, keg.position.y + 0.35, keg.position.z);
      labelTop = "БОЧКА ПОРОХА";
    }

    const targetPos = localToWorld(base, targetLocal.x, targetLocal.y, targetLocal.z);
    const markerWorld = localToWorld(base, markerLocal.x, markerLocal.y, markerLocal.z);
    marker.position.copyFrom(markerWorld);

    const labelX = variant === "keg" ? side * 3.95 : side * 4.35;
    const labelY = variant === "keg" ? 2.7 : my + 0.95;
    const labelZ = variant === "keg" ? -1.65 : mz - 0.25;
    const label = makeSign(labelTop, 1.65, 0.62);
    label.parent = base;
    label.position.set(labelX, labelY, labelZ);
    label.rotation.y = side * 0.5;
    const chainLen = Math.max(0.2, 5.6 - (labelY + 0.31));
    const signChain = BABYLON.MeshBuilder.CreateCylinder("mineSignChain",
      { diameter: 0.025, height: chainLen, tessellation: 6 }, scene);
    signChain.position.set(labelX, labelY + 0.31 + chainLen / 2, labelZ);
    signChain.material = darkMetalMat; signChain.parent = base; signChain.isPickable = false;

    makeLantern(base, 0, 5.1, -0.2, 0, true);

    const gateLight = new BABYLON.PointLight("mineGateLight" + i,
      new BABYLON.Vector3(0, 3.4, -2.6), scene);
    gateLight.parent = base;
    gateLight.diffuse = new BABYLON.Color3(1, 0.38, 0.2);
    gateLight.intensity = 0.65;
    gateLight.range = 13;
    gateLight.setEnabled(false);

    gates.push({
      index: i, s: gs, side, variant, base, gRoot, targetPos, parts, marker, markerMat,
      label, signChain, weight, weightY0, pulley, pulleyPos, rope2, light: gateLight,
      open: false, openK: 0, openTime: variant === "keg" ? 0.7 : 1.6,
    });
  });

  // ---------- Завалы, которые нужно расчистить зарядом ----------
  const obstacles = [];
  OBSTACLE_S.forEach((os, i) => {
    const base = pathNode(os);
    base.computeWorldMatrix(true);
    const rocks = [];
    // Профиль насыпи: выше в центре тоннеля, ниже у стен.
    const moundY = (x) => 1.4 * Math.max(0, 1 - Math.abs(x) / 4.4);
    // Основание завала — приплюснутые глыбы. Они заполняют пустоты под
    // мелкими камнями, чтобы те не выглядели висящими в воздухе.
    for (let k = 0; k < 5; k++) {
      const br = 1.05 + Math.random() * 0.45;
      const m = BABYLON.MeshBuilder.CreateIcoSphere("mineFallBase",
        { radius: br, subdivisions: 1, flat: true }, scene);
      m.scaling.set(1.05, 0.55, 0.85);
      m.position.set(-3.4 + k * 1.7 + (Math.random() - 0.5) * 0.5,
        br * 0.55 * 0.35, (Math.random() - 0.5) * 0.9);
      m.rotation.set(0, Math.random() * 3, 0);
      m.material = stoneMat; m.parent = base; m.isPickable = true;
      m.metadata = { kind: "mineDebris" };
      rocks.push({ mesh: m, home: m.position.clone(), homeRot: m.rotation.clone(), vel: null });
    }
    for (let k = 0; k < 14; k++) {
      const rad = 0.28 + Math.random() * 0.55;
      const sy = 0.65 + Math.random() * 0.5;
      const m = BABYLON.MeshBuilder.CreateIcoSphere("mineFallRock",
        { radius: rad, subdivisions: 1, flat: true }, scene);
      m.scaling.set(1, sy, 0.8 + Math.random() * 0.4);
      const rx = (Math.random() - 0.5) * 7.4;
      // Низ камня утоплен в основание/соседние глыбы, а не парит над полом.
      const ry = moundY(rx) * 0.7 + rad * sy * 0.5 + Math.random() * 0.16;
      m.position.set(rx, ry, (Math.random() - 0.5) * 1.9);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      m.material = stoneMat; m.parent = base; m.isPickable = true;
      m.metadata = { kind: "mineDebris" };
      rocks.push({ mesh: m, home: m.position.clone(), homeRot: m.rotation.clone(), vel: null });
    }
    // Пара сломанных крепей в завале — при взрыве они тоже разлетаются.
    const beams = [];
    for (let k = 0; k < 3; k++) {
      const beam = BABYLON.MeshBuilder.CreateBox("mineFallBeam",
        { width: 0.22, height: 0.22, depth: 3.2 }, scene);
      beam.position.set((Math.random() - 0.5) * 6, 0.4 + Math.random() * 1.4,
        (Math.random() - 0.5) * 1.2);
      beam.rotation.set((Math.random() - 0.5) * 0.8, Math.random() * Math.PI, Math.random() * 0.7);
      beam.material = woodMat; beam.parent = base; beam.isPickable = true;
      beam.metadata = { kind: "mineDebris" };
      beams.push({ mesh: beam, home: beam.position.clone(), homeRot: beam.rotation.clone(), vel: null });
    }
    // Красный заряд в камнях.
    // Заряд вынесен на фронт завала (со стороны вагонетки), чтобы его было
    // видно и можно было прицелиться, а не искать красную точку в камнях.
    const charge = BABYLON.MeshBuilder.CreateBox("mineCharge",
      { width: 0.42, height: 0.36, depth: 0.3 }, scene);
    charge.position.set(1.0, 0.52, -1.4);
    charge.material = redMat; charge.parent = base;
    charge.metadata = { kind: "mineCharge", index: i };
    charge.isPickable = true;
    const band = BABYLON.MeshBuilder.CreateBox("mineChargeBand",
      { width: 0.46, height: 0.07, depth: 0.34 }, scene);
    band.position.copyFrom(charge.position); band.position.y += 0.12;
    band.material = darkMetalMat; band.parent = base; band.isPickable = false;
    const fuse = BABYLON.MeshBuilder.CreateCylinder("mineFuse",
      { diameter: 0.03, height: 0.34, tessellation: 6 }, scene);
    fuse.position.copyFrom(charge.position); fuse.position.y += 0.28;
    fuse.rotation.z = 0.4; fuse.material = darkMetalMat;
    fuse.parent = base; fuse.isPickable = false;

    const targetPos = localToWorld(base, charge.position.x, charge.position.y, charge.position.z);
    const markerMat = new BABYLON.StandardMaterial("mineMarkerMatO" + i, scene);
    markerMat.diffuseColor = BABYLON.Color3.Black();
    markerMat.emissiveColor = new BABYLON.Color3(1, 0.22, 0.08);
    markerMat.alpha = 0.85;
    const marker = BABYLON.MeshBuilder.CreateTorus("mineMarkerO" + i,
      { diameter: 1.25, thickness: 0.045, tessellation: 24 }, scene);
    marker.rotation.x = Math.PI / 2;
    marker.bakeCurrentTransformIntoVertices();
    marker.rotation.set(0, 0, 0);
    marker.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    marker.material = markerMat; marker.parent = root; marker.isPickable = false;
    // Кольцо висит ПОВЕРХ заряда, а не на 30 см выше: прицел в кольцо
    // раньше проходил над красной коробкой и застревал в камнях за ней.
    marker.position.copyFrom(localToWorld(base, charge.position.x, charge.position.y + 0.02, charge.position.z));

    const label = makeSign("ЗАРЯД", 1.35, 0.55);
    label.parent = base;
    label.position.set(1.0, 2.7, -1.15);
    label.rotation.y = 0;
    const chainLen = Math.max(0.2, 5.6 - 3.01);
    const signChain = BABYLON.MeshBuilder.CreateCylinder("mineSignChain",
      { diameter: 0.025, height: chainLen, tessellation: 6 }, scene);
    signChain.position.set(1.0, 2.7 + 0.28 + chainLen / 2, -1.15);
    signChain.material = darkMetalMat; signChain.parent = base; signChain.isPickable = false;

    obstacles.push({
      index: i, s: os, base, rocks, beams, charge, band, fuse, targetPos, marker,
      markerMat, label, signChain, cleared: false, t: 0,
    });
  });

  // ---------- Провал и обвал в конце ----------
  const endP = pathAt(PATH_LEN);
  const holeMid = (FALL_S + PATH_LEN) / 2;
  const holeP = pathAt(holeMid);
  // Тёмный колодец под провалом: стенки и дно не дают просвечивать небу,
  // когда камера падает вниз вместе с вагонеткой.
  const pitNode = pathNode(holeMid);
  const pitLen = PATH_LEN - FALL_S + 9;
  const pitDepth = 27;
  blackMat.backFaceCulling = false; // смотрим на колодец изнутри
  const pitBack = BABYLON.MeshBuilder.CreateBox("minePitBack",
    { width: 11.6, height: pitDepth + 9, depth: 0.6 }, scene);
  // Верх задней стенки — под потолком, чтобы за обвалом не просвечивало небо.
  pitBack.position.set(0, 5.9 - (pitDepth + 9) / 2,
    PATH_LEN - holeMid + 0.6);
  pitBack.material = blackMat; pitBack.parent = pitNode; pitBack.isPickable = true;
  for (const sx of [-1, 1]) {
    const pw = BABYLON.MeshBuilder.CreateBox("minePitWall",
      { width: 0.5, height: pitDepth + 2, depth: pitLen }, scene);
    pw.position.set(sx * 5.7, 1 - pitDepth / 2, 0);
    pw.material = blackMat; pw.parent = pitNode; pw.isPickable = true;
  }
  const pitFloor = BABYLON.MeshBuilder.CreateBox("minePitFloor",
    { width: 11.6, height: 0.5, depth: pitLen }, scene);
  pitFloor.position.set(0, -pitDepth, 0);
  pitFloor.material = blackMat; pitFloor.parent = pitNode; pitFloor.isPickable = true;

  // Обломки на краю провала.
  const edgeNode = pathNode(FALL_S - 0.4);
  for (let k = 0; k < 6; k++) {
    const plank = BABYLON.MeshBuilder.CreateBox("mineEdgePlank",
      { width: 0.5, height: 0.09, depth: 2.2 }, scene);
    plank.position.set(-4 + k * 1.6, 0.05, -0.4 + Math.random() * 0.4);
    plank.rotation.set(0.4 + Math.random() * 0.5, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3);
    plank.material = woodMat; plank.parent = edgeNode; plank.isPickable = true;
  }
  for (const rx of [-0.72, 0.72]) {
    const rail = BABYLON.MeshBuilder.CreateBox("mineBrokenRail",
      { width: 0.13, height: 0.15, depth: 2.6 }, scene);
    rail.position.set(rx, 0.1, 0.3);
    rail.rotation.x = 0.55;
    rail.material = railMat; rail.parent = edgeNode; rail.isPickable = true;
  }

  // Рухнувшая порода в конце тоннеля.
  const endNode = pathNode(PATH_LEN - 1.1);
  for (let k = 0; k < 22; k++) {
    const rad = 0.55 + Math.random() * 1.25;
    const m = BABYLON.MeshBuilder.CreateIcoSphere("mineEndRock",
      { radius: rad, subdivisions: 1, flat: true }, scene);
    m.scaling.set(1, 0.7 + Math.random() * 0.6, 0.8 + Math.random() * 0.5);
    m.position.set((Math.random() - 0.5) * 9.4, rad * 0.5 + Math.random() * 4.4,
      (Math.random() - 0.5) * 2.6);
    m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    m.material = stoneMat; m.parent = endNode; m.isPickable = true;
  }
  for (let k = 0; k < 4; k++) {
    const beam = BABYLON.MeshBuilder.CreateBox("mineEndBeam",
      { width: 0.28, height: 0.28, depth: 4.2 }, scene);
    beam.position.set((Math.random() - 0.5) * 7, 1.4 + Math.random() * 2.6,
      (Math.random() - 0.5) * 1.4);
    beam.rotation.set((Math.random() - 0.5) * 0.9, Math.random() * Math.PI, Math.random() * 0.8);
    beam.material = woodMat; beam.parent = endNode; beam.isPickable = true;
  }

  // ---------- Пасхалки ----------
  const eggs = [];
  const eggColliderMat = new BABYLON.StandardMaterial("mineEggCollider", scene);
  eggColliderMat.alpha = 0;
  function addEggCollider(worldPos, r, index) {
    const s = BABYLON.MeshBuilder.CreateSphere("mineEggHit" + index,
      { diameter: r * 2, segments: 8 }, scene);
    s.position.copyFrom(worldPos);
    s.material = eggColliderMat;
    s.visibility = 0;
    s.isPickable = true;
    s.parent = root;
    s.metadata = { kind: "mineEgg", index };
    return s;
  }

  // 1. Канарейка в клетке.
  {
    const n = pathNode(196);
    const cx = 5.2, cy = 1.55;
    const cageRoot = new BABYLON.TransformNode("mineCageRoot", scene);
    cageRoot.position.set(cx, cy, 0);
    cageRoot.parent = n;
    const barMat = darkMetalMat;
    for (let k = -2; k <= 2; k++) {
      const bar = BABYLON.MeshBuilder.CreateBox("mineCageBar",
        { width: 0.04, height: 0.8, depth: 0.04 }, scene);
      bar.position.set(k * 0.14, 0, 0.14);
      bar.material = barMat; bar.parent = cageRoot; bar.isPickable = false;
      const bar2 = bar.clone("mineCageBar2");
      bar2.position.z = -0.14; bar2.parent = cageRoot; bar2.isPickable = false;
    }
    const top = BABYLON.MeshBuilder.CreateCylinder("mineCageTop",
      { diameter: 0.75, height: 0.05, tessellation: 12 }, scene);
    top.position.y = 0.42; top.material = barMat; top.parent = cageRoot; top.isPickable = false;
    const bottom = top.clone("mineCageBottom");
    bottom.position.y = -0.42; bottom.parent = cageRoot; bottom.isPickable = false;
    const chain = BABYLON.MeshBuilder.CreateCylinder("mineCageChain",
      { diameter: 0.03, height: 3.9, tessellation: 6 }, scene);
    chain.position.set(cx, cy + 2.4, 0);
    chain.material = barMat; chain.parent = n; chain.isPickable = false;
    const birdMat = makeMat(scene, "mineBirdMat",
      new BABYLON.Color3(0.95, 0.75, 0.15), new BABYLON.Color3(0.45, 0.3, 0.03));
    const bird = BABYLON.MeshBuilder.CreateSphere("mineBird",
      { diameter: 0.2, segments: 8 }, scene);
    bird.position.set(0, -0.2, 0);
    bird.scaling.set(1, 0.85, 1.25);
    bird.material = birdMat; bird.parent = cageRoot; bird.isPickable = false;
    const world = localToWorld(n, cx, cy, 0);
    const collider = addEggCollider(world, 0.55, 0);
    eggs.push({ index: 0, kind: "canary", root: cageRoot, hits: [collider], pos: world,
      r: 0.85, done: false, bird, flyT: null, msg: "Пасхалка: канарейка на свободе!" });
  }

  // 2. Скелет шахтёра.
  {
    const n = pathNode(216);
    const sx = -5.0, sy = 0.75;
    const skel = new BABYLON.TransformNode("mineSkeleton", scene);
    skel.position.set(sx, sy, 0);
    skel.rotation.y = Math.PI / 2;
    skel.parent = n;
    const skull = BABYLON.MeshBuilder.CreateSphere("mineSkull",
      { diameter: 0.28, segments: 10 }, scene);
    skull.position.y = 0.55; skull.material = boneMat; skull.parent = skel; skull.isPickable = false;
    const jaw = BABYLON.MeshBuilder.CreateBox("mineJaw",
      { width: 0.16, height: 0.08, depth: 0.14 }, scene);
    jaw.position.set(0, 0.42, 0.03); jaw.material = boneMat; jaw.parent = skel; jaw.isPickable = false;
    for (let k = 0; k < 4; k++) {
      const rib = BABYLON.MeshBuilder.CreateBox("mineRib",
        { width: 0.34, height: 0.04, depth: 0.1 }, scene);
      rib.position.set(0, 0.3 - k * 0.1, 0); rib.material = boneMat;
      rib.parent = skel; rib.isPickable = false;
    }
    const helmet = BABYLON.MeshBuilder.CreateCylinder("mineHelmet",
      { diameterTop: 0.24, diameterBottom: 0.3, height: 0.16, tessellation: 12 }, scene);
    helmet.position.set(0, 0.72, 0);
    helmet.material = makeMat(scene, "mineHelmetMat",
      new BABYLON.Color3(0.7, 0.48, 0.12), new BABYLON.Color3(0.25, 0.16, 0.03));
    helmet.parent = skel; helmet.isPickable = false;
    const brim = BABYLON.MeshBuilder.CreateTorus("mineHelmetBrim",
      { diameter: 0.34, thickness: 0.035, tessellation: 14 }, scene);
    brim.position.set(0, 0.66, 0); brim.parent = skel; brim.isPickable = false;
    brim.material = helmet.material;
    const handle = BABYLON.MeshBuilder.CreateCylinder("minePickHandle",
      { diameter: 0.045, height: 1.0, tessellation: 6 }, scene);
    handle.position.set(0.3, 0.3, 0.12); handle.rotation.z = 0.5;
    handle.material = woodMat; handle.parent = skel; handle.isPickable = false;
    const head = BABYLON.MeshBuilder.CreateBox("minePickHead",
      { width: 0.36, height: 0.07, depth: 0.07 }, scene);
    head.position.set(0.52, 0.72, 0.12); head.rotation.z = 0.5;
    head.material = darkMetalMat; head.parent = skel; head.isPickable = false;
    const world = localToWorld(n, sx, sy + 0.55, 0);
    const collider = addEggCollider(world, 0.5, 1);
    eggs.push({ index: 1, kind: "skeleton", root: skel, hits: [collider], pos: world,
      r: 0.9, done: false, helmet, helmetT: null, msg: "Пасхалка: шахтёрская каска" });
  }

  // ---------- Вагонетка ----------
  const cart = new BABYLON.TransformNode("mineCart", scene);
  cart.parent = root;
  const addBox = (w, h, d, x, y, z) => {
    const m = BABYLON.MeshBuilder.CreateBox("mineCartPart",
      { width: w, height: h, depth: d }, scene);
    m.position.set(x, y, z); m.material = cartMat; m.parent = cart;
    m.isPickable = false;
    return m;
  };
  addBox(1.7, 0.22, 2.4, 0, 0.16, 0);
  addBox(0.12, 0.8, 2.4, -0.8, 0.55, 0);
  addBox(0.12, 0.8, 2.4, 0.8, 0.55, 0);
  addBox(1.7, 0.62, 0.12, 0, 0.5, -1.14);
  addBox(1.7, 0.56, 0.12, 0, 0.47, 1.14);
  for (const wx of [-0.88, 0.88]) {
    for (const wz of [-0.72, 0.72]) {
      const wheel = BABYLON.MeshBuilder.CreateCylinder("mineWheel",
        { diameter: 0.48, height: 0.14, tessellation: 12 }, scene);
      wheel.position.set(wx, -0.02, wz);
      wheel.rotation.z = Math.PI / 2;
      wheel.material = railMat; wheel.parent = cart;
      wheel.isPickable = false;
    }
  }
  dust.emitter = cart;

  const lamp = new BABYLON.PointLight("mineLamp",
    new BABYLON.Vector3(0, FLOOR_Y + 3, 4), scene);
  lamp.diffuse = new BABYLON.Color3(1, 0.7, 0.38);
  lamp.intensity = 2.4;
  lamp.range = 22;
  lamp.setEnabled(false);

  const hudEl = document.getElementById("mineHud");
  const statusEl = document.getElementById("mineStatus");
  const secretsEl = document.getElementById("mineSecrets");
  const camCountEl = document.getElementById("camCount");
  function showHud(on) {
    if (hudEl) hudEl.style.display = on ? "block" : "none";
    if (camCountEl) camCountEl.style.display = on ? "none" : "block";
  }
  let lastStatus = "";
  onLangChange(() => {
    lastStatus = ""; updateSecrets();
    for (const s of signRegistry) paintSign(s.tex, s.main);
  });

  const state = {
    active: false, finished: false, s: 0, speed: 0,
    bob: 0, hint: "", time: 0, bumpT: 0, pebbleT: 1.5,
    secrets: 0, collapse: 0, collapseT: 0,
  };
  const pebbles = [];
  const fallRocks = [];

  function updateSecrets() {
    if (secretsEl) {
      secretsEl.textContent = t("Секреты: {n} / {m}",
        { n: state.secrets, m: SECRETS_TOTAL });
    }
  }

  function resetGates() {
    for (const g of gates) {
      g.open = false; g.openK = 0;
      g.gRoot.position.y = 0;
      g.weight.position.y = g.weightY0;
      g.pulley.rotation.z = 0;
      for (const part of g.parts) part.setEnabled(true);
      g.marker.setEnabled(true);
      g.label.setEnabled(true);
      g.signChain.setEnabled(true);
      g.markerMat.emissiveColor.set(1, 0.22, 0.08);
      g.light.diffuse.set(1, 0.38, 0.2);
      g.light.intensity = 0.65;
    }
  }

  function resetObstacles() {
    for (const o of obstacles) {
      o.cleared = false; o.t = 0;
      o.charge.setEnabled(true);
      o.band.setEnabled(true);
      o.fuse.setEnabled(true);
      o.marker.setEnabled(true);
      o.label.setEnabled(true);
      o.signChain.setEnabled(true);
      o.markerMat.emissiveColor.set(1, 0.22, 0.08);
      for (const r of o.rocks) {
        r.vel = null;
        r.mesh.setEnabled(true);
        r.mesh.position.copyFrom(r.home);
        r.mesh.rotation.copyFrom(r.homeRot);
      }
      for (const b of o.beams) {
        b.vel = null;
        b.mesh.setEnabled(true);
        b.mesh.position.copyFrom(b.home);
        b.mesh.rotation.copyFrom(b.homeRot);
      }
    }
  }

  function resetEggs() {
    state.secrets = 0;
    updateSecrets();
    for (const egg of eggs) {
      egg.done = false;
      egg.root.setEnabled(true);
      for (const h of egg.hits) h.setEnabled(true);
      if (egg.bird) {
        egg.bird.setEnabled(true);
        egg.bird.position.set(0, -0.2, 0);
        egg.bird.rotation.set(0, 0, 0);
        egg.flyT = null;
      }
      if (egg.helmet) {
        egg.helmet.setEnabled(true);
        egg.helmet.position.set(0, 0.72, 0);
        egg.helmet.rotation.set(0, 0, 0);
        egg.helmetT = null;
      }
    }
  }

  function resetBats() {
    for (const b of bats) {
      const meta = b.meta;
      meta.dead = false; meta.landed = false;
      meta.fallVel = null; meta.fallSpin = 0;
      b.setEnabled(false);
      b.rotation.set(0, 0, 0);
      meta.wings[0].rotation.z = 0;
      meta.wings[1].rotation.z = 0;
    }
  }

  function clearPebbles() {
    for (const p of pebbles) p.dispose();
    pebbles.length = 0;
  }
  function clearFallRocks() {
    for (const r of fallRocks) r.mesh.dispose();
    fallRocks.length = 0;
  }

  function placeCartAt(s, bob = 0) {
    const p = pathAt(s);
    cart.position.set(p.x, FLOOR_Y + 0.3 + bob, p.z);
    cart.rotation.set(0, p.head, 0);
    player.mesh.position.set(p.x, FLOOR_Y + 0.95 + bob, p.z);
    camera.position.set(p.x + p.dx * 0.15, FLOOR_Y + 1.55 + bob, p.z + p.dz * 0.15);
    camera.rotation.set(player.st.pitch, p.head + player.st.yaw, 0);
    lamp.position.set(p.x + p.dx * 4, FLOOR_Y + 3.2 + bob, p.z + p.dz * 4);
    return p;
  }

  function start() {
    state.active = true; state.finished = false;
    state.s = 0; state.speed = 0; state.bob = 0; state.hint = "";
    state.time = 0; state.bumpT = 0; state.pebbleT = 1.2;
    state.collapse = 0; state.collapseT = 0;
    resetGates();
    resetObstacles();
    resetEggs();
    resetBats();
    clearPebbles();
    clearFallRocks();
    root.setEnabled(true);
    lamp.setEnabled(true);
    for (const g of gates) g.light.setEnabled(true);
    if (sunLight) sunLight.intensity = 0.12;
    if (hemiLight) hemiLight.intensity = 0.16;
    if (fadeEl) fadeEl.style.opacity = "0";
    showHud(true);
    dust.emitRate = 0;
    player.st.vel.set(0, 0, 0);
    player.st.grounded = true;
    player.st.yaw = 0;
    player.st.pitch = 0;
    placeCartAt(0);
    lastStatus = "";
    if (toast) toast(t("Вагонетка покатилась! Впереди ворота и завалы"));
    sfx("mineGo");
  }

  function finish() {
    if (!state.active) return;
    state.active = false; state.finished = true;
    sfx("explosion");
    state.collapse = 0;
    showHud(false);
    lamp.setEnabled(false);
    for (const g of gates) g.light.setEnabled(false);
    for (const b of bats) b.setEnabled(false);
    clearPebbles();
    dust.emitRate = 0;
    if (sunLight) sunLight.intensity = baseSun;
    if (hemiLight) hemiLight.intensity = baseHemi;
    // В тестовой сцене после провала полезно снова увидеть шахту.
    setTimeout(() => { if (!state.active && fadeEl) fadeEl.style.opacity = "0"; }, 700);
    if (onFinish) onFinish();
  }

  function stop() {
    if (!state.active && !state.finished && state.collapse === 0) return;
    state.active = false; state.finished = false; state.collapse = 0;
    showHud(false);
    lamp.setEnabled(false);
    for (const g of gates) g.light.setEnabled(false);
    for (const b of bats) b.setEnabled(false);
    clearPebbles();
    clearFallRocks();
    dust.emitRate = 0;
    if (fadeEl) fadeEl.style.opacity = "0";
    if (sunLight) sunLight.intensity = baseSun;
    if (hemiLight) hemiLight.intensity = baseHemi;
    root.setEnabled(false);
  }

  // Отпускает воткнувшуюся стрелу: она падает, а не висит там, где был
  // объект. ignoreMine не даёт ей снова зацепиться за исчезающие детали.
  function releaseArrow(a) {
    a.stopped = false;
    a.grav = 1;
    a.hitMeta = null;
    a.ignoreMine = true;
    a.vel.set((Math.random() - 0.5) * 0.8, 0.2, (Math.random() - 0.5) * 0.8);
  }

  // Событие ворот/завала/пасхалки «стряхивает» стрелы в радиусе: даже если
  // стрела воткнулась в стойку, табличку или стену рядом, она упадёт.
  function releaseArrowsNear(pos, radius) {
    const r2 = radius * radius;
    for (const a of arrows) {
      if (!a.stopped || a.stuck) continue;
      if (a.mesh.position.subtract(pos).lengthSquared() <= r2) releaseArrow(a);
    }
  }

  function openGate(g) {
    if (g.open) return;
    g.open = true; g.openK = 0;
    sfx(g.variant === "keg" ? "explosion" : "gate");
    for (const part of g.parts) part.setEnabled(false);
    g.marker.setEnabled(false);
    g.label.setEnabled(false);
    g.signChain.setEnabled(false);
    g.markerMat.emissiveColor.set(0.2, 1, 0.3);
    g.light.diffuse.set(0.35, 1, 0.45);
    g.light.intensity = 0.5;
    if (g.variant === "keg") {
      burstAt(scene, g.targetPos, getFireTexture(scene), 90);
      sparksAt(scene, g.targetPos, 34);
      flashAt(g.targetPos, new BABYLON.Color3(1, 0.5, 0.15), 7);
      if (toast) toast(t("Порох рванул — ворота сорвало с рамы"));
    } else if (g.variant === "lock") {
      sparksAt(scene, g.targetPos, 30);
      burstAt(scene, g.targetPos, getFireTexture(scene), 14);
      if (toast) toast(t("Замок сбит — цепь разматывается, ворота идут вверх"));
    } else {
      sparksAt(scene, g.targetPos, 26);
      burstAt(scene, g.targetPos, getFireTexture(scene), 12);
      if (toast) toast(t("Клин выбит — противовес поднимает ворота"));
    }
    releaseArrowsNear(g.base.getAbsolutePosition(), 9.5);
  }

  function clearObstacle(o) {
    if (o.cleared) return;
    o.cleared = true; o.t = 0;
    o.charge.setEnabled(false);
    // Серая окантовка и фитиль — часть заряда, не должны оставаться после взрыва.
    o.band.setEnabled(false);
    o.fuse.setEnabled(false);
    o.marker.setEnabled(false);
    o.label.setEnabled(false);
    o.signChain.setEnabled(false);
    burstAt(scene, o.targetPos, getFireTexture(scene), 70);
    sparksAt(scene, o.targetPos, 30);
    dustBurst(o.targetPos, 46);
    flashAt(o.targetPos, new BABYLON.Color3(1, 0.45, 0.15), 6);
    for (const r of o.rocks) {
      r.vel = new BABYLON.Vector3(
        (Math.random() - 0.5) * 8,
        3 + Math.random() * 6,
        2 + Math.random() * 7);
    }
    // Сломанные крепи разлетаются вместе с камнями, а не остаются лежать.
    for (const b of o.beams) {
      b.vel = new BABYLON.Vector3(
        (Math.random() - 0.5) * 9,
        2 + Math.random() * 5,
        1.5 + Math.random() * 6);
    }
    if (toast) toast(t("Заряд сработал — завал разнесло"));
    releaseArrowsNear(o.base.getAbsolutePosition(), 8.5);
  }

  function nextBlocker() {
    let best = null;
    for (const g of gates) {
      if (g.open || g.s <= state.s + 0.5) continue;
      if (!best || g.s < best.s) best = { kind: "gate", s: g.s, ref: g, variant: g.variant, index: g.index };
    }
    for (const o of obstacles) {
      if (o.cleared || o.s <= state.s + 0.5) continue;
      if (!best || o.s < best.s) best = { kind: "obstacle", s: o.s, ref: o };
    }
    return best;
  }

  function spawnPebble(s) {
    const p = pathAt(s);
    const m = BABYLON.MeshBuilder.CreateIcoSphere("minePebble",
      { radius: 0.05 + Math.random() * 0.09, subdivisions: 0, flat: true }, scene);
    m.scaling.set(1, 0.7 + Math.random() * 0.5, 0.8 + Math.random() * 0.5);
    m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    m.material = stoneMat; m.parent = root; m.isPickable = false;
    m.position.set(p.x + p.rx * (Math.random() - 0.5) * 8.6,
      FLOOR_Y + 5.55, p.z + p.rz * (Math.random() - 0.5) * 8.6);
    m.meta = { vy: 0 };
    pebbles.push(m);
  }

  function killBat(b) {
    const meta = b.meta;
    if (meta.dead) return;
    meta.dead = true;
    meta.landed = false;
    meta.fallVel = new BABYLON.Vector3(
      (Math.random() - 0.5) * 1.4, 0.3, (Math.random() - 0.5) * 1.4);
    meta.fallSpin = (Math.random() - 0.5) * 8;
    sparksAt(scene, b.position, 16);
    dustBurst(b.position, 12);
    if (onAchievement) onAchievement("Убить летучую мышь");
  }

  function takeEgg(egg) {
    if (egg.done) return;
    egg.done = true;
    for (const h of egg.hits) h.setEnabled(false);
    state.secrets++;
    updateSecrets();
    if (egg.kind === "canary") {
      sparksAt(scene, egg.pos, 16);
      egg.flyT = 0;
      egg.bird.setEnabled(true);
    } else {
      sparksAt(scene, egg.pos, 16);
      egg.helmetT = 0;
    }
    if (toast) toast(t(egg.msg));
    releaseArrowsNear(egg.pos, 3);
  }

  function startCollapse() {
    if (state.collapse > 0) return;
    state.collapse = 0.0001; state.collapseT = 0;
    state.speed = 0;
    state.hint = t("Обвал!");
    clearFallRocks();
    const p = pathAt(FALL_S + 1.5);
    for (let i = 0; i < 26; i++) {
      const rad = 0.12 + Math.random() * 0.3;
      const m = BABYLON.MeshBuilder.CreateIcoSphere("mineCollapseRock",
        { radius: rad, subdivisions: 0, flat: true }, scene);
      m.scaling.set(1, 0.7 + Math.random() * 0.6, 0.8 + Math.random() * 0.5);
      const ox = (Math.random() - 0.5) * 9;
      const oz = (Math.random() - 0.5) * 6;
      m.position.set(p.x + p.rx * ox + p.dx * oz,
        FLOOR_Y + 4.6 + Math.random() * 1.2,
        p.z + p.rz * ox + p.dz * oz);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      m.material = stoneMat; m.parent = root; m.isPickable = false;
      fallRocks.push({ mesh: m, vel: new BABYLON.Vector3(
        (Math.random() - 0.5) * 2.2, -1 - Math.random() * 2, (Math.random() - 0.5) * 2.2) });
    }
    dustBurst(new BABYLON.Vector3(p.x, FLOOR_Y + 2.4, p.z), 60);
    if (toast) toast(t("Обвал! Вагонетка срывается в провал"));
  }

  function updateCollapse(dt) {
    state.collapseT += dt;
    const tc = state.collapseT;
    // Камни обвала.
    for (let i = fallRocks.length - 1; i >= 0; i--) {
      const r = fallRocks[i];
      r.vel.y -= 18 * dt;
      r.mesh.position.addInPlace(r.vel.scale(dt));
      r.mesh.rotation.x += dt * 5;
      r.mesh.rotation.z += dt * 4;
      if (r.mesh.position.y < FLOOR_Y - 20) {
        r.mesh.dispose(); fallRocks.splice(i, 1);
      }
    }
    // Вагонетка съезжает в провал и падает.
    const s = Math.min(PATH_LEN - 0.5, FALL_S + Math.min(2.4, tc * 2.4));
    const p = pathAt(s);
    const drop = Math.max(0, tc - 0.25);
    const dy = Math.min(20, 9 * drop * drop + 0.8 * drop);
    cart.position.set(p.x, FLOOR_Y + 0.3 - dy, p.z);
    cart.rotation.set(Math.min(1.05, tc * 0.85), p.head, Math.sin(tc * 19) * 0.04 * Math.max(0, 1 - tc));
    player.mesh.position.set(p.x, cart.position.y + 0.65, p.z);
    camera.position.set(
      p.x + Math.sin(tc * 47) * 0.03 * Math.max(0, 1.4 - tc),
      cart.position.y + 1.25,
      p.z + Math.cos(tc * 41) * 0.03 * Math.max(0, 1.4 - tc));
    camera.rotation.set(Math.min(0.55, tc * 0.5), p.head, 0);
    lamp.position.set(p.x, cart.position.y + 3.2, p.z);
    dust.emitRate = 120;
    if (tc > 0.5 && tc < 0.6) dustBurst(camera.position, 30);
    if (tc > 1.2 && tc < 1.3) dustBurst(camera.position, 20);
    if (fadeEl) fadeEl.style.opacity = String(Math.min(1, Math.max(0, (tc - 1.1) / 0.9)));
    if (tc > 2.5) finish();
  }

  function update(dt) {
    if (!state.active) return;
    state.time += dt;

    if (state.collapse > 0) {
      updateCollapse(dt);
      return;
    }

    // Попадание: смотрим, во что именно воткнулась стрела. Так выстрел в
    // стену рядом с механизмом больше не открывает ворота «по расстоянию».
    for (const a of arrows) {
      if (!a.stopped || !a.hitMeta) continue;
      const hm = a.hitMeta;
      if (hm.kind === "mineTarget") {
        const g = gates[hm.index];
        if (g) openGate(g);
      } else if (hm.kind === "mineCharge") {
        const o = obstacles[hm.index];
        if (o) clearObstacle(o);
      } else if (hm.kind === "mineEgg") {
        const egg = eggs[hm.index];
        if (egg) takeEgg(egg);
      } else if (hm.kind === "mineBat") {
        const b = bats[hm.index];
        if (b && !b.meta.dead) killBat(b);
        // Стрела не висит там, где была мышь: падает и не цепляется за тушку.
        releaseArrow(a);
      }
    }
    // Стрелы далеко позади больше не нужны — чистим, чтобы не копились.
    for (let i = arrows.length - 1; i >= 0; i--) {
      if (arrows[i].mesh.position.subtract(player.mesh.position).lengthSquared() > 30 * 30) {
        arrows[i].mesh.dispose();
        arrows.splice(i, 1);
      }
    }

    // Механизмы ворот.
    for (const g of gates) {
      if (g.open && g.openK < 1) {
        g.openK = Math.min(1, g.openK + dt / g.openTime);
        const k = g.openK * g.openK * (3 - 2 * g.openK);
        g.gRoot.position.y = 6.1 * k;
        g.weight.position.y = g.weightY0 - 1.8 * k;
        g.pulley.rotation.z += dt * 9 * (1 - k);
        if (g.variant === "keg") g.gRoot.rotation.z = Math.sin(k * 22) * 0.035 * (1 - k);
      }
      ropeTo.set(g.weight.position.x, g.weight.position.y + 0.35, g.weight.position.z);
      stretchBetween(g.rope2, g.pulleyPos, ropeTo);
    }
    const pulse = 0.55 + 0.45 * Math.sin(state.time * 5.5);
    for (const g of gates) {
      if (g.open) continue;
      g.marker.scaling.setAll(0.92 + 0.12 * pulse);
      g.markerMat.emissiveColor.set(1, 0.16 + 0.18 * pulse, 0.05);
      g.label.visibility = 0.75 + 0.25 * pulse;
    }
    for (const o of obstacles) {
      if (o.cleared) {
        if (o.t < 2) {
          o.t += dt;
          for (const part of [...o.rocks, ...o.beams]) {
            if (!part.vel) continue;
            part.vel.y -= 18 * dt;
            part.mesh.position.addInPlace(part.vel.scale(dt));
            part.mesh.rotation.x += dt * 6;
            part.mesh.rotation.z += dt * 5;
            if (o.t > 1.7) part.mesh.setEnabled(false);
          }
        }
        continue;
      }
      o.marker.scaling.setAll(0.92 + 0.12 * pulse);
      o.markerMat.emissiveColor.set(1, 0.16 + 0.18 * pulse, 0.05);
      o.label.visibility = 0.75 + 0.25 * pulse;
    }

    // Тряска на разбитых путях + искры из-под колёс.
    const bump = BUMPS.find((b) => Math.abs(state.s - b.s) < b.len);
    let shake = 0;
    if (bump && state.speed > 2) {
      shake = 0.035;
      state.bumpT -= dt;
      if (state.bumpT <= 0) {
        state.bumpT = 0.22 + Math.random() * 0.2;
        const p = pathAt(state.s);
        const cw = cart.position.clone();
        cw.x += p.rx * (Math.random() - 0.5) * 1.7;
        cw.z += p.rz * (Math.random() - 0.5) * 1.7;
        cw.y += 0.1;
        sparksAt(scene, cw, 7);
        if (Math.random() < 0.4) spawnPebble(state.s + 6 + Math.random() * 8);
      }
    }

    const next = nextBlocker();
    let desired = BASE_SPEED;
    if (next) {
      const dist = next.s - state.s;
      if (dist < 32) desired = Math.min(desired, Math.max(0, (dist - STOP_DIST) * 0.9));
    }
    const dv = desired - state.speed;
    const rate = dv > 0 ? ACCEL : BRAKE;
    state.speed += Math.max(-rate * dt, Math.min(rate * dt, dv));
    if (state.speed < 0.01) state.speed = 0;
    state.s += state.speed * dt;

    if (state.s >= FALL_S) {
      state.s = FALL_S;
      startCollapse();
      return;
    }

    const p = pathAt(state.s);
    state.bob += dt * (2.2 + state.speed * 0.35);
    const bob = Math.sin(state.bob) * 0.025 + Math.sin(state.bob * 2.7) * 0.012;
    const shakeX = Math.sin(state.time * 37) * shake;
    cart.position.set(p.x, FLOOR_Y + 0.3 + bob, p.z);
    cart.rotation.set(
      Math.sin(state.bob * 0.9) * 0.008,
      p.head,
      Math.sin(state.bob * 1.3) * 0.012 + Math.sin(state.time * 41) * shake);
    player.mesh.position.set(p.x, FLOOR_Y + 0.95 + bob, p.z);
    camera.position.set(
      p.x + p.dx * 0.15 + p.rx * shakeX * 0.8,
      FLOOR_Y + 1.55 + bob + Math.sin(state.time * 29) * shake * 0.5,
      p.z + p.dz * 0.15 + p.rz * shakeX * 0.8);
    camera.rotation.set(player.st.pitch, p.head + player.st.yaw, 0);
    lamp.position.set(p.x + p.dx * 4, FLOOR_Y + 3.2 + bob, p.z + p.dz * 4);

    dust.emitRate = Math.min(120, state.speed * 9);

    // Падающие камешки с крепи.
    state.pebbleT -= dt;
    if (state.speed > 1.5 && state.pebbleT <= 0) {
      state.pebbleT = (bump ? 0.5 : 1.4) + Math.random() * 1.4;
      spawnPebble(state.s + 4 + Math.random() * 12);
    }
    for (let i = pebbles.length - 1; i >= 0; i--) {
      const pb = pebbles[i];
      pb.meta.vy -= 9.8 * dt;
      pb.position.y += pb.meta.vy * dt;
      pb.rotation.x += dt * 4; pb.rotation.z += dt * 3;
      if (pb.position.y < FLOOR_Y + 0.08) {
        pb.dispose(); pebbles.splice(i, 1);
      }
    }

    // Летучие мыши в среднем участке.
    const batsOn = state.s > 105 && state.s < 198;
    for (const b of bats) {
      const meta = b.meta;
      if (meta.dead) {
        // Сбитая мышь падает на пол и остаётся лежать.
        b.setEnabled(true);
        if (!meta.landed) {
          meta.fallVel.y -= 9.8 * dt;
          b.position.addInPlace(meta.fallVel.scale(dt));
          b.rotation.x += meta.fallSpin * dt;
          b.rotation.z += meta.fallSpin * 0.6 * dt;
          if (b.position.y <= FLOOR_Y + 0.12) {
            b.position.y = FLOOR_Y + 0.12;
            meta.landed = true;
            meta.fallVel = null;
          }
        }
        continue;
      }
      b.setEnabled(batsOn);
      if (!batsOn) continue;
      const a = state.time * meta.speed + meta.phase;
      const bp = pathAt(state.s + 4 + Math.sin(a * 0.7) * meta.r * 0.6);
      const lateral = Math.cos(a) * meta.r;
      b.position.set(
        bp.x + bp.rx * lateral,
        FLOOR_Y + meta.y + Math.sin(state.time * 3.1 + meta.phase) * 0.4,
        bp.z + bp.rz * lateral);
      b.rotation.y = bp.head + a + Math.PI / 2;
      const flap = Math.sin(state.time * 16 + meta.phase) * 0.75;
      meta.wings[0].rotation.z = flap;
      meta.wings[1].rotation.z = -flap;
    }

    // Пасхалки: канарейка улетает, каска падает со скелета.
    for (const egg of eggs) {
      if (egg.flyT !== null && egg.flyT !== undefined) {
        egg.flyT += dt;
        egg.bird.position.y += dt * 2.0;
        egg.bird.position.x += dt * 0.65;
        egg.bird.rotation.z = Math.sin(egg.flyT * 14) * 0.5;
        egg.bird.scaling.x = 0.7 + Math.abs(Math.sin(egg.flyT * 18)) * 0.9;
        if (egg.flyT > 2.2) { egg.bird.setEnabled(false); egg.flyT = null; }
      }
      if (egg.helmetT !== null && egg.helmetT !== undefined) {
        egg.helmetT += dt;
        egg.helmet.position.y -= dt * 0.9;
        egg.helmet.position.x += dt * 0.5;
        egg.helmet.rotation.z += dt * 5;
        if (egg.helmetT > 0.9) egg.helmetT = null;
      }
    }

    // Подсказка и HUD.
    const HINT = {
      pin: "Чека лебёдки держит створку — прострелите красный клин",
      lock: "Цепь заперта навесным замком — сбейте красный замок",
      keg: "Бочка пороха подпирает запор — подорвите её выстрелом",
    };
    state.hint = "";
    if (next) {
      const dist = next.s - state.s;
      if (next.kind === "gate") {
        if (state.speed < 0.3) state.hint = t("Ворота закрыты! {hint}", { hint: t(HINT[next.variant]) });
        else if (dist < 42) state.hint = t("Впереди ворота — {hint}", { hint: t(HINT[next.variant]) });
      } else {
        if (state.speed < 0.3) state.hint = t("Завал! {hint}", { hint: t("Прострелите красный заряд в камнях") });
        else if (dist < 42) state.hint = t("Впереди завал — {hint}", { hint: t("Прострелите красный заряд в камнях") });
      }
    } else if (FALL_S - state.s < 45) {
      state.hint = t("Впереди обвал — держитесь!");
    }
    const dToNext = next ? Math.max(0, Math.round(next.s - state.s)) : 0;
    const status = next
      ? (next.kind === "gate"
        ? t("Ворота {n} из {m} · {d} м",
          { n: next.index + 1, m: gates.length, d: dToNext })
        : t("Завал · {d} м", { d: dToNext }))
      : t("До обвала {d} м", { d: Math.max(0, Math.round(FALL_S - state.s)) });
    if (status !== lastStatus) {
      lastStatus = status;
      if (statusEl) statusEl.textContent = status;
    }
  }

  return {
    start,
    stop,
    update,
    get active() { return state.active; },
    get finished() { return state.finished; },
    get state() { return state; },
    get hint() { return state.hint; },
    light: lamp,
    gates,
    obstacles,
    eggs,
    bats,
    openGate,
    clearObstacle,
  };
}
