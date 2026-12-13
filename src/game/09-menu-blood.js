// ---------- Main menu blood (owner's pick, Dec 2026: replaces the spinning background) ----------
// Taken out on Dec 12 2026 (duf_menu-blood: the light door came in its place) and brought back unchanged on the
// owner's ask, Dec 13 2026 (skar_anim-menu). Since then each arrival at the main menu (menuArrival, 09-rendering.js)
// makes it run fast for its first seconds and ease back to its usual speed (MENU_BLOOD_BOOST): the pour comes down
// in about ten seconds at launch instead of twenty-odd.
// An all-black menu where flat red blood pours from the top of the screen into a mass with hanging lobes,
// dark folds and splatter, and thin streams creep slowly straight down from the lobes (no drops, no round
// tips; one seamless shape). Picked on the "DEARTH — αίμα στο μενού" page: colour "Κόκκινο ΝΤΕΡΘ", mass 0.30, streams 2.0x,
// speed 0.3x, layout #7; then version D, "Λεπτή λωρίδα": a thin solid band with deeper lobes (top 0.3, lobes 1.25). Drawn on <canvas class="menu-blood"> in the menu backdrop, outside .menu-stage
// so it hangs from the top of the screen whatever the stage's crop; the figures and logo sit on top of it.
// Units: the screen is 1600 units wide (height follows the screen). The state lives here, so the pour plays
// once per launch and the streams carry on between menu screens and runs.
// top: thickness of the solid band at the very top, lobes: how deep the lobes hang (both x mass)
const MENU_BLOOD = { color: "#c4161f", mass: 0.3, top: 0.3, lobes: 1.25, streams: 2, speed: 0.3, seed: 7, pourSeconds: 7, width: 1600 };
const menuBloodState = { sim: null, running: false, last: 0, canvas: null, boostAt: -Infinity };
// arriving at the main menu: the blood runs at `speed` and eases back to MENU_BLOOD.speed over `seconds` (owner, Dec 13 2026)
const MENU_BLOOD_BOOST = { speed: 1.6, seconds: 10 };

function menuBloodBoost() {
  menuBloodState.boostAt = performance.now();
}

function menuBloodSpeed(now) {
  const since = (now - menuBloodState.boostAt) / 1000;
  if (!(since >= 0 && since < MENU_BLOOD_BOOST.seconds)) return MENU_BLOOD.speed;
  const k = 1 - since / MENU_BLOOD_BOOST.seconds;
  return MENU_BLOOD.speed + (MENU_BLOOD_BOOST.speed - MENU_BLOOD.speed) * k * k;
}

