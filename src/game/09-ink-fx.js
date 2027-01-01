// ---------- Ink effects (owner's picks, Jan 1 2027, from the "DEARTH — animations να διαλέξουμε" page) ----------
// Everything here is drawn like the game's own frames: thin uneven ink lines in flat red or bone, redrawn at the pace of
// the trembling outlines (Settings > Display). No glow, no gradients, no realistic fire (owner: "stay in the game's style").
//   flames   a CRITICAL of yours: outlined ink flames on the line under your guess until the round is over, the number in
//            bone in front of them (red on red could not be read), and a wave that pushes the DAMNED's cards away
//   tally    a prison tally beside the guess bar: one mark per CRITICAL in a row, every fifth closes the bundle; the
//            first round without one scribbles them out
//   won      Satan's bet won: a WON stamp on the bet, and its FAVOR flies to the slot machine as horns
//   elite    a SEAL that goes up an ELITE level: its circle is drawn again in red, with the level in Roman numerals
// One canvas (#inkFx) inside #app, over the table and under the big titles, Pause and every other screen; renders never
// touch it (data-morph-keep). It redraws on every frame only while something moves, otherwise at the outlines' pace (the
// flames) or only after a render (the tally). Sizes are in the desktop's pixels, scaled by `k` on smaller screens. The
// effects follow Animation speed; under reduced motion only the tally shows, still.
const inkRed = "#dc2a2f";
const inkBone = "#e9e3d6";
const INK_TURN = Math.PI * 2;
const inkFx = { canvas: null, ctx: null, items: new Map(), timer: 0, raf: 0 };

const inkClamp = (v) => Math.max(0, Math.min(1, v));
const inkMix = (a, b, k) => a + (b - a) * k;
const inkOut = (k) => 1 - (1 - inkClamp(k)) ** 3;
const inkIn = (k) => inkClamp(k) ** 3;
// the same "random" number for the same numbers, so a line keeps its shape until the next redraw of the outlines
function inkHash(a, b = 0, c = 0) {
  let h = Math.imul((a * 73856093) ^ (b * 19349663) ^ (c * 83492791), 2654435761);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function inkPossible() {
  return typeof HTMLCanvasElement !== "undefined" && typeof requestAnimationFrame === "function" && state.mode === "arcade";
}

// one redraw of the trembling outlines, in ms (a third of their cycle); null with the outlines off: the ink stands still
function inkBoilMs() {
  const level = clamp(Math.round(Number(state.display?.outlineBoil) || 0), 0, 3);
  return level > 0 ? OUTLINE_BOIL_DURATIONS_MS[level] / 3 : null;
}

function inkBoilFrame(now = performance.now()) {
  const ms = inkBoilMs();
  return ms ? Math.floor(now / ms) : 1;
}

// a line of ink through `points`. width, colour; seed: its shape; rough: how far it strays; upTo: how much of it is drawn
// (0..1); passes: 2 goes over it again, thinner and with gaps
function inkLine(c, points, { width = 2.4, colour = inkRed, seed = 1, rough = 1.1, upTo = 1, passes = 2 } = {}) {
  const dots = [];
  for (let index = 1; index < points.length; index += 1) {
    const [ax, ay] = points[index - 1], [bx, by] = points[index];
    const count = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 5));
    for (let step = index > 1 ? 1 : 0; step <= count; step += 1) dots.push([inkMix(ax, bx, step / count), inkMix(ay, by, step / count)]);
  }
  const end = Math.floor((dots.length - 1) * inkClamp(upTo));
  c.strokeStyle = colour;
  c.lineCap = "round";
  for (let pass = 0; pass < passes; pass += 1) {
    const at = (i) => [dots[i][0] + (inkHash(seed, i >> 1, pass) - 0.5) * 2 * rough + pass * 0.7, dots[i][1] + (inkHash(seed + 9, i >> 1, pass) - 0.5) * 2 * rough - pass * 0.5];
    for (let i = 0; i < end; i += 1) {
      if (pass && inkHash(seed, i >> 2, 5) < 0.28) continue;
      const taper = Math.min(1, (i + 1) / 4, (end - i) / 4);
      c.lineWidth = Math.max(0.5, width * (pass ? 0.45 : 1) * (0.45 + 0.8 * inkHash(seed, i >> 1, 3)) * taper);
      c.beginPath();
      c.moveTo(...at(i));
      c.lineTo(...at(i + 1));
      c.stroke();
    }
  }
}

