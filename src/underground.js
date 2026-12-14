// Подземный акт, первый срез: после обвала вагонетка падает в естественную
// галерею под шахтой. Сцена собрана из примитивов и переиспользует уже
// существующие системы: управление игроком, свет, частицы, тосты и ачивки.
// Здесь нет сюжета — только видимая цель и выбор пути с разными последствиями.
import * as BABYLON from "@babylonjs/core";
import { t } from "./i18n.js";
import { burstAt, getFireTexture, sparksAt } from "./entities.js";
import { sfx } from "./audio.js";

const V3 = BABYLON.Vector3;

function mat(scene, name, diffuse, emissive, alpha = 1) {
  const m = new BABYLON.StandardMaterial(name, scene);
  m.diffuseColor = diffuse;
  m.emissiveColor = emissive || BABYLON.Color3.Black();
  m.alpha = alpha;
  return m;
}

function dotTexture(scene, name, warm = false) {
  const tex = new BABYLON.DynamicTexture(name, { width: 32, height: 32 }, scene, false);
  const g = tex.getContext();
  const rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, warm ? "rgba(255,244,210,1)" : "rgba(230,255,235,1)");
  rg.addColorStop(0.45, warm ? "rgba(255,200,110,0.55)" : "rgba(150,230,180,0.55)");
  rg.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = rg;
  g.fillRect(0, 0, 32, 32);
  tex.update();
  tex.hasAlpha = true;
  return tex;
}

// ---------- Процедурные текстуры (без внешних файлов) ----------
function dynTex(scene, name, size, draw, mip = true) {
  const tex = new BABYLON.DynamicTexture(name, { width: size, height: size }, scene, mip);
  draw(tex.getContext(), size);
  tex.update();
  tex.wrapU = tex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;
  return tex;
}

