// Точка входа: связывает террейн/дом/игрока/лук/мобов/камеры/яму/HUD.
// Управление: WASD+мышь (pointer lock), Space, ЛКМ — лук, E — дверь/камеры/монитор, Esc — пауза/выход.
import * as BABYLON from "@babylonjs/core";
import "@babylonjs/loaders";
import { initTerrain, updateTerrain, cullTerrainChunks, pushOutOfTrees, updateInfected, CHUNK_WORLD } from "./terrain.js";
import { buildHouse, updateDoor, buildPit, breakGlass,
  buildCampfire, updateCampfire, campfireInteract, COOK_TIME, HOUSE } from "./world.js";
import { createPlayer, updatePlayer, damagePlayer, createBow, updateBow, shootArrow,
  updateArrows, arrows, spawnMeat, updateMeats, spawnAnimal, updateAnimals, animals,
  pickKind, createCamManager, registerCamera, removeCamera, meats, damageAnimal,
  updateResins, resins, getFireTexture, burstAt, sparksAt, hitPuffAt } from "./entities.js";
import { getHeight, HOUSE_POS } from "./noise.js";
import { createTestScenes } from "./testScenes.js";
import { createStory } from "./story.js";
import { createLocations } from "./locations.js";
import { createMine } from "./mine.js";
import { createUnderground } from "./underground.js";
import { t, getLang, setLang, initI18n, onLangChange } from "./i18n.js";
import { unlockAudio, startAmbient, sfx, isMuted, toggleMuted, onMuteChange,
  setVolume, getVolume } from "./audio.js";

// Язык определяется на старте (SDK Яндекс Игр / браузер), пока видна заставка.
initI18n();

const canvas = document.getElementById("renderCanvas");
const engine = new BABYLON.Engine(canvas, true);
if (window.devicePixelRatio > 1.5) engine.setHardwareScalingLevel(window.devicePixelRatio / 1.5);
const scene = new BABYLON.Scene(engine);
scene.collisionsEnabled = true;
// Лёгкий туман как в Godot (fog 0.02): прячет подгрузку дальних чанков и даёт глубину
scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
scene.fogDensity = 0.008;
scene.fogColor = new BABYLON.Color3(0.16, 0.18, 0.24);
// Фон = цвет тумана: то, что за пределами подгрузки (в т.ч. по краям конуса
// взгляда фида), читается как дымка, а не как синева пустоты.
scene.clearColor = new BABYLON.Color4(0.16, 0.18, 0.24, 1);
scene.gravity = new BABYLON.Vector3(0, -9.8, 0);
// Туман в яме — локальный (частицы в world.js), глобальный fog остаётся прежним:
// он не должен темнить весь мир, когда мы смотрим на яму со стороны.

const camera = new BABYLON.UniversalCamera("FPS", new BABYLON.Vector3(0, 1.5, -14), scene);
// Без attachControl: камера полностью ручная (как в эталоне), лишние слушатели не мешают.
// Ввод: mousemove ниже + pointerdown для захвата.
camera.fov = 75 * Math.PI / 180;
camera.minZ = 0.05;

const terrain = initTerrain(scene);
const { door, glass, screen, screenMat, lamp, roof, roofMat,
  walls, wallMats, wood, woodMats } = buildHouse(scene);
const pit = buildPit(scene);
const campfire = buildCampfire(scene);
const player = createPlayer(scene, camera);
// Огонь на игроке: включается, когда он заходит в костёр, и гаснет через
// пару секунд после выхода (горение продолжается по времени).
const burnParticles = new BABYLON.ParticleSystem("playerBurn", 90, scene);
burnParticles.particleTexture = getFireTexture(scene);
burnParticles.emitter = player.mesh;
burnParticles.minEmitBox = new BABYLON.Vector3(-0.2, 0, -0.2);
burnParticles.maxEmitBox = new BABYLON.Vector3(0.2, 0.9, 0.2);
burnParticles.color1 = new BABYLON.Color4(1, 0.9, 0.3, 0.95);
burnParticles.color2 = new BABYLON.Color4(1, 0.35, 0.03, 0.8);
burnParticles.colorDead = new BABYLON.Color4(0.4, 0.08, 0, 0);
burnParticles.minLifeTime = 0.25; burnParticles.maxLifeTime = 0.6;
burnParticles.minSize = 0.06; burnParticles.maxSize = 0.18;
burnParticles.direction1 = new BABYLON.Vector3(-0.15, 0.8, -0.15);
burnParticles.direction2 = new BABYLON.Vector3(0.15, 1.6, 0.15);
burnParticles.minEmitPower = 0.3; burnParticles.maxEmitPower = 0.9;
burnParticles.gravity = new BABYLON.Vector3(0, 1.5, 0);
burnParticles.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
burnParticles.emitRate = 46;
const bow = createBow(scene, camera);
const mgr = createCamManager(scene);
mgr.screenMode = "off"; // off | ready (светится) | on (фид в режиме монитора)

// RT-монитор: отдельная камера + текстура на экране
const feedRT = new BABYLON.RenderTargetTexture("feedRT", { width: 480, height: 270 }, scene);
feedRT.refreshRate = 2; // фид только в режиме монитора, каждые 2 кадра
// У RTT clearColor по умолчанию undefined (берётся scene.clearColor) —
// создаём свой, иначе setFeedSky падает на .set().
feedRT.clearColor = new BABYLON.Color4(0.16, 0.18, 0.24, 1);
const feedCam = new BABYLON.UniversalCamera("FeedCam", new BABYLON.Vector3(0, 24, 0), scene);
feedCam.setTarget(BABYLON.Vector3.Zero());
feedCam.fov = 110 * Math.PI / 180;
feedCam.minZ = 0.05; // камера почти на земле: minZ=1 срезал низ кадра до clearColor
feedCam.layerMask = 0x0FFFFFFF & ~0x2; // без слоя игрока (как cull_mask без layer2)
feedRT.activeCamera = feedCam;
// Камера в опасной зоне видит зелёное небо даже когда игрок в безопасности.
// Цвет фона и тумана подменяем только на время рендера фида.
const FEED_SKY_ACID = new BABYLON.Color3(0.10, 0.24, 0.06);
const feedSavedFog = new BABYLON.Color3();
let feedOutside = false;
const setFeedMatsFog = (c) => {
  for (const m of [terrain.treeMat, terrain.bushMat, terrain.infTreeMat, terrain.infBushMat]) {
    m?.setColor3?.("vFogColor", c);
  }
};
feedRT.onBeforeRenderObservable.add(() => {
  if (!feedOutside) return;
  feedSavedFog.copyFrom(scene.fogColor);
  scene.fogColor.copyFrom(FEED_SKY_ACID);
  setFeedMatsFog(FEED_SKY_ACID);
});
feedRT.onAfterRenderObservable.add(() => {
  if (!feedOutside) return;
  scene.fogColor.copyFrom(feedSavedFog);
  setFeedMatsFog(feedSavedFog);
});
function setFeedSky(outside) {
  feedOutside = outside;
  const c = outside ? FEED_SKY_ACID : scene.fogColor;
  feedRT.clearColor.set(c.r, c.g, c.b, 1);
}
// RenderTargetTexture без renderList рендерит scene.getActiveMeshes() — набор,
// посчитанный для scene.activeCamera (игрок): на фиде оказывался только сектор,
// совпадающий с конусом взгляда игрока, остальной кадр — clearColor.
// Явный список строим сами по фрустуму feed-камеры (слой 0x2 отфильтровываем,
// т.к. для явного списка layerMask в рендере не проверяется).
const feedVP = new BABYLON.Matrix();
feedRT.getCustomRenderList = () => {
  feedCam.getViewMatrix().multiplyToRef(feedCam.getProjectionMatrix(true), feedVP);
  const planes = BABYLON.Frustum.GetPlanes(feedVP);
  const out = [];
  const meshes = scene.meshes;
  for (let i = 0; i < meshes.length; i++) {
    const m = meshes[i];
    if (m.isBlocked || !m.isVisible || (m.layerMask & feedCam.layerMask) === 0) continue;
    m.computeWorldMatrix();
    if (m.isInFrustum(planes)) out.push(m);
  }
  return out;
};
// RT подключается к рендеру ТОЛЬКО в режиме монитора. Вне его экран просто
// светится, сигнализируя, что на него надо навестись и нажать E.
let feedAttached = false;
function setFeedEnabled(on) {
  if (on === feedAttached) return;
  feedAttached = on;
  if (on) {
    scene.customRenderTargets.push(feedRT);
    feedRT.resetRefreshCounter?.(); // сразу свежий кадр после входа
  } else {
    const i = scene.customRenderTargets.indexOf(feedRT);
    if (i >= 0) scene.customRenderTargets.splice(i, 1);
  }
}
// Кружок-подсказка на стволе: куда именно можно прикрепить камеру.
const camAimDisc = BABYLON.MeshBuilder.CreateCylinder("camAimDisc", { height: 0.004, diameter: 0.26, tessellation: 24 }, scene);
const camAimMat = new BABYLON.StandardMaterial("camAimMat", scene);
camAimMat.diffuseColor = new BABYLON.Color3(0, 0, 0);
camAimMat.emissiveColor = new BABYLON.Color3(0.2, 0.9, 0.7);
camAimMat.alpha = 0.6;
camAimMat.disableDepthWrite = true;
camAimDisc.material = camAimMat;
camAimDisc.isPickable = false;
camAimDisc.layerMask = 0x2; // только игроку, не в фид камеры
camAimDisc.setEnabled(false);
camAimDisc.rotationQuaternion = new BABYLON.Quaternion();
const camAimQ = new BABYLON.Quaternion();
const _camAimUp = new BABYLON.Vector3(0, 1, 0);
const camMarkPos = new BABYLON.Vector3();
mgr.feedRT = feedRT; mgr.feedCam = feedCam;

const input = { f: false, b: false, l: false, r: false, jump: false };
const keys = {};
let paused = false, started = false;
let wildT = 5, forestT = 2, fadeT = -1, falling = false;
// После подземного акта игрок снова на поверхности: сюжетная кислота больше
// не тикает, но лес снова играбелен (локации, звери, камеры).
let postMine = false;
let locFound = 0, locTotal = 8;
let runStart = 0, endingOpen = false, endingShown = false;
let meatTaught = false, storyDistShown = -1;
// Комфорт: чувствительность мыши, сила тряски и «меньше вспышек».
// Настройки переживают перезапуск, но не влияют на баланс.
const comfort = { sens: 1, shake: 1, reduceFlash: false };
try { Object.assign(comfort, JSON.parse(localStorage.getItem("ww_comfort") || "{}")); } catch { /* ignore */ }
const saveComfort = () => {
  try { localStorage.setItem("ww_comfort", JSON.stringify(comfort)); } catch { /* ignore */ }
};
player.st.shakeScale = comfort.shake;
let hitStopT = 0, lowHpBeatT = 0, bowWasFull = false;
// Если цель снаружи, а игрок ещё в доме, стрелка ведёт сначала к двери:
// иначе она показывала сквозь стену и вела в тупик.
const inHouse = (p) => Math.abs(p.x - HOUSE_POS.x) < 2.45
  && Math.abs(p.z - HOUSE_POS.z) < 2.3 && p.y > -2;