const inkOval = (x, y, rx, ry, from = 0, to = INK_TURN) =>
  Array.from({ length: 41 }, (_, i) => {
    const angle = inkMix(from, to, i / 40);
    return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
  });

// ---- the canvas and its things
// draw(c, age in seconds at x1, boil frame) -> false when the thing is over; busy: seconds it needs every frame for;
// boil: it trembles with the outlines for as long as it lives
function addInk(key, item) {
  if (!inkPossible()) return;
  inkFx.items.set(key, { start: performance.now(), busy: 0, boil: false, ...item });
  drawInk();
}

function clearInk() {
  inkFx.items.clear();
  clearTimeout(inkFx.timer);
  cancelAnimationFrame(inkFx.raf);
  inkFx.timer = inkFx.raf = 0;
  inkFx.canvas?.remove();
}

const inkAge = (item, now) => ((now - item.start) / 1000) * animSpeed();

function drawInk() {
  clearTimeout(inkFx.timer);
  cancelAnimationFrame(inkFx.raf);
  inkFx.timer = inkFx.raf = 0;
  const app = document.querySelector("#app");
  if (!app || !inkFx.items.size) {
    inkFx.canvas?.remove();
    return;
  }
  if (!inkFx.canvas) {
    inkFx.canvas = document.createElement("canvas");
    inkFx.canvas.id = "inkFx";
    inkFx.canvas.setAttribute("data-morph-keep", "");
    inkFx.canvas.setAttribute("aria-hidden", "true");
    inkFx.ctx = inkFx.canvas.getContext("2d");
  }
  const { canvas, ctx } = inkFx;
  if (canvas.parentElement !== app) app.appendChild(canvas);
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(window.innerWidth * ratio), height = Math.round(window.innerHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const now = performance.now();
  const frame = inkBoilFrame(now);
  let moving = false, trembling = false;
  inkFx.items.forEach((item, key) => {
    const age = inkAge(item, now);
    ctx.save();
    ctx.scale(ratio, ratio);
    const alive = item.draw(ctx, age, frame, item) !== false;
    ctx.restore();
    if (!alive) {
      inkFx.items.delete(key);
      return;
    }
    if (age < item.busy) moving = true;
    if (item.boil) trembling = true;
  });
  if (moving) inkFx.raf = requestAnimationFrame(drawInk);
  else if (trembling && inkBoilMs()) inkFx.timer = setTimeout(drawInk, inkBoilMs());
  else if (!inkFx.items.size) canvas.remove();
}

// where an element is on the canvas. The canvas moves with #app (screen shake, a SEAL's lean), so its own place is taken off
function inkRect(element) {
  const rect = element?.getBoundingClientRect?.();
  if (!rect?.width) return null;
  const base = inkFx.canvas?.isConnected ? inkFx.canvas.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth };
  const scale = base.width ? window.innerWidth / base.width : 1;
  return { left: (rect.left - base.left) * scale, top: (rect.top - base.top) * scale, width: rect.width * scale, height: rect.height * scale };
}

// the guess bar: its number's size gives the scale of everything drawn around it
function inkGuessBar() {
  const input = document.querySelector("#app #guessInput");
  const rect = inkRect(input);
  if (!rect) return null;
  const style = getComputedStyle(input);
  return { input, style, ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height, k: clamp((parseFloat(style.fontSize) || 58) / 58, 0.45, 1) };
}

// ---- 1. your CRITICAL: flames on the line, the number in front, the wave
const INK_FLAME_IN = 0.25;
const playerCriticalShown = () => Boolean(document.querySelector("#app #guessInput.critical-guess"));

