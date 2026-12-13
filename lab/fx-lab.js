// DEARTH effects lab: a test bench of in-game effects over the real game (fx-lab.html loads it after main.js).
// Nothing here is part of the game: it wraps a few of the game's global functions (render, submitGuess, readyRound,
// buyShopItem, rerollShop, startGame) to know what just happened, and draws in its own layer (#fxl) or through rules
// scoped to body.fx-on-<id>. Effects are switched on in the panel (the ΕΦΕ tab on the left; F2), stored in
// localStorage "dearthFxLabV1"; ▶ next to each one plays it on the current screen.
(() => {
  "use strict";
  const STORE = "dearthFxLabV1";
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sfx = (key) => { try { if (typeof playGameSfx === "function") playGameSfx(key); } catch (e) {} };
  // the game's state is a top-level const of main.js: shared with this script by name, not a property of window
  // eslint-disable-next-line no-undef
  const S = () => (typeof state !== "undefined" ? state : null);
  const ms = (v) => { try { return typeof gameMs === "function" ? gameMs(v) : v; } catch (e) { return v; } };

  // ---------------------------------------------------------------- the list
  // [id, name, what it does, recommended]
  const GROUPS = [
    ["1 · Η αποκάλυψη του TARGET", "Το παιχνίδι αποκαλύπτει πλέον τις μαντεψιές μία μία και το TARGET στο τέλος. Όσα ανοίξεις εδώ παίζουν μόλις τελειώσει αυτή η αποκάλυψη.", [
      ["targetRoll", "Κύλινδρος TARGET", "Μετά το GUESS ο αριθμός του TARGET γυρίζει σαν κύλινδρος κουλοχέρη, επιβραδύνει και καρφώνεται στην τιμή του.", true],
      ["guessFly", "Οι μαντεψιές μαζεύονται", "Οι αριθμοί όλων, και ο δικός σου, πετάνε από τις κάρτες στο κουτί του TARGET, σαν να ρίχνονται στο ίδιο καζάνι.", true],
      ["numberLine", "Η γραμμή του στόχου", "Ένας χάρακας 0–100 κάτω από τους DAMNED: κάθε μαντεψιά είναι μια γραμμούλα, το TARGET ένας κόκκινος πάσσαλος και κόκκινες κλωστές δείχνουν πόσο μακριά έπεσε ο καθένας.", true],
      ["verdict", "Ετυμηγορία", "Μια λέξη πάνω από τη μαντεψιά σου μόλις φανεί το TARGET: EXACT, CLOSE, NEAR, FAR ή LOST, με την απόσταση.", false],
      ["ranks", "Ο πιο κοντινός και ο χειρότερος", "Πλαίσιο γύρω από όποιον έπεσε πιο κοντά και κόκκινη σφραγίδα σε όποιον έπεσε πιο μακριά (αυτός πληρώνει το 10%).", false],
      ["calcInk", "Ο υπολογισμός γράφεται", "Η γραμμή Calc γράφεται από αριστερά προς τα δεξιά, σαν μελάνι.", false]]],
    ["2 · READY και ζημιά", "Τώρα όλη η ζημιά πέφτει ταυτόχρονα σε όλες τις κάρτες.", [
      ["stagger", "Χτυπήματα με σειρά", "Οι κάρτες χτυπιούνται μία μία, από το μικρότερο χτύπημα στο μεγαλύτερο, με το δικό τους τράνταγμα και κόκκινη λάμψη.", true],
      ["bigNumbers", "Ζημιά που πετάγεται", "Μεγάλοι αριθμοί ζημιάς πετάγονται από τις κάρτες και πέφτουν με βαρύτητα. Όσο μεγαλύτερο το χτύπημα, τόσο μεγαλύτερος και πιο κόκκινος ο αριθμός.", true],
      ["hitStop", "Πάγωμα στο χτύπημα", "Όταν χάνεις πολλή SOUL, η οθόνη παγώνει για μια στιγμή, αστράφτει και τραντάζεται, με κόκκινες άκρες.", true],
      ["soulShard", "Κομμάτι SOUL που σπάει", "Το κομμάτι της μπάρας SOUL που χάθηκε ξεκολλά και πέφτει.", false],
      ["countRoll", "Αριθμοί που μετράνε", "SOUL και SIN μετράνε ως την καινούργια τιμή αντί να αλλάζουν απότομα.", true]]],
    ["3 · KO, BOUNTY και SIN", "Τώρα η κάρτα γκριζάρει και τα SIN απλώς αλλάζουν αριθμό.", [
      ["burnKo", "Η κάρτα καίγεται", "Η κάρτα του DAMNED που έπεσε καίγεται από ένα σημείο προς τα έξω, με κόκκινη φλεγόμενη άκρη.", true],
      ["soulRise", "Η ψυχή φεύγει", "Μια χλωμή ψυχή σηκώνεται από την κάρτα και σβήνει ψηλά.", false]]],
    ["4 · Devil's Offerings", "", [
      ["buyFly", "Η αγορά πετάει στη θέση της", "Το SEAL ή το ARTIFACT που αγόρασες πετάει από το μαγαζί στη θέση του και προσγειώνεται με ένα δαχτυλίδι φωτός.", true],
      ["rerollFlip", "Reroll που γυρίζει τις κάρτες", "Στο Reroll οι κάρτες του μαγαζιού γυρίζουν ανάποδα και δείχνουν τις καινούργιες, μία μία.", true],
      ["tilt", "Κάρτες με βάθος", "Οι κάρτες του μαγαζιού, τα SEAL και τα ARTIFACTS γέρνουν προς το ποντίκι, σαν φυσικές κάρτες.", false]]],
    ["5 · Μαντεψιά και κουμπιά", "", [
      ["inkType", "Μελάνι στο πληκτρολόγημα", "Κάθε ψηφίο που γράφεις πετάει λίγο μελάνι και ο αριθμός κάνει ένα μικρό σάλτο. Πάνω από 100, τρέμει.", false],
      ["stamp", "Σφραγίδα στο πάτημα", "Το GUESS / READY / NEXT ROUND βουλιάζει όταν το πατάς και αφήνει ένα κόκκινο δαχτυλίδι, σαν σφραγίδα.", true],
      ["idlePulse", "Το κουμπί σε περιμένει", "Αν δεν κάνεις τίποτα για 6 δευτερόλεπτα, το κύριο κουμπί αρχίζει να πάλλεται απαλά.", false]]],
    ["6 · Ροή και ατμόσφαιρα", "", [
      ["lowSoul", "Καρδιοχτύπι σε χαμηλή SOUL", "Κάτω από 35% SOUL οι άκρες της οθόνης κοκκινίζουν στον ρυθμό μιας καρδιάς, που χτυπά πιο γρήγορα κάτω από 15%.", true],
      ["roundStamp", "Νέος γύρος", "Σε κάθε νέο γύρο ένα μεγάλο ROUND 7 σφραγίζεται στη μέση και ξεθωριάζει.", true],
      ["breathe", "Ζωντανοί DAMNED", "Οι φιγούρες των DAMNED ανασαίνουν και ταλαντεύονται ελάχιστα, η καθεμιά στον ρυθμό της.", false],
      ["lift", "Κάρτα που σηκώνεται", "Στο hover η κάρτα του DAMNED σηκώνεται λίγο, με σκιά από κάτω.", false]]]
  ];
  // effects that are now part of the game itself (09-table-fx.js): the lab no longer draws them, so they never show twice
  const IN_GAME = ["Τα SIN πετάνε στο ταμείο", "Δεν φτάνουν τα SIN", "Μοίρασμα καρτών (και η κάρτα που γυρίζει για νέο DAMNED)", "Αύρα BOSS", "Αποκάλυψη μαντεψιών μία μία με μπουμ στο TARGET", "Η χειρότερη μαντεψιά τρέμει"];
  const ALL = GROUPS.flatMap((g) => g[2]);
  const NAMES = Object.fromEntries(ALL.map(([id, n]) => [id, n]));
  const RECOMMENDED = ALL.filter((e) => e[3]).map((e) => e[0]);
  const on = new Set(RECOMMENDED);
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || "null");
    if (Array.isArray(saved)) { on.clear(); saved.forEach((id) => NAMES[id] && on.add(id)); }
  } catch (e) {}
  const has = (id) => on.has(id) && !reduced();

  // ---------------------------------------------------------------- the layer and small helpers
  const layer = document.createElement("div");
  layer.id = "fxl";
  document.body.appendChild(layer);

  function put(cls, x, y, w, h, html) {
    const el = document.createElement("div");
    el.className = cls;
    Object.assign(el.style, { left: `${x}px`, top: `${y}px` });
    if (w != null) el.style.width = `${w}px`;
    if (h != null) el.style.height = `${h}px`;
    if (html != null) el.innerHTML = html;
    layer.appendChild(el);
    return el;
  }
  const rectOf = (el) => (el && el.isConnected ? el.getBoundingClientRect() : null);
  const mid = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const card = (id) => $(`#app .bot-card[data-bot-id="${CSS.escape(String(id))}"]`);
  const after = (anim, fn) => anim.finished.then(fn, fn);
  const kill = (el, anim) => after(anim, () => el.remove());

  // a thing flying along a curve: el is placed with its centre at `from`, lands with its centre at `to`
  function fly(el, from, to, { dur = 700, lift = 120, delay = 0, s0 = 1, s1 = 0.6, spin = 0, onLand } = {}) {
    const w = el.offsetWidth, h = el.offsetHeight;
    const cx = (from.x + to.x) / 2 + rnd(-40, 40), cy = Math.min(from.y, to.y) - lift;
    const frames = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, u = 1 - t;
      const x = u * u * from.x + 2 * u * t * cx + t * t * to.x;
      const y = u * u * from.y + 2 * u * t * cy + t * t * to.y;
      frames.push({ transform: `translate(${x - w / 2}px, ${y - h / 2}px) scale(${s0 + (s1 - s0) * t}) rotate(${spin * t}deg)`, opacity: t > 0.92 ? 0.6 : 1 });
    }
    el.style.left = "0px"; el.style.top = "0px";
    const anim = el.animate(frames, { duration: ms(dur), delay: ms(delay), easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "both" });
    after(anim, () => { el.remove(); if (onLand) onLand(); });
    return anim;
  }

  function ring(x, y, size = 60, cls = "fx-ring", dur = 520) {
    const el = put(cls, x - size / 2, y - size / 2, size, size);
    kill(el, el.animate([{ transform: "scale(0.2)", opacity: 1 }, { transform: "scale(1.6)", opacity: 0 }], { duration: ms(dur), easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }));
  }

  function bump(el, scale = 1.18, dur = 260) {
    if (!el) return;
    el.animate([{ transform: "scale(1)" }, { transform: `scale(${scale})` }, { transform: "scale(1)" }], { duration: ms(dur), easing: "cubic-bezier(0.3, 0.7, 0.3, 1)" });
  }

  function shake(el, px = 6, dur = 320) {
    if (!el) return;
    const k = [];
    for (let i = 0; i <= 8; i++) {
      const f = 1 - i / 8;
      k.push({ transform: `translate(${(i % 2 ? -1 : 1) * px * f}px, ${rnd(-0.4, 0.4) * px * f}px)` });
    }
    k[k.length - 1] = { transform: "translate(0,0)" };
    el.animate(k, { duration: ms(dur), easing: "linear" });
  }

  // a ghost copy of an element's text, in its own font and size, placed over it
  function ghostText(src, text) {
    const r = rectOf(src);
    if (!r) return null;
    const cs = getComputedStyle(src);
    const el = put("fx-ghost", r.left, r.top, null, null, text);
    Object.assign(el.style, { fontSize: cs.fontSize, fontFamily: cs.fontFamily, color: cs.color, lineHeight: `${r.height}px`, height: `${r.height}px`, minWidth: `${r.width}px`, textAlign: "center" });
    return el;
  }

  // ---------------------------------------------------------------- what the game looks like right now
  function snap() {
    const s = S();
    if (!s || !s.player) return null;
    return {
      mode: s.mode,
      stage: s.stage,
      round: s.round,
      hp: s.player.hp,
      maxHp: s.player.maxHp,
      credits: s.player.credits,
      passives: (s.player.passives || []).map((p) => `${p.id}:${p.stack || 1}`).join(","),
      actives: (s.player.actives || []).length,
      target: s.roundState ? s.roundState.target : null,
      bots: new Map((s.bots || []).map((b) => [b.id, { hp: b.hp, max: b.maxHp, elim: !!b.eliminated, boss: !!b.isBoss, reward: b.reward }])),
      ids: (s.bots || []).map((b) => b.id).join(",")
    };
  }

  // ---------------------------------------------------------------- 1. the TARGET
  function playTargetRoll(final) {
    const big = $("#app .target-big");
    const r = rectOf(big);
    if (!big || !r) return;
    const cs = getComputedStyle(big);
    const box = put("fx-roll", r.left - 10, r.top, r.width + 20, r.height);
    box.style.fontSize = cs.fontSize;
    box.style.background = "#000";
    const hide = big.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms(1150), fill: "none" });
    let n = 0;
    const steps = 20;
    const tick = () => {
      n += 1;
      if (n >= steps) {
        box.remove();
        hide.cancel();
        big.animate([{ transform: "scale(1.7)", filter: "blur(3px)", opacity: 0.4 }, { transform: "scale(0.94)", filter: "blur(0)", opacity: 1, offset: 0.6 }, { transform: "scale(1)" }], { duration: ms(360), easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
        const p = mid(rectOf(big) || r);
        ring(p.x, p.y, r.height * 1.5);
        sfx("targetLand");
        return;
      }
      box.textContent = String(n === steps - 1 ? final : Math.floor(Math.random() * 100));
      // fast at first, then slower and slower
      setTimeout(tick, ms(22 + Math.pow(n / steps, 3) * 220));
    };
    tick();
  }

  function playGuessFly() {
    const big = $("#app .target-big");
    const tr = rectOf(big);
    if (!tr) return;
    const to = mid(tr);
    const sources = $$("#app .bot-card:not(.eliminated) .bot-stats .mini-stat:first-child strong").filter((el) => /^\d+$/.test(el.textContent.trim()));
    const input = $("#guessInput");
    if (input && /^\d+$/.test(input.value)) sources.push(input);
    sources.forEach((src, i) => {
      const text = src.value != null ? src.value : src.textContent.trim();
      const g = ghostText(src, text);
      if (!g) return;
      g.style.color = src === input ? "#dc2a2f" : "#e9e3d6";
      const r = rectOf(src);
      fly(g, mid(r), to, { dur: 620, lift: 70 + i * 6, delay: i * 55, s1: 0.35, onLand: () => bump(big, 1.12, 180) });
    });
  }

  function playCalcInk() {
    const line = $("#app .target-calc-line");
    if (!line) return;
    line.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: ms(900), delay: ms(250), easing: "steps(18, end)", fill: "backwards" });
  }

  // the number line, the verdict and the ranks are drawn again after every render while a TARGET is shown
  let lineEl = null, lineKey = "", verdictEl = null, verdictKey = "", rankEls = [], rankKey = "";

  function shownGuesses() {
    const s = S(), round = s && s.roundState;
    if (!round || !Number.isFinite(round.target)) return null;
    const list = [];
    (s.bots || []).forEach((b) => {
      const el = card(b.id);
      if (!el || b.eliminated) return;
      const strong = $(".bot-stats .mini-stat:first-child strong", el);
      const v = strong && /^\d+$/.test(strong.textContent.trim()) ? Number(strong.textContent.trim()) : null;
      if (v != null) list.push({ id: b.id, guess: v, el, you: false });
    });
    const yours = Number.isFinite(round.playerEffectiveGuess) ? Math.ceil(round.playerEffectiveGuess) : null;
    if (yours != null) list.push({ id: "you", guess: yours, el: $("#guessInput"), you: true });
    return { target: Math.ceil(round.target), list };
  }

  const targetShown = () => {
    const s = S();
    return s && s.mode === "arcade" && (s.stage === "active" || s.stage === "summary") && !s.gameOver;
  };

  function drawNumberLine(animate) {
    const g = targetShown() && has("numberLine") ? shownGuesses() : null;
    const grid = $("#app .bot-grid"), gr0 = rectOf(grid);
    const cardsBottom = Math.max(0, ...$$("#app .bot-grid .bot-card").map((c) => c.getBoundingClientRect().bottom));
    const gr = gr0 && { left: gr0.left, width: gr0.width, bottom: cardsBottom || gr0.bottom };
    document.body.classList.toggle("fx-line-shown", !!(g && gr));
    if (!g || !gr) { if (lineEl) { lineEl.remove(); lineEl = null; lineKey = ""; } return; }
    const left = gr.left + gr.width * 0.08, width = gr.width * 0.84, top = gr.bottom + 10;
    const key = `${left}|${width}|${top}|${g.target}|${g.list.map((m) => m.id + ":" + m.guess).join(",")}`;
    if (key === lineKey && lineEl) return;
    const fresh = !lineEl;
    lineKey = key;
    if (!lineEl) lineEl = put("fx-line", 0, 0, null, null);
    Object.assign(lineEl.style, { left: `${left}px`, top: `${top}px`, width: `${width}px` });
    const max = Math.max(100, g.target, ...g.list.map((m) => m.guess));
    const X = (v) => (clamp(v, 0, max) / max) * width;
    let html = `<div class="ax"></div>`;
    const youX = (g.list.find((m) => m.you) || {}).guess;
    for (let v = 0; v <= max; v += 10) {
      html += `<div class="tk" style="left:${X(v)}px"></div>`;
      // the tick number under YOU gives its place to the word
      if (youX == null || Math.abs(X(v) - X(youX)) > 22) html += `<div class="tl" style="left:${X(v)}px">${v}</div>`;
    }
    // labels that would touch get stacked upwards
    const sorted = g.list.filter((m) => !m.you).sort((a, b) => a.guess - b.guess);
    let lastX = -99, level = 0;
    sorted.forEach((m) => {
      const x = X(m.guess);
      level = x - lastX < 26 ? level + 1 : 0;
      lastX = x;
      m.level = level;
    });
    g.list.forEach((m) => {
      const x = X(m.guess), tx = X(g.target);
      const a = Math.min(x, tx), w = Math.abs(x - tx);
      html += `<div class="th" style="left:${a}px;width:${w}px;--o:${x < tx ? "left" : "right"};opacity:${m.you ? 1 : 0.55}"></div>`;
      if (m.you) html += `<div class="mk you" style="left:${x}px"></div><div class="ml you" style="left:${x}px;top:47px">YOU</div>`;
      else html += `<div class="mk" style="left:${x}px"></div><div class="ml" style="left:${x}px;top:${2 - m.level * 15}px">${m.guess}</div>`;
    });
    html += `<div class="stake" style="left:${X(g.target)}px"></div><div class="sl" style="left:${X(g.target)}px">${g.target}</div>`;
    lineEl.innerHTML = html;
    if (animate || fresh) {
      $$(".mk, .ml", lineEl).forEach((el, i) => el.animate([{ transform: `${el.classList.contains("ml") ? "translateX(-50%) " : ""}translateY(-14px)`, opacity: 0 }, { transform: `${el.classList.contains("ml") ? "translateX(-50%) " : ""}translateY(0)`, opacity: 1 }], { duration: ms(260), delay: ms(i * 30), easing: "cubic-bezier(0.3, 0.7, 0.3, 1)", fill: "backwards" }));
      const stake = $(".stake", lineEl), sl = $(".sl", lineEl);
      stake.animate([{ transform: "translateY(-60px) scaleY(1.6)", opacity: 0 }, { transform: "translateY(0) scaleY(1)", opacity: 1 }], { duration: ms(280), delay: ms(420), easing: "cubic-bezier(0.5, 0, 0.75, 0)", fill: "backwards" });
      sl.animate([{ opacity: 0, transform: "translateX(-50%) scale(1.8)" }, { opacity: 1, transform: "translateX(-50%) scale(1)" }], { duration: ms(260), delay: ms(650), fill: "backwards" });
      $$(".th", lineEl).forEach((el) => el.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: ms(420), delay: ms(720), easing: "cubic-bezier(0.3, 0.7, 0.3, 1)", fill: "backwards" }));
    }
  }

  const VERDICTS = [[0, "EXACT", "#ff4a4f"], [2, "CLOSE", "#e9e3d6"], [5, "NEAR", "#e9e3d6"], [12, "FAR", "#8d877c"], [Infinity, "LOST", "#7d0d11"]];
  function drawVerdict(animate) {
    const g = targetShown() && has("verdict") ? shownGuesses() : null;
    const you = g && g.list.find((m) => m.you);
    const input = $("#guessInput"), r = rectOf(input);
    if (!you || !r) { if (verdictEl) { verdictEl.remove(); verdictEl = null; verdictKey = ""; } return; }
    const d = Math.abs(you.guess - g.target);
    const [, word, color] = VERDICTS.find(([lim]) => d <= lim);
    const key = `${word}|${d}|${r.left}|${r.top}`;
    if (key === verdictKey && verdictEl) return;
    verdictKey = key;
    if (!verdictEl) verdictEl = put("fx-verdict", 0, 0);
    verdictEl.innerHTML = `${word}<small>${d === 0 ? "ON THE TARGET" : `${d} AWAY`}</small>`;
    Object.assign(verdictEl.style, { left: `${r.left - 24}px`, top: `${r.top + r.height / 2}px`, color });
    if (animate) verdictEl.animate([{ transform: "translate(-100%, -50%) scale(2.4)", opacity: 0, filter: "blur(4px)" }, { transform: "translate(-100%, -50%) scale(0.95)", opacity: 1, filter: "blur(0)", offset: 0.7 }, { transform: "translate(-100%, -50%) scale(1)" }], { duration: ms(420), delay: ms(1150), easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "backwards" });
  }

  function drawRanks(animate) {
    const g = targetShown() && has("ranks") ? shownGuesses() : null;
    if (!g || g.list.length < 2) { rankEls.forEach((el) => el.remove()); rankEls = []; rankKey = ""; return; }
    const dist = g.list.map((m) => Math.abs(m.guess - g.target));
    const lo = Math.min(...dist), hi = Math.max(...dist);
    const picks = [];
    g.list.forEach((m, i) => {
      if (dist[i] === lo) picks.push([m, "best"]);
      else if (dist[i] === hi) picks.push([m, "worst"]);
    });
    const rects = picks.map(([m]) => rectOf(m.you ? $("#guessInput") : m.el));
    const key = picks.map(([m, k], i) => `${m.id}${k}${rects[i] && Math.round(rects[i].left)},${rects[i] && Math.round(rects[i].top)}`).join("|");
    if (key === rankKey) return;
    rankKey = key;
    rankEls.forEach((el) => el.remove());
    rankEls = picks.map(([m, kind], i) => {
      const r = rects[i];
      if (!r) return null;
      const el = put(`fx-rank ${kind}`, r.left - 4, r.top - 4, r.width + 8, r.height + 8, `<b>${kind === "best" ? "CLOSEST" : "WORST · 10%"}</b>`);
      if (animate) el.animate([{ opacity: 0, transform: "scale(1.08)" }, { opacity: 1, transform: "scale(1)" }], { duration: ms(380), delay: ms(1300), fill: "backwards" });
      return el;
    }).filter(Boolean);
  }

  function onReveal() {
    const s = S(), round = s.roundState;
    if (!round) return;
    if (has("guessFly")) playGuessFly();
    if (has("targetRoll")) setTimeout(() => playTargetRoll(Math.ceil(round.target)), has("guessFly") ? ms(150) : 0);
    if (has("calcInk")) playCalcInk();
    drawNumberLine(true);
    drawVerdict(true);
    drawRanks(true);
  }

  // ---------------------------------------------------------------- 2. damage
  function popNumber(x, y, amount, { heal = false, ratio = 0, delay = 0 } = {}) {
    const size = clamp(26 + amount * 1.3, 28, 78);
    const el = put(`fx-num${heal ? " heal" : ""}${ratio >= 0.35 ? " big" : ""}`, x, y, null, null, `${heal ? "+" : "-"}${amount}`);
    el.style.fontSize = `${size}px`;
    el.style.opacity = "0";
    const vx = rnd(-70, 70), up = heal ? 60 : rnd(70, 110), rot = rnd(-18, 18);
    const k = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const px = vx * t, py = heal ? -up * t : -up * 2.2 * t + 260 * t * t;
      const sc = t < 0.12 ? 0.4 + t / 0.12 * 0.9 : 1.3 - Math.min(0.3, (t - 0.12) * 0.8);
      k.push({ transform: `translate(-50%, -50%) translate(${px}px, ${py}px) rotate(${rot * t}deg) scale(${sc})`, opacity: t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1 });
    }
    kill(el, el.animate(k, { duration: ms(heal ? 1100 : 1000), delay: ms(delay), easing: "linear", fill: "both" }));
  }

  function hitCard(el, ratio, delay) {
    if (!el) return;
    setTimeout(() => {
      const r = rectOf(el);
      if (!r) return;
      shake(el, 3 + ratio * 16, 260 + ratio * 200);
      const f = put("fx-flash", r.left, r.top, r.width, r.height);
      kill(f, f.animate([{ opacity: 0.2 + ratio }, { opacity: 0 }], { duration: ms(520), easing: "ease-out" }));
      sfx(ratio >= 0.4 ? "hitBig" : ratio >= 0.15 ? "hitMid" : "hitSmall");
    }, ms(delay));
  }

  function onBotDamage(hits) {
    // hits: [{id, amount, max}] — smallest first, the biggest last
    hits.sort((a, b) => a.amount - b.amount);
    hits.forEach((h, i) => {
      const el = card(h.id);
      const delay = has("stagger") ? 120 + i * 150 : 0;
      const ratio = h.amount / Math.max(1, h.max);
      if (has("stagger")) hitCard(el, ratio, delay);
      if (has("bigNumbers") && el) {
        const face = $(".bot-face", el) || el, r = rectOf(face);
        if (r) popNumber(r.left + r.width / 2, r.top + r.height * 0.55, h.amount, { ratio, delay });
      }
    });
    return hits.length ? 120 + hits.length * 150 : 0;
  }

  function onPlayerDamage(amount, max, prevHp, delay = 0) {
    const ratio = amount / Math.max(1, max);
    const wrap = $("#app .health-wrap");
    setTimeout(() => {
      if (has("bigNumbers") && wrap) {
        const r = rectOf(wrap);
        popNumber(r.left + r.width / 2, r.top + r.height / 2, amount, { ratio: ratio * 3 });
      }
      if (has("hitStop") && ratio >= 0.05) {
        const app = $("#app");
        const k = 4 + Math.min(14, ratio * 60);
        app.animate([{ filter: "none" }, { filter: "brightness(1.9) contrast(1.35)", offset: 0.12 }, { filter: "brightness(1.9) contrast(1.35)", offset: 0.3 }, { filter: "none" }], { duration: ms(260) });
        setTimeout(() => shake(app, k, 360), ms(90));
        const edge = put("fx-edge", 0, 0, null, null);
        edge.style.inset = "0";
        kill(edge, edge.animate([{ opacity: 0 }, { opacity: clamp(ratio * 5, 0.4, 1), offset: 0.15 }, { opacity: 0 }], { duration: ms(700) }));
      }
      if (has("soulShard")) {
        const bar = $("#app .health-wrap .health-bar"), r = rectOf(bar);
        if (r) {
          const w = Math.max(4, r.width * ratio), x = r.left + r.width * clamp((prevHp - amount) / max, 0, 1);
          const sh = put("fx-shard", x, r.top, w, r.height);
          kill(sh, sh.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: `translate(${rnd(10, 30)}px, 70px) rotate(${rnd(12, 30)}deg)`, opacity: 0 }], { duration: ms(800), easing: "cubic-bezier(0.5, 0, 0.75, 0)" }));
        }
      }
    }, ms(delay));
  }

  // counting numbers: the text runs from the old value to the new; a render in between writes the final value,
  // which the next frame replaces again until the count is done
  const counters = new Map();
  function countText(el, from, to, fmt, dur = 600) {
    if (!el || from === to || !Number.isFinite(from) || !Number.isFinite(to) || Math.abs(to - from) > 100000) return;
    const id = el.closest(".health-wrap") ? "hp" : el.closest(".credit-wrap") ? "sin" : el;
    const start = performance.now();
    counters.set(id, true);
    const stepFn = (now) => {
      const live = typeof id === "string" ? (id === "hp" ? $("#app .health-wrap .health-row strong") : $("#app .credit-wrap .stat-value")) : el;
      const t = clamp((now - start) / ms(dur), 0, 1);
      const e = 1 - Math.pow(1 - t, 3);
      if (live) live.textContent = fmt(Math.round(from + (to - from) * e));
      if (t < 1) requestAnimationFrame(stepFn);
      else counters.delete(id);
    };
    requestAnimationFrame(stepFn);
  }

  // ---------------------------------------------------------------- 3. KO and SIN
  function burnCard(el, delay = 0) {
    setTimeout(() => {
      const r = rectOf(el);
      if (!r) return;
      const ox = rnd(25, 75), oy = rnd(30, 70);
      const burn = put("fx-burn", r.left, r.top, r.width, r.height);
      const ember = put("fx-ember", r.left, r.top, r.width, r.height);
      const R = Math.hypot(r.width, r.height);
      const start = performance.now(), dur = ms(950);
      const frame = (now) => {
        const t = clamp((now - start) / dur, 0, 1), rad = t * R * 1.05;
        const mask = `radial-gradient(circle at ${ox}% ${oy}%, #000 ${rad}px, transparent ${rad + 2}px)`;
        burn.style.webkitMaskImage = burn.style.maskImage = mask;
        burn.style.opacity = String(0.82);
        ember.style.background = `radial-gradient(circle at ${ox}% ${oy}%, transparent ${Math.max(0, rad - 14)}px, rgba(255,120,40,0.95) ${rad - 3}px, rgba(220,42,47,0.9) ${rad}px, transparent ${rad + 6}px)`;
        if (t < 1) requestAnimationFrame(frame);
        else {
          ember.remove();
          kill(burn, burn.animate([{ opacity: 0.82 }, { opacity: 0 }], { duration: ms(700), delay: ms(250) }));
        }
      };
      requestAnimationFrame(frame);
    }, ms(delay));
  }

  function soulRise(el, delay = 0) {
    setTimeout(() => {
      const face = el && ($(".bot-face", el) || el), r = rectOf(face);
      if (!r) return;
      const p = mid(r);
      for (let i = 0; i < 3; i++) {
        const w = put("fx-wisp", p.x - 17 + rnd(-10, 10), p.y - 35);
        const sway = rnd(-30, 30);
        kill(w, w.animate([
          { transform: "translateY(10px) scale(0.6, 0.4)", opacity: 0 },
          { transform: `translate(${sway * 0.3}px, -40px) scale(0.9, 1)`, opacity: 0.9, offset: 0.25 },
          { transform: `translate(${sway}px, -170px) scale(0.35, 1.5)`, opacity: 0 }
        ], { duration: ms(1500 + i * 250), delay: ms(i * 160), easing: "cubic-bezier(0.3, 0.2, 0.4, 1)", fill: "both" }));
      }
    }, ms(delay));
  }

  function sinCounter() { return $("#app .credit-wrap .stat-value") || $("#app .credit-wrap"); }

  function sinFlyIn(from, amount, delay = 0, startValue = null) {
    const dest = sinCounter(), dr = rectOf(dest);
    if (!dr || !from) return;
    const to = mid(dr);
    const n = clamp(amount, 1, 14);
    for (let i = 0; i < n; i++) {
      const c = put("fx-sin", 0, 0);
      fly(c, { x: from.x + rnd(-10, 10), y: from.y + rnd(-10, 10) }, to, {
        dur: 560 + rnd(0, 160), lift: rnd(60, 160), delay: delay + i * 55, s0: 1.2, s1: 0.8, spin: rnd(-200, 200),
        onLand: () => { bump(sinCounter(), 1.22, 200); if (i === 0) sfx("sinGain"); if (i === n - 1) ring(to.x, to.y, 46); }
      });
    }
  }

  function sinFlyOut(amount, toPoint) {
    const src = sinCounter(), sr = rectOf(src);
    if (!sr) return;
    const from = mid(sr);
    const n = clamp(amount, 1, 10);
    for (let i = 0; i < n; i++) {
      const c = put("fx-sin", 0, 0);
      const to = toPoint || { x: from.x + rnd(-60, 60), y: from.y + 90 };
      fly(c, from, { x: to.x + rnd(-14, 14), y: to.y + rnd(-10, 10) }, { dur: 480, lift: 50, delay: i * 40, s0: 1, s1: 0.4 });
    }
    if (sr) src.animate([{ color: "#dc2a2f" }, { color: "#ff9a9a" }, { color: "" }], { duration: ms(400) });
  }

  // ---------------------------------------------------------------- 4. the shop
  function shopCard(index) { return $$("#app .shop-slots > .item-card")[index] || null; }

  function buyFlight(fromCard, imgSrc, kind, before) {
    if (!fromCard || !imgSrc) return;
    const fr = rectOf(fromCard);
    // the destination: the SEAL slot that shows this sigil, or the ARTIFACTS list
    let dest = null;
    if (kind === "passive") {
      dest = $$("#app .passive-bar .passive-slot:not(.empty)").find((s) => { const i = $("img", s); return i && i.getAttribute("src") === imgSrc; }) || $$("#app .passive-bar .passive-slot:not(.empty)").pop();
    } else {
      dest = $$("#app .active-list > *").pop() || $("#app .active-panel");
    }
    const dr = rectOf(dest);
    if (!fr || !dr) return;
    const icon = document.createElement("img");
    icon.src = imgSrc;
    icon.className = "fx-icon";
    icon.style.width = icon.style.height = "74px";
    layer.appendChild(icon);
    const hideDest = dest.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms(640) });
    fly(icon, mid(rectOf($("img", fromCard)) || fr), mid(dr), {
      dur: 640, lift: 160, s0: 1, s1: kind === "passive" ? 1.4 : 0.8, spin: rnd(-20, 20),
      onLand: () => { hideDest.cancel(); bump(dest, 1.15, 300); ring(mid(dr).x, mid(dr).y, Math.max(dr.width, 80), "fx-ring bone", 650); }
    });
    if (has("sinFly")) sinFlyOut(before, mid(fr));
  }

  // ---------------------------------------------------------------- 6. flow
  function roundStamp(n) {
    const grid = $("#app .bot-grid"), r = rectOf(grid);
    const p = r ? mid(r) : { x: innerWidth / 2, y: innerHeight / 2 };
    const el = put("fx-stamp", p.x, p.y, null, null, `${n}<small>ROUND</small>`);
    kill(el, el.animate([
      { transform: "translate(-50%, -50%) scale(2.6)", opacity: 0, filter: "blur(8px)" },
      { transform: "translate(-50%, -50%) scale(0.96)", opacity: 1, filter: "blur(0)", offset: 0.22 },
      { transform: "translate(-50%, -50%) scale(1)", opacity: 1, offset: 0.65 },
      { transform: "translate(-50%, -62%) scale(1.02)", opacity: 0 }
    ], { duration: ms(1500), easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" }));
    const cell = $$("#app .round-kos-cell .stat-value")[0];
    setTimeout(() => bump(cell, 1.35, 320), ms(300));
  }

  function dealCards(ids, base = 0) {
    ids.forEach((id, i) => {
      const el = card(id);
      if (!el) return;
      el.animate([
        { transform: `translate(${rnd(-30, 30)}px, -120px) rotate(${rnd(-14, 14)}deg) scale(0.9)`, opacity: 0 },
        { transform: "translate(0, 6px) rotate(0) scale(1.01)", opacity: 1, offset: 0.8 },
        { transform: "none", opacity: 1 }
      ], { duration: ms(480), delay: ms(base + i * 90), easing: "cubic-bezier(0.25, 0.8, 0.3, 1)", fill: "backwards" });
    });
  }

  let lowEl = null;
  function drawLowSoul() {
    const s = S();
    const show = has("lowSoul") && s && s.mode === "arcade" && s.player && !s.gameOver && s.player.hp > 0 && s.player.hp / s.player.maxHp < 0.35;
    if (!lowEl) { lowEl = put("fx-low", 0, 0); lowEl.style.inset = "0"; }
    lowEl.classList.toggle("on", !!show);
    if (show) lowEl.style.setProperty("--beat", s.player.hp / s.player.maxHp < 0.15 ? "0.78s" : "1.4s");
  }

  // ---------------------------------------------------------------- watching the game
  let prev = null;
  let revealPending = false;

  function compare(before, now, ctx = {}) {
    if (!now || now.mode !== "arcade") return;
    // a new run: deal the whole table
    if (ctx.newGame) {
      if (has("deal")) dealCards((S().bots || []).map((b) => b.id), 100);
      if (has("roundStamp")) setTimeout(() => roundStamp(now.round), ms(250));
      return;
    }
    if (!before) return;
    // TARGET revealed: the game now shows the guesses one by one first; the lab's reveal effects wait for its end
    if (before.stage === "guess" && now.stage === "active") {
      const waitReveal = () => (typeof guessRevealActive === "function" && guessRevealActive() ? setTimeout(waitReveal, 100) : onReveal());
      waitReveal();
    }
    // damage to the DAMNED (shown right away; while SEALS animate the game shows the old SOUL, the lab does not wait)
    const hits = [];
    const kos = [];
    now.bots.forEach((b, id) => {
      const o = before.bots.get(id);
      if (!o) return;
      if (b.hp < o.hp) hits.push({ id, amount: Math.round(o.hp - b.hp), max: b.max });
      if (!o.elim && b.elim) kos.push(id);
    });
    let hitTime = 0;
    if (hits.length) hitTime = onBotDamage(hits);
    if (now.hp < before.hp) onPlayerDamage(Math.round(before.hp - now.hp), now.maxHp, before.hp, has("stagger") ? hitTime : 0);
    if (has("countRoll")) {
      if (now.hp !== before.hp) countText($("#app .health-wrap .health-row strong"), Math.round(before.hp), Math.round(now.hp), (v) => `${v}/${now.maxHp}`, 700);
      if (now.credits !== before.credits && !(has("sinFly") && now.credits > before.credits)) countText($("#app .credit-wrap .stat-value"), before.credits, now.credits, (v) => String(v), 500);
    }
    kos.forEach((id, i) => {
      const el = card(id);
      const d = (has("stagger") ? hitTime : 0) + i * 120;
      if (has("burnKo")) burnCard(el, d);
      if (has("soulRise")) soulRise(el, d + 200);
    });
    // SIN gained: from the cards that fell (their BOUNTY), else from the middle of the table
    if (now.credits > before.credits && has("sinFly") && !ctx.bought) {
      const gain = now.credits - before.credits;
      const sources = kos.map((id) => rectOf($(".bot-reward", card(id) || document.createElement("i")) || card(id))).filter(Boolean);
      const delay = (has("stagger") ? hitTime : 0) + (kos.length ? 500 : 0);
      // the counter climbs as the coins land
      const el = $("#app .credit-wrap .stat-value");
      if (el) countText(el, before.credits, now.credits, (v) => String(v), 560 + Math.min(gain, 14) * 55 + delay);
      if (sources.length) {
        const each = Math.ceil(gain / sources.length);
        sources.forEach((r, i) => sinFlyIn(mid(r), each, delay + i * 140));
      } else {
        const gr = rectOf($("#app .center-console")) || rectOf($("#app .bot-grid"));
        if (gr) sinFlyIn(mid(gr), gain, delay);
      }
    }
    // a new DAMNED took a fallen one's seat
    if (has("deal") && before.ids !== now.ids && before.round === now.round) {
      const fresh = [...now.bots.keys()].filter((id) => !before.bots.has(id));
      if (fresh.length) dealCards(fresh, 150);
    }
    // a new round
    if (now.round > before.round) {
      if (has("roundStamp")) roundStamp(now.round);
      if (has("deal")) {
        const fresh = [...now.bots.keys()].filter((id) => !before.bots.has(id));
        if (fresh.length) dealCards(fresh, 250);
      }
    }
  }

  // wrap one of the game's global functions: fn(before) runs before it, then(after, before, result) after it
  function wrap(name, then) {
    const orig = window[name];
    if (typeof orig !== "function") return;
    window[name] = function (...args) {
      const before = snap();
      const ctx = { args };
      if (then.pre) then.pre(ctx, before);
      const result = orig.apply(this, args);
      try { then.post(ctx, before, snap(), result); } catch (e) { console.error("[fx-lab]", e); }
      return result;
    };
  }

  // every render: redraw the pieces that follow the screen, and catch changes made outside the wrapped calls
  const origRender = window.render;
  window.render = function (...args) {
    const r = origRender.apply(this, args);
    try { afterRender(); } catch (e) { console.error("[fx-lab]", e); }
    return r;
  };
  let busy = 0;
  function afterRender() {
    const now = snap();
    if (!busy && prev && now) compare(prev, now);
    prev = now;
    drawNumberLine(false);
    drawVerdict(false);
    drawRanks(false);
    drawLowSoul();
    if (has("idlePulse")) armIdle();
  }

  // the wrapped calls compare once with what they know (a buy, a reroll, a new run), and the renders inside
  // them are not compared again
  const quiet = (name, post) => wrap(name, {
    pre: () => { busy += 1; },
    post: (ctx, before, now, result) => { busy -= 1; post(ctx, before, now, result); prev = snap(); }
  });

  quiet("startGame", (ctx, before, now) => compare(before, now, { newGame: true }));
  quiet("buyShopItem", (ctx, before, now) => {
    const index = ctx.args[0];
    if (!before || !now) return;
    const bought = now.credits < before.credits || now.passives !== before.passives || now.actives !== before.actives;
    if (!bought) return;
    if (has("buyFly")) buyFlight(ctx.fromCard, ctx.imgSrc, ctx.kind, before.credits - now.credits);
    else if (has("sinFly") && now.credits < before.credits) sinFlyOut(before.credits - now.credits, ctx.fromCard && mid(rectOf(ctx.fromCard) || { left: 0, top: 0, width: 0, height: 0 }));
    if (has("countRoll")) countText($("#app .credit-wrap .stat-value"), before.credits, now.credits, (v) => String(v), 500);
  });
  // the shop card and its picture have to be read before the buy re-renders the shop
  {
    const w = window.buyShopItem;
    window.buyShopItem = function (index) {
      const el = shopCard(index);
      const img = el && $("img", el);
      const slot = S() && S().shop && S().shop[index];
      pendingBuy = { fromCard: el ? el.cloneNode(true) : null, rect: rectOf(el), imgSrc: img && img.getAttribute("src"), kind: slot && slot.item && slot.item.type };
      return w.apply(this, arguments);
    };
  }
  let pendingBuy = null;
  // buyFlight needs the card's rectangle from before the buy: give it a stand-in element at that place
  const origBuyFlight = buyFlight;
  buyFlight = function (fromCard, imgSrc, kind, cost) {
    const pb = pendingBuy;
    pendingBuy = null;
    if (!pb || !pb.rect) return;
    const stand = put("", pb.rect.left, pb.rect.top, pb.rect.width, pb.rect.height);
    const img = document.createElement("img");
    img.style.cssText = "position:absolute;left:12px;top:12px;width:70px;height:70px";
    stand.appendChild(img);
    origBuyFlight(stand, pb.imgSrc, pb.kind, cost);
    setTimeout(() => stand.remove(), 50);
  };

  // only the player's own rerolls (the button); the game also rerolls the shop by itself at every new round
  ["rerollShopClick", "rerollShopPayingSatanToll"].forEach((name) => quiet(name, (ctx, before, now) => {
    if (!now) return;
    if (has("rerollFlip")) {
      $$("#app .shop-slots > .item-card").forEach((el, i) => el.animate([
        { transform: "perspective(700px) rotateY(90deg)", opacity: 0.3 },
        { transform: "perspective(700px) rotateY(-8deg)", opacity: 1, offset: 0.75 },
        { transform: "perspective(700px) rotateY(0)" }
      ], { duration: ms(420), delay: ms(i * 90), easing: "cubic-bezier(0.3, 0.7, 0.3, 1)", fill: "backwards" }));
    }
    if (now.credits < before.credits) {
      if (has("sinFly")) sinFlyOut(before.credits - now.credits, mid(rectOf($("#rerollShop")) || { left: 0, top: 0, width: 0, height: 0 }));
      if (has("countRoll")) countText($("#app .credit-wrap .stat-value"), before.credits, now.credits, (v) => String(v), 400);
    }
  }));

  // ---------------------------------------------------------------- input: typing, pressing, idling, tilting
  document.addEventListener("input", (e) => {
    if (e.target.id !== "guessInput" || !has("inkType")) return;
    const el = e.target, r = rectOf(el);
    const v = Number(el.value);
    if (el.value && (v > 100 || v < 0)) { shake(el, 7, 300); return; }
    el.animate([{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(1)" }], { duration: ms(200), easing: "cubic-bezier(0.3, 0.7, 0.3, 1)" });
    if (!r) return;
    for (let i = 0; i < 7; i++) {
      const d = put("fx-dot", r.left + r.width * 0.55, r.top + r.height / 2);
      const a = rnd(0, Math.PI * 2), dist = rnd(18, 46), s = rnd(0.4, 1.3);
      kill(d, d.animate([{ transform: `scale(${s})`, opacity: 0.9 }, { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist}px) scale(${s * 0.3})`, opacity: 0 }], { duration: ms(rnd(300, 520)), easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }));
    }
  }, true);

  document.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest && e.target.closest("#mainAction");
    if (btn && has("stamp") && !btn.disabled) {
      btn.animate([{ transform: "scale(1)" }, { transform: "scale(0.92)" }, { transform: "scale(1.03)" }, { transform: "scale(1)" }], { duration: ms(260), easing: "cubic-bezier(0.3, 0.7, 0.3, 1)" });
      const p = mid(rectOf(btn));
      ring(p.x, p.y, 70, "fx-ring", 520);
      ring(p.x, p.y, 120, "fx-ring", 720);
    }
    // a buy that cannot be paid
    const shopEl = e.target.closest && e.target.closest("#app .shop-slots > .item-card");
    if (shopEl && has("cantAfford")) {
      const b = $(".shop-buy-button", shopEl);
      if (b && b.disabled) {
        shake(shopEl, 8, 320);
        const sin = sinCounter();
        if (sin) sin.animate([{ color: "#ff3b40", transform: "scale(1.25)" }, { color: "", transform: "scale(1)" }], { duration: ms(500) });
      }
    }
    resetIdle();
  }, true);
  document.addEventListener("keydown", resetIdle, true);

  let idleTimer = 0, idleAnim = null;
  function resetIdle() {
    clearTimeout(idleTimer);
    if (idleAnim) { idleAnim.cancel(); idleAnim = null; }
    if (has("idlePulse")) idleTimer = setTimeout(startIdle, 6000);
  }
  function armIdle() { if (!idleTimer && !idleAnim) idleTimer = setTimeout(startIdle, 6000); }
  function startIdle() {
    idleTimer = 0;
    const btn = $("#mainAction");
    const s = S();
    if (!btn || btn.disabled || !has("idlePulse") || !s || s.mode !== "arcade" || s.pauseOpen) return;
    idleAnim = btn.animate([
      { boxShadow: "0 0 0 rgba(220,42,47,0)", transform: "scale(1)" },
      { boxShadow: "0 0 22px rgba(220,42,47,0.75)", transform: "scale(1.04)" },
      { boxShadow: "0 0 0 rgba(220,42,47,0)", transform: "scale(1)" }
    ], { duration: 1500, iterations: Infinity, easing: "ease-in-out" });
  }

  document.addEventListener("mousemove", (e) => {
    if (!has("tilt")) return;
    const el = e.target.closest && e.target.closest("#app .item-card, #app .passive-slot:not(.empty), #app .active-list > *");
    $$("[data-fx-tilt]").forEach((t) => { if (t !== el) { t.style.removeProperty("--fx-rx"); t.style.removeProperty("--fx-ry"); t.style.removeProperty("--fx-s"); t.removeAttribute("data-fx-tilt"); } });
    if (!el) return;
    const r = el.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
    el.setAttribute("data-fx-tilt", "");
    el.style.setProperty("--fx-rx", `${(-ny * 12).toFixed(2)}deg`);
    el.style.setProperty("--fx-ry", `${(nx * 14).toFixed(2)}deg`);
    el.style.setProperty("--fx-s", "1.03");
  });

  // ---------------------------------------------------------------- demos (▶): each effect on the current screen
  const firstCards = () => $$("#app .bot-card[data-bot-id]:not(.eliminated)");
  const DEMOS = {
    targetRoll: () => playTargetRoll(Number(($("#app .target-big") || {}).textContent) || 42),
    guessFly: () => playGuessFly(),
    numberLine: () => { lineKey = ""; if (lineEl) { lineEl.remove(); lineEl = null; } drawNumberLine(true); if (!lineEl) note("Φαίνεται μετά το GUESS."); },
    verdict: () => { verdictKey = ""; if (verdictEl) { verdictEl.remove(); verdictEl = null; } drawVerdict(true); if (!verdictEl) note("Φαίνεται μετά το GUESS."); },
    ranks: () => { rankKey = ""; drawRanks(true); if (!rankEls.length) note("Φαίνεται μετά το GUESS."); },
    calcInk: () => playCalcInk(),
    stagger: () => firstCards().forEach((el, i) => hitCard(el, 0.1 + i * 0.1, 120 + i * 150)),
    bigNumbers: () => firstCards().forEach((el, i) => { const r = rectOf($(".bot-face", el)); if (r) popNumber(r.left + r.width / 2, r.top + r.height * 0.55, 4 + i * 7, { ratio: i * 0.1, delay: i * 150 }); }),
    hitStop: () => onPlayerDamage(18, 100, 80),
    soulShard: () => onPlayerDamage(15, 100, 70),
    countRoll: () => {
      const s = S();
      countText($("#app .health-wrap .health-row strong"), Math.max(0, s.player.hp - 25), s.player.hp, (v) => `${v}/${s.player.maxHp}`, 900);
      countText($("#app .credit-wrap .stat-value"), 0, s.player.credits, (v) => String(v), 900);
    },
    burnKo: () => { const c = firstCards(); burnCard(c[c.length - 1]); },
    soulRise: () => { const c = firstCards(); soulRise(c[c.length - 1]); },
    sinFly: () => { const c = firstCards()[0]; const r = rectOf(c && ($(".bot-reward", c) || c)); if (r) sinFlyIn(mid(r), 7); },
    buyFly: () => {
      const el = shopCard(0), img = el && $("img", el);
      if (!el || !img) return note("Χρειάζεται μια κάρτα στο μαγαζί.");
      const dest = $$("#app .passive-bar .passive-slot").shift();
      const icon = document.createElement("img");
      icon.src = img.getAttribute("src"); icon.className = "fx-icon"; icon.style.width = icon.style.height = "74px";
      layer.appendChild(icon);
      const dr = rectOf(dest);
      fly(icon, mid(rectOf(img)), mid(dr), { dur: 640, lift: 160, s1: 1.4, onLand: () => { bump(dest, 1.15, 300); ring(mid(dr).x, mid(dr).y, Math.max(dr.width, 80), "fx-ring bone", 650); } });
    },
    rerollFlip: () => $$("#app .shop-slots > .item-card").forEach((el, i) => el.animate([{ transform: "perspective(700px) rotateY(90deg)", opacity: 0.3 }, { transform: "perspective(700px) rotateY(-8deg)", opacity: 1, offset: 0.75 }, { transform: "perspective(700px) rotateY(0)" }], { duration: ms(420), delay: ms(i * 90), easing: "cubic-bezier(0.3, 0.7, 0.3, 1)", fill: "backwards" })),
    tilt: () => note("Πέρνα το ποντίκι πάνω από τις κάρτες του μαγαζιού ή τα SEAL."),
    cantAfford: () => { const el = shopCard(0); shake(el, 8, 320); const sin = sinCounter(); if (sin) sin.animate([{ color: "#ff3b40", transform: "scale(1.25)" }, { color: "", transform: "scale(1)" }], { duration: ms(500) }); },
    inkType: () => { const el = $("#guessInput"); if (el && !el.disabled) { el.focus(); el.dispatchEvent(new Event("input", { bubbles: true })); } else note("Γράψε έναν αριθμό στη μαντεψιά."); },
    stamp: () => { const btn = $("#mainAction"); if (btn) { const p = mid(rectOf(btn)); btn.animate([{ transform: "scale(1)" }, { transform: "scale(0.92)" }, { transform: "scale(1.03)" }, { transform: "scale(1)" }], { duration: 260 }); ring(p.x, p.y, 70); ring(p.x, p.y, 120, "fx-ring", 720); } },
    idlePulse: () => startIdle(),
    lowSoul: () => {
      const el = lowEl || put("fx-low", 0, 0);
      el.style.inset = "0"; el.style.setProperty("--beat", "1.1s"); el.classList.add("on");
      setTimeout(() => drawLowSoul(), 4000);
    },
    roundStamp: () => roundStamp((S() && S().round) || 7),
    deal: () => dealCards((S().bots || []).map((b) => b.id)),
    breathe: () => note("Πάνω στις κάρτες των DAMNED, όσο είναι ανοιχτό."),
    bossAura: () => note("Φαίνεται στις κάρτες BOSS (το SKIP πάνω δεξιά φέρνει BOSS γρήγορα)."),
    lift: () => note("Πέρνα το ποντίκι πάνω από τους DAMNED.")
  };

  function note(text) {
    const el = put("fx-verdict", innerWidth / 2, 90, null, null, `<small style="font-size:18px">${text}</small>`);
    el.style.color = "#e9e3d6";
    el.style.transform = "translate(-50%, -50%)";
    el.style.textAlign = "center";
    kill(el, el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 2600 }));
  }

  // ---------------------------------------------------------------- the panel
  const tab = document.createElement("button");
  tab.id = "fx-tab";
  tab.textContent = "ΕΦΕ";
  const panel = document.createElement("aside");
  panel.id = "fx-panel";
  panel.innerHTML = `
    <button class="fx-close" data-fx-close title="Κλείσε (F2)">✕</button>
    <h1>Εφέ μέσα στο παιχνίδι</h1>
    <p class="fx-sub">Παίξε κανονικά με όσα είναι ανοιχτά. Το ▶ παίζει το εφέ τώρα, στην οθόνη που βλέπεις. Κλείνει με το ✕, με κλικ οπουδήποτε στο παιχνίδι ή με F2 (το F2 φέρνει πίσω και την καρτέλα ΕΦΕ αν την κρύψεις). Τα ★ είναι αυτά που θα πρότεινα να μπουν.</p>
    <div class="fx-bar">
      <button data-fx-all="rec">Μόνο τα ★</button>
      <button data-fx-all="all">Όλα</button>
      <button data-fx-all="none">Κανένα</button>
      <button data-fx-copy>Αντιγραφή επιλογών</button>
      <button data-fx-hide-tab>Κρύψε και την καρτέλα ΕΦΕ</button>
    </div>
    ${GROUPS.map(([title, moment, items]) => `
      <h2>${title}</h2>${moment ? `<p class="fx-moment">${moment}</p>` : ""}
      ${items.map(([id, name, desc, rec]) => `
        <div class="fx-row">
          <button class="fx-toggle" data-fx="${id}" aria-pressed="false"><b>${name}${rec ? "<i>★</i>" : ""}</b><span>${desc}</span></button>
          <button class="fx-demo" data-fx-demo="${id}" title="Παίξε το τώρα">▶</button>
        </div>`).join("")}`).join("")}
    <h2>Μπήκαν ήδη στο παιχνίδι</h2>
    <p class="fx-moment">${IN_GAME.join(" · ")}. Παίζουν κανονικά και εδώ, από το ίδιο το παιχνίδι.</p>
    <div class="fx-chosen"></div>`;
  document.body.append(tab, panel);

  function sync() {
    ALL.forEach(([id]) => document.body.classList.toggle(`fx-on-${id}`, on.has(id)));
    $$("[data-fx]", panel).forEach((b) => b.setAttribute("aria-pressed", on.has(b.dataset.fx)));
    const names = ALL.filter(([id]) => on.has(id)).map(([, n]) => n);
    $(".fx-chosen", panel).textContent = names.length ? `Ανοιχτά (${names.length}): ${names.join(", ")}` : "Κανένα εφέ ανοιχτό.";
    try { localStorage.setItem(STORE, JSON.stringify([...on])); } catch (e) {}
    lineKey = verdictKey = rankKey = "";
    drawNumberLine(false); drawVerdict(false); drawRanks(false); drawLowSoul();
    if (!on.has("idlePulse")) resetIdle();
  }
  tab.addEventListener("click", () => panel.classList.toggle("open"));
  // capture phase: F2 works even while a button inside the panel has the focus
  document.addEventListener("keydown", (e) => { if (e.key === "F2") { e.preventDefault(); tab.hidden = false; panel.classList.toggle("open"); } }, true);
  // a click anywhere on the game closes the panel (and still reaches the game)
  document.addEventListener("pointerdown", (e) => {
    if (panel.classList.contains("open") && !panel.contains(e.target) && e.target !== tab) panel.classList.remove("open");
  }, true);
  panel.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.hasAttribute("data-fx-close")) { panel.classList.remove("open"); return; }
    if (t.hasAttribute("data-fx-hide-tab")) { tab.hidden = true; panel.classList.remove("open"); note("Η καρτέλα ΕΦΕ κρύφτηκε. Το F2 τη φέρνει πίσω."); return; }
    if (t.dataset.fx) { on.has(t.dataset.fx) ? on.delete(t.dataset.fx) : on.add(t.dataset.fx); sync(); }
    else if (t.dataset.fxDemo) { const f = DEMOS[t.dataset.fxDemo]; if (f) f(); }
    else if (t.dataset.fxAll) {
      on.clear();
      if (t.dataset.fxAll === "rec") RECOMMENDED.forEach((id) => on.add(id));
      if (t.dataset.fxAll === "all") ALL.forEach(([id]) => on.add(id));
      sync();
    } else if (t.hasAttribute("data-fx-copy")) {
      const text = $(".fx-chosen", panel).textContent;
      navigator.clipboard && navigator.clipboard.writeText(text).then(() => { t.textContent = "Αντιγράφηκε"; setTimeout(() => (t.textContent = "Αντιγραφή επιλογών"), 1400); }, () => {});
    }
  });
  // clicks inside the panel must not reach the game's own handlers (blood drops, menu keys...)
  ["pointerdown", "mousedown", "keydown"].forEach((type) => panel.addEventListener(type, (e) => e.stopPropagation()));
  addEventListener("resize", () => { lineKey = verdictKey = rankKey = ""; drawNumberLine(false); drawVerdict(false); drawRanks(false); });

  sync();
  prev = snap();
  window.fxLab = { on, snap, DEMOS };
})();