const doorGuide = new BABYLON.Vector3(HOUSE_POS.x, 0.6, HOUSE_POS.z - 3.4);
// Возврат к обычному небу после подземелья/рестарта. Импостерам дальнего
// леса цвет тумана закэширован в шейдере, поэтому его нужно переписать.
function resetSurfaceSky() {
  scene.fogDensity = 0.008;
  scene.fogColor.set(0.16, 0.18, 0.24);
  scene.clearColor.set(0.16, 0.18, 0.24, 1);
  for (const m of [terrain.treeMat, terrain.bushMat,
    terrain.infTreeMat, terrain.infBushMat]) {
    m?.setColor3?.("vFogColor", scene.fogColor);
  }
}

const $ = (id) => document.getElementById(id);
let debugOn = false, debugT = 0;
window.addEventListener("error", (e) => {
  const b = $("errbox");
  if (!b) return;
  b.style.display = "block";
  b.textContent = "ERR: " + (e.message || e.error);
});
function hud() {
  const hp = Math.max(0, Math.ceil(player.st.hp));
  $("hpNum").textContent = hp;
  $("hpFill").style.width = Math.min(100, hp) + "%";
  $("hpFill").classList.toggle("low", hp <= 30);
  $("meatNum").textContent = player.st.meat;
  $("camCount").textContent = `${mgr.list.length} / 5`;
  $("resChip").style.display = player.st.resin ? "inline-flex" : "none";
  $("locChip").style.display = postMine ? "inline-flex" : "none";
  $("locCount").textContent = `${locFound} / ${locTotal}`;
  updateWarnLine();
}
// Постоянная строка-предупреждение под HUD: не спамит тостами, но всегда
// напоминает, что мясо у костра — единственное лечение.
let warnShown = null;
let lowHpPlace = "surface";
function updateWarnLine() {
  const el = $("warnLine");
  if (!el) return;
  const hp = player.st.hp;
  const key = hp <= 35
    ? (lowHpPlace === "surface"
      ? "Низкое здоровье — мясо у костра восстановит силы"
      : "Низкое здоровье — берегись")
    : "";
  const msg = key ? t(key) : "";
  if (msg === warnShown) return;
  warnShown = msg;
  el.textContent = msg;
  el.style.display = msg ? "block" : "none";
}
hud();
// applyStatic подставляет стартовые значения — после смены языка возвращаем реальные
onLangChange(() => hud());
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").style.display = "block";
  mgr.toastT = 2;
}
let achT = 0, achKey = null, lastAchSfx = 0;
// Каждая ачивка выдаётся один раз за сессию: повторные попадания в себя
// или повторное сжигание дома не показывают баннер снова.
const unlockedAchievements = new Set();
const ACHIEVEMENTS = [
  { key: "Попал в себя!", desc: "Попасть собственной стрелой в себя." },
  { key: "Сожги дом", desc: "Сжечь дом дотла." },
  { key: "Убить летучую мышь", desc: "Сбить летучую мышь в шахте." },
  { key: "Лесной корабль", desc: "Найти корабль, застрявший в лесу." },
  { key: "Найти колодец", desc: "Найти колодец желаний." },
  { key: "Колодец желаний", desc: "Бросить три куска мяса в колодец." },
  { key: "Жадность", desc: "Бросить пятый кусок мяса в колодец." },
  { key: "Капитан", desc: "Открыть сундук лесного корабля." },
  { key: "Первая поставка", desc: "Собрать упавший сигнальный груз." },
  { key: "Лесная сцена", desc: "Найти сцену с усилителем в лесу." },
  { key: "Хедлайнер", desc: "Досмотреть концерт до конца." },
  { key: "Тишина", desc: "Выдернуть шнур до прихода волков." },
  { key: "Старое дупло", desc: "Найти мёртвое дерево с дятлом и гнездом." },
  { key: "Дятел-разведчик", desc: "Сбить дятла и забрать безопасное мясо." },
  { key: "Разоритель гнёзд", desc: "Разорить гнездо и пережить стаю." },
  { key: "Наблюдательный пункт", desc: "Найти вышку с биноклем в лесу." },
  { key: "Реликвия", desc: "Посмотреть в бинокль и увидеть тайники." },
  { key: "Паранойя", desc: "Включить реликвию трижды." },
  { key: "Пороховая мельница", desc: "Найти руину с бочками пороха." },
  { key: "Пороховой склад", desc: "Взорвать все три бочки." },
  { key: "Подрывник-самоучка", desc: "Попасть под собственный взрыв." },
  { key: "Лесная биржа", desc: "Найти биржевой пень в лесу." },
  { key: "Бык", desc: "Сорвать тройную прибыль на бирже." },
  { key: "Лесной магнат", desc: "Три прибыльных сделки подряд." },
  { key: "Разорение", desc: "Три убытка подряд и волки-кредиторы." },
  { key: "Пушбольное поле", desc: "Найти поляну с гигантским мячом." },
  { key: "Пушболист", desc: "Забить гол в далёкие ворота." },
  { key: "Автогол", desc: "Забить мяч в свои ворота." },
  { key: "Хет-трик", desc: "Забить три гола на пушбольном поле." },
  { key: "Аварийный сигнал", desc: "Разбить сигнальную лампу на вышке." },
  { key: "Под обвалом", desc: "Оказаться в галерее после обвала в шахте." },
  { key: "По-пластунски", desc: "Выбраться через узкий лаз и сохранить лампу." },
  { key: "С головой", desc: "Нырнуть в затопленный колодец." },
  { key: "Не оглядывайся", desc: "Попробовать вернуться к завалу." },
  { key: "Под лесом", desc: "Дойти до кристального зала." },
  { key: "Кристальный зал", desc: "Спуститься в зал с поднимающейся водой." },
  { key: "Сухой проход", desc: "Заложить порох в сток и убрать воду." },
  { key: "Вскрытая жила", desc: "Взорвать трещину в двери." },
  { key: "По колено", desc: "Попасть под ледяную воду." },
  { key: "Выход к реке", desc: "Дойти до подземной реки." },
  { key: "Светлячковый рейс", desc: "Пройти реку с зажжённой лампой." },
  { key: "Слепой поворот", desc: "Пройти реку в полной темноте." },
  { key: "Ни царапины", desc: "Пройти светлый маршрут без единого удара." },
  { key: "На поверхности", desc: "Выбраться из-под земли к сухому руслу." },
];
function renderAchievements() {
  const list = $("achList");
  if (!list) return;
  list.innerHTML = ACHIEVEMENTS.map((a) => {
    const on = unlockedAchievements.has(a.key);
    return `<div class="ach-row ${on ? "unlocked" : "locked"}">
      <div class="ach-icon">${on ? "🏆" : "🔒"}</div>
      <div class="ach-text">
        <div class="ach-row-name">${t(a.key)}</div>
        <div class="ach-row-desc">${t(a.desc)}</div>
      </div>
      <div class="ach-state">${on ? t("Получено") : t("Не получено")}</div>
    </div>`;
  }).join("");
}
function showAchievement(nameRu) {
  if (unlockedAchievements.has(nameRu)) return;
  unlockedAchievements.add(nameRu);
  // Две ачивки подряд (например, выход на поверхность и корабль) не должны
  // накладывать два аккорда друг на друга.
  const nowAch = performance.now();
  if (nowAch - lastAchSfx > 900) { lastAchSfx = nowAch; sfx("achievement"); }
  achKey = nameRu;
  $("achName").textContent = t(nameRu);
  $("achievement").style.display = "block";
  clearTimeout(achT);
  achT = setTimeout(() => { $("achievement").style.display = "none"; }, 4200);
  if ($("pauseAchievements")?.style.display !== "none") renderAchievements();
}
onLangChange(() => {
  if (achKey) $("achName").textContent = t(achKey);
  if ($("pauseAchievements")?.style.display !== "none") renderAchievements();
});

// Маркер попадания: короткое кольцо в прицеле. Золотое — если зверь убит,
// белое — если только ранен (у лисы и волка две жизни).
function showHitMark(kill) {
  const el = $("hitMark");
  if (!el) return;
  el.classList.remove("show", "kill");
  void el.offsetWidth; // перезапуск CSS-анимации на быстрых повторных попаданиях
  if (kill) el.classList.add("kill");
  el.classList.add("show");
}

// ---------- дешёвые проверки: не гонять луч/свет/частицы, пока они не нужны ----------
function setLight(light, on) {
  if (light.isEnabled() !== on) light.setEnabled(on); // смена светов пересобирает шейдер — только по факту
}
function setParticles(sys, on) {
  if (sys.isStarted() !== on) { if (on) sys.start(); else sys.stop(); }
}
function treeNear(pos, radius) {
  const r2 = radius * radius;
  const pcx = Math.floor(pos.x / CHUNK_WORLD), pcz = Math.floor(pos.z / CHUNK_WORLD);
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      const ch = terrain.chunks.get(`${pcx + dx},${pcz + dz}`);
      if (!ch) continue;
      for (const t of ch.treePts) {
        const ax = pos.x - t.x, az = pos.z - t.z;
        if (ax * ax + az * az < r2) return true;
      }
    }
  return false;
}
let terrainKey = "";