function drawInkFlames(c, age, frame, item) {
  const bar = inkGuessBar();
  if (!bar) return false;
  // the round is over: they go down quickly
  if (!playerCriticalShown() || state.gameOver) {
    if (!item.ending) {
      item.ending = age;
      item.busy = age + 0.3;
      document.body.classList.remove("ink-burning");
    }
    if (age - item.ending > 0.25) return false;
  }
  const { k } = bar;
  const power = inkOut(age / INK_FLAME_IN) * (item.ending ? 1 - (age - item.ending) / 0.25 : inkMix(1, 0.5, inkClamp((age - 1.8) / 0.5)));
  const line = bar.bottom - 6 * k;
  const left = bar.left + 2, width = bar.width - 4;
  const gap = 18 * k;
  const count = Math.max(4, Math.round(width / gap));
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < count - row; i += 1) {
      const x = left + (width * (i + 0.5 + row * 0.5)) / count;
      const middle = 0.5 + 0.5 * Math.sin((Math.PI * (x - left)) / width);
      const tall = (row ? 32 : 66) * k * middle * power * (0.6 + 0.6 * inkHash(frame, i, row));
      if (tall < 4 * k) continue;
      const lean = (inkHash(frame, i, row + 7) - 0.5) * 16 * k;
      const side = (sign) => Array.from({ length: 9 }, (_, j) => {
        const up = j / 8;
        return [x + sign * 11 * k * (1 - up) * (0.55 + 0.75 * Math.sin(up * 2.6)) + lean * up * up, line - tall * up];
      });
      const one = side(-1), other = side(1);
      c.fillStyle = row ? "#2a0507" : "#000";
      c.beginPath();
      [...one, ...other.slice().reverse()].forEach((point, index) => (index ? c.lineTo(...point) : c.moveTo(...point)));
      c.fill();
      inkLine(c, one, { width: 2.2 * Math.max(0.7, k), seed: frame * 31 + i, rough: 0.8, passes: 1 });
      inkLine(c, other, { width: 2.2 * Math.max(0.7, k), seed: frame * 17 + i, rough: 0.8, passes: 1 });
    }
  }
  inkLine(c, [[left, line], [left + width / 2, line - 1], [left + width, line + 0.5]], { width: 3.4 * k, seed: frame, rough: 0.9 });
  if (!item.ending) drawInkNumber(c, bar, age);
  return true;
}

// the number, where the input draws it (hidden meanwhile: body.ink-burning), with a dark edge that parts the flames
function drawInkNumber(c, bar, age) {
  const text = String(bar.input.value || "").trim();
  if (!text) return;
  const { style } = bar;
  const px = (name) => parseFloat(style[name]) || 0;
  c.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  c.textBaseline = "alphabetic";
  const size = c.measureText(text);
  const inner = bar.width - px("paddingLeft") - px("paddingRight");
  const x = bar.left + px("paddingLeft") + (["left", "start"].includes(style.textAlign) ? 0 : (inner - size.width) / 2) + size.width / 2;
  const middle = bar.top + px("paddingTop") + (bar.height - px("paddingTop") - px("paddingBottom")) / 2;
  const up = size.fontBoundingBoxAscent ?? size.actualBoundingBoxAscent;
  const down = size.fontBoundingBoxDescent ?? size.actualBoundingBoxDescent;
  const pop = 1 + 0.4 * Math.exp(-age * 12) * Math.cos(age * 22);
  c.save();
  c.translate(x, middle);
  c.scale(pop, pop);
  c.textAlign = "center";
  c.lineJoin = "round";
  c.lineWidth = 7 * bar.k;
  c.strokeStyle = "#000";
  c.strokeText(text, 0, (up - down) / 2);
  c.fillStyle = inkBone;
  c.fillText(text, 0, (up - down) / 2);
  c.restore();
}

// two arcs roll out of the guess bar and the cards they reach are pushed away, the near ones first
function criticalWave() {
  const bar = inkGuessBar();
  if (!bar || motionReduced()) return;
  const unit = Math.max(0.5, window.innerHeight / 900);
  addInk("wave", {
    busy: 0.6,
    draw(c, age, frame) {
      if (age >= 0.6) return false;
      const at = inkGuessBar() || bar;
      for (let i = 0; i < 2; i += 1) {
        const radius = (age - i * 0.07) * 1900 * unit;
        if (radius <= 20) continue;
        c.globalAlpha = 1 - age / 0.6;
        inkLine(c, inkOval(at.left + at.width / 2, at.top + at.height * 0.55, radius, radius * 0.72, Math.PI, INK_TURN), { width: 4 - i * 2, seed: frame + i });
      }
      return true;
    }
  });
  const from = { x: bar.left + bar.width / 2, y: bar.top + bar.height / 2 };
  document.querySelectorAll("#app .bot-grid > .bot-card[data-bot-id]").forEach((card) => {
    const rect = inkRect(card);
    if (!rect || !card.animate) return;
    const dx = rect.left + rect.width / 2 - from.x, dy = Math.min(-60, rect.top + rect.height / 2 - from.y);
    const far = Math.hypot(dx, dy);
    const frames = Array.from({ length: 19 }, (_, i) => {
      const t = (i / 18) * 0.6;
      const push = i === 18 ? 0 : 24 * unit * Math.exp(-t * 7) * Math.sin(Math.min(1, t / 0.05) * Math.PI / 2) * Math.cos(t * 13);
      return { transform: `translate(${((dx / far) * push).toFixed(2)}px, ${((dy / far) * push).toFixed(2)}px) rotate(${((dx / far) * push * 0.126).toFixed(3)}deg)` };
    });
    card.animate(frames, { duration: gameMs(600), delay: gameMs((far / unit / 2400) * 1000), composite: "add" });
  });
}