function menuBloodRng(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function menuBloodHash(x) { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function menuBloodNoise(x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return menuBloodHash(i) * (1 - u) + menuBloodHash(i + 1) * u;
}

function menuBloodBuild() {
  const W = MENU_BLOOD.width;
  const R = menuBloodRng(MENU_BLOOD.seed);
  const rr = (a, b) => a + R() * (b - a);
  const hangs = [];
  for (let x = -60; x < W + 60; x += rr(105, 220)) hangs.push({ x, w: rr(60, 165), d: rr(25, 175) });
  const sim = { t: 0, R, hangs, drips: [], specks: [], holes: [], folds: [], s1: rr(0, 50), s2: rr(0, 50) };
  const n = Math.round(24 * MENU_BLOOD.streams);
  // staggered starts, so the fronts never move down together: a few right after the pour, the rest over the next minute
  for (let i = 0; i < n; i++) sim.drips.push(menuBloodNewDrip(sim, R() < 0.3 ? rr(0, 2) : rr(2, 22)));
  // splatter just outside the edge (red) and holes just inside it (black)
  for (let c = 0; c < 8; c++) {
    const cx = rr(0, W), spread = rr(40, 140), cnt = Math.round(rr(18, 55));
    for (let i = 0; i < cnt; i++) {
      const dy = (R() ** 1.6) * rr(10, 95);
      sim.specks.push({ x: cx + (R() - 0.5) * spread * 2, dy, r: rr(0.6, 3.6) * (1 - dy / 140) });
      if (R() < 0.6) sim.holes.push({ x: cx + (R() - 0.5) * spread * 2, dy: -(R() ** 1.4) * rr(6, 70), r: rr(0.6, 3.4) });
    }
  }
  // folds: tapered dark lines that run with the flow and end in the edge (y kept as a share of the mass depth)
  for (let i = 0; i < 8; i++) {
    let x = rr(0, W), f = rr(0.04, 0.45), a = (R() < 0.5 ? 1 : -1) * rr(0.35, 1.1);
    const pts = [], bend = rr(-0.012, 0.012), wmax = rr(2.2, 5.2), df = rr(0.012, 0.03);
    while (f < 0.97 && pts.length < 90) { pts.push([x, f]); a += bend; x += Math.sin(a) * 9; f += df * (0.6 + 0.4 * Math.cos(a)); }
    const count = pts.length;
    pts.forEach((q, j) => q.push(wmax * Math.sin(Math.PI * (j + 0.5) / count) ** 0.6 + 0.4));
    sim.folds.push(pts);
  }
  sim.R = Math.random; // later streams are free to differ
  return sim;
}

function menuBloodNewDrip(sim, wait) {
  const R = sim.R, rr = (a, b) => a + R() * (b - a);
  const h = R() < 0.9 ? sim.hangs[Math.floor(R() * sim.hangs.length)] : null;
  const x = h ? h.x + (R() - 0.5) * h.w * 0.3 : rr(10, MENU_BLOOD.width - 10);
  const w = rr(3, 10) * (R() < 0.15 ? 1.4 : 1);
  return { x, w, len: 0, max: 30 + R() ** 1.7 * 640, v: rr(4, 20) * (R() < 0.25 ? 0.5 : 1), ph: rr(0, 50), st: "wait", wait, life: rr(25, 60), kw: 1 };
}

function menuBloodPour(t) { return 1 - (1 - Math.min(1, t / MENU_BLOOD.pourSeconds)) ** 3; }

// bottom edge of the mass at x (smooth: no jitter, so the edge reads as one clean shape)
function menuBloodEdge(sim, x) {
  const t = sim.t;
  const top = (118 + 34 * menuBloodNoise(x * 0.004 + sim.s1) + 10 * menuBloodNoise(x * 0.021 + sim.s2) + 3 * menuBloodNoise(x * 0.06 + sim.s1)) * MENU_BLOOD.top;
  const creep = 1 + 0.15 * Math.min(1, t / 90);
  let lobes = 0;
  for (const h of sim.hangs) {
    const u = (x - h.x) / h.w;
    if (u > -1 && u < 1) lobes += h.d * creep * ((Math.cos(u * Math.PI) * 0.5 + 0.5) ** 1.8);
  }
  let e = (top + lobes * MENU_BLOOD.lobes) * MENU_BLOOD.mass + 2 * Math.sin(t * 0.25 + x * 0.008);
  return e * menuBloodPour(t);
}

function menuBloodStep(sim, dt) {
  sim.t += dt;
  const ready = menuBloodPour(sim.t) > 0.65;
  for (let i = 0; i < sim.drips.length; i++) {
    const d = sim.drips[i];
    if (d.st === "wait") { if (ready && (d.wait -= dt) <= 0) d.st = "run"; continue; }
    if (d.st === "run") {
      const v = d.v * (0.55 + 0.6 * menuBloodNoise(sim.t * 0.25 + d.ph)) * (1 - 0.85 * (d.len / d.max) ** 2);
      d.len += Math.max(0.6, v) * dt;
      if (d.len >= d.max) d.st = "stay";
    } else if (d.st === "stay") {
      if ((d.life -= dt) <= 0) d.st = "thin";
    } else {
      // a finished stream thins away and a new one starts somewhere else, so the screen never fills up
      d.kw -= dt / 10;
      if (d.kw <= 0.04) sim.drips[i] = menuBloodNewDrip(sim, 2 + Math.random() * 8);
    }
  }
}

// one stream as a closed outline: down the left side from inside the mass, round end, up the right side
function menuBloodDripOutline(sim, d) {
  const neck = d.w * 0.5 * d.kw * 3.4;
  const y0 = Math.min(menuBloodEdge(sim, d.x - neck), menuBloodEdge(sim, d.x), menuBloodEdge(sim, d.x + neck)) - 8;
  const left = [], right = [];
  const at = (s) => {
    const hw = d.w * 0.5 * d.kw * (1 + 2.4 * Math.exp(-s / 20)) * (1 - 0.3 * s / Math.max(d.max, 1));
    const x = d.x + 2.2 * Math.sin(s * 0.018 + d.ph) * (d.w / 9);
    left.push([x - hw, y0 + s]);
    right.push([x + hw, y0 + s]);
  };
  for (let s = 0; s < d.len; s += 4) at(s);
  at(d.len); // the exact front, so it moves smoothly every frame instead of in steps
  const a = left[left.length - 1], b = right[right.length - 1];
  const cx = (a[0] + b[0]) / 2, r = (b[0] - a[0]) / 2, tip = [];
  for (let i = 1; i < 10; i++) { const ang = Math.PI - Math.PI * i / 10; tip.push([cx + Math.cos(ang) * r, a[1] + Math.sin(ang) * r]); }
  return left.concat(tip, right.reverse());
}

// a tapered black ribbon for one fold
function menuBloodFoldOutline(sim, f) {
  const pts = f.map(([x, share, w]) => [x, share * menuBloodEdge(sim, x), w]);
  const left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)];
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len, hw = pts[i][2] / 2;
    left.push([pts[i][0] + nx * hw, pts[i][1] + ny * hw]);
    right.push([pts[i][0] - nx * hw, pts[i][1] - ny * hw]);
  }
  return left.concat(right.reverse());
}

function menuBloodArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] - pts[i][0]) * (pts[j][1] + pts[i][1]);
  return a;
}

function menuBloodAddShape(path, pts, sign) {
  if (pts.length < 3) return;
  if (Math.sign(menuBloodArea(pts)) !== sign) pts.reverse();
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
  path.closePath();
}

function menuBloodDraw(canvas, sim) {
  const cssW = canvas.clientWidth, cssH = canvas.clientHeight;
  if (!cssW || !cssH) return;
  const dpr = Math.min(document.body.classList.contains("native-arcade") ? 1.25 : 1.5, window.devicePixelRatio || 1);
  const cw = Math.round(cssW * dpr), ch = Math.round(cssH * dpr);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const c = canvas.getContext("2d");
  const W = MENU_BLOOD.width, k = cw / W, H = ch / k, p = menuBloodPour(sim.t);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cw, ch);
  c.setTransform(k, 0, 0, k, 0, 0);
  // the mass and every stream go into one path and are filled once, so no seam shows where they meet
  const mass = [[-10, -10]];
  for (let x = -10; x <= W + 10; x += 3) mass.push([x, menuBloodEdge(sim, x)]);
  mass.push([W + 10, -10]);
  const sign = Math.sign(menuBloodArea(mass)) || 1;
  const blood = new Path2D();
  menuBloodAddShape(blood, mass, sign);
  for (const d of sim.drips) {
    if (d.st === "wait" || d.len < 1) continue;
    const outline = menuBloodDripOutline(sim, d);
    if (outline[0][1] > H) continue;
    menuBloodAddShape(blood, outline, sign);
  }
  c.fillStyle = MENU_BLOOD.color;
  c.fill(blood, "nonzero");
  // splatter and holes arrive with the end of the pour
  if (p > 0.5) {
    c.globalAlpha = Math.min(1, (p - 0.5) * 3);
    const specks = new Path2D();
    for (const s of sim.specks) { const y = menuBloodEdge(sim, s.x) + s.dy; specks.moveTo(s.x + s.r, y); specks.arc(s.x, y, s.r, 0, Math.PI * 2); }
    c.fill(specks);
    const holes = new Path2D();
    for (const s of sim.holes) { const y = menuBloodEdge(sim, s.x) + s.dy; if (y > 2) { holes.moveTo(s.x + s.r, y); holes.arc(s.x, y, s.r, 0, Math.PI * 2); } }
    c.fillStyle = "#000";
    c.fill(holes);
    c.globalAlpha = 1;
  }
  // dark folds inside the mass (black on the black outside, so they need no clipping)
  const folds = new Path2D();
  for (const f of sim.folds) menuBloodAddShape(folds, menuBloodFoldOutline(sim, f), sign);
  c.fillStyle = "#000";
  c.fill(folds, "nonzero");
}

function menuBloodFrame(now) {
  const canvas = menuBloodState.canvas;
  if (!canvas || !canvas.isConnected || document.hidden) {
    menuBloodState.running = false;
    return;
  }
  const dt = Math.min(0.1, (now - menuBloodState.last) / 1000);
  menuBloodState.last = now;
  menuBloodStep(menuBloodState.sim, dt * menuBloodSpeed(now));
  menuBloodDraw(canvas, menuBloodState.sim);
  requestAnimationFrame(menuBloodFrame);
}

// called from initMenuBackdrop every time the menu is shown
function startMenuBlood() {
  const canvas = document.querySelector(".menu-blood");
  if (!canvas) return;
  menuBloodState.canvas = canvas;
  if (!menuBloodState.sim) menuBloodState.sim = menuBloodBuild();
  if (menuReducedMotion()) {
    // reduced motion: the poured, settled picture, no movement
    const sim = menuBloodState.sim;
    while (sim.t < 120) menuBloodStep(sim, 0.25);
    menuBloodDraw(canvas, sim);
    if (!menuBloodState.resizeBound) {
      menuBloodState.resizeBound = true;
      window.addEventListener("resize", () => { if (canvas.isConnected) menuBloodDraw(canvas, menuBloodState.sim); });
    }
    return;
  }
  if (menuBloodState.running) return;
  menuBloodState.running = true;
  menuBloodState.last = performance.now();
  requestAnimationFrame(menuBloodFrame);
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && menuBloodState.canvas && menuBloodState.canvas.isConnected) startMenuBlood();
});
