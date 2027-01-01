/* ---------- In-place screen updates ----------
   During a run the screen is patched instead of rebuilt: elements that did not
   change stay in the page (no image re-decode, no layout from scratch, running
   animations keep running). An element whose inline style changed is swapped
   for a fresh one, because inline styles carry the animation timing
   (hudPopAttrs, hitShakeAttrs, sealSummonAttrs) and those rely on a new element. */
const MORPH_LIVE_STYLE = /--ring-[a-z]+\s*:\s*[^;]*;?/g;
let lastRenderedMode = null;

function bindOn(element, type, handler, options) {
  const store = element.__dearthHandlers || (element.__dearthHandlers = {});
  if (store[type]) element.removeEventListener(type, store[type]);
  store[type] = handler;
  element.addEventListener(type, handler, options);
}

function morphStyleKey(element) {
  return (element.getAttribute("style") || "").replace(MORPH_LIVE_STYLE, "").replace(/\s+/g, "");
}

function morphSameNode(current, next) {
  if (current.nodeType !== next.nodeType) return false;
  if (current.nodeType !== 1) return true;
  if (current.nodeName !== next.nodeName) return false;
  if ((current.getAttribute("id") || "") !== (next.getAttribute("id") || "")) return false;
  if (current.getAttribute("data-morph-key") !== next.getAttribute("data-morph-key")) return false;
  if (morphStyleKey(current) !== morphStyleKey(next)) return false;
  if (current.nodeName === "IMG" && current.getAttribute("src") !== next.getAttribute("src")) return false;
  return true;
}

function morphAttributes(current, next) {
  const liveStyle = (current.getAttribute("style") || "").match(MORPH_LIVE_STYLE);
  for (const attr of Array.from(current.attributes)) {
    if (attr.name === "style") continue;
    if (!next.hasAttribute(attr.name)) current.removeAttribute(attr.name);
  }
  for (const attr of Array.from(next.attributes)) {
    if (attr.name === "style") continue;
    if (current.getAttribute(attr.name) !== attr.value) {
      if (current.nodeName === "INPUT" && attr.name === "value") current.value = attr.value;
      current.setAttribute(attr.name, attr.value);
    }
  }
  if (!liveStyle && !next.hasAttribute("style") && current.hasAttribute("style")) current.removeAttribute("style");
  if (current.nodeName === "INPUT") {
    if (!next.hasAttribute("value") && current.type !== "checkbox" && current.type !== "range" && current.value && document.activeElement !== current) current.value = "";
    if (current.type === "checkbox") current.checked = next.hasAttribute("checked");
    if (current.type === "range" && next.hasAttribute("value")) current.value = next.getAttribute("value");
  }
}

function morphNode(current, next) {
  if (current.nodeType !== 1) {
    if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
    return;
  }
  morphAttributes(current, next);
  morphChildren(current, next);
}

// nodes that live outside the render cycle (the moment cards): renders never touch or rebuild them
function isMorphKept(node) {
  return node?.nodeType === 1 && node.hasAttribute("data-morph-keep");
}

function morphChildren(current, next) {
  let a = current.firstChild;
  let b = next.firstChild;
  while (b) {
    const nextB = b.nextSibling;
    while (isMorphKept(a)) a = a.nextSibling;
    if (!a) {
      current.appendChild(b);
    } else if (morphSameNode(a, b)) {
      morphNode(a, b);
      a = a.nextSibling;
    } else {
      const nextA = a.nextSibling;
      current.replaceChild(b, a);
      a = nextA;
    }
    b = nextB;
  }
  while (a) {
    const nextA = a.nextSibling;
    if (!isMorphKept(a)) current.removeChild(a);
    a = nextA;
  }
}

function patchAppHtml(app, html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  morphChildren(app, template.content);
}

function render() {
  introGuardMode();
  updateFullscreenLayoutClass();
  const app = document.querySelector("#app");
  const className = `app ${state.mode === "pvp" ? "pvp-app" : ""} ${state.mode === "menu" ? "menu-app" : ""}`;
  const html = state.mode === "menu" ? renderMenuApp() : state.mode === "pvp" ? renderPvpApp() : renderArcadeApp();
  const canPatch = window.dearthDomMorph !== false && state.mode === "arcade" && lastRenderedMode === "arcade" && app.className === className && app.firstElementChild;
  if (app.className !== className) app.className = className;
  if (canPatch) patchAppHtml(app, html);
  else {
    app.innerHTML = html;
    // a full rebuild wipes the moment card; put a running one back
    if (state.mode === "arcade" && activeMoment && activeMoment.until > performance.now()) app.insertAdjacentHTML("beforeend", renderMoment());
  }
  lastRenderedMode = state.mode;
  syncSoundtrackToMode();
  bindEvents();
  afterRenderEffects();
  scheduleFitTexts();
  // the slot machine and the mission line up with the outer DAMNED cards
  if (state.mode === "arcade") syncSlotEdges();
  if (state.mode === "menu") initMenuBackdrop();
  focusGuessInputAfterRender();
  scheduleArcadeRunSave();
}

// ---------- other languages: text that does not fit gets smaller, the boxes keep their size ----------
// Only outside English (the English layout is the reference). Each rule: elements, the lines they may take, how
// small the text may get (scale of its own font size), and whether text sticking out at the top or bottom counts too. An element keeps shrinking in 5% steps until it takes no more
// lines than allowed and nothing sticks out; at the smallest size it stays as it is.
const FIT_TEXT_RULES = [
  [".panel-title", 1, 0.6],
  [".target-line", 1, 0.55],
  [".target-calc-line", 1, 0.6],
  [".item-name", 1, 0.7],
  [".primary-button", 1, 0.6],
  [".small-button", 1, 0.55],
  [".settings-tab", 1, 0.6],
  [".collection-tab", 1, 0.6],
  [".setting-label", 1, 0.65],
  [".settings-row > label", 1, 0.65],
  [".mission-text", 2, 0.65],
  [".end-title", 1, 0.4],
  [".stat-label", 1, 0.6],
  [".bot-personality", 1, 0.6],
  [".menu-button", 1, 0.6],
  [".pause-menu button", 1, 0.6],
  [".mission-title", 1, 0.6],
  [".mobile-numpad-action", 2, 0.55, true],
  [".slot-result", 2, 0.6],
  [".end-stat > span", 1, 0.65],
  [".record-label", 1, 0.65]
];

// lines of text in an element: its text rectangles, grouped by how far down they start
function textLineCount(el) {
  const range = document.createRange();
  const rects = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim()) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) if (rect.width > 0.5) rects.push(rect);
  }
  // a new line starts half a line or more below the last one (big display fonts overlap their line boxes)
  rects.sort((a, b) => a.top - b.top);
  let lines = 0;
  let lastTop = -Infinity;
  for (const rect of rects) {
    if (rect.top - lastTop >= rect.height / 2) {
      lines += 1;
      lastTop = rect.top;
    }
  }
  return Math.max(1, lines);
}

// text wider than its element's content box (buttons are a few px wider than their box even in English, so the
// text itself is measured, not scrollWidth)
function textSticksOut(el, vertical = false) {
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const left = box.left + parseFloat(style.borderLeftWidth || 0) + parseFloat(style.paddingLeft || 0) / 2 - 2;
  const right = box.right - parseFloat(style.borderRightWidth || 0) - parseFloat(style.paddingRight || 0) / 2 + 2;
  const range = document.createRange();
  range.selectNodeContents(el);
  const top = box.top + parseFloat(style.borderTopWidth || 0) - 2;
  const bottom = box.bottom - parseFloat(style.borderBottomWidth || 0) + 2;
  for (const rect of range.getClientRects()) {
    if (rect.width > 0.5 && (rect.left < left || rect.right > right || (vertical && (rect.top < top || rect.bottom > bottom)))) return true;
  }
  return style.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1;
}

// right after the render, and again once overlays that fade or slide in have their size
let fitTextsTimer = null;
function scheduleFitTexts() {
  if (currentLang() === "en") return;
  fitTextsToBoxes(document);
  requestAnimationFrame(() => fitTextsToBoxes(document));
  clearTimeout(fitTextsTimer);
  fitTextsTimer = setTimeout(() => fitTextsToBoxes(document), 450);
}

function fitTextsToBoxes(root = document) {
  if (currentLang() === "en" || !root) return;
  for (const [selector, maxLines, minScale, vertical] of FIT_TEXT_RULES) {
    root.querySelectorAll(selector).forEach((el) => {
      if (el.dataset.fitBase) el.style.removeProperty("font-size");
      if (!el.offsetParent && getComputedStyle(el).position !== "fixed") return;
      const base = parseFloat(getComputedStyle(el).fontSize);
      if (!base) return;
      el.dataset.fitBase = String(base);
      const fits = () => textLineCount(el) <= maxLines && !textSticksOut(el, vertical);
      for (let scale = 1; !fits() && scale > minScale + 0.001; ) {
        scale = Math.max(minScale, scale - 0.05);
        el.style.setProperty("font-size", `${(base * scale).toFixed(2)}px`, "important"); // many sizes in styles.css are !important
      }
    });
  }
}

function focusGuessInputAfterRender() {
  if (!state.shouldFocusGuessInput) return;
  if (state.mode !== "arcade" || state.stage !== "guess" || state.pauseOpen || state.gameOver || state.pendingActive || state.mobileOfferingsOpen) return;
  const input = document.querySelector("#guessInput");
  if (!input || input.disabled || input.readOnly) {
    state.shouldFocusGuessInput = false;
    return;
  }
  const focus = () => {
    if (document.activeElement === input) {
      state.shouldFocusGuessInput = false;
      return;
    }
    input.focus({ preventScroll: true });
    input.select();
    state.shouldFocusGuessInput = false;
  };
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(focus);
  } else {
    focus();
  }
}

function renderMenuApp() {
  const screen = state.menuScreen || "main";
  return `
    <main class="main-menu" aria-label="${t("main menu")}">
      ${menuBackdropState.node ? `<div class="menu-backdrop-slot"></div>` : renderMenuBackdrop()}
      <section class="main-menu-panel menu-screen-${escapeAttr(screen)}">
        ${
          screen === "play"
            ? renderPlayMenu()
            : screen === "arcade-options"
              ? renderArcadeOptionsMenu()
            : screen === "arcade-runs"
              ? renderArcadeRunsMenu()
            : screen === "options"
              ? renderOptionsMenu()
              : screen === "sound"
                ? renderSoundOptionsMenu()
                : screen === "records"
                  ? renderRecordsMenu()
                  : screen === "credits"
                    ? renderCreditsMenu()
                  : screen === "quit"
                    ? renderQuitMenu()
                    : renderMainMenu()
        }
      </section>
    </main>
    ${renderMobileMenuSettingsOverlay()}
    ${screen === "main" ? `<div class="menu-version">v${escapeHtml(GAME_VERSION)} &middot; ${t("early build")}</div>` : ""}
    ${state.menuCollectionOpen ? renderCollectionScreen("menu") : ""}
    ${state.menuGiftsOpen ? renderGiftsScreen() : ""}
    <div id="floatingTooltip" class="floating-tooltip" role="tooltip"></div>
  `;
}

function renderMainMenu() {
  return `
    <div class="main-menu-actions">
      <button class="menu-button" data-menu-action="play" data-nav-enter>${t("Play")}</button>
      <button class="menu-button" data-menu-action="options">${t("Options")}</button>
      ${NATIVE_IOS_APP ? "" : `<button class="menu-button" data-menu-action="quit">${t("Quit")}</button>`}
    </div>
  `;
}