function syncInkFlames() {
  if (motionReduced() || !playerCriticalShown() || state.gameOver) {
    document.body.classList.remove("ink-burning");
    return;
  }
  document.body.classList.add("ink-burning");
  const item = inkFx.items.get("flames");
  if (!item || item.ending) addInk("flames", { busy: 2.4, boil: true, draw: drawInkFlames });
}

// ---- 2. the tally: CRITICALS of yours in a row in this run (state.player.critTally, saved with the run)
const INK_MARK = { step: 11, bundle: 52, height: 41 };

// READY has resolved the round: one more mark, or the streak is over. Returns how many marks were lost
function countCritTally() {
  const round = state.roundState;
  if (!round?.penaltiesApplied) return 0;
  const tally = state.player.critTally || { count: 0, round: 0 };
  if (tally.round === state.round) return 0;
  const critical = Boolean(round.criticalHitKeys?.has?.("player"));
  state.player.critTally = { count: critical ? tally.count + 1 : 0, round: state.round };
  return critical ? 0 : tally.count;
}

// the last two bundles at most, the newest nearest to the guess bar: [{ marks 1..5, first: number of its first mark }]
function critTallyBundles(count) {
  const bundles = [];
  for (let first = 0; first < count; first += 5) bundles.push({ first, marks: Math.min(5, count - first) });
  return bundles.slice(-2);
}

// where the marks stand: left of the guess bar, or inside its left end when something else is there (phone web)
function critTallyPlace(bar, bundles) {
  let k = bar.k;
  const slot = inkRect(document.querySelector("#app .center-console .slot-machine"));
  const room = bar.left - (slot ? slot.left + slot.width : 0);
  const inside = room < INK_MARK.bundle * k * 0.9 + 8;
  const shown = inside ? bundles.slice(-1) : bundles;
  // two bundles get a little smaller where the Fancy slot machine leaves less room
  if (!inside) k *= clamp((room - 8) / (INK_MARK.bundle * k * shown.length), 0.6, 1);
  const unit = INK_MARK.bundle * k;
  return { shown, unit, k, right: inside ? bar.left + unit + 4 : bar.left - 4 * k, top: bar.bottom - 9 * bar.k - INK_MARK.height * k };
}

function drawCritTally(c, count, fresh = 1) {
  const bar = inkGuessBar();
  if (!bar) return null;
  const { shown, unit, k, right, top } = critTallyPlace(bar, critTallyBundles(count));
  shown.forEach((bundle, index) => {
    const x = right - unit * (shown.length - index) + 8 * k;
    for (let mark = 0; mark < bundle.marks; mark += 1) {
      const upTo = bundle.first + mark === count - 1 ? fresh : 1;
      const seed = 60 + bundle.first + mark;
      if (mark < 4) inkLine(c, [[x + (3 + mark * INK_MARK.step) * k, top], [x + mark * INK_MARK.step * k, top + INK_MARK.height * k]], { width: 3.4 * k, seed, upTo, rough: 1.1 * k });
      else inkLine(c, [[x - 8 * k, top + 32 * k], [x + 45 * k, top + 8 * k]], { width: 4.2 * k, seed, upTo, rough: 1.1 * k });
    }
  });
  return { x: right - unit * shown.length, top, width: unit * shown.length, k };
}

