// ---------- Main menu: the faint door of light (owner's pick, Dec 12 2026) ----------
// On the menu screens made only of word buttons (.main-menu-actions: main, Play, Arcade, Options, Quit) the dark
// doorway behind the buttons turns into a faint, blurred door of white light ("Πιο αχνή" on the "DEARTH — το φως
// στο τούνελ" page) and the buttons turn black (red on hover, as everywhere). Screens with framed content
// (Settings, Records, Load Run...) keep the dark doorway so their text stays readable.
// Effects picked on the "DEARTH — εφέ για την αχνή πόρτα" page: candle flicker (as on the page: the owner tried it
// stronger and went back), fog drifting across the door, lit only while it is in front of it (the dust that floated in the light was taken out
// again: the owner did not like the bright specks), an opening when the menu first shows (once per launch), a little more
// light while a button is hovered, film grain and a vignette over the whole menu.
const MENU_DOOR_LIGHT = { alpha: 0.42, flicker: 0.07, flickerFast: 0.04, dipFrom: 0.86, dipDepth: 2.2, hover: 0.32, introMs: 2600,
  // fog, as picked on the "DEARTH — ομίχλη στο μενού" page: wisps across the door, amount 1.1x, strength 0.7x, speed 0.7x, size 0.8x, blur 0.8x
  fog: 8, fogAlpha: 0.154, fogSpeed: 0.7, fogSize: 0.8, fogBlur: 17.6,
  // souls, as picked on the "DEARTH — ψυχές προς την πόρτα" page: amount 70 (190 at first), speed 0.2x, pull 1.7x, swirl 0.4,
  // size 2.4x, blur 2.75, brightness 0.45, no trail, flicker 0.55, bone, from everywhere, behind the figures;
  // a soul dissolves as it reaches the door's edge, it is never seen over the light (owner)
  souls: 70, soulSpeed: 0.2, soulPull: 1.7, soulSwirl: 0.4, soulSize: 2.4, soulBlur: 2.75, soulBright: 0.45, soulFlicker: 0.55 };
// switched off (owner, Dec 13 2026, with the red turning background back): every menu screen has the dark doorway
// and white buttons again, as before Dec 12; the light door's effects (flicker, fog, souls, opening, hover light)
// only run with it, so they are off too. Grain, vignette and the souls counter stay. true brings the light door back.
const MENU_DOOR_LIGHT_ON = false;
const menuDoorFx = { running: false, last: 0, t: 0, intro: 1, introPlayed: false, hoverK: 0, fog: null, soulsLabel: "", soulsAt: 0, souls: null, soulLayer: null, grainAt: 0, filmAt: 0 };

