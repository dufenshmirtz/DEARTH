// ---------- SEAL triggers: how a SEAL casts during the READY animation, by Collection section ----------
// Picked by the owner on the "DEARTH — trigger animations των SEALS" page (Jan 1 2027):
//   Goetic      the slam: fills red from the centre out, grows, slams (CSS, seal-grow-slam / seal-blood-fill)
//   Planetary   (Saturn, Moon, Mars) the same slam, filling from the outside in (CSS, .seal-fill-in)
//   Apocalypse  three trumpet blasts, a third redder each
//   Boss        two heartbeats, a small one and a huge one
//   Archangel   three copies fall onto each other, as these SEALS stack
//   Trinity     each SEAL in the slot lights up yellow in turn, then one light turns it all red
//   Satan       its five symbols light up pale red one by one, each showing its damage on one DAMNED, then the last
//               hit turns them all red
// The CSS ones act on the slot's own sigil. The others are drawn on a canvas over the slot (outside the render cycle,
// as the slam's shockwave), from the slot's own picture, while the sigil under it is hidden (.seal-fx); when the
// effect step begins the real, red sigil is back and the canvas only finishes its rings and its glow.
// Times are in seconds at animation speed x1. Every hit lands at SEAL_SLAM_AT_MS like the slam, except Satan's.
const SEAL_TRIGGER_BY_SECTION = { saturn: "inward", artifact: "inward", poison: "inward", apocalypse: "trumpets", bosses: "heart", archangel: "stack", trinity: "trinity", satan: "satan" };
const SEAL_FX_HIT = SEAL_SLAM_AT_MS / 1000;
// the five symbols of the Seal of Satan, then the hit that turns it red; its seal step is longer and its effect step
// shorter (the damage has already been shown), so the two together take the usual 2 s
const SATAN_SEAL_BEATS = [0.12, 0.38, 0.64, 0.9, 1.16];
const SATAN_SEAL_HIT = 1.5;
const SATAN_SEAL_STEP_MS = { seal: 1700, effect: 300 };
const SEAL_FX_WHITE = "#ffffff";
const SEAL_FX_RED = "#f21116"; // what the CSS filter makes of a SEAL that has cast, so the hand-over does not show
const SEAL_FX_LIGHT = "#ff8d84";
const SEAL_FX_GOLD = "#ffe2a0";

function sealTriggerKind(id) {
  const section = COLLECTION_SECTIONS.find((entry) => entry.ids?.includes(id));
  return SEAL_TRIGGER_BY_SECTION[section?.key] || "slam";
}

// the slot's extra class while its SEAL casts; with reduced motion every SEAL keeps the plain fill
function sealTriggerClass(id) {
  if (typeof window === "undefined" || motionReduced()) return "";
  const kind = sealTriggerKind(id);
  return kind === "slam" ? "" : kind === "inward" ? "seal-fill-in" : "seal-fx";
}

// the DAMNED the Seal of Satan hurt this round, in table order: one per symbol
function satanSealTargets() {
  return state.bots.filter((bot) => (bot.damageSources || []).some((entry) => sealIdFromStatSource(entry?.source) === "p111"));
}

// one symbol has lit up: its DAMNED shows the damage now (roundRevealFilterSources); the last symbol shows any left
function satanSealBeat(index) {
  const animation = state.roundRevealAnimation;
  if (!animation?.active || animation.phase !== "seal" || currentRoundRevealStep()?.id !== "p111") return;
  const targets = satanSealTargets();
  const hit = index >= SATAN_SEAL_BEATS.length - 1 ? targets.slice(index) : targets.slice(index, index + 1);
  if (!hit.length) return;
  animation.satanHitIds = (animation.satanHitIds || []).concat(hit.map((bot) => bot.id));
  render();
}

// ---- timing helpers
const sealFxClamp = (x) => Math.max(0, Math.min(1, x));
const sealFxPart = (a, b, t) => sealFxClamp((t - a) / (b - a));
const sealFxSmooth = (a, b, t) => { const x = sealFxPart(a, b, t); return x * x * (3 - 2 * x); };
const sealFxIn = (x) => x * x * x;
const sealFxOut = (x) => 1 - (1 - x) ** 3;