function syncCritTally() {
  const lost = countCritTally();
  const still = motionReduced();
  const count = state.player.critTally?.count || 0;
  if (lost > 0 && !still) {
    addInk("tally", {
      busy: 1.5,
      draw(c, age, frame, item) {
        if (age >= 1.4) return false;
        c.globalAlpha = 1 - inkClamp((age - 0.9) / 0.5);
        const box = drawCritTally(c, lost);
        if (!box) return true;
        const at = ([x, y]) => [box.x + x * box.width, box.top + y * 41 * box.k];
        inkLine(c, [[0, 0.34], [0.42, 0.68], [0.08, 0.72], [0.92, 0.24], [0.1, 0.94], [1, 0.54]].map(at), { width: 3.2 * box.k, colour: inkBone, seed: 4, upTo: age / 0.28 });
        return true;
      }
    });
    return;
  }
  const item = inkFx.items.get("tally");
  if (!count || (item && item.count === count)) {
    if (!count && item?.count) inkFx.items.delete("tally");
    return;
  }
  // a mark is cut as it is earned; after a loaded save they are simply there
  const earned = state.player.critTally.round === state.round && state.stage !== "guess" && !still;
  addInk("tally", { count, busy: earned ? 0.5 : 0, draw: (c, age) => {
    drawCritTally(c, count, earned ? (age - 0.3) / 0.09 : 1);
    return true;
  } });
}

// ---- 3. Satan's bet won: the stamp, and the FAVOR on its way to the slot machine
let inkWonFavor = 0;

// missionsComplete: shown after the render that follows
function noteBetWon(favor) {
  inkWonFavor = Math.max(1, Math.round(favor) || 1);
}

