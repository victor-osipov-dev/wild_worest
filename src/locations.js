// Дополнительные локации леса. Не подменяют сюжет: игрок всегда видит
// основную цель, но может свернуть к кораблю или колодцу, рискнуть и получить
// награду. Всё построено из примитивов и уже существующих систем (мясо, звери,
// лечение, ачивки). В тестовых сценах модуль не создаётся.
import * as BABYLON from "@babylonjs/core";
import { getHeight, HOUSE_POS, PIT_CENTER } from "./noise.js";
import { spawnAnimal, spawnMeat, animals, burstAt, getFireTexture,
  damageAnimal, damagePlayer } from "./entities.js";
import { asset } from "./assets.js";
import { t } from "./i18n.js";
import { sfx } from "./audio.js";

const V3 = BABYLON.Vector3;

// Ищем поляну: подальше от деревьев, дома и ямы. Сканируем те же treePts,
// что уже есть у террейна, — новых структур не создаём.
function pickSpot(terrain, radiusMin, radiusMax, clearance, avoid = []) {
  const pts = [];
  for (const ch of terrain.chunks.values()) for (const p of ch.treePts) pts.push(p);
  // Пробуем всё более тесные поляны: лес густой, идеальной может не быть.
  for (const need of [clearance, clearance * 0.65, clearance * 0.4, 2.2]) {
    let best = null;
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2 + 0.37;
      const r = radiusMin + ((i * 17) % 100) / 100 * (radiusMax - radiusMin);
      const x = HOUSE_POS.x + Math.cos(a) * r;
      const z = HOUSE_POS.z + Math.sin(a) * r;
      let minTree = 1e9;
      for (const p of pts) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < minTree) minTree = d;
      }
      let ok = minTree >= need;
      if (ok) for (const q of avoid) if (Math.hypot(q.x - x, q.z - z) < q.r) { ok = false; break; }
      if (!ok) continue;
      const score = minTree + Math.random() * 0.4;
      if (!best || score > best.score) best = { x, z, score };
    }
    if (best) return best;
  }
  return { x: HOUSE_POS.x + radiusMax, z: HOUSE_POS.z, score: 0 };
}

function mat(scene, name, diffuse, emissive, alpha = 1) {
  const m = new BABYLON.StandardMaterial(name, scene);
  m.diffuseColor = diffuse;
  m.emissiveColor = emissive || BABYLON.Color3.Black();
  m.alpha = alpha;
  return m;
}