// ---------- ввод ----------
addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "KeyW" || e.code === "ArrowUp") input.f = true;
  if (e.code === "KeyS" || e.code === "ArrowDown") input.b = true;
  if (e.code === "KeyA" || e.code === "ArrowLeft") input.l = true;
  if (e.code === "KeyD" || e.code === "ArrowRight") input.r = true;
  if (e.code === "Space" && !e.repeat) input.jump = true;
  if (e.code === "F3" && !e.repeat) {
    e.preventDefault();
    debugOn = !debugOn;
    $("debug").style.display = debugOn ? "block" : "none";
  }
  if (e.code === "F4" && !e.repeat) {
    e.preventDefault();
    // Атлас показываем ПРЯМО в игре: не зависит от блокировок скачивания data:-URL.
    let box = $("atlasbox");
    if (!box) {
      box = document.createElement("div");
      box.id = "atlasbox";
      box.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:60;"
        + "background:rgba(0,0,0,.75);padding:6px;border:1px solid #4a4;"
        + "font:12px monospace;color:#dfd;display:none";
      document.body.appendChild(box);
    }
    if (box.style.display === "block") { box.style.display = "none"; return; }
    box.innerHTML = "";
    for (const [url, w] of [[terrain.treeAtlasURL, 512], [terrain.bushAtlasURL, 256]]) {
      if (!url) continue;
      const im = document.createElement("img");
      im.src = url;
      im.style.cssText = `display:block;width:${w / 2}px;image-rendering:pixelated;margin-bottom:4px`;
      box.appendChild(im);
    }
    if (!terrain.treeAtlasURL) {
      const d = document.createElement("div");
      d.textContent = "bake fallback: " + (terrain.bakeError || "?");
      d.style.color = "#f88";
      box.appendChild(d);
    }
    box.style.display = "block";
  }
  if (!started || paused) return;
  // Управление тестовыми сценами (только при ?scene=...)
  if (testScenes && !e.repeat) {
    if (e.code === "KeyR") { testScenes.restart(); return; }
    if (e.code === "KeyN") { testScenes.next(); return; }
    if (e.code === "KeyP") { testScenes.prev(); return; }
  }
  // E в режиме монитора — выход (как и Esc); вне монитора — обычное взаимодействие.
  if (e.code === "KeyE") {
    if (mgr.monitorActive) exitMonitor();
    else onInteract();
  }
  if (mgr.monitorActive) {
    if (e.code === "KeyC") { stepCam(1); monitorDid("switch"); }
    if (e.code === "KeyX") { stepCam(-1); monitorDid("switch"); }
    if (e.code === "KeyM") { toggleMark(); if (mgr.marked >= 0) monitorDid("mark"); }
  }
  if (e.code === "Escape") {
    if (mgr.monitorActive) exitMonitor();
    else if (paused) togglePause(false);
    else togglePause(true);
  }
});
addEventListener("keyup", (e) => {
  keys[e.code] = false;
  if (e.code === "KeyW" || e.code === "ArrowUp") input.f = false;
  if (e.code === "KeyS" || e.code === "ArrowDown") input.b = false;
  if (e.code === "KeyA" || e.code === "ArrowLeft") input.l = false;
  if (e.code === "KeyD" || e.code === "ArrowRight") input.r = false;
  if (e.code === "Space") input.jump = false;
});
document.addEventListener("mousemove", (e) => {
  if (!started || paused || document.pointerLockElement !== canvas) return;
  // В режиме монитора мышь глотается (как в camera_manager._input) —
  // головой не вертим, камерой наблюдения — только стрелками/WASD.
  if (mgr.monitorActive) return;
  player.st.yaw += e.movementX * 0.002 * comfort.sens;
  player.st.pitch = clamp(player.st.pitch + e.movementY * 0.002 * comfort.sens, -Math.PI / 2, Math.PI / 2);
});
canvas.addEventListener("pointerdown", (e) => {
  if (!started || paused || e.button !== 0) return;
  // Захват — здесь (клик по канвасу) или по подсказке ниже; один запрос на клик
  if (document.pointerLockElement !== canvas) { lockPointer(); return; }
  if (mgr.monitorActive) return;
  // Под землёй лук не нужен: клик не должен тратиться на стрелы.
  if (underground && underground.active) return;
  // костёр (ЛКМ 4.5м): жарка/еда — в приоритете над луком
  if (scene.pickWithRay(camera.getForwardRay(4.5), (m) => m.metadata?.kind === "campfire")?.pickedMesh) {
    campfireInteract(campfire, player, hud, toast);
    return;
  }
  // подбор стрелы взглядом (луч 8м, mask 4). В шахте подбирать нечего:
  // клик должен уходить в лук, а не тратиться на стрелу у метки.
  if (!(mine && mine.active)) {
    const ray = camera.getForwardRay(8);
    const hit = scene.pickWithRay(ray, (m) => m.name === "arrow");
    if (hit?.pickedMesh) {
      const i = arrows.findIndex(a => a.mesh === hit.pickedMesh && a.stopped);
      if (i >= 0) { arrows[i].mesh.dispose(); arrows.splice(i, 1); return; }
    }
  }
  bow.drawing = true; bow.timer = 0;
  sfx("bowDraw");
});
// Клик по подсказке тоже захватывает (у неё pointer-events:auto, до канваса не доходит)
$("lockHint").addEventListener("pointerdown", (e) => { e.stopPropagation(); lockPointer(); });
addEventListener("mouseup", (e) => {
  if (e.button !== 0 || !bow.drawing) return;
  bow.drawing = false;
  // Стреляем с любого момента натяжения: минимальной задержки нет.
  // В тесной шахте стрелы летят заметно быстрее.
  if (!mgr.monitorActive) {
    shootArrow(scene, camera, bow.timer, mine && mine.active ? 1.8 : 1);
  }
});
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Захват как в эталоне: один запрос из жеста, без лишних guards
function lockPointer() {
  try {
    const r = canvas.requestPointerLock();
    if (r && typeof r.catch === "function") r.catch(() => updateLockHint());
  } catch { updateLockHint(); }
}
function updateLockHint() {
  const lost = started && !paused && !mgr.monitorActive && document.pointerLockElement !== canvas;
  $("lockHint").style.display = lost ? "block" : "none";
}
document.addEventListener("pointerlockchange", updateLockHint);
document.addEventListener("pointerlockerror", updateLockHint);
function stepCam(d) {
  for (let i = mgr.list.length - 1; i >= 0; i--)
    if (mgr.list[i].isDisposed()) { mgr.list.splice(i, 1); if (mgr.marked >= mgr.list.length) mgr.marked = -1; }
  if (!mgr.list.length) { mgr.active = -1; return; }
  mgr.active = (((mgr.active + d) % mgr.list.length) + mgr.list.length) % mgr.list.length;
  mgr.yaw = 0; mgr.pitch = 0;
}
// Любая камера (своя или сюжетная) в заражённой зоне искрит и через ~10 с
// ломается и исчезает. Камера не двигается и не уменьшается. Отдельно живёт
// только «обречённая» сюжетная камера (storyDoomed): её растворение и остатки
// ведёт story.js.
const CAM_DISSOLVE = 10;
function updateCameraDamage(dt) {
  const outsideAt = story?.zoneOutside;
  for (let i = mgr.list.length - 1; i >= 0; i--) {
    const c = mgr.list[i];
    if (!c || c.isDisposed() || c.metadata?.storyDoomed) continue;
    const outside = outsideAt ? outsideAt(c.position.x, c.position.z) : false;
    c.__camT = Math.max(0, Math.min(CAM_DISSOLVE,
      (c.__camT || 0) + (outside ? dt : -dt * 1.5)));
    const k = c.__camT / CAM_DISSOLVE;
    if (outside && k > 0.05) {
      c.__sparkT = (c.__sparkT || 0) - dt;
      if (c.__sparkT <= 0) {
        c.__sparkT = 0.45 + Math.random() * 0.35;
        sparksAt(scene, c.position.add(new BABYLON.Vector3(0, 0.05, 0)), 10);
      }
    }
    if (k >= 1) {
      // Сноп искр, короткий крен — и корпус окончательно выходит из строя.
      sparksAt(scene, c.position, 46);
      removeCamera(mgr, c);
      c.dispose();
      hud();
      toast(t("Камера вышла из строя!"));
    }
  }
}
function toggleMark() {
  mgr.marked = mgr.marked === mgr.active ? -1 : mgr.active;
  const box = $("toast");
  box.textContent = mgr.marked >= 0 ? t("Метка поставлена") : t("Метка снята");
  box.style.display = "block";
  mgr.toastT = 2;
}

// ---------- E: дверь / камеры / монитор ----------
function rayFromCam(dist, pred) {
  return scene.pickWithRay(camera.getForwardRay(dist), pred);
}
// Дверь открывается по E только когда игрок рядом И смотрит на неё (или
// стоит вплотную). Иначе подсказка про дверь висела в комнате постоянно —
// даже когда игрок смотрел на кровать или на монитор.
function doorLookedAt() {
  if (!door.near) return false;
  return !!rayFromCam(4, (m) => m.metadata?.kind === "door").pickedMesh;
}
function onInteract() {
  if (mgr.monitorActive) return;
  // Подземный акт: у него свои точки выбора и свои последствия.
  if (underground && underground.active) { underground.interact(); return; }
  // Сюжет: стрела со смолой у остатков камеры / расплавить решётку.
  if (story && story.tryPoke()) return;
  if (story && story.tryMelt()) return;
  // Необязательные локации: колодец и сундук корабля. Они не мешают цели.
  if (locations && locations.interact()) return;
  // Как в Godot (_input менеджера раньше _unhandled_input игрока): монитор в приоритете.
  // 1) монитор (5м, LOOK_RANGE) — только если есть камеры
  for (let i = mgr.list.length - 1; i >= 0; i--)
    if (mgr.list[i].isDisposed()) mgr.list.splice(i, 1);
  if (mgr.list.length && rayFromCam(5, (m) => m.metadata?.kind === "monitor").pickedMesh) {
    enterMonitor(); return;
  }
  // 2) снять камеру взглядом (8м)
  const hitCam = rayFromCam(8, (m) => m.metadata?.kind === "seccam");
  if (hitCam?.pickedMesh) {
    const root = hitCam.pickedMesh.metadata.root;
    removeCamera(mgr, root);
    root.dispose(); hud();
    sfx("ui");
    return;
  }
  // 3) дверь (4м)
  if (doorLookedAt()) { door.open = !door.open; sfx("door"); return; }
  // 4) поставить камеру на ствол (луч 5м, боковая нормаль)
  const hit = rayFromCam(5, (m) => m.metadata?.kind === "tree" || m.metadata?.kind === "terrain");
  if (hit?.pickedMesh && mgr.list.length < 5) {
    const m = hit.pickedMesh;
    if (m.metadata?.kind === "tree" && Math.abs(hit.getNormal(true).y) < 0.6) {
      placeCamera(hit);
    }
  }
}
function placeCamera(hit) {
  return buildCamera(hit.pickedPoint, hit.getNormal(true));
}
let camSeq = 0;
// Общий построитель камеры: используется и игрой (E по стволу), и тестовыми сценами.
function buildCamera(point, normal) {
  const id = `${Date.now() % 100000}_${camSeq++}`;
  const root = new BABYLON.TransformNode(`SecurityCam_${id}`, scene);
  const n = normal;
  // Ставим ровно туда, куда указывает кружок-подсказка: без ограничения высоты.
  // Модель чуть вынесена из ствола уже внутри дочернего узла, чтобы корень
  // совпадал с точкой прицела и камера была видна.
  root.position = point.add(n.scale(0.02));
  // Камера смотрит ОТ ствола: линза и взгляд монитора идут по локальной -Z
  // модели, поэтому базис z = -горизонтальной нормали ствола (а не вслед за
  // взглядом игрока — тот смотрел в ствол). Нормаль у боковой грани цилиндра
  // почти горизонтальна (постановка требует |ny| < 0.6).
  const z = new BABYLON.Vector3(-n.x, 0, -n.z).normalize();
  root.rotation.y = Math.atan2(z.x, z.z);
  // Масштаб модели задаём дочерним узлом: story-растворение меняет scaling
  // самого root и не должно сбрасывать наш базовый размер.
  const model = new BABYLON.TransformNode(`camModel_${id}`, scene);
  model.parent = root;
  model.scaling.setAll(2.2); // модель с ручной установки, только заметнее
  // Локальный -Z смотрит от ствола к игроку — выносим модель наружу, не сдвигая root.
  model.position.z = -0.2;
  const bodyMat = new BABYLON.StandardMaterial("camBody", scene);
  bodyMat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.17);
  const body = BABYLON.MeshBuilder.CreateBox("cambody", { width: 0.08, height: 0.05, depth: 0.12 }, scene);
  body.parent = model; body.material = bodyMat; body.layerMask = 0x2;
  body.metadata = { kind: "seccam", root };
  body.isPickable = true;
  // Кронштейн к стволу — читается как «прикрученная» камера, а не чёрный кубик.
  const bracket = BABYLON.MeshBuilder.CreateBox("cambase",
    { width: 0.1, height: 0.02, depth: 0.07 }, scene);
  bracket.parent = model; bracket.position.z = 0.07;
  bracket.material = bodyMat; bracket.layerMask = 0x2; bracket.isPickable = false;
  const lens = BABYLON.MeshBuilder.CreateCylinder("camlens", { diameter: 0.035, height: 0.025 }, scene);
  lens.parent = model; lens.position.z = -0.075; lens.rotation.x = Math.PI / 2; lens.layerMask = 0x2;
  lens.metadata = { kind: "seccam", root };
  const led = BABYLON.MeshBuilder.CreateSphere("camled", { diameter: 0.02 }, scene);
  led.parent = model; led.position.set(0.03, 0.03, -0.03); led.layerMask = 0x2;
  const ledMat = new BABYLON.StandardMaterial("ledMat", scene);
  ledMat.emissiveColor = new BABYLON.Color3(1, 0, 0);
  led.material = ledMat;
  root.ledMat = ledMat; // подсветка помеченной камеры
  registerCamera(mgr, scene, root);
  hud();
}
// Попадание стрелы в камеру: убираем её из списка, взрыв, вспышка света.
function explodeCamera(root, pos) {
  if (!root || root.isDisposed()) return;
  if (mgr.list[mgr.marked] === root) mgr.marked = -1;
  removeCamera(mgr, root);
  burstAt(scene, pos, getFireTexture(scene), 70);
  const flash = new BABYLON.PointLight("camBoom", pos, scene);
  flash.diffuse = new BABYLON.Color3(1, 0.55, 0.15);
  flash.intensity = 4; flash.range = 9;
  setTimeout(() => flash.dispose(), 280);
  root.dispose();
  hud();
  toast(t("Камера взорвалась!"));
}
// ---------- Горящий дом: огонь НА крыше, обгорелая древесина, обрушение ----------
let houseFire = null;
const ROOF_HIDE_AT = [6, 4.5, 7, 8, 8]; // roofBack, roofFront, ridge + панели
const CHAR_COLOR = new BABYLON.Color3(0.07, 0.06, 0.05);
// Пол намеренно исключён; все остальные деревянные детали дома горят.
const BURN_PARTS = [...roof, ...walls, ...wood];
const BURN_MATS = [roofMat, ...wallMats, ...woodMats];
const HIDE_AT = BURN_PARTS.map((_, i) =>
  i < roof.length ? ROOF_HIDE_AT[i] : 8.5 + (i - roof.length) * 0.35);