function syncBetWon() {
  if (!inkWonFavor) return;
  const favor = inkWonFavor;
  const box = document.querySelector("#app .mission-box");
  inkWonFavor = 0;
  if (!box || motionReduced()) return;
  const text = t("Won").toUpperCase();
  addInk("won", {
    busy: 2.2,
    draw(c, age, frame) {
      const rect = inkRect(document.querySelector("#app .mission-box"));
      if (!rect || age >= 2.1) return false;
      const k = clamp(Math.min(rect.width / 300, rect.height / 76), 0.5, 1);
      const scale = k * (age < 0.1 ? inkMix(2.6, 1, inkIn(age / 0.1)) : 1);
      c.globalAlpha = 1 - inkClamp((age - 1.7) / 0.4);
      c.translate(rect.left + rect.width / 2, rect.top + rect.height / 2);
      c.rotate(-0.12);
      c.scale(scale, scale);
      c.font = `400 46px ${getComputedStyle(box).getPropertyValue("--font-display") || '"Razor Keen"'}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      const half = Math.max(62, c.measureText(text).width / 2 + 20);
      c.fillStyle = "#000";
      c.fillRect(-half, -25, half * 2, 50);
      inkLine(c, [[-half - 2, -26], [half + 2, -25], [half + 1, 26], [-half - 3, 25], [-half - 2, -26]], { width: 4, seed: frame % 3 });
      c.fillStyle = inkRed;
      c.fillText(text, 0, 2);
      return true;
    }
  });
  setTimeout(() => momentSfx("sealBeat"), gameMs(90));
  box.animate?.([0, 5, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: gameMs(240), delay: gameMs(90), composite: "add" });
  flyFavor(sinRectCentre(box.querySelector(".mission-reward") || box), favor);
}

function flyFavor(from, favor) {
  const target = () => document.querySelector("#app .slot-machine .slot-favor");
  const to = sinRectCentre(target());
  if (!from || !to) return;
  const layer = sinCoinLayer();
  for (let index = 0; index < Math.min(8, favor); index += 1) {
    const horns = document.createElement("span");
    horns.className = "favor-fly";
    layer.appendChild(horns);
    const lift = 70 + Math.min(60, window.innerHeight * 0.06);
    const frames = Array.from({ length: 13 }, (_, step) => {
      const k = step / 12, e = k * k * (3 - 2 * k);
      return { transform: `translate(${(inkMix(from.x, to.x, e) - 10).toFixed(1)}px, ${(inkMix(from.y, to.y, e) - lift * Math.sin(Math.PI * e) - 10).toFixed(1)}px) scale(${(1.3 - 0.4 * e).toFixed(2)})`, opacity: step === 0 ? 0 : 1 };
    });
    const flight = horns.animate(frames, { duration: gameMs(700), delay: gameMs(450 + index * 160), fill: "both" });
    const land = () => {
      horns.remove();
      target()?.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: gameMs(200), easing: "ease-out" });
    };
    flight.finished.then(land, land);
  }
}

// ---- 4. a SEAL goes up an ELITE level
let inkEliteLevels = null;

// Roman numerals as strokes in a box 1 tall: each letter [width, lines]
const INK_NUMERALS = {
  I: [0.34, [[[0.17, 0], [0.15, 1]]]],
  V: [0.72, [[[0.04, 0], [0.36, 1]], [[0.36, 1], [0.68, 0]]]],
  X: [0.72, [[[0.06, 0], [0.66, 1]], [[0.66, 0], [0.06, 1]]]],
  L: [0.6, [[[0.12, 0], [0.12, 1], [0.56, 1]]]],
  C: [0.7, [[[0.64, 0.12], [0.3, 0], [0.06, 0.5], [0.3, 1], [0.64, 0.88]]]]
};

function syncEliteRings() {
  const levels = new Map((state.player.passives || []).filter(Boolean).map((item) => [item.id, item.stack || 1]));
  const before = inkEliteLevels;
  inkEliteLevels = levels;
  if (!before || motionReduced()) return;
  levels.forEach((stack, id) => {
    const item = state.player.passives.find((seal) => seal?.id === id);
    if (!before.has(id) || stack <= before.get(id) || isSelfStackingSeal(item)) return;
    inkEliteRing(id, romanNumeral(stack - 1));
  });
}

function inkEliteRing(id, numeral) {
  addInk(`elite-${id}`, {
    busy: 2.3,
    draw(c, age, frame) {
      const rect = inkRect(document.querySelector(`#app .passive-slot[data-seal-ids~="${CSS.escape(id)}"] .equipped-seal-sigil`));
      if (!rect || age >= 2.2) return false;
      const k = rect.height / 176;
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      const ry = Math.min(rect.width, rect.height) / 2, rx = rect.width > rect.height * 1.4 ? rect.width / 2 : ry;
      c.globalAlpha = 1 - inkClamp((age - 1.7) / 0.5);
      inkLine(c, inkOval(x, y, rx - 1 * k, ry - 1 * k, -Math.PI / 2, INK_TURN * 0.75), { width: 5 * k, seed: frame, upTo: age / 0.5, rough: 1.4 * k });
      inkLine(c, inkOval(x, y, rx + 5 * k, ry + 5 * k, -Math.PI / 2, INK_TURN * 0.75), { width: 2 * k, seed: frame + 2, upTo: (age - 0.12) / 0.5, passes: 1 });
      // the level, low on the right, cut stroke by stroke
      const size = 36 * k;
      const letters = [...numeral].map((letter) => INK_NUMERALS[letter]);
      const wide = letters.reduce((sum, [width]) => sum + width, 0) * size;
      let left = x + rx - wide * 0.45, stroke = 0;
      const top = y + ry - size * 0.8;
      c.fillStyle = "#000";
      if (age > 0.55) c.fillRect(left - 5 * k, top - 6 * k, wide + 10 * k, size + 12 * k);
      letters.forEach(([width, lines]) => {
        lines.forEach((line) => {
          inkLine(c, line.map(([px, py]) => [left + px * size, top + py * size]), { width: 5 * k, seed: 5 + stroke, upTo: (age - 0.6 - stroke * 0.1) / 0.07, rough: 0.9 * k });
          stroke += 1;
        });
        left += width * size;
      });
      return true;
    }
  });
}

// ---- after every arcade render (afterRenderEffects); a new run or another mode starts clean (resetInkFx)
function inkFxAfterRender() {
  if (!inkPossible()) return;
  syncInkFlames();
  syncCritTally();
  syncBetWon();
  syncEliteRings();
  if (inkFx.items.size) drawInk();
}

function resetInkFx() {
  inkEliteLevels = null;
  inkWonFavor = 0;
  if (typeof document === "undefined" || !document.body?.classList) return;
  document.body.classList.remove("ink-burning");
  if (inkFx.items.size) clearInk();
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("resize", () => {
    if (inkFx.items.size) drawInk();
  });
}