// its own random numbers, so drawing the menu never moves the game's Math.random (seeded runs, text snapshot)
let menuDoorSeed = 0x9e3779b9;
function menuDoorRandom() {
  menuDoorSeed = (menuDoorSeed + 0x6D2B79F5) | 0;
  let t = Math.imul(menuDoorSeed ^ menuDoorSeed >>> 15, 1 | menuDoorSeed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function menuDoorEase(x) { return 1 - (1 - x) ** 3; }
function menuDoorHash(x) { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function menuDoorNoise(x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return menuDoorHash(i) * (1 - u) + menuDoorHash(i + 1) * u;
}

// light door on screens that are only word buttons; called from fitMenuDoor on every menu layout
function applyMenuDoorMode(panel) {
  const door = document.querySelector(".menu-door");
  const menu = document.querySelector(".main-menu");
  const root = panel && panel.firstElementChild;
  const light = MENU_DOOR_LIGHT_ON && !!root && root.matches(".main-menu-actions");
  if (door) door.classList.toggle("door-light", light);
  if (menu) menu.classList.toggle("menu-door-light", light);
  if (light && !menuDoorFx.introPlayed) {
    menuDoorFx.introPlayed = true;
    if (!menuReducedMotion()) menuDoorFx.intro = 0;
  }
  if (door && light && menuReducedMotion()) door.style.opacity = String(MENU_DOOR_LIGHT.alpha);
  startMenuDoorFx();
}

// film grain: one noise tile made once, moved about 24 times a second
function menuGrainTile() {
  if (menuDoorFx.grainUrl) return menuDoorFx.grainUrl;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d"), im = x.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = menuDoorRandom() < 0.6 ? 0 : menuDoorRandom() * 255;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
    im.data[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  menuDoorFx.grainUrl = c.toDataURL();
  return menuDoorFx.grainUrl;
}

function menuDoorDraw(door, a, dt) {
  const canvas = document.querySelector(".menu-door-dust");
  if (!canvas) return;
  const stage = canvas.parentElement;
  const scale = stage.getBoundingClientRect().width / MENU_ART_W || 1;
  const k = Math.min(1.5, (window.devicePixelRatio || 1) * scale);
  const cw = Math.round(MENU_ART_W * k), ch = Math.round(MENU_ART_H * k);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const c = canvas.getContext("2d");
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cw, ch);
  if (!door.classList.contains("door-light")) return;
  c.setTransform(k, 0, 0, k, 0, 0);
  const w = door.offsetWidth, h = door.offsetHeight, cx = door.offsetLeft + w / 2, cy = door.offsetTop + h * 0.55;
  const t = menuDoorFx.t, bright = Math.min(1.4, a / MENU_DOOR_LIGHT.alpha);
  // fog: soft wisps drifting to and fro across the door, lit only where the door's light reaches them
  if (!menuDoorFx.fog) menuDoorFx.fog = Array.from({ length: MENU_DOOR_LIGHT.fog }, () => ({
    u: (menuDoorRandom() - 0.5) * 3.2, v: menuDoorRandom() * 0.75 - 0.6, // upper door and buttons, not the floor (owner)
    r: (0.33 + menuDoorRandom() * 0.37) * MENU_DOOR_LIGHT.fogSize,
    vu: (0.04 + menuDoorRandom() * 0.06) * MENU_DOOR_LIGHT.fogSpeed * (menuDoorRandom() < 0.5 ? -1 : 1)
  }));
  c.save();
  c.filter = `blur(${(MENU_DOOR_LIGHT.fogBlur * k).toFixed(1)}px)`;
  for (const f of menuDoorFx.fog) {
    f.u += f.vu * dt;
    if (f.u < -1.6) f.vu = Math.abs(f.vu);
    if (f.u > 1.6) f.vu = -Math.abs(f.vu);
    const light = Math.max(0, 1 - Math.hypot(f.u / 0.75, f.v / 0.62));
    if (light <= 0) continue;
    c.fillStyle = `rgba(225,218,204,${(MENU_DOOR_LIGHT.fogAlpha * light * (0.6 + 0.4 * bright)).toFixed(3)})`;
    c.beginPath();
    c.ellipse(cx + f.u * w, cy + f.v * h, f.r * w * 1.4, f.r * w * 0.6, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  menuDoorSouls(c, k, cw, ch, cx, cy, w, h, dt, Math.min(1, bright));
}

// a soul starts anywhere on the stage (half of them at its edges) and drifts to the door, faster as it nears it
function menuDoorNewSoul(first) {
  const R = menuDoorRandom, W = MENU_ART_W, H = MENU_ART_H;
  let x = R() * W, y = R() * H;
  if (!first && R() < 0.5) {
    const side = Math.floor(R() * 4);
    x = side === 0 ? -20 : side === 1 ? W + 20 : R() * W;
    y = side === 2 ? -20 : side === 3 ? H + 20 : R() * H;
  }
  return { x, y, r: 0.8 + R() * 1.4, ph: R() * 7, tw: 0.8 + R() * 1.6, age: 0, dir: R() < 0.5 ? -1 : 1 };
}

function menuDoorSouls(c, k, cw, ch, cx, cy, w, h, dt, light) {
  const L = MENU_DOOR_LIGHT, f = menuDoorFx, t = f.t;
  if (!f.souls) f.souls = Array.from({ length: L.souls }, () => menuDoorNewSoul(true));
  if (!f.soulLayer) f.soulLayer = document.createElement("canvas");
  const layer = f.soulLayer;
  if (layer.width !== cw || layer.height !== ch) { layer.width = cw; layer.height = ch; }
  const lc = layer.getContext("2d");
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.clearRect(0, 0, cw, ch);
  lc.setTransform(k, 0, 0, k, 0, 0);
  const maxD = Math.hypot(MENU_ART_W, MENU_ART_H) * 0.6;
  // the door's edge, as an ellipse around its light
  const rx = w * 0.62, ry = h * 0.55;
  for (let i = 0; i < f.souls.length; i++) {
    const s = f.souls[i];
    const dx = cx - s.x, dy = cy - s.y, d = Math.hypot(dx, dy) || 1;
    const v = 22 * L.soulSpeed * (1 + L.soulPull * Math.pow(Math.max(0, 1 - d / maxD), 2) * 4);
    const wob = Math.sin(t * 0.6 + s.ph) * 0.35;
    const tx = -dy / d * s.dir, ty = dx / d * s.dir;
    s.x += (dx / d * (1 - wob * 0.2) + tx * (L.soulSwirl + wob * 0.15)) * v * dt;
    s.y += (dy / d * (1 - wob * 0.2) + ty * (L.soulSwirl + wob * 0.15)) * v * dt;
    s.age += dt;
    const edge = Math.hypot((s.x - cx) / rx, (s.y - cy) / ry);
    if (edge < 1) { f.souls[i] = menuDoorNewSoul(false); continue; }
    const fadeOut = Math.min(1, (edge - 1) / 0.12); // gone the moment it reaches the door, no long fade before it
    const flick = 1 - L.soulFlicker * 0.5 * (1 + Math.sin(t * s.tw * 3 + s.ph));
    const alpha = L.soulBright * Math.min(1, s.age / 1.2) * flick * fadeOut * light;
    if (alpha <= 0.01) continue;
    lc.fillStyle = `rgba(233,227,214,${alpha.toFixed(3)})`;
    lc.beginPath();
    lc.arc(s.x, s.y, s.r * L.soulSize, 0, Math.PI * 2);
    lc.fill();
  }
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.filter = `blur(${(L.soulBlur * k).toFixed(2)}px)`;
  c.globalCompositeOperation = "lighter";
  c.drawImage(layer, 0, 0);
  c.restore();
}

// "Souls arrived today": people who have died worldwide since the player's midnight, at the UN's rate for the year
// (World Population Prospects 2024, medium projection), the way live counters estimate it; offline, no data fetched
const MENU_DEATHS_PER_YEAR = { 2026: 63637314, 2027: 64625684, 2028: 65677933 };
function menuSoulsToday(now = new Date()) {
  const y = now.getFullYear();
  const perYear = MENU_DEATHS_PER_YEAR[y] || MENU_DEATHS_PER_YEAR[2028] * (1 + 0.016 * (y - 2028));
  const yearSeconds = (new Date(y + 1, 0, 1) - new Date(y, 0, 1)) / 1000;
  const midnight = new Date(y, now.getMonth(), now.getDate());
  return Math.floor((now - midnight) / 1000 * perYear / yearSeconds);
}

function updateMenuSoulsCount(nowMs) {
  const box = document.querySelector(".menu-souls-count");
  if (!box) return;
  if (nowMs && nowMs - menuDoorFx.soulsAt < 200) return;
  menuDoorFx.soulsAt = nowMs || 0;
  const label = t("menu.soulsToday");
  if (label !== menuDoorFx.soulsLabel) { menuDoorFx.soulsLabel = label; box.querySelector("span").textContent = label; }
  const lang = typeof currentLang === "function" ? currentLang() : "en";
  box.querySelector("b").textContent = menuSoulsToday().toLocaleString(lang === "zh-Hans" ? "zh-CN" : lang);
}

function menuDoorFrame(now) {
  const backdrop = document.querySelector(".menu-backdrop");
  if (!backdrop || !backdrop.isConnected || document.hidden) {
    menuDoorFx.running = false;
    return;
  }
  const f = menuDoorFx;
  const dt = Math.max(0, Math.min(0.05, (now - f.last) / 1000));
  f.last = now;
  f.t += dt;
  const t = f.t;
  const L = MENU_DOOR_LIGHT;
  // grain moves about 24 times a second
  updateMenuSoulsCount(now);
  const grain = backdrop.querySelector(".menu-grain");
  if (grain && now - f.grainAt > 42) {
    f.grainAt = now;
    grain.style.backgroundPosition = `${Math.floor(menuDoorRandom() * 256)}px ${Math.floor(menuDoorRandom() * 256)}px`;
  }
  // old film (Settings > Display > Menu old film, on by default; owner's pick from the "DEARTH — εφέ για το μενού"
  // page, Dec 13 2026): two scratches jump about 11 times a second and the light flickers (not with reduced flashes)
  const film = backdrop.querySelector(".menu-film");
  if (film && document.body.classList.contains("menu-film-on") && now - f.filmAt > 90) {
    f.filmAt = now;
    for (const scratch of film.querySelectorAll("i")) {
      scratch.style.left = `${(5 + menuDoorRandom() * 90).toFixed(1)}%`;
      scratch.style.opacity = menuDoorRandom() < 0.55 ? (0.3 + menuDoorRandom() * 0.7).toFixed(2) : "0";
    }
    const flicker = film.querySelector("b");
    if (flicker) flicker.style.opacity = document.body.classList.contains("reduce-flashes") ? "0" : (menuDoorRandom() * 0.08).toFixed(3);
  }
  const door = document.querySelector(".menu-door");
  const panel = document.querySelector(".main-menu-panel");
  if (door && door.classList.contains("door-light")) {
    // the opening: a thin line of light widens into the door, then the buttons come in
    let open = 1, buttons = 1, fade = 1;
    if (f.intro < 1) {
      f.intro = Math.min(1, f.intro + dt * 1000 / L.introMs);
      open = menuDoorEase(Math.min(1, f.intro / 0.75));
      buttons = Math.max(0, (f.intro - 0.55) / 0.45);
      fade = Math.min(1, f.intro * 2);
    }
    door.style.transform = open < 1 ? `scaleX(${Math.max(0.015, open).toFixed(4)})` : "";
    if (panel) panel.style.opacity = buttons < 1 ? buttons.toFixed(3) : "";
    // candle flicker, with now and then a deeper dip
    let a = L.alpha * (1 + L.flicker * (menuDoorNoise(t * 3.3) - 0.5) * 2 + L.flickerFast * (menuDoorNoise(t * 11) - 0.5) * 2);
    const dip = menuDoorNoise(t * 0.4 + 9);
    if (dip > L.dipFrom) a *= 1 - (dip - L.dipFrom) * L.dipDepth;
    // a little more light while a button is hovered or selected with the keys
    const hovered = !!document.querySelector(".main-menu-actions > .menu-button:hover, .main-menu-actions > .menu-button.nav-hover, .main-menu-actions > .menu-button:focus-visible");
    f.hoverK += ((hovered ? 1 : 0) - f.hoverK) * Math.min(1, dt * 4);
    a *= (1 + L.hover * f.hoverK) * fade;
    door.style.opacity = Math.max(0, Math.min(1, a)).toFixed(3);
    menuDoorDraw(door, a, dt);
  } else {
    if (door) { door.style.opacity = ""; door.style.transform = ""; }
    if (panel && panel.style.opacity) panel.style.opacity = "";
    if (door) menuDoorDraw(door, 0, dt);
  }
  requestAnimationFrame(menuDoorFrame);
}

function startMenuDoorFx() {
  menuDoorFx.soulsLabel = "";
  updateMenuSoulsCount(0);
  const grain = document.querySelector(".menu-grain");
  if (grain && !grain.style.backgroundImage) grain.style.backgroundImage = `url("${menuGrainTile()}")`;
  if (menuReducedMotion() || menuDoorFx.running) return;
  menuDoorFx.running = true;
  menuDoorFx.last = performance.now();
  requestAnimationFrame(menuDoorFrame);
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && document.querySelector(".menu-backdrop")) startMenuDoorFx();
});