const HOUSE_DONE_AT = Math.max(...HIDE_AT);
function igniteHouse(pos) {
  if (houseFire) return; // один пожар за раз
  const tex = getFireTexture(scene);
  const bases = BURN_MATS.map((m) => m.diffuseColor.clone());
  const center = new BABYLON.Vector3(HOUSE.x, getHeight(HOUSE.x, HOUSE.z) + 3.0, HOUSE.z);
  const systems = [];
  const make = (name, emitter, rate, colors, smoke, box) => {
    const ps = new BABYLON.ParticleSystem(name, smoke ? 90 : 140, scene);
    ps.particleTexture = tex;
    ps.emitter = emitter;
    ps.minEmitBox = new BABYLON.Vector3(-box, 0, -box);
    ps.maxEmitBox = new BABYLON.Vector3(box, 0.3, box);
    ps.color1 = colors[0]; ps.color2 = colors[1]; ps.colorDead = colors[2];
    ps.minLifeTime = smoke ? 1.6 : 0.3; ps.maxLifeTime = smoke ? 3 : 0.7;
    ps.minSize = smoke ? 0.2 : 0.1; ps.maxSize = smoke ? 0.7 : 0.36;
    ps.direction1 = new BABYLON.Vector3(-0.3, 1, -0.3);
    ps.direction2 = new BABYLON.Vector3(0.3, 2, 0.3);
    ps.minEmitPower = 0.4; ps.maxEmitPower = 1.4;
    ps.gravity = new BABYLON.Vector3(0, smoke ? 0.4 : 1, 0);
    ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
    ps.emitRate = rate;
    ps.start();
    systems.push(ps);
  };
  // Огонь на КАЖДОМ горящем элементе — крыше и стенах (но не на полу).
  for (const p of BURN_PARTS) {
    make("houseFirePart", p.getAbsolutePosition().add(new BABYLON.Vector3(0, 0.15, 0)), 48, [
      new BABYLON.Color4(1, 0.9, 0.35, 1),
      new BABYLON.Color4(1, 0.35, 0.03, 0.9),
      new BABYLON.Color4(0.4, 0.08, 0, 0),
    ], false, 0.8);
  }
  make("houseSmoke", center.add(new BABYLON.Vector3(0, 1.1, 0)), 16, [
    new BABYLON.Color4(0.4, 0.4, 0.4, 0.75),
    new BABYLON.Color4(0.24, 0.24, 0.24, 0.6),
    new BABYLON.Color4(0.16, 0.16, 0.16, 0),
  ], true, 1.2);
  // По два языка пламени на каждый горящий элемент, снаружи стены/крыши.
  const flameMat = new BABYLON.StandardMaterial("houseFlameMat", scene);
  flameMat.diffuseColor = BABYLON.Color3.Black();
  flameMat.emissiveColor = new BABYLON.Color3(1, 0.4, 0.05);
  flameMat.alpha = 0.86; flameMat.backFaceCulling = false;
  const flames = [];
  for (const p of BURN_PARTS) {
    const at = p.getAbsolutePosition();
    const out = new BABYLON.Vector3(at.x - HOUSE.x, 0, at.z - HOUSE.z);
    if (out.lengthSquared() > 1e-4) out.normalize(); else out.set(0, 0, 1);
    for (let k = 0; k < 2; k++) {
      const f = BABYLON.MeshBuilder.CreateCylinder("houseFlame",
        { diameterTop: 0, diameterBottom: 0.55, height: 0.95, tessellation: 9 }, scene);
      f.material = flameMat;
      f.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;
      f.position.copyFrom(at).addInPlace(out.scale(k ? 0.34 : -0.18));
      f.position.y += 0.42;
      f.isPickable = false;
      flames.push(f);
    }
  }
  const light = new BABYLON.PointLight("houseFireLight", center, scene);
  light.diffuse = new BABYLON.Color3(1, 0.45, 0.1);
  light.range = 16; light.intensity = 3.5;
  houseFire = { t: 0, done: false, systems, light, parts: BURN_PARTS, mats: BURN_MATS,
    bases, flames, flameMat, hidden: BURN_PARTS.map(() => false), pos, glassDone: false };
  $("houseTask").style.display = "block";
  $("houseTask").classList.remove("done", "pop");
  toast(t("Дом загорелся!"));
  burstAt(scene, pos, tex, 40);
}

function resetHouseFire() {
  if (houseFire) {
    const hf = houseFire;
    for (const ps of hf.systems) { ps.stop(); ps.dispose(); }
    hf.light.dispose();
    for (const f of hf.flames) f.dispose();
    hf.flameMat.dispose();
    for (const p of hf.parts) p.setEnabled(true);
    for (let i = 0; i < hf.mats.length; i++) {
      hf.mats[i].diffuseColor.copyFrom(hf.bases[i]);
      hf.mats[i].emissiveColor.set(0, 0, 0);
    }
    houseFire = null;
  }
  $("houseTask").style.display = "none";
  $("houseTask").classList.remove("done", "pop");
}

function updateHouseFire(dt, now) {
  if (!houseFire) return;
  const hf = houseFire;
  hf.t += dt;
  const flick = 0.75 + 0.25 * Math.sin(now * 0.019);
  hf.light.intensity = 3.5 * flick;
  const k = Math.min(1, hf.t / HOUSE_DONE_AT);
  // Древесина обугливается, а не просто светится оранжевым (пол не трогаем).
  for (let i = 0; i < hf.mats.length; i++) {
    BABYLON.Color3.LerpToRef(hf.bases[i], CHAR_COLOR, k, hf.mats[i].diffuseColor);
    if (hf.mats[i].emissiveColor) hf.mats[i].emissiveColor.set(0.12 * k, 0.05 * k, 0.01 * k);
  }
  hf.flameMat.emissiveColor.set(flick, 0.4 * flick, 0.05 * flick);
  for (let i = 0; i < hf.flames.length; i++) {
    const f = hf.flames[i];
    if (!f.isEnabled()) continue;
    const part = hf.parts[Math.floor(i / 2)];
    const s = 0.7 + 0.35 * Math.sin(now * 11 + i * 2.1);
    f.scaling.set(0.85 + 0.2 * s, 0.75 + 0.7 * s, 0.85 + 0.2 * s);
    f.position.y = part.getAbsolutePosition().y + 0.35 + 0.08 * Math.sin(now * 7 + i);
  }
  // Жар разбивает окно: стекло сыплется, когда огонь доходит до стены.
  if (!hf.glassDone && hf.t >= 2.5) {
    hf.glassDone = true;
    if (glass && !glass.broken) breakGlass(scene, glass);
    burstAt(scene,
      new BABYLON.Vector3(HOUSE.x - 2.31, getHeight(HOUSE.x, HOUSE.z) + 1.775, HOUSE.z),
      getFireTexture(scene), 28);
  }
  // Элементы проваливаются по очереди, с вспышкой искр на месте обрушения.
  for (let i = 0; i < hf.parts.length; i++) {
    if (hf.hidden[i] || hf.t < HIDE_AT[i]) continue;
    hf.hidden[i] = true;
    burstAt(scene, hf.parts[i].getAbsolutePosition(), getFireTexture(scene), 30);
    hf.parts[i].setEnabled(false);
    hf.flames[i * 2]?.setEnabled(false);
    hf.flames[i * 2 + 1]?.setEnabled(false);
    hf.systems[i]?.stop();
  }
  if (!hf.done && hf.t >= HOUSE_DONE_AT) {
    hf.done = true;
    hf.light.intensity = 0.5;
    $("houseTask").classList.add("done", "pop");
    // Та же плашка ачивки, что и у остальных достижений.
    showAchievement("Сожги дом");
    toast(t("Крыша сгорела!"));
  }
  if (hf.done) {
    for (let i = 0; i < hf.parts.length; i++) hf.systems[i]?.stop();
    if (hf.t >= HOUSE_DONE_AT + 6) {
      hf.systems[hf.parts.length]?.stop();
      hf.light.intensity = 0;
    }
  }
}