// ---- the separate parts inside a picture (the picture is 100 units tall, its middle at 0,0)
const sealFxDisc = (r, x = 0, y = 0) => (c) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2); c.fill(); };
const sealFxBand = (x, y, inner, outer) => (c) => { c.beginPath(); c.arc(x, y, outer, 0, Math.PI * 2); c.arc(x, y, inner, 0, Math.PI * 2, true); c.fill("evenodd"); };
const sealFxBox = (x0, y0, x1, y1) => (c) => c.fillRect(x0, y0, x1 - x0, y1 - y0);
const sealFxBoth = (...masks) => (c) => masks.forEach((mask) => mask(c));
const sealFxPairLeft = sealFxBoth(sealFxBand(-16, 0, 24, 31), sealFxDisc(13, -28.6, 0));
const sealFxPairRight = sealFxBoth(sealFxBand(16, 0, 24, 31), sealFxDisc(13, 28.6, 0));
const SEAL_FX_PARTS = {
  // the circle with its letters, the writing inside it, the upper triangle, the lower one with the suns, the figure
  // with the cross
  p111: [
    (c) => { sealFxDisc(52, -42.5, -0.3)(c); c.globalCompositeOperation = "destination-out"; c.beginPath(); c.ellipse(-42.5, -0.3, 33.7, 32.2, 0, 0, Math.PI * 2); c.fill(); c.fillRect(8.5, -60, 100, 120); },
    (c) => { c.beginPath(); c.ellipse(-42.5, -0.3, 33.7, 32.2, 0, 0, Math.PI * 2); c.fill(); },
    sealFxBox(9, -50, 57.5, 2),
    (c) => { c.beginPath(); c.moveTo(6.4, 14); c.lineTo(57.5, 2); c.lineTo(57.5, 50); c.lineTo(3, 50); c.fill(); },
    sealFxBox(57.5, -50, 105, 50)
  ],
  // Trinity, by the set in the slot (as TRINITY_SEAL_ART): Father, Son, Holy Spirit in that order
  "p131+p132+p133": [
    sealFxBoth(sealFxBand(0, -13.8, 23.6, 30.6), sealFxDisc(14, 0, -28)),
    sealFxBoth(sealFxBand(-15.7, 13.6, 23.6, 30.8), sealFxDisc(13.6, -28, 20.6)),
    sealFxBoth(sealFxBand(15.9, 13.6, 23.6, 30.8), sealFxDisc(13.8, 28, 20))
  ],
  "p131+p132": [sealFxPairRight, sealFxPairLeft], // the crown is on the right in this one
  "p131+p133": [sealFxPairLeft, sealFxPairRight],
  "p132+p133": [sealFxPairLeft, sealFxPairRight],
  // one alone: its circle, then its symbol
  single: [sealFxBand(0, 0, 38.5, 54), sealFxDisc(26.5)]
};