// Скала: пятна, крошка и трещины. Рисуем с дублированием у краёв, чтобы
// повтор текстуры на длинных стенах не давал заметного шва.
function drawRock(g, s) {
  g.fillStyle = "#4b453d"; g.fillRect(0, 0, s, s);
  const blob = (x, y, r, dark) => {
    const col = dark
      ? `rgba(24,20,17,${0.09 + Math.random() * 0.18})`
      : `rgba(156,140,114,${0.05 + Math.random() * 0.13})`;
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
  for (let i = 0; i < 55; i++) {
    blob(Math.random() * s, Math.random() * s,
      s * (0.05 + Math.random() * 0.2), Math.random() < 0.55);
  }
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    const r = 0.6 + Math.random() * 2.2;
    g.fillStyle = Math.random() < 0.55
      ? `rgba(18,15,12,${0.12 + Math.random() * 0.24})`
      : `rgba(176,158,128,${0.07 + Math.random() * 0.15})`;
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
  for (let i = 0; i < 15; i++) {
    const pts = [];
    let x = Math.random() * s, y = Math.random() * s;
    pts.push({ x, y });
    for (let k = 0; k < 5; k++) {
      x += (Math.random() - 0.5) * s * 0.16;
      y += (Math.random() - 0.5) * s * 0.16;
      pts.push({ x, y });
    }
    crack(pts, `rgba(15,12,9,${0.3 + Math.random() * 0.3})`, 0.6 + Math.random() * 1.1);
  }
}

// Пол: утоптанная порода с гравием и камешками.
function drawGravel(g, s) {
  g.fillStyle = "#35302a"; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 45; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    const r = s * (0.05 + Math.random() * 0.17);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, Math.random() < 0.5
      ? `rgba(14,12,10,${0.12 + Math.random() * 0.18})`
      : `rgba(108,94,74,${0.05 + Math.random() * 0.1})`);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    const r = 1 + Math.random() * 4;
    const rot = Math.random() * Math.PI;
    const c = 54 + Math.random() * 44 | 0;
    g.fillStyle = `rgb(${c + 10},${c + 2},${c - 8})`;
    g.beginPath(); g.ellipse(x, y, r, r * (0.55 + Math.random() * 0.3), rot, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(190,176,148,.07)";
    g.beginPath(); g.ellipse(x - r * 0.25, y - r * 0.25, r * 0.45, r * 0.28, rot, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(8,7,5,.27)";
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

// Вода: тёмная глубина и длинные светящиеся струи по течению.
function drawWater(g, s, bright) {
  g.fillStyle = bright ? "#0a3a32" : "#07211f";
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    const w = 2 + Math.random() * 10;
    const h = s * (0.06 + Math.random() * 0.3);
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, "rgba(140,255,215,0)");
    gr.addColorStop(0.5, `rgba(140,255,215,${0.03 + Math.random() * 0.09})`);
    gr.addColorStop(1, "rgba(140,255,215,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(x, y + h / 2, w, h / 2, 0, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(180,255,230,${0.04 + Math.random() * 0.1})`;
    g.lineWidth = 1 + Math.random() * 2;
    const x = Math.random() * s;
    g.beginPath();
    let y = 0;
    g.moveTo(x, y);
    while (y < s) { y += 6 + Math.random() * 10; g.lineTo(x + (Math.random() - 0.5) * 8, y); }
    g.stroke();
  }
}

export function createUnderground(ctx) {
  const { scene, player, camera, input, hud, toast, onAchievement, onEmerge } = ctx;

  const root = new BABYLON.TransformNode("UndergroundAct", scene);
  root.position.set(0, -80, 0);
  root.setEnabled(false);

  const W = (x, y, z) => new V3(root.position.x + x, root.position.y + y, root.position.z + z);

  // ---------- Материалы ----------
  // Всё в подземелье держим на процедурных текстурах: плоские цвета в
  // огромных пустых залах читаются как «серые коробки».
  const rockTex = dynTex(scene, "ugRockTex", 256, drawRock);
  const rockTexRiver = rockTex.clone();
  rockTexRiver.uScale = 4; rockTexRiver.vScale = 14;
  const gravelTex = dynTex(scene, "ugGravelTex", 256, drawGravel);
  const woodTex = dynTex(scene, "ugWoodTex", 256, drawWood);
  const metalTex = dynTex(scene, "ugMetalTex", 128, drawMetal);
  const poolTex = dynTex(scene, "ugPoolTex", 256, (g, s) => drawWater(g, s, false));
  const riverTex = dynTex(scene, "ugRiverTex", 256, (g, s) => drawWater(g, s, true));
  rockTex.uScale = 4; rockTex.vScale = 4;
  gravelTex.uScale = 7; gravelTex.vScale = 7;
  woodTex.uScale = 1.4; woodTex.vScale = 1.4;
  metalTex.uScale = 2; metalTex.vScale = 2;
  poolTex.uScale = 1.4; poolTex.vScale = 1.4;
  riverTex.uScale = 1.6; riverTex.vScale = 6;

  const rock = mat(scene, "ugRock", new BABYLON.Color3(0.88, 0.84, 0.78));
  rock.diffuseTexture = rockTex;
  rock.specularColor = new BABYLON.Color3(0.035, 0.035, 0.03);
  rock.emissiveColor = new BABYLON.Color3(0.035, 0.032, 0.03);
  const rockFloor = mat(scene, "ugRockFloor", new BABYLON.Color3(0.7, 0.66, 0.62));
  rockFloor.diffuseTexture = gravelTex;
  rockFloor.specularColor = new BABYLON.Color3(0.03, 0.03, 0.025);
  rockFloor.emissiveColor = new BABYLON.Color3(0.02, 0.019, 0.017);
  const rockDark = mat(scene, "ugRockDark", new BABYLON.Color3(0.5, 0.47, 0.44));
  rockDark.diffuseTexture = rockTex.clone();
  rockDark.diffuseTexture.uScale = 4; rockDark.diffuseTexture.vScale = 4;
  rockDark.emissiveColor = new BABYLON.Color3(0.018, 0.016, 0.015);
  rockDark.specularColor = new BABYLON.Color3(0.025, 0.025, 0.025);
  const rockRiver = mat(scene, "ugRockRiver", new BABYLON.Color3(0.82, 0.79, 0.74));
  rockRiver.diffuseTexture = rockTexRiver;
  rockRiver.specularColor = new BABYLON.Color3(0.03, 0.03, 0.03);
  const rockWet = mat(scene, "ugRockWet", new BABYLON.Color3(0.62, 0.68, 0.62));
  rockWet.diffuseTexture = rockTex.clone();
  rockWet.diffuseTexture.uScale = 2; rockWet.diffuseTexture.vScale = 2;
  rockWet.specularColor = new BABYLON.Color3(0.16, 0.2, 0.18);
  const wood = mat(scene, "ugWood", new BABYLON.Color3(0.92, 0.8, 0.68));
  wood.diffuseTexture = woodTex;
  wood.specularColor = new BABYLON.Color3(0.03, 0.025, 0.02);
  const rust = mat(scene, "ugRust", new BABYLON.Color3(0.72, 0.6, 0.5));
  rust.diffuseTexture = metalTex;
  rust.specularColor = new BABYLON.Color3(0.08, 0.07, 0.06);
  // Вода в колодце — самостоятельное свечение: тёмная текстура делала её
  // неотличимой от мокрого пола, и выбор «вода» терялся.
  const water = mat(scene, "ugWater", new BABYLON.Color3(0.06, 0.3, 0.28),
    new BABYLON.Color3(0.03, 0.2, 0.19), 0.68);
  water.specularColor = new BABYLON.Color3(0.32, 0.55, 0.48);
  const puddleMat = mat(scene, "ugPuddle", new BABYLON.Color3(0.03, 0.07, 0.065),
    new BABYLON.Color3(0.004, 0.015, 0.014), 0.6);
  puddleMat.diffuseTexture = poolTex;
  puddleMat.specularColor = new BABYLON.Color3(0.18, 0.28, 0.26);
  // Дно обрыва: не чёрная плита, а тёмная светящаяся вода/порода.
  const chasmMat = mat(scene, "ugChasm", new BABYLON.Color3(0.03, 0.12, 0.11),
    new BABYLON.Color3(0.015, 0.13, 0.11), 0.95);
  chasmMat.diffuseTexture = poolTex;
  chasmMat.emissiveTexture = poolTex;
  chasmMat.specularColor = new BABYLON.Color3(0.2, 0.35, 0.3);
  const black = mat(scene, "ugBlack", new BABYLON.Color3(0.008, 0.009, 0.012));
  black.specularColor = BABYLON.Color3.Black();
  black.emissiveColor = BABYLON.Color3.Black();
  const crystal = mat(scene, "ugCrystal", new BABYLON.Color3(0.08, 0.38, 0.3),
    new BABYLON.Color3(0.12, 0.85, 0.62), 0.96);
  crystal.specularColor = new BABYLON.Color3(0.35, 0.7, 0.55);
  const lampMat = mat(scene, "ugLamp", new BABYLON.Color3(0.6, 0.4, 0.1),
    new BABYLON.Color3(1, 0.72, 0.22));

  // Мягкие световые пятна-спрайты: дают «дорогое» свечение без лишних
  // источников света (каждый новый PointLight бьёт по лимиту юниформ).
  const glowTex = dotTexture(scene, "ugGlowTex");
  const warmGlowTex = dotTexture(scene, "ugWarmGlowTex", true);
  function glowMat(name, color, tex = glowTex, alpha = 0.8) {
    const m = new BABYLON.StandardMaterial(name, scene);
    m.disableLighting = true;
    m.diffuseColor = BABYLON.Color3.Black();
    m.emissiveColor = color;
    m.opacityTexture = tex;
    m.alpha = alpha;
    m.backFaceCulling = false;
    return m;
  }
  const tealGlow = glowMat("ugTealGlow", new BABYLON.Color3(0.35, 1, 0.72), glowTex, 0.65);
  const warmGlow = glowMat("ugWarmGlow", new BABYLON.Color3(1, 0.68, 0.28), warmGlowTex, 0.8);
  function glowSprite(parent, x, y, z, size, material, alpha = 1) {
    const p = BABYLON.MeshBuilder.CreatePlane("ugGlowSprite",
      { size: size }, scene);
    p.parent = parent;
    p.position.set(x, y, z);
    p.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    p.isPickable = false;
    p.material = material;
    p.visibility = alpha;
    return p;
  }

  // ---------- Геометрия ----------
  function box(name, w, h, d, x, y, z, material, collide = false) {
    const m = BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    m.position.set(x, y, z);
    m.material = material;
    m.parent = root;
    m.isPickable = false;
    m.checkCollisions = collide;
    return m;
  }
  function cyl(name, dTop, dBot, h, x, y, z, material, collide = false) {
    const m = BABYLON.MeshBuilder.CreateCylinder(name,
      { diameterTop: dTop, diameterBottom: dBot, height: h, tessellation: 8 }, scene);
    m.position.set(x, y, z);
    m.material = material;
    m.parent = root;
    m.isPickable = false;
    m.checkCollisions = collide;
    return m;
  }

  // Основной зал: пол, стены, потолок. Вход в дальнюю комнату — проём 4×4.
  box("ugFloor", 20, 0.6, 24, 0, -0.3, -1, rockFloor, true);
  box("ugBackWall", 20.6, 7, 0.6, 0, 3.5, 10.6, rock, true);
  box("ugLeftWall", 0.6, 7, 24, -9.3, 3.5, -1, rock, true);
  box("ugRightWall", 0.6, 7, 24, 9.3, 3.5, -1, rock, true);
  box("ugCeil", 20.6, 0.6, 24, 0, 7.3, -1, rockDark);
  // Передняя стена с проёмом.
  box("ugFrontL", 7.3, 7, 0.6, -6.15, 3.5, -12.3, rock, true);
  box("ugFrontR", 7.3, 7, 0.6, 6.15, 3.5, -12.3, rock, true);
  box("ugLintel", 4.2, 3, 0.6, 0, 5.5, -12.3, rock, true);
  // Заслонка, пока путь не выбран: обвал закрыл единственный проход.
  const slab = box("ugSlab", 4.15, 4.1, 0.55, 0, 2.05, -12.25, rockDark, true);

  // Дальняя комната-балкон и обрыв в кристальный зал.
  box("ugBalFloor", 14, 0.6, 12, 0, -0.3, -18, rockFloor, true);
  box("ugBalCeil", 14.6, 0.6, 12, 0, 7.3, -18, rockDark);
  box("ugBalLeft", 0.6, 7, 12, -7.3, 3.5, -18, rock, true);
  box("ugBalRight", 0.6, 7, 12, 7.3, 3.5, -18, rock, true);
  box("ugRail", 13.6, 0.16, 0.2, 0, 0.62, -23.8, wood, true);
  box("ugRailLow", 13.6, 0.13, 0.14, 0, 0.3, -23.8, wood, true);
  for (const x of [-6.5, 0, 6.5]) box("ugRailPost", 0.22, 0.86, 0.22, x, 0.43, -23.8, wood, true);

  // Обрыв: внизу — тёмная светящаяся вода, из неё поднимаются кристаллы.
  // Вершины специально подняты ближе к полу балкона, иначе с перил видна
  // только синяя пустота, а не «кристаллы внизу».
  box("ugVoid", 44, 0.3, 30, 0, -9.6, -32, chasmMat);
  const crystals = [];
  const crystalSpots = [
    [-4.2, -6.8, -30.5, 6.2], [2.0, -7.2, -31.5, 7.4], [6.2, -6.4, -33.5, 5.0],
    [-7.2, -7.0, -34.5, 5.6], [0.4, -7.3, -36, 7.8], [-2.4, -6.2, -28.2, 4.4],
    [4.4, -6.6, -28.8, 4.0], [-8.6, -7.0, -27.5, 3.6], [8.8, -6.8, -29.5, 3.2],
  ];
  for (let i = 0; i < crystalSpots.length; i++) {
    const [x, y, z, h] = crystalSpots[i];
    const c = cyl("ugCrystal" + i, 0.07, 1.1 + (i % 3) * 0.2, h, x, y + h / 2, z, crystal);
    c.rotation.z = (i % 2 ? 1 : -1) * (0.12 + (i % 3) * 0.05);
    c.rotation.x = (i % 3 - 1) * 0.08;
    c.scaling.set(1, 1, 0.8 + (i % 2) * 0.3);
    crystals.push(c);
    // Боковые сколы у основания, чтобы друза не была одинокой палкой.
    for (let k = 0; k < 3; k++) {
      const sh = cyl("ugCrystalShard", 0.04, 0.3, 1.2 + Math.random() * 2.2,
        x + (Math.random() - 0.5) * 1.4, y + 0.6,
        z + (Math.random() - 0.5) * 1.4, crystal);
      sh.rotation.z = (Math.random() - 0.5) * 0.8;
      sh.rotation.x = (Math.random() - 0.5) * 0.6;
    }
  }
  // Дальняя стена провала: иначе за перилами видна только синяя пустота.
  box("ugFarCliff", 26, 10, 1.2, 0, -5, -36.5, rock, true);
  for (let i = 0; i < 10; i++) {
    const x = -10 + (i / 9) * 20 + (Math.random() - 0.5) * 1.2;
    const y = -4.2 + Math.random() * 3.0;
    const h = 1.2 + Math.random() * 2.6;
    const c = cyl("ugFarCrystal", 0.04, 0.28 + Math.random() * 0.25, h,
      x, y + h / 2, -35.8, crystal);
    c.rotation.z = (Math.random() - 0.5) * 0.6;
    c.rotation.x = -0.15;
    glowSprite(root, x, y + h * 0.55, -35.6, 1.2 + h * 0.4, tealGlow, 0.5);
  }
  // Светлячки/блики в глубине.
  const worms = [];
  for (let i = 0; i < 16; i++) {
    const s = BABYLON.MeshBuilder.CreateSphere("ugGlow" + i,
      { diameter: 0.16, segments: 6 }, scene);
    s.material = crystal;
    s.parent = root;
    s.isPickable = false;
    s.position.set(-9 + Math.random() * 18, -6.2 + Math.random() * 4.4, -25 - Math.random() * 11);
    worms.push({ m: s, t: Math.random() * 6 });
  }

  // Завал у входа: камни, сломанная вагонетка, рельсы.
  for (let i = 0; i < 9; i++) {
    const s = BABYLON.MeshBuilder.CreateSphere("ugRubbleRock",
      { diameter: 1, segments: 6 }, scene);
    s.material = i % 3 ? rock : rockDark;
    s.parent = root;
    s.isPickable = false;
    s.position.set(-2.6 + Math.random() * 5.2, 0.25 + Math.random() * 0.7, 7.4 + Math.random() * 2.6);
    s.scaling.set(0.6 + Math.random() * 1.1, 0.45 + Math.random() * 0.7, 0.6 + Math.random() * 1.0);
    s.rotation.set(Math.random(), Math.random(), Math.random());
    if (i < 3) s.checkCollisions = true;
  }
  for (const z of [6.4, 7.4, 8.4, 9.4]) box("ugSleeper", 1.5, 0.08, 0.22, 0, 0.04, z, wood);
  for (const x of [-0.55, 0.55]) box("ugRail", 0.09, 0.07, 4.2, x, 0.09, 8, rust);
  const cart = box("ugCart", 1.7, 0.7, 1.1, 1.3, 0.78, 7.6, rust);
  cart.rotation.z = 0.16;
  for (const [x, z] of [[0.7, 7.2], [1.9, 7.2], [0.7, 8.0], [1.9, 8.0]]) {
    const wheel = cyl("ugWheel", 0.5, 0.5, 0.14, x, 0.32, z, black);
    wheel.rotation.x = Math.PI / 2;
  }
  const lantern = box("ugLantern", 0.24, 0.34, 0.24, 2.05, 1.28, 7.6, lampMat);
  lantern.rotation.z = 0.25;
  // Крюк над фонарём: без него фонарь на краю вагонетки висел в воздухе.
  cyl("ugLanternHook", 0.04, 0.04, 0.42, 2.05, 1.55, 7.6, rust);
  box("ugLanternHookArm", 0.5, 0.04, 0.04, 1.82, 1.75, 7.6, rust);

  // Лаз: низкий чёрный проём в левой стене, обшитый деревом. Сквозняк виден.
  box("ugCrawlHole", 0.35, 1.65, 2.2, -8.95, 0.82, -3, black);
  box("ugCrawlTunnel", 3.2, 1.45, 2.0, -10.3, 0.72, -3, black);
  for (const z of [-4.25, -1.75]) box("ugCrawlPost", 0.18, 1.75, 0.18, -8.72, 0.87, z, wood, true);
  box("ugCrawlTop", 0.18, 0.18, 2.7, -8.72, 1.78, -3, wood, true);

  // Затопленный колодец справа: вода, камни, верёвка и сток.
  const pool = cyl("ugPool", 3.2, 3.2, 0.16, 6, 0.14, -4, water);
  const shaft = cyl("ugShaft", 3.0, 3.0, 2.4, 6, -1.2, -4, black);
  const dryHole = cyl("ugDryHole", 2.8, 2.8, 0.12, 6, 0.02, -4, black);
  dryHole.setEnabled(false);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const s = BABYLON.MeshBuilder.CreateSphere("ugPoolStone", { diameter: 0.8, segments: 6 }, scene);
    s.material = rockWet;
    s.parent = root;
    s.isPickable = false;
    s.position.set(6 + Math.cos(a) * 1.85, 0.22, -4 + Math.sin(a) * 1.85);
    s.scaling.set(1, 0.55, 1);
    s.checkCollisions = false;
  }
  cyl("ugRope", 0.05, 0.05, 2.6, 7.15, 1.25, -4, rust);
  box("ugRopeBar", 1.4, 0.1, 0.1, 6.45, 2.5, -4, rust);
  const dryChannel = box("ugDryChannel", 1.5, 0.1, 3.2, 6, 0.06, -6.4, rockWet);
  dryChannel.setEnabled(false);

  // Пороховая бочка на балконе: единственный заряд на кристальный зал.
  const powderKeg = new BABYLON.TransformNode("ugPowderKeg", scene);
  powderKeg.position.set(2.6, 0, -20.5);
  powderKeg.parent = root;
  const kegBody = cyl("ugKegBody", 0.46, 0.52, 0.78, 0, 0.39, 0, wood);
  kegBody.parent = powderKeg;
  for (const y of [0.2, 0.58]) {
    const hoop = BABYLON.MeshBuilder.CreateTorus("ugKegHoop",
      { diameter: 0.56, thickness: 0.045, tessellation: 10 }, scene);
    hoop.material = rust; hoop.position.y = y; hoop.parent = powderKeg; hoop.isPickable = false;
  }
  const kegFuse = cyl("ugKegFuse", 0.025, 0.025, 0.34, 0.08, 0.92, 0, rust);
  kegFuse.parent = powderKeg; kegFuse.rotation.z = 0.4;
  const kegSpark = BABYLON.MeshBuilder.CreateSphere("ugKegSpark",
    { diameter: 0.12, segments: 6 }, scene);
  kegSpark.material = lampMat; kegSpark.position.set(0.16, 1.1, 0);
  kegSpark.parent = powderKeg; kegSpark.isPickable = false;

  // ---------- Декор галереи ----------
  // Пустой зал 20×24 м читался как серая коробка: добавляем крепи, лампы,
  // осыпи, мокрые пятна и свисающие камни, чтобы появился масштаб и глубина.
  const moss = mat(scene, "ugMoss", new BABYLON.Color3(0.14, 0.25, 0.16),
    new BABYLON.Color3(0.02, 0.05, 0.025));
  moss.specularColor = new BABYLON.Color3(0.02, 0.03, 0.02);
  const mossDark = mat(scene, "ugMossDark", new BABYLON.Color3(0.07, 0.14, 0.09),
    new BABYLON.Color3(0.01, 0.03, 0.015));
  mossDark.specularColor = new BABYLON.Color3(0.015, 0.02, 0.015);

  function timberFrame(z) {
    for (const x of [-8.75, 8.75]) {
      box("ugFramePost", 0.34, 5.5, 0.34, x, 2.75, z, wood, false);
    }
    box("ugFrameBeam", 17.9, 0.36, 0.42, 0, 5.36, z, wood, false);
    for (const x of [-8.75, 8.75]) {
      const brace = box("ugFrameBrace", 0.26, 2.3, 0.26, x, 4.3, z, wood, false);
      brace.rotation.z = x < 0 ? -0.62 : 0.62;
      brace.position.x += x < 0 ? 0.55 : -0.55;
    }
  }
  for (const z of [-8.5, -3, 2.5, 8]) timberFrame(z);

  function wallLantern(x, y, z, inward) {
    box("ugLanternBracket", 0.5, 0.08, 0.08, x - inward * 0.25, y + 0.36, z, rust);
    cyl("ugLanternChain", 0.03, 0.03, 0.36, x - inward * 0.42, y + 0.19, z, rust);
    const body = box("ugWallLamp", 0.26, 0.32, 0.26, x - inward * 0.42, y, z, lampMat);
    body.rotation.z = inward * 0.08;
    glowSprite(root, x - inward * 0.42, y, z, 2.1, warmGlow, 0.9);
    glowSprite(root, x - inward * 0.42, y, z, 0.8, warmGlow, 0.75);
  }
  wallLantern(-9.05, 2.7, 3.2, 1);
  wallLantern(9.05, 2.9, -4.6, -1);
  wallLantern(-9.05, 3.1, -9.2, 1);

  // Лампа над заслонкой: единственная тёплая точка в конце зала.
  cyl("ugSlabChain", 0.03, 0.03, 1.5, 0, 5.9, -11.9, rust);
  box("ugSlabLamp", 0.3, 0.4, 0.3, 0, 5.0, -11.9, lampMat);
  glowSprite(root, 0, 5.0, -11.9, 2.6, warmGlow, 0.85);
  // Забитая досками каменная заслонка: понятно, что проход завален.
  for (const y of [-1.35, -0.45, 0.45, 1.35]) {
    const board = box("ugSlabBoard", 3.6, 0.16, 0.1, 0, 0, 0, wood);
    board.parent = slab;
    board.position.set(0, y, 0.33);
    board.rotation.z = (y % 0.9 === 0 ? 0.02 : -0.02);
  }
  const slabGlow = glowSprite(slab, 0, 0.4, 0.42, 1.2, warmGlow, 0.7);
  slabGlow.isPickable = false;

  // Свисающие камни и осыпи у стен.
  for (let i = 0; i < 28; i++) {
    const x = (Math.random() - 0.5) * 17.5;
    const z = -11 + Math.random() * 21;
    if (Math.abs(x) < 4 && Math.abs(z) < 4) continue;
    const h = 0.55 + Math.random() * 2.3;
    const c = cyl("ugStalactite", 0.3 + Math.random() * 0.45, 0.02, h,
      x, 7 - h / 2, z, Math.random() < 0.3 ? rock : rockDark);
    c.rotation.z = (Math.random() - 0.5) * 0.18;
    c.rotation.x = (Math.random() - 0.5) * 0.18;
  }
  const piles = [
    [-8.1, 7.5], [8.2, 2.0], [-8.3, -6.5], [8.0, -9.0], [5.2, 9.2], [-5.6, -11.2],
  ];
  for (const [px, pz] of piles) {
    for (let i = 0; i < 7; i++) {
      const d = 0.35 + Math.random() * 0.9;
      const s = BABYLON.MeshBuilder.CreateIcoSphere("ugPileRock",
        { radius: d * 0.5, subdivisions: 1, flat: true }, scene);
      s.material = Math.random() < 0.3 ? rock : rockDark;
      s.parent = root;
      s.position.set(px + (Math.random() - 0.5) * 2.2,
        0.12 + Math.random() * 0.25, pz + (Math.random() - 0.5) * 2.2);
      s.scaling.set(1.2, 0.6 + Math.random() * 0.5, 1.1);
      s.rotation.set(Math.random() * 0.5, Math.random() * Math.PI, Math.random() * 0.5);
      s.isPickable = false;
    }
  }
  // Мокрые пятна и мох: пол перестаёт быть ровной серой плитой.
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (4.4 + Math.random() * 3.1);
    const z = -10 + Math.random() * 19;
    const r = 0.35 + Math.random() * 0.65;
    const p = cyl("ugPuddle", r * 2, r * 2.2, 0.03, x, 0.015, z, puddleMat);
    p.isPickable = false;
    if (Math.random() < 0.5) {
      const m = cyl("ugMossPatch", r * 1.3, r * 1.5, 0.04,
        x + (Math.random() - 0.5), 0.02, z + (Math.random() - 0.5), mossDark);
      m.isPickable = false;
    }
  }
  // Ящики и бочки у вагонетки и вдоль стен.
  for (const [x, z, s, ry] of [[3.4, 8.7, 1, 0.3], [4.4, 9.0, 0.7, -0.4],
    [-6.9, 4.0, 0.9, 0.2], [7.5, 6.2, 0.8, -0.5]]) {
    const c = box("ugCrate", 0.9 * s, 0.9 * s, 0.9 * s, x, 0.45 * s, z, wood);
    c.rotation.y = ry;
    box("ugCrateBand", 0.95 * s, 0.08, 0.95 * s, x, 0.45 * s, z, rust).rotation.y = ry;
  }
  for (const [x, z] of [[-7.6, 8.8], [7.9, -6.2], [-7.9, -1.5]]) {
    const b = cyl("ugBarrel", 0.6, 0.66, 0.9, x, 0.45, z, wood);
    b.rotation.y = Math.random() * Math.PI;
    for (const y of [0.18, 0.72]) {
      const hoop = BABYLON.MeshBuilder.CreateTorus("ugBarrelHoop",
        { diameter: 0.68, thickness: 0.04, tessellation: 10 }, scene);
      hoop.material = rust; hoop.position.set(x, y, z);
      hoop.parent = root; hoop.isPickable = false;
    }
  }
  // Цепи с фонарями под потолком. Цепь толще и с колпаком: тонкая тёмная
  // нить исчезала, и фонарь выглядел кубом, висящим в воздухе.
  for (const [x, z, y] of [[-5.5, 1.2, 4.6], [6.2, -2.0, 5.0], [-3.0, 7.0, 4.4]]) {
    cyl("ugHangChain", 0.055, 0.055, 7 - y, x, (7 + y) / 2, z, rust);
    cyl("ugHangLampCap", 0.32, 0.32, 0.05, x, y + 0.17, z, rust);
    box("ugHangLamp", 0.22, 0.28, 0.22, x, y, z, lampMat);
    glowSprite(root, x, y, z, 1.8, warmGlow, 0.8);
  }
  // Фонарь на перилах обрыва (сбоку, чтобы не закрывать центр вида).
  box("ugEdgePost", 0.12, 1.7, 0.12, -3.5, 0.85, -23.2, wood);
  box("ugEdgeLamp", 0.24, 0.3, 0.24, -3.5, 1.82, -23.2, lampMat);
  glowSprite(root, -3.5, 1.82, -23.2, 2.4, warmGlow, 0.85);
  // Спуск с балкона: рама, ворот, трос и указатель вниз. Без этого
  // «E — спуститься» происходило в пустоте у перил.
  for (const sx of [-1.25, 1.25])
    box("ugDescentPost", 0.16, 2.7, 0.16, sx, 1.35, -23.2, wood, true);
  box("ugDescentBeam", 2.8, 0.16, 0.16, 0, 2.65, -23.2, wood);
  const descentDrum = cyl("ugDescentDrum", 0.36, 0.36, 1.2, 0, 2.42, -23.2, rust);
  descentDrum.rotation.z = Math.PI / 2;
  cyl("ugDescentRope", 0.04, 0.04, 12, 0, -3.8, -23.2, rust);
  box("ugDescentBasket", 0.72, 0.5, 0.72, 0, -9.7, -23.2, wood);
  const descentSignTex = new BABYLON.DynamicTexture("ugDescentSignTex",
    { width: 128, height: 256 }, scene, false);
  const dsg = descentSignTex.getContext();
  dsg.fillStyle = "#1a1208"; dsg.fillRect(0, 0, 128, 256);
  dsg.strokeStyle = "#f0d59a"; dsg.lineWidth = 10;
  dsg.beginPath(); dsg.moveTo(64, 36); dsg.lineTo(64, 186); dsg.stroke();
  dsg.beginPath(); dsg.moveTo(64, 214); dsg.lineTo(32, 168); dsg.lineTo(96, 168);
  dsg.closePath(); dsg.fillStyle = "#f0d59a"; dsg.fill();
  descentSignTex.update();
  const descentSignMat = new BABYLON.StandardMaterial("ugDescentSignMat", scene);
  descentSignMat.diffuseColor = BABYLON.Color3.Black();
  descentSignMat.emissiveColor = new BABYLON.Color3(0.9, 0.78, 0.5);
  descentSignMat.emissiveTexture = descentSignTex;
  descentSignMat.disableLighting = true;
  descentSignMat.backFaceCulling = false;
  const descentSign = BABYLON.MeshBuilder.CreatePlane("ugDescentSign",
    { width: 0.6, height: 1.2 }, scene);
  descentSign.material = descentSignMat;
  descentSign.position.set(0, 1.75, -22.95);
  descentSign.parent = root; descentSign.isPickable = false;
  // Крупное свечение из глубины: глаз сразу понимает, что внизу что-то есть.
  glowSprite(root, 0, -2.5, -31, 20, tealGlow, 0.45);
  glowSprite(root, 0, -5.5, -34, 26, tealGlow, 0.32);
  // Кристаллы на ближнем уступе: видны сразу за перилами, а не только
  // макушками из глубины.
  for (let i = 0; i < 12; i++) {
    const x = -7.5 + (i / 11) * 15 + (Math.random() - 0.5) * 1.2;
    const z = -24.6 - Math.random() * 2.4;
    const h = 1.4 + Math.random() * 2.4;
    const c = cyl("ugCliffCrystal", 0.04, 0.35 + Math.random() * 0.3, h,
      x, -2.6 + h / 2, z, crystal);
    c.rotation.z = (Math.random() - 0.5) * 0.9;
    c.rotation.x = (Math.random() - 0.5) * 0.5;
    glowSprite(root, x, -2.0 + h * 0.4, z, 1.4 + h * 0.35, tealGlow, 0.5);
  }
  box("ugCliffLedge", 17, 0.5, 3.2, 0, -3.0, -25.6, rockDark);
  // Лестница вниз, к обрыву: намёк, что путь ведёт в глубину.
  for (const x of [-0.35, 0.35]) box("ugLadderRail", 0.09, 6.5, 0.09, x, -3.0, -24.15, wood);
  for (let i = 0; i < 13; i++) {
    box("ugLadderRung", 0.8, 0.07, 0.07, 0, 0.2 - i * 0.5, -24.15, wood);
  }
  // Подсветка кристаллов в обрыве и «маячки» у двух путей выбора.
  for (let i = 0; i < crystals.length; i++) {
    const c = crystals[i];
    glowSprite(root, c.position.x, c.position.y, c.position.z,
      1.6 + i * 0.18, tealGlow, 0.55);
  }
  glowSprite(root, -8.3, 1.0, -3, 1.5, tealGlow, 0.6);
  glowSprite(root, 6.0, 0.55, -4, 4.4, tealGlow, 0.55);
  glowSprite(root, 6.0, 1.25, -4, 2.0, tealGlow, 0.5);
  glowSprite(root, 0, 1.3, -24.0, 2.2, warmGlow, 0.6);

  // ---------- Кристальный зал (M2) ----------
  // Отдельная область ниже балкона. Вода поднимается, порох один:
  // заложить его в сток (безопасно) или в трещину двери (быстро, но рискованно).
  // Зал опущен ниже обрыва: раньше его объём пересекался с «чёрной плитой»
  // и кристаллами обрыва из галереи, и над водой появлялся ложный потолок
  // со световым бликом. Теперь это действительно отдельный ярус.
  const crystalRoot = new BABYLON.TransformNode("CrystalChamber", scene);
  crystalRoot.position.set(0, -132, -42);
  crystalRoot.setEnabled(false);
  const C = (x, y, z) => new V3(crystalRoot.position.x + x,
    crystalRoot.position.y + y, crystalRoot.position.z + z);
  function box2(name, w, h, d, x, y, z, material, collide = false) {
    const m = BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    m.position.set(x, y, z); m.material = material; m.parent = crystalRoot;
    m.isPickable = false; m.checkCollisions = collide;
    return m;
  }
  function cyl2(name, dTop, dBot, h, x, y, z, material, collide = false) {
    const m = BABYLON.MeshBuilder.CreateCylinder(name,
      { diameterTop: dTop, diameterBottom: dBot, height: h, tessellation: 8 }, scene);
    m.position.set(x, y, z); m.material = material; m.parent = crystalRoot;
    m.isPickable = false; m.checkCollisions = collide;
    return m;
  }
  const crystalMat2 = mat(scene, "ugCrystal2", new BABYLON.Color3(0.25, 0.85, 0.68),
    new BABYLON.Color3(0.1, 0.85, 0.58), 0.97);
  crystalMat2.specularColor = new BABYLON.Color3(0.5, 0.9, 0.75);
  const waterMat2 = mat(scene, "ugWater2", new BABYLON.Color3(0.3, 0.62, 0.56),
    new BABYLON.Color3(0.02, 0.13, 0.14), 0.66);
  waterMat2.diffuseTexture = poolTex;
  waterMat2.emissiveTexture = poolTex;
  waterMat2.specularColor = new BABYLON.Color3(0.4, 0.7, 0.62);
  const riverMat = mat(scene, "ugRiver", new BABYLON.Color3(0.22, 0.5, 0.42),
    new BABYLON.Color3(0.015, 0.09, 0.075), 0.94);
  riverMat.diffuseTexture = riverTex;
  riverMat.emissiveTexture = riverTex;
  riverMat.specularColor = new BABYLON.Color3(0.3, 0.55, 0.48);
  const ringMat = mat(scene, "ugWaterRingMat", new BABYLON.Color3(0.05, 0.35, 0.3),
    new BABYLON.Color3(0.04, 0.4, 0.3), 0.72);

  box2("ugCrysFloor", 22, 0.6, 22, 0, -0.3, 0, rockFloor, true);
  box2("ugCrysCorridor", 8, 0.6, 10, 0, -0.3, -16, rockFloor, true);
  box2("ugCrysBack", 22.6, 9, 0.6, 0, 4.5, 11.3, rock, true);
  box2("ugCrysLeft", 0.6, 9, 22, -11.3, 4.5, 0, rock, true);
  box2("ugCrysRight", 0.6, 9, 22, 11.3, 4.5, 0, rock, true);
  box2("ugCrysCeil", 22.6, 0.6, 22, 0, 9.3, 0, rockDark);
  box2("ugCrysFrontL", 7.3, 9, 0.6, -6.15, 4.5, -11.3, rock, true);
  box2("ugCrysFrontR", 7.3, 9, 0.6, 6.15, 4.5, -11.3, rock, true);
  box2("ugCrysLintel", 4.2, 5, 0.6, 0, 6.5, -11.3, rock, true);
  box2("ugCrysCorrLeft", 0.6, 6.6, 10, -4.3, 3.3, -16, rock, true);
  box2("ugCrysCorrRight", 0.6, 6.6, 10, 4.3, 3.3, -16, rock, true);
  box2("ugCrysCorrCeil", 9.2, 0.6, 10, 0, 6.3, -16, rockDark);
  const crystalDoor = box2("ugCrystalDoor", 4.15, 4.15, 0.55, 0, 2.07, -11.25, rockDark, true);
  const doorCrack = box2("ugDoorCrack", 0.12, 3.4, 0.06, 0, 2.05, -10.94, crystalMat2);
  // Бассейн: тёмное дно, вода и каменный бортик.
  cyl2("ugPoolBottom2", 12, 12, 0.06, 0, 0.02, 0, black);
  const poolWater = cyl2("ugPoolWater2", 12, 12, 1, 0, 0.075, 0, waterMat2);
  poolWater.scaling.y = 0.15;
  // Бортик бассейна: мелкие мокрые камни по кромке. Раньше здесь стояли
  // крупные шары, и один из них закрывал весь обзор прямо на спавне.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
    const x = Math.cos(a) * (6.55 + Math.random() * 0.5);
    const z = Math.sin(a) * (6.55 + Math.random() * 0.5);
    if (z > 5.6 && Math.abs(x) < 2.6) continue; // не перекрываем подход к воде
    const d = 0.35 + Math.random() * 0.55;
    const s = BABYLON.MeshBuilder.CreateIcoSphere("ugPoolRim2",
      { radius: d * 0.5, subdivisions: 1, flat: true }, scene);
    s.material = Math.random() < 0.25 ? rock : rockWet;
    s.parent = crystalRoot; s.isPickable = false;
    s.position.set(x, 0.12 + Math.random() * 0.12, z);
    s.scaling.set(1.1, 0.42 + Math.random() * 0.3, 0.9 + Math.random() * 0.3);
    s.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
    if (i % 6 === 0) glowSprite(crystalRoot, x, 0.28, z, 0.75, tealGlow, 0.7);
  }
  // Затопленный островок в центре: точка притяжения взгляда и ориентир.
  const island = cyl2("ugPoolIsland", 1.7, 2.4, 0.5, 0, 0.03, 0, rockWet);
  island.scaling.set(1, 1, 1);
  const islandCrystal = cyl2("ugPoolIslandCrystal", 0.06, 0.62, 2.5, 0, 1.35, 0, crystalMat2);
  islandCrystal.rotation.z = 0.08;
  islandCrystal.rotation.x = -0.06;
  glowSprite(crystalRoot, 0, 1.7, 0, 5.5, tealGlow, 0.55);
  // Каменные «пятачки» через воду: светлее и понятнее, чем плоский диск.
  for (const [x, z, r] of [[-2.4, 2.1, 1.0], [2.5, 2.4, 0.9], [-2.8, -1.6, 1.1], [2.9, -1.4, 0.85]]) {
    const st = cyl2("ugPoolStep", r * 2, r * 2.3, 0.24, x, 0.13, z, rockWet);
    st.rotation.y = Math.random() * Math.PI;
  }
  // Сток с вентилем на безопасном бортике.
  cyl2("ugDrainPipe", 0.22, 0.22, 1.3, 7.0, 0.65, 0, rust);
  const drainWheel = BABYLON.MeshBuilder.CreateTorus("ugDrainWheel",
    { diameter: 0.95, thickness: 0.09, tessellation: 14 }, scene);
  drainWheel.material = rust; drainWheel.position.set(7.0, 1.25, 0);
  drainWheel.rotation.x = Math.PI / 2; drainWheel.parent = crystalRoot;
  drainWheel.isPickable = false;
  const drainGauge = BABYLON.MeshBuilder.CreateSphere("ugDrainGauge",
    { diameter: 0.18, segments: 6 }, scene);
  drainGauge.material = lampMat; drainGauge.position.set(7.35, 1.05, 0.3);
  drainGauge.parent = crystalRoot; drainGauge.isPickable = false;
  // Кристаллы вокруг бассейна: не одинокие конусы, а живые друзы.
  const crystalSpots2 = [
    [-8.4, 0, -3, 6.5], [8.4, 0, -3.5, 5.8], [-7.5, 0, 6, 5.2],
    [7.6, 0, 6.5, 6.8], [-2, 0, 9, 4.6], [2.5, 0, 9.5, 3.8],
    [-9.2, 0, -8, 4.4], [9.2, 0, -8.5, 4.0],
  ];
  function crystalShard(name, x, y, z, h, thick, rz, rx, material = crystalMat2) {
    const c = cyl2(name, 0.045, thick, h, x, y + h / 2, z, material);
    c.rotation.z = rz;
    c.rotation.x = rx;
    return c;
  }
  for (let i = 0; i < crystalSpots2.length; i++) {
    const [x, y, z, h] = crystalSpots2[i];
    const rz = (i % 2 ? 1 : -1) * (0.1 + (i % 3) * 0.06);
    const rx = (i % 3 - 1) * 0.06;
    crystalShard("ugCrys2_" + i, x, y, z, h, 1.0 + (i % 3) * 0.25, rz, rx);
    const shards = 3 + (i % 3);
    for (let k = 0; k < shards; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.45 + Math.random() * 0.75;
      crystalShard("ugCrys2Shard", x + Math.cos(a) * r, y, z + Math.sin(a) * r,
        0.7 + Math.random() * 2.1, 0.22 + Math.random() * 0.3,
        rz + (Math.random() - 0.5) * 0.7, rx + (Math.random() - 0.5) * 0.55);
    }
    glowSprite(crystalRoot, x, y + 0.55, z, 2.2 + h * 0.32, tealGlow, 0.5);
  }
  // Кристаллические жилы на стенах: тонкие светящиеся сколы, чтобы стены
  // не оставались глухими тёмными плоскостями.
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const z = -9 + (i / 9) * 18 + (Math.random() - 0.5) * 1.4;
    const h = 1.0 + Math.random() * 2.2;
    crystalShard("ugCrysVein", side * 10.9, 0.05, z, h, 0.2 + Math.random() * 0.24,
      side * (0.12 + Math.random() * 0.2), (Math.random() - 0.5) * 0.35);
    // Скол у основания, чтобы жила росла из породы, а не висела в воздухе.
    const nub = BABYLON.MeshBuilder.CreateIcoSphere("ugCrysVeinBase",
      { radius: 0.3 + Math.random() * 0.25, subdivisions: 1, flat: true }, scene);
    nub.material = rockWet; nub.parent = crystalRoot; nub.isPickable = false;
    nub.position.set(side * 10.8, 0.15, z + (Math.random() - 0.5) * 0.3);
    nub.scaling.y = 0.55;
  }
  // Сталактиты по краям и в центре потолка: пустой тёмный свод выглядел
  // как дыра в геометрии.
  for (let i = 0; i < 34; i++) {
    const x = (Math.random() - 0.5) * 18;
    const z = (Math.random() - 0.5) * 18;
    const h = 0.7 + Math.random() * 2.6;
    const c = cyl2("ugCrysStalactite", 0.34 + Math.random() * 0.4, 0.03, h,
      x, 9 - h / 2, z, rockDark);
    c.rotation.z = (Math.random() - 0.5) * 0.18;
    c.rotation.x = (Math.random() - 0.5) * 0.18;
    if (i % 6 === 0) {
      const tip = cyl2("ugCrysHang", 0.05, 0.18, 0.7, x, 9 - h - 0.25, z, crystalMat2);
      glowSprite(crystalRoot, x, 9 - h - 0.55, z, 1.0, tealGlow, 0.5);
      tip.rotation.z = c.rotation.z;
    }
  }
  // Выход к реке: короткий коридор за дверью.
  box2("ugRiverRail", 7.6, 0.5, 0.3, 0, 0.85, -15.8, rock, true);
  for (const x of [-3.6, 3.6]) box2("ugRiverPost", 0.3, 1.1, 0.3, x, 0.55, -15.8, rock, true);
  box2("ugRiver", 7.6, 0.06, 4.2, 0, 0.03, -18.5, riverMat);
  for (let i = 0; i < 8; i++) {
    const s = BABYLON.MeshBuilder.CreateSphere("ugRiverGlow",
      { diameter: 0.16, segments: 6 }, scene);
    s.material = crystalMat2; s.parent = crystalRoot; s.isPickable = false;
    s.position.set(-3.4 + Math.random() * 6.8, 0.2 + Math.random() * 2.2, -17 - Math.random() * 3);
    glowSprite(crystalRoot, s.position.x, s.position.y, s.position.z, 0.9, tealGlow, 0.55);
  }

  // ---------- Декор кристального зала ----------
  // Дощатые настилы по бортику: понятная дорожка от входа к двери.
  for (const [x, z, w, d] of [[0, 7.6, 3.2, 1.1], [1.6, 6.7, 1.1, 2.4],
    [0, -9.4, 3.0, 1.2], [-1.5, -8.6, 1.1, 2.0]]) {
    const plank = box2("ugCrysPlank", w, 0.08, d, x, 0.04, z, wood);
    plank.rotation.y = Math.random() * 0.1;
  }
  // Сломанные колонны по углам и тёплые лампы на стенах.
  for (const [x, z, h] of [[-7.8, -2.5, 4.2], [7.9, 3.2, 3.4], [-7.6, 4.4, 2.6], [7.7, -6.5, 4.8]]) {
    const base = cyl2("ugCrysPillar", 1.0, 1.3, 0.5, x, 0.25, z, rockWet);
    const col = cyl2("ugCrysPillarShaft", 0.7, 0.85, h, x, 0.5 + h / 2, z, rock);
    col.rotation.z = (Math.random() - 0.5) * 0.03;
    if (h < 3) base.rotation.y = Math.random();
  }
  function crysLantern(x, y, z) {
    // Кронштейн от стены до фонаря: раньше 45-см рычаг висел в воздухе,
    // и фонарь читался как парящий куб.
    const wallX = x > 0 ? 11.3 : -11.3;
    box2("ugCrysLanternArm", Math.abs(wallX - x) + 0.12, 0.07, 0.07,
      (wallX + x) / 2, y + 0.3, z, rust);
    box2("ugCrysLanternDrop", 0.05, 0.26, 0.05, x, y + 0.17, z, rust);
    const body = box2("ugCrysLantern", 0.24, 0.3, 0.24, x, y, z, lampMat);
    glowSprite(crystalRoot, x, y, z, 2.0, warmGlow, 0.85);
    return body;
  }
  crysLantern(-10.3, 2.5, -5.5);
  crysLantern(10.3, 2.7, 3.5);
  crysLantern(-10.3, 2.2, 7.8);
  // Рама и железные полосы двери.
  box2("ugDoorFrameL", 0.35, 5.2, 0.5, -2.35, 2.6, -11.15, rockDark);
  box2("ugDoorFrameR", 0.35, 5.2, 0.5, 2.35, 2.6, -11.15, rockDark);
  box2("ugDoorFrameTop", 5.0, 0.35, 0.5, 0, 5.05, -11.15, rockDark);
  for (const y of [0.9, 2.1, 3.3]) box2("ugDoorBand", 3.6, 0.16, 0.08, 0, y, -10.93, rust);
  glowSprite(crystalRoot, 0, 2.4, -10.75, 3.4, tealGlow, 0.55);
  glowSprite(crystalRoot, 0, 0.3, 0, 13, tealGlow, 0.35);
  // Кольцо света по кромке воды.
  const waterRing = BABYLON.MeshBuilder.CreateTorus("ugWaterRing",
    { diameter: 12.7, thickness: 0.035, tessellation: 44 }, scene);
  waterRing.material = ringMat;
  waterRing.position.y = 0.1;
  waterRing.parent = crystalRoot;
  waterRing.isPickable = false;
  // Светящийся мох на камнях бортика.
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 6.7 + Math.random() * 1.2;
    glowSprite(crystalRoot, Math.cos(a) * r, 0.22, Math.sin(a) * r,
      0.6 + Math.random() * 0.7, tealGlow, 0.5);
  }

  // ---------- Свет ----------
  function point(name, x, y, z, color, intensity, range) {
    const l = new BABYLON.PointLight(name, new V3(x, y, z), scene);
    l.parent = root;
    l.diffuse = color;
    l.intensity = intensity;
    l.range = range;
    return l;
  }
  const startLamp = point("ugStartLamp", 2.05, 1.45, 7.6,
    new BABYLON.Color3(1, 0.72, 0.35), 1.1, 15);
  const draftLight = point("ugDraftLight", -7.4, 0.9, -3,
    new BABYLON.Color3(0.35, 1, 0.55), 0.9, 11);
  const poolLight = point("ugPoolLight", 6, 1.0, -4,
    new BABYLON.Color3(0.25, 0.8, 0.9), 0.8, 10);
  const fill = point("ugFill", 0, 5.4, 1,
    new BABYLON.Color3(0.52, 0.46, 0.4), 0.8, 32);
  const galleryLamp = point("ugGalleryLamp", -8.5, 2.8, 3.2,
    new BABYLON.Color3(1, 0.62, 0.28), 0.55, 10);
  const balconyLamp = point("ugBalconyLamp", -3.5, 1.9, -22.8,
    new BABYLON.Color3(1, 0.66, 0.3), 0, 10);
  const crystalLight = point("ugCrystalLight", 0, -2.5, -30,
    new BABYLON.Color3(0.15, 1, 0.65), 0, 40);
  const carry = point("ugCarry", 0, 0, 0,
    new BABYLON.Color3(1, 0.7, 0.32), 0, 12);
  // Пока акт выключен, света быть не должно: иначе шейдеры всей сцены
  // упираются в лимит юниформ-буферов. Включаем только нужные источники.
  for (const l of [startLamp, draftLight, poolLight, fill, galleryLamp,
    balconyLamp, crystalLight, carry]) {
    l.setEnabled(false);
  }
  function point2(name, x, y, z, color, intensity, range) {
    const l = new BABYLON.PointLight(name, new V3(x, y, z), scene);
    l.parent = crystalRoot;
    l.diffuse = color;
    l.intensity = intensity;
    l.range = range;
    return l;
  }
  const crystalFill = point2("ugCrystalFill", 0, 6, 0,
    new BABYLON.Color3(0.35, 0.5, 0.6), 0.5, 28);
  const waterLight = point2("ugWaterLight", 0, 1.1, 0,
    new BABYLON.Color3(0.2, 0.9, 0.85), 0.7, 15);
  const crystalLantern = point2("ugCrystalLantern", -9.4, 2.6, -5.0,
    new BABYLON.Color3(1, 0.62, 0.28), 0.5, 11);
  const doorLight = point2("ugDoorLight", 0, 2.4, -12,
    new BABYLON.Color3(0.15, 1, 0.6), 0, 18);
  const riverLight = point2("ugRiverLight", 0, 2.2, -18,
    new BABYLON.Color3(0.1, 1, 0.55), 0, 16);
  for (const l of [crystalFill, waterLight, crystalLantern, doorLight, riverLight]) {
    l.setEnabled(false);
  }

  // ---------- Светящаяся река (M3) ----------
  // Плот идёт по каналу. Свет лампы показывает камни, но течение медленнее;
  // в темноте быстрее, но удары больнее. В конце — выход на поверхность.
  const riverRoot = new BABYLON.TransformNode("GlowRiver", scene);
  riverRoot.position.set(0, -100, 0);
  riverRoot.setEnabled(false);
  function box3(name, w, h, d, x, y, z, material, collide = false) {
    const m = BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    m.position.set(x, y, z); m.material = material; m.parent = riverRoot;
    m.isPickable = false; m.checkCollisions = collide;
    return m;
  }
  function cyl3(name, dTop, dBot, h, x, y, z, material) {
    const m = BABYLON.MeshBuilder.CreateCylinder(name,
      { diameterTop: dTop, diameterBottom: dBot, height: h, tessellation: 7 }, scene);
    m.position.set(x, y, z); m.material = material; m.parent = riverRoot;
    m.isPickable = false;
    return m;
  }
  const rideWaterMat = mat(scene, "ugRideWater", new BABYLON.Color3(0.14, 0.38, 0.32),
    new BABYLON.Color3(0.012, 0.075, 0.06), 0.96);
  rideWaterMat.diffuseTexture = riverTex;
  rideWaterMat.emissiveTexture = riverTex;
  rideWaterMat.specularColor = new BABYLON.Color3(0.35, 0.6, 0.5);
  box3("ugRideFloor", 14, 0.6, 130, 0, -0.3, 0, rockFloor, true);
  box3("ugRideLeft", 0.6, 6, 130, -7.3, 3, 0, rockRiver, true);
  box3("ugRideRight", 0.6, 6, 130, 7.3, 3, 0, rockRiver, true);
  box3("ugRideCeil", 14.6, 0.6, 130, 0, 6.3, 0, rockDark);
  box3("ugRideStart", 14.6, 6, 0.6, 0, 3, 65, rockRiver, true);
  box3("ugRideEnd", 14.6, 6, 0.6, 0, 3, -65, rockRiver, true);
  box3("ugRideWater", 13.4, 0.05, 129, 0, 0.04, 0, rideWaterMat);
  // Светящиеся кромки воды: видно русло даже без лампы.
  for (const x of [-6.55, 6.55]) {
    box3("ugRideEdge", 0.16, 0.06, 129, x, 0.1, 0, crystalMat2);
  }
  const rideRocks = [];
  for (let i = 0; i < 18; i++) {
    const z = 45 - i * 5.4;
    const x = ((i * 7 + 3) % 9 - 4) * 0.95;
    if (i % 5 === 4) continue; // редкие чистые проходы
    const h = 0.8 + (i % 3) * 0.25;
    const base = cyl3("ugRideRock" + i, 0.5 + (i % 4) * 0.12,
      0.95 + (i % 5) * 0.12, h, x, h / 2, z, rock);
    const extra = [];
    // Пара сколов сверху: препятствие читается как камни, а не чёрный конус.
    for (let k = 0; k < 3; k++) {
      const sh = 0.35 + Math.random() * 0.5;
      const shard = cyl3("ugRideRockShard", 0.12, 0.3, sh,
        x + (Math.random() - 0.5) * 0.7, h + sh / 2 - 0.1,
        z + (Math.random() - 0.5) * 0.7, rock);
      shard.rotation.z = (Math.random() - 0.5) * 0.8;
      extra.push(shard);
    }
    const warn = BABYLON.MeshBuilder.CreateSphere("ugRideRockGlow",
      { diameter: 0.12, segments: 5 }, scene);
    warn.material = crystalMat2; warn.parent = riverRoot; warn.isPickable = false;
    warn.position.set(x, h + 0.35, z);
    extra.push(warn);
    extra.push(glowSprite(riverRoot, x, h + 0.35, z, 1.2, tealGlow, 0.65));
    rideRocks.push({ mesh: base, extra, x, z, live: true });
  }
  for (let i = 0; i < 24; i++) {
    const s = BABYLON.MeshBuilder.CreateSphere("ugRideGlow" + i,
      { diameter: 0.14, segments: 5 }, scene);
    s.material = crystalMat2; s.parent = riverRoot; s.isPickable = false;
    s.position.set(-6 + Math.random() * 12, 4.8 + Math.random() * 1.1, -55 + Math.random() * 110);
  }
  const raft = new BABYLON.TransformNode("ugRaft", scene);
  raft.parent = riverRoot;
  raft.position.set(0, 0.1, 55);
  const raftBody = BABYLON.MeshBuilder.CreateBox("ugRaftBody",
    { width: 2.2, height: 0.18, depth: 3.4 }, scene);
  raftBody.material = wood; raftBody.parent = raft; raftBody.isPickable = false;
  for (const x of [-1.0, 1.0]) {
    const rail = BABYLON.MeshBuilder.CreateBox("ugRaftRail",
      { width: 0.12, height: 0.42, depth: 3.2 }, scene);
    rail.material = wood; rail.position.set(x, 0.3, 0); rail.parent = raft; rail.isPickable = false;
  }
  const raftPole = BABYLON.MeshBuilder.CreateCylinder("ugRaftPole",
    { diameter: 0.08, height: 1.5, tessellation: 6 }, scene);
  raftPole.material = rust; raftPole.position.set(0.7, 0.85, 0.9);
  raftPole.parent = raft; raftPole.isPickable = false;
  // Руль: стойка с поперечной рукоятью перед гребцом. Без него подпись
  // «A/D — руль» указывала в пустоту, а на плоту не было видно управления.
  const raftHelmPost = BABYLON.MeshBuilder.CreateCylinder("ugRaftHelmPost",
    { diameter: 0.07, height: 1.0, tessellation: 6 }, scene);
  raftHelmPost.material = rust; raftHelmPost.position.set(0, 0.66, -0.95);
  raftHelmPost.parent = raft; raftHelmPost.isPickable = false;
  const raftHelmBar = BABYLON.MeshBuilder.CreateBox("ugRaftHelmBar",
    { width: 1.15, height: 0.07, depth: 0.07 }, scene);
  raftHelmBar.material = rust; raftHelmBar.position.set(0, 1.14, -0.95);
  raftHelmBar.parent = raft; raftHelmBar.isPickable = false;
  const raftLampMesh = BABYLON.MeshBuilder.CreateSphere("ugRaftLampMesh",
    { diameter: 0.17, segments: 6 }, scene);
  // Фонарь впереди плота: он должен освещать камни, а не спину гребца.
  raftLampMesh.material = lampMat; raftLampMesh.position.set(0.95, 1.0, -1.45);
  raftLampMesh.parent = raft; raftLampMesh.isPickable = false;
  const raftLampPole = BABYLON.MeshBuilder.CreateCylinder("ugRaftLampPole",
    { diameter: 0.05, height: 0.9, tessellation: 6 }, scene);
  raftLampPole.material = rust; raftLampPole.position.set(0.95, 0.55, -1.45);
  raftLampPole.parent = raft; raftLampPole.isPickable = false;
  const raftCrate = BABYLON.MeshBuilder.CreateBox("ugRaftCrate",
    { width: 0.6, height: 0.5, depth: 0.6 }, scene);
  raftCrate.material = wood; raftCrate.position.set(-0.55, 0.42, -0.7);
  raftCrate.parent = raft; raftCrate.isPickable = false;
  // Бочка, бухта каната и весло — плот перестаёт быть голой доской.
  const raftBarrel = BABYLON.MeshBuilder.CreateCylinder("ugRaftBarrel",
    { diameter: 0.5, height: 0.6, tessellation: 10 }, scene);
  raftBarrel.material = wood; raftBarrel.position.set(-0.7, 0.45, 1.1);
  raftBarrel.parent = raft; raftBarrel.isPickable = false;
  for (const y of [-0.18, 0.18]) {
    const hoop = BABYLON.MeshBuilder.CreateTorus("ugRaftBarrelHoop",
      { diameter: 0.52, thickness: 0.03, tessellation: 10 }, scene);
    hoop.material = rust; hoop.position.set(-0.7, 0.45 + y, 1.1);
    hoop.parent = raft; hoop.isPickable = false;
  }
  const raftRope = BABYLON.MeshBuilder.CreateTorus("ugRaftRope",
    { diameter: 0.5, thickness: 0.09, tessellation: 12 }, scene);
  raftRope.material = rust; raftRope.position.set(0.55, 0.18, -1.15);
  raftRope.rotation.x = Math.PI / 2; raftRope.parent = raft; raftRope.isPickable = false;
  const raftOar = BABYLON.MeshBuilder.CreateBox("ugRaftOar",
    { width: 0.09, height: 0.06, depth: 1.7 }, scene);
  raftOar.material = wood; raftOar.position.set(-0.2, 0.16, -0.2);
  raftOar.rotation.y = 0.5; raftOar.parent = raft; raftOar.isPickable = false;
  const raftLampGlow = glowSprite(raft, 0.95, 1.0, -1.45, 1.45, warmGlow, 0.72);

  // ---------- Декор светящейся реки ----------
  // Берега из валунов, арки, сталактиты, светящийся мох и причалы. Без них
  // река выглядела как бирюзовая плоскость между двумя чёрными стенами.
  for (let i = 0; i < 54; i++) {
    const side = i % 2 ? 1 : -1;
    const z = -60 + (i / 53) * 120 + (Math.random() - 0.5) * 2.4;
    const x = side * (6.15 + Math.random() * 1.0);
    const r = 0.45 + Math.random() * 0.9;
    const b = BABYLON.MeshBuilder.CreateIcoSphere("ugBankRock",
      { radius: r, subdivisions: 1, flat: true }, scene);
    b.material = Math.random() < 0.3 ? rockWet : rock;
    b.parent = riverRoot; b.isPickable = false;
    b.position.set(x, r * 0.45, z);
    b.scaling.set(1.1, 0.7 + Math.random() * 0.35, 1.05);
    b.rotation.set(Math.random() * 0.6, Math.random() * Math.PI, Math.random() * 0.6);
    if (i % 4 === 0) glowSprite(riverRoot, x, r * 0.7, z, 1.0, tealGlow, 0.45);
  }
  // Арки над водой: дают ощущение скорости и масштаба.
  for (const z of [42, 24, 6, -12, -30, -48]) {
    for (const x of [-6.4, 6.4]) box3("ugRideArchPost", 0.3, 4.7, 0.3, x, 2.35, z, wood);
    box3("ugRideArchBeam", 13.2, 0.34, 0.4, 0, 4.6, z, wood);
    box3("ugRideArchLamp", 0.3, 0.34, 0.3, 0, 4.15, z, lampMat);
    glowSprite(riverRoot, 0, 4.1, z, 2.3, warmGlow, 0.82);
    for (const x of [0]) {
      cyl3("ugRideArchChain", 0.02, 0.02, 0.4, x, 4.4, z, rust);
    }
  }
  for (let i = 0; i < 34; i++) {
    const x = (Math.random() - 0.5) * 12.5;
    const z = -62 + Math.random() * 124;
    const h = 0.6 + Math.random() * 2.2;
    const c = cyl3("ugRideStalactite", 0.32 + Math.random() * 0.3, 0.02, h,
      x, 6 - h / 2, z, rockDark);
    c.rotation.z = (Math.random() - 0.5) * 0.12;
  }
  // Грибы/кристаллы на берегах.
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (5.7 + Math.random() * 1.2);
    const z = -58 + Math.random() * 116;
    const h = 0.2 + Math.random() * 0.5;
    const stem = cyl3("ugRideMushroom", 0.03, 0.05, h, x, h / 2, z, rust);
    const cap = cyl3("ugRideMushroomCap", 0.22, 0.12, 0.08, x, h + 0.03, z, crystalMat2);
    cap.rotation.z = (Math.random() - 0.5) * 0.3;
    glowSprite(riverRoot, x, h + 0.12, z, 0.8, tealGlow, 0.55);
  }
  // Причалы на входе и выходе.
  function dock(z, bright) {
    box3("ugDock", 7.5, 0.14, 3.4, 0, 0.08, z, wood);
    for (const x of [-3.4, 3.4]) {
      box3("ugDockPost", 0.2, 1.6, 0.2, x, 0.8, z - 1.4, wood);
      box3("ugDockPost", 0.2, 1.6, 0.2, x, 0.8, z + 1.4, wood);
    }
    box3("ugDockLamp", 0.28, 0.34, 0.28, 0, 1.4, z, lampMat);
    glowSprite(riverRoot, 0, 1.4, z, bright ? 3.5 : 2.2,
      bright ? tealGlow : warmGlow, bright ? 0.9 : 0.8);
  }
  dock(59.5, false);
  dock(-60.5, true);
  // Выход: яркая арка и свет, к которому тянется плот.
  for (const x of [-4.2, 4.2]) box3("ugExitPost", 0.6, 5.5, 0.6, x, 2.75, -63, rockRiver);
  box3("ugExitBeam", 9.6, 0.7, 0.7, 0, 5.2, -63, rockRiver);
  glowSprite(riverRoot, 0, 2.2, -62.5, 16, tealGlow, 0.55);
  glowSprite(riverRoot, 0, 2.2, -62.5, 5, tealGlow, 0.9);

  function point3(name, x, y, z, color, intensity, range) {
    const l = new BABYLON.PointLight(name, new V3(x, y, z), scene);
    l.parent = riverRoot;
    l.diffuse = color;
    l.intensity = intensity;
    l.range = range;
    return l;
  }
  const rideAmbient = point3("ugRideAmbient", 0, 2.4, 55,
    new BABYLON.Color3(0.25, 0.7, 0.75), 0.5, 28);
  const raftLamp = point3("ugRaftLamp", 0.7, 1.8, 55,
    new BABYLON.Color3(1, 0.72, 0.35), 1.4, 20);
  const rideExitLight = point3("ugRideExit", 0, 2.2, -52,
    new BABYLON.Color3(0.12, 1, 0.55), 0.9, 32);
  for (const l of [rideAmbient, raftLamp, rideExitLight]) l.setEnabled(false);

  // ---------- Туман и бюджет света ----------
  // Под землёй нельзя держать включёнными все лампы поверхности: шейдеры
  // упираются в лимит юниформ-буферов, и целые залы перестают рисоваться.
  // Запоминаем состояние света/тумана при входе и оставляем только нужное.
  let savedLights = null;
  let savedFog = null;
  function setFog(r, g, b, density) {
    scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
    scene.fogDensity = density;
    scene.fogColor.set(r, g, b);
    // В подземелье нет неба: любые щели в геометрии должны совпадать с туманом,
    // а не показывать синий clearColor поверхности.
    scene.clearColor.set(r, g, b, 1);
  }
  function captureSurface() {
    savedLights = new Map();
    for (const l of scene.lights) {
      savedLights.set(l, { on: l.isEnabled(), intensity: l.intensity });
    }
    savedFog = {
      mode: scene.fogMode, density: scene.fogDensity,
      color: scene.fogColor ? scene.fogColor.clone() : null,
      clear: scene.clearColor ? scene.clearColor.clone() : null,
      start: scene.fogStart, end: scene.fogEnd,
    };
    setFog(0.024, 0.02, 0.016, 0.022);
  }
  function restoreSurface() {
    if (savedFog) {
      scene.fogMode = savedFog.mode;
      scene.fogDensity = savedFog.density;
      if (savedFog.color) scene.fogColor = savedFog.color;
      if (savedFog.clear) scene.clearColor = savedFog.clear;
      scene.fogStart = savedFog.start;
      scene.fogEnd = savedFog.end;
      savedFog = null;
    }
    if (savedLights) {
      for (const [l, s] of savedLights) {
        l.intensity = s.intensity;
        l.setEnabled(s.on);
      }
      savedLights = null;
    }
  }
  function soloLights(allowed) {
    for (const l of scene.lights) {
      if (allowed.includes(l)) l.setEnabled(true);
      else if (l.name === "hemi") { l.setEnabled(true); l.intensity = 0.26; }
      else l.setEnabled(false);
    }
  }

  // ---------- Частицы ----------
  const draftTex = dotTexture(scene, "ugDraftTex");
  const draft = new BABYLON.ParticleSystem("ugDraft", 90, scene);
  draft.particleTexture = draftTex;
  draft.emitter = W(-8.2, 0.8, -3);
  draft.minEmitBox = new V3(-0.2, -0.35, -0.8);
  draft.maxEmitBox = new V3(0.2, 0.35, 0.8);
  draft.direction1 = new V3(1, -0.04, -0.08);
  draft.direction2 = new V3(1, 0.1, 0.08);
  draft.color1 = new BABYLON.Color4(0.7, 1, 0.85, 0.7);
  draft.color2 = new BABYLON.Color4(0.4, 0.8, 0.6, 0.45);
  draft.colorDead = new BABYLON.Color4(0.2, 0.4, 0.3, 0);
  draft.minSize = 0.03; draft.maxSize = 0.09;
  draft.minLifeTime = 1.1; draft.maxLifeTime = 2.2;
  draft.emitRate = 26;
  draft.minEmitPower = 0.25; draft.maxEmitPower = 0.7;
  draft.gravity = new V3(0, 0.05, 0);
  draft.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
  draft.start();
  draft.stop();

  const dripTex = dotTexture(scene, "ugDripTex");
  const drips = new BABYLON.ParticleSystem("ugDrips", 60, scene);
  drips.particleTexture = dripTex;
  drips.emitter = W(6, 4.8, -4);
  drips.minEmitBox = new V3(-0.8, 0, -0.8);
  drips.maxEmitBox = new V3(0.8, 0.1, 0.8);
  drips.direction1 = new V3(-0.05, -1, -0.05);
  drips.direction2 = new V3(0.05, -1, 0.05);
  drips.color1 = new BABYLON.Color4(0.5, 0.8, 0.9, 0.8);
  drips.color2 = new BABYLON.Color4(0.3, 0.6, 0.75, 0.6);
  drips.colorDead = new BABYLON.Color4(0.2, 0.4, 0.5, 0);
  drips.minSize = 0.02; drips.maxSize = 0.05;
  drips.minLifeTime = 0.5; drips.maxLifeTime = 0.9;
  drips.emitRate = 8;
  drips.gravity = new V3(0, -9, 0);
  drips.minEmitPower = 0.1; drips.maxEmitPower = 0.25;
  drips.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
  drips.start();
  drips.stop();

  // Пылинки в галерее: медленно плавают в лампах, оживляют пустой объём.
  const motes = new BABYLON.ParticleSystem("ugMotes", 80, scene);
  motes.particleTexture = draftTex;
  motes.emitter = W(0, 3.2, -1);
  motes.minEmitBox = new V3(-8.5, -3, -11);
  motes.maxEmitBox = new V3(8.5, 3, 10);
  motes.direction1 = new V3(-0.05, 0.02, -0.05);
  motes.direction2 = new V3(0.05, 0.08, 0.05);
  motes.color1 = new BABYLON.Color4(0.8, 0.72, 0.55, 0.45);
  motes.color2 = new BABYLON.Color4(0.55, 0.6, 0.62, 0.3);
  motes.colorDead = new BABYLON.Color4(0.3, 0.32, 0.3, 0);
  motes.minSize = 0.015; motes.maxSize = 0.045;
  motes.minLifeTime = 2.5; motes.maxLifeTime = 5;
  motes.emitRate = 12;
  motes.minEmitPower = 0.03; motes.maxEmitPower = 0.12;
  motes.gravity = new V3(0, 0.01, 0);
  motes.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
  motes.start();
  motes.stop();

  // Пузыри в кристальном бассейне.
  const bubbles = new BABYLON.ParticleSystem("ugBubbles", 70, scene);
  bubbles.particleTexture = draftTex;
  bubbles.emitter = C(0, 0, 0);
  bubbles.minEmitBox = new V3(-5.2, -0.15, -5.2);
  bubbles.maxEmitBox = new V3(5.2, 0.05, 5.2);
  bubbles.direction1 = new V3(-0.04, 1, -0.04);
  bubbles.direction2 = new V3(0.04, 1, 0.04);
  bubbles.color1 = new BABYLON.Color4(0.55, 1, 0.85, 0.7);
  bubbles.color2 = new BABYLON.Color4(0.3, 0.8, 0.7, 0.45);
  bubbles.colorDead = new BABYLON.Color4(0.1, 0.35, 0.3, 0);
  bubbles.minSize = 0.025; bubbles.maxSize = 0.07;
  bubbles.minLifeTime = 0.8; bubbles.maxLifeTime = 2.2;
  bubbles.emitRate = 22;
  bubbles.minEmitPower = 0.2; bubbles.maxEmitPower = 0.55;
  bubbles.gravity = new V3(0, 0.12, 0);
  bubbles.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
  bubbles.start();
  bubbles.stop();

  // Брызги/туман над светящейся рекой.
  const mist = new BABYLON.ParticleSystem("ugRideMist", 90, scene);
  mist.particleTexture = draftTex;
  mist.emitter = raft;
  mist.minEmitBox = new V3(-5.5, 0, -6);
  mist.maxEmitBox = new V3(5.5, 0.3, 6);
  mist.direction1 = new V3(-0.15, 0.5, -0.5);
  mist.direction2 = new V3(0.15, 1.0, 0.5);
  mist.color1 = new BABYLON.Color4(0.4, 0.95, 0.75, 0.42);
  mist.color2 = new BABYLON.Color4(0.2, 0.7, 0.65, 0.28);
  mist.colorDead = new BABYLON.Color4(0.1, 0.3, 0.3, 0);
  mist.minSize = 0.08; mist.maxSize = 0.26;
  mist.minLifeTime = 0.7; mist.maxLifeTime = 1.7;
  mist.emitRate = 26;
  mist.minEmitPower = 0.15; mist.maxEmitPower = 0.45;
  mist.gravity = new V3(0, 0.12, 0);
  mist.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
  mist.start();
  mist.stop();

  // ---------- Состояние ----------
  const state = {
    active: false,
    chosen: null,
    hasLamp: false,
    drained: false,
    looked: false,
    regret: false,
    atCrawl: false,
    atPool: false,
    atRubble: false,
    atEdge: false,
    atPowder: false,
    time: 0,
    // --- кристальный зал (M2) ---
    phase: "gallery",
    hasPowder: false,
    powderTaken: false,
    water: 0.15,
    waterRising: false,
    graceT: 0,
    usedPowder: null,
    crystalDrained: false,
    crackOpen: false,
    doorOpen: false,
    waterHurt: false,
    hurtT: 0,
    riverReached: false,
    atDrain: false,
    atDoor: false,
    atRiver: false,
    atLantern: false,
    atDark: false,
    // --- светящаяся река (M3) ---
    rideMode: null,
    rideX: 0,
    rideZ: 55,
    rideHits: 0,
    rideSlow: 0,
    rideEnding: false,
    rideT: 0,
  };

  const crawlPos = W(-7.6, 0.6, -3);
  const poolPos = W(6, 0.6, -4);
  const rubblePos = W(0, 0.6, 9.0);
  const edgePos = W(0, 0.6, -22.8);
  const spawnPos = W(0, 0.6, 6);
  const nextPos = W(0, 0.6, -15);
  const powderPos = W(2.6, 0.6, -20.5);
  const navCrawl = W(-7.4, 1.0, -3);
  const navEdge = W(0, 1.0, -23.6);
  const navPowder = W(2.6, 0.9, -20.5);
  // Кристальный зал.
  const crystalSpawn = C(0, 0.6, 8);
  const drainPos = C(6.8, 0.6, 0);
  const doorPos = C(0, 0.6, -8.8);
  const riverPos = C(0, 0.6, -14.8);
  const lanternPos = C(2.6, 0.6, -15.2);
  const darkPos = C(-2.6, 0.6, -15.2);
  const navDrain = C(6.8, 1.0, 0);
  const navRiver = C(0, 1.0, -15.2);
  const crystalFloorY = crystalRoot.position.y + 0.6;
  const R = (x, y, z) => new V3(riverRoot.position.x + x,
    riverRoot.position.y + y, riverRoot.position.z + z);
  const rideStart = R(0, 0.6, 55);
  const riverFloorY = riverRoot.position.y + 0.6;

  function unlock(name) { if (onAchievement) onAchievement(name); }
  function say(msg) { if (toast) toast(t(msg)); }

  function setPlayer(pos, yaw, pitch) {
    player.mesh.position.copyFrom(pos);
    player.st.yaw = yaw;
    player.st.pitch = pitch;
    player.st.vel.set(0, 0, 0);
    player.st.grounded = true;
    camera.position.set(pos.x, pos.y + 0.45, pos.z);
    camera.rotation.set(pitch, yaw, 0);
    player.mesh.rotation.y = yaw;
  }

  function blink() {
    const el = document.getElementById("fade");
    if (!el) return;
    el.style.opacity = "1";
    setTimeout(() => { el.style.opacity = "0"; }, 280);
  }

  function start() {
    state.active = true;
    // Прячем наземную сюжетную панель: под землёй у игрока своя цель.
    const storyPanel = document.getElementById("storyPanel");
    if (storyPanel) storyPanel.style.display = "none";
    const storyEnd = document.getElementById("storyEnd");
    if (storyEnd) storyEnd.style.display = "none";
    state.chosen = null;
    state.hasLamp = false;
    state.drained = false;
    state.looked = false;
    state.regret = false;
    state.atCrawl = state.atPool = state.atRubble = state.atEdge = false;
    state.atPowder = state.atDrain = state.atDoor = state.atRiver = false;
    state.phase = "gallery";
    state.hasPowder = false;
    state.powderTaken = false;
    state.water = 0.15;
    state.waterRising = false;
    state.graceT = 0;
    state.usedPowder = null;
    state.crystalDrained = false;
    state.crackOpen = false;
    state.doorOpen = false;
    state.waterHurt = false;
    state.hurtT = 0;
    state.riverReached = false;
    state.atLantern = state.atDark = false;
    state.rideMode = null;
    state.rideX = 0;
    state.rideZ = 55;
    state.rideHits = 0;
    state.rideSlow = 0;
    state.rideEnding = false;
    state.rideT = 0;
    state.time = 0;
    root.setEnabled(true);
    crystalRoot.setEnabled(false);
    riverRoot.setEnabled(false);
    raft.position.set(0, 0.1, 55);
    raftLampMesh.setEnabled(true);
    raftLampGlow.setEnabled(true);
    for (const r of rideRocks) {
      r.live = true; r.mesh.setEnabled(true);
      for (const m of r.extra) m.setEnabled(true);
    }
    for (const l of [rideAmbient, raftLamp, rideExitLight]) { l.setEnabled(false); l.intensity = 0; }
    powderKeg.setEnabled(true);
    crystalDoor.setEnabled(true);
    crystalDoor.checkCollisions = true;
    doorCrack.setEnabled(true);
    poolWater.setEnabled(true);
    poolWater.scaling.y = 0.15;
    poolWater.position.y = 0.075;
    draft.start();
    drips.start();
    motes.start();
    bubbles.stop();
    mist.stop();
    slab.setEnabled(true);
    slab.checkCollisions = true;
    pool.setEnabled(true);
    dryHole.setEnabled(false);
    if (dryChannel) dryChannel.setEnabled(false);
    // До выбора горят только источники зала: лампа у вагонетки, сквозняк,
    // вода, общий заполняющий свет и тёплая лампа на стене.
    captureSurface();
    startLamp.setEnabled(true); startLamp.intensity = 1.1;
    draftLight.setEnabled(true); draftLight.intensity = 0.9;
    poolLight.setEnabled(true); poolLight.intensity = 0.8;
    fill.setEnabled(true); fill.intensity = 0.55;
    galleryLamp.setEnabled(true); galleryLamp.intensity = 0.55;
    balconyLamp.setEnabled(false); balconyLamp.intensity = 0;
    crystalLight.setEnabled(false); crystalLight.intensity = 0;
    carry.setEnabled(false); carry.intensity = 0;
    for (const l of [crystalFill, waterLight, crystalLantern, doorLight, riverLight]) {
      l.setEnabled(false); l.intensity = 0;
    }
    soloLights([startLamp, draftLight, poolLight, fill, galleryLamp]);
    setPlayer(spawnPos, Math.PI, -0.05);
    unlock("Под обвалом");
    say("Обвал. Впереди только темнота");
  }

  // Аварийный выход: рестарт из паузы или выход из акта. Возвращает свет и
  // туман поверхности, иначе underground.update продолжил бы двигать игрока.
  function stop() {
    if (!state.active && state.phase === "surface") return;
    state.active = false;
    state.phase = "surface";
    root.setEnabled(false);
    crystalRoot.setEnabled(false);
    riverRoot.setEnabled(false);
    draft.stop(); drips.stop(); motes.stop(); bubbles.stop(); mist.stop();
    for (const l of [startLamp, draftLight, poolLight, fill, galleryLamp,
      balconyLamp, crystalLight, carry, crystalFill, waterLight, crystalLantern,
      doorLight, riverLight, rideAmbient, raftLamp, rideExitLight]) {
      l.setEnabled(false); l.intensity = 0;
    }
    restoreSurface();
  }

  function choose(kind) {
    if (state.chosen) return false;
    state.chosen = kind;
    state.hasLamp = kind === "crawl";
    state.drained = kind === "dive";
    slab.setEnabled(false);
    slab.checkCollisions = false;
    draft.stop();
    drips.stop();
    motes.stop();
    // Зал выбора остаётся позади: гасим его точечные источники и оставляем
    // только заполняющий свет. Балкон освещают кристаллы и (для ползуна) лампа.
    fill.setEnabled(true); fill.intensity = 0.55;
    balconyLamp.setEnabled(true); balconyLamp.intensity = 0.6;
    crystalLight.setEnabled(true); crystalLight.intensity = 1.7;
    carry.setEnabled(state.hasLamp);
    carry.intensity = state.hasLamp ? 0.9 : 0;
    soloLights(state.hasLamp
      ? [fill, balconyLamp, crystalLight, carry]
      : [fill, balconyLamp, crystalLight]);
    if (kind === "dive") {
      pool.setEnabled(false);
      dryHole.setEnabled(true);
      if (dryChannel) dryChannel.setEnabled(true);
      unlock("С головой");
      say("Ты нырнул. Вода ушла, лампа осталась в колодце");
    } else {
      player.st.hp = Math.max(10, player.st.hp - 8);
      if (hud) hud();
      unlock("По-пластунски");
      say("Узкий лаз. Ты прополз и сохранил лампу");
    }
    setPlayer(nextPos, Math.PI, -0.05);
    blink();
    return true;
  }

  function takePowder() {
    if (state.hasPowder || state.powderTaken) return false;
    state.hasPowder = true;
    state.powderTaken = true;
    powderKeg.setEnabled(false);
    sfx("pickup");
    say("Пороховая бочка у тебя. Одна");
    return true;
  }

  function descend() {
    if (state.phase !== "gallery" || !state.hasPowder) return false;
    state.phase = "crystal";
    sfx("mineGo");
    crystalRoot.setEnabled(true);
    setFog(0.012, 0.03, 0.032, 0.028);
    // Гасим зал выбора, включаем свет кристального зала.
    draft.stop();
    drips.stop();
    motes.stop();
    bubbles.start();
    crystalFill.setEnabled(true); crystalFill.intensity = 0.5;
    waterLight.setEnabled(true); waterLight.intensity = 0.7;
    crystalLantern.setEnabled(true); crystalLantern.intensity = 0.5;
    doorLight.setEnabled(true); doorLight.intensity = 0.15;
    riverLight.setEnabled(true); riverLight.intensity = 0.25;
    if (state.hasLamp) { carry.setEnabled(true); carry.intensity = 0.9; }
    soloLights(state.hasLamp
      ? [crystalFill, waterLight, crystalLantern, doorLight, riverLight, carry]
      : [crystalFill, waterLight, crystalLantern, doorLight, riverLight]);
    state.water = 0.15;
    state.waterRising = true;
    state.graceT = 4;
    state.waterHurt = false;
    state.hurtT = 0;
    poolWater.setEnabled(true);
    poolWater.scaling.y = 0.15;
    poolWater.position.y = 0.075;
    setPlayer(crystalSpawn, Math.PI, -0.05);
    unlock("Кристальный зал");
    say("Кристальный зал. Вода прибывает");
    blink();
    return true;
  }

  function hurt(amount) {
    player.st.hp = Math.max(10, player.st.hp - amount);
    player.st.flash = 0.55;
    if (hud) hud();
  }

  function openCrystalDoor() {
    state.doorOpen = true;
    crystalDoor.setEnabled(false);
    crystalDoor.checkCollisions = false;
    doorCrack.setEnabled(false);
    doorLight.setEnabled(true); doorLight.intensity = 0.9;
    riverLight.setEnabled(true); riverLight.intensity = 0.8;
  }

  function usePowderAt(kind) {
    if (!state.hasPowder) { say("Нужен порох"); return false; }
    if (state.usedPowder) { say("Порох уже потрачен"); return false; }
    state.usedPowder = kind;
    state.hasPowder = false;
    sfx("explosion");
    const pos = kind === "drain" ? drainPos : C(0, 2.0, -11.2);
    burstAt(scene, pos, getFireTexture(scene), 50);
    const pd = Math.hypot(player.mesh.position.x - pos.x, player.mesh.position.z - pos.z);
    if (pd < 5.5) hurt(Math.round(30 * (1 - pd / 5.5)));
    if (kind === "drain") {
      state.crystalDrained = true;
      state.waterRising = false;
      openCrystalDoor();
      unlock("Сухой проход");
      say("Сток открыт. Вода уходит");
    } else {
      state.crackOpen = true;
      openCrystalDoor();
      unlock("Вскрытая жила");
      say("Трещина вскрыта. Вода всё ещё прибывает");
    }
    blink();
    return true;
  }

  function startRide(mode) {
    if (state.phase !== "crystal") return false;
    state.phase = "raft";
    sfx("splash");
    setFog(0.008, 0.026, 0.028, 0.02);
    state.rideMode = mode;
    state.rideX = 0;
    state.rideZ = 55;
    state.rideHits = 0;
    state.rideSlow = 0;
    state.rideEnding = false;
    state.rideT = 0;
    crystalRoot.setEnabled(false);
    bubbles.stop();
    mist.start();
    for (const l of [crystalFill, waterLight, crystalLantern, doorLight, riverLight]) {
      l.setEnabled(false); l.intensity = 0;
    }
    riverRoot.setEnabled(true);
    raft.position.set(0, 0.1, 55);
    for (const r of rideRocks) {
      r.live = true; r.mesh.setEnabled(true);
      for (const m of r.extra) m.setEnabled(true);
    }
    rideAmbient.setEnabled(true); rideAmbient.intensity = 0.5;
    rideExitLight.setEnabled(true); rideExitLight.intensity = 0.9;
    raftLamp.setEnabled(mode === "light");
    raftLamp.intensity = mode === "light" ? 1.4 : 0;
    // В тёмном рейсе фонарь не горит: убираем и лампу, и её ореол.
    raftLampMesh.setEnabled(mode === "light");
    raftLampGlow.setEnabled(mode === "light");
    carry.setEnabled(false); carry.intensity = 0;
    soloLights(mode === "light"
      ? [rideAmbient, raftLamp, rideExitLight]
      : [rideAmbient, rideExitLight]);
    setPlayer(rideStart, Math.PI, 0);
    say(mode === "light" ? "Лампа зажжена. Держись за руль" : "Темнота. Слушай течение");
    return true;
  }

  function endRide() {
    if (state.rideEnding) return;
    state.rideEnding = true;
    sfx("splash");
    sfx("objective", { delay: 0.25 });
    const mode = state.rideMode, hits = state.rideHits;
    if (mode === "light") {
      unlock("Светлячковый рейс");
      if (hits === 0) unlock("Ни царапины");
    } else {
      unlock("Слепой поворот");
    }
    const el = document.getElementById("fade");
    const label = document.getElementById("fadeLabel");
    if (el) {
      // Выход из темноты — не чёрный провал, а вспышка света с подписью.
      el.style.background = "#e6f2e3";
      el.style.opacity = "1";
    }
    if (label) { label.textContent = t("Река выносит к свету"); label.style.opacity = "1"; }
    setTimeout(() => {
      state.active = false;
      state.phase = "surface";
      riverRoot.setEnabled(false);
      crystalRoot.setEnabled(false);
      root.setEnabled(false);
      mist.stop();
      bubbles.stop();
      motes.stop();
      for (const l of [rideAmbient, raftLamp, rideExitLight]) {
        l.setEnabled(false); l.intensity = 0;
      }
      restoreSurface();
      if (onEmerge) onEmerge({ mode, hits });
      if (label) label.style.opacity = "0";
      if (el) {
        el.style.opacity = "0";
        setTimeout(() => { el.style.background = "#000"; }, 550);
      }
    }, 620);
  }

  function updateRide(dt) {
    state.rideT += dt;
    if (state.rideEnding) return;
    const speed = (state.rideMode === "light" ? 6 : 10)
      * (state.rideSlow > 0 ? 0.5 : 1);
    state.rideSlow = Math.max(0, state.rideSlow - dt);
    const steer = (input.r ? 1 : 0) - (input.l ? 1 : 0);
    state.rideX = Math.min(5.2, Math.max(-5.2, state.rideX + steer * 5 * dt));
    state.rideZ -= speed * dt;
    const bob = Math.sin(state.rideT * 2.6) * 0.05;
    raft.position.set(state.rideX, 0.1 + bob, state.rideZ);
    raft.rotation.y = -steer * 0.08;
    raft.rotation.z = Math.sin(state.rideT * 2.1) * 0.022 - steer * 0.02;
    const wx = riverRoot.position.x + state.rideX;
    const wz = riverRoot.position.z + state.rideZ;
    player.mesh.position.set(wx, riverFloorY + bob, wz);
    player.mesh.rotation.y = player.st.yaw;
    // Камера на плоту — на уровне стоящего человека, а не на коленях:
    // раньше глаз был в ~1 м над палубой, и ящик с бочкой закрывали полэкрана.
    camera.position.set(wx, riverFloorY + 1.15 + bob * 1.2, wz);
    camera.rotation.set(player.st.pitch + Math.sin(state.rideT * 1.7) * 0.004,
      player.st.yaw, 0);
    rideAmbient.position.set(state.rideX, 2.4 + bob, state.rideZ);
    rideAmbient.intensity = 0.45 + 0.09 * Math.sin(state.rideT * 1.8);
    raftLamp.position.set(state.rideX + 0.95, 1.3 + bob, state.rideZ - 1.25);
    raftLamp.intensity = state.rideMode === "light"
      ? 1.3 + 0.15 * Math.sin(state.rideT * 6.5) : 0;
    rideExitLight.intensity = 0.85 + 0.15 * Math.sin(state.rideT * 1.3);
    riverTex.vOffset = (riverTex.vOffset - dt * 0.32) % 1;
    riverTex.uOffset = (riverTex.uOffset + dt * 0.01) % 1;
    tealGlow.alpha = 0.52 + 0.12 * Math.sin(state.rideT * 1.6);
    warmGlow.alpha = 0.78 + 0.08 * Math.sin(state.rideT * 4.3);
    mist.emitRate = state.rideMode === "light" ? 26 : 34;
    for (const rock of rideRocks) {
      if (!rock.live) continue;
      if (Math.abs(state.rideX - rock.x) < 1.7 && Math.abs(state.rideZ - rock.z) < 1.7) {
        rock.live = false;
        rock.mesh.setEnabled(false);
        for (const m of rock.extra) m.setEnabled(false);
        state.rideHits++;
        const dmg = state.rideMode === "light" ? 8 : 18;
        player.st.hp = Math.max(10, player.st.hp - dmg);
        // Короткая вспышка: на реке удары частые, иначе экран постоянно красный.
        player.st.flash = 0.3;
        state.rideSlow = 0.7;
        if (hud) hud();
        sparksAt(scene, new V3(riverRoot.position.x + rock.x,
          riverFloorY + 0.6, riverRoot.position.z + rock.z), 18);
      }
    }
    if (state.rideZ < -50) endRide();
  }

  function hint() {
    if (!state.active) return "";
    if (state.phase === "raft") return "A/D — руль";
    if (state.phase === "crystal" || state.phase === "river") {
      if (state.atLantern) return "E — зажечь лампу и плыть";
      if (state.atDark) return "E — плыть в темноте";
      if (state.atRiver) return "Выбери: лампа или темнота";
      if (state.atDrain && !state.usedPowder) return "E — заложить порох в сток";
      if (state.atDoor && !state.usedPowder) return "E — заложить порох в трещину";
      if (state.usedPowder && !state.riverReached) return "Иди к реке";
      if (state.waterRising) return "Вода прибывает. Решай быстрее";
      return "Иди к реке";
    }
    if (state.atRubble) return "E — попробовать вернуться";
    if (!state.chosen && state.atCrawl) return "E — ползти в узкий лаз";
    if (!state.chosen && state.atPool) return "E — нырнуть в затопленный колодец";
    if (state.chosen && state.atPowder && !state.hasPowder) return "E — взять пороховую бочку";
    if (state.chosen && state.atEdge) {
      if (!state.looked) return "E — посмотреть вниз";
      if (!state.hasPowder) return "Возьми порох у перил";
      return "E — спуститься в кристальный зал";
    }
    if (!state.chosen) return "Найди выход: сквозняк или вода";
    return "Иди к свету";
  }

  function interact() {
    if (!state.active) return false;
    if (state.phase === "raft") return false;
    if (state.phase === "crystal" || state.phase === "river") {
      if (state.atLantern) return startRide("light");
      if (state.atDark) return startRide("dark");
      if (state.atRiver) { say("Слева темнота, справа лампа"); return true; }
      if (state.atDrain && !state.usedPowder) return usePowderAt("drain");
      if (state.atDoor && !state.usedPowder) return usePowderAt("crack");
      return false;
    }
    if (state.atRubble) {
      if (!state.regret) {
        state.regret = true;
        unlock("Не оглядывайся");
      }
      say("Назад хода нет. Обвал завалил проход");
      return true;
    }
    if (!state.chosen && state.atCrawl) return choose("crawl");
    if (!state.chosen && state.atPool) return choose("dive");
    if (state.chosen && state.atPowder && !state.hasPowder) return takePowder();
    if (state.chosen && state.atEdge) {
      if (!state.looked) {
        state.looked = true;
        unlock("Под лесом");
        say("Кристаллы внизу светятся. Дальше — спуск");
        return true;
      }
      if (!state.hasPowder) {
        say("Без пороха вниз нельзя. Бочка у перил");
        return true;
      }
      return descend();
    }
    return false;
  }

  function navTarget() {
    if (!state.active) return null;
    if (state.phase === "raft") return null;
    if (state.phase === "crystal" || state.phase === "river") {
      return state.riverReached ? navRiver : (state.usedPowder ? navRiver : navDrain);
    }
    if (!state.chosen) return navCrawl;
    if (!state.looked) return navEdge;
    if (!state.hasPowder) return navPowder;
    return navEdge;
  }

  const SPEED = 3.6, GRAV = 15;
  function update(dt) {
    if (!state.active) return;
    state.time += dt;
    if (state.phase === "raft") {
      updateRide(dt);
      return;
    }
    if (state.phase === "crystal" || state.phase === "river") {
      updateCrystal(dt);
      return;
    }

    // Управление: тот же ввод, что и на поверхности, но свой пол и стены.
    const st = player.st;
    const p = player.mesh.position;
    const f = new V3(Math.sin(st.yaw), 0, Math.cos(st.yaw));
    const r = new V3(f.z, 0, -f.x);
    const move = V3.Zero();
    if (input.f) move.addInPlace(f);
    if (input.b) move.subtractInPlace(f);
    if (input.l) move.subtractInPlace(r);
    if (input.r) move.addInPlace(r);
    if (move.lengthSquared() > 0) move.normalize().scaleInPlace(SPEED * dt);
    player.mesh.moveWithCollisions(move);

    st.vel.y = Math.max(-20, st.vel.y - GRAV * dt);
    p.y += st.vel.y * dt;
    const floorY = root.position.y + 0.6;
    if (p.y <= floorY) {
      p.y = floorY;
      st.vel.y = 0;
      st.grounded = true;
    }
    if (input.jump && st.grounded) {
      st.vel.y = 4.2;
      st.grounded = false;
      input.jump = false;
    }

    // Мягкие границы комнаты и балкона: даже если коллизия где-то не сработала,
    // игрок не уйдёт сквозь стену и не спрыгнет в кристальный зал.
    const inBalcony = p.z < -11.4;
    p.x = Math.min(inBalcony ? 6.6 : 8.6, Math.max(inBalcony ? -6.6 : -8.6, p.x));
    p.z = Math.min(9.6, Math.max(state.chosen ? -23.7 : -11.4, p.z));

    camera.position.set(p.x, p.y + 0.45, p.z);
    camera.rotation.set(st.pitch, st.yaw, 0);
    player.mesh.rotation.y = st.yaw;

    // Близость к точкам выбора.
    const near = (wx, wz, rad) => Math.hypot(p.x - wx, p.z - wz) < rad;
    state.atRubble = near(rubblePos.x, rubblePos.z, 2.2);
    state.atCrawl = !state.chosen && near(crawlPos.x, crawlPos.z, 2.6);
    state.atPool = !state.chosen && near(poolPos.x, poolPos.z, 2.8);
    state.atEdge = state.chosen === "crawl" || state.chosen === "dive"
      ? near(edgePos.x, edgePos.z, 2.6) : false;
    state.atPowder = !!state.chosen && !state.hasPowder
      && near(powderPos.x, powderPos.z, 2.3);

    // Анимации.
    const pulse = 0.7 + 0.3 * Math.sin(state.time * 2.2);
    startLamp.intensity = 1.0 + 0.18 * pulse;
    draftLight.intensity = 0.7 + 0.25 * pulse;
    poolLight.intensity = 0.62 + 0.2 * Math.sin(state.time * 1.6 + 1);
    fill.intensity = 0.78 + 0.06 * Math.sin(state.time * 0.7);
    galleryLamp.intensity = 0.48 + 0.1 * Math.sin(state.time * 5.1);
    pool.position.y = 0.14 + 0.015 * Math.sin(state.time * 1.8);
    poolTex.uOffset = (poolTex.uOffset + dt * 0.012) % 1;
    poolTex.vOffset = (poolTex.vOffset + dt * 0.007) % 1;
    tealGlow.alpha = 0.55 + 0.1 * Math.sin(state.time * 1.4);
    warmGlow.alpha = 0.78 + 0.1 * Math.sin(state.time * 3.7);
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      c.scaling.y = 1 + 0.025 * Math.sin(state.time * 1.3 + i);
    }
    for (let i = 0; i < worms.length; i++) {
      const w = worms[i];
      const k = 0.55 + 0.45 * Math.sin(state.time * 1.7 + w.t);
      w.m.scaling.setAll(0.6 + 0.7 * k);
    }
    if (state.chosen) {
      crystalLight.intensity = Math.min(1.5, crystalLight.intensity + dt * 0.8);
    }
    if (state.hasLamp) {
      carry.position.set(p.x, p.y + 0.5, p.z);
      carry.intensity = state.chosen ? 0.85 + 0.15 * Math.sin(state.time * 7) : 0;
    } else {
      carry.intensity = 0;
    }
  }

  function updateCrystal(dt) {
    const st = player.st;
    const p = player.mesh.position;
    const f = new V3(Math.sin(st.yaw), 0, Math.cos(st.yaw));
    const r = new V3(f.z, 0, -f.x);
    const move = V3.Zero();
    if (input.f) move.addInPlace(f);
    if (input.b) move.subtractInPlace(f);
    if (input.l) move.subtractInPlace(r);
    if (input.r) move.addInPlace(r);
    if (move.lengthSquared() > 0) move.normalize().scaleInPlace(SPEED * dt);
    player.mesh.moveWithCollisions(move);

    st.vel.y = Math.max(-20, st.vel.y - GRAV * dt);
    p.y += st.vel.y * dt;
    if (p.y <= crystalFloorY) {
      p.y = crystalFloorY;
      st.vel.y = 0;
      st.grounded = true;
    }
    if (input.jump && st.grounded) {
      st.vel.y = 4.2;
      st.grounded = false;
      input.jump = false;
    }

    // Границы в локальных координатах зала; коридор уже и открывается позже.
    const ox = crystalRoot.position.x, oz = crystalRoot.position.z;
    let lx = p.x - ox, lz = p.z - oz;
    const minZ = state.doorOpen ? -15.2 : -10.4;
    const corridor = lz < -11;
    lx = Math.min(corridor ? 3.8 : 10.5, Math.max(corridor ? -3.8 : -10.5, lx));
    lz = Math.min(10.4, Math.max(minZ, lz));
    p.x = ox + lx;
    p.z = oz + lz;

    camera.position.set(p.x, p.y + 0.45, p.z);
    camera.rotation.set(st.pitch, st.yaw, 0);
    player.mesh.rotation.y = st.yaw;

    const near = (wx, wz, rad) => Math.hypot(p.x - wx, p.z - wz) < rad;
    state.atDrain = !state.usedPowder && near(drainPos.x, drainPos.z, 2.6);
    state.atDoor = !state.usedPowder && near(doorPos.x, doorPos.z, 2.8);
    state.atRiver = state.doorOpen && near(riverPos.x, riverPos.z, 2.4);
    state.atLantern = state.doorOpen && near(lanternPos.x, lanternPos.z, 2.2);
    state.atDark = state.doorOpen && near(darkPos.x, darkPos.z, 2.2);
    if (state.doorOpen && !state.riverReached
      && (state.atRiver || state.atLantern || state.atDark)) {
      state.riverReached = true;
      unlock("Выход к реке");
      say("Река уходит в темноту. Выбери: лампа или темнота");
    }

    // Вода: 3 секунды форы, потом подъём. Сток опускает её обратно.
    if (state.waterRising) {
      if (state.graceT > 0) state.graceT -= dt;
      else state.water = Math.min(1.7, state.water + 0.045 * dt);
    } else if (state.crystalDrained) {
      state.water = Math.max(0, state.water - 0.35 * dt);
    }
    poolWater.scaling.y = Math.max(0.001, state.water);
    poolWater.position.y = state.water * 0.5;
    poolWater.setEnabled(state.water > 0.02);
    waterRing.position.y = state.water + 0.025;
    waterRing.rotation.y += dt * 0.12;
    const ringK = 1 + 0.006 * Math.sin(state.time * 2.2);
    waterRing.scaling.set(ringK, 1, ringK);

    // Урон: в бассейне, когда вода выше колена; при затоплении — везде.
    const insidePool = Math.hypot(lx, lz) < 6;
    const flooding = state.water > 1.45;
    if (!state.crystalDrained && ((state.water > 0.55 && insidePool) || flooding)) {
      state.hurtT -= dt;
      if (state.hurtT <= 0) {
        state.hurtT = 0.5;
        player.st.hp = Math.max(10, player.st.hp - (flooding ? 1.5 : 2.0));
        player.st.flash = 0.45;
        if (hud) hud();
        if (!state.waterHurt) {
          state.waterHurt = true;
          unlock("По колено");
          say("Вода ледяная. Она прибывает");
        }
      }
    }

    const pulse = 0.7 + 0.3 * Math.sin(state.time * 2.1);
    crystalFill.intensity = 0.48 + 0.06 * Math.sin(state.time * 0.8);
    crystalLantern.intensity = 0.45 + 0.1 * Math.sin(state.time * 4.6);
    waterLight.position.y = state.water + 0.8;
    waterLight.intensity = 0.6 + state.water * 0.25 + 0.08 * pulse;
    poolTex.uOffset = (poolTex.uOffset + dt * 0.015) % 1;
    poolTex.vOffset = (poolTex.vOffset + dt * 0.01) % 1;
    tealGlow.alpha = 0.55 + 0.1 * Math.sin(state.time * 1.4);
    warmGlow.alpha = 0.78 + 0.08 * Math.sin(state.time * 4.1);
    if (state.doorOpen) {
      doorLight.intensity = 0.7 + 0.2 * pulse;
      riverLight.intensity = 0.75 + 0.2 * pulse;
    } else {
      doorLight.intensity = 0.12;
      riverLight.intensity = 0.18;
    }
    if (state.hasLamp) {
      carry.position.set(p.x, p.y + 0.5, p.z);
      carry.intensity = 0.8 + 0.15 * Math.sin(state.time * 7);
    } else {
      carry.intensity = 0;
    }
  }

  return {
    state,
    start,
    stop,
    update,
    interact,
    hint,
    navTarget,
    choose,
    get active() { return state.active; },
    get hasLamp() { return state.hasLamp; },
    get hasPowder() { return state.hasPowder; },
    get phase() { return state.phase; },
    root,
    slab,
    pool,
    dryHole,
    crawlPos,
    poolPos,
    rubblePos,
    edgePos,
    spawnPos,
    nextPos,
    powderPos,
    crystalRoot,
    crystalSpawn,
    drainPos,
    doorPos,
    riverPos,
    lanternPos,
    darkPos,
    poolWater,
    crystalDoor,
    descend,
    takePowder,
    usePowderAt,
    startRide,
    endRide,
    riverRoot,
    rideStart,
    raftLamp,
    crystalLight,
  };
}