function formatRunStartedAt(timestamp) {
  const date = new Date(Number(timestamp) || Date.now());
  return date.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function renderPlayMenu() {
  return `
    <div class="main-menu-actions">
      <button class="menu-button" data-menu-action="arcade" data-nav-enter>${t("Arcade")}</button>
      ${isNativeArcadeApp() ? "" : `<button class="menu-button" data-menu-action="pvp">${t("PvP")}</button>`}
      <button class="menu-button secondary-menu-button" data-menu-action="back" data-nav-back>${t("Back")}</button>
    </div>
  `;
}

function renderArcadeOptionsMenu() {
  const primaryButton = hasSavedArcadeRun()
    ? `<button class="menu-button" data-menu-action="continue-arcade" data-nav-enter>${t("Continue")}</button>`
    : `<button class="menu-button" data-new-run="arcade-options" data-nav-enter>${t("New Run")}</button>`;
  return `
    <div class="main-menu-actions">
      ${primaryButton}
      <button class="menu-button" data-menu-action="load-run">${t("Load Run")}</button>
      <button class="menu-button secondary-menu-button" data-menu-action="${isNativeArcadeApp() ? "back" : "play"}" data-nav-back>${t("Back")}</button>
    </div>
  `;
}

function renderArcadeRunsMenu() {
  const savedSlots = readArcadeRunSlots();
  const emptyCount = Math.max(0, ARCADE_RUN_SLOT_COUNT - savedSlots.length);
  const pendingDeleteSlot = savedSlots.find((slot) => slot.slotId === state.pendingRunDeleteSlotId);
  const savedRows = savedSlots
    .map(
      (slot, index) => `
        <article class="run-slot-row">
          <button class="run-slot-button saved-run-slot" data-run-slot-id="${escapeAttr(slot.slotId)}"${index === 0 ? " data-nav-enter" : ""}>
            <span class="run-slot-label">${t("Continue Run")}</span>
            <span class="run-slot-date">${escapeHtml(formatRunStartedAt(slot.startedAt))}</span>
          </button>
          <button
            class="run-remove-button"
            data-remove-run-slot-id="${escapeAttr(slot.slotId)}"
            data-tooltip="REMOVE RUN"
            aria-label="${t("Remove run")}"
          >X</button>
        </article>
      `
    )
    .join("");
  const emptyRows = Array.from({ length: emptyCount }, (_, index) => {
    return `
      <button class="run-slot-button empty-run-slot" data-new-run="${index}"${!savedSlots.length && index === 0 ? " data-nav-enter" : ""}>
        <span class="run-slot-label">${t("New Run")}</span>
      </button>
    `;
  }).join("");
  return `
    <div class="run-menu">
      <div class="run-slot-list" aria-label="${t("Saved runs")}">
        ${savedRows}${emptyRows}
      </div>
      ${
        pendingDeleteSlot
          ? `
            <div class="run-remove-confirm" data-nav-modal data-nav-return='[data-remove-run-slot-id="${escapeAttr(pendingDeleteSlot.slotId)}"]'>
              <div>${t("Are You Sure You Want To Remove This Run?")}</div>
              <div class="run-remove-confirm-date">${escapeHtml(formatRunStartedAt(pendingDeleteSlot.startedAt))}</div>
              <div class="run-remove-confirm-actions">
                <button class="small-button" data-confirm-remove-run="${escapeAttr(pendingDeleteSlot.slotId)}">${t("Yes")}</button>
                <button class="small-button" data-cancel-remove-run data-nav-start data-nav-enter data-nav-back>${t("No")}</button>
              </div>
            </div>
          `
          : ""
      }
      <button class="menu-button secondary-menu-button" data-menu-action="arcade" data-nav-back>${t("Back")}</button>
    </div>
  `;
}

function renderOptionsMenu() {
  return `
    <div class="main-menu-actions">
      <button class="menu-button" data-menu-action="sound-options" data-nav-enter>${t("Settings")}</button>
      <button class="menu-button" data-menu-action="records">${t("Records")}</button>
      <button class="menu-button" data-menu-action="collection">${t("Collection")}</button>
      <button class="menu-button" data-menu-action="gifts">${t("Shop")}</button>
      <button class="menu-button" data-menu-action="credits">${t("Credits")}</button>
      <button class="menu-button secondary-menu-button" data-menu-action="back" data-nav-back>${t("Back")}</button>
    </div>
  `;
}

// phone: Settings opens as the same framed card as Pause > Settings, over the menu art
// (rendered outside the menu panel so it can cover the screen)
function renderMobileMenuSettingsOverlay() {
  if (state.menuScreen !== "sound" || !isMobileArcadeView()) return "";
  {
    return `
    <div class="overlay visible pause-overlay menu-settings-overlay">
      <section class="end-card pause-card pause-settings-card">
        <h1 class="end-title">${t("Settings")}</h1>
        <div class="pause-sound-settings">${renderSettingsPanel("menu")}</div>
        <div class="pause-actions pause-back-row">
          <button class="primary-button" data-menu-action="options" data-nav-back>${t("Back")}</button>
        </div>
      </section>
    </div>
  `;
  }
}

function renderSoundOptionsMenu() {
  if (isMobileArcadeView()) return "";
  return `
    <div class="options-menu menu-settings-card">
      ${renderSettingsPanel("menu")}
      <button class="menu-button secondary-menu-button" data-menu-action="options" data-nav-back>${t("Back")}</button>
    </div>
  `;
}

/* ---------- Records: the Relic Wall ----------
   Every record is a framed plaque, grouped in tabs. Records the last run broke carry a NEW tag until
   the Records screen is left (recordsMarkSeen); their tab carries a red mark. Data: 02-run-records.js. */
const RECORDS_TABS = [
  { key: "guess", label: "Guess" },
  { key: "descent", label: "Descent" },
  { key: "eliminations", label: "Eliminations" },
  { key: "seals", label: "Seals" },
  { key: "builds", label: "Builds" },
  { key: "sin", label: "SIN" },
  { key: "challenges", label: "Challenges" }
];

// which tab shows each run record (for the NEW marks)
const RECORD_TAB_OF_KEY = {
  bestRunFirstGuessQuality: "guess",
  bestRunGuessQuality: "guess",
  mostCriticals: "guess",
  deepestDescent: "descent",
  highestRoundReached: "descent",
  fastestWin: "descent",
  mostBossEliminations: "descent",
  mostEliminations: "eliminations",
  mostPentakills: "eliminations",
  mostRoundEliminations: "eliminations",
  mostOverallDamage: "eliminations",
  mostSingleRoundDamage: "eliminations",
  mostOverallSealDamage: "seals",
  mostRoundSealDamage: "seals",
  highestEliteLevel: "seals"
};

function recordsTab() {
  if (!RECORDS_TABS.some((tab) => tab.key === state.recordsTab)) {
    const unseen = loadLifetimeRecords().unseen;
    state.recordsTab = RECORDS_TABS.find((tab) => unseen.some((key) => RECORD_TAB_OF_KEY[key] === tab.key))?.key || "guess";
  }
  return state.recordsTab;
}

function renderRecordPlaque({ label, value, sub = "", art = "", size = "", isNew = false, empty = false, extra = "" }) {
  const classes = ["record-plaque", size ? `record-plaque-${size}` : "", isNew ? "is-new" : "", empty ? "is-empty" : ""].filter(Boolean).join(" ");
  return `
    <div class="${classes}">
      ${isNew ? `<span class="record-new">${t("NEW")}</span>` : ""}
      ${art ? `<div class="record-art">${art}</div>` : ""}
      <strong class="record-value">${escapeHtml(String(value))}</strong>
      ${extra}
      <span class="record-label">${escapeHtml(label)}</span>
      ${sub ? `<small class="record-sub">${escapeHtml(sub)}</small>` : ""}
    </div>
  `;
}

const recordCountText = (value, one, many) => `${formatNumber(value)} ${t(value === 1 ? one : many)}`;

function renderRecordsMenu() {
  const records = loadArcadeRecords();
  const lifetime = loadLifetimeRecords();
  const progress = loadCollectionProgress();
  const unseen = new Set(lifetime.unseen);
  const tab = recordsTab();
  const sigil = (id) => (id && ITEMS[id] ? renderSealSigil(id, "record-sigil") : "");
  const lifetimePlaque = (label, value, sub, options = {}) =>
    renderRecordPlaque({ label: t(label), value: value > 0 ? formatNumber(value) : t("None"), sub: t(sub), empty: !(value > 0), ...options });
  // a best-of-one-run record
  const runPlaque = (key, label, sub = "in one run", options = {}) => {
    const record = records[key] || emptyRecord();
    const empty = !(record.value > 0);
    return renderRecordPlaque({
      label: t(label),
      value: recordValueDisplay(key, record),
      sub: t(!empty && record.name ? record.name : sub),
      art: !empty && record.id ? sigil(record.id) : "",
      isNew: unseen.has(key),
      empty,
      ...options
    });
  };

  let plaques = "";
  if (tab === "guess") {
    // the same three plaques for Guess quality (what you typed vs the TARGET as revealed) and
    // Submit quality (your final guess vs the final TARGET, after ARTIFACTS)
    const qualityPlaques = (name, recent, sum, rounds, recordKey, size) => {
      const recentQuality = guessQualityValue(recent.reduce((total, score) => total + score, 0), recent.length);
      const allQuality = guessQualityValue(sum, rounds);
      const best = records[recordKey];
      const strip = recent.length
        ? `<div class="record-guess-strip" aria-hidden="true">${recent.map((score) => `<i class="${score >= 100 ? "crit" : ""}" style="height:${Math.max(6, score)}%"></i>`).join("")}</div>`
        : "";
      return [
        renderRecordPlaque({
          label: t(name),
          value: recentQuality ?? "--",
          sub: recent.length ? t("last {count} guesses", { count: recent.length }) : t("no guesses yet"),
          size,
          empty: recentQuality === null,
          extra: strip
        }),
        renderRecordPlaque({
          label: t(name),
          value: allQuality ?? "--",
          sub: rounds ? t("all time · {guesses}", { guesses: recordCountText(rounds, "guess", "guesses") }) : t("all time"),
          empty: allQuality === null
        }),
        renderRecordPlaque({
          label: t("Best run {name}", { name: t(name) }),
          value: best.value > 0 ? formatNumber(best.value) : t("None"),
          sub: best.value > 0 ? t("one run · {guesses}", { guesses: recordCountText(best.guesses || 0, "guess", "guesses") }) : t("a run of {count}+ guesses", { count: GUESS_QUALITY_MIN_RUN_GUESSES }),
          isNew: unseen.has(recordKey),
          empty: !(best.value > 0)
        })
      ];
    };
    plaques = [
      // one row each: the last guesses (wide, with the strip), all time, best run
      ...qualityPlaques("Guess quality", lifetime.recentFirstGuesses, lifetime.firstGuessSum, lifetime.firstGuessRounds, "bestRunFirstGuessQuality", "wide"),
      ...qualityPlaques("Submit quality", lifetime.recentGuesses, lifetime.guessSum, lifetime.guessRounds, "bestRunGuessQuality", "wide"),
      lifetimePlaque("CRITICALS in a row", progress.best.critStreak || 0, "in one run"),
      runPlaque("mostCriticals", "Most CRITICALS")
    ].join("");
  } else if (tab === "descent") {
    const deepest = records.deepestDescent;
    // the BOSS that claimed you most; the DAMNED only while no BOSS ever has
    const deathCounts = Object.fromEntries(Object.entries(lifetime.deaths).map(([key, entry]) => [key, entry.count]));
    const bossDeaths = Object.fromEntries(Object.entries(deathCounts).filter(([key]) => key !== "damned"));
    const nemesis = topEntry(bossDeaths) || topEntry(deathCounts);
    const nemesisEntry = nemesis ? lifetime.deaths[nemesis.key] : null;
    plaques = [
      renderRecordPlaque({
        label: t("Deepest descent"),
        value: deepest.value > 0 ? deepestDescentText(deepest) : t("None"),
        sub: deepest.value > 0 ? t("round {round}", { round: formatNumber(deepest.round || 0) }) : "",
        size: "hero",
        isNew: unseen.has("deepestDescent"),
        empty: !(deepest.value > 0)
      }),
      runPlaque("highestRoundReached", "Highest round"),
      lifetimePlaque("Games beaten", progress.stats.gamesBeaten || 0, "all time"),
      lifetimePlaque("Runs played", lifetime.runs, "all time"),
      runPlaque("fastestWin", "Fastest win", "beat the 8 BOSSES"),
      runPlaque("mostBossEliminations", "Most BOSS kills"),
      lifetimePlaque("BOSSES at once", progress.best.bossesAtOnce || 0, "on the table"),
      renderRecordPlaque({
        label: t("Nemesis"),
        value: nemesisEntry ? t(nemesisEntry.name) : t("None"),
        sub: nemesisEntry ? t("claimed you {times}", { times: recordCountText(nemesisEntry.count, "time", "times") }) : t("who claims you most"),
        art: nemesisEntry?.image ? `<img class="record-nemesis-art" src="${escapeAttr(nemesisEntry.image)}" alt="" loading="lazy" />` : "",
        empty: !nemesisEntry
      })
    ].join("");
  } else if (tab === "eliminations") {
    plaques = [
      runPlaque("mostEliminations", "Most KOs", "in one run", { size: "hero" }),
      runPlaque("mostPentakills", "Most MASSACRES"),
      runPlaque("mostRoundEliminations", "KOs in one round"),
      runPlaque("mostOverallDamage", "Total damage", "in one run"),
      runPlaque("mostSingleRoundDamage", "Total damage", "in one round"),
      lifetimePlaque("DAMNED eliminated", progress.stats.eliminations || 0, "all time"),
      lifetimePlaque("Demons slain", progress.stats.goeticKills || 0, "all time"),
      lifetimePlaque("MASSACRES in a row", progress.best.pentakillStreak || 0, "in one run"),
      lifetimePlaque("Rounds without a KO", progress.best.noKoStreak || 0, "in a row")
    ].join("");
  } else if (tab === "seals") {
    const deepest = records.deepestDescent;
    const build = Array.isArray(deepest.build) ? deepest.build.filter((entry) => ITEMS[entry?.id]) : [];
    const artifacts = Array.isArray(deepest.artifacts) ? deepest.artifacts.filter((id) => ITEMS[id]) : [];
    const buildArt = build.length || artifacts.length
      ? `<div class="record-build${build.some((entry) => entry.elite > 0) ? " has-elite" : ""}">${build
          .map((entry) => `<span class="record-build-seal${entry.elite > 0 ? " elite" : ""}" title="${escapeAttr(t(ITEMS[entry.id].name))}">${sigil(entry.id)}${entry.elite > 0 ? `<em>${escapeHtml(romanNumeral(entry.elite))}</em>` : ""}</span>`)
          .join("")}${artifacts.map((id) => `<span class="record-build-artifact" title="${escapeAttr(t(ITEMS[id].name))}">${renderArtifactIcon(id, "record-artifact")}</span>`).join("")}</div>`
      : "";
    const known = (counts) => Object.fromEntries(Object.entries(counts).filter(([id]) => ITEMS[id]));
    const topSeal = topEntry(known(lifetime.sealRuns));
    const topArtifact = topEntry(known(lifetime.artifactUses));
    const topBuild = topEntry(Object.fromEntries(Object.entries(lifetime.builds).map(([key, entry]) => [key, entry.runs])));
    const buildLabel = (key) => t(runBuilds().find((entry) => entry.key === key)?.label || key);
    const topBuildDepth = topBuild ? lifetime.builds[topBuild.key].depth || 0 : 0;
    plaques = [
      renderRecordPlaque({
        label: t("Best build"),
        value: build.length || artifacts.length ? deepestDescentText(deepest) : t("None"),
        sub: build.length || artifacts.length ? t("what you held at your deepest descent") : "",
        size: "hero",
        extra: buildArt,
        isNew: unseen.has("deepestDescent"),
        empty: !(build.length || artifacts.length)
      }),
      renderRecordPlaque({
        label: t("Most played SEAL"),
        value: topSeal ? recordCountText(topSeal.value, "run", "runs") : t("None"),
        sub: topSeal ? t(ITEMS[topSeal.key].name) : t("all time"),
        art: topSeal ? sigil(topSeal.key) : "",
        empty: !topSeal
      }),
      renderRecordPlaque({
        label: t("Most played build"),
        value: topBuild ? buildLabel(topBuild.key) : t("None"),
        sub: topBuild
          ? t("{runs} · deepest {depth}", { runs: recordCountText(topBuild.value, "run", "runs"), depth: deepestDescentText({ depth: topBuildDepth, demons: Math.max(0, topBuildDepth - UNIQUE_BOSS_KEYS.length) }) })
          : t("all time"),
        empty: !topBuild
      }),
      renderRecordPlaque({
        label: t("Most played ARTIFACT"),
        value: topArtifact ? recordCountText(topArtifact.value, "use", "uses") : t("None"),
        sub: topArtifact ? t(ITEMS[topArtifact.key].name) : t("all time"),
        art: topArtifact ? renderArtifactIcon(topArtifact.key, "record-artifact") : "",
        empty: !topArtifact
      }),
      runPlaque("mostOverallSealDamage", "SEAL damage in one run"),
      runPlaque("mostRoundSealDamage", "SEAL damage in one round"),
      runPlaque("highestEliteLevel", "Highest ELITE")
    ].join("");
  } else if (tab === "builds") {
    // winrate = runs that beat the 8 BOSSES / runs counted since winrates are kept (runBuildKey says which build a run is)
    const winratePlaque = (label, entry, options = {}) => {
      const rated = entry?.rated || 0;
      const wins = entry?.wins || 0;
      return renderRecordPlaque({
        label: t(label),
        value: winrateText(wins, rated),
        sub: rated ? t("{wins} · {runs}", { wins: recordCountText(wins, "win", "wins"), runs: recordCountText(rated, "run", "runs") }) : t("no runs yet"),
        empty: !rated,
        ...options
      });
    };
    plaques = [
      // two columns wide: so it and the 9 builds fit in three rows
      winratePlaque("Winrate", lifetime, { size: "wide" }),
      ...runBuilds().map((build) => winratePlaque(build.label, lifetime.builds[build.key]))
    ].join("");
  } else if (tab === "challenges") {
    // every SEAL's achievement, without the SEAL: progress for counted ones (like the Collection),
    // and once met the BOSS pentagram on the left and a red line through the text
    const challenges = sealChallenges();
    const done = challenges.filter((challenge) => challenge.done).length;
    plaques = `
      <p class="challenges-summary">${t("{done} / {total} completed", { done: formatNumber(done), total: formatNumber(challenges.length) })}</p>
      <ol class="challenges-list">${challenges
        .map((challenge) => `
        <li class="challenge${challenge.done ? " done" : ""}">
          <span class="challenge-mark"${challenge.done ? ` aria-label="${t("Completed")}"` : ` aria-hidden="true"`}>${challenge.done ? BOSS_GLYPH_SVG : ""}</span>
          <span class="challenge-text">${descriptionHtml(t(challenge.text))}</span>
          ${!challenge.done && challenge.goal > 1 ? `<span class="challenge-progress">${formatNumber(challenge.value)} / ${formatNumber(challenge.goal)}</span>` : ""}
        </li>`)
        .join("")}
      </ol>`;
  } else {
    plaques = [
      lifetimePlaque("Most SIN held", progress.best.sinHeld || 0, "at once", { size: "hero" }),
      lifetimePlaque("SIN spent in one round", progress.best.roundSpent || 0, "in the Devil's Offerings"),
      lifetimePlaque("SIN earned", lifetime.sinEarned, "all time, sales not counted"),
      lifetimePlaque("Pacts signed", lifetime.pacts, "with Satan")
    ].join("");
  }

  const tabs = RECORDS_TABS.map((entry) => {
    const active = entry.key === tab;
    const hasNew = [...unseen].some((key) => RECORD_TAB_OF_KEY[key] === entry.key);
    return `<button class="records-tab${active ? " active" : ""}" data-menu-action="records-tab:${entry.key}" aria-pressed="${active}">${escapeHtml(t(entry.label))}${hasNew ? `<i class="records-tab-new" aria-label="${t("new record")}"></i>` : ""}</button>`;
  }).join("");
  return `
    <div class="records-menu relic-wall">
      <h2 class="records-title">${t("Records")}</h2>
      <nav class="records-tabs" aria-label="${t("Record groups")}">${tabs}</nav>
      <div class="records-wall records-wall-${escapeAttr(tab)}">${plaques}</div>
      <button class="menu-button secondary-menu-button" data-menu-action="options" data-nav-back>${t("Back")}</button>
    </div>
  `;
}

// ---------- Settings (main menu and Pause share it) ----------
// tab names: settings.tab.<key> in locales/en.js
const SETTINGS_TABS = [{ key: "audio" }, { key: "display" }, { key: "gameplay" }];

// settings picked from a short list with ‹ ›
// label: its settings.* key in locales/en.js; a value's name is settings.<key>.<value>
const SETTING_CHOICES = {
  animSpeed: {
    label: "settings.animSpeed",
    values: () => ANIM_SPEED_VALUES,
    get: () => animSpeed(),
    set: (value) => { state.display.animSpeed = value; },
    text: (value) => t("settings.animSpeed.value", { value })
  },
  outlineBoil: {
    label: "settings.outlineBoil",
    values: () => [0, 1, 2, 3],
    get: () => clamp(Math.round(Number(state.display.outlineBoil) || 0), 0, 3),
    set: (value) => { state.display.outlineBoil = value; },
    text: (value) => t(`settings.outlineBoil.${value}`)
  },
  screenShake: {
    label: "settings.screenShake",
    values: () => [0, 1, 2],
    get: () => (Number.isFinite(state.display.screenShake) ? state.display.screenShake : 2),
    set: (value) => { state.display.screenShake = value; },
    text: (value) => t(`settings.screenShake.${value}`)
  },
  flashes: {
    label: "settings.flashes",
    values: () => [1, 0],
    get: () => (state.display.flashes ? 1 : 0),
    set: (value) => { state.display.flashes = value; },
    text: (value) => t(`settings.flashes.${value}`)
  },
  textSize: {
    label: "settings.textSize",
    values: () => [0, 1],
    get: () => (state.display.textSize ? 1 : 0),
    set: (value) => { state.display.textSize = value; },
    text: (value) => t(`settings.textSize.${value}`)
  },
  // the two guide lines on the game screen: the "Pick a number" hint and the slot machine's "Satan's bets pay FAVOR."
  guideText: {
    label: "settings.guideText",
    values: () => [1, 0],
    get: () => (state.display.guideText === 0 ? 0 : 1),
    set: (value) => { state.display.guideText = value; },
    text: (value) => t(`settings.guideText.${value}`)
  },
  // the slot machine's look: Default (framed box, SPIN button) or Fancy (old machine with a lever)
  slotMachine: {
    label: "settings.slotMachine",
    values: () => [0, 1],
    get: () => (state.display.slotMachine === 1 ? 1 : 0),
    set: (value) => { state.display.slotMachine = value; },
    text: (value) => t(`settings.slotMachine.${value}`)
  },
  // the mouse cursor (CURSOR_STYLES): Cross, Quill, Ink arrow, System
  cursor: {
    label: "settings.cursor",
    values: () => [0, 1, 2, 3],
    get: () => clamp(Math.round(Number(state.display.cursor) || 0), 0, 3),
    set: (value) => { state.display.cursor = value; },
    text: (value) => t(`settings.cursor.${value}`)
  },
  // the main menu's turning background (MENU_BG_FILES): Red, Dark red, Dark, Normal (3 was added last, shown second)
  menuBg: {
    label: "settings.menuBg",
    values: () => [0, 3, 1, 2],
    get: () => clamp(Math.round(Number(state.display.menuBg) || 0), 0, 3),
    set: (value) => { state.display.menuBg = value; },
    text: (value) => t(`settings.menuBg.${value}`)
  },
  // the menu's vignette, grain and old film (09-menu-door.js), each On / Off
  menuVignette: {
    label: "settings.menuVignette",
    values: () => [1, 0],
    get: () => (state.display.menuVignette === 0 ? 0 : 1),
    set: (value) => { state.display.menuVignette = value; },
    text: (value) => t(`settings.menuVignette.${value}`)
  },
  menuGrain: {
    label: "settings.menuGrain",
    values: () => [1, 0],
    get: () => (state.display.menuGrain === 0 ? 0 : 1),
    set: (value) => { state.display.menuGrain = value; },
    text: (value) => t(`settings.menuGrain.${value}`)
  },
  menuFilm: {
    label: "settings.menuFilm",
    values: () => [1, 0],
    get: () => (state.display.menuFilm === 0 ? 0 : 1),
    set: (value) => { state.display.menuFilm = value; },
    text: (value) => t(`settings.menuFilm.${value}`)
  },
  fullscreen: {
    label: "settings.window",
    values: () => [0, 1],
    get: () => (isGameFullscreen() ? 1 : 0),
    set: (value) => setFullscreen(Boolean(value)),
    text: (value) => t(`settings.window.${value ? 1 : 0}`)
  },
  // only shown once a second language is ready (Pause > DEV > Language switches to any language for testing)
  language: {
    label: "settings.language",
    values: () => settingsLanguageCodes(),
    get: () => currentLang(),
    set: (value) => setLanguage(value),
    text: (value) => languageName(value)
  }
};

// The desktop (Electron) app exposes window.dearthDesktop (desktop/preload.cjs): its window is
// fullscreen at the Windows level, which the browser Fullscreen API cannot leave.
function desktopApp() {
  return typeof window !== "undefined" && window.dearthDesktop ? window.dearthDesktop : null;
}

function isGameFullscreen() {
  const desktop = desktopApp();
  if (desktop) return Boolean(desktop.isFullscreen());
  return Boolean(document.fullscreenElement);
}

function fullscreenSupported() {
  if (desktopApp()) return true;
  return !isNativeArcadeApp() && Boolean(document.documentElement?.requestFullscreen);
}

function setFullscreen(on) {
  const desktop = desktopApp();
  if (desktop) {
    desktop.setFullscreen(Boolean(on));
    return;
  }
  try {
    if (on && !document.fullscreenElement) document.documentElement.requestFullscreen?.()?.catch?.(() => {});
    else if (!on && document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
  } catch (error) {}
}

function settingSliderRow(prefix, key, label) {
  const value = Math.round((Number(state.sound[key]) || 0) * 100);
  const id = `${prefix}-${key}`;
  return `
    <div class="sound-setting setting-row">
      <label for="${id}">${escapeHtml(label)}</label>
      <input id="${id}" class="sound-slider" data-sound-setting="${key}" type="range" min="0" max="100" step="1" value="${value}" />
      <strong data-sound-value="${key}">${value}%</strong>
    </div>
  `;
}

function settingToggleRow(prefix, key, label) {
  const id = `${prefix}-${key}`;
  return `
    <label class="sound-toggle setting-row setting-toggle-row" for="${id}">
      <span class="setting-label">${escapeHtml(label)}</span>
      <input id="${id}" data-sound-setting="${key}" type="checkbox" ${state.sound[key] ? "checked" : ""} />
    </label>
  `;
}

function settingChoiceRow(key) {
  const choice = SETTING_CHOICES[key];
  const value = choice.get();
  const label = t(choice.label);
  return `
    <div class="setting-row setting-choice-row">
      <span class="setting-label">${escapeHtml(label)}</span>
      <div class="setting-choice">
        <button class="setting-arrow" data-setting-choice="${key}" data-step="-1" aria-label="${escapeHtml(t("settings.previous", { setting: label }))}">&lsaquo;</button>
        <strong data-setting-value="${key}">${escapeHtml(choice.text(value))}</strong>
        <button class="setting-arrow" data-setting-choice="${key}" data-step="1" aria-label="${escapeHtml(t("settings.next", { setting: label }))}">&rsaquo;</button>
      </div>
    </div>
  `;
}

function settingNote(text) {
  return `<div class="setting-note">${text}</div>`;
}

function renderSettingsPanel(prefix) {
  const tab = SETTINGS_TABS.some((entry) => entry.key === state.settingsTab) ? state.settingsTab : "audio";
  const tabs = SETTINGS_TABS.map(
    (entry) =>
      `<button class="settings-tab ${entry.key === tab ? "active" : ""}" data-settings-tab="${entry.key}" role="tab" aria-selected="${entry.key === tab}">${escapeHtml(t(`settings.tab.${entry.key}`))}</button>`
  ).join("");
  let rows = "";
  if (tab === "audio") {
    rows = [
      settingSliderRow(prefix, "masterVolume", t("settings.master")),
      settingSliderRow(prefix, "musicVolume", t("settings.music")),
      settingSliderRow(prefix, "sfxVolume", t("settings.effects")),
      settingToggleRow(prefix, "muted", t("settings.muteAll")),
      settingToggleRow(prefix, "muteInBackground", t("settings.muteInBackground"))
    ].join("");
  } else if (tab === "display") {
    rows = [
      settingsLanguageCodes().length > 1 ? settingChoiceRow("language") : "",
      fullscreenSupported() ? settingChoiceRow("fullscreen") : "",
      settingChoiceRow("outlineBoil"),
      settingChoiceRow("screenShake"),
      settingChoiceRow("flashes"),
      settingChoiceRow("textSize"),
      settingChoiceRow("guideText"),
      settingChoiceRow("slotMachine"),
      settingChoiceRow("cursor"),
      settingChoiceRow("menuBg"),
      settingChoiceRow("menuVignette"),
      settingChoiceRow("menuGrain"),
      settingChoiceRow("menuFilm")
    ].join("");
  } else {
    const controls = isNativeArcadeApp()
      ? ""
      : settingNote(`${t("settings.controlsHtml")}${menuKeysEnabled() ? ` &nbsp;·&nbsp; ${t("settings.menuKeysHtml")}` : ""}`);
    rows = [
      settingChoiceRow("animSpeed"),
      settingNote(escapeHtml(t("settings.animSpeedNote"))),
      controls,
      prefix === "menu" ? `<button class="small-button settings-wide-button" data-settings-replay-story>${escapeHtml(t("settings.replayStory"))}</button>` : ""
    ].join("");
  }
  return `
    <div class="settings-panel">
      <div class="settings-tabs" role="tablist">${tabs}</div>
      <div class="settings-rows" role="tabpanel">${rows}</div>
      <div class="settings-footer">
        <button class="small-button settings-reset-button" data-settings-reset>${escapeHtml(t("settings.reset"))}</button>
      </div>
    </div>
  `;
}

function renderQuitMenu() {
  return `
    <div class="main-menu-actions">
      <div class="quit-copy">${t("Close The Tab To Leave The Table.")}</div>
      <button class="menu-button secondary-menu-button" data-menu-action="back" data-nav-back>${t("Back")}</button>
    </div>
  `;
}

function renderArcadeApp() {
  const mobileArcade = isMobileArcadeView();
  if (isNativeArcadeApp()) {
    const targetPicking = state.pendingActive?.mode === "bot";
    if (targetPicking) {
      return `
        <div class="native-arcade-frame target-picking">
          <main class="arena native-board-panel">
            ${renderTopbar()}
            ${renderBots()}
            ${renderOverlay()}
            ${renderPentakillPopup()}
          </main>
          ${renderNativeTargetPickPanel()}
        </div>
        ${renderPauseMenu()}
        <div id="floatingTooltip" class="floating-tooltip" role="tooltip"></div>
      `;
    }
    const playerGuessCritical = Boolean(state.roundState?.criticalHitKeys?.has("player"));
    const slotBand = nativeSlotBandHtml();
    return `
      <div class="native-arcade-frame${slotBand ? " has-slot-band" : ""}">
        <main class="arena native-board-panel">
          ${renderTopbar()}
          ${renderBots()}
          ${renderOverlay()}
          ${renderPentakillPopup()}
        </main>
        ${slotBand}
        <div class="native-seal-actions" aria-label="${t("Menu controls")}">
          ${renderPauseButton()}
          ${satanDealButtonHtml()}
          ${renderMobileOfferingsButton()}
        </div>
        <section class="native-console-panel ${playerGuessCritical ? "critical-guess-panel" : ""}" aria-label="${t("Player guess")}">
          ${renderConsole()}
        </section>
        ${renderNativeInputPanel()}
        ${renderPassives()}
      </div>
      ${renderMobileOfferingsBackdrop()}
      <aside class="side-panel ${mobileArcade && state.mobileOfferingsOpen ? "mobile-open" : ""}">
        ${renderMobileOfferingsHeader()}
        ${renderShop()}
        ${renderActives()}
      </aside>
      ${renderPauseMenu()}
      <div id="floatingTooltip" class="floating-tooltip" role="tooltip"></div>
    `;
  }
  return `
    <div class="play-column">
      <main class="arena">
        ${renderPauseButton()}
        ${satanDealButtonHtml()}
        ${renderMobileOfferingsButton()}
        ${renderTopbar()}
        ${renderBots()}
        ${renderConsole()}
        ${renderOverlay()}
        ${renderPauseMenu()}
        ${renderPentakillPopup()}
      </main>
      ${renderPassives()}
    </div>
    ${renderMobileOfferingsBackdrop()}
    <aside class="side-panel ${mobileArcade && state.mobileOfferingsOpen ? "mobile-open" : ""}">
      ${renderMobileOfferingsHeader()}
      ${renderShop()}
      ${renderActives()}
    </aside>
    <div id="floatingTooltip" class="floating-tooltip" role="tooltip"></div>
  `;
}

function isMobileArcadeView() {
  return document.body.classList.contains("mobile-arcade");
}

function closeMobileOfferingsForTargetPick() {
  if (isMobileArcadeView()) state.mobileOfferingsOpen = false;
}

function renderMobileOfferingsButton() {
  if (!isMobileArcadeView()) return "";
  return `<button class="mobile-offerings-button" id="mobileOfferingsToggle" aria-label="${t("Open items")}">${t("Items")}</button>`;
}

function renderMobileOfferingsHeader() {
  if (!isMobileArcadeView()) return "";
  const playerSin = Math.max(0, Math.ceil(Number(state.player.credits) || 0));
  return `
    <div class="mobile-offerings-header">
      <div class="shop-title-wrap">
        <div class="panel-title">${t("Items")}</div>
      </div>
      <div class="mobile-offerings-sin">${formatNumber(playerSin)}${SIN_MARK}</div>
      <button class="small-button" id="mobileOfferingsClose">${t("Close")}</button>
    </div>
  `;
}

function renderMobileOfferingsBackdrop() {
  if (!isMobileArcadeView()) return "";
  return `<div class="mobile-offerings-backdrop ${state.mobileOfferingsOpen ? "visible" : ""}" id="mobileOfferingsBackdrop"></div>`;
}

function renderPauseButton() {
  return `<button class="pause-button" id="pauseButton" aria-label="${t("Pause")}">${t("Pause")}</button>`;
}

function currentRoundRevealStep() {
  const animation = state.roundRevealAnimation;
  if (!animation?.active) return null;
  return animation.sequence?.[animation.stepIndex] || null;
}

function roundRevealEffectActive() {
  return state.roundRevealAnimation?.active && state.roundRevealAnimation.phase === "effect";
}

// SEALS whose cast has already played: earlier steps of this animation, and SEALS
// animated in an earlier pass this round (the reveal-time Dev SEALS)
function roundRevealCastSealIds() {
  const animation = state.roundRevealAnimation;
  if (!animation?.active) return new Set();
  const sequence = animation.sequence || [];
  const cast = new Set(sequence.slice(0, Math.max(0, animation.stepIndex)).flatMap(roundRevealStepIds));
  const inThisPass = new Set(sequence.flatMap(roundRevealStepIds));
  const round = state.roundState;
  (round?.animatedPassiveIds || new Set()).forEach((id) => {
    if (!inThisPass.has(id) && round?.triggeredPassiveIds?.has(id)) cast.add(id);
  });
  return cast;
}

function roundRevealVisibleSealIds() {
  const animation = state.roundRevealAnimation;
  if (!animation?.active) return null;
  const visibleCount = Math.max(0, animation.stepIndex + (animation.phase === "effect" ? 1 : 0));
  return new Set((animation.sequence || []).slice(0, visibleCount).flatMap(roundRevealStepIds));
}

// bot: whose sources these are; a DAMNED the Seal of Satan has just hit shows its damage before the step is over
function roundRevealFilterSources(sources, bot = null) {
  const visibleSealIds = roundRevealVisibleSealIds();
  if (visibleSealIds && bot && state.roundRevealAnimation.satanHitIds?.includes(bot.id)) visibleSealIds.add("p111");
  if (!visibleSealIds) return sources || [];
  if (!visibleSealIds.size) return [];
  return (sources || []).filter((entry) => visibleSealIds.has(sealIdFromStatSource(entry?.source)));
}

function roundRevealSourceTotal(sources, { signed = false, damage = false } = {}) {
  return (sources || []).reduce((sum, entry) => {
    if (damage && entry?.kind === "saved") return sum;
    const raw = Number(entry?.amount || 0);
    if (!Number.isFinite(raw) || raw === 0) return sum;
    const amount = raw > 0 ? Math.ceil(raw) : -Math.ceil(Math.abs(raw));
    return sum + (signed ? amount : Math.abs(amount));
  }, 0);
}

function roundRevealBotSnapshot(bot) {
  return state.roundRevealAnimation?.before?.bots?.find((entry) => entry.id === bot?.id) || null;
}

function roundRevealBotDisplay(bot) {
  if (!roundRevealAnimationActive()) return null;
  const before = roundRevealBotSnapshot(bot);
  const damageSources = roundRevealFilterSources(bot.damageSources, bot);
  const healSources = roundRevealFilterSources(bot.healSources, bot);
  const sinSources = roundRevealFilterSources(bot.sinSources, bot);
  const memorySources = roundRevealFilterSources(bot.memorySources, bot);
  const damage = roundRevealSourceTotal(damageSources, { damage: true });
  const healing = roundRevealSourceTotal(healSources);
  const sin = roundRevealSourceTotal(sinSources, { signed: true });
  const memory = roundRevealSourceTotal(memorySources);
  const baseHp = Number.isFinite(before?.hp) ? before.hp : bot.hp;
  const displayHp = Math.max(0, Math.ceil(baseHp - damage + healing));
  return {
    hp: displayHp,
    maxHp: Number.isFinite(before?.maxHp) ? before.maxHp : bot.maxHp,
    eliminated: before ? Boolean(before.eliminated) || displayHp <= 0 : bot.eliminated || displayHp <= 0,
    damageTakenTotal: (before?.damageTakenTotal || 0) + damage,
    lastDamage: damage,
    lastHeal: healing,
    lastSinDelta: sin,
    lastMemoryDelta: memory,
    damageSources,
    healSources,
    sinSources,
    memorySources
  };
}

// personality as the card should show it: during the seal animation, a change waits for its SEAL's step
function displayedBotType(bot) {
  const changes = bot?.personalityChanges || [];
  if (!changes.length || !roundRevealAnimationActive()) return bot?.type;
  const visible = roundRevealVisibleSealIds() || new Set();
  const hidden = changes.find((change) => !visible.has(sealIdFromStatSource(change.source)));
  return hidden ? hidden.from : bot.type;
}

// a BOSS made STUBBORN while READY resolves shows it once its SEAL's step of the seal animation is reached
function displayedBossStubborn(bot) {
  if (!bot?.stubborn) return false;
  const changes = bot.personalityChanges || [];
  if (!changes.length || !roundRevealAnimationActive()) return true;
  const visible = roundRevealVisibleSealIds() || new Set();
  return !changes.some((change) => change.to === "Stubborn" && !visible.has(sealIdFromStatSource(change.source)));
}

// both personalities of a bipolar DAMNED (Seal of Padma) as the card should show them
function displayedBotTypes(bot) {
  if (bot?.isBoss) return [];
  const second = padmaActive() ? bot.type2 : null;
  if (!second) return [displayedBotType(bot)];
  const changes = bot.personalityChanges || [];
  let first = bot.type;
  let other = second;
  if (changes.length && roundRevealAnimationActive()) {
    const visible = roundRevealVisibleSealIds() || new Set();
    changes.forEach((change) => {
      if (visible.has(sealIdFromStatSource(change.source))) return;
      if (change.slot === 1) other = change.from;
      else first = change.from;
    });
  }
  return [first, other];
}

// what SEALs have done to a DAMNED so far this round, as far as the seal animation has shown it
function botSealEffectTotals(bot) {
  const display = roundRevealBotDisplay(bot);
  const fromSeal = (entry) => Boolean(sealIdFromStatSource(entry?.source));
  const sinSources = (display ? display.sinSources : bot.sinSources || []).filter(fromSeal);
  const memorySources = (display ? display.memorySources : bot.memorySources || []).filter(fromSeal);
  const lossSources = display ? roundRevealFilterSources(bot.memoryLossSources) : bot.memoryLossSources || [];
  const signed = sinSources.map((entry) => Number(entry?.amount || 0)).filter(Number.isFinite);
  return {
    bountyUp: signed.filter((amount) => amount > 0).reduce((sum, amount) => sum + amount, 0),
    bountyDown: signed.filter((amount) => amount < 0).reduce((sum, amount) => sum - amount, 0),
    memoryUp: roundRevealSourceTotal(memorySources),
    memoryDown: roundRevealSourceTotal(lossSources)
  };
}

function roundRevealPlayerDisplay() {
  if (!roundRevealAnimationActive()) {
    // BOUNTY from a KO that waits for READY is paid on screen after READY
    const pendingReward = deathsAwaitingReady().reward;
    return {
      hp: state.player.hp,
      credits: state.player.credits - pendingReward,
      lastDamage: state.playerLastDamage,
      lastHeal: state.playerLastHeal,
      lastCredits: Math.max(0, (state.playerLastCredits || 0) - pendingReward),
      damageSources: state.playerDamageSources,
      healSources: state.playerHealSources,
      creditSources: state.playerCreditSources
    };
  }
  const before = state.roundRevealAnimation.before?.player || {};
  const damageSources = roundRevealFilterSources(state.playerDamageSources);
  const healSources = roundRevealFilterSources(state.playerHealSources);
  const creditSources = roundRevealFilterSources(state.playerCreditSources);
  const damage = roundRevealSourceTotal(damageSources, { damage: true });
  const healing = roundRevealSourceTotal(healSources);
  const credits = roundRevealSourceTotal(creditSources);
  return {
    hp: Math.max(0, Math.ceil((before.hp ?? state.player.hp) - damage + healing)),
    credits: Math.ceil((before.credits ?? state.player.credits) + credits),
    lastDamage: damage,
    lastHeal: healing,
    lastCredits: credits,
    damageSources,
    healSources,
    creditSources
  };
}

function renderNativeInputPanel() {
  if (state.pendingActive?.mode === "bot") return renderNativeTargetPickPanel();
  return renderMobileNumpad();
}

function renderNativeTargetPickPanel() {
  const pendingText = renderPendingText();
  return `
    <section class="native-target-pick-panel" aria-label="${t("Pick target")}">
      <div class="native-target-pick-title">${t("Pick a DAMNED")}</div>
      <div class="native-target-pick-copy">${escapeHtml(normalizeGameText(pendingText))}</div>
      <button id="cancelPendingActive" class="small-button pending-cancel native-target-cancel">${t("Cancel")}</button>
    </section>
  `;
}

function mobileNumpadEnabled() {
  return isNativeArcadeApp() && state.mode === "arcade" && state.stage === "guess" && !state.gameOver && !state.pauseOpen;
}

function renderMobileNumpad() {
  if (!isNativeArcadeApp() || state.pendingActive?.mode === "bot") return "";
  const numberDisabled = mobileNumpadEnabled() ? "" : "disabled";
  const { buttonText, disabled } = consoleActionState();
  const keys = [
    ["1", "1"],
    ["2", "2"],
    ["3", "3"],
    ["4", "4"],
    ["5", "5"],
    ["6", "6"],
    ["7", "7"],
    ["8", "8"],
    ["9", "9"],
    ["action", buttonText],
    ["0", "0"],
    ["backspace", "DEL"]
  ];
  return `
    <section class="mobile-numpad" aria-label="${t("Number pad")}">
      ${keys
        .map(([key, label]) =>
          key === "action"
            ? `<button type="button" id="mainAction" class="mobile-numpad-key mobile-numpad-action" ${disabled}>${label}</button>`
            : `<button type="button" class="mobile-numpad-key" data-numpad-key="${key}" ${numberDisabled}>${label}</button>`
        )
        .join("")}
    </section>
  `;
}

function renderPauseMenu() {
  if (!state.pauseOpen) return "";
  const screen = state.pauseScreen || "main";
  if (screen === "collection") return renderCollectionScreen("pause");
  if (screen === "settings") {
    return `
    <div class="overlay visible pause-overlay">
      <section class="end-card pause-card pause-settings-card">
        <h1 class="end-title">${t("Settings")}</h1>
        <div class="pause-sound-settings">
          ${renderSettingsPanel("pause")}
        </div>
        <div class="pause-actions pause-back-row">
          <button class="primary-button" data-pause-action="back" data-nav-back>${t("Back")}</button>
        </div>
      </section>
    </div>
  `;
  }
  return `
    <div class="overlay visible pause-overlay">
      <section class="end-card pause-card">
        ${state.mode === "arcade" ? `<button class="small-button pause-dev-button" data-pause-action="dev">${t("DEV")}</button>` : ""}
        ${state.mode === "arcade" ? `<button class="small-button pause-unlock-button ${state.devUnlockAllSeals ? "active" : ""}" data-pause-action="unlock-all" ${state.devUnlockAllSeals ? "disabled" : ""} data-tooltip="${t("Testing: every locked SEAL can be offered for the rest of this run")}">${state.devUnlockAllSeals ? t("Unlocked") : t("Unlock")}</button>` : ""}
        <h1 class="end-title">${t("Paused")}</h1>
        <div class="pause-actions">
          <button class="primary-button" data-pause-action="resume" data-nav-enter>${t("Resume")}</button>
          <button class="primary-button" data-pause-action="restart">${t("Restart")}</button>
          <button class="primary-button" data-pause-action="collection">${t("Collection")}</button>
          <button class="primary-button" data-pause-action="settings">${t("Settings")}</button>
          <button class="primary-button" data-pause-action="menu">${t("Main Menu")}</button>
          ${state.mode === "arcade" && isNativeArcadeApp() ? renderPauseBoundPlate("in-actions") : ""}
        </div>
        ${state.mode === "arcade" && !isNativeArcadeApp() ? renderPauseBoundPlate() : ""}
        ${state.pauseDevOpen && state.mode === "arcade" ? renderSelfStackingDevPanel() : ""}
        ${state.pauseDevOpen && state.mode === "arcade" ? renderDevSealGrant() : ""}
      </section>
    </div>
  `;
}

// who is bound for this run (Collection): a demon or an Archangel, or the sinner from the story when none is.
// Uses state.boundDemon, so it shows the binding the run started with even if the Collection changed since.
function pauseBoundInfo() {
  const key = state.mode === "arcade" ? state.boundDemon : null;
  const demon = key ? GOETIC_BOSS_BY_KEY[key] : null;
  const archangel = key && !demon ? ARCHANGEL_BY_KEY[key] : null;
  if (demon) {
    return { bound: true, name: demon.name, art: demonThumbPath(demon), sealId: demon.passiveId,
      note: t("Its SEAL is free in Devil's Offerings. YOU comes in its place.") };
  }
  if (archangel) {
    return { bound: true, name: archangel.name, art: archangelThumbPath(archangel), sealId: archangel.sealId,
      note: t("You started with its SEAL. YOU comes in its place.") };
  }
  return { bound: false, name: t("The Sinner"), art: "assets/ui/intro/intro-sinner.webp", sealId: null,
    note: t("Nothing bound. Bind a defeated demon in the Collection.") };
}

// placement "in-actions" (native app): the empty grid cell under Settings, beside Main Menu, centred
function renderPauseBoundPlate(placement = "") {
  const info = pauseBoundInfo();
  const sigil = info.sealId
    ? `<span class="pause-bound-sigil" data-tooltip="${escapeAttr(t(passiveName(info.sealId)))}">${renderSealSigil(info.sealId)}</span>`
    : "";
  return `
    <div class="pause-bound ${info.bound ? "is-bound" : "is-unbound"} ${placement}" data-tooltip="${escapeAttr(info.note)}">
      <div class="pause-bound-divider"></div>
      <div class="pause-bound-row">
        <img class="pause-bound-art" src="${escapeAttr(info.art)}" alt="" draggable="false" />
        <div class="pause-bound-text">
          <div class="pause-bound-label">${info.bound ? t("Bound") : t("Unbound")}</div>
          <div class="pause-bound-name">${escapeHtml(t(info.name))}${sigil}</div>
          <div class="pause-bound-note">${escapeHtml(info.note)}</div>
        </div>
      </div>
    </div>
  `;
}

// Pause > DEV: write a SEAL's name (suggestions appear as you type), press the pentagram to get it or upgrade it
const DEV_PENTAGRAM_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><path d="M50 9 L74.1 83.2 L11 37.3 L89 37.3 L25.9 83.2 Z"/></svg>`;

function renderDevSealGrant() {
  const query = state.devSealQuery || "";
  return `
    <div class="dev-seal-grant">
      <div class="dev-seal-search-wrap">
        <div class="dev-seal-search-row">
          <input id="devSealSearch" class="dev-seal-search" type="text" placeholder="${t("SEAL name")}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${t("SEAL name")}" aria-controls="devSealSuggestions" value="${escapeAttr(query)}" />
          <button type="button" id="devSealGive" class="dev-seal-give" aria-label="${t("Give or upgrade this SEAL")}" data-tooltip="${t("Give this SEAL if you have an empty slot, or upgrade it once if you already have it")}">${DEV_PENTAGRAM_SVG}</button>
        </div>
        <div id="devSealSuggestions" class="dev-seal-suggestions" role="listbox"></div>
      </div>
      <div id="devSealNote" class="dev-seal-note ${state.devSealNoteOk ? "ok" : ""}" aria-live="polite">${escapeHtml(state.devSealNote || "")}</div>
    </div>
  `;
}

function renderDevSealSuggestions(query) {
  const highlight = Number.isInteger(state.devSealHighlight) ? state.devSealHighlight : -1;
  return devSealSuggestions(query)
    .map((id, index) => {
      const item = ITEMS[id];
      const owned = passiveEntry(id);
      const section = collectionSections().find((candidate) => candidate.ids.includes(id))?.title || "";
      const status = owned
        ? isNonUpgradableSeal(id)
          ? "Owned · cannot upgrade"
          : `Owned · upgrade to ${passiveDisplayName({ ...owned, stack: (owned.stack || 1) + 1 }).replace(` ${item.name}`, "")}`
        : section;
      return `<button type="button" class="dev-seal-suggestion ${index === highlight ? "highlighted" : ""}" role="option" data-dev-seal-pick="${escapeAttr(id)}"><img src="${escapeAttr(sealSigilPath(id))}" alt="" /><span class="dev-seal-suggestion-name">${escapeHtml(item.name)}</span><span class="dev-seal-suggestion-status">${escapeHtml(status)}</span></button>`;
    })
    .join("");
}

function renderSelfStackingDevPanel() {
  const counts = selfStackingGameConditionCounts();
  const rows = Object.values(SELF_STACKING_SEAL_SPECS)
    .map((spec) => {
      const count = counts[spec.key] || 0;
      return `<div class="dev-counter-row"><span>${escapeHtml(spec.label)}</span><strong>${count}</strong></div>`;
    })
    .join("");
  return `
    <div class="pause-dev-panel">
      <h2>${t("Unlocks (testing)")}</h2>
      <div class="dev-summon-row">
        <button class="small-button${slotMachineUnlocked() ? " active" : ""}" data-pause-action="unlock-slot" data-tooltip="${slotMachineUnlocked() ? "Already unlocked" : "Show the slot machine and Satan's bets now, as if Satan's first-win speech had been heard (kept on this device)"}">${t("Unlock slot machine")}</button>
        <button class="small-button${satanDealUnlocked() ? " active" : ""}" data-pause-action="unlock-deal" data-tooltip="${satanDealUnlocked() ? "Already unlocked" : "Show the DEAL button now, as if Satan had named it after your first BOSS (kept on this device)"}">${t("Unlock DEAL")}</button>
      </div>
      <h2>${t("Language (testing)")}</h2>
      <div class="dev-summon-row">
        ${testingLanguageCodes().map((code) => `<button class="small-button${code === currentLang() ? " active" : ""}" data-pause-action="lang:${code}" data-tooltip="${t("Show the game in this language, finished or not (missing text shows in English; Pseudo marks text that is not translatable yet)")}">${escapeHtml(languageName(code))}</button>`).join("")}
      </div>
      <h2>${t("Faustian Codex (testing)")}</h2>
      <div class="dev-summon-row">
        <button class="small-button${codexDevWhole() ? " active" : ""}" data-pause-action="codex-whole" data-tooltip="${codexDevWhole() ? "On: the Codex tab shows every page. Click to go back to the pages really found" : "Show the Codex tab in the Collection with every page, found or not (kept on this device until turned off)"}">Whole Codex${codexDevWhole() ? ": on" : ""}</button>
      </div>
      <h2>${t("Self-stacking conditions this game")}</h2>
      ${rows}
      <div class="dev-counter-row muted"><span>${t("Total ARTIFACTS used")}</span><strong>${Math.max(0, Math.floor(state.totalArtifactsUsed || 0))}</strong></div>
      <h2>${t("Summon an Archangel (testing)")}</h2>
      <div class="dev-summon-row">
        ${ARCHANGEL_BOSS_SPECS.map((spec) => `<button class="small-button" data-pause-action="summon:${spec.key}">${escapeHtml(spec.name)}</button>`).join("")}
      </div>
    </div>
  `;
}

// ---------- PvP host screen (desktop): same look as the arcade table ----------
// Players join and play from their phones; the host screen only shows the table and runs the flow.
const PVP_PHASE_NAMES = { lobby: "Lobby", guess: "Guess", active: "Artifacts", reveal: "Reveal", summary: "Results", ended: "Winner" };

function renderPvpApp() {
  const reveal = state.pvp.stage === "reveal" ? state.pvp.reveal : null;
  return `
    <main class="arena pvp-arena pvp-stage-${escapeAttr(state.pvp.stage)} ${state.pvp.slots.length > 6 ? "pvp-many" : ""}">
      <header class="pvp-top">
        ${renderPvpTargetPanel()}
        ${renderPvpTopbar()}
        <div class="pvp-top-buttons">
          ${renderPauseButton()}
          <button class="small-button pvp-rules-button" data-pvp-rules="open">${t("Rules")}</button>
        </div>
      </header>
      ${renderPvpSlots()}
      ${renderPvpConsole()}
      ${reveal?.criticalIds?.length ? `<div class="pvp-moment" aria-live="polite"><strong>${t("CRITICAL")}</strong></div>` : ""}
      ${state.pvp.rulesOpen ? renderPvpRules() : ""}
      ${renderPauseMenu()}
    </main>
    <div id="floatingTooltip" class="floating-tooltip" role="tooltip"></div>
  `;
}

// The rules as two tablets of commandments
function renderPvpRules() {
  const lines = PVP_COMMANDMENTS.map(
    (line, index) => `<li><span class="pvp-commandment-number">${pvpRoman(index + 1)}</span><span class="pvp-commandment-text">${descriptionHtml(line)}</span></li>`
  );
  const half = Math.ceil(lines.length / 2);
  return `
    <div class="pvp-rules-layer" data-nav-modal="2">
      <section class="pvp-rules" role="dialog" aria-label="${t("The Commandments of the Table")}">
        <h2 class="pvp-rules-title">${t("The Commandments of the Table")}</h2>
        <div class="pvp-tablets">
          <ol class="pvp-tablet">${lines.slice(0, half).join("")}</ol>
          <ol class="pvp-tablet">${lines.slice(half).join("")}</ol>
        </div>
        <button class="pvp-rules-close" data-pvp-rules="close" data-nav-back data-nav-enter>${t("Close")}</button>
      </section>
    </div>
  `;
}

function renderPvpTopbar() {
  const pvp = state.pvp;
  const seats = pvp.slots.length;
  const lobby = pvp.stage === "lobby";
  const joined = pvp.slots.filter(Boolean).length;
  // during the reveal nobody has fallen yet on screen
  const alive = pvpRevealHidesDamage()
    ? pvp.slots.filter((participant) => participant?.aliveAtRoundStart).length
    : pvpAliveParticipants().length;
  return `
    <div class="stat-card pvp-stat">
      <span class="stat-label">${t("Round")}</span>
      <span class="stat-value">${pvp.round || "-"}</span>
    </div>
    <div class="stat-card pvp-stat">
      <span class="stat-label">${t(lobby ? "Joined" : "Alive")}</span>
      <span class="stat-value">${lobby ? `${joined}/${seats}` : `${alive}/${seats}`}</span>
    </div>
    <div class="stat-card pvp-stat pvp-phase-stat">
      <span class="stat-label">${t("Phase")}</span>
      <span class="stat-value">${pvpFirstCriticalShowing() ? t("CRITICAL") : PVP_PHASE_NAMES[pvp.stage] ? t(PVP_PHASE_NAMES[pvp.stage]) : ""}</span>
    </div>
  `;
}

function renderPvpTargetPanel() {
  const pvp = state.pvp;
  const reveal = pvp.stage === "reveal" ? pvp.reveal : null;
  const shown = reveal ? reveal.shownTarget : pvp.finalTarget !== null ? pvp.finalTarget : pvp.baseTarget;
  const known = shown !== null && shown !== undefined;
  const average = reveal ? pvp.tableAverage : pvp.finalAverage !== null && pvp.finalAverage !== undefined ? pvp.finalAverage : pvp.tableAverage;
  const line = (label, value, extra = "") => `<div class="pvp-target-line ${extra}"><span>${t(label)}</span><strong>${value}</strong></div>`;
  const delta = reveal?.targetDelta
    ? `<span class="pvp-target-delta" style="--pop-key: ${reveal.index}">${reveal.targetDelta > 0 ? "+" : "&minus;"}${Math.abs(reveal.targetDelta)}</span>`
    : "";
  return `
    <section class="target-panel pvp-target" aria-label="${t("Target")}">
      <span class="stat-label pvp-target-head">${t("Target")}</span>
      <strong class="pvp-target-number ${known ? "" : "pvp-target-unknown"} ${reveal?.targetDelta ? "pvp-target-moved" : ""}" ${reveal ? `data-reveal-step="${reveal.index}"` : ""}>${known ? formatNumber(shown) : "?"}${delta}</strong>
      <div class="pvp-target-side">
        ${line("Previous", Number.isFinite(pvp.lastRoundTarget) ? formatNumber(pvp.lastRoundTarget) : "?")}
        ${line("Modifier", formatModifier(pvp.modifier))}
        ${average !== null && average !== undefined ? line("Average", formatNumber(average)) : ""}
      </div>
    </section>
  `;
}

// one row up to 6 seats, two even rows for bigger tables
function pvpGridColumns() {
  const seats = state.pvp.slots.length;
  return seats <= 6 ? Math.max(1, seats) : Math.ceil(seats / 2);
}

function renderPvpSlots() {
  return `
    <section class="bot-grid pvp-grid" aria-label="${t("Players")}" style="--pvp-cols: ${pvpGridColumns()}">
      ${state.pvp.slots.map((participant, slot) => renderPvpSlot(participant, slot)).join("")}
    </section>
  `;
}

// the wins of this session: the BOSS pentagram and the count
function renderPvpWins(count, extraClass = "") {
  if (!(count > 0)) return "";
  return `<span class="pvp-wins ${extraClass}" data-tooltip="${escapeAttr(t("Wins tonight: {count}", { count }))}">${BOSS_GLYPH_SVG}<span>${count}</span></span>`;
}

function renderPvpSlot(participant, slot) {
  const pvp = state.pvp;
  const lobby = pvp.stage === "lobby";
  if (!participant) {
    return `
      <article class="bot-card pvp-slot empty-pvp-slot">
        <div class="pvp-empty-seat">
          <div class="pvp-seat-number">${slot + 1}</div>
          <div class="bot-name">${t("Open Seat")}</div>
          <div class="bot-type">${t("Join from your phone")}</div>
          <div class="pvp-seat-note">${t("A DAMNED takes it when the game starts")}</div>
        </div>
      </article>
    `;
  }
  const kickButton = lobby
    ? `<button class="small-button pvp-slot-remove" data-pvp-remove-slot="${slot}" aria-label="${escapeAttr(t("Remove {name}", { name: participant.name }))}">${t("Remove")}</button>`
    : "";
  const reveal = pvp.stage === "reveal" ? pvp.reveal : null;
  const hideDamage = pvpRevealHidesDamage();
  const shownHp = hideDamage ? reveal.hpBefore[participant.id] ?? participant.hp : participant.hp;
  const isDown = hideDamage ? participant.eliminated && participant.fellRound !== pvp.round : participant.eliminated || participant.hp <= 0;
  const downClass = isDown ? "eliminated" : "";
  const damageTooltip = sourceTooltip(participant.damageSources, "damage");
  const damageBadge =
    !hideDamage && participant.lastDamage > 0
      ? `<div class="damage-badge pvp-damage-badge" ${damageTooltip ? `data-tooltip="${escapeAttr(damageTooltip)}"` : ""}>-${participant.lastDamage}</div>`
      : "";
  const isGuessPhase = pvp.stage === "guess";
  const allActivesReady = pvp.stage !== "active" || pvpAllActivesReady();
  const hasGuess = Number.isFinite(participant.guess);
  const guessText = isDown ? "X" : lobby ? "--" : isGuessPhase ? (hasGuess ? t("Ready") : "...") : hasGuess ? participant.guess : "--";
  const guessLabel = isGuessPhase ? t("Status") : t("Guess");
  const targetForColor = reveal ? reveal.shownTarget : pvp.finalTarget !== null ? pvp.finalTarget : pvp.baseTarget;
  const guessForColor = !isGuessPhase && !isDown && hasGuess ? participant.guess : null;
  const critical = reveal ? reveal.criticalIds.includes(participant.id) || (participant.critical && pvp.criticalHitIds.has(participant.id)) : participant.critical;
  const guessCloseness = guessClosenessAttrs(guessForColor, targetForColor, critical);
  const criticalClass = critical ? "critical-guess" : "";
  const guessClass = [criticalClass, guessCloseness.className, isGuessPhase && hasGuess ? "pvp-ready" : ""].filter(Boolean).join(" ");
  const active = participant.activeChoiceId ? pvpActiveById(participant.activeChoiceId) : null;
  const activeHidden = pvp.stage === "active" && participant.activeChoiceId && !allActivesReady;
  const artifactShown = pvpRevealShowsArtifact(participant);
  const activeResultVisible = artifactShown && participant.activeResolved && !activeHidden && !isDown && active && !active.skip;
  const activeClass = !active || activeHidden || isDown
    ? ""
    : !artifactShown
      ? "pvp-artifact-pending"
      : !activeResultVisible
        ? ""
        : participant.activeCast
          ? "cast-active pvp-artifact-hit"
          : "pvp-artifact-failed";
  const activeText = isDown
    ? "X"
    : activeHidden
      ? t("Ready")
      : active
        ? active.skip
          ? t(participant.activeTimedOut ? "Too slow" : "Skip")
          : escapeHtml(t(active.name))
        : participant.activeGuaranteeThisRound && pvp.stage === "active"
          ? t("Guaranteed")
          : "--";
  const faceInner = isDown
    ? `<span class="ko-x">X</span>`
    : `<img class="bot-image" src="${escapeAttr(botImagePath(participant))}" alt="" loading="lazy" />`;
  const hpPercent = clamp((shownHp / Math.max(1, participant.maxHp)) * 100, 0, 100);
  const focus = reveal?.focusId === participant.id ? "pvp-reveal-focus" : "";
  // a CRITICAL (while the reveal shows it) and the winner: the card turns red like a BOSS card
  const criticalFlash = reveal?.criticalIds?.includes(participant.id) ? "boss pvp-critical-flash" : "";
  const connection = participant.remoteId
    ? `<span class="pvp-connection ${participant.connected ? "on" : "off"}" data-tooltip="${escapeAttr(t(participant.connected ? "Phone connected" : "Phone lost: reopen the link"))}"></span>`
    : "";
  const winner = pvp.stage === "ended" && (pvp.winners || []).includes(participant.id) ? "boss pvp-winner-seat" : "";
  return `
    <article class="bot-card pvp-slot ${downClass} ${focus} ${criticalFlash} ${winner}" style="--bot-color: ${participant.color || "var(--cyan)"}">
      ${connection}
      ${renderPvpWins(pvpWins(participant), "pvp-seat-wins")}
      <div class="bot-face">${faceInner}</div>
      <div class="bot-title">
        <div class="bot-name" title="${escapeAttr(participant.name)}">${escapeHtml(participant.name)}</div>
      </div>
      <div class="bot-type">${participant.human ? t("Player") : t("DAMNED")}</div>
      <div class="bot-stats">
        <div class="mini-stat">
          <span>${guessLabel}</span>
          <strong class="${guessClass}"${guessCloseness.style}>${guessText}</strong>
        </div>
        <div class="mini-stat">
          <span>${t("ARTIFACT")}</span>
          <strong class="${activeClass}">${activeText}</strong>
        </div>
        <div class="mini-stat bot-health">
          ${damageBadge}
          <div class="bot-health-heading"><span>${t("SOUL {hp}/{max}", { hp: shownHp, max: participant.maxHp })}</span></div>
          <div class="health-bar">
            ${healthGhostHtml(`pvp:${participant.id}`, hpPercent)}
            <div class="health-fill" style="width: ${hpPercent}%"></div>
          </div>
        </div>
      </div>
      ${kickButton}
    </article>
  `;
}

function renderPvpConsole() {
  const pvp = state.pvp;
  if (pvp.stage === "lobby") return renderPvpLobbyConsole();
  if (pvp.stage === "guess") return renderPvpGuessConsole();
  if (pvp.stage === "active") return renderPvpActiveConsole();
  if (pvp.stage === "reveal") return renderPvpRevealConsole();
  if (pvp.stage === "summary") return renderPvpSummaryConsole();
  return renderPvpEndedConsole();
}

// title and subtitle arrive translated
function renderPvpConsoleFrame(title, subtitle, actions, body) {
  return `
    <section class="pvp-console">
      <div class="panel-header pvp-console-head">
        <div class="pvp-console-heading">
          <div class="panel-title">${title}</div>
          ${subtitle ? `<div class="panel-subtitle">${subtitle}</div>` : ""}
        </div>
        ${actions ? `<div class="pvp-console-actions">${actions}</div>` : ""}
      </div>
      <div class="pvp-console-body">${body}</div>
    </section>
  `;
}

// the phase clock; pvpClockTick updates the number in place every second
function renderPvpClock() {
  if (!pvpClockRunning()) return "";
  const left = pvpClockSecondsLeft();
  return `<div class="pvp-clock ${left <= PVP_TIMER_TICK_SECONDS ? "pvp-clock-low" : ""}" data-tooltip="${escapeAttr(t("When the clock runs out, a missing guess becomes 50 and a missing ARTIFACT is lost."))}"><span class="pvp-clock-label">${t("Clock")}</span><strong data-pvp-clock>${left}</strong></div>`;
}

function renderPvpLobbyConsole() {
  const pvp = state.pvp;
  const joinUrl = pvpJoinUrl();
  const seats = pvp.slots.length;
  const joined = pvp.slots.filter(Boolean).length;
  const canAdd = seats < PVP_MAX_SLOT_COUNT;
  const canRemove = seats > 2 && pvp.slots.some((participant) => !participant);
  const timer = pvp.session.timerSeconds;
  const others = pvp.joinInfo?.others || [];
  const serverMissing = !pvpServerEnabled() || pvp.serverDown;
  const join = serverMissing
    ? `
      <div class="pvp-join">
        <span class="pvp-join-label">${t("Join from your phone")}</span>
        <span class="pvp-join-warning">${t("The phone server is not running. Start DEARTH with START PVP SERVER, or play against the DAMNED only.")}</span>
      </div>
    `
    : `
      ${joinUrl ? `<div class="pvp-qr-frame">${pvpQrSvg(joinUrl)}</div>` : ""}
      <div class="pvp-join">
        <span class="pvp-join-label">${t("Join from your phone")}</span>
        <strong class="pvp-join-url">${escapeHtml(joinUrl || "…")}</strong>
        <span class="pvp-join-note">${t("Scan the code or open the link. Same Wi-Fi as this screen.")}</span>
        <span class="pvp-join-note pvp-join-help">${
          others.length
            ? escapeHtml(t("Not working? Try {urls}, and allow DEARTH through the firewall.", { urls: others.join(" · ") }))
            : t("Not working? Allow DEARTH through the firewall. Guest Wi-Fi often blocks phones.")
        }</span>
      </div>
    `;
  const damnedWins = pvp.session.damnedWins
    ? `<div class="pvp-damned-wins">${renderPvpWins(pvp.session.damnedWins)}<span>${t("The DAMNED tonight")}</span></div>`
    : "";
  const body = `
    <div class="pvp-lobby ${serverMissing ? "" : "pvp-lobby-qr"}">
      ${join}
      <div class="pvp-lobby-settings">
        <div class="pvp-seats" aria-label="${t("Seats")}">
          <span class="pvp-seats-label">${t("Seats")}</span>
          <button class="small-button pvp-seat-button" id="pvpRemoveSlot" aria-label="${t("One seat less")}" ${canRemove ? "" : "disabled"}>&minus;</button>
          <strong class="pvp-seats-count">${seats}</strong>
          <button class="small-button pvp-seat-button" id="pvpAddSlot" aria-label="${t("One seat more")}" ${canAdd ? "" : "disabled"}>+</button>
        </div>
        <div class="pvp-seats pvp-timer-setting">
          <span class="pvp-seats-label">${t("Clock")}</span>
          <button class="small-button pvp-timer-button" id="pvpTimer" data-tooltip="${escapeAttr(t("Time for each guess and each ARTIFACT choice"))}">${timer ? t("{seconds} s", { seconds: timer }) : t("Off")}</button>
        </div>
        ${damnedWins}
      </div>
    </div>
  `;
  return renderPvpConsoleFrame(
    t("Lobby"),
    t("{joined} of {seats} seats taken. Open seats are played by the DAMNED.", { joined, seats }),
    `<button class="primary-button" id="pvpReadyLobby" data-nav-enter>${t("Start")}</button>`,
    body
  );
}

function renderPvpPlayerChips(isReady, readyText, waitingText) {
  const players = pvpHumanParticipants();
  if (!players.length) return `<div class="pvp-chips-empty">${t("Only the DAMNED are playing.")}</div>`;
  return `
    <div class="pvp-chips">
      ${players
        .map((participant) => {
          const ready = isReady(participant);
          return `<div class="pvp-chip ${ready ? "ready" : ""}"><span class="pvp-chip-name">${escapeHtml(participant.name)}</span><span class="pvp-chip-state">${t(ready ? readyText : waitingText)}</span></div>`;
        })
        .join("")}
    </div>
  `;
}

function renderPvpGuessConsole() {
  const alive = pvpAliveParticipants();
  const ready = alive.filter((participant) => Number.isFinite(participant.guess)).length;
  return renderPvpConsoleFrame(
    t("Guess"),
    t("{ready} of {total} have guessed. The TARGET is revealed when everyone is in.", { ready, total: alive.length }),
    renderPvpClock(),
    renderPvpPlayerChips((participant) => Number.isFinite(participant.guess), "Ready", "Guessing")
  );
}

function renderPvpActiveConsole() {
  const alive = pvpAliveParticipants();
  const ready = alive.filter((participant) => Boolean(participant.activeChoiceId)).length;
  const allReady = ready === alive.length;
  return renderPvpConsoleFrame(
    t("Artifacts"),
    allReady ? t("Everyone has chosen.") : t("{ready} of {total} have chosen an ARTIFACT.", { ready, total: alive.length }),
    renderPvpClock(),
    renderPvpPlayerChips((participant) => Boolean(participant.activeChoiceId), allReady ? "Chosen" : "Ready", "Choosing")
  );
}

// the reveal: one line per ARTIFACT already answered
function renderPvpRevealConsole() {
  const pvp = state.pvp;
  const reveal = pvp.reveal;
  if (reveal?.phase === "critical") {
    return renderPvpConsoleFrame(
      t("CRITICAL"),
      t("{names} hit the TARGET exactly. Everyone else loses {damage} SOUL before the ARTIFACTS.", { names: pvpFirstCriticalNames(), damage: PVP_CRITICAL_DAMAGE }),
      "",
      ""
    );
  }
  const lines = (reveal?.steps || [])
    .slice(0, reveal?.index || 0)
    .filter((step) => step.kind === "artifact")
    .map((step) => {
      const participant = pvp.slots.find((candidate) => candidate?.id === step.id);
      const active = pvpActiveById(step.activeId);
      const moved = step.to !== step.from ? ` (${t("TARGET")} ${step.from} → ${step.to})` : "";
      const text = step.cast
        ? t("{name}: {artifact} cast", { name: participant?.name || "", artifact: t(active.name) })
        : t("{name}: {artifact} failed", { name: participant?.name || "", artifact: t(active.name) });
      return `<span class="${step.cast ? "cast" : "failed"}">${escapeHtml(text)}${escapeHtml(moved)}</span>`;
    })
    .join("");
  return renderPvpConsoleFrame(t("Reveal"), t("The ARTIFACTS answer one by one."), "", lines ? `<div class="pvp-reveal-lines">${lines}</div>` : "");
}

function renderPvpSummaryConsole() {
  return renderPvpConsoleFrame(
    t("Round {round}", { round: state.pvp.round }),
    t("Final TARGET {target}. The next round starts on its own.", { target: formatNumber(state.pvp.finalTarget) }),
    `<button class="primary-button" id="pvpNextRound" data-nav-enter>${t("Next Round")}</button>`,
    renderPvpResults()
  );
}

function renderPvpEndedConsole() {
  const pvp = state.pvp;
  const winners = new Set(pvp.winners || []);
  const standings = pvpStandings()
    .map((participant, index) => {
      const place = winners.has(participant.id) ? 1 : index + 1;
      const fate = winners.has(participant.id)
        ? t("Winner")
        : participant.eliminated
          ? t("Fell in round {round}", { round: participant.fellRound })
          : "";
      return `
        <li class="pvp-standing ${winners.has(participant.id) ? "won" : ""}">
          <span class="pvp-standing-place">${place}</span>
          <span class="pvp-standing-name"><span class="pvp-standing-text">${escapeHtml(participant.name)}</span>${renderPvpWins(pvpWins(participant))}</span>
          <span class="pvp-standing-fate">${fate}</span>
        </li>
      `;
    })
    .join("");
  const damned = pvp.session.damnedWins
    ? `<div class="pvp-damned-wins">${renderPvpWins(pvp.session.damnedWins)}<span>${t("The DAMNED tonight")}</span></div>`
    : "";
  return renderPvpConsoleFrame(
    t("Winner"),
    "",
    `<button class="primary-button" id="pvpRematch" data-nav-enter>${t("Play Again")}</button><button class="small-button pvp-new-table" id="pvpNewTable">${t("New Table")}</button>`,
    `
      <div class="pvp-ending">
        <div class="pvp-winner-block">
          <div class="pvp-winner">${escapeHtml(pvp.winner || t("No one"))}</div>
          <div class="pvp-win-reason">${escapeHtml(pvpWinReasonText())}</div>
        </div>
        <ol class="pvp-standings">${standings}</ol>
        ${damned}
      </div>
    `
  );
}

function renderPvpResults() {
  if (!state.pvp.activeResults.length) return "";
  return `<div class="pvp-results">${state.pvp.activeResults.map((result) => `<div>${escapeHtml(t(normalizeGameText(result)))}</div>`).join("")}</div>`;
}

// ---------- HUD change tracking: animate only when a value actually changes ----------
// Renders rebuild the DOM, so CSS animations would replay on every render.
// We remember each value and when it last changed, and resume the animation
// with a negative delay instead of restarting it.
const hudChangeTracker = new Map();
const HEALTH_GHOST_DELAY_MS = 320;
const HEALTH_GHOST_DRAIN_MS = 520;
const HUD_POP_MS = 1100;

function trackHudChange(key, value) {
  const now = performance.now();
  const previous = hudChangeTracker.get(key);
  if (!previous) {
    hudChangeTracker.set(key, { value, from: value, changedAt: -Infinity });
    return { from: value, elapsed: Infinity };
  }
  if (value !== previous.value) {
    hudChangeTracker.set(key, { value, from: previous.value, changedAt: now });
    return { from: previous.value, elapsed: 0 };
  }
  // in game time: at x2 / x4 animation speed a change is "older" sooner (the CSS runs faster too)
  return { from: previous.from, elapsed: (now - previous.changedAt) * animSpeed() };
}

// red under-bar that shows the health just lost, then drains away
function healthGhostHtml(key, percent) {
  const change = trackHudChange(`hp:${key}`, Math.round(percent * 10) / 10);
  const total = HEALTH_GHOST_DELAY_MS + HEALTH_GHOST_DRAIN_MS;
  if (!(change.from > percent) || change.elapsed >= total) return "";
  const delay = Math.round(HEALTH_GHOST_DELAY_MS - change.elapsed);
  return `<div class="health-ghost" style="--ghost-from: ${change.from}%; --ghost-to: ${percent}%; animation-delay: ${delay}ms"></div>`;
}

// popup numbers pop in and rise into place once, when their value changes
function hudPopAttrs(key, value) {
  const change = trackHudChange(`pop:${key}`, `${state.round}:${value}`);
  if (change.elapsed >= HUD_POP_MS) return { className: "", style: "" };
  return { className: "hud-pop", style: ` style="--pop-delay: ${-Math.round(Math.min(change.elapsed, HUD_POP_MS))}ms"` };
}

// ---------- DAMNED cards: shake when hit, scaled by how big the hit was ----------
const HIT_SHAKE_MS = 420;

function hitShakeAttrs(key, value, maxHp, rising = false) {
  const change = trackHudChange(`shake:${key}`, value);
  if (change.elapsed >= HIT_SHAKE_MS) return { className: "", style: "", flash: "" };
  const lost = rising ? value - change.from : change.from - value;
  if (!(lost > 0)) return { className: "", style: "", flash: "" };
  const ratio = lost / Math.max(1, maxHp);
  const size = ratio >= 0.4 ? "hit-big" : ratio >= 0.15 ? "hit-mid" : "hit-small";
  const px = (2 + Math.min(10, Math.round(ratio * 10))).toFixed(0);
  const flash = size === "hit-small" ? "" : `<span class="hit-flash"></span>`;
  if (change.elapsed === 0) noteRenderHit(size === "hit-big" ? 3 : size === "hit-mid" ? 2 : 1);
  return { className: `hit-shake ${size}`, style: `; --shake-px: ${px}px; --shake-delay: ${-Math.round(change.elapsed)}ms`, flash };
}

// ---------- seals: a sold SEAL leaves like a ghost ----------
// The slot re-renders empty straight away; a copy of the sigil is left floating over it,
// which drifts up, blurs and thins out (two faint after-images peel away to the sides).
const SEAL_GHOST_MS = 1300;

function ghostSealOut(index) {
  try {
    const slot = document.querySelector(`[data-sell-passive="${index}"]`)?.closest(".passive-slot");
    const sigil = slot?.querySelector(".equipped-seal-sigil:not(.seal-fill-sigil)");
    if (!sigil) return;
    const rect = sigil.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const look = getComputedStyle(sigil);
    const ghost = document.createElement("div");
    ghost.className = `seal-ghost${motionReduced() ? " reduced" : ""}`;
    ghost.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
    ["main", "left", "right"].forEach((part) => {
      const copy = document.createElement("img");
      copy.src = sigil.currentSrc || sigil.src;
      copy.alt = "";
      copy.className = `seal-ghost-${part}`;
      copy.style.filter = look.filter === "none" ? "" : look.filter;
      copy.style.objectFit = look.objectFit;
      ghost.appendChild(copy);
    });
    document.body.appendChild(ghost);
    setTimeout(() => ghost.remove(), SEAL_GHOST_MS + 100);
  } catch (error) {}
}

// ---------- seals: purchase animation + Ignition ring geometry ----------
let lastEquippedSealIds = null;
const sealSummonedAt = new Map();
const SEAL_SUMMON_MS = 700;

// remembers which seals were equipped last render; a seal that wasn't there before was just bought
function sealSummonAttrs(id) {
  const at = sealSummonedAt.get(id);
  if (at === undefined) return { className: "", style: "" };
  const elapsed = (performance.now() - at) * animSpeed();
  if (elapsed >= SEAL_SUMMON_MS) return { className: "", style: "" };
  return { className: "seal-summoned", style: ` style="--summon-delay: ${-Math.round(elapsed)}ms"` };
}

// the shared Trinity slot plays the summon animation again whenever a new Trinity SEAL joins it
function trinitySummonAttrs(ids) {
  for (const id of ids) {
    const attrs = sealSummonAttrs(id);
    if (attrs.className) return attrs;
  }
  return { className: "", style: "" };
}

function renderTrinitySlotSigil(ids, extraClass = "") {
  const src = trinitySlotArtPath(ids);
  if (!src) return "";
  const name = ids.map((id) => ITEMS[id]?.name || "Seal").join(" + ");
  return `<img class="seal-sigil trinity-seal-sigil ${extraClass}" src="${escapeAttr(src)}" alt="${escapeAttr(t("{name} sigil", { name: t(name) }))}" loading="lazy" />`;
}

// one tooltip for the shared Trinity slot: every SEAL in it, with this round's blessing
function renderTrinityTooltipHtml(pieces, sale) {
  const blocks = pieces.map((piece) => {
    const notice = sealSuppressionNotice(piece.id);
    const now = trinityBlessingLine(piece.id);
    const runDetails = sealContributionDetails(piece);
    const main = splitEliteDescription(itemDescription(piece)).main || itemDescription(piece);
    return `
      <div class="trinity-tooltip-piece">
        <div class="tooltip-title">${escapeHtml(piece.name)}</div>
        ${now ? `<div class="trinity-tooltip-now">${descriptionHtml(`${notice || ""}${now}`)}</div>` : ""}
        <div class="tooltip-body ${now ? "trinity-tooltip-full" : ""}">${descriptionHtml(`${now ? "" : notice || ""}${main}`)}</div>
        ${runDetails ? `<div class="tooltip-stat-line">${descriptionHtml(runDetails)}</div>` : ""}
      </div>
    `;
  });
  return `
    <div class="tooltip-heading">
      <div class="tooltip-title">${escapeHtml(trinitySlotName(pieces))}</div>
      <div class="tooltip-shift-hint seal-shift-hint">${t("press shift for more")}</div>
      <button type="button" class="tooltip-more-button" data-tooltip-more><span class="more-label">${t("More")}</span><span class="less-label">${t("Less")}</span></button>
    </div>
    ${blocks.join("")}
    <div class="seal-tooltip-footer">
      <span>${t("{count} of 3 in one slot", { count: pieces.length })}</span>
      <span>${t("Sell all")} ${sale}${SIN_MARK}</span>
    </div>
  `;
}

// "This round: ..." for a Trinity SEAL, once its blessing has been rolled
function trinityBlessingLine(id) {
  const trinity = trinityRound();
  if (!trinity) return "";
  if (id === "p131" && trinity.father) return `This round: ${TRINITY_FATHER_BLESSINGS[trinity.father].label}.`;
  if (id === "p132" && trinity.son) {
    const rerolls = trinity.son === "rerolls" && freeRerollsLeft() ? ` (${freeRerollsLeft()} left)` : "";
    return `This round: ${TRINITY_SON_BLESSINGS[trinity.son].label}${rerolls}.`;
  }
  if (id === "p133" && trinity.spirit) {
    const outcome = trinity.spirit === "trinity" && trinity.spiritHealed ? { label: "Heal 3 SOUL" } : trinitySpiritOutcomeInfo(trinity.spirit);
    return `This round: ${outcome?.label || ""}.`;
  }
  return "";
}

function trackEquippedSeals(ids) {
  const now = performance.now();
  if (lastEquippedSealIds) {
    ids.forEach((id) => {
      if (!lastEquippedSealIds.has(id)) sealSummonedAt.set(id, now);
    });
  }
  lastEquippedSealIds = new Set(ids);
}

// the red ring and shockwave are sized from the sigil as drawn, so they sit on the seal's own circle in every layout
function syncSealRings() {
  document.querySelectorAll(".passive-slot.round-reveal-active, .passive-slot.round-reveal-effect, .passive-slot.seal-summoned").forEach((slot) => {
    const sigil = slot.querySelector(".equipped-seal-sigil");
    if (!sigil) return;
    const slotRect = slot.getBoundingClientRect();
    const sigilRect = sigil.getBoundingClientRect();
    const drawn = Math.min(sigil.offsetWidth || sigilRect.width, sigil.offsetHeight || sigilRect.height);
    if (!drawn) return;
    slot.style.setProperty("--ring-d", `${drawn}px`);
    slot.style.setProperty("--ring-x", `${(sigilRect.left + sigilRect.width / 2) - (slotRect.left + slotRect.width / 2)}px`);
    slot.style.setProperty("--ring-y", `${(sigilRect.top + sigilRect.height / 2) - (slotRect.top + slotRect.height / 2)}px`);
  });
}

// ==========================================================================
// Big moments and moment sounds.
// After every render the screen is compared with the previous one (what the
// player actually sees, including the step-by-step reveal) and the matching
// sound, title card, hit-stop and screen shake are fired once.
// ==========================================================================
// owner, Jan 1 2027: they came and went too abruptly, so the titles stay 2.6 s (CRITICAL was 1.5, a BOSS 2, MASSACRE 1.9)
// and still leave with the blur; the JACKPOT's word comes after its stamp (JACKPOT_TITLE_AT_MS)
const JACKPOT_TITLE_AT_MS = 470;
const MOMENT_DURATIONS_MS = { critical: 2600, boss: 2600, finals: 3400, pentakill: 2600, jackpot: 2600 + JACKPOT_TITLE_AT_MS };
let momentWatch = null;
let activeMoment = null;
let momentSeq = 0;
let momentClearTimer = null;
let renderHitTier = 0;
const quietSfxUntil = {};

function noteRenderHit(tier) {
  renderHitTier = Math.max(renderHitTier, tier);
}

function quietMomentSfx(key, ms = 500) {
  quietSfxUntil[key] = performance.now() + ms;
}

function momentSfx(key, delayMs = 0) {
  if ((quietSfxUntil[key] || 0) > performance.now()) return;
  if (delayMs > 0) setTimeout(() => playGameSfx(key), gameMs(delayMs));
  else playGameSfx(key);
}

function motionReduced() {
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

// onShow: the moment's own sound, hit stop and shake, fired when its card really comes on screen. options.symbol: the
// slot machine symbol stamped under the word (JACKPOT).
// A moment that comes while another is still being read waits for it (a CRITICAL that ends in a MASSACRE used to be
// wiped off in the same frame), then the two cross-fade.
const MOMENT_READ_SHARE = 0.55; // of its time on screen, before another moment may take its place
let momentQueue = [];

function startMoment(kind, title, sub = "", onShow = null, options = {}) {
  const now = performance.now();
  const readUntil = activeMoment ? activeMoment.until - activeMoment.duration * (1 - MOMENT_READ_SHARE) : 0;
  if (activeMoment && activeMoment.until > now && (momentQueue.length || readUntil > now)) {
    momentQueue.push([kind, title, sub, onShow, options]);
    if (momentQueue.length === 1) setTimeout(showQueuedMoment, Math.max(0, readUntil - now));
    return;
  }
  showMoment(kind, title, sub, onShow, options);
}

function showQueuedMoment() {
  const next = momentQueue.shift();
  // the run was left meanwhile
  if (!next || state.mode !== "arcade") {
    momentQueue = [];
    return;
  }
  showMoment(...next);
  if (momentQueue.length) setTimeout(showQueuedMoment, activeMoment.duration * MOMENT_READ_SHARE);
}

function showMoment(kind, title, sub, onShow, options = {}) {
  momentSeq += 1;
  // big moments speed up at most x2, so they can still be read
  const speed = Math.min(animSpeed(), 2);
  const moment = { id: momentSeq, kind, title, sub, symbol: options.symbol || "", duration: Math.round((MOMENT_DURATIONS_MS[kind] || 2600) / speed), titleAt: options.symbol ? Math.round(JACKPOT_TITLE_AT_MS / speed) : 0 };
  moment.until = performance.now() + moment.duration;
  activeMoment = moment;
  // the card is put on screen straight away and lives outside the render cycle (data-morph-keep),
  // so later renders never rebuild it and its animation plays exactly once
  const app = document.querySelector("#app");
  if (app) {
    app.querySelectorAll(".moment-card").forEach((element) => {
      element.classList.add("moment-leaving");
      setTimeout(() => element.remove(), 280);
    });
    app.insertAdjacentHTML("beforeend", renderMoment());
    // the text stands over the middle of the DAMNED row (set before the first paint, so it never jumps)
    const card = app.querySelector(`.moment-card[data-morph-key="moment-${moment.id}"]`);
    const text = card?.querySelector(".moment-text");
    const anchor = text ? momentAnchor(text.offsetWidth, text.offsetHeight) : null;
    if (anchor) {
      moment.anchor = anchor;
      card.style.setProperty("--moment-cx", `${anchor.x}px`);
      card.style.setProperty("--moment-cy", `${anchor.y}px`);
    }
  }
  if (onShow) onShow();
  clearTimeout(momentClearTimer);
  momentClearTimer = setTimeout(() => {
    activeMoment = null;
    document.querySelectorAll(".moment-card").forEach((element) => element.remove());
  }, moment.duration);
}

// where a big moment's text is centred: on the centre of the DAMNED row (so over the middle card), as when the table
// filled the screen; the slot machine column / rail moved the table off the screen's centre. Kept inside the screen.
function momentAnchor(textWidth = 0, textHeight = 0) {
  if (typeof document === "undefined" || typeof window === "undefined") return null;
  const cards = [...document.querySelectorAll("#app .bot-card[data-bot-id]")].map((element) => element.getBoundingClientRect()).filter((rect) => rect.width && rect.height);
  if (!cards.length) return null;
  const margin = 12;
  const inside = (centre, size, screen) => (size + margin * 2 >= screen ? screen / 2 : clamp(centre, size / 2 + margin, screen - size / 2 - margin));
  const x = (Math.min(...cards.map((rect) => rect.left)) + Math.max(...cards.map((rect) => rect.right))) / 2;
  const y = (Math.min(...cards.map((rect) => rect.top)) + Math.max(...cards.map((rect) => rect.bottom))) / 2;
  return { x: Math.round(inside(x, textWidth, window.innerWidth)), y: Math.round(inside(y, textHeight, window.innerHeight)) };
}

function renderMoment() {
  const moment = activeMoment;
  if (!moment || moment.until <= performance.now()) return "";
  const figures =
    moment.kind === "finals"
      ? `<img class="moment-figure moment-figure-left" src="${FINAL_BOSS_JESUS_SRC}" alt="" /><img class="moment-figure moment-figure-right" src="${FINAL_BOSS_SATAN_SRC}" alt="" />`
      : "";
  const duration = moment.duration || MOMENT_DURATIONS_MS[moment.kind] || 2600;
  const titleAt = moment.titleAt || 0;
  // the text stays sharp, then blurs out over the last 36% of its time (about the last second) while it fades
  const blurAt = Math.round(titleAt + (duration - titleAt) * 0.64);
  return `
    <div class="moment-card moment-${moment.kind}" style="--moment-ms: ${duration}ms; --moment-blur-at: ${blurAt}ms${titleAt ? `; --moment-title-at: ${titleAt}ms` : ""}${moment.anchor ? `; --moment-cx: ${moment.anchor.x}px; --moment-cy: ${moment.anchor.y}px` : ""}" data-morph-keep data-morph-key="moment-${moment.id}" role="status" aria-live="assertive">
      ${figures}${moment.symbol ? `<div class="moment-stamp slot-icon-${moment.symbol}" aria-hidden="true">${slotGlyphHtml(moment.symbol)}</div>` : ""}
      <div class="moment-text">
        <div class="moment-title">${escapeHtml(moment.title)}</div>
        ${moment.sub ? `<div class="moment-sub">${escapeHtml(moment.sub)}</div>` : ""}
      </div>
    </div>
  `;
}

// freeze every running animation for a beat, so a big hit lands
function hitStop(ms = 70) {
  if (motionReduced() || typeof document.getAnimations !== "function") return;
  const running = document.getAnimations().filter((animation) => animation.playState === "running");
  running.forEach((animation) => animation.pause());
  setTimeout(() => running.forEach((animation) => {
    try {
      if (animation.playState === "paused") animation.play();
    } catch (error) {}
  }), gameMs(ms));
}

function screenShake(px = 6, ms = 380) {
  if (motionReduced()) return;
  // Settings > Display > Screen shake: Off / Low / Full
  const shake = Number.isFinite(state.display?.screenShake) ? state.display.screenShake : 2;
  if (shake <= 0) return;
  px *= shake === 1 ? 0.45 : 1;
  ms = gameMs(ms);
  const app = document.querySelector("#app");
  if (!app?.animate) return;
  const k = [0, -1, 0.8, -0.6, 0.45, -0.3, 0.15, 0];
  app.animate(
    k.map((f, index) => ({ transform: `translate(${(f * px).toFixed(1)}px, ${((index % 2 ? 0.5 : -0.5) * f * px).toFixed(1)}px)` })),
    { duration: ms, easing: "ease-out" }
  );
}

// Who CRITs this round, for colouring the numbers. Once READY resolves the round it is the real
// result; before that, everyone whose guess already sits inside their CRITICAL window around the
// revealed TARGET (the random +1 bonus chance can't be known in advance, so it isn't counted).
function criticalKeysForDisplay(round = state.roundState) {
  if (!round) return new Set();
  if (round.penaltiesApplied || round.criticalHitKeys?.size) return round.criticalHitKeys || new Set();
  if (state.stage !== "active" || state.mode === "pvp") return new Set();
  const held = targetHeldBySealAnimation(round);
  const integer = held ? held.target : Number.isFinite(round.criticalInteger) ? round.criticalInteger : round.target;
  if (!Number.isFinite(integer)) return new Set();
  const keys = new Set();
  try {
    getParticipants().forEach((participant) => {
      if (Number.isFinite(participant.guess) && Math.abs(participant.guess - integer) <= participant.window) keys.add(participant.key);
    });
  } catch (error) {}
  // Seal of the Holy Spirit, "CRITICAL": your guess is CRITICAL whatever it is
  if (trinitySpiritOutcome() === "critical") keys.add("player");
  return keys;
}

function readMomentSnapshot() {
  const round = state.roundState;
  const revealing = roundRevealAnimationActive();
  const shown = roundRevealPlayerDisplay();
  return {
    round: state.round,
    eliminations: state.eliminations - deathsAwaitingReady().count,
    target: round && round.target !== null && round.target !== undefined ? shownTargetValue(round) : null,
    playerCritical: Boolean(round?.criticalHitKeys?.has("player")),
    anyCritical: Boolean(round?.criticalHitKeys?.size),
    bosses: state.bots.filter((bot) => bot.isBoss && !bot.eliminated && bot.hp > 0).map((bot) => ({ id: bot.id, name: bot.name, twinOrder: bot.uniqueKey === "pavlos" ? 1 : 0 })),
    finals: Boolean(state.finalBossPhase),
    // [data-bot-id]: the copies a burning or materializing card leaves for a moment (09-table-fx.js) do not count
    downIds: Array.from(document.querySelectorAll(".bot-card[data-bot-id].eliminated:not(.awaiting-ready)")).map((card) => card.dataset.botId),
    downBossIds: Array.from(document.querySelectorAll(".bot-card[data-bot-id].boss.eliminated:not(.awaiting-ready)")).map((card) => card.dataset.botId),
    hp: Number(shown.hp) || 0,
    credits: Number(shown.credits) || 0,
    // where the SIN on screen came from (each entry flies into your SIN once, 09-table-fx.js)
    creditSources: shown.creditSources || [],
    pentakill: Boolean(round?.pentakillPopup) && !revealing,
    gameOver: Boolean(state.gameOver) && !revealing,
    sealed: shopDisabledBySatan(),
    effects: state.bots.filter((bot) => !bot.eliminated && !bot.isBoss).map((bot) => ({ id: bot.id, type: displayedBotType(bot), ...botSealEffectTotals(bot) }))
  };
}

function watchMoments() {
  const now = readMomentSnapshot();
  const before = momentWatch;
  momentWatch = now;
  const hitTier = renderHitTier;
  renderHitTier = 0;
  // first frame of a run (new game, loaded save): just remember what is on screen
  if (!before || now.round < before.round || now.eliminations < before.eliminations) {
    noteSinSourcesSeen(now.creditSources);
    return;
  }

  // sounds in the same frame are spaced out: TARGET first, then the hits, the KO, the SIN
  let beat = 0;
  if (before.target === null && now.target !== null) {
    beat = 260;
    momentSfx("targetLand");
  } else if (before.target !== null && now.target !== null && now.target !== before.target && now.round === before.round) {
    // a SEAL moved the TARGET (Seal of Dantre at the end of its animation)
    beat = 260;
    momentSfx("targetLand");
  }
  // CRITICAL is decided when READY is pressed (the TARGET is already on screen by then)
  if (now.playerCritical && !before.playerCritical) {
    beat = Math.max(beat, 260);
    startMoment("critical", "Critical", "", () => {
      momentSfx("critical");
      momentSfx("criticalBell");
      hitStop(80);
      screenShake(9, 420);
      criticalWave();
    });
  } else if (now.anyCritical && !before.anyCritical) {
    beat = Math.max(beat, 260);
    momentSfx("critical");
    screenShake(5, 320);
  }

  const newDowns = now.downIds.filter((id) => !before.downIds.includes(id));
  const newBossDowns = now.downBossIds.filter((id) => !before.downBossIds.includes(id));
  const lostHp = before.hp - now.hp;
  const playerTier = lostHp > 0 ? (lostHp >= playerMaxHp() * 0.25 ? 3 : lostHp >= playerMaxHp() * 0.1 ? 2 : 1) : 0;
  const tier = Math.max(hitTier, playerTier);
  if (newBossDowns.length) {
    momentSfx("hitBig", beat);
    momentSfx("ko", beat + 90);
    setTimeout(() => {
      hitStop(75);
      screenShake(8, 400);
    }, beat);
    beat += 90;
  } else if (newDowns.length) {
    momentSfx(tier >= 3 ? "hitBig" : "hitMid", beat);
    momentSfx("ko", beat + 80);
    beat += 80;
  } else if (tier) {
    momentSfx(tier >= 3 ? "hitBig" : tier === 2 ? "hitMid" : "hitSmall", beat);
  }
  if (playerTier >= 3) screenShake(6, 340);

  // what SEALs do to the DAMNED: one sound per kind per frame, just after the hits
  const effectBeat = beat ? beat + 140 : 0;
  const played = new Set();
  now.effects.forEach((after) => {
    const prior = before.effects?.find((entry) => entry.id === after.id);
    if (!prior) return;
    if (after.bountyUp > prior.bountyUp) played.add("bountyUp");
    if (after.bountyDown > prior.bountyDown) played.add("bountyDown");
    if (after.memoryUp > prior.memoryUp) played.add("memoryUp");
    if (after.memoryDown > prior.memoryDown) played.add("memoryDown");
    if (after.type && prior.type && after.type !== prior.type) played.add("personalityChange");
  });
  ["bountyUp", "bountyDown", "memoryUp", "memoryDown", "personalityChange"].forEach((key, index) => {
    if (played.has(key)) momentSfx(key, effectBeat + index * 40);
  });

  if (now.hp > before.hp && !now.gameOver) momentSfx("heal", beat);
  // the shown SOUL reaches 0: the SOUL box turns red (soul-gone) and the bell rings, right then
  if (state.mode === "arcade" && before.hp > 0 && now.hp <= 0) ringDeathBell();
  if (now.credits > before.credits) momentSfx("sinGain", tier || newDowns.length ? beat + 380 : beat);
  // the SIN gained flies into your SIN from where it came from (09-table-fx.js): a fallen card, a SEAL, the slot machine...
  if (now.credits > before.credits) flySinFromSources(now.creditSources, now.credits - before.credits, newDowns, now.downIds, beat + 120);

  if (!before.pentakill && now.pentakill) {
    startMoment("pentakill", "Massacre", "", () => {
      playPentakillSfx();
      hitStop(80);
      screenShake(10, 460);
    });
  }

  if (!before.finals && now.finals) {
    startMoment("finals", "Judgement", "", () => {
      momentSfx("finalBosses");
      if (now.sealed) momentSfx("shopSealed", 1500);
      screenShake(5, 600);
    });
  } else if (!now.finals) {
    // bosses that come together (Petros and Pavlos) arrive in one card
    const arrived = now.bosses
      .filter((boss) => !before.bosses.some((old) => old.id === boss.id))
      .sort((left, right) => (left.twinOrder || 0) - (right.twinOrder || 0));
    if (arrived.length) {
      const names = arrived.map((boss) => boss.name);
      const title = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
      startMoment("boss", title, "", () => {
        momentSfx("bossArrive");
        screenShake(4, 500);
      });
    }
  }

  // arcade deaths ring the last breath's bell instead (renderOverlay starts it)
  if (!before.gameOver && now.gameOver && state.mode !== "arcade") momentSfx("gameOver");
}

// ==========================================================================
// Last breath (owner's design, Nov 2026): the death round plays out like any other round.
// The SOUL box turns red with a bell the moment the shown SOUL reaches 0 (.soul-gone).
// When the round's animations are over the screen falls into black in small stutters
// (the board itself stays still), and the death card comes in. A click, Enter, Space or Esc skips straight to the card.
// ==========================================================================
const LAST_BREATH_TIMING = {
  hold: 2000, // the red SOUL box and the bell, before the fall
  fall: 3400, // the stuttering fade to black
  cardIn: 900 // the death card's own fade-in (game-over-in), over the black
};
let lastBreath = null;
// set by the death itself (finishGameOverRound), so the very first render after it already holds the card back
let lastBreathDue = false;

function markLastBreathDue() {
  lastBreathDue = true;
}

// like the big moments: faster with the animation speed, but at most x2
function lastBreathMs(ms) {
  return Math.round(ms / Math.min(animSpeed(), 2));
}

function lastBreathHoldsCard() {
  return Boolean(lastBreath && lastBreath.phase !== "card");
}

function startLastBreath() {
  clearLastBreath();
  // no page to draw on (the test harness): straight to the death card
  if (!document.body?.insertAdjacentHTML) return;
  lastBreath = { phase: "red", timer: null };
  // outside #app, so renders never touch it; it also catches the clicks meant to skip
  document.body.insertAdjacentHTML("beforeend", `<div class="last-breath" aria-hidden="true"><div class="last-breath-black"></div></div>`);
  document.querySelector(".last-breath")?.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    skipLastBreath();
  });
  document.addEventListener("keydown", lastBreathKeydown, true);
  ringDeathBell();
  lastBreath.timer = setTimeout(lastBreathFall, lastBreathMs(LAST_BREATH_TIMING.hold));
}

function lastBreathKeydown(event) {
  if (!["Enter", " ", "Escape"].includes(event.key)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!event.repeat) skipLastBreath();
}

// once per death: when the shown SOUL reaches 0 (watchMoments), or when the last breath starts
function ringDeathBell() {
  const round = state.roundState;
  if (!round || round.deathBellRung) return;
  round.deathBellRung = true;
  momentSfx("deathBell");
}

function lastBreathFall() {
  if (!lastBreath) return;
  // a MASSACRE or BOSS card from the death round is read to the end first
  if (activeMoment && activeMoment.until > performance.now()) {
    lastBreath.timer = setTimeout(lastBreathFall, 120);
    return;
  }
  lastBreath.phase = "fall";
  const duration = lastBreathMs(LAST_BREATH_TIMING.fall);
  document.body.style.setProperty("--last-breath-ms", `${duration}ms`);
  document.body.classList.add("last-breath-fall");
  lastBreath.timer = setTimeout(lastBreathCard, duration);
}

function lastBreathCard() {
  if (!lastBreath || lastBreath.phase === "card") return;
  clearTimeout(lastBreath.timer);
  ringDeathBell();
  lastBreath.phase = "card";
  document.removeEventListener("keydown", lastBreathKeydown, true);
  // the board stands straight again behind full black while the card fades in over it
  document.body.classList.remove("last-breath-fall");
  document.body.classList.add("last-breath-dark");
  render();
  lastBreath.timer = setTimeout(clearLastBreath, LAST_BREATH_TIMING.cardIn);
}

function skipLastBreath() {
  // not started yet (the round's animations still running): the card comes without it
  if (!lastBreath) {
    lastBreathDue = false;
    return;
  }
  lastBreathCard();
}

function clearLastBreath() {
  if (lastBreath) clearTimeout(lastBreath.timer);
  lastBreath = null;
  lastBreathDue = false;
  if (!document.body?.classList) return;
  document.removeEventListener("keydown", lastBreathKeydown, true);
  document.querySelectorAll(".last-breath").forEach((element) => element.remove());
  document.body.classList.remove("last-breath-fall", "last-breath-dark");
  document.body.style.removeProperty("--last-breath-ms");
}

// ==========================================================================
// Seal trigger: the seal's lines turn red from the centre out while the seal
// grows, then it slams down (CSS keyframes on the slot); at the moment it hits,
// a small shockwave rolls out and the screen gives a short jolt.
// ==========================================================================
const SEAL_SLAM_AT_MS = 710;
let lastSealSlamKey = "";

function sealSlamEffects(slot) {
  const sigil = slot?.querySelector(".equipped-seal-sigil");
  if (!sigil || !slot.isConnected) return;
  const rect = sigil.getBoundingClientRect();
  const diameter = Math.min(rect.width, rect.height);
  if (!diameter) return;
  playGameSfx("sealSlam");
  if (!motionReduced()) screenShake(Math.max(3, diameter / 32), 260);
  const fx = document.createElement("div");
  fx.className = "seal-slam-fx";
  fx.style.cssText = `left:${rect.left + rect.width / 2}px;top:${rect.top + rect.height / 2}px;--fx-d:${diameter * 0.92}px`;
  fx.innerHTML = `<span class="slam-wave"></span><span class="slam-wave slam-wave-red"></span>`;
  document.body.appendChild(fx);
  setTimeout(() => fx.remove(), gameMs(800));
}

function sealTriggerKey(animation) {
  return `${state.round}:${animation.stepIndex}:${currentRoundRevealStep()?.id || ""}`;
}

function watchSealTrigger() {
  const animation = state.roundRevealAnimation;
  if (!animation?.active || animation.phase !== "seal") return;
  const key = sealTriggerKey(animation);
  if (key === lastSealSlamKey) return;
  lastSealSlamKey = key;
  if (playSealTriggerFx(key)) return; // the sections with a trigger of their own (09-seal-triggers.js)
  setTimeout(() => {
    const slot = document.querySelector(".passive-slot.round-reveal-active:not(.suppressed)");
    if (slot) sealSlamEffects(slot);
  }, gameMs(SEAL_SLAM_AT_MS));
}

function afterRenderEffects() {
  if (state.mode !== "arcade") {
    lastEquippedSealIds = null;
    momentWatch = null;
    resetInkFx();
    return;
  }
  syncSealRings();
  tableFxAfterRender();
  pyrosMarksAfterRender();
  watchSealTrigger();
  watchMoments();
  inkFxAfterRender();
  introAfterRender();
  collectionAfterRender();
}

function renderTopbar() {
  const playerDisplay = roundRevealPlayerDisplay();
  const playerDamageTooltip = sourceTooltip(playerDisplay.damageSources, "damage");
  const playerHealTooltip = sourceTooltip(playerDisplay.healSources, "heal");
  const playerCreditTooltip = sourceTooltip(playerDisplay.creditSources, "credits");
  const playerDamagePop = hudPopAttrs("player-damage", playerDisplay.lastDamage);
  const playerHealPop = hudPopAttrs("player-heal", playerDisplay.lastHeal);
  const playerCreditPop = hudPopAttrs("player-credit", playerDisplay.lastCredits);
  const playerDamageBadge =
    playerDisplay.lastDamage > 0
      ? `<div class="player-damage-badge ${playerDamagePop.className}"${playerDamagePop.style} ${playerDamageTooltip ? `data-tooltip="${escapeAttr(playerDamageTooltip)}"` : ""}>-${playerDisplay.lastDamage}</div>`
      : "";
  const playerHealBadge =
    playerDisplay.lastHeal > 0
      ? `<div class="player-heal-badge ${playerHealPop.className}"${playerHealPop.style} ${playerHealTooltip ? `data-tooltip="${escapeAttr(playerHealTooltip)}"` : ""}>+${playerDisplay.lastHeal}</div>`
      : "";
  const playerCreditBadge =
    playerDisplay.lastCredits > 0
      ? `<div class="player-credit-badge ${playerCreditPop.className}"${playerCreditPop.style} ${playerCreditTooltip ? `data-tooltip="${escapeAttr(playerCreditTooltip)}"` : ""}>+${playerDisplay.lastCredits}${SIN_MARK}</div>`
      : "";
  const maxHp = playerMaxHp();
  const healthPercent = maxHp > 0 ? clamp((playerDisplay.hp / maxHp) * 100, 0, 100) : 0;
  const playtestButtonClass = playtestMoneyModeActive() ? "active" : "";
  const skipTitle = state.finalBossPhase
    ? t("Final phase is already active")
    : activeGoeticBoss() || state.goeticBossKills > 0
      ? t("Skip to Jesus and Satan")
      : t("Skip past the eight special bosses");
  const arcadeLocked = arcadeActionLocked();
  return `
    <section class="topbar" aria-label="${t("Run status")}">
      ${renderTargetPanel()}
      <div class="stat-card health-wrap${state.mode === "arcade" && playerDisplay.hp <= 0 ? " soul-gone" : ""}">
        ${playerDamageBadge}
        ${playerHealBadge}
        <div class="health-row">
          <span class="stat-label">${t("Soul")}</span>
          <strong>${playerDisplay.hp}/${maxHp}</strong>
        </div>
        <div class="health-bar">
          ${healthGhostHtml("player", healthPercent)}
          <div class="health-fill" style="width: ${healthPercent}%"></div>
        </div>
      </div>
      <div class="stat-card round-wrap">
        <div class="round-kos-grid">
          <div class="round-kos-cell">
            <span class="stat-label">${t("Round")}</span>
            <span class="stat-value">${state.round}</span>
          </div>
          <div class="round-kos-cell">
            <span class="stat-label">${t("KOs / BOSS")}</span>
            <span class="stat-value">${state.eliminations - deathsAwaitingReady().count}/${state.bossKills}</span>
          </div>
        </div>
      </div>
      <div class="stat-card credit-wrap">
        ${playerCreditBadge}
        <span class="stat-label">${t("SIN")}${SIN_MARK}</span>
        <span class="stat-value">${playerDisplay.credits}</span>
      </div>
      <div class="dev-quick" aria-label="${t("Test controls")}">
        <button class="small-button round-skip-button" id="skipProgression" title="${escapeAttr(normalizeGameText(skipTitle))}" ${state.finalBossPhase || arcadeLocked ? "disabled" : ""}>${t("SKIP")}</button>
        <button class="small-button ${playtestButtonClass}" id="playtestMoney" ${arcadeLocked ? "disabled" : ""}>${t("INF")}</button>
      </div>
    </section>
  `;
}

// While a seal acting at reveal (Seal of Dantre) fills and slams, the TARGET it is about to move is
// still shown; the new TARGET appears when its animation ends.
function targetHeldBySealAnimation(round = state.roundState) {
  const held = round?.targetBeforeRevealSeals;
  const animation = state.roundRevealAnimation;
  if (!held || !animation?.active || round.penaltiesApplied || animation.phase !== "seal") return null;
  return held;
}

function shownTargetValue(round = state.roundState) {
  if (guessRevealHidesTarget()) return null;
  const held = targetHeldBySealAnimation(round) || (guessRevealActive() ? round?.targetBeforeRevealSeals : null);
  return held ? held.target : round?.target ?? null;
}

function renderTargetPanel() {
  const round = state.roundState;
  const held = targetHeldBySealAnimation(round) || (guessRevealActive() ? round?.targetBeforeRevealSeals : null);
  // while the guesses are shown one by one the TARGET is still "?" (09-table-fx.js)
  const targetHidden = guessRevealHidesTarget();
  const target = round && round.target !== null && !targetHidden ? formatNumber(held ? held.target : round.target) : "?";
  const previousTarget = state.previousTarget !== null ? formatNumber(state.previousTarget) : "?";
  const avg = round && round.tableAverage !== null && !targetHidden ? formatNumber(round.tableAverage) : t("average");
  const modifier = round ? formatModifier(round.targetModifier) : formatModifier(BASE_TARGET_MODIFIER);
  const offset = round ? (held ? held.offset : round.targetOffset) : 0;
  const calcAverage = `<span class="target-calc-average">${escapeHtml(avg)}</span>`;
  // Third Pentacle of Saturn leaves a fractional offset (32.620000000000005): show one decimal at most
  const offsetText = String(Math.round(Math.abs(offset) * 10) / 10);
  const calculation =
    round && round.target !== null && !targetHidden
      ? `${calcAverage} x ${modifier} ${offset >= 0 ? "+" : "-"} ${offsetText} = ${target}`
      : `${calcAverage} x ${modifier} ${offset >= 0 ? "+" : "-"} ${offsetText}`;

  // One box: TARGET on top, the number beneath it, Previous / Modifier (and the calc) on the right
  return `
    <section class="target-panel target-combined${guessRevealBoomsTarget() ? " target-landed" : ""}" aria-label="${t("Target")}">
      <span class="stat-label target-head">${t("Target")}</span>
      <strong class="target-big${guessRevealBoomsTarget() ? " target-boom" : guessRevealChargesTarget() ? " target-charge" : ""}">${target}</strong>
      <div class="target-side">
        <div class="target-line target-previous">${t("Previous:")} <strong>${previousTarget}</strong></div>
        <div class="target-line target-modifier">${t("Modifier:")} <strong>${modifier}</strong></div>
        <div class="target-calc-line">${t("Calc:")} ${calculation}</div>
      </div>
    </section>
  `;
}

// ---------- personality glyphs: one small chalk mark per DAMNED type, drawn as a zodiac sign ----------
const PERSONALITY_GLYPHS = {
  // Taurus: a circle with the bull's horns resting on top
  Anchor: '<circle cx="12" cy="15.1" r="5.4"/><path d="M4.4 3.6C5.6 7.6 8.4 9.7 12 9.7s6.4-2.1 7.6-6.1"/>',
  // Sagittarius: the archer's arrow, pointing up-right, with a crossbar on the shaft
  Analyst: '<path d="M4 20 20 4M12.4 4H20v7.6M6.4 11.6l6 6"/>',
  // Gemini: two pillars between two curved bars
  Follower: '<path d="M4.6 4.2c4.9 1.7 9.9 1.7 14.8 0M4.6 19.8c4.9-1.7 9.9-1.7 14.8 0M9 5.5v13M15 5.5v13"/>',
  // Aries: the ram's horns on a stem
  Stubborn: '<path d="M12 20.6V9.8M12 9.8C11 5.2 7.9 3.4 5.6 4.1 3.5 4.8 2.9 7.6 4.2 9.2c1 1.2 2.8 1 3.3-.4M12 9.8c1-4.6 4.1-6.4 6.4-5.7 2.1.7 2.7 3.5 1.4 5.1-1 1.2-2.8 1-3.3-.4"/>',
  // Aquarius: two zigzag waves of water
  Drifter: '<path d="M2.8 10.4 6.6 6.8l3.6 3.6 3.6-3.6 3.6 3.6 3.8-3.6M2.8 17.2l3.8-3.6 3.6 3.6 3.6-3.6 3.6 3.6 3.8-3.6"/>',
  // Cancer: two claws curling into each other
  Caller: '<circle cx="7" cy="9.3" r="2.7"/><path d="M7 6.6c4.3-1.9 9.9-1.6 13.6 2.3"/><circle cx="17" cy="14.7" r="2.7"/><path d="M17 17.4c-4.3 1.9-9.9 1.6-13.6-2.3"/>'
};

// SIN is shown as its mark after the value ("4" + mark) everywhere except in sentences
const SIN_MARK = `<span class="sin-mark" role="img" aria-label="SIN"></span>`; // built once at load, before the language is known: stays English (screen readers only)

function sinValueHtml(text) {
  return `${escapeHtml(String(text).replace(/\s*SIN$/, ""))}${SIN_MARK}`;
}

// bosses: an inverted pentagram instead of a personality mark; hovering it explains the boss
const BOSS_GLYPH_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12.4" r="9.6"/><path d="M12 21.9 6.4 4.7 20.9 15.3H3.1L17.6 4.7Z"/></svg>`;

function bossAbilityText(bot) {
  if (bot.finalKey) return (FINAL_BOSS_SPECS[bot.finalKey]?.descriptions || []).join(" ");
  return botPassiveDescription(bot) || "No special ability.";
}

function glyphTooltipHtml(title, label, body, note = "", extraHtml = "") {
  return `
    <div class="tooltip-heading">
      <div class="tooltip-title">${escapeHtml(t(title))}</div>
      <div class="tooltip-shift-hint">${escapeHtml(t(label))}</div>
    </div>
    <div class="tooltip-body">${descriptionHtml(t(body))}</div>
    ${extraHtml}
    ${note ? `<div class="tooltip-glyph-note">${escapeHtml(t(note))}</div>` : ""}
  `;
}

// the ability a twin stole, as its own block under the twin's rules
function bossStolenTooltipHtml(borrowed) {
  return `
    <div class="tooltip-stolen">
      <div class="tooltip-stolen-title">${t("Stolen from {name}", { name: escapeHtml(t(borrowed.name)) })}</div>
      <div class="tooltip-body">${descriptionHtml(borrowed.text)}</div>
    </div>
  `;
}

// top centre of a twin's card: whose ability it stole (hover for what it does)
function bossStolenTagHtml(bot) {
  const borrowed = bossBorrowedPower(bot);
  if (!borrowed) return "";
  const tooltip = glyphTooltipHtml(t("{name} stole {power}'s power", { name: t(bot.name), power: t(borrowed.name) }), "STOLEN", borrowed.text);
  return `<div class="boss-stolen-tag" data-tooltip-html="${escapeAttr(tooltip)}"><span>${t("Stole")}</span> ${escapeHtml(borrowed.name)}</div>`;
}

// late-game (Goetic) bosses are titled by their ability; the named bosses by their name
function bossTooltipTitle(bot) {
  if (bot.finalKey || bot.uniqueKey || !bot.passiveKeys?.length) return bot.name;
  return bot.passiveKeys.map((key) => botPassiveKeyName(key)).join(" + ");
}

// a BOSS without its PYROS-TECH abilities (those are shown by their own marks)
function botWithoutPyrosGifts(bot) {
  return { ...bot, passiveKeys: (bot.passiveKeys || []).filter((key) => !PYROS_GIFT_PASSIVES[key]), buffPassiveKey: null };
}

function bossGlyphHtml(realBot) {
  const bot = botWithoutPyrosGifts(realBot);
  const borrowed = bot.finalKey ? null : bossBorrowedPower(bot);
  const tooltip = glyphTooltipHtml(
    bossTooltipTitle(bot),
    displayedBossStubborn(bot) ? "STUBBORN BOSS" : "BOSS",
    bossAbilityText(bot),
    displayedBossStubborn(bot)
      ? "STUBBORN: every STUBBORN rule counts it. Otherwise it still plays the best guess it can work out."
      : "No personality: always plays the best guess it can work out.",
    borrowed ? bossStolenTooltipHtml(borrowed) : ""
  );
  return `<span class="bot-glyph boss-glyph" data-tooltip-html="${escapeAttr(tooltip)}">${BOSS_GLYPH_SVG}</span>`;
}

// PYROS-TECH: each ability Pyros hands out has its own alchemical mark, red, on the name row left of the zodiac
// sign (a BOSS's: left of its pentagram); hovering it names the ability. Same 24x24 line style as the other marks.
const PYROS_GIFT_MARKS = {
  // Cinnabar: two ezh (3) shapes with a line through them
  metabolism: '<path d="M3.4 6h6.8L6.1 10.8c2.7-.3 4.6 1.2 4.6 3.6 0 2.6-2 4.1-4.3 4.1-1.4 0-2.5-.5-3.3-1.4M12.4 6h6.8l-4.1 4.8c2.7-.3 4.6 1.2 4.6 3.6 0 2.6-2 4.1-4.3 4.1-1.4 0-2.5-.5-3.3-1.4M2.4 9.2h19.2"/>',
  // Acid: a cross with flat caps on every arm
  fumes: '<path d="M12 3v18M3.4 12h17.2M9.4 3h5.2M9.4 21h5.2M3.4 9.4v5.2M20.6 9.4v5.2"/>',
  // Vitriol: a circle with a vertical diameter and one horizontal radius
  thief: '<circle cx="12" cy="12" r="8.6"/><path d="M12 3.4v17.2M12 12h8.6"/>',
  // Sulphur (black sulphur): a double cross standing on an infinity loop
  spite: '<path d="M12 2.6v14.2M9 5.2h6M6.8 9.2h10.4M12 16.8C10.3 14.6 8.9 13.4 7.1 13.4a3.4 3.4 0 0 0 0 6.8c1.8 0 3.2-1.2 4.9-3.4s3.1-3.4 4.9-3.4a3.4 3.4 0 0 1 0 6.8c-1.8 0-3.2-1.2-4.9-3.4"/>',
  // Fortis (aqua fortis): a downward triangle whose right side is the stem of an F
  wideCrit: '<path d="M2.8 4.6h12.4L9 20.2Z"/><path d="M15.2 4.6h5.8M12.8 10.6h5.6"/>',
  // Regia (aqua regia): a downward triangle whose right side is the stem of an R
  shield: '<path d="M2.6 4.6h11.6L8.4 20.2Z"/><path d="M14.2 4.6h2.6a3.3 3.3 0 0 1 0 6.6h-5.2M14.7 11.2l5.9 9"/>',
  // Vitaea (spirit of wine): three small circles joined in a V
  lamb: '<circle cx="6.4" cy="5.8" r="2.6"/><circle cx="17.6" cy="5.8" r="2.6"/><circle cx="12" cy="18.2" r="2.6"/><path d="M7.5 8.2l3.4 7.6M16.5 8.2l-3.4 7.6"/>'
};

function botPyrosGiftKeys(bot) {
  return [...new Set([...(bot?.passiveKeys || []), bot?.buffPassiveKey].filter((key) => key && PYROS_GIFT_PASSIVES[key]))];
}

function pyrosGiftGlyphHtml(key) {
  const gift = PYROS_GIFT_PASSIVES[key];
  const mark = PYROS_GIFT_MARKS[key];
  if (!gift || !mark) return "";
  const tooltip = glyphTooltipHtml(gift.name, "PYROS-TECH", gift.description);
  return `<span class="bot-glyph pyros-glyph" data-tooltip-html="${escapeAttr(tooltip)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${mark}</svg></span>`;
}

function pyrosGiftGlyphsHtml(bot) {
  return botPyrosGiftKeys(bot).map((key) => pyrosGiftGlyphHtml(key)).join("");
}

// the marks block, in the order the abilities were gained; layoutPyrosMarks() places it beside the name row
function pyrosMarksHtml(bot) {
  const count = botPyrosGiftKeys(bot).length;
  if (!count) return "";
  return `<div class="pyros-marks" data-count="${count}">${pyrosGiftGlyphsHtml(bot)}</div>`;
}

// Places each card's PYROS-TECH marks on the name row, just left of the first sign (the zodiac sign, or a BOSS's
// pentagram), without moving the name or the sign: the block floats beside the centred line. Marks match the
// sign's size and shrink only when the room left of the line is short. Many marks that would get too small in
// one row go on two rows, beside the name and the personality line below it. Nothing is ever covered.
function pyrosOffsetIn(el, card) {
  let x = 0;
  let y = 0;
  let node = el;
  while (node && node !== card) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent;
  }
  return node === card ? { x, y } : null;
}

function layoutPyrosMarks() {
  document.querySelectorAll("#app .bot-card .pyros-marks").forEach((block) => {
    const card = block.closest(".bot-card");
    const title = card?.querySelector(".bot-title");
    const sign = title?.querySelector(".bot-glyph") || title?.querySelector(".bot-name");
    const signAt = sign && pyrosOffsetIn(sign, card);
    if (!signAt || !card.offsetWidth) return;
    const count = Math.max(1, Number(block.dataset.count) || block.children.length);
    const gap = parseFloat(getComputedStyle(block).columnGap) || 3;
    const lineGap = parseFloat(getComputedStyle(title).columnGap) || gap;
    const maxSize = sign.offsetHeight || 19;
    const edge = (parseFloat(getComputedStyle(card).paddingLeft) || 0) + 2;
    const right = signAt.x - lineGap;
    const signMiddle = signAt.y + sign.offsetHeight / 2;
    // one row, centred on the sign
    let rows = 1;
    let blockRight = right;
    let size = Math.min(maxSize, (right - edge - (count - 1) * gap) / count);
    // two rows (the first beside the sign, the second under it), left of the personality line too
    const type = card.querySelector(".bot-type");
    const typeAt = type && pyrosOffsetIn(type, card);
    if (count > 1 && size < maxSize * 0.8 && typeAt && type.textContent.trim()) {
      const range = document.createRange();
      range.selectNodeContents(type);
      const cardBox = card.getBoundingClientRect();
      const scale = cardBox.width / card.offsetWidth || 1;
      const typeTextLeft = (range.getBoundingClientRect().left - cardBox.left) / scale - card.clientLeft;
      const right2 = Math.min(right, typeTextLeft - lineGap);
      const cols2 = Math.ceil(count / 2);
      const bottom = typeAt.y + type.offsetHeight;
      const twoRows = Math.min(maxSize, (right2 - edge - (cols2 - 1) * gap) / cols2, (bottom - signMiddle - gap) / 1.5);
      if (twoRows > size) {
        rows = 2;
        size = twoRows;
        blockRight = right2;
      }
    }
    size = Math.max(0, Math.floor(size));
    const cols = Math.ceil(count / rows);
    const width = cols * size + (cols - 1) * gap;
    block.style.setProperty("--pyros-size", `${size}px`);
    block.style.setProperty("--pyros-cols", String(cols));
    block.style.left = `${Math.floor(blockRight - width)}px`;
    block.style.top = `${Math.round(signMiddle - size / 2)}px`;
    block.style.visibility = size >= 6 ? "visible" : "hidden";
  });
}

let pyrosMarksResizeBound = false;
function pyrosMarksAfterRender() {
  layoutPyrosMarks();
  if (pyrosMarksResizeBound) return;
  pyrosMarksResizeBound = true;
  window.addEventListener("resize", () => requestAnimationFrame(layoutPyrosMarks));
  // the card text font arriving can move the name row
  document.fonts?.ready?.then(() => layoutPyrosMarks());
}

// any other ability a DAMNED carries (not PYROS-TECH) still shows as a diamond; hovering it names the ability
const GIFT_GLYPH_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 2.6 19.2 12 12 21.4 4.8 12Z"/><path d="M12 7.4 15.6 12 12 16.6 8.4 12Z" fill="currentColor" stroke="none" opacity="0.55"/></svg>`;

function giftGlyphHtml(bot) {
  const keys = [...(bot.passiveKeys || []), bot.buffPassiveKey].filter((key) => key && !PYROS_GIFT_PASSIVES[key]);
  if (!keys.length) return "";
  const title = keys.map((key) => botPassiveKeyName(key)).join(" + ");
  const body = keys.map((key) => botPassiveKeyDescription(key)).filter(Boolean).join(" ");
  const tooltip = glyphTooltipHtml(title, "ABILITY", body);
  return `<span class="bot-glyph gift-glyph" data-tooltip-html="${escapeAttr(tooltip)}">${GIFT_GLYPH_SVG}</span>`;
}

// what each personality does, in plain words (see planBotGuess)
const PERSONALITY_HINTS = {
  Anchor: "Has a favourite number and likes to play around it.",
  Analyst: "Reads the trend and the way the TARGET is moving.",
  Follower: "Has noticed your success and takes your guesses seriously.",
  Stubborn: "Sticks to their instinct, no matter what.",
  Drifter: "Likes to take chances. Hard to predict.",
  Caller: "Keeps a close eye on what the other DAMNED are guessing."
};

function personalityGlyphHtml(type) {
  const paths = PERSONALITY_GLYPHS[type];
  if (!paths) return "";
  const tooltip = glyphTooltipHtml(type, "PERSONALITY", PERSONALITY_HINTS[type] || "");
  return `<span class="bot-glyph" data-tooltip-html="${escapeAttr(tooltip)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths}</svg></span>`;
}

function renderBots() {
  const pendingPick = state.pendingActive && state.pendingActive.mode === "bot";
  return `
    <section class="bot-grid ${pendingPick ? "picking" : ""} ${state.finalBossPhase ? "final-boss-grid" : ""}" aria-label="${t("DAMNED")}">
      ${state.bots.map((bot) => renderBot(bot, pendingPick)).join("")}
    </section>
  `;
}

// the POISON skull (traced from a hazard-sign skull) shown beside a poisoned DAMNED's max SOUL
const POISON_SKULL_SVG = `<svg class="poison-skull" viewBox="0 0 84.9 100.0" aria-hidden="true"><path fill-rule="evenodd" d="M37.0 0.3Q36.7 0.7 35.0 0.7Q33.4 0.7 32.8 1.0Q32.2 1.3 31.5 1.3Q30.8 1.3 30.2 1.6Q29.6 2.0 28.9 2.0Q28.1 2.0 24.0 3.7Q19.9 5.4 16.9 7.4Q14.0 9.4 10.4 13.0Q6.7 16.6 5.0 19.4Q3.3 22.2 3.3 22.6Q3.3 23.0 2.6 24.3Q2.0 25.5 2.0 25.9Q2.0 26.3 1.6 26.9Q1.3 27.5 1.3 28.2Q1.3 28.9 1.0 29.5Q0.7 30.1 0.7 31.7Q0.7 33.4 0.3 33.7Q0.0 34.0 0.0 39.1Q0.0 44.1 0.3 44.4Q0.7 44.7 0.7 46.7Q0.7 48.7 1.0 49.3Q1.3 49.8 1.3 50.6Q1.3 51.3 1.6 51.9Q2.0 52.5 2.0 52.9Q2.0 53.3 4.6 58.5Q7.2 63.7 7.2 66.7Q7.2 69.7 6.9 70.3Q6.6 70.9 6.6 71.6Q6.6 72.4 6.2 72.9Q5.9 73.5 6.0 75.4Q6.1 77.3 7.1 78.3Q8.1 79.3 9.9 80.0Q11.7 80.8 14.1 80.8Q16.4 80.8 17.0 81.1Q17.6 81.4 20.8 81.5Q24.0 81.6 24.8 82.5Q25.7 83.4 25.7 85.4Q25.7 87.5 25.3 88.1Q25.0 88.7 25.0 89.4Q25.0 90.1 24.7 90.7Q24.3 91.3 24.3 92.7Q24.3 94.1 25.1 94.9Q25.8 95.7 27.3 96.5Q28.8 97.2 29.2 97.2Q29.6 97.2 30.2 97.5Q30.8 97.9 31.5 97.9Q32.2 97.9 32.8 98.2Q33.4 98.5 34.5 98.5Q35.5 98.5 36.1 98.8Q36.7 99.2 38.0 99.2Q39.3 99.2 39.6 99.5Q40.0 99.8 42.4 99.8Q44.7 99.8 45.1 99.5Q45.4 99.2 46.7 99.2Q48.0 99.2 48.6 98.8Q49.2 98.5 50.2 98.5Q51.3 98.5 51.9 98.2Q52.5 97.9 53.2 97.9Q53.9 97.9 54.5 97.5Q55.1 97.2 56.5 96.9Q57.9 96.5 59.4 95.1Q60.9 93.8 60.9 93.3Q60.9 92.9 60.6 92.5Q60.4 92.1 60.4 91.0Q60.4 90.0 60.0 89.4Q59.7 88.8 59.7 88.1Q59.7 87.3 59.4 86.8Q59.0 86.2 59.0 85.1Q59.0 84.0 59.9 82.8Q60.7 81.6 64.2 81.5Q67.8 81.4 68.3 81.1Q68.9 80.8 71.3 80.8Q73.7 80.8 74.9 80.1Q76.2 79.4 76.7 79.4Q77.3 79.3 78.0 78.6Q78.6 78.0 79.0 77.1Q79.4 76.3 79.4 75.6Q79.4 74.8 79.1 74.3Q78.8 73.7 78.8 72.9Q78.8 72.2 78.5 71.6Q78.1 71.1 78.1 70.3Q78.1 69.6 77.8 69.0Q77.5 68.4 77.5 66.7Q77.5 65.0 77.8 64.4Q78.1 63.8 78.1 63.4Q78.1 63.0 80.4 58.5Q82.7 53.9 82.7 53.5Q82.7 53.1 83.4 51.6Q84.0 50.0 84.0 49.0Q84.0 48.0 84.4 47.7Q84.7 47.4 84.7 39.1Q84.7 30.8 84.4 30.4Q84.0 30.1 84.0 29.4Q84.0 28.8 83.7 28.2Q83.4 27.6 83.4 26.9Q83.4 26.2 81.7 22.7Q79.9 19.2 78.6 17.3Q77.3 15.3 74.7 12.7Q72.0 10.0 69.7 8.4Q67.4 6.7 64.0 5.0Q60.5 3.3 60.1 3.3Q59.7 3.3 57.2 2.3Q54.6 1.3 53.5 1.3Q52.5 1.3 51.9 1.0Q51.3 0.7 50.0 0.7Q48.7 0.7 48.4 0.3Q48.0 0.0 42.7 0.0Q37.3 0.0 37.0 0.3Z M41.9 67.7Q42.8 67.6 43.3 68.1Q43.9 68.6 44.0 69.2Q44.1 69.7 45.1 71.9Q46.2 74.0 46.7 74.6Q47.2 75.2 47.3 75.7Q47.4 76.3 48.0 77.5Q48.7 78.8 48.7 79.4Q48.7 80.1 48.4 80.4Q48.2 80.8 42.4 80.8Q36.7 80.9 36.1 80.4Q35.5 79.9 35.4 79.4Q35.4 78.8 38.2 73.3Q41.1 67.8 41.9 67.7Z M49.8 51.7Q50.8 50.7 52.6 49.9Q54.4 49.2 57.2 49.2Q59.9 49.2 60.4 49.5Q61.0 49.8 61.8 49.8Q62.5 49.8 63.1 50.2Q63.7 50.5 64.1 50.5Q64.5 50.5 66.0 51.2Q67.4 52.0 69.2 53.7Q70.9 55.4 71.6 56.9Q72.4 58.4 72.4 60.8Q72.4 63.2 71.6 64.6Q70.9 66.1 70.5 66.5Q70.1 66.9 67.9 68.0Q65.8 69.1 62.7 69.1Q59.7 69.1 59.1 68.8Q58.6 68.4 57.2 68.1Q55.8 67.8 54.3 67.0Q52.8 66.3 51.1 64.6Q49.3 62.8 48.6 61.0Q47.9 59.2 47.9 56.8Q47.9 54.4 48.3 53.6Q48.7 52.8 49.8 51.7Z M36.0 52.5Q36.8 53.8 36.8 54.9Q36.8 55.9 37.0 56.2Q37.2 56.4 37.0 58.5Q36.8 60.5 36.1 62.0Q35.4 63.5 33.6 64.9Q31.9 66.3 29.8 67.4Q27.6 68.4 26.9 68.4Q26.2 68.4 25.6 68.8Q25.0 69.1 22.3 69.1Q19.6 69.1 17.8 68.3Q16.0 67.6 14.9 66.5Q13.8 65.5 13.1 64.0Q12.3 62.5 12.3 61.1Q12.3 59.7 12.7 59.1Q13.0 58.6 13.0 58.1Q13.0 57.7 14.0 56.1Q15.0 54.4 16.4 53.2Q17.9 52.0 20.1 50.9Q22.2 49.8 22.9 49.8Q23.7 49.8 24.3 49.5Q24.8 49.2 27.5 49.2Q30.3 49.2 32.7 50.2Q35.2 51.3 36.0 52.5Z"/></svg>`;

function poisonTooltipText(bot) {
  const stacks = botPoison(bot);
  const perStack = poisonDamagePerStack();
  const taken = Math.max(0, Math.ceil(bot.poisonDamageTaken || 0));
  return `${stacks} POISON\nTakes ${stacks * perStack} damage at the end of every round (${perStack} per POISON).\nPOISON damage taken so far: ${taken}.`;
}

function renderBot(bot, pendingPick) {
  const round = state.roundState;
  const display = roundRevealBotDisplay(bot);
  const submitted = round?.botSubmittedGuesses.get(bot.id);
  const effective = round?.botEffectiveGuesses.get(bot.id);
  const displayHp = display?.hp ?? bot.hp;
  const displayMaxHp = display?.maxHp ?? bot.maxHp;
  // fell before READY: the card shows it dead at once (grey, X); the KO sound, notice and BOUNTY SIN come after READY
  // (class "awaiting-ready" keeps it out of the KO watch in readMomentSnapshot until then)
  const deathAwaitsReady = !display && botDeathAwaitsReady(bot);
  const isDown = display ? display.eliminated : bot.eliminated || bot.hp <= 0;
  // the guesses shown one by one after GUESS (09-table-fx.js): one still waiting shows "--"
  const waitingReveal = guessRevealHidesBot(bot);
  const revealed = waitingReveal
    ? "--"
    : Number.isFinite(effective)
    ? formatNumber(effective)
    : state.stage !== "guess"
      ? "--"
      : bot.revealedByPassive
        ? bot.plannedGuess
        : "--";
  const rawNote =
    state.stage !== "guess" && submitted !== effective ? t("Raw {guess}", { guess: submitted }) : bot.revealedByPassive ? ((bot.revealStacks || 0) > 1 ? t("Revealed x{count}", { count: bot.revealStacks }) : t("Revealed")) : t("Guess");
  // excess MEMORY is only shown while Seal of Threon is active
  const memoryOverflow = orderedPassiveEffectEntries("p127").length ? Math.max(0, Math.ceil(bot.memoryOverflow || 0)) : 0;
  const memoryTotal = bot.memory.length + memoryOverflow;
  const memoryText = memoryTotal
    ? `${bot.memory.length} ${t(bot.memory.length === 1 ? "round" : "rounds")}`
    : t("No memory");
  // Seal of Threon: MEMORY past the limit sits to the right of the MEMORY value as +x
  // hovering it explains it is excess, not part of the MEMORY value
  const memoryOverflowTooltip = t("Excess MEMORY: +{excess} past the {limit} {rounds} finished. {seal} removes it at the end of the round and deals damage for each.", {
    excess: memoryOverflow,
    limit: memoryRoundLimit(),
    rounds: t(memoryRoundLimit() === 1 ? "round" : "rounds"),
    seal: t(ITEMS.p127.name)
  });
  const memoryOverflowHtml = memoryOverflow
    ? `<span class="memory-overflow" data-tooltip="${escapeAttr(memoryOverflowTooltip)}">+${memoryOverflow}</span>`
    : "";
  const pickClass = pendingPick ? "pickable" : "";
  const freshClass = bot.fresh ? "fresh" : "";
  const bossClass = bot.isBoss ? "boss" : "";
  const diffMarkedClass = bot.diffMarkedByPlayer && !isDown ? "diff-marked" : "";
  const downClass = isDown ? (deathAwaitsReady ? "eliminated awaiting-ready" : "eliminated") : "";
  const deathCauseClass = bot.deathCause && isDown ? `death-${bot.deathCause}` : "";
  const faceClass = bot.isBoss ? "boss-face" : "";
  const passiveSummary = botPassiveSummary(bot);
  const hasVisiblePassive = passiveSummary && passiveSummary !== "No Seal";
  // a DAMNED's PYROS-TECH abilities float left of the name row (any other ability is the diamond), not in the personality line
  const typeLabel = bot.isBoss ? (displayedBossStubborn(bot) ? t("Stubborn Boss") : t("Boss")) : normalizeGameText(displayedBotTypes(bot).map((type) => t(type)).join(" / "));
  const passiveDescription = "";
  const removed = waitingReveal ? t("Guess") : round?.removedBotIds.has(bot.id) ? t("Jammed") : rawNote;
  const isConfirmedCritical = Boolean(round?.criticalHitKeys?.has(`bot-${bot.id}`));
  const isCriticalGuess = isConfirmedCritical || (!guessRevealHidesTarget() && criticalKeysForDisplay(round).has(`bot-${bot.id}`));
  // before READY only the number turns red; the full CRITICAL look comes once it is decided
  const criticalGuessClass = isConfirmedCritical ? "critical-guess" : isCriticalGuess ? "critical-pending" : "";
  const criticalGuessLabelClass = isConfirmedCritical ? "critical-guess-label" : "";
  const guessCloseness = guessClosenessAttrs(effective, shownTargetValue(round), isCriticalGuess);
  const guessClass = [
    criticalGuessClass,
    guessCloseness.className,
    guessRevealBoomsBot(bot) ? "guess-boom" : "",
    !isDown && worstGuessKeys().has(`bot-${bot.id}`) ? "guess-worst" : ""
  ].filter(Boolean).join(" ");
  const botDamageSources = display?.damageSources ?? bot.damageSources;
  const botHealSources = display?.healSources ?? bot.healSources;
  const botSinSources = display?.sinSources ?? bot.sinSources;
  const botMemorySources = display?.memorySources ?? bot.memorySources;
  const botLastDamage = display?.lastDamage ?? bot.lastDamage;
  const botLastHeal = display?.lastHeal ?? bot.lastHeal;
  const botLastSinDelta = display?.lastSinDelta ?? bot.lastSinDelta;
  const botLastMemoryDelta = display?.lastMemoryDelta ?? bot.lastMemoryDelta;
  const damageTooltip = sourceTooltip(botDamageSources, "damage");
  const healTooltip = sourceTooltip(botHealSources, "heal");
  const sinTooltip = sourceTooltip(botSinSources, "signed-credits");
  const memoryTooltip = sourceTooltip(botMemorySources, "memory");
  const botPops = {
    damage: hudPopAttrs(`bot-${bot.id}-damage`, botLastDamage),
    heal: hudPopAttrs(`bot-${bot.id}-heal`, botLastHeal),
    sin: hudPopAttrs(`bot-${bot.id}-sin`, botLastSinDelta),
    memory: hudPopAttrs(`bot-${bot.id}-memory`, botLastMemoryDelta)
  };
  const damageBadge =
    botLastDamage > 0 && state.stage !== "guess"
      ? `<div class="damage-badge ${botPops.damage.className}"${botPops.damage.style} ${damageTooltip ? `data-tooltip="${escapeAttr(damageTooltip)}"` : ""}>-${botLastDamage}</div>`
      : "";
  const healBadge =
    botLastHeal > 0 && state.stage !== "guess"
      ? `<div class="heal-badge ${botPops.heal.className}"${botPops.heal.style} ${healTooltip ? `data-tooltip="${escapeAttr(healTooltip)}"` : ""}>+${botLastHeal}</div>`
      : "";
  const sinBadge =
    botLastSinDelta && !bot.immortal
      ? `<div class="bounty-badge ${botPops.sin.className}"${botPops.sin.style} ${sinTooltip ? `data-tooltip="${escapeAttr(sinTooltip)}"` : ""}>${botLastSinDelta > 0 ? "+" : ""}${botLastSinDelta}</div>`
      : "";
  const memoryBadge =
    botLastMemoryDelta > 0
      ? `<div class="memory-badge ${botPops.memory.className}"${botPops.memory.style} ${memoryTooltip ? `data-tooltip="${escapeAttr(memoryTooltip)}"` : ""}>+${botLastMemoryDelta}</div>`
      : "";
  // POISON: a small skull beside the max SOUL; hovering it shows the stacks, the damage each round and the total so far
  const poisonStacks = botPoison(bot);
  const poisonStackBadge =
    poisonStacks > 0 && !isDown
      ? `<span class="poison-stack-label poison-label" data-tooltip="${escapeAttr(poisonTooltipText(bot))}" aria-label="POISON ${poisonStacks}">${POISON_SKULL_SVG}</span>`
      : "";
  // Seal of Sitri's host: double SOUL until it dies
  const sitriHostBadge =
    bot.sitriHost && !isDown
      ? `<span class="poison-stack-label sitri-host-label ${damageBadge && !poisonStackBadge ? "has-damage-badge" : ""}" data-tooltip="${escapeAttr(`${ITEMS.p120.name}'s host: double SOUL, gains MEMORY every round.`)}">${t("Host x2")}</span>`
      : "";
  // the red death text at the top ("<name> -<damage> KO", SATAN, DRAINED...) is shown only for a contract death, not with
  // the sulphur sigil
  const deathBadgeClass = bot.deathCause === "contract" ? "contract-badge" : "";
  const deathBadge = isDown && !deathAwaitsReady && bot.deathNotice && bot.deathCause === "contract" ? `<div class="death-badge ${deathBadgeClass}">${bot.deathNotice}</div>` : "";
  const markBadge = bot.markedByPlayer && !isDown ? `<div class="mark-badge">${t("MARKED")}</div>` : "";
  const rewardLabel = botSinDisplay(bot);
  const flagHtml = bot.isBoss ? bossGlyphHtml(bot) : `${hasVisiblePassive ? giftGlyphHtml(bot) : ""}${displayedBotTypes(bot).map((type) => personalityGlyphHtml(type)).join("")}`;
  const safeDisplayMaxHp = Math.max(1, displayMaxHp || 1);
  const displayDamageTaken = display?.damageTakenTotal ?? (bot.damageTakenTotal || 0);
  const healthLabel = bot.immortal ? t("Damage {damage}", { damage: displayDamageTaken }) : t("SOUL {hp}/{max}", { hp: displayHp, max: displayMaxHp });
  const healthPercent = bot.immortal ? 100 : clamp((displayHp / safeDisplayMaxHp) * 100, 0, 100);
  const identitySwapBlocked = state.pendingActive?.id === "a7" && bot.isBoss;
  const shieldBlocked = pendingPick && botHasPassive(bot, "shield");
  const pickDisabled = isDown || bot.eliminated || identitySwapBlocked || shieldBlocked;
  const pickButton = pendingPick
    ? `<button class="pick-button" data-pick-bot="${bot.id}" ${pickDisabled ? "disabled" : ""}>${t(isDown || bot.eliminated ? "Down" : identitySwapBlocked ? "BOSS" : shieldBlocked ? "SEAL" : "Pick")}</button>`
    : "";
  const tooltipAttr = passiveDescription ? ` data-tooltip="${escapeAttr(passiveDescription)}"` : "";
  const hit = bot.immortal
    ? hitShakeAttrs(`bot-${bot.id}`, displayDamageTaken, Math.max(100, displayMaxHp || 100), true)
    : hitShakeAttrs(`bot-${bot.id}`, displayHp, safeDisplayMaxHp);
  // a fallen DAMNED: where the X was, a bright red sulphur sigil stamped on its stick figure, which is gone the moment the
  // stamp hits (09-table-fx.js)
  const koSigil = isDown && bot.deathCause !== "contract";
  const faceInner = isDown
    ? bot.deathCause === "contract"
      ? `<span class="contract-mark">${t("PC")}</span>`
      : `<img class="bot-image ko-figure" src="${escapeAttr(botImagePath(bot))}" alt="" loading="lazy" /><img class="ko-sigil" src="assets/ui/death/ko-sigil.webp" alt="" />`
    : `<img class="bot-image" src="${escapeAttr(botImagePath(bot))}" alt="" loading="lazy" />`;

  return `
    <article class="bot-card ${pickClass} ${freshClass} ${bossClass} ${diffMarkedClass} ${downClass} ${deathCauseClass} ${koSigil ? "has-ko-sigil" : ""} ${hit.className}" data-bot-id="${bot.id}" style="--bot-color: ${bot.color}${hit.style}"${tooltipAttr}>
      ${hit.flash}
      ${deathBadge}
      ${markBadge}
      ${isDown ? "" : pyrosMarksHtml(bot)}
      ${bot.isBoss && !isDown ? bossStolenTagHtml(bot) : ""}
      <div class="bot-face ${faceClass} ${koSigil ? "has-sigil" : ""}">${faceInner}</div>
      <div class="bot-title">
        ${flagHtml}
        <div class="bot-name" title="${escapeAttr(normalizeGameText(`${bot.name} (${t(bot.country)})`))}">${bot.name}</div>
        <div class="bot-reward" title="${t("SIN")}">${sinValueHtml(rewardLabel)}</div>
        ${sinBadge}
      </div>
      <div class="bot-type ${bot.isBoss ? "boss-type" : ""}" title="${typeLabel}">${typeLabel}</div>
      <div class="bot-stats">
        <div class="mini-stat">
          <span class="${criticalGuessLabelClass}">${removed}</span>
          <strong class="${guessClass}"${guessCloseness.style}>${revealed}</strong>
        </div>
        <div class="mini-stat memory-stat">
          ${memoryBadge}
          <span>${t("Memory")}</span>
          <strong>${memoryText}</strong>
          ${memoryOverflowHtml}
        </div>
        <div class="mini-stat bot-health">
          ${damageBadge}
          ${healBadge}
          <div class="bot-health-heading">
            <span>${healthLabel}</span>
            ${sitriHostBadge}
            ${poisonStackBadge}
          </div>
          <div class="health-bar">
            ${healthGhostHtml(`bot-${bot.id}`, healthPercent)}
            <div class="health-fill" style="width: ${healthPercent}%"></div>
          </div>
        </div>
      </div>
      ${pickButton}
    </article>
  `;
}

function consoleActionState() {
  const round = state.roundState;
  let buttonText = t("Guess");
  let hint = "";
  // the lines Settings > Display > Guide text can hide: "Pick a number", "Ready applies penalties." and
  // "Penalties are locked in. Devil's Offerings is still available..." (Satan's sealed Offerings stay shown)
  let guideHint = false;
  let disabled = "";
  let inputDisabled = "";
  const maxGuess = playerGuessLimit();

  if (roundRevealAnimationActive()) {
    const step = currentRoundRevealStep();
    buttonText = "Skip";
    inputDisabled = "disabled";
    hint = step
      ? roundRevealEffectActive()
        ? t("{name} resolves.", { name: t(step.name) })
        : t("{name} is triggering.", { name: t(step.name) })
      : t("Revealing SEAL effects.");
  } else if (state.stage === "active") {
    buttonText = t("Ready");
    inputDisabled = "disabled";
    disabled = state.pendingActive ? "disabled" : "";
    // the ARTIFACTS used this round are counted in the ARTIFACTS panel
    hint = t("Ready applies penalties.");
    guideHint = true;
  } else if (state.stage === "summary") {
    buttonText = t("Next Round");
    inputDisabled = "disabled";
    const sealed = shopDisabledBySatan();
    hint = sealed
      ? t("Penalties are locked in. Satan has sealed Devil's Offerings.")
      : t("Penalties are locked in. Devil's Offerings is still available before you advance.");
    guideHint = !sealed;
  } else if (state.stage === "ended") {
    // inspecting the death screen's round: the button goes back to the death screen
    buttonText = state.gameOver && state.inspectingGameOver ? t("Back") : t("Restart");
    inputDisabled = "disabled";
    hint = state.inspectingGameOver ? t("Game over inspection. Hover damage, healing, SIN, and memory bubbles to inspect the round.") : t("Run ended.");
  } else {
    hint = t("Pick a number between 0 and {max}", { max: maxGuess });
    guideHint = true;
  }

  if (guessRevealActive()) {
    buttonText = "Skip";
    disabled = "";
  }
  return { buttonText, disabled, hint, guideHint, inputDisabled, maxGuess, round };
}

function renderConsole() {
  const { buttonText, disabled, hint, guideHint, inputDisabled, maxGuess, round } = consoleActionState();
  // the guess that counts: a BOSS's Deceit (corruption) can shift it away from what was typed
  const value = round?.playerEffectiveGuess ?? round?.playerSubmittedGuess ?? "";
  const corruption = round?.playerCorruption && round.playerEffectiveGuess === round.playerCorruption.to ? round.playerCorruption : null;
  const corruptionFresh = Boolean(corruption && !corruption.shown);
  if (corruption) corruption.shown = true;
  const playerCriticalConfirmed = Boolean(round?.criticalHitKeys?.has("player"));
  const playerCritical = playerCriticalConfirmed || criticalKeysForDisplay(round).has("player");
  // while the guesses are shown one by one your own number already wears its colour: white, or as red as it is close
  const playerCloseness = guessClosenessAttrs(round?.playerEffectiveGuess, guessRevealActive() ? round?.target : shownTargetValue(round), playerCritical);
  // about to CRIT: just the number in red; after READY the line and the button turn red too
  const criticalInputClass = playerCriticalConfirmed ? "critical-guess" : playerCritical ? "critical-pending" : "";
  const inputClass = [
    "guess-input",
    // the number you are typing stays faint until GUESS places it (then it booms in)
    state.stage === "guess" ? "guess-typing" : "",
    guessRevealActive() ? "guess-boom" : "",
    worstGuessKeys().has("player") ? "guess-worst" : "",
    criticalInputClass,
    playerCloseness.className,
    corruption ? "corrupted-guess" : "",
    corruptionFresh ? "corrupted-fresh" : ""
  ].filter(Boolean).join(" ");
  const corruptionNote = corruption
    ? `<span class="guess-corruption${corruptionFresh ? " fresh" : ""}" aria-label="${escapeAttr(`${BOSS_PASSIVES.corruption.name} changed your guess from ${corruption.from} to ${corruption.to}`)}"><span class="guess-corruption-label">${escapeHtml(BOSS_PASSIVES.corruption.name)}</span><s>${corruption.from}</s></span>`
    : "";
  const nativeInputType = isNativeArcadeApp() ? "text" : "number";
  const nativeInputLock = isNativeArcadeApp()
    ? 'readonly inputmode="none" autocomplete="off" autocorrect="off" spellcheck="false" aria-readonly="true"'
    : "";
  const pendingText = renderPendingText();
  const nativeTargetPick = isNativeArcadeApp() && state.pendingActive?.mode === "bot";
  const pendingCancel = state.pendingActive && !nativeTargetPick ? `<button id="cancelPendingActive" class="small-button pending-cancel">${t("Cancel")}</button>` : "";

  // the slot machine (left) and the round's mission (right); the phone app has them in its own band
  const sideParts = isNativeArcadeApp() ? { slot: "", mission: "" } : { slot: slotMachineHtml(), mission: missionBoxHtml() };
  return `
    <section class="center-console${sideParts.slot ? " has-slot" : ""}" aria-label="${t("Player action")}">
      ${sideParts.slot}
      ${hint ? `<div class="console-hint${guideHint ? " guide-text" : ""}">${escapeHtml(normalizeGameText(hint))}</div>` : ""}
      <div class="console-row${corruption ? " has-corruption" : ""}">
        ${corruptionNote}
        <input
          id="guessInput"
          class="${inputClass}"
          type="${nativeInputType}"
          min="0"
          max="${maxGuess}"
          step="1"
          placeholder=" "
          value="${value}"
          ${playerCloseness.style.trim()}
          ${nativeInputLock}
          ${inputDisabled}
        />
        ${isNativeArcadeApp() ? "" : `<button id="mainAction" class="primary-button" ${disabled}>${buttonText}</button>`}
      </div>
      <div class="pending-panel ${state.pendingActive && !pendingArtifactOnCard() ? "visible" : ""}">
        <span>${escapeHtml(normalizeGameText(pendingText))}</span>
        ${pendingCancel}
      </div>
      ${sideParts.mission}
    </section>
  `;
}

function renderPendingText() {
  if (!state.pendingActive) return "";
  const item = pendingArtifactItem();
  if (!item) return "";
  if (state.pendingActive.id === "a6") return `${item.name} adds ${artifactValue(20)} to the TARGET.`;
  if (state.pendingActive.id === "a14") return `${item.name} reduces the TARGET by ${artifactValue(10)}.`;
  if (state.pendingActive.id === "a15") {
    const extra = sacrificialDaggerExtraDamage("p70");
    return `${item.name}: pick a target: non-boss DAMNED take ${artifactPercentValue(20)}%, BOSSES take ${artifactPercentValue(sacrificialDaggerBossPercent())}%${extra ? `, plus ${extra} from ${ITEMS.p70.name}` : ""}.`;
  }
  if (state.pendingActive.id === "a25") {
    const lamb = artifactSealEntry("a25");
    // the Lamb reveals a BOSS's guess only with the Fifth Pentacle of the Moon
    return lamb
      ? `${item.name}: pick DAMNED to reveal next round and give +3 BOUNTY. A revealed one also takes ${moonLambDamage({}, lamb)} damage.`
      : `${item.name}: pick DAMNED to reveal next round (never a BOSS) and give +3 BOUNTY.`;
  }
  if (state.pendingActive.id === "a9" && artifactSealEntry("a9")) {
    return `${item.name}: pick DAMNED to remove from the average and push away from the TARGET by its MEMORY.`;
  }
  if (state.pendingActive.id === "a26" && state.pendingActive.step === "give") return `${item.name}: pick DAMNED to receive the drained BOUNTY.`;
  if (state.pendingActive.id === "a26") return `${item.name}: pick DAMNED to drain up to ${artifactValue(5)} BOUNTY.`;
  if (state.pendingActive.id === "a28") {
    const value = artifactValue(6);
    return `${item.name}: pick a DAMNED to gain +${value} MEMORY, +${value} SIN, and heal ${artifactPercentValue(6)}% max SOUL.`;
  }
  if (state.pendingActive.id === "a11" && state.pendingActive.step === "heal") {
    if (Number.isFinite(state.pendingActive.moonHeal)) {
      return state.pendingActive.moonHeal > 0
        ? `${item.name}: pick a different DAMNED to overheal ${state.pendingActive.moonHeal} SOUL and turn STUBBORN.`
        : `${item.name}: pick a different DAMNED to turn STUBBORN.`;
    }
    return `${item.name}: pick a different DAMNED to overheal ${artifactPercentValue(30)}% max SOUL and copy the first's PERSONALITY.`;
  }
  if (state.pendingActive.id === "a11" && artifactSealEntry("a11")) {
    return `${item.name}: pick a DAMNED to eliminate (a BOSS is spared).`;
  }
  return `${item.name}: pick a DAMNED card to resolve it.`;
}

function setGuessInputValue(value) {
  const input = document.querySelector("#guessInput");
  if (!input) return;
  input.value = value;
}

function handleMobileNumpadKey(key) {
  if (!mobileNumpadEnabled()) return;
  const input = document.querySelector("#guessInput");
  if (!input) return;

  const current = String(input.value || "");
  if (key === "clear") {
    setGuessInputValue("");
    return;
  }
  if (key === "backspace") {
    setGuessInputValue(current.slice(0, -1));
    return;
  }
  if (!/^\d$/.test(key)) return;

  const maxGuess = playerGuessLimit();
  const next = current === "0" ? key : `${current}${key}`;
  const parsed = Number(next);
  if (!Number.isFinite(parsed) || parsed > maxGuess || next.length > String(maxGuess).length) return;
  setGuessInputValue(next);
}

function renderShop() {
  const locked = shopDisabledBySatan();
  const actionsLocked = arcadeActionLocked();
  const eliteChance = Math.round(eliteShopChance() * 100);
  const bibleBoosts = activeEliteBoostCount() ? `${activeName("a23")}: ${eliteBoostSummary()}` : "";
  return `
    <section class="panel shop-panel ${locked ? "shop-locked" : ""}" aria-label="${t("Devil's Offerings")}">
      <div class="panel-header">
        <div class="shop-title-wrap">
          <div class="panel-title">${t("Devil's Offerings")}</div>
          <div class="elite-chance-label ${bibleBoosts ? "elite-chance-boosted" : ""}" ${bibleBoosts ? `title="${bibleBoosts}"` : ""}>${t("{chance}% ELITE", { chance: eliteChance })}</div>
        </div>
        <div class="reroll-control">
          <button class="small-button reroll-button ${satanRerollTollActive() ? "satan-toll" : ""}" id="rerollShop" ${locked || actionsLocked ? "disabled" : ""} ${satanRerollTollActive() ? `title="${t("Satan's toll: this reroll takes all your SIN")}"` : ""}>${t("Reroll")} <span class="reroll-cost">${!satanRerollTollActive() && freeRerollsLeft() > 0 ? t("Free x{count}", { count: freeRerollsLeft() }) : `${currentRerollCost()}${SIN_MARK}`}</span></button>
        </div>
      </div>
      <div class="shop-slots">
        ${locked ? `<div class="shop-lock-message"><img class="shop-lock-sigil" src="assets/seals/satan/lucifer-wide.png" alt="" /><span>${t("Satan has sealed Devil's Offerings.")}</span></div>` : state.shop.map((slot, index) => renderShopSlot(slot, index)).join("")}
      </div>
    </section>
  `;
}

function renderShopSlot(slot, index) {
  if (!slot || slot.sold || (slot.item?.type === "passive" && REMOVED_PASSIVE_IDS.has(slot.item.id))) {
    return `<div class="item-card"><div class="empty-state">${t("Sold out until reroll")}</div></div>`;
  }

  const item = slot.item;
  const cost = shopPrice(item);
  const passiveCopies = item.type === "passive" ? directPassiveStack(item.id) : 0;
  const ownedSelfStackingSeal = item.type === "passive" && isNonUpgradableSeal(item.id) && passiveCopies > 0;
  const full =
    item.type === "passive"
      ? passiveCopies === 0 && !hasSealSlotRoomFor(item)
      : state.player.actives.length >= activeInventoryLimit();
  const disabled = arcadeActionLocked() || shopDisabledBySatan() || !canSpendCredits(cost) || full || ownedSelfStackingSeal ? "disabled" : "";
  // the demon bound in the Ars Goetia gives its SEAL away (not its ELITE upgrades)
  const free = isFreeBoundSealOffer(item) && cost <= 0;
  const priceText = free ? "free" : `${cost}${SIN_MARK}`;
  // no free SEAL slot / a full ARTIFACT bag shows the price struck through, like an unaffordable offer
  const buttonText = ownedSelfStackingSeal ? t("Owned") : passiveCopies ? t("Upgrade {price}", { price: priceText }) : free ? t("Take free") : t("Buy {price}", { price: priceText });
  const previewItem = ownedSelfStackingSeal ? passiveEntry(item.id) || item : passiveCopies ? { ...item, stack: passiveCopies + 1 } : item;
  const displayName = passiveCopies ? passiveDisplayName(previewItem) : item.name;
  // an ELITE upgrade offer shows what the SEAL becomes once bought (the next ELITE level's text), not its first level again
  const description =
    item.type === "passive" ? descriptionWithoutElite(itemDescription(passiveCopies ? previewItem : { ...item, stack: 1 })) : itemDescription(previewItem);
  const itemImage =
    item.type === "passive" ? renderSealSigil(previewItem, "shop-seal-sigil") : renderArtifactIcon(previewItem, "shop-artifact-icon");
  const imageClass = itemImage ? `has-item-icon ${item.type === "passive" ? "has-seal-sigil" : "has-artifact-icon"}` : "";
  const kindLabel =
    t(item.type === "passive" ? (SATAN_SEAL_IDS.has(item.id) ? "SATAN SEAL" : isTrinitySeal(item) ? "TRINITY SEAL" : free ? "BOUND SEAL" : "SEAL") : "ARTIFACT");

  return `
    <article class="item-card ${item.type} ${imageClass} ${passiveCopies && !ownedSelfStackingSeal ? "elite-offer" : ""} ${SATAN_SEAL_IDS.has(item.id) ? "satan-offer" : ""} ${free ? "bound-offer" : ""}" data-tooltip="${escapeAttr(description)}">
      ${itemImage}
      <div class="item-top">
        <div>
          <div class="item-name">${escapeHtml(t(displayName))}</div>
        </div>
        <span class="item-kind">${kindLabel}</span>
      </div>
      <div class="item-actions one">
        <button class="small-button shop-buy-button" data-buy="${index}" ${disabled}>${buttonText}</button>
      </div>
    </article>
  `;
}

function renderActives() {
  normalizeActiveCarouselIndex();
  const round = state.roundState;
  const usesLine =
    state.stage === "active" && round
      ? `<div class="artifact-uses-line">${t("{used}/{limit} used this round", { used: Math.max(0, round.activeUses || 0), limit: activeUseLimit() })}</div>`
      : "";
  const count = state.player.actives.length;
  const limit = activeInventoryLimit();
  const subtitle = count >= limit ? `${count}/${limit} FULL` : `${count}/${limit}`;
  const readyClass = state.player.actives.some((item, index) => canUseActive(index)) && !state.pendingActive ? "artifact-panel-ready" : "";
  const activeCards = count
    ? state.player.actives.map((item, index) => renderActiveItem(item, index)).join("")
    : `<div class="empty-state">${t("No ARTIFACTS")}</div>`;

  return `
    <section class="panel active-panel ${readyClass}" aria-label="${t("ARTIFACTS")}">
      <div class="panel-header">
        <div>
          <div class="panel-title">${t("ARTIFACTS")}</div>
          <div class="panel-subtitle">${subtitle}</div>
        </div>
        ${usesLine}
      </div>
      <div class="active-list scroll-active-list">${activeCards}</div>
    </section>
  `;
}

function artifactStateClass(index, actionLocked) {
  if (canUseActive(index) && !actionLocked) return "artifact-ready";
  if (state.stage === "active" && state.roundState && !state.roundState.penaltiesApplied) return "artifact-spent";
  return "artifact-waiting";
}

// desktop: the ARTIFACT you are using shows its target prompt and a Cancel button on its own card, so the
// prompt no longer covers the guess area (phone web closes the ARTIFACTS drawer and the phone app has its own panel)
function pendingArtifactOnCard() {
  const pending = state.pendingActive;
  if (!pending?.uid || isNativeArcadeApp() || isMobileArcadeView()) return false;
  return state.player.actives.some((item) => item.uid === pending.uid);
}

function renderActiveItem(item, index) {
  const actionLocked = Boolean(state.pendingActive);
  const pendingHere = actionLocked && pendingArtifactOnCard() && item.uid === state.pendingActive.uid;
  const useDisabled = canUseActive(index) && !actionLocked ? "" : "disabled";
  const sellDisabled = actionLocked || arcadeActionLocked() ? "disabled" : "";
  const sale = activeSellValue(item);
  const description = itemDescription(item);
  const itemImage = renderArtifactIcon(item, "inventory-artifact-icon");
  const memoryLine =
    item.id === "a18" ? `<div class="artifact-memory-line">Last: ${escapeHtml(lastUsedArtifactName())}</div>` : "";
  return `
    <article class="item-card active ${itemImage ? "has-item-icon has-artifact-icon" : ""} ${pendingHere ? "artifact-pending" : artifactStateClass(index, actionLocked)}" data-artifact-name="${escapeAttr(item.name)}" data-tooltip="${escapeAttr(description)}">
      ${itemImage}
      <div class="item-top">
        <div>
          <div class="item-name">${escapeHtml(t(item.name))}</div>
          ${memoryLine}
          ${pendingHere ? "" : `<div class="price">${t("Sell")} ${sale}${SIN_MARK}</div>`}
        </div>
        <span class="item-kind">${t("ARTIFACT")}</span>
      </div>
      ${pendingHere ? `<div class="artifact-pending-text">${escapeHtml(normalizeGameText(renderPendingText().replace(`${item.name}: `, "").replace(/^./, (c) => c.toUpperCase())))}</div>` : ""}
      <div class="item-actions">
        ${
          pendingHere
            ? `<button class="small-button artifact-cancel-button" data-cancel-pending>${t("Cancel")}</button>`
            : `<button class="small-button" data-use-active="${index}" ${useDisabled}>${t("Use")}</button>
        <button class="small-button sell-button" data-sell-active="${index}" ${sellDisabled}>${t("Sell")}</button>`
        }
      </div>
    </article>
  `;
}

function renderPassives() {
  pruneRemovedPassives();
  const slots = [];
  const limit = passiveLimit();
  let occupiedSlots = 0;
  if (state.mode === "arcade") {
    trackEquippedSeals(state.player.passives.filter((item) => item && !REMOVED_PASSIVE_IDS.has(item.id)).map((item) => item.id));
  }
  state.player.passives.forEach((item, index) => {
    if (!item || REMOVED_PASSIVE_IDS.has(item.id) || occupiedSlots >= limit) return;
    // the Trinity SEALS share one slot, drawn at the first one owned
    const trinityHost = isTrinitySeal(item) ? trinityHostSeal() : null;
    if (trinityHost && trinityHost !== item) return;
    const pieces = trinityHost ? ownedTrinitySeals() : [item];
    const pieceIds = pieces.map((piece) => piece.id);
    const slotCost = sealSlotCost(item);
    occupiedSlots += slotCost;
    const sale = pieces.reduce((sum, piece) => sum + Math.floor((piece.price * (piece.stack || 1)) / 2) + (piece.saleBonus || 0), 0);
    const displayName = trinityHost ? trinitySlotName(pieces) : passiveDisplayName(item);
    const tooltip = trinityHost
      ? renderTrinityTooltipHtml(pieces, sale)
      : renderSealTooltipHtml(item, displayName, itemDescription(item), sealSuppressionNotice(item.id), sale);
    const revealStep = currentRoundRevealStep();
    const revealClass =
      pieceIds.includes(revealStep?.id) ? (roundRevealEffectActive() ? "round-reveal-effect" : `round-reveal-active ${sealTriggerClass(revealStep.id)}`) : "";
    // a SEAL lights up only once its trigger has been shown, which is after READY
    // (or in the reveal-time Dev SEAL animation); after READY anything new lights up straight away
    // during the animation a SEAL stays lit once its step has played (or it cast in an earlier pass)
    const round = state.roundState;
    const castSealIds = roundRevealCastSealIds();
    const triggeredClass = roundRevealAnimationActive()
      ? pieceIds.includes(revealStep?.id) || pieceIds.some((id) => castSealIds.has(id))
        ? "triggered"
        : ""
      : pieceIds.some((id) => round?.triggeredPassiveIds?.has(id) && (round?.penaltiesApplied || round?.animatedPassiveIds?.has(id)))
        ? "triggered"
        : "";
    const suppressedClass = pieceIds.every((id) => isSealSuppressed(id)) ? "suppressed" : "";
    const counterBadge = item.id === "p39" ? `<div class="passive-counter">${t("Stacks")} ${item.counter || 0}</div>` : "";
    const sealImage = trinityHost
      ? renderTrinitySlotSigil(pieceIds, "equipped-seal-sigil") +
        (revealClass ? renderTrinitySlotSigil(pieceIds, "equipped-seal-sigil seal-fill-sigil") : "")
      : renderSealSigil(item, "equipped-seal-sigil") +
        (revealClass ? renderSealSigil(item, "equipped-seal-sigil seal-fill-sigil") : "");
    const sellDisabled = arcadeActionLocked() ? "disabled" : "";
    const wideClass = slotCost > 1 ? "wide-seal-slot" : "";
    const trinityClass = trinityHost ? `trinity-seal-slot trinity-count-${pieces.length}` : "";
    const summon = trinityHost ? trinitySummonAttrs(pieceIds) : sealSummonAttrs(item.id);
    slots.push(`
      <article class="passive-slot ${wideClass} ${trinityClass} ${triggeredClass} ${revealClass} ${suppressedClass} ${summon.className}"${summon.style} data-seal-ids="${pieceIds.join(" ")}" data-tooltip-html="${escapeAttr(tooltip)}">
        ${sealImage}
        ${counterBadge}
        <button class="small-button sell-button seal-sell-button" data-sell-passive="${index}" aria-label="Sell ${escapeAttr(displayName)}" ${sellDisabled}>${t("Sell")}</button>
      </article>
    `);
  });
  const emptyCount = Math.max(0, limit - occupiedSlots);
  for (let index = 0; index < emptyCount; index += 1) {
    slots.push(`
      <div class="passive-slot empty" data-tooltip="${t("Empty SEAL slot")}" aria-label="${t("Empty SEAL slot")}">
        <img class="empty-seal-slot-image" src="assets/ui/empty-seal-slot-x.png" alt="" />
      </div>
    `);
  }

  return `<footer class="passive-bar" aria-label="${t("SEALS")}">${slots.join("")}</footer>`;
}

function renderOverlay() {
  if (roundRevealAnimationActive()) return `<div class="overlay"></div>`;
  // a new run, or Inspect after the card: the last breath is over
  if (lastBreath && (!state.gameOver || state.inspectingGameOver)) clearLastBreath();
  // the death round's animations are over: the last breath starts, and the card waits for it
  if (lastBreathDue && state.gameOver && !state.inspectingGameOver) {
    lastBreathDue = false;
    startLastBreath();
  }
  if (lastBreathHoldsCard()) return `<div class="overlay"></div>`;
  if (!state.gameOver || state.inspectingGameOver) return `<div class="overlay"></div>`;
  const stats = ensureRunStats();
  // the SEAL that dealt the most damage over the whole run (state.sealStats, as the Records' "Most damage by one SEAL")
  const runSeal = bestOverallSealDamageEntry();
  const bestSeal = runSeal.value > 0 ? `${t(runSeal.name)} (${formatNumber(runSeal.value)})` : t("None");
  const statRow = (label, value) => `<div class="end-stat"><span>${escapeHtml(t(label))}</span><strong>${escapeHtml(String(value))}</strong></div>`;
  return `
    <div class="overlay visible game-over-overlay">
      <img class="end-figure end-figure-left end-figure-satan" src="${FINAL_BOSS_SATAN_SRC}" alt="" />
      <img class="end-figure end-figure-right end-figure-jesus" src="${FINAL_BOSS_JESUS_SRC}" alt="" />
      <section class="end-card game-over-card">
        <h1 class="end-title">${t("Game Over")}</h1>
        <p class="end-copy">${t("Welcome to Hell...")}</p>
        <div class="end-body">
        <div class="end-stats">
          <div class="end-stat end-stat-guess"><span>${t("Guess quality")}</span><strong>${escapeHtml(String(runFirstGuessQuality() ?? "--"))}</strong></div>
          <div class="end-stat end-stat-guess"><span>${t("Submit quality")}</span><strong>${escapeHtml(String(runGuessQuality() ?? "--"))}</strong></div>
          ${statRow("Round", state.round)}
          ${statRow("KOs", formatNumber(state.eliminations))}
          ${statRow("Bosses", formatNumber(state.bossKills))}
          ${statRow("Massacres", formatNumber(stats.pentakills || 0))}
          ${statRow("Damage dealt", formatNumber(stats.overallDamage || 0))}
          ${statRow("Best round damage", formatNumber(stats.singleRoundDamage || 0))}
          <div class="end-stat end-stat-wide"><span>${t("Strongest SEAL")}</span><strong>${escapeHtml(bestSeal)}</strong></div>
          ${state.collectionRun?.karma > 0 ? `<div class="end-stat end-stat-wide end-stat-karma"><span>${t(state.collectionRun?.honorableDeath ? "Karma earned · Honorable Death" : "Karma earned")}</span><strong>+${escapeHtml(String(state.collectionRun.karma))}${KARMA_MARK}</strong></div>` : ""}
          ${state.pact?.outcome === "signed" ? `<div class="end-stat end-stat-wide end-stat-pact"><span>${t("Pact signed")}</span><strong>${escapeHtml(t(state.pact.request || "Yes"))}</strong></div>` : ""}
        </div>
        ${renderNewRecordsHtml()}
        </div>
        <div class="end-actions">
          <button class="primary-button" id="inspectGame">${t("Inspect")}</button>
          <button class="primary-button end-menu" id="gameOverMenu" data-nav-back>${t("Main Menu")}</button>
          <button class="primary-button end-restart" id="restartGame" data-nav-enter>${t("Restart")}</button>
        </div>
      </section>
    </div>
  `;
}

// records this run broke, under the run's stats on the death card
function renderNewRecordsHtml() {
  const broken = newRecordsThisRun();
  if (!broken.length) return "";
  const rows = broken
    .map((record) => {
      const name = record.name ? ` <em>${escapeHtml(t(record.name))}</em>` : "";
      return `<div class="new-record-row"><span>${escapeHtml(t(record.label))}${name}</span><strong>${escapeHtml(record.text)}</strong><small>${escapeHtml(t("previous: {value}", { value: record.previousText }))}</small></div>`;
    })
    .join("");
  return `
    <div class="new-records">
      <div class="new-records-title">${t(broken.length > 1 ? "New records" : "New record")}</div>
      <div class="new-records-list">${rows}</div>
    </div>
  `;
}

// PENTAKILL is now a full-screen moment (see startMoment in watchMoments)
function renderPentakillPopup() {
  return "";
}

function showMainMenu(screen = "main") {
  saveArcadeRun();
  pvpClearAutoTimer();
  pvpStopHostPolling();
  pvpStopClockTicker();
  clearNativeArcadeResumeOnForeground();
  state.mode = "menu";
  state.menuScreen = screen;
  state.pendingRunDeleteSlotId = null;
  state.pauseOpen = false;
  state.mobileOfferingsOpen = false;
  render();
}

function requestRunRemoval(slotId) {
  state.pendingRunDeleteSlotId = slotId || null;
  render();
}

function cancelRunRemoval() {
  state.pendingRunDeleteSlotId = null;
  render();
}

function confirmRunRemoval(slotId) {
  removeArcadeRunSlot(slotId);
  if (state.currentRunSlotId === slotId) state.currentRunSlotId = null;
  state.pendingRunDeleteSlotId = null;
  render();
}

// the Android app closes itself on Quit (DearthAppPlugin in android/.../MainActivity); elsewhere Quit shows
// "Close the tab" (a browser page cannot close itself). The iPhone app has no Quit.
function quitNativeApp() {
  if (!NATIVE_ARCADE_APP || NATIVE_IOS_APP || typeof window.Capacitor?.nativePromise !== "function") return false;
  window.Capacitor.nativePromise("DearthApp", "exitApp", {}).catch(() => {});
  return true;
}

function handleMenuAction(action) {
  resumeSoundtrack();
  if (String(action).startsWith("records-tab:")) {
    state.recordsTab = String(action).slice("records-tab:".length);
    render();
    return;
  }
  // leaving the Records screen: its NEW marks are seen
  if (state.menuScreen === "records" && action !== "records") recordsMarkSeen();
  if (action === "play") {
    // on the phone app there is no PvP, so Play skips the Arcade / PvP choice
    state.menuScreen = isNativeArcadeApp() ? "arcade-options" : "play";
    state.pendingRunDeleteSlotId = null;
    render();
    return;
  }
  if (action === "collection") {
    // the same way in as clicking Satan: his eyes flare and the collection surfaces from the red bloom
    if (menuFigureTrigger.busy || collectionOpen()) return;
    if (document.querySelector(".menu-fig-satan")) triggerMenuSatan();
    else openCollectionFromMenu();
    return;
  }
  if (action === "gifts") {
    // the same way in as clicking Jesus: his eye flashes and the Gifts open
    if (menuFigureTrigger.busy || giftsOpen()) return;
    if (document.querySelector(".menu-fig-jesus")) triggerMenuJesus();
    else openGiftsFromMenu();
    return;
  }
  if (action === "options") {
    state.menuScreen = "options";
    render();
    return;
  }
  if (action === "sound-options") {
    state.menuScreen = "sound";
    render();
    return;
  }
  if (action === "records") {
    state.menuScreen = "records";
    state.recordsTab = null;
    render();
    return;
  }
  if (action === "credits") {
    state.menuScreen = "credits";
    render();
    return;
  }
  if (action === "back") {
    state.menuScreen = "main";
    state.pendingRunDeleteSlotId = null;
    render();
    return;
  }
  if (action === "arcade") {
    state.menuScreen = "arcade-options";
    state.pendingRunDeleteSlotId = null;
    render();
    return;
  }
  if (action === "load-run") {
    state.menuScreen = "arcade-runs";
    state.pendingRunDeleteSlotId = null;
    render();
    return;
  }
  if (action === "continue-arcade") {
    if (loadArcadeRun()) {
      resumeSoundtrack();
      render();
    } else {
      startGame();
    }
    return;
  }
  if (action === "pvp") {
    requestPvpMode();
    return;
  }
  if (action === "quit") {
    if (quitNativeApp()) return;
    state.menuScreen = "quit";
    render();
    window.close();
  }
}

function updateSettingChoice(key, step) {
  const choice = SETTING_CHOICES[key];
  if (!choice) return;
  const values = choice.values();
  const index = values.indexOf(choice.get());
  const next = values[(Math.max(0, index) + step + values.length) % values.length];
  choice.set(next);
  if (key !== "fullscreen") {
    saveDisplaySettings();
    applyDisplaySettings();
  }
  render();
}

function resetSettings() {
  const prefersReducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  state.sound.masterVolume = 1;
  state.sound.musicVolume = SOUNDTRACK_VOLUME;
  state.sound.sfxVolume = 1;
  state.sound.muted = false;
  state.sound.muteInBackground = true;
  state.display.outlineBoil = prefersReducedMotion ? 0 : 2;
  state.display.animSpeed = 1;
  state.display.screenShake = prefersReducedMotion ? 0 : 2;
  state.display.flashes = 1;
  state.display.textSize = 0;
  state.display.guideText = 1;
  state.display.slotMachine = 0;
  state.display.cursor = 0;
  state.display.menuBg = 0;
  state.display.menuVignette = 1;
  state.display.menuGrain = 1;
  state.display.menuFilm = 1;
  saveSoundSettings();
  applySoundSettings();
  saveDisplaySettings();
  applyDisplaySettings();
  render();
}

function updateDisplaySetting(key, value) {
  if (!(key in state.display)) return;
  if (key === "outlineBoil") state.display.outlineBoil = clamp(Math.round(Number(value) || 0), 0, 3);
  saveDisplaySettings();
  applyDisplaySettings();
  document.querySelectorAll(`[data-display-value="${key}"]`).forEach((label) => {
    label.textContent = t(`settings.outlineBoil.${clamp(Math.round(Number(state.display.outlineBoil) || 0), 0, 3)}`);
  });
  document.querySelectorAll(`[data-display-setting="${key}"]`).forEach((control) => {
    if (Number(control.value) !== state.display.outlineBoil) control.value = String(state.display.outlineBoil);
  });
}

function updateSoundSetting(key, value, renderAfter = true) {
  if (typeof state.sound[key] === "boolean") {
    state.sound[key] = Boolean(value);
  } else if (key in state.sound) {
    state.sound[key] = clamp(Number(value) / 100, 0, 1);
  }
  saveSoundSettings();
  applySoundSettings();
  if (renderAfter) render();
}

function handlePauseAction(action) {
  if (typeof action === "string" && action.startsWith("summon:")) {
    devSummonArchangel(action.slice("summon:".length));
    return;
  }
  if (typeof action === "string" && action.startsWith("lang:")) {
    // testing: any language, finished or not (kept on this device; Settings > Display offers only the ready ones)
    setLanguage(action.slice("lang:".length));
    render();
    return;
  }
  if (action === "settings" || action === "collection") {
    state.pauseScreen = action;
    render();
    return;
  }
  if (action === "back") {
    state.pauseScreen = "main";
    render();
    return;
  }
  if (action === "unlock-all") {
    // testing only: locked SEALS can be offered for the rest of this run (nothing is saved to the collection)
    state.devUnlockAllSeals = true;
    addLog("Testing: all SEALS unlocked for this run.");
    render();
    return;
  }
  if (action === "codex-whole") {
    // testing: the Codex tab with every page (the real pages found are kept for when it is off)
    addLog(toggleDevWholeCodex() ? "Testing: the whole Faustian Codex shows in the Collection." : "Testing: the Codex shows only the pages really found.");
    render();
    return;
  }
  if (action === "unlock-deal") {
    // testing: open the DEAL without beating a BOSS; nothing happens if it's open already
    if (!unlockSatanDeal()) return;
    addLog("Testing: DEAL unlocked.");
    render();
    return;
  }
  if (action === "unlock-slot") {
    // testing: open the slot machine and the missions without a first win; nothing happens if they're open already
    if (!unlockSlotMachine()) return;
    addLog("Testing: slot machine and Satan's bets unlocked.");
    render();
    return;
  }
  if (action === "dev") {
    state.pauseDevOpen = !state.pauseDevOpen;
    render();
    return;
  }
  if (action === "resume") {
    state.pauseOpen = false;
    state.pauseScreen = "main";
    if (state.mode === "pvp") pvpSetHostPaused(false);
    render();
    return;
  }
  if (action === "restart") {
    // in PvP: the same table starts a new game (the phones stay)
    if (state.mode === "pvp") pvpRematch();
    else startGame();
    return;
  }
  if (action === "pvp") {
    requestPvpMode();
    return;
  }
  if (action === "arcade") {
    switchToArcadeMode();
    return;
  }
  if (action === "menu") {
    showMainMenu();
  }
}

/* ---------- Animated main menu: rotating background + glitching title ---------- */
// Layout is in artwork pixels (1672x941), scaled like background-size: cover.
const MENU_ART_W = 1672;
const MENU_ART_H = 941;
// the turning background (owner, Dec 13 2026): the old menu-bg-spin.jpg without its Latin phrases, the holes
// filled from the picture itself, in blood red for good ("Αιμάτινη ανάσα" on the "DEARTH — νέο περιστρεφόμενο
// φόντο" page, without the breathing), one turn in 600 s (240 s until Dec 10 2026, 480 s on Dec 13 before "a bit slower")
const MENU_BG_PIVOT = { x: 837, y: 312 }; // centre of the circle behind the title
const MENU_BG_COVER = 780; // radius around the pivot that the picture fully covers
const MENU_BG_SPIN_MS = 600000;
// Settings > Display > Menu background (state.display.menuBg): Red (default), Dark ("Σκοτεινό" on that page: the
// grey picture darker), Normal (the grey picture, the death card's too) and Dark red (the red one darker, Dec 13 2026)
const MENU_BG_FILES = ["menu-bg-spin-red.jpg", "menu-bg-spin-dark.jpg", "menu-bg-spin.jpg", "menu-bg-spin-darkred.jpg"];
function menuBgSrc() {
  return `assets/ui/menu/${MENU_BG_FILES[clamp(Math.round(Number(state.display.menuBg) || 0), 0, 3)]}`;
}
// the backdrop is built once and kept, so a change in Settings swaps the picture in place (the turn goes on)
function applyMenuBg() {
  if (typeof document === "undefined") return;
  const img = document.querySelector(".menu-bg-img");
  const src = menuBgSrc();
  if (img && img.getAttribute("src") !== src) img.setAttribute("src", src);
}
// node: the live backdrop (background, doorway, figures, logo). It is built once and moved into each
// re-rendered menu so clicking buttons never reloads or restarts it.
const menuBackdropState = { startedAt: 0, resizeBound: false, glitchStarted: false, node: null };
// the menu buttons are centred on this point (art pixels); the dark doorway (.menu-door, a black arch
// drawn in CSS) is then fitted around whatever the screen shows: its width follows the widest button,
// its height the number of buttons, and its visual centre sits on the buttons' centre
const MENU_DOOR_ANCHOR = { cx: 837.5, cy: 652 }; // cy 697.5 until Dec 12 2026: the DEARTH logo is shorter than the old ΝΤΕΡΘ, so the buttons came up to sit centred under it
const MENU_DOOR_FIT = { padX: 60, padY: 58, minWidth: 230, maxArch: 150, footRadius: 46 };
// the light door (09-menu-door.js) hugs the buttons closer (owner, Dec 12 2026: "a bit smaller")
const MENU_DOOR_FIT_LIGHT = { padX: 44, padY: 40, minWidth: 196, maxArch: 130, footRadius: 40 };

// visible part of the menu content in viewport px: text width for plain buttons and lines,
// the element box for framed things (save slots, the Settings card, Records)
function menuDoorContentRect(panel) {
  const root = panel.firstElementChild;
  if (!root) return null;
  const parts = root.matches(".main-menu-actions") ? [...root.children] : [root];
  const rects = parts
    .map((el) => {
      const box = el.getBoundingClientRect();
      if (!el.matches(".menu-button, .quit-copy")) return box;
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      return { left: text.left, right: text.right, top: box.top, bottom: box.bottom, width: text.width, height: box.height };
    })
    .filter((r) => r.width > 0 && r.height > 0);
  if (!rects.length) return null;
  return {
    left: Math.min(...rects.map((r) => r.left)),
    right: Math.max(...rects.map((r) => r.right)),
    top: Math.min(...rects.map((r) => r.top)),
    bottom: Math.max(...rects.map((r) => r.bottom))
  };
}

// distance from the top of the arch to its centre of mass (rounded top, small rounded foot)
function menuDoorCentroidFromTop(width, height, arch, foot) {
  let sum = 0;
  let weighted = 0;
  for (let y = 0.5; y < height; y += 1) {
    let w = width;
    if (y < arch) w = width * Math.sqrt(Math.max(0, 1 - ((arch - y) / arch) ** 2));
    else if (y > height - foot) {
      const dy = (y - (height - foot)) / foot;
      w = width - 2 * foot * (1 - Math.sqrt(Math.max(0, 1 - dy * dy)));
    }
    sum += w;
    weighted += w * y;
  }
  return sum ? weighted / sum : height / 2;
}

// ox, oy, s: the stage transform (viewport px = art px * s + offset)
function fitMenuDoor(panel, ox, oy, s) {
  applyMenuDoorMode(panel); // light door on word-button screens (09-menu-door.js)
  const door = document.querySelector(".menu-door");
  const content = panel && menuDoorContentRect(panel);
  if (!door || !content) return;
  const fit = door.classList.contains("door-light") ? MENU_DOOR_FIT_LIGHT : MENU_DOOR_FIT;
  const left = (content.left - ox) / s;
  const right = (content.right - ox) / s;
  const top = (content.top - oy) / s;
  const bottom = (content.bottom - oy) / s;
  const width = Math.max(right - left + fit.padX * 2, fit.minWidth);
  const arch = Math.min(width / 2, fit.maxArch);
  const height = bottom - top + fit.padY * 2 + arch * 0.55;
  const centreY = (top + bottom) / 2;
  const doorTop = centreY - menuDoorCentroidFromTop(width, height, arch, fit.footRadius);
  const next = {
    left: `${((left + right) / 2 - width / 2).toFixed(1)}px`,
    top: `${doorTop.toFixed(1)}px`,
    width: `${width.toFixed(1)}px`,
    height: `${height.toFixed(1)}px`,
    "--door-arch": `${arch.toFixed(1)}px`
  };
  // the backdrop node is moved into every re-rendered menu, which drops CSS transitions:
  // flush the old box first so the doorway animates between screens (the first fit just appears)
  const first = !door.classList.contains("door-fitted");
  if (!first) void getComputedStyle(door).width;
  for (const [key, value] of Object.entries(next)) door.style.setProperty(key, value);
  if (first) {
    void getComputedStyle(door).width;
    door.classList.add("door-fitted");
  }
}

function menuReducedMotion() {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// slow embers drifting up through the menu art (positions picked once, the backdrop node is reused)
function renderMenuEmbers() {
  const embers = Array.from({ length: 22 }, (_, index) => {
    const x = Math.round(80 + Math.random() * 1510);
    const size = (1.6 + Math.random() * 2.6).toFixed(1);
    const duration = (9 + Math.random() * 10).toFixed(1);
    const delay = (-Math.random() * 19).toFixed(1);
    const drift = Math.round(-60 + Math.random() * 120);
    const red = index % 4 === 0 ? " ember-red" : "";
    return `<span class="menu-ember${red}" style="left:${x}px;--ember-size:${size}px;--ember-drift:${drift}px;animation-duration:${duration}s;animation-delay:${delay}s"></span>`;
  }).join("");
  return `<div class="menu-embers">${embers}</div>`;
}

function renderMenuBackdrop() {
  return `
      <div class="menu-backdrop" aria-hidden="true">
        <svg width="0" height="0" style="position:absolute">
          <filter id="menuGlitchRed" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.86 0 0 0 0  0.1 0 0 0 0  0.12 0 0 0 0  0 0 0 1 0"/></filter>
          <filter id="menuGlitchCyan" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.91 0 0 0 0  0.89 0 0 0 0  0.84 0 0 0 0  0 0 0 0.75 0"/></filter>
        </svg>
        <div class="menu-stage">
          <div class="menu-bg-spin"><img class="menu-bg-img" src="${menuBgSrc()}" alt=""></div>
          <div class="menu-door"></div>
          <canvas class="menu-door-dust"></canvas>
          ${renderMenuFigure("jesus")}
          ${renderMenuFigure("satan")}
          <div class="menu-logo">
            <img class="logo-base" src="assets/ui/menu/menu-logo.webp" alt="">
            <img class="logo-red" src="assets/ui/menu/menu-logo.webp" alt="">
            <img class="logo-cyan" src="assets/ui/menu/menu-logo.webp" alt="">
            <img class="logo-slice" src="assets/ui/menu/menu-logo.webp" alt=""><img class="logo-slice" src="assets/ui/menu/menu-logo.webp" alt=""><img class="logo-slice" src="assets/ui/menu/menu-logo.webp" alt="">
            <img class="logo-slice" src="assets/ui/menu/menu-logo.webp" alt=""><img class="logo-slice" src="assets/ui/menu/menu-logo.webp" alt=""><img class="logo-slice" src="assets/ui/menu/menu-logo.webp" alt="">
          </div>
        </div>
        <div class="menu-vignette"></div>
        <div class="menu-grain"></div>
        <div class="menu-film"><i></i><i></i><b></b></div>
        <div class="menu-souls-count"><span></span> <b></b></div>
      </div>`;
}

function initMenuBackdrop() {
  if (!menuBackdropState.startedAt) menuBackdropState.startedAt = Date.now();
  const slot = document.querySelector(".menu-backdrop-slot");
  if (slot && menuBackdropState.node) slot.replaceWith(menuBackdropState.node);
  else menuBackdropState.node = document.querySelector(".menu-backdrop");
  // keep the rotation continuous when the menu re-renders (switching screens)
  const spinImg = document.querySelector(".menu-bg-img");
  if (spinImg) spinImg.style.animationDelay = `-${(Date.now() - menuBackdropState.startedAt) % MENU_BG_SPIN_MS}ms`;
  // CSS animations restart when the backdrop is moved into the new menu, so resume them where they were
  const crown = document.querySelector(".menu-fig .fig-crown-shimmer");
  if (crown) crown.style.animationDelay = `-${(Date.now() - menuBackdropState.startedAt) % 7500}ms`;
  layoutMenuBackdrop();
  initMenuFigures(menuReducedMotion());
  bindMenuFigureTriggers();
  if (!menuBackdropState.resizeBound) {
    menuBackdropState.resizeBound = true;
    window.addEventListener("resize", layoutMenuBackdrop);
    // button heights change once the menu font has loaded
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutMenuBackdrop);
  }
  if (!menuBackdropState.glitchStarted && !menuReducedMotion()) {
    menuBackdropState.glitchStarted = true;
    setTimeout(menuLogoGlitchBurst, 1400);
  }
}

function layoutMenuBackdrop() {
  const backdrop = document.querySelector(".menu-backdrop");
  const stage = backdrop?.querySelector(".menu-stage");
  if (!backdrop || !stage) return;
  const vw = backdrop.clientWidth || window.innerWidth;
  const vh = backdrop.clientHeight || window.innerHeight;
  const s = Math.max(vw / MENU_ART_W, vh / MENU_ART_H);
  const ox = (vw - MENU_ART_W * s) / 2;
  const oy = (vh - MENU_ART_H * s) / 2;
  stage.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
  // smallest zoom that keeps the visible screen covered at every angle of the spin
  const x0 = Math.max(0, -ox / s);
  const y0 = Math.max(0, -oy / s);
  const x1 = Math.min(MENU_ART_W, (vw - ox) / s);
  const y1 = Math.min(MENU_ART_H, (vh - oy) / s);
  let far = 0;
  for (const x of [x0, x1]) {
    for (const y of [y0, y1]) far = Math.max(far, Math.hypot(x - MENU_BG_PIVOT.x, y - MENU_BG_PIVOT.y));
  }
  const zoom = Math.max(1, (far + 2) / MENU_BG_COVER);
  const spin = stage.querySelector(".menu-bg-spin");
  if (spin) spin.style.transform = `scale(${zoom.toFixed(4)})`;
  // centre the menu buttons on the anchor point, then fit the dark doorway around them
  const panel = document.querySelector(".main-menu-panel");
  const menu = document.querySelector(".main-menu");
  if (panel && menu) {
    const anchorX = ox + MENU_DOOR_ANCHOR.cx * s;
    const anchorY = oy + MENU_DOOR_ANCHOR.cy * s;
    const h = panel.offsetHeight;
    const top = Math.max(8, Math.min(anchorY - h / 2, vh - h - 12));
    panel.classList.add("door-anchored");
    panel.style.left = `${anchorX}px`;
    panel.style.top = `${top}px`;
    fitMenuDoor(panel, ox, oy, s);
  }
}

function menuLogoGlitchBurst() {
  const logo = document.querySelector(".menu-logo");
  // a quarter as often as before (owner, Dec 13 2026: 2.6 to 7 s apart until then)
  const schedule = () => setTimeout(menuLogoGlitchBurst, 10400 + Math.random() * 17600);
  if (!logo || document.hidden) {
    schedule();
    return;
  }
  const base = logo.querySelector(".logo-base");
  const red = logo.querySelector(".logo-red");
  const cyan = logo.querySelector(".logo-cyan");
  const slices = [...logo.querySelectorAll(".logo-slice")];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const reset = () => {
    logo.style.opacity = "";
    for (const el of [base, red, cyan, ...slices]) if (el) el.style.cssText = "";
  };
  const frame = (strength) => {
    const cuts = [0, ...Array.from({ length: slices.length - 1 }, () => rnd(4, 96)).sort((a, b) => a - b), 100];
    slices.forEach((el, i) => {
      const shift = Math.random() < 0.45 ? rnd(-1, 1) * rnd(6, 34) * strength : 0;
      el.style.clipPath = `inset(${cuts[i]}% 0 ${100 - cuts[i + 1]}% 0)`;
      el.style.transform = `translateX(${shift.toFixed(1)}px)`;
      el.style.opacity = "1";
    });
    base.style.opacity = "0";
    const dx = rnd(3, 11) * strength;
    const dy = rnd(-2, 2) * strength;
    red.style.opacity = String(rnd(0.45, 0.85));
    red.style.transform = `translate(${-dx}px, ${dy}px)`;
    cyan.style.opacity = String(rnd(0.45, 0.85));
    cyan.style.transform = `translate(${dx}px, ${-dy}px)`;
    logo.style.opacity = Math.random() < 0.15 ? String(rnd(0.35, 0.7)) : "";
  };
  const strength = Math.random() < 0.25 ? 1.6 : 1;
  const frames = Math.round(rnd(4, 9) * strength);
  if (typeof playGameSfx === "function") playGameSfx("menuGlitch");
  let n = 0;
  const step = () => {
    if (!logo.isConnected) {
      schedule();
      return;
    }
    if (n++ < frames) {
      if (Math.random() < 0.2) reset();
      else frame(strength);
      setTimeout(step, rnd(35, 85));
    } else {
      reset();
      schedule();
    }
  };
  step();
}

/* ---------- Menu figures: cloth drift, tail, claw, crown, hover (all slow and subtle) ---------- */
// Coordinates in each figure's padded frame (pixels of its base image).
const MENU_FIGURES = {
  jesus: {
    side: "left",
    // the artist's ink Jesus (Nov 2026): one drawing, no cut-out head and no cloth drift. head is only the box his
    // glowing eye sits in (jesus-eyes.webp, same size), eyesMid the point of the eye; crown is the shimmer layer
    stage: { left: 80, top: 150, width: 452, srcW: 704 },
    files: ["base"],
    meta: {"W": 728, "H": 1560, "pad": 12, "head": {"x": 554, "y": 143, "w": 30, "h": 22}, "head_pivot": [546, 168], "eyesMid": [16, 10], "crown": {"x": 360, "y": 8, "w": 368, "h": 122}},
    leanDeg: 0.4,
    feet: [300, 1520],
    clothAmp: 1.3,
  },
  satan: {
    side: "right",
    // the artist's ink Satan (Nov 2026): one full-resolution drawing, no cut-out parts and no cloth drift.
    // head is only the box his glowing eyes sit in (satan-eyes.webp, same size), eyesMid the point between them
    stage: { left: 1063, top: 200, width: 640, srcW: 2098 },
    files: ["base"],
    meta: {"W": 2146, "H": 3122, "pad": 24, "head": {"x": 596, "y": 449, "w": 181, "h": 120}, "head_pivot": [665, 506], "eyesMid": [95, 70]},
    leanDeg: -0.4,
    feet: [1076, 3048],
    clothAmp: 1.1,
  },
};

function menuFigureSrc(name, file) {
  return `assets/ui/menu/${name}-${file}${file === "cloth" ? ".png" : ".webp"}`;
}

function renderMenuFigure(name) {
  const f = MENU_FIGURES[name];
  const m = f.meta;
  const P = m.pad;
  const k = f.stage.width / f.stage.srcW;
  const part = (key, cls = key) => m[key]
    ? `<img class="fig-part fig-${cls}" src="${menuFigureSrc(name, key)}" alt="" style="left:${m[key].x}px;top:${m[key].y}px;width:${m[key].w}px;height:${m[key].h}px">`
    : "";
  const origin = (p) => `transform-origin:${p[0] + P}px ${p[1] + P}px`;
  const tail = m.tailA ? `
      <div class="fig-group fig-tailA-group" style="${origin(m.tailA_pivot)}">
        ${part("tailA")}
        <div class="fig-group fig-tailB-group" style="${origin(m.tailB_pivot)}">${part("tailB")}</div>
      </div>` : "";
  const claw = m.claw ? `<div class="fig-group fig-claw-group" style="${origin(m.claw_pivot)}">${part("claw")}</div>` : "";
  const crown = m.crown ? part("crown", "crown-shimmer") : "";
  // eyes that light up while the pointer is on the figure (Jesus yellow, Satan red; see bindMenuFigureTriggers)
  const eyeBox = `left:${m.head.x}px;top:${m.head.y}px;width:${m.head.w}px;height:${m.head.h}px`;
  // Satan's eyes also get a soft bloom layer that breathes while they glow
  const eyes = `<img class="fig-part fig-eyes" src="assets/ui/menu/${name}-eyes.webp" alt="" style="${eyeBox}">` +
    (name === "satan" ? `<img class="fig-part fig-eyes-bloom" src="assets/ui/menu/${name}-eyes.webp" alt="" style="${eyeBox}">` : "");
  return `
    <div class="menu-fig menu-fig-${name}" data-fig="${name}"
         style="left:${f.stage.left - P * k}px;top:${f.stage.top - P * k}px;width:${m.W}px;height:${m.H}px;transform:scale(${k})">
      <div class="fig-lean" style="transform-origin:${f.feet[0] + P}px ${f.feet[1] + P}px">
        <div class="fig-live">
          <img class="fig-base-img" src="${menuFigureSrc(name, "base")}" alt="">
          ${f.files.includes("cloth") ? `<canvas class="fig-cloth" width="${m.W}" height="${m.H}"></canvas>` : ""}
          ${tail}
          ${claw}
          <div class="fig-group fig-head-group" style="${origin(m.head_pivot)}">
            ${f.files.includes("head") ? part("head") : ""}
            ${eyes}
            ${crown}
          </div>
        </div>
      </div>
    </div>`;
}

/* ---- runtime ---- */
const menuFigState = { started: false, rigs: {}, raf: 0, last: 0, hoverBound: false };
const figRnd = (a, b) => a + Math.random() * (b - a);
const figEase = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

function initMenuFigures(reduceMotion) {
  for (const name of Object.keys(MENU_FIGURES)) {
    const el = document.querySelector(`.menu-fig-${name}`);
    if (!el) continue;
    const prev = menuFigState.rigs[name];
    if (prev && prev.el === el) continue; // same live figure moved into the new menu: keep it as is
    // free the WebGL context of the figure from the previous render
    if (prev && prev.gl && prev.el !== el) {
      const lose = prev.gl.gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
    }
    const rig = {
      name, el, cfg: MENU_FIGURES[name],
      lean: el.querySelector(".fig-lean"),
      live: el.querySelector(".fig-live"),
      head: el.querySelector(".fig-head-group"),
      claw: el.querySelector(".fig-claw-group"),
      tailA: el.querySelector(".fig-tailA-group"),
      tailB: el.querySelector(".fig-tailB-group"),
      // keep timers/state across menu re-renders
      flick: prev ? prev.flick : { start: -1 },
      curl: prev ? prev.curl : { start: -1 },
    };
    rig.gl = reduceMotion || !rig.cfg.files.includes("cloth") ? null : setupClothGL(rig);
    if (!rig.gl) el.querySelector(".fig-cloth")?.style.setProperty("display", "none");
    else el.querySelector(".fig-base-img").style.visibility = "hidden";
    menuFigState.rigs[name] = rig;
  }
  bindMenuFigureHover();
  if (reduceMotion) return;
  if (!menuFigState.raf) menuFigState.raf = requestAnimationFrame(menuFigureFrame);
  if (menuFigState.started) return;
  menuFigState.started = true;
  scheduleFig("flick", () => { menuFigState.rigs.satan && (menuFigState.rigs.satan.flick.start = performance.now() / 1000); }, 14000, 26000);
  scheduleFig("curl", () => { menuFigState.rigs.satan && (menuFigState.rigs.satan.curl.start = performance.now() / 1000); }, 11000, 20000);
}

function scheduleFig(kind, fn, min, max) {
  const loop = () => {
    if (!document.hidden && document.querySelector(".menu-fig")) fn();
    setTimeout(loop, figRnd(min, max));
  };
  setTimeout(loop, figRnd(min * 0.4, max * 0.6));
}

function menuFigureFrame(now) {
  const t = now / 1000;
  let any = false;
  for (const rig of Object.values(menuFigState.rigs)) {
    if (!rig.el.isConnected) continue;
    any = true;
    if (rig.gl) drawCloth(rig, t);
    if (rig.tailA) {
      const fp = t - rig.flick.start;
      const flick = rig.flick.start > 0 && fp < 5 ? Math.sin(fp * 2.6) * Math.exp(-fp * 0.9) * 6 : 0;
      rig.tailA.style.transform = `rotate(${(1.1 * Math.sin(t * 0.3) + flick * 0.25).toFixed(2)}deg)`;
      rig.tailB.style.transform = `rotate(${(2.4 * Math.sin(t * 0.3 - 1.1) + flick).toFixed(2)}deg)`;
    }
    if (rig.claw) {
      const cp = t - rig.curl.start;
      let c = 0;
      if (rig.curl.start > 0 && cp < 7.5) c = cp < 2.2 ? figEase(cp / 2.2) : cp < 3.6 ? 1 : 1 - figEase((cp - 3.6) / 3.9);
      const idle = Math.sin(t * 0.45) * 0.35;
      rig.claw.style.transform = `rotate(${(-3 * c + idle).toFixed(2)}deg) scale(${(1 - 0.015 * c).toFixed(3)}, ${(1 - 0.025 * c).toFixed(3)})`;
    }
  }
  // stop animating once the menu is gone; initMenuFigures restarts it
  menuFigState.raf = any ? requestAnimationFrame(menuFigureFrame) : 0;
}


function bindMenuFigureHover() {
  if (menuFigState.hoverBound) return;
  menuFigState.hoverBound = true;
  const set = (btn) => {
    const action = btn ? (btn.dataset.menuAction || btn.dataset.go || "") : "";
    for (const rig of Object.values(menuFigState.rigs)) {
      if (!rig.el.isConnected) continue;
      rig.el.classList.toggle("leaning", !!btn);
      rig.el.classList.toggle("favored", (rig.name === "jesus" && action === "play") || (rig.name === "satan" && action === "quit"));
    }
  };
  document.addEventListener("pointerover", (e) => {
    const btn = e.target.closest && e.target.closest(".main-menu .menu-button");
    set(btn);
  });
  document.addEventListener("focusin", (e) => {
    const btn = e.target.closest && e.target.closest(".main-menu .menu-button");
    set(btn);
  });
}

/* ---- cloth & hair drift (WebGL displacement, weighted so face/hands/feet never move) ---- */
function setupClothGL(rig) {
  const canvas = rig.el.querySelector(".fig-cloth");
  let gl;
  try { gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false }); } catch (e) { gl = null; }
  if (!gl) return null;
  const vs = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x*0.5+0.5, 0.5-p.y*0.5); gl_Position = vec4(p,0.,1.); }`;
  const fs = `precision mediump float; varying vec2 uv; uniform sampler2D tex; uniform sampler2D wt; uniform vec2 size; uniform float t; uniform float amp;
    void main(){
      vec2 px = uv * size;
      float w = texture2D(wt, uv).r;
      float sway = sin(px.y * 0.035 + t * 1.5 + sin(px.x * 0.012 + t * 0.4) * 1.5);
      float flutter = sin(px.y * 0.11 - t * 3.1 + px.x * 0.02) * 0.35;
      vec2 off = w * vec2((sway + flutter) * amp, sin(px.x * 0.05 + t * 1.2) * amp * 0.35);
      gl_FragColor = texture2D(tex, (px + off) / size);
    }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const state = { gl, prog, ready: 0, uT: gl.getUniformLocation(prog, "t"), amp: rig.cfg.clothAmp };
  gl.uniform2f(gl.getUniformLocation(prog, "size"), canvas.width, canvas.height);
  gl.uniform1f(gl.getUniformLocation(prog, "amp"), rig.cfg.clothAmp);
  const load = (file, unit, uniform) => {
    const img = new Image();
    img.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      } catch (err) {
        // e.g. game opened straight from disk (file://): fall back to the still drawing
        state.failed = true;
        canvas.style.display = "none";
        const still = rig.el.querySelector(".fig-base-img");
        if (still) still.style.visibility = "";
        return;
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.useProgram(prog); gl.uniform1i(gl.getUniformLocation(prog, uniform), unit);
      state.ready++;
    };
    img.src = menuFigureSrc(rig.name, file);
  };
  load("base", 0, "tex");
  load("cloth", 1, "wt");
  return state;
}

function drawCloth(rig, t) {
  const s = rig.gl;
  if (s.failed || s.ready < 2) return;
  const gl = s.gl;
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform1f(s.uT, (t + (rig.name === "satan" ? 17.3 : 0)) * 0.4);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