// Обучение в мониторе: подсвечиваем клавиши по шагам — переключение камер,
// поворот, метка, выход. Выполненный шаг зачёркивается и гаснет.
const MONITOR_STEPS = ["switch", "rotate", "mark", "exit"];
let monitorStep = 0;
function updateMonitorHelp() {
  $("monitorHelp").querySelectorAll(".mh-row").forEach((row, i) => {
    row.classList.toggle("active", i === monitorStep);
    row.classList.toggle("done", i < monitorStep);
    row.classList.toggle("idle", i > monitorStep);
  });
}
function monitorDid(stage) {
  if (!mgr.monitorActive || MONITOR_STEPS[monitorStep] !== stage) return;
  monitorStep++;
  updateMonitorHelp();
}
function enterMonitor() {
  if (mgr.monitorActive || !mgr.list.length) return;
  mgr.monitorActive = true;
  mgr.yaw = 0; mgr.pitch = 0;
  monitorStep = 0;
  sfx("monitorOn");
  document.exitPointerLock?.();
  $("camLabel").style.display = "block";
  $("monitorHelp").style.display = "block";
  updateMonitorHelp();
  updateLockHint();
}
function exitMonitor() {
  mgr.monitorActive = false;
  mgr.yaw = 0; mgr.pitch = 0;
  monitorStep = 0;
  sfx("monitorOff");
  $("camLabel").style.display = "none";
  $("monitorHelp").style.display = "none";
  lockPointer();
  updateLockHint();
}
function setScreenOn() {
  if (mgr.screenMode === "on") return;
  mgr.screenMode = "on"; // фид только здесь
  screenMat.emissiveTexture = feedRT;
  screenMat.diffuseTexture = feedRT;
  screenMat.emissiveColor = new BABYLON.Color3(1, 1, 1);
  screenMat.diffuseColor = new BABYLON.Color3(0.15, 0.15, 0.15);
}
// «Камера не работает»: тёмно-зелёный фон, шумовые строки и надпись.
let brokenTex = null, brokenT = 0;
function drawBrokenFeed() {
  if (!brokenTex) {
    brokenTex = new BABYLON.DynamicTexture("feedBroken",
      { width: 256, height: 144 }, scene, false);
    brokenTex.wrapU = brokenTex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
  }
  const g = brokenTex.getContext();
  g.fillStyle = "#06120a";
  g.fillRect(0, 0, 256, 144);
  for (let i = 0; i < 36; i++) {
    const y = Math.random() * 144;
    g.fillStyle = `rgba(${30 + Math.random() * 60 | 0},${140 + Math.random() * 100 | 0},${30 + Math.random() * 50 | 0},${0.12 + Math.random() * 0.4})`;
    g.fillRect(0, y, 256, 1 + Math.random() * 3);
  }
  g.fillStyle = "rgba(190,255,160,.92)";
  g.font = "bold 20px monospace";
  g.textAlign = "center";
  g.fillText(t("НЕТ СИГНАЛА"), 128, 78);
  brokenTex.update();
}
function setScreenBroken() {
  if (mgr.screenMode === "broken") return;
  mgr.screenMode = "broken";
  drawBrokenFeed();
  screenMat.emissiveTexture = brokenTex;
  screenMat.diffuseTexture = brokenTex;
  screenMat.emissiveColor = new BABYLON.Color3(0.75, 1, 0.75);
  screenMat.diffuseColor = new BABYLON.Color3(0.1, 0.14, 0.1);
}
// Есть камеры, но мы не в мониторе: экран светится, приглашая нажать E.
function setScreenReady() {
  if (mgr.screenMode === "ready") return;
  mgr.screenMode = "ready";
  screenMat.emissiveTexture = null;
  screenMat.diffuseTexture = null;
  screenMat.emissiveColor = new BABYLON.Color3(0.9, 0.95, 1);
  screenMat.diffuseColor = new BABYLON.Color3(0.12, 0.14, 0.16);
}
function setScreenStandby() {
  if (mgr.screenMode === "off") return;
  mgr.screenMode = "off";
  screenMat.emissiveTexture = null;
  screenMat.diffuseTexture = null;
  screenMat.emissiveColor = new BABYLON.Color3(0, 0, 0);
  screenMat.diffuseColor = new BABYLON.Color3(0.05, 0.05, 0.05);
}

// ---------- пауза / старт ----------
function setPauseView(view) {
  $("pauseMain").style.display = view === "main" ? "flex" : "none";
  $("pauseAchievements").style.display = view === "ach" ? "flex" : "none";
  $("pauseSettings").style.display = view === "settings" ? "flex" : "none";
  if (view === "ach") renderAchievements();
  if (view === "settings") syncSettingsUI();
}
function syncSettingsUI() {
  const sens = Math.round(comfort.sens * 100);
  const shake = Math.round(comfort.shake * 100);
  const vol = Math.round(getVolume() * 100);
  $("setSens").value = sens; $("setSensVal").textContent = sens + "%";
  $("setShake").value = shake; $("setShakeVal").textContent = shake + "%";
  $("setVol").value = vol; $("setVolVal").textContent = vol + "%";
  $("setFlash").checked = !!comfort.reduceFlash;
}
function togglePause(on) {
  paused = on;
  $("pause").style.display = on ? "flex" : "none";
  if (on) {
    setPauseView("main");
    document.exitPointerLock?.();
  }
  else lockPointer();
  updateLockHint();
}
$("btnAchievements").onclick = () => setPauseView("ach");
$("btnAchBack").onclick = () => setPauseView("main");
$("btnSettings").onclick = () => setPauseView("settings");
$("btnSettingsBack").onclick = () => setPauseView("main");
$("btnContinue").onclick = () => togglePause(false);
// Настройки комфорта: меняются на месте, без перезапуска и без влияния на баланс.
$("setSens").oninput = (e) => {
  comfort.sens = Math.max(0.4, Math.min(2, Number(e.target.value) / 100));
  $("setSensVal").textContent = Math.round(comfort.sens * 100) + "%";
  saveComfort();
};
$("setShake").oninput = (e) => {
  comfort.shake = Math.max(0, Math.min(1, Number(e.target.value) / 100));
  player.st.shakeScale = comfort.shake;
  $("setShakeVal").textContent = Math.round(comfort.shake * 100) + "%";
  saveComfort();
};
$("setVol").oninput = (e) => {
  const v = Math.max(0, Math.min(1, Number(e.target.value) / 100));
  setVolume(v);
  $("setVolVal").textContent = Math.round(v * 100) + "%";
};
$("setFlash").onchange = (e) => {
  comfort.reduceFlash = !!e.target.checked;
  saveComfort();
};
$("btnNewGame").onclick = () => location.reload();
// Кнопки звука: на стартовом экране и в паузе. При первом клике создаём
// AudioContext (жест пользователя), затем переключаем mute и обновляем текст.
const soundButtons = [$("btnSound"), $("btnSoundPause")];
function refreshSoundLabels() {
  const label = isMuted() ? t("Звук: выкл") : t("Звук: вкл");
  const ico = isMuted() ? "🔇" : "🔊";
  for (const b of soundButtons) if (b) b.innerHTML = `${ico} <span>${label}</span>`;
}
function bindSoundButton(b) {
  if (!b) return;
  b.onclick = (e) => {
    e.stopPropagation();
    unlockAudio();
    const m = toggleMuted();
    refreshSoundLabels();
    if (!m) sfx("ui");
  };
}
for (const b of soundButtons) bindSoundButton(b);
onMuteChange(refreshSoundLabels);
onLangChange(refreshSoundLabels);
refreshSoundLabels();
// Точка рестарта — всегда дом, даже если после подземного акта точка
// возрождения успела переехать к сухому руслу.
const houseSpawn = player.st.spawn.clone();
$("btnRestart").onclick = () => {
  if (mine) mine.stop();
  if (underground) underground.stop();
  falling = false; fadeT = -1;
  player.st.spawn.copyFrom(houseSpawn);
  player.mesh.position.copyFrom(houseSpawn);
  // После подземелья туман мог остаться кислотно-зелёным из сохранённого
  // состояния; на поверхности с завершённым сюжетом возвращаем обычное небо.
  if (story?.state.completed) resetSurfaceSky();
  player.st.hp = 100; player.st.burnT = 0; player.st.burnTick = 0;
  burnParticles.stop(); $("burnFlash").style.opacity = "0";
  $("burnLabel").style.display = "none";
  resetHouseFire();
  hud();
  togglePause(false);
};
// Финал: возвращение к дому после подземелья. Даём итоги забега и выбор —
// начать заново или остаться в лесу и добить необязательные локации.
function showEnding() {
  if (endingShown) return;
  endingShown = true;
  endingOpen = true;
  $("achievement").style.display = "none";
  const mins = Math.max(1, Math.round((performance.now() - (runStart || performance.now())) / 60000));
  const ach = unlockedAchievements.size;
  const meat = player.st.meatEaten || 0;
  const locs = locations ? locations.foundCount : 0;
  $("endingStats").innerHTML = `
    <div class="end-stat"><b>${mins}</b><span>${t("МИНУТ")}</span></div>
    <div class="end-stat"><b>${meat}</b><span>${t("СЪЕДЕНО МЯСА")}</span></div>
    <div class="end-stat"><b>${ach}/${ACHIEVEMENTS.length}</b><span>${t("АЧИВКИ")}</span></div>
    <div class="end-stat"><b>${locs}/${locTotal}</b><span>${t("ЛОКАЦИИ")}</span></div>`;
  $("ending").style.display = "flex";
  if (document.pointerLockElement) document.exitPointerLock?.();
  sfx("objective");
}
$("btnEndingAgain").onclick = () => location.reload();
$("btnEndingRoam").onclick = () => {
  endingOpen = false;
  $("ending").style.display = "none";
  lockPointer();
};
$("btnStart").onclick = () => {
  unlockAudio();
  startAmbient();
  sfx("ui");
  runStart = performance.now();
  started = true;
  $("start").style.display = "none";
  lockPointer();
};
// Ручное переключение языка — только на время сессии, чтобы автоопределение
// через SDK Яндекс Игр всегда оставалось приоритетным при следующем запуске.
$("langBtn").onclick = () => setLang(getLang() === "ru" ? "en" : "ru");
$("pause").style.display = "none";

// Мини-игра в шахте: после падения в яму игрок оказывается в вагонетке.
// Создаётся всегда: в обычной игре её запускает сюжет, в тестовых сценах —
// отдельная сцена «Шахта», чтобы поездку можно было проверить вручную.
const mine = createMine({
  scene, camera, player, toast,
  onAchievement: (name) => showAchievement(name),
  onFinish: () => {
    // В тестовой сцене финальный экран сюжета не нужен — просто предлагаем повтор.
    if (testScenes) { toast(t("Шахта пройдена! R — повторить")); return; }
    // Обвал — не конец, а вход в подземный акт. Экран «шахта пройдена»
    // больше не показываем: игрок продолжает путь в галерее.
    if (story) story.enterUnderground();
    underground.start();
  },
});

