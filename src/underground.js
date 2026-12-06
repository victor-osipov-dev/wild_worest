// Подземный акт, первый срез: после обвала вагонетка падает в естественную
// галерею под шахтой. Сцена собрана из примитивов и переиспользует уже
// существующие системы: управление игроком, свет, частицы, тосты и ачивки.
// Здесь нет сюжета — только видимая цель и выбор пути с разными последствиями.
import * as BABYLON from "@babylonjs/core";
import { t } from "./i18n.js";
import { burstAt, getFireTexture, sparksAt } from "./entities.js";

const V3 = BABYLON.Vector3;

function mat(scene, name, diffuse, emissive, alpha = 1) {
  const m = new BABYLON.StandardMaterial(name, scene);
  m.diffuseColor = diffuse;
  m.emissiveColor = emissive || BABYLON.Color3.Black();
  m.alpha = alpha;
  return m;
}

function dotTexture(scene, name) {
  const tex = new BABYLON.DynamicTexture(name, { width: 32, height: 32 }, scene, false);
  const g = tex.getContext();
  const rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, "rgba(230,255,235,1)");
  rg.addColorStop(0.45, "rgba(150,230,180,0.55)");
  rg.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = rg;
  g.fillRect(0, 0, 32, 32);
  tex.update();
  tex.hasAlpha = true;
  return tex;
}