export function createLocations(ctx) {
  const { scene, player, terrain, toast, hud, onAchievement } = ctx;

  const state = {
    shipFound: false,
    wellFound: false,
    hasKey: false,
    chestOpen: false,
    tosses: 0,
    greed: false,
    crateFound: false,
    stageFound: false,
    gigOn: false,
    gigT: 0,
    gigs: 0,
    gigSpawned: false,
    silence: false,
    treeFound: false,
    birdKilled: false,
    nestKilled: false,
    peckT: 0,
    watchFound: false,
    relicScans: 0,
    scanWolvesT: 0,
    scanWolvesLeft: 0,
    paranoia: false,
    lampShot: false,
    millFound: false,
    millBlasts: 0,
    millWolvesT: 0,
    millSelfBlast: false,
    millAll: false,
    exchangeFound: false,
    trades: 0,
    profitStreak: 0,
    lossStreak: 0,
    bull: false,
    bear: false,
    tycoon: false,
    ruin: false,
    tradeAnim: 0,
    fieldFound: false,
    kicks: 0,
    goals: 0,
    autoGoals: 0,
    kickCd: 0,
    goalCd: 0,
    ballWolvesT: 0,
    ballVel: null,
    pushFirst: false,
    hatTrick: false,
    autoGoal: false,
    dropT: 11 + Math.random() * 5,
    tossAnim: 0,
    chestAnim: 0,
  };

  // ---------- Лесной корабль ----------
  const shipSpot = pickSpot(terrain, 32, 41, 7, [
    { x: PIT_CENTER.x, z: PIT_CENTER.z, r: 12 },
  ]);
  const ship = new BABYLON.TransformNode("wreckShip", scene);
  const shipY = getHeight(shipSpot.x, shipSpot.z);
  ship.position.set(shipSpot.x, shipY, shipSpot.z);
  ship.rotation.y = Math.atan2(HOUSE_POS.x - shipSpot.x, HOUSE_POS.z - shipSpot.z);

  const wood = mat(scene, "wreckWood", new BABYLON.Color3(0.28, 0.18, 0.11),
    new BABYLON.Color3(0.05, 0.032, 0.02));
  const woodLight = mat(scene, "wreckWoodLight", new BABYLON.Color3(0.42, 0.3, 0.18),
    new BABYLON.Color3(0.07, 0.05, 0.03));
  const wreckWoodTex = new BABYLON.Texture(asset("assets/textures/wood_planks_diff.jpg"), scene);
  wreckWoodTex.uScale = 2.2; wreckWoodTex.vScale = 2.2;
  wood.diffuseTexture = wreckWoodTex;
  woodLight.diffuseTexture = wreckWoodTex;
  const cloth = mat(scene, "wreckSail", new BABYLON.Color3(0.72, 0.68, 0.56), null, 0.94);
  cloth.backFaceCulling = false;
  const rust = mat(scene, "wreckRust", new BABYLON.Color3(0.26, 0.19, 0.14));
  const gold = mat(scene, "wreckGold", new BABYLON.Color3(0.7, 0.5, 0.1));
  gold.emissiveColor = new BABYLON.Color3(0.55, 0.34, 0.03);
  gold.alpha = 0.96;

  // Песчаная «отмель» под корпусом — корабль читается как выброшенный на берег,
  // а не просто коробка в кустах.
  // Корабль лежит прямо на лесной подстилке; большой ровный песчаный диск
  // читался как жёлтая тарелка. Вместо него — пара досок и валуны у борта.
  for (const [px, pz, ry, len] of [[-2.2, 1.4, 0.4, 2.2], [2.4, -1.0, -0.5, 2.8], [-2.4, -2.0, 0.2, 1.8]]) {
    const plank = BABYLON.MeshBuilder.CreateBox("wreckPlank",
      { width: 0.32, height: 0.07, depth: len }, scene);
    plank.material = wood; plank.position.set(px, 0.06, pz);
    plank.rotation.y = ry; plank.parent = ship; plank.isPickable = false;
  }
  for (const [px, pz, r] of [[-3.1, 2.4, 0.55], [3.2, 1.6, 0.42], [-1.2, -3.5, 0.5], [3.0, -3.0, 0.6]]) {
    const stone = BABYLON.MeshBuilder.CreateIcoSphere("wreckStone",
      { radius: r, subdivisions: 1, flat: true }, scene);
    stone.material = rust; stone.position.set(px, r * 0.45, pz);
    stone.scaling.set(1, 0.7, 0.9); stone.rotation.y = px + pz;
    stone.parent = ship; stone.isPickable = false;
  }

  const hull = BABYLON.MeshBuilder.CreateBox("wreckHull",
    { width: 3.2, height: 1.5, depth: 7.6 }, scene);
  hull.material = wood; hull.position.set(0, 0.95, 0); hull.parent = ship;
  hull.rotation.z = 0.09; hull.isPickable = false;
  // Нос и корма — два скошенных блока, чтобы силуэт не был прямоугольным.
  for (const [z, s] of [[-4.0, 0.7], [4.0, 0.8]]) {
    const tip = BABYLON.MeshBuilder.CreateBox("wreckTip",
      { width: 2.2 * s, height: 1.1, depth: 1.4 }, scene);
    tip.material = wood; tip.position.set(0, 0.9, z); tip.parent = ship;
    tip.rotation.y = z > 0 ? 0.18 : -0.18; tip.isPickable = false;
  }
  const deck = BABYLON.MeshBuilder.CreateBox("wreckDeck",
    { width: 3.0, height: 0.12, depth: 7.4 }, scene);
  deck.material = woodLight; deck.position.set(0, 1.76, 0); deck.parent = ship;
  deck.isPickable = false;
  // Фальшборт.
  for (const side of [-1, 1]) {
    const rail = BABYLON.MeshBuilder.CreateBox("wreckRail",
      { width: 0.14, height: 0.55, depth: 7.2 }, scene);
    rail.material = wood; rail.position.set(side * 1.48, 2.08, 0);
    rail.parent = ship; rail.isPickable = false;
  }
  // Мачта и перекладина.
  const mast = BABYLON.MeshBuilder.CreateCylinder("wreckMast",
    { diameter: 0.2, height: 8.2, tessellation: 10 }, scene);
  mast.material = wood; mast.position.set(0, 5.7, -0.4); mast.parent = ship;
  mast.isPickable = false;
  const yard = BABYLON.MeshBuilder.CreateCylinder("wreckYard",
    { diameter: 0.13, height: 5.4, tessellation: 8 }, scene);
  yard.material = wood; yard.position.set(0, 7.2, -0.4);
  yard.rotation.z = Math.PI / 2; yard.parent = ship; yard.isPickable = false;
  // Рваный парус.
  const sail = BABYLON.MeshBuilder.CreatePlane("wreckSailMesh",
    { width: 5.1, height: 4.4, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
  sail.material = cloth; sail.position.set(0, 5.5, -0.5); sail.parent = ship;
  sail.rotation.x = 0.08; sail.rotation.z = 0.1; sail.isPickable = false;
  // Каюта.
  const cabin = BABYLON.MeshBuilder.CreateBox("wreckCabin",
    { width: 2.5, height: 1.9, depth: 2.1 }, scene);
  cabin.material = wood; cabin.position.set(0, 2.6, 2.2); cabin.parent = ship;
  cabin.isPickable = false;
  const cabinRoof = BABYLON.MeshBuilder.CreateBox("wreckCabinRoof",
    { width: 2.8, height: 0.16, depth: 2.4 }, scene);
  cabinRoof.material = woodLight; cabinRoof.position.set(0, 3.6, 2.2);
  cabinRoof.parent = ship; cabinRoof.isPickable = false;
  const cabinEye = BABYLON.MeshBuilder.CreateBox("wreckWindow",
    { width: 0.5, height: 0.36, depth: 0.06 }, scene);
  cabinEye.material = mat(scene, "wreckWindowMat", new BABYLON.Color3(0.12, 0.2, 0.18),
    new BABYLON.Color3(0.12, 0.4, 0.25));
  cabinEye.position.set(0, 2.9, 1.12); cabinEye.parent = ship; cabinEye.isPickable = false;

  // Сундук на палубе — цель взаимодействия. Крышка открывается по ключу.
  const chest = new BABYLON.TransformNode("wreckChest", scene);
  chest.position.set(0, 1.9, -1.7); chest.parent = ship;
  const chestBox = BABYLON.MeshBuilder.CreateBox("wreckChestBox",
    { width: 1.0, height: 0.52, depth: 0.66 }, scene);
  chestBox.material = woodLight; chestBox.position.y = 0.26; chestBox.parent = chest;
  chestBox.metadata = { kind: "wreckChest" }; chestBox.isPickable = false;
  for (const z of [-0.22, 0.22]) {
    const band = BABYLON.MeshBuilder.CreateBox("wreckChestBand",
      { width: 1.04, height: 0.56, depth: 0.06 }, scene);
    band.material = rust; band.position.set(0, 0.26, z); band.parent = chest;
    band.isPickable = false;
  }
  const lidPivot = new BABYLON.TransformNode("wreckLidPivot", scene);
  lidPivot.position.set(0, 0.52, -0.33); lidPivot.parent = chest;
  const lid = BABYLON.MeshBuilder.CreateBox("wreckChestLid",
    { width: 1.0, height: 0.16, depth: 0.66 }, scene);
  lid.material = woodLight; lid.position.set(0, 0.08, 0.33);
  lid.parent = lidPivot; lid.isPickable = false;
  const lock = BABYLON.MeshBuilder.CreateBox("wreckLock",
    { width: 0.18, height: 0.22, depth: 0.08 }, scene);
  lock.material = gold; lock.position.set(0, 0.03, 0.36); lock.parent = lidPivot;
  lock.isPickable = false;
  const chestGlow = new BABYLON.PointLight("wreckGlow", new V3(0, 1.4, 0), scene);
  chestGlow.diffuse = new BABYLON.Color3(1, 0.7, 0.25);
  chestGlow.intensity = 0.7; chestGlow.range = 4.5; chestGlow.parent = chest;
  // Фонарь на мачте: тёплая точка, видна издалека.
  const lantern = BABYLON.MeshBuilder.CreateSphere("wreckLantern",
    { diameter: 0.34, segments: 8 }, scene);
  lantern.material = mat(scene, "wreckLanternMat", new BABYLON.Color3(0.6, 0.4, 0.1),
    new BABYLON.Color3(1, 0.6, 0.12));
  lantern.position.set(0.55, 3.2, -0.4); lantern.parent = ship; lantern.isPickable = false;
  const lanternLight = new BABYLON.PointLight("wreckLanternLight",
    new V3(0.55, 3.3, -0.4), scene);
  lanternLight.diffuse = new BABYLON.Color3(1, 0.58, 0.15);
  lanternLight.intensity = 1.4; lanternLight.range = 12; lanternLight.parent = ship;
  // Бортовые фонари: корпус сбоку был чёрной стеной, когда игрок выходил
  // из-под земли у корабля. Тёплый свет и кронштейны объясняют силуэт.
  for (const side of [-1, 1]) {
    const hullLamp = BABYLON.MeshBuilder.CreateSphere("wreckHullLamp",
      { diameter: 0.3, segments: 8 }, scene);
    hullLamp.material = lantern.material;
    hullLamp.position.set(side * 1.72, 2.35, 0.9);
    hullLamp.parent = ship; hullLamp.isPickable = false;
    const bracket = BABYLON.MeshBuilder.CreateBox("wreckLampBracket",
      { width: 0.34, height: 0.06, depth: 0.06 }, scene);
    bracket.material = rust;
    bracket.position.set(side * 1.55, 2.5, 0.9);
    bracket.parent = ship; bracket.isPickable = false;
    const hullLight = new BABYLON.PointLight("wreckHullLight" + side,
      new V3(side * 1.85, 2.4, 0.9), scene);
    hullLight.diffuse = new BABYLON.Color3(1, 0.58, 0.16);
    hullLight.intensity = 0.9; hullLight.range = 7; hullLight.parent = ship;
  }
  // Флаг на мачте — красная тряпка, видна сквозь деревья.
  const flag = BABYLON.MeshBuilder.CreatePlane("wreckFlag",
    { width: 1.5, height: 0.8, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
  flag.material = mat(scene, "wreckFlagMat", new BABYLON.Color3(0.55, 0.08, 0.06),
    new BABYLON.Color3(0.16, 0.01, 0.01));
  flag.position.set(0.8, 8.4, -0.4); flag.parent = ship; flag.isPickable = false;

  // ---------- Колодец желаний ----------
  const wellSpot = pickSpot(terrain, 30, 39, 4.5, [
    // Две находки не должны стоять в одном дворе: между ними хотя бы ~24 м.
    { x: shipSpot.x, z: shipSpot.z, r: 24 },
    { x: PIT_CENTER.x, z: PIT_CENTER.z, r: 10 },
  ]);
  const wellY = getHeight(wellSpot.x, wellSpot.z);
  const well = new BABYLON.TransformNode("wishWell", scene);
  well.position.set(wellSpot.x, wellY, wellSpot.z);
  const wellRockTex = new BABYLON.Texture(asset("assets/textures/rock_diff.jpg"), scene);
  wellRockTex.uScale = 2; wellRockTex.vScale = 1.2;
  const stone = new BABYLON.StandardMaterial("wellStone", scene);
  stone.diffuseTexture = wellRockTex;
  stone.specularColor = new BABYLON.Color3(0.04, 0.04, 0.04);
  const stoneDark = mat(scene, "wellStoneDark", new BABYLON.Color3(0.16, 0.17, 0.18));
  // Настоящий колодец: каменный обод-тор, тёмный ствол и вода внизу.
  // Раньше это был сплошной цилиндр с чёрным диском сверху — «тумба», а не колодец.
  const rim = BABYLON.MeshBuilder.CreateTorus("wellRim",
    { diameter: 2.2, thickness: 0.55, tessellation: 18 }, scene);
  rim.material = stone; rim.position.y = 0.85; rim.parent = well; rim.isPickable = false;
  const shaft = BABYLON.MeshBuilder.CreateCylinder("wellShaft",
    { diameter: 1.55, height: 1.6, tessellation: 18 }, scene);
  shaft.material = mat(scene, "wellShaftMat", new BABYLON.Color3(0.05, 0.055, 0.06));
  shaft.position.y = 0.15; shaft.parent = well; shaft.isPickable = false;
  const inner = BABYLON.MeshBuilder.CreateCylinder("wellHole",
    { diameter: 1.5, height: 0.05, tessellation: 18 }, scene);
  inner.material = mat(scene, "wellHoleMat", new BABYLON.Color3(0.01, 0.02, 0.02));
  inner.position.y = 0.9; inner.parent = well; inner.isPickable = false;
  // Внутри — зелёный отсвет: колодец «живой», к нему тянет.
  const wellGlow = new BABYLON.PointLight("wellGlowLight", new V3(0, 0.9, 0), scene);
  wellGlow.diffuse = new BABYLON.Color3(0.2, 0.9, 0.35);
  wellGlow.intensity = 0.8; wellGlow.range = 6; wellGlow.parent = well;
  const wellOrb = BABYLON.MeshBuilder.CreateSphere("wellOrb", { diameter: 0.3, segments: 8 }, scene);
  wellOrb.material = mat(scene, "wellOrbMat", new BABYLON.Color3(0.1, 0.5, 0.2),
    new BABYLON.Color3(0.15, 0.75, 0.25), 0.7);
  wellOrb.position.y = 1.1; wellOrb.parent = well; wellOrb.isPickable = false;
  // Столбы и крыша.
  for (const x of [-0.85, 0.85]) {
    const post = BABYLON.MeshBuilder.CreateCylinder("wellPost",
      { diameter: 0.14, height: 2.5, tessellation: 8 }, scene);
    post.material = stoneDark; post.position.set(x, 1.25, 0); post.parent = well;
    post.isPickable = false;
  }
  const wellBeam = BABYLON.MeshBuilder.CreateBox("wellBeam",
    { width: 2.0, height: 0.12, depth: 0.14 }, scene);
  wellBeam.material = stoneDark; wellBeam.position.set(0, 2.55, 0);
  wellBeam.parent = well; wellBeam.isPickable = false;
  const roof = BABYLON.MeshBuilder.CreateCylinder("wellRoof",
    { diameterTop: 0.08, diameterBottom: 2.7, height: 1.0, tessellation: 4 }, scene);
  roof.material = mat(scene, "wellRoofMat", new BABYLON.Color3(0.18, 0.12, 0.08));
  roof.position.y = 2.75; roof.rotation.y = Math.PI / 4; roof.parent = well;
  roof.isPickable = false;
  // Ведро на верёвке — анимация «бросили мясо».
  const rope = BABYLON.MeshBuilder.CreateCylinder("wellRope",
    { diameter: 0.03, height: 1.5, tessellation: 4 }, scene);
  rope.material = stoneDark; rope.position.set(0, 1.6, 0); rope.parent = well;
  rope.isPickable = false;
  const bucket = BABYLON.MeshBuilder.CreateCylinder("wellBucket",
    { diameterTop: 0.34, diameterBottom: 0.25, height: 0.3, tessellation: 8 }, scene);
  bucket.material = mat(scene, "wellBucketMat", new BABYLON.Color3(0.2, 0.15, 0.1));
  bucket.position.set(0, 0.85, 0); bucket.parent = well; bucket.isPickable = false;

  // ---------- Лесная сцена: концерт, который лучше не включать ----------
  // Безумная, но простая связка: кнопка E + волны «звука» + приходящие волки.
  const stageSpot = pickSpot(terrain, 31, 40, 5, [
    { x: shipSpot.x, z: shipSpot.z, r: 20 },
    { x: wellSpot.x, z: wellSpot.z, r: 20 },
    { x: PIT_CENTER.x, z: PIT_CENTER.z, r: 10 },
  ]);
  const stageY = getHeight(stageSpot.x, stageSpot.z);
  const stage = new BABYLON.TransformNode("forestStage", scene);
  stage.position.set(stageSpot.x, stageY, stageSpot.z);
  stage.rotation.y = Math.atan2(HOUSE_POS.x - stageSpot.x, HOUSE_POS.z - stageSpot.z);
  const stageWood = mat(scene, "stageWood", new BABYLON.Color3(0.16, 0.12, 0.1));
  const stageBlack = mat(scene, "stageBlack", new BABYLON.Color3(0.11, 0.095, 0.11));
  const stageRed = mat(scene, "stageRed", new BABYLON.Color3(0.42, 0.04, 0.03),
    new BABYLON.Color3(0.55, 0.04, 0.02));
  const platform = BABYLON.MeshBuilder.CreateBox("stagePlatform",
    { width: 6, height: 0.5, depth: 4 }, scene);
  platform.material = stageWood; platform.position.y = 0.25; platform.parent = stage;
  platform.isPickable = false;
  const backWall = BABYLON.MeshBuilder.CreateBox("stageBack",
    { width: 6, height: 3.2, depth: 0.25 }, scene);
  backWall.material = stageBlack; backWall.position.set(0, 1.9, -2.0);
  backWall.parent = stage; backWall.isPickable = false;
  // Деревянная рама и красный логотип: чёрная плита без них читалась
  // как монолит, а не как сцена.
  for (const sx of [-2.85, 2.85]) {
    const frame = BABYLON.MeshBuilder.CreateBox("stageFrame",
      { width: 0.18, height: 3.45, depth: 0.2 }, scene);
    frame.material = stageWood; frame.position.set(sx, 1.72, -1.92);
    frame.parent = stage; frame.isPickable = false;
  }
  const frameTop = BABYLON.MeshBuilder.CreateBox("stageFrameTop",
    { width: 5.9, height: 0.18, depth: 0.2 }, scene);
  frameTop.material = stageWood; frameTop.position.set(0, 3.38, -1.92);
  frameTop.parent = stage; frameTop.isPickable = false;
  const stageLogo = BABYLON.MeshBuilder.CreateTorus("stageLogo",
    { diameter: 1.15, thickness: 0.1, tessellation: 24 }, scene);
  stageLogo.material = stageRed;
  stageLogo.position.set(0, 2.2, -1.83); stageLogo.rotation.x = Math.PI / 2;
  stageLogo.parent = stage; stageLogo.isPickable = false;
  for (let i = 0; i < 7; i++) {
    const bulb = BABYLON.MeshBuilder.CreateSphere("stageBulb",
      { diameter: 0.1, segments: 6 }, scene);
    bulb.material = stageRed;
    bulb.position.set(-2.4 + i * 0.8, 3.2, -1.8);
    bulb.parent = stage; bulb.isPickable = false;
  }
  // Колонки: два ящика с «динамиками» смотрят в лес.
  for (const side of [-1, 1]) {
    const tower = BABYLON.MeshBuilder.CreateBox("stageSpeaker",
      { width: 1.0, height: 2.2, depth: 0.8 }, scene);
    tower.material = stageBlack; tower.position.set(side * 2.45, 1.6, -1.3);
    tower.parent = stage; tower.isPickable = false;
    for (const y of [1.0, 1.9, 2.7]) {
      const cone = BABYLON.MeshBuilder.CreateCylinder("stageCone",
        { diameter: 0.44, height: 0.08, tessellation: 14 }, scene);
      cone.material = stageWood; cone.position.set(side * 2.45, y, -0.88);
      cone.rotation.x = Math.PI / 2; cone.parent = stage; cone.isPickable = false;
    }
  }
  // Пульт/усилитель — красная кнопка. Именно её включает E.
  const amp = BABYLON.MeshBuilder.CreateBox("stageAmp",
    { width: 0.9, height: 0.55, depth: 0.5 }, scene);
  amp.material = stageBlack; amp.position.set(0, 0.78, 1.45); amp.parent = stage;
  amp.isPickable = false;
  const ampGlow = BABYLON.MeshBuilder.CreateBox("stageAmpGlow",
    { width: 0.62, height: 0.07, depth: 0.02 }, scene);
  ampGlow.material = stageRed; ampGlow.position.set(0, 0.86, 1.71);
  ampGlow.parent = stage; ampGlow.isPickable = false;
  // Микрофон и череп — чтобы силуэт читался как сцена, а не сарай.
  const micStand = BABYLON.MeshBuilder.CreateCylinder("stageMic",
    { diameter: 0.05, height: 2.1, tessellation: 6 }, scene);
  micStand.material = stageBlack; micStand.position.set(0.35, 1.55, 0.9);
  micStand.parent = stage; micStand.isPickable = false;
  const skull = BABYLON.MeshBuilder.CreateSphere("stageSkull", { diameter: 0.38, segments: 8 }, scene);
  skull.material = mat(scene, "stageBone", new BABYLON.Color3(0.75, 0.72, 0.6));
  skull.position.set(-1.1, 0.72, 1.0); skull.scaling.y = 0.8;
  skull.parent = stage; skull.isPickable = false;
  const stageLightL = new BABYLON.PointLight("stageLightL",
    new V3(-1.8, 3.1, -0.6), scene);
  stageLightL.parent = stage;
  stageLightL.diffuse = new BABYLON.Color3(1, 0.12, 0.35);
  stageLightL.intensity = 0; stageLightL.range = 12;
  stageLightL.setEnabled(false);
  const stageLightR = new BABYLON.PointLight("stageLightR",
    new V3(1.8, 3.1, -0.6), scene);
  stageLightR.parent = stage;
  stageLightR.diffuse = new BABYLON.Color3(0.4, 0.15, 1);
  stageLightR.intensity = 0; stageLightR.range = 12;
  stageLightR.setEnabled(false);
  const ringMat = mat(scene, "stageRingMat", new BABYLON.Color3(0.3, 0.02, 0.2),
    new BABYLON.Color3(1, 0.15, 0.5), 0.55);
  ringMat.backFaceCulling = false;
  const rings = [];
  const stageOrbPos = new V3(stageSpot.x, stageY + 0.6, stageSpot.z);

  // ---------- Старое дупло: дятел и гнездо ----------
  // Вдохновение: Yucatan woodpecker. Локация целиком собрана из старых
  // систем — стрелы, animals, мясо, ачивки. Дятел на стволе даёт безопасное
  // мясо, гнездо на ветке — больше мяса, но на шум приходят волки.
  const treeSpot = pickSpot(terrain, 34, 43, 5, [
    { x: shipSpot.x, z: shipSpot.z, r: 18 },
    { x: wellSpot.x, z: wellSpot.z, r: 18 },
    { x: stageSpot.x, z: stageSpot.z, r: 18 },
    { x: PIT_CENTER.x, z: PIT_CENTER.z, r: 10 },
  ]);
  const treeY = getHeight(treeSpot.x, treeSpot.z);
  const oldTree = new BABYLON.TransformNode("oldTree", scene);
  oldTree.position.set(treeSpot.x, treeY, treeSpot.z);
  oldTree.rotation.y = Math.atan2(HOUSE_POS.x - treeSpot.x, HOUSE_POS.z - treeSpot.z);

  const bark = mat(scene, "oldBark", new BABYLON.Color3(0.14, 0.1, 0.07));
  const barkLight = mat(scene, "oldBarkLight", new BABYLON.Color3(0.23, 0.17, 0.11));
  const hollowMat = mat(scene, "oldHollowMat", new BABYLON.Color3(0.012, 0.01, 0.008));
  const nestMat = mat(scene, "oldNestMat", new BABYLON.Color3(0.34, 0.24, 0.13));
  const birdBodyMat = mat(scene, "oldBirdBody", new BABYLON.Color3(0.055, 0.05, 0.06));
  const birdHeadMat = mat(scene, "oldBirdHead", new BABYLON.Color3(0.6, 0.05, 0.03),
    new BABYLON.Color3(0.28, 0.01, 0.01));
  const beakMat = mat(scene, "oldBeak", new BABYLON.Color3(0.72, 0.55, 0.16));

  // Мёртвый ствол: сужается кверху и слегка наклонён.
  const trunk = BABYLON.MeshBuilder.CreateCylinder("oldTrunk",
    { diameterTop: 0.3, diameterBottom: 0.92, height: 7.2, tessellation: 10 }, scene);
  trunk.material = bark; trunk.position.y = 3.6; trunk.parent = oldTree;
  trunk.rotation.z = 0.04; trunk.isPickable = false;
  // Три сука без листьев — силуэт читается издалека как мёртвое дерево.
  for (const [y, ang, len] of [[2.7, 0.9, 2.3], [4.35, -1.0, 1.9], [5.5, 2.4, 1.4]]) {
    const br = BABYLON.MeshBuilder.CreateCylinder("oldBranch",
      { diameterTop: 0.05, diameterBottom: 0.16, height: len, tessellation: 7 }, scene);
    br.material = barkLight;
    br.position.set(Math.sin(ang) * len * 0.32, y, Math.cos(ang) * len * 0.32);
    br.rotation.z = -ang * 0.9; br.rotation.y = ang;
    br.parent = oldTree; br.isPickable = false;
  }
  // Дупло: чёрный провал на стволе + светлая кромка.
  const hollow = BABYLON.MeshBuilder.CreateCylinder("oldHollow",
    { diameter: 0.52, height: 0.05, tessellation: 12 }, scene);
  hollow.material = hollowMat; hollow.position.set(0, 3.75, 0.33);
  hollow.rotation.x = Math.PI / 2; hollow.parent = oldTree; hollow.isPickable = false;
  const hollowRim = BABYLON.MeshBuilder.CreateTorus("oldHollowRim",
    { diameter: 0.56, thickness: 0.07, tessellation: 12 }, scene);
  hollowRim.material = barkLight; hollowRim.position.set(0, 3.75, 0.34);
  hollowRim.parent = oldTree; hollowRim.isPickable = false;
  // Следы долбёжки — мелкие дырки по стволу.
  for (const [x, y] of [[0.18, 2.4], [-0.15, 3.1], [0.12, 4.3], [-0.2, 2.95]]) {
    const dot = BABYLON.MeshBuilder.CreateSphere("oldPeck",
      { diameter: 0.11, segments: 6 }, scene);
    dot.material = hollowMat; dot.position.set(x, y, 0.4);
    dot.parent = oldTree; dot.isPickable = false;
  }
  // Ветка с гнездом уходит в сторону от ствола.
  const nestBranch = BABYLON.MeshBuilder.CreateCylinder("oldNestBranch",
    { diameterTop: 0.08, diameterBottom: 0.18, height: 2.3, tessellation: 7 }, scene);
  nestBranch.material = barkLight; nestBranch.position.set(1.0, 4.85, 0.1);
  nestBranch.rotation.z = Math.PI / 2 - 0.12; nestBranch.parent = oldTree;
  nestBranch.isPickable = false;

  // Гнездо — отдельный «зверь»: стрела бьёт по корню-мешу.
  const nestMesh = BABYLON.MeshBuilder.CreateSphere("oldNest",
    { diameter: 0.62, segments: 8 }, scene);
  nestMesh.material = nestMat;
  nestMesh.position.set(1.9, 5.02, 0.1);
  nestMesh.scaling.set(1.15, 0.62, 1.0);
  nestMesh.metadata = { kind: "animal" };
  nestMesh.isPickable = true;
  nestMesh.parent = oldTree;
  const nestHole = BABYLON.MeshBuilder.CreateSphere("oldNestHole",
    { diameter: 0.28, segments: 8 }, scene);
  nestHole.material = hollowMat;
  nestHole.position.set(0, 0.22, 0.18);
  nestHole.scaling.set(1, 0.35, 1);
  nestHole.parent = nestMesh; nestHole.isPickable = false;
  // Птенцы-жёлтые клювики торчат из гнезда — видно, за что рискуешь.
  for (const x of [-0.1, 0.12]) {
    const beak = BABYLON.MeshBuilder.CreateCylinder("oldChickBeak",
      { diameterTop: 0.02, diameterBottom: 0.06, height: 0.16, tessellation: 5 }, scene);
    beak.material = beakMat; beak.position.set(x, 0.3, 0.14);
    beak.parent = nestMesh; beak.isPickable = false;
  }

  // Дятел: корень-тело — хитбокс, остальное — дети.
  const birdBody = BABYLON.MeshBuilder.CreateSphere("oldWoodpecker",
    { diameter: 0.34, segments: 8 }, scene);
  birdBody.material = birdBodyMat;
  birdBody.position.set(0.16, 2.55, 0.46);
  birdBody.scaling.set(0.9, 1.0, 1.25);
  birdBody.metadata = { kind: "animal" };
  birdBody.isPickable = true;
  birdBody.parent = oldTree;
  const birdHead = BABYLON.MeshBuilder.CreateSphere("oldBirdHeadMesh",
    { diameter: 0.2, segments: 8 }, scene);
  birdHead.material = birdHeadMat;
  birdHead.position.set(0, 0.17, 0.12);
  birdHead.parent = birdBody; birdHead.isPickable = false;
  const birdBeak = BABYLON.MeshBuilder.CreateCylinder("oldBirdBeakMesh",
    { diameterTop: 0.015, diameterBottom: 0.05, height: 0.2, tessellation: 6 }, scene);
  birdBeak.material = beakMat;
  birdBeak.position.set(0, 0.16, 0.24);
  birdBeak.rotation.x = Math.PI / 2;
  birdBeak.parent = birdBody; birdBeak.isPickable = false;
  const birdTail = BABYLON.MeshBuilder.CreateBox("oldBirdTailMesh",
    { width: 0.1, height: 0.05, depth: 0.22 }, scene);
  birdTail.material = birdBodyMat;
  birdTail.position.set(0, -0.06, -0.2);
  birdTail.rotation.x = -0.35;
  birdTail.parent = birdBody; birdTail.isPickable = false;

  const birdBaseY = birdBody.position.y;
  function spotAnimal(mesh, kind, hp, h) {
    const an = {
      mesh, hitbox: mesh, kind,
      info: { h, speed: 0, hp, dmg: 0, color: new BABYLON.Color3(0.5, 0.5, 0.5) },
      hp,
      st: { dead: false, deathAge: 0, spawnAge: 0, wanderTarget: null, wanderT: 0,
        attackCd: 0, attackT: 0, forcedAggro: false, groundT: 0 },
      disposed: false,
      noAI: true,
    };
    animals.push(an);
    return an;
  }
  const birdAn = spotAnimal(birdBody, "woodpecker", 1, 0.34);
  const nestAn = spotAnimal(nestMesh, "nest", 1, 0.4);

  // ---------- Наблюдательный пункт: реликвия БН-2 ----------
  // Вдохновение: советский ночной бинокль БН-2 «Реликвия». Старая вышка с
  // биноклем показывает световые столбы над ещё не найденными тайниками.
  // Свет видно далеко — волки тоже его замечают.
  const watchSpot = pickSpot(terrain, 33, 42, 5, [
    { x: shipSpot.x, z: shipSpot.z, r: 16 },
    { x: wellSpot.x, z: wellSpot.z, r: 16 },
    { x: stageSpot.x, z: stageSpot.z, r: 16 },
    { x: treeSpot.x, z: treeSpot.z, r: 16 },
    { x: PIT_CENTER.x, z: PIT_CENTER.z, r: 10 },
  ]);
  const watchY = getHeight(watchSpot.x, watchSpot.z);
  const watch = new BABYLON.TransformNode("watchTower", scene);
  watch.position.set(watchSpot.x, watchY, watchSpot.z);
  watch.rotation.y = Math.atan2(HOUSE_POS.x - watchSpot.x, HOUSE_POS.z - watchSpot.z);
  const towerMetal = mat(scene, "watchMetal", new BABYLON.Color3(0.2, 0.22, 0.2));
  const towerRust = mat(scene, "watchRust", new BABYLON.Color3(0.3, 0.17, 0.09));
  const towerLens = mat(scene, "watchLens", new BABYLON.Color3(0.08, 0.3, 0.22),
    new BABYLON.Color3(0.1, 0.6, 0.4), 0.8);
  // Три ноги сходятся к площадке. Толщина важна: на 40 м тонкие ножки
  // исчезали, и площадка выглядела парящей в воздухе.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = BABYLON.MeshBuilder.CreateCylinder("watchLeg",
      { diameterTop: 0.17, diameterBottom: 0.3, height: 4.5, tessellation: 6 }, scene);
    leg.material = towerRust;
    leg.position.set(Math.cos(a) * 0.95, 2.1, Math.sin(a) * 0.95);
    leg.rotation.z = -Math.cos(a) * 0.2;
    leg.rotation.x = Math.sin(a) * 0.2;
    leg.parent = watch; leg.isPickable = false;
  }
  // Горизонтальный обруч-раскос связывает ноги в середине высоты.
  const brace = BABYLON.MeshBuilder.CreateCylinder("watchBrace",
    { diameter: 2.02, height: 0.09, tessellation: 12,
      cap: BABYLON.Mesh.NO_CAP }, scene);
  brace.material = towerRust; brace.position.y = 2.3;
  brace.parent = watch; brace.isPickable = false;
  // Площадка и перила.
  const watchPlatform = BABYLON.MeshBuilder.CreateBox("watchPlatform",
    { width: 2.1, height: 0.16, depth: 2.1 }, scene);
  watchPlatform.material = towerMetal; watchPlatform.position.y = 4.3;
  watchPlatform.parent = watch; watchPlatform.isPickable = false;
  // Стойки перил: без них рамка висела над площадкой отдельным квадратом.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const post = BABYLON.MeshBuilder.CreateBox("watchPost",
        { width: 0.08, height: 0.68, depth: 0.08 }, scene);
      post.material = towerRust;
      post.position.set(sx * 1.0, 4.62, sz * 1.0);
      post.parent = watch; post.isPickable = false;
    }
  // Лестница на площадку: объясняет, как вышка вообще используется.
  for (const sx of [-0.34, 0.34]) {
    const rail = BABYLON.MeshBuilder.CreateBox("watchLadderRail",
      { width: 0.07, height: 4.25, depth: 0.07 }, scene);
    rail.material = towerRust;
    rail.position.set(sx, 2.3, 1.08);
    rail.parent = watch; rail.isPickable = false;
  }
  for (let ly = 0.35; ly < 4.15; ly += 0.46) {
    const rung = BABYLON.MeshBuilder.CreateBox("watchLadderRung",
      { width: 0.72, height: 0.055, depth: 0.06 }, scene);
    rung.material = towerRust;
    rung.position.set(0, ly, 1.08);
    rung.parent = watch; rung.isPickable = false;
  }
  for (const [dx, dz, w, d] of [[0, 1, 2.1, 0.08], [0, -1, 2.1, 0.08],
    [1, 0, 0.08, 2.1], [-1, 0, 0.08, 2.1]]) {
    const rail = BABYLON.MeshBuilder.CreateBox("watchRail",
      { width: w, height: 0.09, depth: d }, scene);
    rail.material = towerRust; rail.position.set(dx, 4.9, dz);
    rail.parent = watch; rail.isPickable = false;
  }
  // Тренога и сам бинокль.
  const mount = BABYLON.MeshBuilder.CreateBox("watchMount",
    { width: 0.32, height: 0.3, depth: 0.32 }, scene);
  mount.material = towerMetal; mount.position.set(0, 4.55, 0.1);
  mount.parent = watch; mount.isPickable = false;
  const scopePivot = new BABYLON.TransformNode("watchScopePivot", scene);
  scopePivot.position.set(0, 4.78, 0.1); scopePivot.parent = watch;
  for (const x of [-0.13, 0.13]) {
    const tube = BABYLON.MeshBuilder.CreateCylinder("watchTube",
      { diameter: 0.17, height: 0.8, tessellation: 10 }, scene);
    tube.material = towerMetal;
    tube.position.set(x, 0, 0.05); tube.rotation.x = Math.PI / 2;
    tube.parent = scopePivot; tube.isPickable = false;
    const lens = BABYLON.MeshBuilder.CreateCylinder("watchLensMesh",
      { diameter: 0.13, height: 0.04, tessellation: 10 }, scene);
    lens.material = towerLens;
    lens.position.set(x, 0, 0.46); lens.rotation.x = Math.PI / 2;
    lens.parent = scopePivot; lens.isPickable = false;
  }
  // Красная лампа реликвии — видна издалека.
  const relicLamp = BABYLON.MeshBuilder.CreateSphere("watchLamp",
    { diameter: 0.24, segments: 8 }, scene);
  relicLamp.material = mat(scene, "watchLampMat", new BABYLON.Color3(0.5, 0.03, 0.02),
    new BABYLON.Color3(0.9, 0.05, 0.02));
  relicLamp.position.set(0, 4.62, -0.75);
  relicLamp.parent = watch;
  // Лампа — тоже «зверь»: стрела её разбивает, общий AI ей не нужен.
  relicLamp.isPickable = true;
  relicLamp.metadata = { kind: "animal" };
  const lampAn = spotAnimal(relicLamp, "lamp", 1, 0.24);

  // Световые столбы над тайниками.
  const revealBeams = [];
  // Мягкий градиент для световых столбов: снизу ярко, кверху растворяется.
  const relicBeamGrad = (() => {
    const dt = new BABYLON.DynamicTexture("relicBeamGrad",
      { width: 4, height: 128 }, scene, false);
    const g = dt.getContext();
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, "rgba(255,255,255,0.95)");
    gr.addColorStop(0.55, "rgba(255,255,255,0.4)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    dt.hasAlpha = true; dt.update();
    dt.wrapU = dt.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    return dt;
  })();
  function spawnBeam(x, z, r, g, b, life = 14) {
    const beam = BABYLON.MeshBuilder.CreateCylinder("relicBeam",
      { diameterTop: 0.45, diameterBottom: 2.2, height: 28, tessellation: 10 }, scene);
    beam.material = mat(scene, "relicBeamMat", new BABYLON.Color3(r * 0.4, g * 0.4, b * 0.4),
      new BABYLON.Color3(r, g, b), 0.5);
    beam.material.backFaceCulling = false;
    beam.material.opacityTexture = relicBeamGrad;
    beam.material.disableDepthWrite = true;
    beam.material.fogEnabled = false;
    beam.position.set(x, getHeight(x, z) + 14, z);
    beam.isPickable = false;
    revealBeams.push({ m: beam, age: 0, life });
  }

  // ---------- Пороховая мельница: бочки и цепной взрыв ----------
  // Вдохновение: Димицана, «пороховой погреб нации» — 14 пороховых мельниц.
  // Руина мельницы с водяным колесом и тремя бочками. E поджигает фитиль;
  // взрыв даёт мясо, калечит зверей и игрока, а соседние бочки детонируют.
  const millSpot = pickSpot(terrain, 33, 42, 5, [
    { x: shipSpot.x, z: shipSpot.z, r: 16 },
    { x: wellSpot.x, z: wellSpot.z, r: 16 },
    { x: stageSpot.x, z: stageSpot.z, r: 16 },
    { x: treeSpot.x, z: treeSpot.z, r: 16 },
    { x: watchSpot.x, z: watchSpot.z, r: 16 },
    { x: PIT_CENTER.x, z: PIT_CENTER.z, r: 10 },
  ]);
  const millY = getHeight(millSpot.x, millSpot.z);
  const mill = new BABYLON.TransformNode("powderMill", scene);
  mill.position.set(millSpot.x, millY, millSpot.z);
  mill.rotation.y = Math.atan2(HOUSE_POS.x - millSpot.x, HOUSE_POS.z - millSpot.z);
  const millStone = mat(scene, "millStone", new BABYLON.Color3(0.3, 0.29, 0.26));
  const rockTex = new BABYLON.Texture(asset("assets/textures/rock_diff.jpg"), scene);
  rockTex.uScale = 2.2; rockTex.vScale = 1.4;
  millStone.diffuseTexture = rockTex;
  millStone.specularColor = new BABYLON.Color3(0.04, 0.04, 0.04);
  const millStoneDark = mat(scene, "millStoneDark", new BABYLON.Color3(0.16, 0.16, 0.15));
  const millWood = mat(scene, "millWood", new BABYLON.Color3(0.22, 0.14, 0.08));
  const barrelMat = mat(scene, "barrelWood", new BABYLON.Color3(0.26, 0.16, 0.08));
  const hoopMat = mat(scene, "barrelHoop", new BABYLON.Color3(0.16, 0.14, 0.12));
  const fuseMat = mat(scene, "barrelFuse", new BABYLON.Color3(0.35, 0.3, 0.2));
  const sparkMat = mat(scene, "barrelSpark", new BABYLON.Color3(1, 0.6, 0.1),
    new BABYLON.Color3(1, 0.45, 0.05));

  // Стены и пролом: мельница полуразрушена. Три прясла разной высоты
  // вместо одного серого параллелепипеда; низ утоплен в землю.
  for (const [wx, ww, wh] of [[-1.45, 1.45, 2.4], [0.15, 1.15, 1.55], [1.55, 1.25, 2.05]]) {
    const seg = BABYLON.MeshBuilder.CreateBox("millWall",
      { width: ww, height: wh, depth: 0.5 }, scene);
    seg.material = millStone; seg.position.set(wx, wh / 2 - 0.25, -1.6);
    seg.parent = mill; seg.isPickable = false;
  }
  const wallLow = BABYLON.MeshBuilder.CreateBox("millWallLow",
    { width: 2.4, height: 1.1, depth: 0.5 }, scene);
  wallLow.material = millStoneDark; wallLow.position.set(1.3, 0.3, -1.6);
  wallLow.parent = mill; wallLow.isPickable = false;
  // Обломки у основания: стена не «воткнута» в идеально ровную землю.
  for (const [rx, rz, rs] of [[-2.0, -1.3, 0.45], [-1.0, -1.15, 0.3],
    [0.7, -1.2, 0.38], [2.0, -1.35, 0.32]]) {
    const rub = BABYLON.MeshBuilder.CreateBox("millRubble",
      { width: rs, height: rs * 0.55, depth: rs * 0.8 }, scene);
    rub.material = millStone;
    rub.position.set(rx, rs * 0.24, rz);
    rub.rotation.set(0.1, rx * 0.7, 0.14);
    rub.parent = mill; rub.isPickable = false;
  }
  for (const x of [-1.7, 1.7]) {
    const beam = BABYLON.MeshBuilder.CreateCylinder("millBeam",
      { diameter: 0.18, height: 3.4, tessellation: 7 }, scene);
    beam.material = millWood; beam.position.set(x, 1.7, -1.35);
    beam.parent = mill; beam.isPickable = false;
  }
  // Водяное колесо: обод и спицы.
  const wheel = new BABYLON.TransformNode("millWheel", scene);
  wheel.position.set(-2.6, 1.7, 0); wheel.parent = mill;
  const wheelRim = BABYLON.MeshBuilder.CreateTorus("millWheelRim",
    { diameter: 3.0, thickness: 0.18, tessellation: 20 }, scene);
  wheelRim.material = millWood; wheelRim.rotation.y = Math.PI / 2;
  wheelRim.parent = wheel; wheelRim.isPickable = false;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spoke = BABYLON.MeshBuilder.CreateCylinder("millSpoke",
      { diameter: 0.1, height: 1.45, tessellation: 6 }, scene);
    spoke.material = millWood;
    spoke.position.set(0, Math.cos(a) * 0.72, Math.sin(a) * 0.72);
    spoke.rotation.x = a;
    spoke.parent = wheel; spoke.isPickable = false;
  }
  // Сухой жёлоб.
  const channel = BABYLON.MeshBuilder.CreateBox("millChannel",
    { width: 6.2, height: 0.15, depth: 1.2 }, scene);
  channel.material = millStoneDark; channel.position.set(-0.6, 0.08, 1.9);
  channel.parent = mill; channel.isPickable = false;

  // Бочки. Ставим в мировых координатах, чтобы взрыв считался без матриц.
  const barrels = [];
  const barrelOffsets = [[1.15, 1.15], [-0.75, 0.95], [0.35, -0.95]];
  for (const [ox, oz] of barrelOffsets) {
    const x = millSpot.x + ox, z = millSpot.z + oz;
    const gy = getHeight(x, z);
    const root = new BABYLON.TransformNode("powderBarrel", scene);
    root.position.set(x, gy, z);
    const body = BABYLON.MeshBuilder.CreateCylinder("barrelBody",
      { diameterTop: 0.52, diameterBottom: 0.62, height: 0.95, tessellation: 10 }, scene);
    body.material = barrelMat; body.position.y = 0.48;
    body.parent = root; body.isPickable = false;
    for (const y of [0.22, 0.74]) {
      const hoop = BABYLON.MeshBuilder.CreateTorus("barrelHoop",
        { diameter: 0.64, thickness: 0.04, tessellation: 10 }, scene);
      hoop.material = hoopMat; hoop.position.y = y; hoop.parent = root;
      hoop.isPickable = false;
    }
    const fuse = BABYLON.MeshBuilder.CreateCylinder("barrelFuseMesh",
      { diameter: 0.025, height: 0.42, tessellation: 5 }, scene);
    fuse.material = fuseMat; fuse.position.set(0.1, 1.05, 0);
    fuse.rotation.z = 0.35; fuse.parent = root; fuse.isPickable = false;
    const spark = BABYLON.MeshBuilder.CreateSphere("barrelSparkMesh",
      { diameter: 0.12, segments: 6 }, scene);
    spark.material = sparkMat; spark.position.set(0.18, 1.26, 0);
    spark.parent = root; spark.isPickable = false; spark.setEnabled(false);
    barrels.push({ x, z, root, spark, live: true, lit: false, fuse: 0 });
  }

  function lightFuse(b, t, silent) {
    if (!b.live || b.lit) return;
    b.lit = true; b.fuse = t;
    b.spark.setEnabled(true);
    if (!silent) { sfx("fuse"); say("Фитиль зажжён. Беги"); }
  }

  function explodeBarrel(b) {
    if (!b.live) return;
    b.live = false; b.lit = false;
    b.root.setEnabled(false);
    sfx("explosion");
    const gy = getHeight(b.x, b.z);
    const pos = new V3(b.x, gy + 0.6, b.z);
    burstAt(scene, pos, getFireTexture(scene), 60);
    // Игроку достаётся, если стоит вплотную. Это и есть риск.
    const pd = Math.hypot(ppos().x - b.x, ppos().z - b.z);
    if (pd < 7) {
      damagePlayer(player, Math.round(48 * (1 - pd / 7)), hud);
      if (!state.millSelfBlast) {
        state.millSelfBlast = true;
        unlock("Подрывник-самоучка");
      }
    }
    // Взрыв бьёт по зверям — можно случайно избавиться от волков.
    for (const an of animals.slice()) {
      if (!an.mesh || an.st.dead) continue;
      const d = Math.hypot(an.mesh.position.x - b.x, an.mesh.position.z - b.z);
      if (d < 7) damageAnimal(scene, an, 6);
    }
    for (let i = 0; i < 2; i++) {
      const lx = b.x + (i ? 0.6 : -0.5), lz = b.z + (i ? 0.4 : -0.35);
      spawnMeat(scene, new V3(lx, getHeight(lx, lz) + 0.1, lz));
    }
    state.millBlasts++;
    // Цепная детонация: соседние бочки вспыхивают с задержкой.
    for (const o of barrels) {
      if (o === b || !o.live || o.lit) continue;
      if (Math.hypot(o.x - b.x, o.z - b.z) < 5) lightFuse(o, 0.55 + Math.random() * 0.3, true);
    }
    state.millWolvesT = 4;
    if (state.millBlasts === 1) say("Бочка рванула. Мясо разлетелось");
    if (state.millBlasts >= 3 && !state.millAll) {
      state.millAll = true;
      spawnMeat(scene, new V3(b.x, getHeight(b.x, b.z) + 0.3, b.z));
      unlock("Пороховой склад");
      say("Все бочки рванули. Склад пуст");
    }
  }

  // ---------- Лесная биржа: мясо в рост и в убыток ----------
  // Вдохновение: капитализм и биржевой индекс. Пень-стойка с доской курсов.
  // E вкладывает мясо; курс случаен. Серии прибылей и убытков дают ачивки,
  // а три убытка подряд зовут волков-кредиторов.
  const exchangeSpot = pickSpot(terrain, 33, 42, 5, [
    { x: shipSpot.x, z: shipSpot.z, r: 16 },
    { x: wellSpot.x, z: wellSpot.z, r: 16 },
    { x: stageSpot.x, z: stageSpot.z, r: 16 },
    { x: treeSpot.x, z: treeSpot.z, r: 16 },
    { x: watchSpot.x, z: watchSpot.z, r: 16 },
    { x: millSpot.x, z: millSpot.z, r: 16 },
    { x: PIT_CENTER.x, z: PIT_CENTER.z, r: 10 },
  ]);
  const exchangeY = getHeight(exchangeSpot.x, exchangeSpot.z);
  const exchange = new BABYLON.TransformNode("forestExchange", scene);
  exchange.position.set(exchangeSpot.x, exchangeY, exchangeSpot.z);
  exchange.rotation.y = Math.atan2(HOUSE_POS.x - exchangeSpot.x, HOUSE_POS.z - exchangeSpot.z);
  const exWood = mat(scene, "exWood", new BABYLON.Color3(0.24, 0.16, 0.09));
  const exBoard = mat(scene, "exBoard", new BABYLON.Color3(0.09, 0.1, 0.08));
  const exGreen = mat(scene, "exGreen", new BABYLON.Color3(0.16, 0.6, 0.2),
    new BABYLON.Color3(0.1, 0.5, 0.12));
  const exRed = mat(scene, "exRed", new BABYLON.Color3(0.65, 0.08, 0.06),
    new BABYLON.Color3(0.5, 0.04, 0.03));
  const exGold = mat(scene, "exGold", new BABYLON.Color3(0.75, 0.55, 0.12),
    new BABYLON.Color3(0.5, 0.32, 0.04));
  const stump = BABYLON.MeshBuilder.CreateCylinder("exStump",
    { diameterTop: 1.15, diameterBottom: 1.35, height: 0.85, tessellation: 12 }, scene);
  stump.material = exWood; stump.position.y = 0.42;
  stump.parent = exchange; stump.isPickable = false;
  for (const x of [-0.75, 0.75]) {
    const post = BABYLON.MeshBuilder.CreateCylinder("exPost",
      { diameter: 0.12, height: 2.1, tessellation: 6 }, scene);
    post.material = exWood; post.position.set(x, 1.05, 0);
    post.parent = exchange; post.isPickable = false;
  }
  const board = BABYLON.MeshBuilder.CreateBox("exBoardMesh",
    { width: 1.75, height: 0.9, depth: 0.12 }, scene);
  board.material = exBoard; board.position.set(0, 1.65, 0);
  board.parent = exchange; board.isPickable = false;
  // Две стрелки курса: зелёная вверх, красная вниз.
  const arrowUp = new BABYLON.TransformNode("exArrowUp", scene);
  arrowUp.position.set(-0.42, 1.65, 0.08); arrowUp.parent = exchange;
  const upShaft = BABYLON.MeshBuilder.CreateBox("exUpShaft",
    { width: 0.1, height: 0.5, depth: 0.05 }, scene);
  upShaft.material = exGreen; upShaft.position.y = -0.08;
  upShaft.parent = arrowUp; upShaft.isPickable = false;
  const upHead = BABYLON.MeshBuilder.CreateCylinder("exUpHead",
    { diameterTop: 0, diameterBottom: 0.3, height: 0.24, tessellation: 3 }, scene);
  upHead.material = exGreen; upHead.position.y = 0.28;
  upHead.parent = arrowUp; upHead.isPickable = false;
  const arrowDown = new BABYLON.TransformNode("exArrowDown", scene);
  arrowDown.position.set(0.42, 1.65, 0.08); arrowDown.parent = exchange;
  arrowDown.rotation.z = Math.PI;
  const downShaft = BABYLON.MeshBuilder.CreateBox("exDownShaft",
    { width: 0.1, height: 0.5, depth: 0.05 }, scene);
  downShaft.material = exRed; downShaft.position.y = -0.08;
  downShaft.parent = arrowDown; downShaft.isPickable = false;
  const downHead = BABYLON.MeshBuilder.CreateCylinder("exDownHead",
    { diameterTop: 0, diameterBottom: 0.3, height: 0.24, tessellation: 3 }, scene);
  downHead.material = exRed; downHead.position.y = 0.28;
  downHead.parent = arrowDown; downHead.isPickable = false;
  // Звонок и журнал сделок.
  const exBell = BABYLON.MeshBuilder.CreateCylinder("exBell",
    { diameterTop: 0.08, diameterBottom: 0.26, height: 0.24, tessellation: 10 }, scene);
  exBell.material = exGold; exBell.position.set(0, 1.0, 0.45);
  exBell.parent = exchange; exBell.isPickable = false;
  const ledger = BABYLON.MeshBuilder.CreateBox("exLedger",
    { width: 0.42, height: 0.08, depth: 0.3 }, scene);
  ledger.material = exGold; ledger.position.set(0.38, 0.88, 0.35);
  ledger.rotation.y = -0.3; ledger.parent = exchange; ledger.isPickable = false;
  // Флажок-тикер на шесте.
  const tickerPole = BABYLON.MeshBuilder.CreateCylinder("exTickerPole",
    { diameter: 0.06, height: 3.2, tessellation: 6 }, scene);
  tickerPole.material = exWood; tickerPole.position.set(-1.1, 1.6, -0.2);
  tickerPole.parent = exchange; tickerPole.isPickable = false;
  const tickerFlag = BABYLON.MeshBuilder.CreatePlane("exTickerFlag",
    { width: 0.9, height: 0.5, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
  tickerFlag.material = exGreen; tickerFlag.position.set(-0.62, 2.95, -0.2);
  tickerFlag.parent = exchange; tickerFlag.isPickable = false;

  // ---------- Пушбольное поле: гигантский мяч и двое ворот ----------
  // Вдохновение: пушбол — игра, где мяч толкают руками и всем телом.
  // Здесь мяч пинают ногой (E), катают по поляне и забивают в одни из двух
  // ворот. Далёкие ворота — риск и награда, свои — автогол и волки.
  const fieldSpot = pickSpot(terrain, 33, 43, 8, [
    { x: shipSpot.x, z: shipSpot.z, r: 16 },
    { x: wellSpot.x, z: wellSpot.z, r: 16 },
    { x: stageSpot.x, z: stageSpot.z, r: 16 },
    { x: treeSpot.x, z: treeSpot.z, r: 16 },
    { x: watchSpot.x, z: watchSpot.z, r: 16 },
    { x: millSpot.x, z: millSpot.z, r: 16 },
    { x: exchangeSpot.x, z: exchangeSpot.z, r: 16 },
    { x: PIT_CENTER.x, z: PIT_CENTER.z, r: 10 },
  ]);
  const fieldY = getHeight(fieldSpot.x, fieldSpot.z);
  const field = new BABYLON.TransformNode("pushballField", scene);
  field.position.set(fieldSpot.x, fieldY, fieldSpot.z);
  field.rotation.y = Math.atan2(HOUSE_POS.x - fieldSpot.x, HOUSE_POS.z - fieldSpot.z);
  const fieldGrass = mat(scene, "fieldGrass", new BABYLON.Color3(0.1, 0.24, 0.08));
  const fieldLine = mat(scene, "fieldLine", new BABYLON.Color3(0.7, 0.72, 0.6));
  const postMat = mat(scene, "fieldPost", new BABYLON.Color3(0.66, 0.62, 0.42));
  const netMat = mat(scene, "fieldNet", new BABYLON.Color3(0.5, 0.5, 0.44), null, 0.5);
  netMat.backFaceCulling = false;

  // Утоптанная площадка и центральная линия.
  const pitch = BABYLON.MeshBuilder.CreateCylinder("pushPitch",
    { diameter: 15, height: 0.08, tessellation: 24 }, scene);
  pitch.material = fieldGrass; pitch.position.y = 0.04;
  pitch.parent = field; pitch.isPickable = false;
  const centerLine = BABYLON.MeshBuilder.CreateBox("pushCenterLine",
    { width: 0.16, height: 0.1, depth: 10.2 }, scene);
  centerLine.material = fieldLine; centerLine.position.y = 0.08;
  centerLine.parent = field; centerLine.isPickable = false;
  const centerCircle = BABYLON.MeshBuilder.CreateTorus("pushCenterCircle",
    { diameter: 2.4, thickness: 0.09, tessellation: 24 }, scene);
  centerCircle.material = fieldLine; centerCircle.position.y = 0.08;
  centerCircle.parent = field; centerCircle.isPickable = false;

  // Ворота: два столба, перекладина и сетка. Ставим в мировых координатах.
  function makeGoal(name, x, z, face, colorMat, scale) {
    const g = new BABYLON.TransformNode("pushGoal_" + name, scene);
    const gy = getHeight(x, z);
    g.position.set(x, gy, z);
    g.rotation.y = face;
    const w = 2.6 * scale, h = 1.9 * scale;
    for (const dx of [-w / 2, w / 2]) {
      const post = BABYLON.MeshBuilder.CreateCylinder("pushGoalPost",
        { diameter: 0.16, height: h, tessellation: 8 }, scene);
      post.material = colorMat; post.position.set(dx, h / 2, 0);
      post.parent = g; post.isPickable = false;
    }
    const bar = BABYLON.MeshBuilder.CreateCylinder("pushGoalBar",
      { diameter: 0.16, height: w, tessellation: 8 }, scene);
    bar.material = colorMat; bar.position.y = h;
    bar.rotation.z = Math.PI / 2; bar.parent = g; bar.isPickable = false;
    const net = BABYLON.MeshBuilder.CreatePlane("pushGoalNet",
      { width: w, height: h, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
    net.material = netMat; net.position.set(0, h / 2, -0.2);
    net.parent = g; net.isPickable = false;
    return g;
  }
  // Свои ворота ближе к дому, далёкие — напротив. Цвета разные.
  const goalDir = Math.atan2(HOUSE_POS.x - fieldSpot.x, HOUSE_POS.z - fieldSpot.z);
  const nearX = fieldSpot.x + Math.sin(goalDir) * -6.5;
  const nearZ = fieldSpot.z + Math.cos(goalDir) * -6.5;
  const farX = fieldSpot.x + Math.sin(goalDir) * 6.5;
  const farZ = fieldSpot.z + Math.cos(goalDir) * 6.5;
  const ownGoal = makeGoal("own", nearX, nearZ, goalDir + Math.PI, postMat, 1);
  const farGoal = makeGoal("far", farX, farZ, goalDir, postMat, 1.15);

  // Гигантский мяч: полосатая кожа. Хитбокс = сам меш.
  const ballMesh = BABYLON.MeshBuilder.CreateSphere("pushBall",
    { diameter: 1.5, segments: 12 }, scene);
  ballMesh.material = mat(scene, "pushBallMat", new BABYLON.Color3(0.72, 0.55, 0.2),
    new BABYLON.Color3(0.08, 0.06, 0.02));
  ballMesh.isPickable = false;
  const ballBand = BABYLON.MeshBuilder.CreateTorus("pushBallBand",
    { diameter: 1.5, thickness: 0.1, tessellation: 24 }, scene);
  ballBand.material = mat(scene, "pushBallBandMat", new BABYLON.Color3(0.24, 0.12, 0.06));
  ballBand.parent = ballMesh;
  const ballBand2 = BABYLON.MeshBuilder.CreateTorus("pushBallBand2",
    { diameter: 1.5, thickness: 0.1, tessellation: 24 }, scene);
  ballBand2.material = ballBand.material;
  ballBand2.rotation.x = Math.PI / 2; ballBand2.parent = ballMesh;
  const ballStart = new V3(fieldSpot.x, getHeight(fieldSpot.x, fieldSpot.z) + 0.78, fieldSpot.z);
  ballMesh.position.copyFrom(ballStart);

  // ---------- Общие помощники ----------
  const ppos = () => player.mesh.position;
  const dist2 = (x, z) => {
    const dx = ppos().x - x, dz = ppos().z - z;
    return dx * dx + dz * dz;
  };
  const nearShip = () => dist2(shipSpot.x, shipSpot.z) < 14 * 14;
  const nearChest = () => dist2(shipSpot.x, shipSpot.z) < 2.9 * 2.9;
  const nearWell = () => dist2(wellSpot.x, wellSpot.z) < 3.0 * 3.0;
  const nearStage = () => dist2(stageSpot.x, stageSpot.z) < 3.6 * 3.6;
  const nearTree = () => dist2(treeSpot.x, treeSpot.z) < 4.5 * 4.5;
  const nearWatch = () => dist2(watchSpot.x, watchSpot.z) < 3.4 * 3.4;
  const nearMill = () => dist2(millSpot.x, millSpot.z) < 5.5 * 5.5;
  const nearExchange = () => dist2(exchangeSpot.x, exchangeSpot.z) < 3.0 * 3.0;
  const nearField = () => dist2(fieldSpot.x, fieldSpot.z) < 9 * 9;
  const nearBall = () => {
    const bp = ballMesh.position;
    return Math.hypot(ppos().x - bp.x, ppos().z - bp.z) < 2.4;
  };
  function nearestBarrel() {
    let best = null, bd = 2.6 * 2.6;
    for (const b of barrels) {
      if (!b.live || b.lit) continue;
      const d = dist2(b.x, b.z);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  function unlock(name) {
    if (onAchievement) onAchievement(name);
  }
  function say(msg) { if (toast) toast(t(msg)); }
  // Свет участвует в шейдерах всей сцены: далёкие фонари выключаем, как в main.
  function lightOn(light, on) {
    if (light.isEnabled() !== on) light.setEnabled(on);
  }

  // ---------- Реликвия: показать тайники ценой шума ----------
  function scanRelic() {
    state.relicScans++;
    sfx("relic");
    const targets = [
      [state.shipFound, shipSpot.x, shipSpot.z, 1, 0.65, 0.2],
      [state.wellFound, wellSpot.x, wellSpot.z, 0.2, 1, 0.4],
      [state.stageFound, stageSpot.x, stageSpot.z, 1, 0.15, 0.5],
      [state.treeFound, treeSpot.x, treeSpot.z, 0.9, 0.6, 0.1],
    ].filter((t) => !t[0]);
    for (const t of targets) spawnBeam(t[1], t[2], t[3], t[4], t[5]);
    // Шум и свет: волки приходят с задержкой, чтобы игрок успел решить.
    state.scanWolvesLeft += 2;
    if (state.scanWolvesT <= 0) state.scanWolvesT = 7;
    if (state.relicScans === 1) {
      unlock("Реликвия");
      say(targets.length
        ? "Реликвия показала тайники. Свет заметили волки"
        : "Реликвия ищет то, чего уже нет");
    } else if (state.relicScans >= 3 && !state.paranoia) {
      state.paranoia = true;
      unlock("Паранойя");
      say("Третий раз. Волки уже знают, где вышка");
    } else {
      say("Свет снова ушёл в лес");
    }
  }

  // После выхода из-под земли: отметить все ещё не найденные места, чтобы
  // у свободного исследования была понятная цель. Это те же столбы, что
  // показывает бинокль, только живут дольше.
  function revealAll(life = 120) {
    const targets = [
      [state.shipFound, shipSpot.x, shipSpot.z, 1, 0.65, 0.2],
      [state.wellFound, wellSpot.x, wellSpot.z, 0.2, 1, 0.4],
      [state.stageFound, stageSpot.x, stageSpot.z, 1, 0.15, 0.5],
      [state.treeFound, treeSpot.x, treeSpot.z, 0.9, 0.6, 0.1],
      [state.watchFound, watchSpot.x, watchSpot.z, 0.4, 0.9, 1],
      [state.millFound, millSpot.x, millSpot.z, 0.3, 0.3, 0.9],
      [state.exchangeFound, exchangeSpot.x, exchangeSpot.z, 0.9, 0.8, 0.1],
      [state.fieldFound, fieldSpot.x, fieldSpot.z, 0.4, 0.9, 0.4],
    ].filter((t) => !t[0]);
    for (const t of targets) spawnBeam(t[1], t[2], t[3], t[4], t[5], life);
    return targets.length;
  }

  // ---------- Биржа: вложить мясо и узнать курс ----------
  function trade() {
    if (player.st.meat <= 0) {
      say("Бирже нужно мясо. Хотя бы одно");
      return;
    }
    sfx("coin");
    player.st.meat -= 1;
    state.trades++;
    state.tradeAnim = 0.001;
    const roll = Math.random();
    let payout;
    if (roll < 0.4) payout = 0;
    else if (roll < 0.75) payout = 1;
    else if (roll < 0.95) payout = 2;
    else payout = 3;
    player.st.meat += payout;
    hud();
    if (payout === 0) {
      state.lossStreak++;
      state.profitStreak = 0;
      say("Курс упал. Мясо сгорело");
    } else if (payout > 1) {
      state.profitStreak++;
      state.lossStreak = 0;
      say(`Курс вырос: +${payout} мяса`);
    } else {
      state.profitStreak = 0;
      state.lossStreak = 0;
      say("Курс не изменился");
    }
    if (payout === 3 && !state.bull) {
      state.bull = true;
      unlock("Бык");
    }
    if (state.profitStreak >= 3 && !state.tycoon) {
      state.tycoon = true;
      player.st.meat += 2;
      hud();
      unlock("Лесной магнат");
      say("Три роста подряд. Биржа выдала премию");
    }
    if (state.lossStreak >= 3 && !state.ruin) {
      state.ruin = true;
      unlock("Разорение");
      say("Три падения подряд. Волки-кредиторы уже рядом");
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const x = exchangeSpot.x + Math.cos(a) * 4;
        const z = exchangeSpot.z + Math.sin(a) * 4;
        spawnAnimal(scene, "wolf", new V3(x, getHeight(x, z) + 0.5, z));
      }
    }
  }

  // ---------- Пушбол: пнуть мяч, забить в ворота ----------
  function kickBall() {
    if (state.kickCd > 0) return;
    const bp = ballMesh.position;
    const dx = bp.x - ppos().x, dz = bp.z - ppos().z;
    const d = Math.hypot(dx, dz);
    if (d > 2.4 || d < 0.01) { say("Мяч далеко. Подойди ближе"); return; }
    state.kickCd = 0.5;
    state.kicks++;
    // Направление удара: от игрока к мячу, с силой, зависящей от дистанции.
    const power = 9 + Math.min(4, d * 1.5);
    state.ballVel = new V3(dx / d * power, 2.6, dz / d * power);
    ballMesh.position.y += 0.05;
    hud();
    if (!state.pushFirst) {
      state.pushFirst = true;
      say("Мяч пошёл. Ворота напротив и позади");
    }
  }

  function resetBall() {
    ballMesh.position.copyFrom(ballStart);
    state.ballVel = null;
  }

  // Мяч катится по земле с трением, отскакивает от неё и бьёт зверей.
  function updateBall(dt) {
    if (state.kickCd > 0) state.kickCd -= dt;
    if (state.goalCd > 0) state.goalCd -= dt;
    const v = state.ballVel;
    if (!v) {
      // Мяч лежит: медленно возвращаем его на высоту земли, если скатился.
      const g = getHeight(ballMesh.position.x, ballMesh.position.z) + 0.75;
      ballMesh.position.y += (g - ballMesh.position.y) * Math.min(1, dt * 6);
      return;
    }
    // Гравитация и трение.
    v.y -= 14 * dt;
    const fr = Math.pow(0.12, dt);
    v.x *= fr; v.z *= fr;
    ballMesh.position.x += v.x * dt;
    ballMesh.position.z += v.z * dt;
    ballMesh.position.y += v.y * dt;
    ballMesh.rotation.x += v.z * dt * 1.2;
    ballMesh.rotation.z -= v.x * dt * 1.2;
    const g = getHeight(ballMesh.position.x, ballMesh.position.z) + 0.75;
    if (ballMesh.position.y <= g) {
      ballMesh.position.y = g;
      v.y = Math.abs(v.y) * 0.35;
      if (Math.abs(v.y) < 0.6) v.y = 0;
      // Мяч сбивает зверей на пути.
      for (const an of animals) {
        if (!an.mesh || an.st.dead) continue;
        const d = Math.hypot(an.mesh.position.x - ballMesh.position.x,
          an.mesh.position.z - ballMesh.position.z);
        if (d < 1.5) {
          damageAnimal(scene, an, 2);
          state.ballWolvesT = Math.max(state.ballWolvesT, 3);
        }
      }
    }
    // Голы: мяч пересёк линию ворот.
    if (state.goalCd <= 0) {
      const farD = Math.hypot(ballMesh.position.x - farX, ballMesh.position.z - farZ);
      const ownD = Math.hypot(ballMesh.position.x - nearX, ballMesh.position.z - nearZ);
      if (farD < 2.2) { scoreGoal(false); resetBall(); return; }
      if (ownD < 2.2) { scoreGoal(true); resetBall(); return; }
    }
    // Остановка.
    if (Math.abs(v.x) < 0.15 && Math.abs(v.z) < 0.15 && v.y === 0) state.ballVel = null;
  }

  function scoreGoal(own) {
    state.goalCd = 2;
    if (own) {
      state.autoGoals++;
      state.ballWolvesT = 0;
      sfx("gate");
      if (!state.autoGoal) {
        state.autoGoal = true;
        unlock("Автогол");
        say("В свои ворота. Волки смеются из кустов");
      }
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const x = fieldSpot.x + Math.cos(a) * 5;
        const z = fieldSpot.z + Math.sin(a) * 5;
        spawnAnimal(scene, "wolf", new V3(x, getHeight(x, z) + 0.5, z));
      }
      return;
    }
    state.goals++;
    player.st.meat += 1;
    sfx("goal");
    hud();
    if (state.goals === 1) say("Гол в далёкие ворота. +1 мясо");
    if (state.goals >= 3 && !state.hatTrick) {
      state.hatTrick = true;
      player.st.meat += 2;
      hud();
      unlock("Хет-трик");
      say("Три гола. Лес аплодирует");
    }
  }

  // ---------- Лесная сцена: волны «звука», волки и ачивки ----------
  function spawnRing() {
    const m = BABYLON.MeshBuilder.CreateTorus("stageRing",
      { diameter: 1, thickness: 0.055, tessellation: 20 }, scene);
    m.material = ringMat;
    m.position.copyFrom(stageOrbPos);
    m.position.y += 0.15;
    m.isPickable = false;
    rings.push({ m, age: 0 });
  }
  function startGig() {
    if (state.gigOn) { stopGig(false); return; }
    state.gigOn = true; state.gigT = 0;
    state.gigSpawned = false; state.gigs++;
    say(state.gigs >= 3 ? "Третий концерт. Лес уже привык" : "Лесная сцена ожила");
  }
  function stopGig(finished) {
    if (!state.gigOn) return;
    state.gigOn = false; state.gigT = 0;
    stageLightL.intensity = 0; stageLightR.intensity = 0;
    if (finished) {
      unlock("Хедлайнер");
      say("Сцена смолкла. Фанаты разошлись");
    } else {
      if (!state.silence) { state.silence = true; unlock("Тишина"); }
      say("Вы выдернули шнур");
    }
  }

  // ---------- Груз с неба: периодическое событие с риском ----------
  let crate = null;
  function dropCrate() {
    if (crate) return;
    let x = ppos().x, z = ppos().z + 14, g = getHeight(x, z);
    // Не роняем груз в дом или яму: 8 попыток, иначе — перед игроком.
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 12 + Math.random() * 7;
      const nx = ppos().x + Math.cos(a) * r;
      const nz = ppos().z + Math.sin(a) * r;
      if (Math.hypot(nx - HOUSE_POS.x, nz - HOUSE_POS.z) < 6) continue;
      if (Math.hypot(nx - PIT_CENTER.x, nz - PIT_CENTER.z) < 6) continue;
      x = nx; z = nz; g = getHeight(x, z);
      break;
    }
    const box = BABYLON.MeshBuilder.CreateBox("supplyCrate",
      { width: 0.7, height: 0.7, depth: 0.7 }, scene);
    box.material = mat(scene, "supplyCrateMat", new BABYLON.Color3(0.3, 0.2, 0.1));
    box.position.set(x, g + 13, z);
    box.isPickable = false;
    const band = BABYLON.MeshBuilder.CreateBox("supplyBand",
      { width: 0.74, height: 0.12, depth: 0.74 }, scene);
    band.material = mat(scene, "supplyBandMat", new BABYLON.Color3(0.1, 0.5, 0.15),
      new BABYLON.Color3(0.15, 0.85, 0.2));
    band.parent = box; band.isPickable = false;
    const beam = BABYLON.MeshBuilder.CreateCylinder("supplyBeam",
      { diameter: 0.55, height: 9, tessellation: 10 }, scene);
    beam.material = mat(scene, "supplyBeamMat", new BABYLON.Color3(0.1, 0.5, 0.2),
      new BABYLON.Color3(0.15, 0.9, 0.25), 0.14);
    beam.position.set(x, g + 4.5, z);
    beam.isPickable = false;
    const glow = new BABYLON.PointLight("supplyGlow", new V3(x, g + 1, z), scene);
    glow.diffuse = new BABYLON.Color3(0.2, 1, 0.35);
    glow.intensity = 1.1; glow.range = 7;
    crate = { box, band, beam, glow, x, z, g, vy: 0, landed: false, age: 0 };
    say("Сигнальный груз падает где-то рядом");
  }

  function popCrate() {
    if (!crate) return;
    const c = crate; crate = null;
    c.box.dispose(); c.band.dispose(); c.beam.dispose(); c.glow.dispose();
    player.st.meat += 1; hud();
    state.crateFound = true;
    unlock("Первая поставка");
    say("В грузе было мясо. Шум привлёк лису");
    // Награда не бесплатная: на запах приходит хищник.
    const a = Math.random() * Math.PI * 2;
    spawnAnimal(scene, "fox",
      new V3(c.x + Math.cos(a) * 2.5, getHeight(c.x + Math.cos(a) * 2.5, c.z + Math.sin(a) * 2.5) + 0.5, c.z + Math.sin(a) * 2.5));
  }

  function updateCrate(dt) {
    if (!crate) return;
    const c = crate;
    c.age += dt;
    if (!c.landed) {
      c.vy -= 11 * dt;
      c.box.position.y += c.vy * dt;
      c.box.rotation.x += dt * 1.4;
      c.box.rotation.z += dt * 0.9;
      if (c.box.position.y <= c.g + 0.42) {
        c.box.position.y = c.g + 0.42;
        c.box.rotation.x = 0; c.box.rotation.z = 0;
        c.landed = true; c.age = 0;
      }
    } else if (dist2(c.x, c.z) < 1.8 * 1.8) {
      popCrate();
      return;
    }
    const pulse = 0.8 + 0.25 * Math.sin(performance.now() * 0.008);
    c.glow.intensity = 1.1 * pulse;
    c.beam.scaling.y = pulse;
    if (c.landed && c.age > 24) {
      // Не собрали — груз тихо ржавеет и исчезает, без лишнего текста.
      c.box.dispose(); c.band.dispose(); c.beam.dispose(); c.glow.dispose();
      crate = null;
    }
  }

  // ---------- Взаимодействие E ----------
  function interact() {
    if (nearChest() && !state.chestOpen) {
      if (!state.hasKey) {
        say("Сундук заперт. Колодец просит три мяса");
        return true;
      }
      state.chestOpen = true;
      state.chestAnim = 0.001;
      player.st.meat += 3;
      player.st.hp = Math.min(100, player.st.hp + 40);
      hud();
      unlock("Капитан");
      say("Сундук открыт: три мяса и глоток сил");
      return true;
    }
    if (nearWell()) {
      if (player.st.meat <= 0) {
        say("Колодцу нужно мясо. Одного хватит");
        return true;
      }
      player.st.meat -= 1; hud();
      state.tosses++;
      state.tossAnim = 0.001;
      if (state.tosses === 1) {
        player.st.hp = Math.min(100, player.st.hp + 25);
        hud();
        say("Колодец вернул силы");
      } else if (state.tosses === 2) {
        const a = Math.random() * Math.PI * 2;
        spawnAnimal(scene, "fox", new V3(wellSpot.x + Math.cos(a) * 2.2,
          getHeight(wellSpot.x + Math.cos(a) * 2.2, wellSpot.z + Math.sin(a) * 2.2) + 0.5,
          wellSpot.z + Math.sin(a) * 2.2));
        say("Из колодца выбралась лиса");
      } else if (state.tosses === 3) {
        state.hasKey = true;
        unlock("Колодец желаний");
        say("Колодец отдал ржавый ключ. Он подойдёт к кораблю");
      } else {
        // Крайний случай: жадность. Мир отвечает, а не молчит.
        const n = state.tosses >= 5 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          spawnAnimal(scene, "wolf", new V3(wellSpot.x + Math.cos(a) * 3,
            getHeight(wellSpot.x + Math.cos(a) * 3, wellSpot.z + Math.sin(a) * 3) + 0.5,
            wellSpot.z + Math.sin(a) * 3));
        }
        if (state.tosses >= 5 && !state.greed) {
          state.greed = true;
          unlock("Жадность");
          say("Колодец обиделся: стая волков уже рядом");
        } else say("Колодец заворчал. Из глубины идёт рычание");
      }
      return true;
    }
    if (nearStage()) { startGig(); return true; }
    if (nearWatch()) { scanRelic(); return true; }
    const barrel = nearestBarrel();
    if (barrel) { lightFuse(barrel, 2.5, false); return true; }
    if (nearExchange()) { trade(); return true; }
    if (nearField() && nearBall()) { kickBall(); return true; }
    return false;
  }

  function hint() {
    if (nearChest()) {
      if (state.chestOpen) return "";
      return state.hasKey ? "E — открыть сундук ключом" : "E — сундук заперт (нужен ключ)";
    }
    if (nearWell()) return player.st.meat > 0 ? "E — бросить мясо в колодец" : "E — колодцу нужно мясо";
    if (nearStage()) return state.gigOn ? "E — выдернуть шнур" : "E — включить лесную сцену";
    if (nearTree()) {
      if (state.birdKilled && state.nestKilled) return "";
      return "ЛКМ — дятел или гнездо";
    }
    if (nearWatch()) return "E — посмотреть в реликвию";
    if (nearMill()) {
      if (barrels.some((b) => b.lit)) return "Беги от бочек";
      if (nearestBarrel()) return "E — поджечь фитиль";
      return "";
    }
    if (nearExchange()) return player.st.meat > 0 ? "E — вложить мясо в биржу" : "E — бирже нужно мясо";
    if (nearField()) {
      if (nearBall()) return "E — пнуть мяч";
      return "Подойди к мячу";
    }
    return "";
  }

  function update(dt, blocked) {
    // В шахте/подземелье поверхностные локации не должны ни жить, ни светить:
    // иначе их источники остаются в шейдерах и упираются в лимит юниформ-буферов.
    if (blocked) {
      if (crate) {
        crate.box.dispose(); crate.band.dispose(); crate.beam.dispose(); crate.glow.dispose();
        crate = null;
      }
      state.dropT = Math.max(state.dropT, 6);
      lightOn(lanternLight, false);
      lightOn(chestGlow, false);
      lightOn(wellGlow, false);
      lightOn(stageLightL, false);
      lightOn(stageLightR, false);
      return;
    }
    // Анимации.
    if (state.tossAnim > 0) {
      state.tossAnim += dt;
      const k = Math.min(1, state.tossAnim / 1.2);
      bucket.position.y = 0.85 - Math.sin(k * Math.PI) * 0.45;
      rope.scaling.y = 1 - Math.sin(k * Math.PI) * 0.3;
      if (k >= 1) { state.tossAnim = 0; bucket.position.y = 0.85; rope.scaling.y = 1; }
    }
    if (state.chestAnim > 0) {
      state.chestAnim += dt;
      const k = Math.min(1, state.chestAnim / 0.7);
      lidPivot.rotation.x = -1.35 * k;
      chestGlow.intensity = 0.7 + k * 1.8;
      if (k >= 1) state.chestAnim = 0;
    }
    const pulse = 0.75 + 0.25 * Math.sin(performance.now() * 0.004);
    wellGlow.intensity = 0.55 + 0.35 * pulse;
    wellOrb.position.y = 1.1 + 0.06 * Math.sin(performance.now() * 0.002);
    lanternLight.intensity = 1.1 + 0.4 * pulse;
    flag.rotation.y = 0.3 + 0.22 * Math.sin(performance.now() * 0.0018);
    lightOn(lanternLight, dist2(shipSpot.x, shipSpot.z) < 42 * 42);
    lightOn(chestGlow, dist2(shipSpot.x, shipSpot.z) < 24 * 24);
    lightOn(wellGlow, dist2(wellSpot.x, wellSpot.z) < 32 * 32);
    lightOn(stageLightL, state.gigOn && dist2(stageSpot.x, stageSpot.z) < 45 * 45);
    lightOn(stageLightR, state.gigOn && dist2(stageSpot.x, stageSpot.z) < 45 * 45);

    // Кольца «звука» и мигание сценических лампочек.
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.age += dt;
      const s = 1 + r.age * 9;
      r.m.scaling.set(s, 1, s);
      r.m.visibility = Math.max(0, 1 - r.age / 1.5);
      if (r.age >= 1.5) { r.m.dispose(); rings.splice(i, 1); }
    }
    if (state.gigOn) {
      const flash = 1.5 + 1.0 * Math.sin(performance.now() * 0.022);
      stageLightL.intensity = flash;
      stageLightR.intensity = 1.5 + 1.0 * Math.sin(performance.now() * 0.019 + 2);
      ampGlow.scaling.x = 1 + 0.3 * Math.sin(performance.now() * 0.03);
    } else {
      stageLightL.intensity = 0; stageLightR.intensity = 0;
      ampGlow.scaling.x = 1;
    }

    // Открытия локаций: видим издалека и подходим — тост + ачивка.
    if (!state.shipFound && nearShip()) {
      state.shipFound = true;
      unlock("Лесной корабль");
      say("Лесной корабль. На палубе что-то блестит");
    }
    if (!state.wellFound && dist2(wellSpot.x, wellSpot.z) < 12 * 12) {
      state.wellFound = true;
      unlock("Найти колодец");
      say("Колодец желаний. Он ждёт подношения");
    }
    if (!state.stageFound && dist2(stageSpot.x, stageSpot.z) < 14 * 14) {
      state.stageFound = true;
      unlock("Лесная сцена");
      say("Лесная сцена. Усилитель всё ещё включён в розетку");
    }

    // Дятел долбит ствол, гнездо тихо покачивается.
    if (!birdAn.st.dead) {
      state.peckT += dt;
      const peck = Math.max(0, Math.sin(state.peckT * 9));
      birdBody.position.y = birdBaseY + 0.05 * Math.sin(state.peckT * 3);
      birdBody.rotation.x = -0.12 - peck * 0.18;
      birdBody.rotation.y = 0.35 * Math.sin(state.peckT * 1.1);
    }
    if (!nestAn.st.dead) nestMesh.scaling.y = 0.62 + 0.02 * Math.sin(performance.now() * 0.005);

    if (!state.treeFound && dist2(treeSpot.x, treeSpot.z) < 13 * 13) {
      state.treeFound = true;
      unlock("Старое дупло");
      say("Старое дупло. Дятел и гнездо на ветке");
    }
    // Крайние случаи: дятел — безопасная добыча, гнездо — много мяса и волки.
    if (!state.birdKilled && birdAn.st.dead) {
      state.birdKilled = true;
      spawnMeat(scene, new V3(treeSpot.x + 0.5, getHeight(treeSpot.x + 0.5, treeSpot.z + 0.4) + 0.1,
        treeSpot.z + 0.4));
      unlock("Дятел-разведчик");
      say("Дятел упал. У ствола осталось мясо");
    }
    if (!state.nestKilled && nestAn.st.dead) {
      state.nestKilled = true;
      for (let i = 0; i < 3; i++) {
        const x = treeSpot.x + 1.4 + Math.cos(i * 2.1) * 0.6;
        const z = treeSpot.z + 0.3 + Math.sin(i * 2.1) * 0.6;
        spawnMeat(scene, new V3(x, getHeight(x, z) + 0.1, z));
      }
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const x = treeSpot.x + Math.cos(a) * 3.5;
        const z = treeSpot.z + Math.sin(a) * 3.5;
        spawnAnimal(scene, "wolf", new V3(x, getHeight(x, z) + 0.5, z));
      }
      unlock("Разоритель гнёзд");
      say("Гнездо разорено. Волки услышали шум");
    }

    // Реликвия: бинокль медленно осматривает лес, столбы света тают.
    scopePivot.rotation.y = 0.6 * Math.sin(performance.now() * 0.0006);
    scopePivot.rotation.x = -0.04 + 0.03 * Math.sin(performance.now() * 0.0009);
    for (let i = revealBeams.length - 1; i >= 0; i--) {
      const b = revealBeams[i];
      b.age += dt;
      const life = b.life || 14;
      b.m.visibility = Math.max(0, 1 - b.age / life);
      if (b.age >= life) { b.m.dispose(); revealBeams.splice(i, 1); }
    }
    if (!state.watchFound && dist2(watchSpot.x, watchSpot.z) < 14 * 14) {
      state.watchFound = true;
      unlock("Наблюдательный пункт");
      say("Наблюдательный пункт. Бинокль ещё работает");
    }
    if (state.scanWolvesT > 0) {
      state.scanWolvesT -= dt;
      if (state.scanWolvesT <= 0) {
        const n = state.scanWolvesLeft;
        state.scanWolvesLeft = 0;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const x = watchSpot.x + Math.cos(a) * 4;
          const z = watchSpot.z + Math.sin(a) * 4;
          spawnAnimal(scene, "wolf", new V3(x, getHeight(x, z) + 0.5, z));
        }
        say("Свет привёл волков");
      }
    }
    // Разбитая лампа: аварийный сигнал виден всему лесу.
    if (!state.lampShot && lampAn.st.dead) {
      state.lampShot = true;
      const targets = [
        [state.shipFound, shipSpot.x, shipSpot.z, 1, 0.65, 0.2],
        [state.wellFound, wellSpot.x, wellSpot.z, 0.2, 1, 0.4],
        [state.stageFound, stageSpot.x, stageSpot.z, 1, 0.15, 0.5],
        [state.treeFound, treeSpot.x, treeSpot.z, 0.9, 0.6, 0.1],
        [state.millFound, millSpot.x, millSpot.z, 0.3, 0.3, 0.9],
        [state.exchangeFound, exchangeSpot.x, exchangeSpot.z, 0.9, 0.8, 0.1],
        [state.fieldFound, fieldSpot.x, fieldSpot.z, 0.4, 0.9, 0.4],
      ].filter((t) => !t[0]);
      for (const t of targets) spawnBeam(t[1], t[2], t[3], t[4], t[5]);
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        const x = watchSpot.x + Math.cos(a) * 5;
        const z = watchSpot.z + Math.sin(a) * 5;
        spawnAnimal(scene, "wolf", new V3(x, getHeight(x, z) + 0.5, z));
      }
      unlock("Аварийный сигнал");
      say("Лампа разбита. Сигнал ушёл по всему лесу");
    }

    // Пороховая мельница: колесо, фитили и волки на шум.
    wheel.rotation.x += dt * 0.5;
    if (!state.millFound && dist2(millSpot.x, millSpot.z) < 14 * 14) {
      state.millFound = true;
      unlock("Пороховая мельница");
      say("Пороховая мельница. Бочки всё ещё полные");
    }
    for (const b of barrels) {
      if (!b.live || !b.lit) continue;
      b.fuse -= dt;
      const blink = 0.6 + 0.4 * Math.sin(performance.now() * 0.03);
      b.spark.scaling.setAll(blink);
      if (b.fuse <= 0) explodeBarrel(b);
    }
    if (state.millWolvesT > 0) {
      state.millWolvesT -= dt;
      if (state.millWolvesT <= 0) {
        for (let i = 0; i < 2; i++) {
          const a = Math.random() * Math.PI * 2;
          const x = millSpot.x + Math.cos(a) * 5;
          const z = millSpot.z + Math.sin(a) * 5;
          spawnAnimal(scene, "wolf", new V3(x, getHeight(x, z) + 0.5, z));
        }
        say("Взрыв услышали волки");
      }
    }

    // Биржа: флажок-тикер и блеск стрелок после сделки.
    tickerFlag.rotation.y = 0.4 + 0.25 * Math.sin(performance.now() * 0.0021);
    if (state.tradeAnim > 0) {
      state.tradeAnim += dt;
      const k = Math.max(0, 1 - state.tradeAnim / 0.8);
      arrowUp.position.y = 1.65 + 0.12 * k * Math.sin(state.tradeAnim * 20);
      arrowDown.position.y = 1.65 - 0.12 * k * Math.sin(state.tradeAnim * 20);
      exBell.rotation.z = 0.3 * k * Math.sin(state.tradeAnim * 25);
      if (state.tradeAnim > 0.8) { state.tradeAnim = 0; arrowUp.position.y = 1.65; arrowDown.position.y = 1.65; exBell.rotation.z = 0; }
    }
    if (!state.exchangeFound && dist2(exchangeSpot.x, exchangeSpot.z) < 14 * 14) {
      state.exchangeFound = true;
      unlock("Лесная биржа");
      say("Лесная биржа. Мясо можно вложить в рост");
    }

    // Пушбол: мяч катится, ворота ждут; поле видно издалека.
    updateBall(dt);
    if (!state.fieldFound && dist2(fieldSpot.x, fieldSpot.z) < 16 * 16) {
      state.fieldFound = true;
      unlock("Пушбольное поле");
      say("Пушбольное поле. Мяч ждёт удара");
    }
    if (state.ballWolvesT > 0) {
      state.ballWolvesT -= dt;
      if (state.ballWolvesT <= 0) {
        for (let i = 0; i < 2; i++) {
          const a = Math.random() * Math.PI * 2;
          const x = fieldSpot.x + Math.cos(a) * 6;
          const z = fieldSpot.z + Math.sin(a) * 6;
          spawnAnimal(scene, "wolf", new V3(x, getHeight(x, z) + 0.5, z));
        }
        say("Шум игры привёл волков");
      }
    }

    // Концерт: 18 секунд шума. На 8-й секунде «фанаты» выходят из кустов.
    if (state.gigOn) {
      state.gigT += dt;
      if (state.gigT > 0.45 && Math.floor(state.gigT / 0.7) !== Math.floor((state.gigT - dt) / 0.7)) {
        spawnRing();
      }
      if (!state.gigSpawned && state.gigT >= 8) {
        state.gigSpawned = true;
        const n = Math.min(3, state.gigs);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const x = stageSpot.x + Math.cos(a) * 3.2;
          const z = stageSpot.z + Math.sin(a) * 3.2;
          spawnAnimal(scene, "wolf", new V3(x, getHeight(x, z) + 0.5, z));
        }
        say("Из кустов вышли фанаты. Волки");
      }
      if (state.gigT >= 18) stopGig(true);
    }

    updateCrate(dt);
    // Периодическое событие: не чаще ~15–22 с. Даже если игрок занят сюжетом,
    // в лесу что-то происходит и можно свернуть с пути.
    state.dropT -= dt;
    if (state.dropT <= 0) {
      state.dropT = 12 + Math.random() * 6;
      if (!crate) dropCrate();
    }
  }

  return {
    state,
    interact,
    hint,
    update,
    revealAll,
    shipSpot, wellSpot, stageSpot, treeSpot, watchSpot, millSpot, exchangeSpot,
    fieldSpot, ballMesh, nearX, nearZ, farX, farZ,
    birdAn, nestAn, lampAn, revealBeams, barrels,
    get foundCount() {
      return (state.shipFound ? 1 : 0) + (state.wellFound ? 1 : 0)
        + (state.stageFound ? 1 : 0) + (state.treeFound ? 1 : 0)
        + (state.watchFound ? 1 : 0) + (state.millFound ? 1 : 0)
        + (state.exchangeFound ? 1 : 0) + (state.fieldFound ? 1 : 0);
    },
    get hasKey() { return state.hasKey; },
  };
}