// Подземный акт: создаётся сразу, но включается только после обвала.
const underground = createUnderground({
  scene, player, camera, input, hud, toast,
  onAchievement: (name) => showAchievement(name),
  onEmerge: () => {
    // Река выводит к сухому руслу у лесного корабля. Сюжетная кислота уже
    // остановлена, поэтому поверхность снова безопасна и играбельна.
    postMine = true;
    const spot = (locations && locations.shipSpot) || { x: 15, z: 17 };
    // Выходим сбоку от корпуса, а не внутрь него: у корабля 7.6 м длины и
    // 3.2 м ширины, и прежний спавн оказывался в трюме.
    const sy = Math.atan2(HOUSE_POS.x - spot.x, HOUSE_POS.z - spot.z);
    // Выходим сбоку от корпуса, но на 8.5 м: вплотную тёмный борт занимал
    // пол-экрана и закрывал лес.
    const x = spot.x + Math.cos(sy) * 8.5;
    const z = spot.z - Math.sin(sy) * 8.5;
    const y = getHeight(x, z) + 0.6;
    player.mesh.position.set(x, y, z);
    player.st.spawn.copyFrom(player.mesh.position);
    player.st.vel.set(0, 0, 0);
    player.st.grounded = true;
    player.st.camY = y + 0.45;
    player.st.yaw = Math.atan2(HOUSE_POS.x - x, HOUSE_POS.z - z);
    player.st.pitch = 0;
    player.st.hp = Math.max(player.st.hp, 60);
    camera.position.set(x, y + 0.45, z);
    camera.rotation.set(0, player.st.yaw, 0);
    const sun = scene.getLightByName("sun");
    const hemi = scene.getLightByName("hemi");
    if (sun) sun.intensity = 1.2;
    if (hemi) hemi.intensity = 0.55;
    resetSurfaceSky();
    // Кислота отступила: лес снова безопасен, а столбы света показывают,
    // куда идти за необязательными локациями. Это превращает финал в начало
    // свободного исследования, а не в тупик.
    if (story) story.clearAcid();
    const beacons = locations?.revealAll ? locations.revealAll(180) : 0;
    if (story) story.showPostGoal();
    hud();
    showAchievement("На поверхности");
    if (toast) toast(beacons
      ? t("Кислота отступила. Световые столбы отметили места в лесу")
      : t("Кислота отступила. Лес снова свободен"));
    const hintEl = document.getElementById("hint");
    if (hintEl) hintEl.textContent = t("Вернуться к дому");
  },
});

// ---------- изолированные сцены ручного тестирования (?scene=...) ----------
// Без параметра testScenes === null: обычная игра не меняется.
const testScenes = new URLSearchParams(location.search).has("scene")
  ? createTestScenes({
      scene, player, camera, campfire, door, glass, mgr,
      hud, toast, buildCamera, mine, underground,
      autoStart: () => { started = true; $("start").style.display = "none"; },
      resetRuntime: () => {
        falling = false; fadeT = -1;
        postMine = false;
        $("fade").style.opacity = "0";
        mgr.monitorActive = false; mgr.yaw = 0; mgr.pitch = 0;
        $("camLabel").style.display = "none";
        $("monitorHelp").style.display = "none";
        input.f = input.b = input.l = input.r = input.jump = false;
        bow.drawing = false; bow.timer = 0;
        player.st.flash = 0;
        player.st.burnT = 0; player.st.burnTick = 0;
        burnParticles.stop(); $("burnFlash").style.opacity = "0";
        $("burnLabel").style.display = "none";
        resetHouseFire();
        $("dmgFlash").style.opacity = "0";
      },
    })
  : null;

// ---------- сюжет «Последний день в лесу» ----------
// В тестовых сценах сюжет не включается — там изолированные механики.
const story = testScenes ? null : createStory({ scene, camera, player, mgr, hud, toast, buildCamera, terrain, screen });
// Необязательные локации — только в обычной игре: тестовые сцены изолированы.
const locations = testScenes ? null : createLocations({
  scene, player, terrain, toast, hud,
  onAchievement: (name) => showAchievement(name),
});
const initialLoads = []; // .glb стартовых зверей — ждём их до снятия экрана загрузки
if (story) {
  // Здоровье не полное: мясо и костёр становятся необходимыми, а не декором.
  player.st.hp = 55;
  hud();
  // Рядом с домом: кролики на еду и хищники, которые реально опасны.
  initialLoads.push(
    spawnAnimal(scene, "rabbit", new BABYLON.Vector3(-13, getHeight(-13, -13) + 0.5, -13)),
    spawnAnimal(scene, "rabbit", new BABYLON.Vector3(-4, getHeight(-4, -17) + 0.5, -17)),
    spawnAnimal(scene, "fox", new BABYLON.Vector3(9, getHeight(9, -14) + 0.5, -14)),
    // Волк не должен агриться на игрока в первую же секунду у дома:
    // ставим его за границей 16 м, чтобы встреча была выбором, а не засадой.
    spawnAnimal(scene, "wolf", new BABYLON.Vector3(-24, getHeight(-24, 6) + 0.5, 6)),
  );
}

// ---------- экран загрузки ----------
const loadEl = $("loading");
let loadTarget = 0.04, loadStage = "Запуск…";
function setLoad(p, ru) {
  if (p > loadTarget) loadTarget = p;
  $("loadBar").style.width = (loadTarget * 100).toFixed(1) + "%";
  $("loadPct").textContent = Math.round(loadTarget * 100) + "%";
  if (ru) { loadStage = ru; $("loadText").textContent = t(ru); }
}
onLangChange(() => { $("loadText").textContent = t(loadStage); });