// ---- the drawing surface: a canvas over the sigil, in the picture's own units
class SealFxPainter {
  constructor(canvas, image, height) {
    this.canvas = canvas;
    this.image = image;
    this.w = (100 * image.naturalWidth) / image.naturalHeight;
    this.viewW = this.w + 92;
    this.viewH = 196;
    this.cssW = (this.viewW * height) / 100;
    this.cssH = (this.viewH * height) / 100;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.tints = {};
    this.part = document.createElement("canvas");
    this.mask = document.createElement("canvas");
    this.small = document.createElement("canvas");
    [canvas, this.part, this.mask].forEach((surface) => {
      surface.width = Math.round(this.cssW * ratio);
      surface.height = Math.round(this.cssH * ratio);
    });
    this.small.width = Math.ceil(canvas.width / 14);
    this.small.height = Math.ceil(canvas.height / 14);
    this.scale = canvas.width / this.viewW;
    this.c = canvas.getContext("2d");
    this.p = this.part.getContext("2d");
    this.m = this.mask.getContext("2d");
    this.s = this.small.getContext("2d");
    this.sealGone = false; // the real sigil is showing again: only rings and glow are drawn
  }
  reset(c) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
  centre(c) {
    c.setTransform(this.scale, 0, 0, this.scale, this.canvas.width / 2, this.canvas.height / 2);
  }
  begin() {
    this.reset(this.c);
    this.centre(this.c);
  }
  tint(color) {
    if (!this.tints[color]) {
      const surface = document.createElement("canvas");
      surface.width = this.image.naturalWidth;
      surface.height = this.image.naturalHeight;
      const c = surface.getContext("2d");
      c.drawImage(this.image, 0, 0);
      c.globalCompositeOperation = "source-in";
      c.fillStyle = color;
      c.fillRect(0, 0, surface.width, surface.height);
      this.tints[color] = surface;
    }
    return this.tints[color];
  }
  put(c, color, { s = 1, x = 0, y = 0, a = 1 } = {}) {
    c.save();
    c.globalAlpha *= a;
    c.translate(x, y);
    c.scale(s, s);
    c.drawImage(this.tint(color), -this.w / 2, -50, this.w, 100);
    c.restore();
  }
  seal(color, options) {
    if (!this.sealGone) this.put(this.c, color, options);
  }
  // the part canvas holds the seal in this colour, cut to what mask() paints (the whole seal without one)
  cut(color, mask, options = {}) {
    this.reset(this.p);
    this.centre(this.p);
    this.put(this.p, color, { ...options, a: 1 });
    if (!mask) return;
    this.reset(this.m);
    this.centre(this.m);
    this.m.fillStyle = "#000";
    this.m.save();
    this.m.scale(options.s || 1, options.s || 1);
    mask(this.m);
    this.m.restore();
    this.p.setTransform(1, 0, 0, 1, 0, 0);
    this.p.globalCompositeOperation = "destination-in";
    this.p.drawImage(this.mask, 0, 0);
  }
  paste(surface, alpha, composite) {
    this.c.save();
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.globalAlpha = sealFxClamp(alpha);
    this.c.globalCompositeOperation = composite;
    this.c.imageSmoothingQuality = "high";
    this.c.drawImage(surface, 0, 0, this.canvas.width, this.canvas.height);
    this.c.restore();
  }
  masked(color, mask, options = {}) {
    if (this.sealGone) return;
    this.cut(color, mask, options);
    this.paste(this.part, options.a ?? 1, "source-over");
  }
  // soft light: the seal (or a part of it) shrunk and stretched back; fainter with Reduce flashes
  glow(color, mask, options, alpha) {
    const strength = alpha * (document.body.classList.contains("reduce-flashes") ? 0.4 : 1);
    if (strength < 0.02) return;
    this.cut(color, mask, options);
    this.s.clearRect(0, 0, this.small.width, this.small.height);
    this.s.imageSmoothingQuality = "high";
    this.s.drawImage(this.part, 0, 0, this.small.width, this.small.height);
    this.paste(this.small, strength, "lighter");
    this.paste(this.small, strength, "lighter");
  }
  ring(t, at, { color = SEAL_FX_RED, from = 46, to = 84, seconds = 0.45, width = 1.3, alpha = 0.95 } = {}) {
    const p = sealFxPart(at, at + seconds, t);
    if (p <= 0 || p >= 1) return;
    const r = from + (to - from) * sealFxOut(p);
    const c = this.c;
    c.save();
    c.globalAlpha = (1 - p) * alpha;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(0, 0, r * (this.w > 120 ? 1.45 : 1), r, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
}

// ---- the triggers: draw(g, t), and the beats that are heard and felt { at, shake, slam }
// parts light up one by one and stay lit; the last hit takes the whole seal to red
function drawSealFxOneByOne(g, t, parts, beats, hit, look) {
  const lastBeat = beats.filter((beat) => t >= beat).pop();
  const knock = lastBeat === undefined ? 0 : Math.exp(-(t - lastBeat) * 11);
  const s =
    t < hit - 0.05
      ? 1 + 0.035 * knock + 0.1 * sealFxSmooth(hit - 0.16, hit - 0.05, t)
      : t < hit
        ? 1.1 - 0.2 * sealFxIn(sealFxPart(hit - 0.05, hit, t))
        : 1 + look.pop * Math.exp(-(t - hit) * 12);
  if (t < hit) {
    g.seal(SEAL_FX_WHITE, { s });
    parts.forEach((mask, index) => {
      const since = t - beats[index];
      if (since < 0) return;
      const flash = Math.exp(-since * 8);
      g.masked(look.lit, mask, { s });
      g.glow(look.lit, mask, { s }, 0.3 + 0.9 * flash);
      if (flash > 0.1) g.masked(SEAL_FX_WHITE, mask, { s, a: 0.75 * flash });
    });
  } else {
    const red = sealFxSmooth(hit + look.hold, hit + look.hold + 0.2, t);
    g.seal(look.lit, { s, a: 1 - red });
    g.seal(SEAL_FX_RED, { s, a: red });
    g.glow(look.lit, null, { s }, 1.2 * Math.exp(-(t - hit) * 6));
  }
  for (let index = 0; index < look.rings; index += 1) {
    g.ring(t, hit + index * 0.07, { color: index === look.rings - 1 ? SEAL_FX_RED : look.ring, to: look.reach, seconds: 0.42, width: 1.5 });
  }
}

const SEAL_FX = {
  trumpets: {
    seconds: 1.3,
    beats: () => [{ at: 0.1 }, { at: 0.36 }, { at: SEAL_FX_HIT, slam: true }],
    draw(g, t) {
      const at = [0.1, 0.36, SEAL_FX_HIT];
      const blasts = at.filter((beat) => t >= beat).length;
      const since = blasts ? t - at[blasts - 1] : 9;
      const force = Math.max(0, 1 - since / 0.22);
      const place = { x: Math.sin(t * 210) * 2.2 * force, s: 1 + (blasts === 3 ? 0.16 : 0.07) * force };
      if (blasts < 3 || since < 0.09) g.seal(SEAL_FX_WHITE, place); // all red: no white left at the edges
      if (blasts) {
        const reach = [0, 19, 35, 90];
        const open = sealFxOut(sealFxPart(0, 0.09, since));
        g.masked(SEAL_FX_RED, sealFxDisc(reach[blasts - 1] + (reach[blasts] - reach[blasts - 1]) * open), place);
      }
      at.forEach((beat, index) => {
        for (let echo = 0; echo < 3; echo += 1) {
          g.ring(t, beat + echo * 0.055, { color: index === 2 ? SEAL_FX_RED : SEAL_FX_WHITE, from: 22, to: index === 2 ? 92 : 70, seconds: 0.36, width: 1.3 - echo * 0.3, alpha: 0.9 - echo * 0.25 });
        }
      });
    }
  },
  heart: {
    seconds: 1.4,
    beats: () => [{ at: 0.24, shake: 0.5 }, { at: SEAL_FX_HIT, slam: true, shake: 1.8 }],
    draw(g, t) {
      const beat = (at, size) => (t < at ? -0.35 * size * sealFxSmooth(at - 0.16, at, t) : size * Math.exp(-(t - at) * 11));
      const s = 1 + (t < 0.48 ? beat(0.24, 0.17) : beat(SEAL_FX_HIT, 0.34));
      if (t < 0.82) g.seal(SEAL_FX_WHITE, { s });
      if (t >= 0.24) {
        const first = t < SEAL_FX_HIT;
        const r = first ? 34 * sealFxOut(sealFxPart(0.24, 0.34, t)) : 34 + 70 * sealFxOut(sealFxPart(SEAL_FX_HIT, 0.82, t));
        g.masked(SEAL_FX_RED, sealFxDisc(r), { s });
        g.glow(SEAL_FX_RED, null, { s }, first ? 0.6 * Math.exp(-(t - 0.24) * 7) : 1.3 * Math.exp(-(t - SEAL_FX_HIT) * 5));
      }
      g.ring(t, 0.24, { to: 68, seconds: 0.3 });
      g.ring(t, SEAL_FX_HIT, { color: SEAL_FX_WHITE, to: 96, seconds: 0.55 });
      g.ring(t, SEAL_FX_HIT, { to: 89, seconds: 0.55, width: 2.2 });
    }
  },
  stack: {
    seconds: 1.2,
    beats: () => [{ at: 0.24, shake: 0.4 }, { at: 0.48, shake: 0.5 }, { at: SEAL_FX_HIT, slam: true }],
    draw(g, t) {
      const at = [0.24, 0.48, SEAL_FX_HIT];
      const landed = at.filter((beat) => t >= beat).length;
      const s = 1 - 0.06 * (landed ? Math.max(0, 1 - (t - at[landed - 1]) / 0.12) : 0);
      g.seal(SEAL_FX_WHITE, { s, a: landed === 3 ? 0 : 1 });
      if (landed) g.seal(SEAL_FX_RED, { s, a: [0, 0.38, 0.7, 1][landed] });
      at.forEach((beat, index) => {
        const p = sealFxPart(beat - 0.24, beat, t);
        if (p > 0 && p < 1) g.seal(index === 2 ? SEAL_FX_RED : SEAL_FX_WHITE, { s: 2.05 - 1.05 * sealFxIn(p) ** 0.8, a: 0.15 + 0.7 * p });
        g.ring(t, beat, { color: index === 2 ? SEAL_FX_RED : SEAL_FX_WHITE, to: 62 + index * 13, seconds: 0.34, alpha: 0.6 + index * 0.17 });
      });
    }
  },
  trinity: {
    seconds: 1.4,
    // the lights always lead straight into the hit: with two parts the first beat is left out
    times: (parts) => [0.08, 0.28, 0.48].slice(-parts.length),
    beats(parts) {
      return [...this.times(parts).map((at) => ({ at })), { at: SEAL_FX_HIT, slam: true }];
    },
    draw(g, t, parts) {
      drawSealFxOneByOne(g, t, parts, this.times(parts), SEAL_FX_HIT, { lit: SEAL_FX_GOLD, pop: 0.15, hold: 0.04, rings: 3, ring: SEAL_FX_GOLD, reach: 82 });
    }
  },
  satan: {
    seconds: 2.2,
    // each symbol is heard as the hit on its DAMNED
    beats: () => [...SATAN_SEAL_BEATS.map((at) => ({ at, shake: 0.35, quiet: true })), { at: SATAN_SEAL_HIT, slam: true, shake: 1.8 }],
    draw(g, t, parts) {
      drawSealFxOneByOne(g, t, parts, SATAN_SEAL_BEATS, SATAN_SEAL_HIT, { lit: SEAL_FX_LIGHT, pop: -0.1, hold: -0.02, rings: 2, ring: SEAL_FX_WHITE, reach: 94 });
    }
  }
};

// plays the trigger of the SEAL casting now over its slot; false when this SEAL has the CSS one
function playSealTriggerFx(key) {
  const step = currentRoundRevealStep();
  const fx = SEAL_FX[sealTriggerKind(step?.id)];
  if (!fx || motionReduced()) return false;
  const slot = document.querySelector(".passive-slot.round-reveal-active.seal-fx:not(.suppressed)");
  const sigil = slot?.querySelector(".equipped-seal-sigil");
  const rect = sigil?.getBoundingClientRect();
  if (!sigil?.naturalWidth || !rect?.width) {
    slot?.classList.remove("seal-fx"); // no picture to draw from: the plain fill plays
    return false;
  }
  const height = Math.min(rect.height, (rect.width * sigil.naturalHeight) / sigil.naturalWidth);
  const ids = (slot.dataset.sealIds || "").split(" ");
  const parts = SEAL_FX_PARTS[ids.join("+")] || SEAL_FX_PARTS.single;
  const canvas = document.createElement("canvas");
  canvas.className = "seal-fx-canvas";
  const painter = new SealFxPainter(canvas, sigil, height);
  canvas.style.cssText = `left:${rect.left + rect.width / 2 - painter.cssW / 2}px;top:${rect.top + rect.height / 2 - painter.cssH / 2}px;width:${painter.cssW}px;height:${painter.cssH}px`;
  document.body.appendChild(canvas);
  const jolt = Math.max(3, height / 32);
  const beats = fx.beats(parts);
  let next = 0;
  const start = performance.now();
  const frame = (now) => {
    const t = Math.max(0, ((now - start) / 1000) * animSpeed());
    const animation = state.roundRevealAnimation;
    // over, or the player pressed Skip
    if (t >= fx.seconds || !animation?.active || !canvas.isConnected) {
      canvas.remove();
      return;
    }
    while (next < beats.length && t >= beats[next].at) {
      const beat = beats[next];
      if (beat.slam) playGameSfx("sealSlam");
      else if (!beat.quiet) playGameSfx("sealBeat");
      const shake = beat.shake ?? (beat.slam ? 1 : 0);
      if (shake) screenShake(jolt * shake, beat.slam ? 260 : 150);
      next += 1;
    }
    painter.sealGone = !(animation.phase === "seal" && sealTriggerKey(animation) === key);
    painter.begin();
    fx.draw(painter, t, parts);
    requestAnimationFrame(frame);
  };
  frame(start);
  return true;
}