export function createUnderground(ctx) {
  const { scene, player, camera, input, hud, toast, onAchievement, onEmerge } = ctx;

  const root = new BABYLON.TransformNode("UndergroundAct", scene);
  root.position.set(0, -80, 0);
  root.setEnabled(false);

  const W = (x, y, z) => new V3(root.position.x + x, root.position.y + y, root.position.z + z);

  // ---------- Материалы ----------
  const rock = mat(scene, "ugRock", new BABYLON.Color3(0.25, 0.23, 0.21));
  const rockDark = mat(scene, "ugRockDark", new BABYLON.Color3(0.12, 0.11, 0.1));
  const rockWet = mat(scene, "ugRockWet", new BABYLON.Color3(0.16, 0.18, 0.17));
  const wood = mat(scene, "ugWood", new BABYLON.Color3(0.22, 0.14, 0.08));
  const rust = mat(scene, "ugRust", new BABYLON.Color3(0.3, 0.17, 0.1));
  const water = mat(scene, "ugWater", new BABYLON.Color3(0.06, 0.22, 0.23),
    new BABYLON.Color3(0.02, 0.1, 0.11), 0.55);
  const black = mat(scene, "ugBlack", new BABYLON.Color3(0.008, 0.009, 0.012));
  const crystal = mat(scene, "ugCrystal", new BABYLON.Color3(0.08, 0.38, 0.3),
    new BABYLON.Color3(0.12, 0.85, 0.62), 0.96);
  const lampMat = mat(scene, "ugLamp", new BABYLON.Color3(0.6, 0.4, 0.1),
    new BABYLON.Color3(1, 0.72, 0.22));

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
  box("ugFloor", 20, 0.6, 24, 0, -0.3, -1, rock, true);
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
  box("ugBalFloor", 14, 0.6, 12, 0, -0.3, -18, rock, true);
  box("ugBalCeil", 14.6, 0.6, 12, 0, 7.3, -18, rockDark);
  box("ugBalLeft", 0.6, 7, 12, -7.3, 3.5, -18, rock, true);
  box("ugBalRight", 0.6, 7, 12, 7.3, 3.5, -18, rock, true);
  const rail = box("ugRail", 13.6, 0.45, 0.3, 0, 1.0, -23.8, rock, true);
  for (const x of [-6.5, 0, 6.5]) box("ugRailPost", 0.3, 1.1, 0.3, x, 0.55, -23.8, rock, true);

  // Обрыв: тёмная плита далеко внизу и кристаллы, поднимающиеся из темноты.
  box("ugVoid", 44, 0.3, 30, 0, -10, -32, black);
  const crystals = [];
  const crystalSpots = [
    [-4.2, -9.8, -30.5, 4.6], [2.0, -10, -31.5, 5.8], [6.2, -9.6, -33.5, 3.4],
    [-7.2, -9.9, -34.5, 4.2], [0.4, -10, -36, 6.2], [-2.4, -9.4, -28.2, 3.0],
    [4.4, -9.7, -28.8, 2.6],
  ];
  for (let i = 0; i < crystalSpots.length; i++) {
    const [x, y, z, h] = crystalSpots[i];
    const c = cyl("ugCrystal" + i, 0.07, 1.1 + (i % 3) * 0.2, h, x, y + h / 2, z, crystal);
    c.rotation.z = (i % 2 ? 1 : -1) * (0.12 + (i % 3) * 0.05);
    c.rotation.x = (i % 3 - 1) * 0.08;
    c.scaling.set(1, 1, 0.8 + (i % 2) * 0.3);
    crystals.push(c);
  }
  // Светлячки/блики в глубине.
  const worms = [];
  for (let i = 0; i < 10; i++) {
    const s = BABYLON.MeshBuilder.CreateSphere("ugGlow" + i,
      { diameter: 0.16, segments: 6 }, scene);
    s.material = crystal;
    s.parent = root;
    s.isPickable = false;
    s.position.set(-8 + Math.random() * 16, -7.5 + Math.random() * 5, -27 - Math.random() * 9);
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

  // ---------- Кристальный зал (M2) ----------
  // Отдельная область ниже балкона. Вода поднимается, порох один:
  // заложить его в сток (безопасно) или в трещину двери (быстро, но рискованно).
  const crystalRoot = new BABYLON.TransformNode("CrystalChamber", scene);
  crystalRoot.position.set(0, -92, -42);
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
  const crystalMat2 = mat(scene, "ugCrystal2", new BABYLON.Color3(0.06, 0.34, 0.3),
    new BABYLON.Color3(0.1, 0.9, 0.62), 0.97);
  const waterMat2 = mat(scene, "ugWater2", new BABYLON.Color3(0.05, 0.2, 0.22),
    new BABYLON.Color3(0.02, 0.13, 0.14), 0.62);
  const riverMat = mat(scene, "ugRiver", new BABYLON.Color3(0.04, 0.25, 0.22),
    new BABYLON.Color3(0.08, 0.9, 0.55), 0.9);

  box2("ugCrysFloor", 22, 0.6, 22, 0, -0.3, 0, rock, true);
  box2("ugCrysCorridor", 8, 0.6, 10, 0, -0.3, -16, rock, true);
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
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const s = BABYLON.MeshBuilder.CreateSphere("ugPoolRim2", { diameter: 0.9, segments: 6 }, scene);
    s.material = rockWet; s.parent = crystalRoot; s.isPickable = false;
    s.position.set(Math.cos(a) * 6.25, 0.22, Math.sin(a) * 6.25);
    s.scaling.set(1, 0.55, 1);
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
  // Кристаллы вокруг бассейна.
  const crystalSpots2 = [
    [-8.4, 0, -3, 6.5], [8.4, 0, -3.5, 5.8], [-7.5, 0, 6, 5.2],
    [7.6, 0, 6.5, 6.8], [-2, 0, 9, 4.6], [2.5, 0, 9.5, 3.8],
    [-9.2, 0, -8, 4.4], [9.2, 0, -8.5, 4.0],
  ];
  for (let i = 0; i < crystalSpots2.length; i++) {
    const [x, y, z, h] = crystalSpots2[i];
    const c = cyl2("ugCrys2_" + i, 0.08, 1.0 + (i % 3) * 0.25, h, x, y + h / 2, z, crystalMat2);
    c.rotation.z = (i % 2 ? 1 : -1) * (0.1 + (i % 3) * 0.06);
    c.rotation.x = (i % 3 - 1) * 0.06;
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
    new BABYLON.Color3(1, 0.72, 0.35), 0.9, 13);
  const draftLight = point("ugDraftLight", -7.4, 0.9, -3,
    new BABYLON.Color3(0.35, 1, 0.55), 0.8, 10);
  const poolLight = point("ugPoolLight", 6, 1.0, -4,
    new BABYLON.Color3(0.25, 0.8, 0.9), 0.65, 9);
  const fill = point("ugFill", 0, 5.4, 1,
    new BABYLON.Color3(0.35, 0.42, 0.55), 0.32, 26);
  const crystalLight = point("ugCrystalLight", 0, -2.5, -30,
    new BABYLON.Color3(0.15, 1, 0.65), 0, 40);
  const carry = point("ugCarry", 0, 0, 0,
    new BABYLON.Color3(1, 0.7, 0.32), 0, 12);
  // Пока акт выключен, света быть не должно: иначе шейдеры всей сцены
  // упираются в лимит юниформ-буферов. Включаем только нужные источники.
  for (const l of [startLamp, draftLight, poolLight, fill, crystalLight, carry]) {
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
    new BABYLON.Color3(0.35, 0.5, 0.6), 0.3, 26);
  const waterLight = point2("ugWaterLight", 0, 1.1, 0,
    new BABYLON.Color3(0.2, 0.9, 0.85), 0.6, 14);
  const doorLight = point2("ugDoorLight", 0, 2.4, -12,
    new BABYLON.Color3(0.15, 1, 0.6), 0, 18);
  const riverLight = point2("ugRiverLight", 0, 2.2, -18,
    new BABYLON.Color3(0.1, 1, 0.55), 0, 16);
  for (const l of [crystalFill, waterLight, doorLight, riverLight]) l.setEnabled(false);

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
  const rideWaterMat = mat(scene, "ugRideWater", new BABYLON.Color3(0.03, 0.16, 0.17),
    new BABYLON.Color3(0.05, 0.55, 0.42), 0.9);
  box3("ugRideFloor", 14, 0.6, 130, 0, -0.3, 0, rock, true);
  box3("ugRideLeft", 0.6, 6, 130, -7.3, 3, 0, rock, true);
  box3("ugRideRight", 0.6, 6, 130, 7.3, 3, 0, rock, true);
  box3("ugRideCeil", 14.6, 0.6, 130, 0, 6.3, 0, rockDark);
  box3("ugRideStart", 14.6, 6, 0.6, 0, 3, 65, rock, true);
  box3("ugRideEnd", 14.6, 6, 0.6, 0, 3, -65, rock, true);
  box3("ugRideWater", 13.4, 0.05, 129, 0, 0.04, 0, rideWaterMat);
  const rideRocks = [];
  for (let i = 0; i < 18; i++) {
    const z = 45 - i * 5.4;
    const x = ((i * 7 + 3) % 9 - 4) * 0.95;
    if (i % 5 === 4) continue; // редкие чистые проходы
    const h = 0.8 + (i % 3) * 0.25;
    const rockMesh = cyl3("ugRideRock" + i, 0.5 + (i % 4) * 0.12,
      0.9 + (i % 5) * 0.12, h, x, h / 2, z, rock);
    rideRocks.push({ mesh: rockMesh, x, z, live: true });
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
  const raftLampMesh = BABYLON.MeshBuilder.CreateSphere("ugRaftLampMesh",
    { diameter: 0.24, segments: 6 }, scene);
  raftLampMesh.material = lampMat; raftLampMesh.position.set(0.7, 1.55, 0.9);
  raftLampMesh.parent = raft; raftLampMesh.isPickable = false;
  const raftCrate = BABYLON.MeshBuilder.CreateBox("ugRaftCrate",
    { width: 0.6, height: 0.5, depth: 0.6 }, scene);
  raftCrate.material = wood; raftCrate.position.set(-0.55, 0.42, -0.7);
  raftCrate.parent = raft; raftCrate.isPickable = false;

  function point3(name, x, y, z, color, intensity, range) {
    const l = new BABYLON.PointLight(name, new V3(x, y, z), scene);
    l.parent = riverRoot;
    l.diffuse = color;
    l.intensity = intensity;
    l.range = range;
    return l;
  }
  const rideAmbient = point3("ugRideAmbient", 0, 2.4, 55,
    new BABYLON.Color3(0.25, 0.7, 0.75), 0.28, 24);
  const raftLamp = point3("ugRaftLamp", 0.7, 1.8, 55,
    new BABYLON.Color3(1, 0.72, 0.35), 1.2, 18);
  const rideExitLight = point3("ugRideExit", 0, 2.2, -52,
    new BABYLON.Color3(0.12, 1, 0.55), 0.7, 30);
  for (const l of [rideAmbient, raftLamp, rideExitLight]) l.setEnabled(false);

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
    for (const r of rideRocks) { r.live = true; r.mesh.setEnabled(true); }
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
    slab.setEnabled(true);
    slab.checkCollisions = true;
    pool.setEnabled(true);
    dryHole.setEnabled(false);
    if (dryChannel) dryChannel.setEnabled(false);
    // До выбора горят только четыре источника выбора: лампа у вагонетки,
    // сквозняк, вода и общий заполняющий свет.
    startLamp.setEnabled(true); startLamp.intensity = 0.9;
    draftLight.setEnabled(true); draftLight.intensity = 0.8;
    poolLight.setEnabled(true); poolLight.intensity = 0.65;
    fill.setEnabled(true); fill.intensity = 0.3;
    crystalLight.setEnabled(false); crystalLight.intensity = 0;
    carry.setEnabled(false); carry.intensity = 0;
    for (const l of [crystalFill, waterLight, doorLight, riverLight]) {
      l.setEnabled(false); l.intensity = 0;
    }
    const sun = scene.getLightByName("sun");
    const hemi = scene.getLightByName("hemi");
    if (sun) sun.intensity = 0.05;
    if (hemi) hemi.intensity = 0.07;
    setPlayer(spawnPos, Math.PI, -0.05);
    unlock("Под обвалом");
    say("Обвал. Впереди только темнота");
  }

  function choose(kind) {
    if (state.chosen) return false;
    state.chosen = kind;
    state.hasLamp = kind === "crawl";
    state.drained = kind === "dive";
    slab.setEnabled(false);
    slab.checkCollisions = false;
    // Зал выбора остаётся позади: гасим его точечные источники и оставляем
    // только заполняющий свет. Балкон освещают кристаллы и (для ползуна) лампа.
    startLamp.setEnabled(false);
    draftLight.setEnabled(false);
    poolLight.setEnabled(false);
    fill.setEnabled(true);
    crystalLight.setEnabled(true);
    crystalLight.intensity = 1.5;
    carry.setEnabled(state.hasLamp);
    carry.intensity = state.hasLamp ? 0.9 : 0;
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
    say("Пороховая бочка у тебя. Одна");
    return true;
  }

  function descend() {
    if (state.phase !== "gallery" || !state.hasPowder) return false;
    state.phase = "crystal";
    crystalRoot.setEnabled(true);
    // Гасим зал выбора, включаем свет кристального зала.
    startLamp.setEnabled(false);
    draftLight.setEnabled(false);
    poolLight.setEnabled(false);
    fill.setEnabled(false);
    crystalLight.setEnabled(false);
    draft.stop();
    drips.stop();
    crystalFill.setEnabled(true); crystalFill.intensity = 0.45;
    waterLight.setEnabled(true); waterLight.intensity = 0.7;
    doorLight.setEnabled(true); doorLight.intensity = 0.15;
    riverLight.setEnabled(true); riverLight.intensity = 0.25;
    if (state.hasLamp) { carry.setEnabled(true); carry.intensity = 0.9; }
    state.water = 0.15;
    state.waterRising = true;
    state.graceT = 3;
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
    state.rideMode = mode;
    state.rideX = 0;
    state.rideZ = 55;
    state.rideHits = 0;
    state.rideSlow = 0;
    state.rideEnding = false;
    state.rideT = 0;
    crystalRoot.setEnabled(false);
    for (const l of [crystalFill, waterLight, doorLight, riverLight]) {
      l.setEnabled(false); l.intensity = 0;
    }
    riverRoot.setEnabled(true);
    raft.position.set(0, 0.1, 55);
    for (const r of rideRocks) { r.live = true; r.mesh.setEnabled(true); }
    rideAmbient.setEnabled(true); rideAmbient.intensity = 0.28;
    rideExitLight.setEnabled(true); rideExitLight.intensity = 0.6;
    raftLamp.setEnabled(mode === "light");
    raftLamp.intensity = mode === "light" ? 1.2 : 0;
    carry.setEnabled(false); carry.intensity = 0;
    setPlayer(rideStart, Math.PI, 0);
    say(mode === "light" ? "Лампа зажжена. Держись за руль" : "Темнота. Слушай течение");
    return true;
  }

  function endRide() {
    if (state.rideEnding) return;
    state.rideEnding = true;
    const mode = state.rideMode, hits = state.rideHits;
    if (mode === "light") {
      unlock("Светлячковый рейс");
      if (hits === 0) unlock("Ни царапины");
    } else {
      unlock("Слепой поворот");
    }
    const el = document.getElementById("fade");
    if (el) el.style.opacity = "1";
    setTimeout(() => {
      state.active = false;
      state.phase = "surface";
      riverRoot.setEnabled(false);
      crystalRoot.setEnabled(false);
      root.setEnabled(false);
      for (const l of [rideAmbient, raftLamp, rideExitLight]) {
        l.setEnabled(false); l.intensity = 0;
      }
      if (onEmerge) onEmerge({ mode, hits });
      if (el) el.style.opacity = "0";
    }, 750);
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
    raft.position.set(state.rideX, 0.1, state.rideZ);
    raft.rotation.y = -steer * 0.08;
    const wx = riverRoot.position.x + state.rideX;
    const wz = riverRoot.position.z + state.rideZ;
    player.mesh.position.set(wx, riverFloorY, wz);
    player.mesh.rotation.y = player.st.yaw;
    camera.position.set(wx, riverFloorY + 0.45, wz);
    camera.rotation.set(player.st.pitch, player.st.yaw, 0);
    rideAmbient.position.set(state.rideX, 2.4, state.rideZ);
    raftLamp.position.set(state.rideX + 0.7, 1.8, state.rideZ + 0.9);
    for (const rock of rideRocks) {
      if (!rock.live) continue;
      if (Math.abs(state.rideX - rock.x) < 1.7 && Math.abs(state.rideZ - rock.z) < 1.7) {
        rock.live = false;
        rock.mesh.setEnabled(false);
        state.rideHits++;
        const dmg = state.rideMode === "light" ? 8 : 18;
        player.st.hp = Math.max(10, player.st.hp - dmg);
        player.st.flash = 0.6;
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
    startLamp.intensity = 0.75 + 0.2 * pulse;
    draftLight.intensity = 0.55 + 0.35 * pulse;
    poolLight.intensity = 0.45 + 0.25 * Math.sin(state.time * 1.6 + 1);
    fill.intensity = 0.28 + 0.06 * Math.sin(state.time * 0.7);
    pool.position.y = 0.14 + 0.015 * Math.sin(state.time * 1.8);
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

    // Урон: в бассейне, когда вода выше колена; при затоплении — везде.
    const insidePool = Math.hypot(lx, lz) < 6;
    const flooding = state.water > 1.45;
    if (!state.crystalDrained && ((state.water > 0.55 && insidePool) || flooding)) {
      state.hurtT -= dt;
      if (state.hurtT <= 0) {
        state.hurtT = 0.5;
        player.st.hp = Math.max(10, player.st.hp - (flooding ? 2 : 2.5));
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
    crystalFill.intensity = 0.42 + 0.06 * Math.sin(state.time * 0.8);
    waterLight.position.y = state.water + 0.8;
    waterLight.intensity = 0.55 + state.water * 0.25 + 0.08 * pulse;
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