// ---------- цикл ----------
let last = performance.now();
engine.runRenderLoop(() => {
  const now = performance.now();
  // raw — реальное время кадра, dt — кламп для физики. Таймеры (жарка мяса)
  // идут по raw: на низком fps физика может тормозить, а секунды — нет.
  const raw = (now - last) / 1000;
  // Короткий hit-stop на убийстве: мир на мгновение замедляется, удар
  // «читается» телом. Гасим по реальному времени, чтобы пауза не залипала.
  const dt = Math.min(0.05, raw) * (hitStopT > 0 ? 0.18 : 1);
  if (hitStopT > 0) hitStopT = Math.max(0, hitStopT - raw);
  last = now;
  const flashScale = comfort.reduceFlash ? 0.22 : 1;
  updateInfected(terrain, now / 1000, player.mesh.position);
  if (!started || paused || endingOpen) { scene.render(); return; }

  // Монитор как в camera_manager._process: поворот стрелками/WASD 2.0 рад/с,
  // фид-камера = активная * yaw * pitch каждый кадр, экран гаснет без камер.
  // Горизонталь как у мыши игрока: A/← влево (yaw -), D/→ вправо (yaw +).
  if (mgr.monitorActive) {
    const rot = 2.0 * dt;
    let yaw = 0, pitch = 0;
    if (input.l) yaw -= rot;
    if (input.r) yaw += rot;
    if (input.f) pitch += rot;
    if (input.b) pitch -= rot;
    if (yaw !== 0 || pitch !== 0) monitorDid("rotate");
    mgr.yaw = clamp(mgr.yaw + yaw, -75 * Math.PI / 180, 75 * Math.PI / 180);
    mgr.pitch = clamp(mgr.pitch + pitch, -85 * Math.PI / 180, 85 * Math.PI / 180);
  }
  const activeCam = mgr.list[mgr.active];
  let feedDir = null;
  const camBroken = !!activeCam && (activeCam.__broken
    || !!(story && story.feedBroken && story.feedBroken(activeCam)));
  if (!activeCam || activeCam.isDisposed()) {
    // Камер нет — экран чёрный, texтура и RT не нужны.
    if (mgr.active !== -1) { mgr.active = -1; mgr.yaw = 0; mgr.pitch = 0; }
    if (mgr.marked !== -1 && !mgr.list[mgr.marked]) mgr.marked = -1;
    setScreenStandby();
    setFeedEnabled(false);
  } else if (mgr.monitorActive && camBroken) {
    // Камеру разъело кислотой: вместо леса — шум и «НЕТ СИГНАЛА».
    setScreenBroken();
    setFeedEnabled(false);
    $("camLabel").textContent = t("Камера {n} — нет сигнала", { n: mgr.active + 1 });
  } else if (mgr.monitorActive) {
    // Фид существует только внутри режима монитора.
    setScreenOn();
    setFeedEnabled(true);
    setFeedSky(!!(story?.zoneOutside?.(activeCam.position.x, activeCam.position.z)));
    const yawQ = BABYLON.Quaternion.RotationYawPitchRoll(activeCam.rotation.y + mgr.yaw, mgr.pitch, 0);
    feedDir = new BABYLON.Vector3(0, 0, -1).applyRotationQuaternion(yawQ);
    feedCam.position.copyFrom(activeCam.position);
    feedCam.setTarget(activeCam.position.add(feedDir));
    const mark = mgr.marked === mgr.active ? t(" — метка") : "";
    $("camLabel").textContent = t("Камера {n} из {m}{mark}",
      { n: mgr.active + 1, m: mgr.list.length, mark });
  } else {
    // Камеры есть, но мы снаружи: экран светится, фид не рендерится,
    // земля вокруг камеры не догружается.
    setScreenReady();
    setFeedEnabled(false);
  }
  if (mgr.screenMode === "ready") {
    const p = 0.7 + 0.3 * Math.sin(now * 0.006); // медленная пульсация «смотри сюда»
    screenMat.emissiveColor.set(0.9 * p, 0.95 * p, p);
  }
  // Шум «нет сигнала» перерисовываем редко — экран читается как сломанный.
  if (mgr.screenMode === "broken") {
    brokenT += raw;
    if (brokenT >= 0.12) { brokenT = 0; drawBrokenFeed(); }
  }
  // Земля грузится вокруг игрока, вокруг активной камеры монитора и конусом
  // вдоль её взгляда: без второго центра в кадре фида дыры, а дальше кольца
  // ±80м по направлению камеры — пустота (виден clearColor сцены).
  // Пересчитываем зоны только при реальном изменении: иначе каждый кадр
  // перебирались ~150 чанков и заново строился Set/конус даже когда всё стоит.
  const pp = player.mesh.position;
  let inMine = !!(mine && mine.active);
  const under = !!(underground && underground.active);
  const q = (v, s) => Math.round(v / s);
  const feedSig = feedDir
    ? `f${q(feedCam.position.x, 1)},${q(feedCam.position.z, 1)},${q(feedDir.x, 0.02)},${q(feedDir.z, 0.02)}`
    : "f-";
  const terrainSig = `p${Math.floor(pp.x / CHUNK_WORLD)},${Math.floor(pp.z / CHUNK_WORLD)}`
    + `|${q(pp.x, 4)},${q(pp.z, 4)}|${q(player.st.yaw, 0.05)},${q(player.st.pitch, 0.05)}`
    + `|${feedSig}|${mgr.monitorActive ? 2 : 4}`;
  if (!inMine && !under && terrainSig !== terrainKey) {
    terrainKey = terrainSig;
    updateTerrain(terrain, pp.x, pp.z,
      feedDir ? feedCam.position.x : null, feedDir ? feedCam.position.z : null,
      feedDir ? feedDir.x : null, feedDir ? feedDir.z : null,
      mgr.monitorActive ? 2 : undefined); // в мониторе игрок стоит: 5x5 вместо 9x9; фид — без изменений
    cullTerrainChunks(terrain, camera.position, camera.getDirection(new BABYLON.Vector3(0, 0, 1)),
      Math.floor(pp.x / 32), Math.floor(pp.z / 32),
      feedDir ? feedCam.position : null, feedDir);
  }
  if (debugOn) {
    debugT -= dt;
    if (debugT <= 0) {
      debugT = 0.5;
      let vis = 0, tot = 0;
      for (const [, ch] of terrain.chunks) { tot++; if (ch.visible) vis++; }
      $("debug").textContent =
        `fps ${engine.getFps().toFixed(0)} | pos ${player.mesh.position.x.toFixed(1)},${player.mesh.position.y.toFixed(1)},${player.mesh.position.z.toFixed(1)} | chunks ${vis}/${tot} | animals ${animals.length} | arrows ${arrows.length} | grounded ${player.st.grounded} | bake ${terrain.treeAtlasURL ? "RT-OK" : "FALLBACK " + (terrain.bakeError || "")}`;
    }
  }
  player.st.pitBlocked = !!(story && story.grateIntact);
  // После финиша шахты камеру/игрока больше не двигаем: иначе персонаж
  // проваливается в пустоту, пока показывается финальный экран.
  if (under) underground.update(dt);
  else if (!inMine && (!mine.finished || postMine)) updatePlayer(scene, player, camera, input, dt, mgr.monitorActive);
  if (!under) pushOutOfTrees(terrain, player.mesh.position);
  updateDoor(door, player.mesh.position, dt);
  // _update_looking каждый кадр (луч 5м до монитора) + хинты как в _update_hud
  // Сначала дешёвая дистанция — луч пускаем только когда цель реально рядом.
  screen.computeWorldMatrix();
  const screenPos = screen.getAbsolutePosition();
  const nearMonitor = !mgr.monitorActive
    && BABYLON.Vector3.DistanceSquared(camera.position, screenPos) < 25;
  const lookingAtMonitor = nearMonitor && !!rayFromCam(5, (m) => m.metadata?.kind === "monitor").pickedMesh;
  const nearFire = BABYLON.Vector3.DistanceSquared(pp, campfire.pos) < 25 * 25;
  const lookingAtCampfire = BABYLON.Vector3.DistanceSquared(camera.position, campfire.pos) < 30
    && !!rayFromCam(4.5, (m) => m.metadata?.kind === "campfire").pickedMesh;
  // Горение в костре: в огне поджигаем заново, после выхода пламя держится
  // ещё ~2.2 с и каждые 0.5 с снимает 4 HP.
  const fireDx = pp.x - campfire.pos.x, fireDz = pp.z - campfire.pos.z;
  const inFire = fireDx * fireDx + fireDz * fireDz < 1.0 * 1.0
    && pp.y > campfire.pos.y - 0.5 && pp.y < campfire.pos.y + 1.5;
  if (inFire && player.st.burnT <= 0) toast(t("Вы загорелись!"));
  if (inFire) player.st.burnT = 2.2;
  if (player.st.burnT > 0) {
    player.st.burnT = Math.max(0, player.st.burnT - raw);
    player.st.burnTick -= raw;
    if (player.st.burnTick <= 0) {
      player.st.burnTick = 0.5;
      damagePlayer(player, 4, hud, false);
    }
  } else player.st.burnTick = 0;
  if (player.st.burnT > 0 && !burnParticles.isStarted()) burnParticles.start();
  else if (player.st.burnT <= 0 && burnParticles.isStarted()) burnParticles.stop();
  const burning = player.st.burnT > 0;
  $("burnFlash").style.opacity = burning
    ? ((0.42 + 0.18 * Math.sin(now * 0.018)) * flashScale).toFixed(3) : "0";
  $("burnLabel").style.display = burning ? "block" : "none";
  // Визуальная подсказка прямо на стволе: светящийся кружок в точке крепления.
  // Возле сюжетной цели кружок не показываем — он перекрывал слизь и
  // подсказку «поковырять стрелой», игрок тянулся вешать камеру вместо сюжета.
  const storyAim = story ? story.navTarget() : null;
  const nearStoryAim = !!storyAim && !mgr.monitorActive
    && BABYLON.Vector3.DistanceSquared(camera.position, storyAim) < 9 * 9;
  const treeHit = !mgr.monitorActive && !nearStoryAim && treeNear(camera.position, 6)
    ? rayFromCam(5, (m) => m.metadata?.kind === "tree") : null;
  const canHangCamera = !nearStoryAim && mgr.list.length < 5 && !!treeHit?.pickedMesh
    && Math.abs(treeHit.getNormal(true).y) < 0.6;
  if (canHangCamera) {
    const n = treeHit.getNormal(true);
    const pulse = 0.9 + 0.15 * Math.sin(now * 0.008);
    camAimDisc.position.copyFrom(treeHit.pickedPoint.add(n.scale(0.02)));
    BABYLON.Quaternion.FromUnitVectorsToRef(_camAimUp, n, camAimQ);
    camAimDisc.rotationQuaternion.copyFrom(camAimQ);
    camAimDisc.scaling.set(pulse, 1, pulse);
    camAimDisc.setEnabled(true);
  } else camAimDisc.setEnabled(false);
  const locHint = locations ? locations.hint() : "";
  if (mgr.monitorActive) $("hint").textContent = "";
  else if (under) $("hint").textContent = t(underground.hint());
  else if (story && story.pokeHint()) $("hint").textContent = t("E — поковырять слизь стрелой");
  else if (story && story.grateHint()) $("hint").textContent = t("E — расплавить решётку смолой");
  else if (locHint) $("hint").textContent = t(locHint);
  else if (lookingAtMonitor && mgr.list.length) $("hint").textContent = t("E — посмотреть камеры");
  else if (lookingAtCampfire) {
    $("hint").textContent = campfire.phase === "cooking"
      ? t("Мясо жарится… {n}с", { n: Math.max(0, Math.ceil(COOK_TIME - campfire.t)) })
      : campfire.phase === "ready"
        ? t("ЛКМ — съесть жареное мясо")
        : player.st.meat > 0 ? t("ЛКМ — пожарить мясо") : t("Костёр: нет сырого мяса");
  }
  else if (canHangCamera) $("hint").textContent = t("E — повесить камеру на ствол");
  else if (treeHit?.pickedMesh && mgr.list.length >= 5) $("hint").textContent = t("Камеры: 5 / 5");
  else if (doorLookedAt()) $("hint").textContent = t("E — открыть/закрыть дверь");
  else if (postMine) $("hint").textContent = t("Вернуться к дому");
  else $("hint").textContent = "";

  // Дальние источники света и частицы выключаем: свет участвует в шейдерах
  // всех мешей, а симуляция частиц идёт каждый кадр даже вне вида.
  const nearPit = Math.hypot(pp.x - pit.trigger.x, pp.z - pit.trigger.z) < 20 && pp.y > -25;
  setLight(lamp, BABYLON.Vector3.DistanceSquared(pp, screenPos) < 14 * 14 && pp.y > -5);
  setLight(campfire.light, nearFire);
  setLight(pit.glow, nearPit);
  setLight(pit.glow2, nearPit);
  setLight(mine.light, inMine);
  setParticles(campfire.fire, nearFire);
  setParticles(campfire.smoke, nearFire);
  setParticles(pit.motes, nearPit);

  // Под землёй стрелять нельзя: убираем лук и прицел, чтобы они не занимали
  // пол-экрана в тесных залах.
  bow.root.setEnabled(!under);
  $("crosshair").style.display = under ? "none" : "block";
  $("camChip").style.display = under ? "none" : "inline-flex";
  updateBow(bow, dt);
  // Полоска силы натяжения: видна только пока держат ЛКМ. На полной
  // натяжке подсвечивается — это сигнал «отпускай, выстрел максимальный».
  const drawMeter = $("drawMeter");
  if (bow.drawing && !under) {
    const p = Math.min(1, bow.timer / 1.2);
    drawMeter.style.display = "block";
    $("drawMeterFill").style.width = (p * 100).toFixed(1) + "%";
    drawMeter.classList.toggle("full", p >= 0.96);
    if (p >= 0.96 && !bowWasFull) sfx("bowFull");
    bowWasFull = p >= 0.96;
  } else {
    if (drawMeter.style.display !== "none") drawMeter.style.display = "none";
    drawMeter.classList.remove("full");
    bowWasFull = false;
  }
  updateArrows(scene, dt, animals, glass, player, explodeCamera,
    (burning, pos) => { if (burning) igniteHouse(pos); },
    () => showAchievement("Попал в себя!"),
    (an, pos) => {
      showHitMark(!!an.st.dead);
      if (pos) hitPuffAt(scene, pos, "flesh");
      if (an.st.dead) { hitStopT = 0.06; sfx("hitMark"); }
    });
  if (mine) {
    inMine = mine.active;
    if (inMine) mine.update(dt);
    inMine = mine.active;
    if (inMine) $("hint").textContent = mine.hint;
  }
  // Под землёй и в шахте костра нет — подсказка про мясо там была бы ложью.
  lowHpPlace = under ? "under" : (inMine ? "mine" : "surface");
  updateMeats(scene, dt, player, hud);
  updateResins(scene, dt, player, toast);
  updateAnimals(scene, dt, player, hud);
  if (story) story.update(dt);

  // ---------- HUD-состояние: кислота, локации, низкое здоровье ----------
  if (locations) locFound = locations.foundCount;
  const zoneInfo = story ? story.zoneInfo(pp.x, pp.z) : null;
  const acidOutside = !!zoneInfo?.outside && !under;
  $("acidWarn").style.display = acidOutside ? "block" : "none";
  $("acidVignette").style.opacity = acidOutside ? "0.55" : "0";
  if (acidOutside) {
    $("acidText").textContent = t("КИСЛОТА · до безопасной зоны {n} м",
      { n: Math.max(1, Math.ceil(zoneInfo.gap)) });
  }
  const lowHpNow = !under && player.st.hp <= 30 && player.st.hp > 0;
  $("lowHp").style.opacity = lowHpNow
    ? ((0.45 + 0.22 * Math.sin(now * 0.004)) * flashScale).toFixed(3) : "0";
  // Сердцебиение на низком HP: тихий, но настойчивый сигнал, что пора к костру.
  if (lowHpNow) {
    lowHpBeatT -= raw;
    if (lowHpBeatT <= 0) { lowHpBeatT = 0.95; sfx("lowHealth"); }
  } else lowHpBeatT = 0;
  updateWarnLine();
  $("locCount").textContent = `${locFound} / ${locTotal}`;
  // Первый подбор мяса — единственный момент, когда стоит объяснить цикл
  // «мясо → костёр → лечение». Дальше игрок уже знает.
  if (!meatTaught && player.st.meat > 0) {
    meatTaught = true;
    toast(t("Мясо. Пожарьте его у костра (ЛКМ) и съешьте — здоровье восстановится"));
    mgr.toastT = 5;
  }
  // Смерть: короткое затемнение и текст, чтобы респавн не выглядел телепортом.
  if (player.st.justDied) {
    player.st.justDied = false;
    $("fade").style.opacity = "0.85";
    setTimeout(() => { $("fade").style.opacity = "0"; }, 520);
    toast(t("Вы погибли. Очнулись на поверхности"));
  }
  // Финал: вернулся к дому после подземелья.
  if (postMine && !endingShown
    && Math.hypot(pp.x - HOUSE_POS.x, pp.z - HOUSE_POS.z) < 5.5) {
    showEnding();
  }

  if (locations) locations.update(dt,
    inMine || under || !!(story && (story.state.inMine || story.state.melting
      || (story.state.completed && !postMine))));
  updateCameraDamage(dt);
  updateCampfire(campfire, raw);
  updateHouseFire(dt, now / 1000);
  if (campfire.readyFlash) { campfire.readyFlash = false; toast(t("Жареное мясо готово — тыкни по костру")); }

  // спавн wildlife для монитора: только в режиме монитора, 4-9с, шанс 45%, 3-7м в конусе
  // В тестовых сценах случайные звери не нужны — они портили бы начальное состояние.
  if (!testScenes && mgr.monitorActive && mgr.list[mgr.active]) {
    wildT -= dt;
    if (wildT <= 0) {
      wildT = 4 + Math.random() * 5;
      const alive = animals.length;
      if (alive < 8 && Math.random() < 0.45) {
        const cam = mgr.list[mgr.active];
        const fwd = new BABYLON.Vector3(Math.sin(cam.rotation.y + Math.PI), 0, Math.cos(cam.rotation.y + Math.PI));
        for (let k = 0; k < 8; k++) {
          const ang = (Math.random() - 0.5) * 2 * 0.7;
          const r = 3 + Math.random() * 4;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const x = cam.position.x + (fwd.x * ca - fwd.z * sa) * r;
          const z = cam.position.z + (fwd.x * sa + fwd.z * ca) * r;
          if (Math.hypot(x + 8, z + 5) < 5) continue;
          spawnAnimal(scene, pickKind(), new BABYLON.Vector3(x, getHeight(x, z) + 0.5, z));
          break;
        }
      }
    }
  }
  // спавн леса: 20-40с, шанс 30%, кольцо 15-40м, деспавн 60м
  if (!testScenes) {
    forestT -= dt;
    if (forestT <= 0) {
      forestT = 20 + Math.random() * 20;
      if (animals.length < 8 && Math.random() < 0.3) {
        for (let k = 0; k < 20; k++) {
          const a = Math.random() * Math.PI * 2, r = 15 + Math.random() * 25;
          const x = player.mesh.position.x + Math.cos(a) * r;
          const z = player.mesh.position.z + Math.sin(a) * r;
          if (Math.hypot(x + 8, z + 5) < 12) continue;
          spawnAnimal(scene, pickKind(), new BABYLON.Vector3(x, getHeight(x, z) + 0.5, z));
          break;
        }
      }
    }
  }
  // деспавн далеко
  for (let i = animals.length - 1; i >= 0; i--) {
    const an = animals[i];
    if (!an.st.dead && an.mesh.position.subtract(player.mesh.position).length() > 60) {
      an.mesh.dispose(); an.disposed = true; animals.splice(i, 1);
    }
  }

  if (mgr.toastT > 0) { mgr.toastT -= dt; if (mgr.toastT <= 0) $("toast").style.display = "none"; }
  // Указатель цели: только «левее / правее». Длина стрелки показывает,
  // насколько сильно нужно повернуться; почти по центру — указатель скрыт.
  const nav = $("navArrow");
  const navShape = $("navArrowShape");
  const mark = $("targetMark");
  const rawStoryTarget = story ? story.navTarget() : null;
  const storyTarget = rawStoryTarget && inHouse(pp) && !inHouse(rawStoryTarget)
    ? doorGuide : rawStoryTarget;
  const markedCam = mgr.marked >= 0 ? mgr.list[mgr.marked] : null;
  // Диод на самой модели: у помеченной камеры он мигает бирюзовым —
  // метку «Камера» легко связать с конкретным устройством в мире.
  for (let i = 0; i < mgr.list.length; i++) {
    const c = mgr.list[i];
    if (!c?.ledMat || c.isDisposed()) continue;
    if (i === mgr.marked) {
      const p = 0.55 + 0.45 * Math.sin(now * 0.006);
      c.ledMat.emissiveColor.set(0.2 * p, p, 0.85 * p);
      c.__wasMarked = true;
    } else if (c.__wasMarked) {
      c.ledMat.emissiveColor.set(1, 0, 0);
      c.__wasMarked = false;
    }
  }
  const postTarget = postMine
    ? new BABYLON.Vector3(HOUSE_POS.x, getHeight(HOUSE_POS.x, HOUSE_POS.z) + 0.5, HOUSE_POS.z)
    : null;
  const navTarget = (under ? underground.navTarget() : null)
    || postTarget || storyTarget || (markedCam ? markedCam.position : null);
  // Дистанция до цели в сюжетной панели: помогает понять, сколько ещё идти.
  const distEl = document.getElementById("storyDist");
  if (distEl) {
    if (navTarget && !mgr.monitorActive && !inMine) {
      const d = Math.round(Math.hypot(navTarget.x - camera.position.x,
        navTarget.z - camera.position.z));
      if (d !== storyDistShown || !distEl.textContent) {
        storyDistShown = d;
        distEl.textContent = t("До цели: {n} м", { n: d });
      }
    } else if (storyDistShown !== -1) {
      storyDistShown = -1;
      distEl.textContent = "";
    }
  }
  const W = engine.getRenderWidth(), H = engine.getRenderHeight();
  const camFwd = camera.getDirection(new BABYLON.Vector3(0, 0, 1));
  if (navTarget && !mgr.monitorActive && !inMine) {
    const to = navTarget.subtract(camera.position); to.y = 0;
    const fwd = camera.getDirection(new BABYLON.Vector3(0, 0, 1)); fwd.y = 0;
    const right = camera.getDirection(new BABYLON.Vector3(1, 0, 0)); right.y = 0;
    if (to.lengthSquared() > 1e-4 && fwd.lengthSquared() > 1e-4) {
      to.normalize(); fwd.normalize(); right.normalize();
      // atan2(<вправо>, <вперёд>): минус — цель слева, плюс — справа.
      const angle = Math.atan2(BABYLON.Vector3.Dot(to, right),
        BABYLON.Vector3.Dot(to, fwd));
      const abs = Math.abs(angle);
      if (abs < 0.12) {
        nav.style.display = "none";
      } else {
        nav.style.width = Math.round(46 + 110 * Math.min(1, (abs - 0.12) / (Math.PI * 0.62))) + "px";
        navShape.style.transform = angle < 0 ? "scaleX(-1)" : "scaleX(1)";
        nav.style.display = "block";
      }
    } else nav.style.display = "none";

    // Сама цель тоже помечена: пульсирующий ромб висит прямо на объекте,
    // когда он впереди и в кадре. За спиной/за краем экрана метку не рисуем.
    const inFront = BABYLON.Vector3.Dot(navTarget.subtract(camera.position), camFwd) > 0;
    const v = BABYLON.Vector3.Project(navTarget, BABYLON.Matrix.Identity(),
      scene.getTransformMatrix(), camera.viewport.toGlobal(W, H));
    if (inFront && v.z > 0 && v.z < 1 && v.x > 26 && v.x < W - 26 && v.y > 26 && v.y < H - 26) {
      mark.style.left = Math.round(v.x) + "px";
      mark.style.top = Math.round(v.y) + "px";
      mark.style.display = "block";
    } else mark.style.display = "none";
  } else {
    nav.style.display = "none";
    mark.style.display = "none";
  }

  // Метка на помеченной камере — отдельный бирюзовый кружок с «M», чтобы
  // не путать её с жёлтым ромбом сюжетной цели. В режиме монитора камеру
  // не видно (мы смотрим её глазами), поэтому метку там не рисуем.
  const camMark = $("camMark");
  if (markedCam && !markedCam.isDisposed() && !mgr.monitorActive && !inMine && !under) {
    camMarkPos.copyFrom(markedCam.position);
    camMarkPos.y += 0.7;
    const inFront = BABYLON.Vector3.Dot(camMarkPos.subtract(camera.position), camFwd) > 0;
    const v = BABYLON.Vector3.Project(camMarkPos, BABYLON.Matrix.Identity(),
      scene.getTransformMatrix(), camera.viewport.toGlobal(W, H));
    if (inFront && v.z > 0 && v.z < 1 && v.x > 48 && v.x < W - 48 && v.y > 22 && v.y < H - 22) {
      camMark.style.left = Math.round(v.x) + "px";
      camMark.style.top = Math.round(v.y) + "px";
      camMark.style.display = "block";
    } else camMark.style.display = "none";
  } else camMark.style.display = "none";

  // яма: падение в триггер -> fade 0.9с -> вагонетка в шахте
  if (!inMine && !(story && story.grateIntact)) {
    const d = Math.hypot(player.mesh.position.x - pit.trigger.x, player.mesh.position.z - pit.trigger.z);
    const dy = Math.abs(player.mesh.position.y - pit.trigger.y);
    if (!falling && d < pit.triggerR && dy < pit.triggerH / 2) { falling = true; fadeT = 0; }
  }
  if (fadeT >= 0) {
    fadeT += dt / 0.9;
    $("fade").style.opacity = Math.min(1, fadeT);
    if (fadeT >= 1) {
      fadeT = -1; falling = false;
      // Падаем в вагонетку и катимся по шахте.
      mine.start();
      if (story) story.notifyCave();
      setTimeout(() => $("fade").style.opacity = 0, 300);
    }
  }

  // Удары зверей: накопленная красная вспышка постепенно гаснет.
  // Гасим по реальному времени (raw), иначе на низком fps красный экран висит.
  if (player.st.flash > 0) player.st.flash = Math.max(0, player.st.flash - 0.16 * raw);
  $("dmgFlash").style.opacity = (player.st.flash * flashScale).toFixed(3);

  scene.render();
});
addEventListener("resize", () => engine.resize());

// ---------- снятие экрана загрузки ----------
// Каждый этап ограничен таймаутом: если ресурс «завис», игра всё равно
// покажется (с фолбэком), а не останется навсегда под заставкой.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const limited = (p, ms) => Promise.race([p, wait(ms)]).catch(() => {});
async function runLoading() {
  try {
    setLoad(0.12, "Загружаем текстуры…");
    await limited(scene.whenReadyAsync?.() ?? Promise.resolve(), 8000);
    setLoad(0.38, "Запекаем лес…");
    await limited(terrain.ready ?? Promise.resolve(), 8000);
    setLoad(0.68, "Грузим модели зверей…");
    await limited(Promise.allSettled(initialLoads), 8000);
    setLoad(0.92, "Почти готово…");
    // пара кадров, чтобы всё уже готовое попало в первый видимый кадр.
    // Ограничиваем и их: в фоновой вкладке rAF может не приходить вовсе.
    await limited(new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), 1500);
    setLoad(1, "Готово");
  } catch (e) {
    console.warn("loading:", e);
  } finally {
    loadEl.classList.add("hidden");
    setTimeout(() => {
      loadEl.style.display = "none";
      if (!started) $("start").style.display = "flex";
    }, 450);
  }
}
runLoading();

// Доступ для автотестов Playwright — только с ?test=1, в обычной игре не создаётся.
if (new URLSearchParams(location.search).has("test")) {
  window.__game = { scene, camera, player, hud, campfire, campfireInteract,
    damagePlayer, damageAnimal, getHeight, terrain, animals, meats, arrows, mgr,
    testScenes, mine, locations, underground, story, input, shootArrow, updateArrows, bow,
    showAchievement, showEnding, resetSurfaceSky,
    audio: { unlockAudio, startAmbient, sfx, isMuted, toggleMuted }, BABYLON };
}
