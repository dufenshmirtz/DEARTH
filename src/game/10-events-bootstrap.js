function bindPvpEvents() {
  if (state.mode !== "pvp" || !state.pvp) return;

  const start = document.querySelector("#pvpReadyLobby");
  if (start) bindOn(start, "click", pvpFillBotsAndStart);

  const addSlot = document.querySelector("#pvpAddSlot");
  if (addSlot) bindOn(addSlot, "click", pvpAddEmptySlot);

  const removeSlot = document.querySelector("#pvpRemoveSlot");
  if (removeSlot) bindOn(removeSlot, "click", pvpRemoveEmptySlot);

  document.querySelectorAll("[data-pvp-remove-slot]").forEach((button) => {
    bindOn(button, "click", () => pvpRemoveLobbySlot(Number(button.dataset.pvpRemoveSlot)));
  });

  const nextRound = document.querySelector("#pvpNextRound");
  if (nextRound) bindOn(nextRound, "click", pvpNextRound);

  // Play Again keeps the table and the wins; New Table starts the session over
  const rematch = document.querySelector("#pvpRematch");
  if (rematch) bindOn(rematch, "click", pvpRematch);
  const newTable = document.querySelector("#pvpNewTable");
  if (newTable) bindOn(newTable, "click", restartPvpMode);

  const timer = document.querySelector("#pvpTimer");
  if (timer) bindOn(timer, "click", pvpCycleTimer);

  document.querySelectorAll("[data-pvp-rules]").forEach((button) => {
    bindOn(button, "click", () => {
      state.pvp.rulesOpen = button.dataset.pvpRules === "open";
      render();
    });
  });
}

// Pause > DEV SEAL search: suggestions update in place while typing (no full render, so the box keeps focus).
// The list floats over the menu like a search engine's, so the box never moves while typing.
function refreshDevSealSuggestions() {
  const list = document.querySelector("#devSealSuggestions");
  const input = document.querySelector("#devSealSearch");
  if (!list) return;
  list.innerHTML = renderDevSealSuggestions(state.devSealQuery || "");
  list.querySelectorAll("[data-dev-seal-pick]").forEach((button) => {
    // keep the focus in the search box while picking
    bindOn(button, "mousedown", (event) => event.preventDefault());
    bindOn(button, "click", () => pickDevSealSuggestion(button.dataset.devSealPick));
  });
  const open = Boolean(input) && document.activeElement === input && !state.devSealListClosed && list.children.length > 0;
  list.classList.toggle("open", open);
  if (open) placeDevSealSuggestions(input, list);
}

// opens below the box when it fits, otherwise on the side with more room, never past the screen
function placeDevSealSuggestions(input, list) {
  const row = input.closest(".dev-seal-search-row") || input;
  const rect = row.getBoundingClientRect();
  const viewport = window.visualViewport;
  const top = viewport ? viewport.offsetTop : 0;
  const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
  const below = bottom - rect.bottom - 12;
  const above = rect.top - top - 12;
  list.style.maxHeight = "none";
  const needed = list.scrollHeight + 2;
  const up = needed > below && above > below;
  list.classList.toggle("above", up);
  list.style.maxHeight = `${Math.max(64, Math.floor(up ? above : below))}px`;
  list.querySelector(".highlighted")?.scrollIntoView({ block: "nearest" });
}

function setDevSealListClosed(closed) {
  state.devSealListClosed = closed;
  refreshDevSealSuggestions();
}

function setDevSealNote(note, ok = false) {
  state.devSealNote = note;
  state.devSealNoteOk = ok;
  const element = document.querySelector("#devSealNote");
  if (element) {
    element.textContent = note;
    element.classList.toggle("ok", ok);
  }
}

// a suggestion fills the search box with that SEAL's name
function pickDevSealSuggestion(id) {
  const input = document.querySelector("#devSealSearch");
  if (!ITEMS[id]) return;
  state.devSealQuery = ITEMS[id].name;
  state.devSealHighlight = -1;
  state.devSealListClosed = true;
  if (input) {
    input.value = state.devSealQuery;
    input.focus({ preventScroll: true });
  }
  setDevSealNote("");
  refreshDevSealSuggestions();
}

// the pentagram: give the SEAL (empty slot) or upgrade it once (already owned)
function useDevSealSearch() {
  // what the box shows (it can hold a suggestion picked with the arrow keys)
  const input = document.querySelector("#devSealSearch");
  if (input) state.devSealQuery = input.value;
  const resolved = devResolveSealQuery(state.devSealQuery || "");
  if (!resolved.id) {
    setDevSealNote(resolved.note);
    // several matches: show them so one can be picked
    setDevSealListClosed(!devSealSuggestions(state.devSealQuery || "").length);
    return;
  }
  const result = devGrantSeal(resolved.id);
  state.devSealQuery = ITEMS[resolved.id].name;
  state.devSealHighlight = -1;
  state.devSealListClosed = true;
  state.devSealNote = result.note;
  state.devSealNoteOk = result.ok;
  render();
}

function bindDevSealSearch() {
  const input = document.querySelector("#devSealSearch");
  const give = document.querySelector("#devSealGive");
  if (give) bindOn(give, "click", useDevSealSearch);
  if (!input) return;
  refreshDevSealSuggestions();
  bindOn(input, "input", () => {
    state.devSealQuery = input.value;
    state.devSealHighlight = -1;
    state.devSealListClosed = false;
    setDevSealNote("");
    refreshDevSealSuggestions();
  });
  bindOn(input, "focus", () => setDevSealListClosed(false));
  // hide the list once the box is left (a moment later, so a tapped suggestion still counts)
  bindOn(input, "blur", () => setTimeout(refreshDevSealSuggestions, 150));
  bindOn(input, "keydown", (event) => {
    const options = devSealSuggestions(state.devSealQuery || "");
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!options.length) return;
      event.preventDefault();
      if (state.devSealListClosed) setDevSealListClosed(false);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const current = Number.isInteger(state.devSealHighlight) ? state.devSealHighlight : -1;
      state.devSealHighlight = (current + step + options.length) % options.length;
      // like a search engine, the highlighted suggestion's name goes into the box
      const list = document.querySelector("#devSealSuggestions");
      list?.querySelectorAll("[data-dev-seal-pick]").forEach((button, index) => button.classList.toggle("highlighted", index === state.devSealHighlight));
      list?.querySelector(".highlighted")?.scrollIntoView({ block: "nearest" });
      input.value = ITEMS[options[state.devSealHighlight]].name;
      return;
    }
    if (event.key === "Tab" && options.length && devSealSearchText(input.value) !== devSealSearchText(ITEMS[options[0]].name)) {
      event.preventDefault();
      pickDevSealSuggestion(options[Math.max(0, state.devSealHighlight ?? 0)] || options[0]);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      state.devSealQuery = input.value;
      useDevSealSearch();
      return;
    }
    if (event.key === "Escape" && document.activeElement === input) {
      // first Esc closes the suggestions and leaves the box; the next one closes Pause as usual
      event.preventDefault();
      setDevSealListClosed(true);
      input.blur();
    }
  });
}

function bindEvents() {
  document.querySelectorAll("[data-menu-action]").forEach((button) => {
    bindOn(button, "click", () => handleMenuAction(button.dataset.menuAction));
  });

  document.querySelectorAll("[data-run-slot-id]").forEach((button) => {
    bindOn(button, "click", () => {
      if (loadArcadeRun(button.dataset.runSlotId)) {
        resumeSoundtrack();
        render();
      } else {
        startGame();
      }
    });
  });

  document.querySelectorAll("[data-new-run]").forEach((button) => {
    bindOn(button, "click", () => startGame());
  });

  document.querySelectorAll("[data-remove-run-slot-id]").forEach((button) => {
    bindOn(button, "click", () => requestRunRemoval(button.dataset.removeRunSlotId));
  });

  document.querySelectorAll("[data-confirm-remove-run]").forEach((button) => {
    bindOn(button, "click", () => confirmRunRemoval(button.dataset.confirmRemoveRun));
  });

  document.querySelectorAll("[data-cancel-remove-run]").forEach((button) => {
    bindOn(button, "click", cancelRunRemoval);
  });

  document.querySelectorAll("[data-display-setting]").forEach((control) => {
    bindOn(control, "input", () => updateDisplaySetting(control.dataset.displaySetting, control.value));
  });

  document.querySelectorAll("[data-settings-tab]").forEach((button) => {
    bindOn(button, "click", () => {
      state.settingsTab = button.dataset.settingsTab;
      render();
    });
  });

  document.querySelectorAll("[data-setting-choice]").forEach((button) => {
    bindOn(button, "click", () => updateSettingChoice(button.dataset.settingChoice, Number(button.dataset.step) || 1));
  });

  document.querySelectorAll("[data-settings-reset]").forEach((button) => {
    bindOn(button, "click", resetSettings);
  });

  document.querySelectorAll("[data-settings-replay-story]").forEach((button) => {
    bindOn(button, "click", () => startIntroSequence({ fromMenu: true }));
  });

  document.querySelectorAll("[data-sound-setting]").forEach((control) => {
    const key = control.dataset.soundSetting;
    if (control.type === "checkbox") {
      bindOn(control, "change", () => updateSoundSetting(key, control.checked));
      return;
    }
    bindOn(control, "input", () => {
      updateSoundSetting(key, control.value, false);
      document.querySelectorAll(`[data-sound-value="${key}"]`).forEach((valueLabel) => {
        valueLabel.textContent = `${control.value}%`;
      });
    });
  });

  const pauseButton = document.querySelector("#pauseButton");
  if (pauseButton) bindOn(pauseButton, "click", openPauseMenu);

  const dealButton = document.querySelector("#dealButton");
  if (dealButton) bindOn(dealButton, "click", openSatanDeal);

  const slotSpinButton = document.querySelector("#slotSpin");
  if (slotSpinButton) bindOn(slotSpinButton, "click", slotSpin);

  const playtestMoney = document.querySelector("#playtestMoney");
  if (playtestMoney) bindOn(playtestMoney, "click", togglePlaytestMoneyMode);

  const skipProgression = document.querySelector("#skipProgression");
  if (skipProgression) bindOn(skipProgression, "click", skipArcadeProgression);

  const mobileOfferingsToggle = document.querySelector("#mobileOfferingsToggle");
  if (mobileOfferingsToggle) {
    bindOn(mobileOfferingsToggle, "click", () => {
      state.mobileOfferingsOpen = true;
      render();
    });
  }

  const mobileOfferingsClose = document.querySelector("#mobileOfferingsClose");
  if (mobileOfferingsClose) {
    bindOn(mobileOfferingsClose, "click", () => {
      state.mobileOfferingsOpen = false;
      render();
    });
  }

  const mobileOfferingsBackdrop = document.querySelector("#mobileOfferingsBackdrop");
  if (mobileOfferingsBackdrop) {
    bindOn(mobileOfferingsBackdrop, "click", () => {
      state.mobileOfferingsOpen = false;
      render();
    });
  }

  document.querySelectorAll("[data-pause-action]").forEach((button) => {
    bindOn(button, "click", () => handlePauseAction(button.dataset.pauseAction));
  });

  bindPvpEvents();
  bindCollectionEvents();
  bindGiftsEvents();
  bindDevSealSearch();

  const mainAction = document.querySelector("#mainAction");
  if (mainAction) {
    bindOn(mainAction, "click", performMainAction);
  }

  const guessInput = document.querySelector("#guessInput");
  if (guessInput) {
    bindOn(guessInput, "keydown", (event) => {
      // under an open Pause card Enter does not guess (with the menu keys it is the card's Resume)
      if (event.key === "Enter" && !state.pauseOpen) {
        event.preventDefault();
        performMainAction();
      }
    });
  }

  document.querySelectorAll("[data-numpad-key]").forEach((button) => {
    bindOn(button, "click", () => {
      handleMobileNumpadKey(button.dataset.numpadKey);
      button.blur();
    });
  });

  document.querySelectorAll("[data-buy]").forEach((button) => {
    bindOn(button, "click", () => buyShopItem(Number(button.dataset.buy)));
  });

  document.querySelectorAll("[data-sell-passive]").forEach((button) => {
    bindOn(button, "click", () => sellPassive(Number(button.dataset.sellPassive)));
  });

  document.querySelectorAll("[data-sell-active]").forEach((button) => {
    bindOn(button, "click", () => sellActive(Number(button.dataset.sellActive)));
  });

  document.querySelectorAll("[data-use-active]").forEach((button) => {
    bindOn(button, "click", () => useActive(Number(button.dataset.useActive)));
  });

  document.querySelectorAll("[data-active-prev]").forEach((button) => {
    bindOn(button, "click", () => moveActiveCarousel(-1));
  });

  document.querySelectorAll("[data-active-next]").forEach((button) => {
    bindOn(button, "click", () => moveActiveCarousel(1));
  });

  const cancelActive = document.querySelector("#cancelPendingActive");
  if (cancelActive) bindOn(cancelActive, "click", cancelPendingActive);
  document.querySelectorAll("[data-cancel-pending]").forEach((button) => bindOn(button, "click", cancelPendingActive));

  bindFloatingTooltips();

  document.querySelectorAll("[data-pick-bot]").forEach((button) => {
    bindOn(button, "click", () => chooseBot(Number(button.dataset.pickBot)));
  });

  const rerollButton = document.querySelector("#rerollShop");
  if (rerollButton) bindOn(rerollButton, "click", rerollShopClick);

  const restartButton = document.querySelector("#restartGame");
  if (restartButton) bindOn(restartButton, "click", startGame);

  const gameOverMenuButton = document.querySelector("#gameOverMenu");
  if (gameOverMenuButton) bindOn(gameOverMenuButton, "click", () => showMainMenu());

  const inspectButton = document.querySelector("#inspectGame");
  if (inspectButton) {
    bindOn(inspectButton, "click", () => {
      state.inspectingGameOver = true;
      render();
    });
  }
}

// hover tooltips (data-tooltip / data-tooltip-html) for everything under root; also used by screens that
// redraw themselves without a full render (Jesus' Gifts)
function bindFloatingTooltips(root = document) {
  const floatingTooltip = document.querySelector("#floatingTooltip");
  if (floatingTooltip) {
    root.querySelectorAll("[data-tooltip], [data-tooltip-html]").forEach((element) => {
      bindOn(element, "mouseenter", (event) => {
        if (touchTooltipMode()) setShiftTooltipMore(false); // on the phone every tooltip opens short
        floatingTooltipOwner = element;
        if (element.dataset.tooltipHtml) {
          floatingTooltip.innerHTML = element.dataset.tooltipHtml;
        } else {
          floatingTooltip.innerHTML = descriptionHtml(element.dataset.tooltip);
        }
        floatingTooltip.classList.add("visible");
        positionFloatingTooltip(event, floatingTooltip);
      });
      bindOn(element, "mousemove", (event) => {
        positionFloatingTooltip(event, floatingTooltip);
      });
      bindOn(element, "mouseleave", () => {
        // phone: tapping More inside the tooltip moves the "hover" off the SEAL; keep it open
        if (touchTooltipMode() && Date.now() - floatingTooltipTouchedAt < 1000) return;
        hideFloatingTooltip();
      });
    });
  }
}

function openPauseMenu() {
  state.pauseOpen = true;
  state.pauseScreen = "main";
  if (state.mode === "pvp") pvpSetHostPaused(true);
  render();
}

// Esc: opens Pause during a run; inside Pause it goes back one screen, then resumes.
// While an ARTIFACT is waiting for its target, Esc cancels that first.
// The intro and the collection handle their own Esc (they mark the event as handled).
function installPauseEscapeShortcut() {
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.repeat) return;
    if (state.mode !== "arcade" && state.mode !== "pvp") return;
    if (introCapturesInput()) return;
    if (state.gameOver && !state.inspectingGameOver && !state.pauseOpen) return;
    event.preventDefault();
    // menu keys (desktop app): Esc while inspecting the death screen goes back to the death card
    if (state.gameOver && state.inspectingGameOver && !state.pauseOpen && menuKeysEnabled()) {
      state.inspectingGameOver = false;
      render();
      return;
    }
    if (state.pauseOpen) {
      handlePauseAction(state.pauseScreen && state.pauseScreen !== "main" ? "back" : "resume");
      return;
    }
    // PvP: Esc closes the commandments first
    if (state.mode === "pvp" && state.pvp?.rulesOpen) {
      state.pvp.rulesOpen = false;
      render();
      return;
    }
    if (state.pendingActive) {
      cancelPendingActive();
      return;
    }
    if (state.mobileOfferingsOpen) {
      state.mobileOfferingsOpen = false;
      render();
      return;
    }
    openPauseMenu();
  });
}

function saveArcadeRunForNativeExit() {
  markNativeArcadeResumeOnForeground();
  saveArcadeRun();
}

// No text/image selection highlight anywhere (double-click or Ctrl+A turned the screen blue).
// Typing fields and the PvP join link stay selectable. The phone and desktop (Electron) apps
// also block the right-click menu and dragging images out; the browser keeps them for dev work.
const SELECTABLE_TARGETS = "input, textarea, [contenteditable], .pvp-join-url";

function nativeSelectionGuardsWanted() {
  return isNativeArcadeApp() || Boolean(desktopApp());
}

function blockSelection(event) {
  const target = event.target?.nodeType === 3 ? event.target.parentElement : event.target;
  if (target?.closest?.(SELECTABLE_TARGETS)) return;
  event.preventDefault();
}

function blockNativeSelection(event) {
  if (nativeSelectionGuardsWanted()) event.preventDefault();
}

// Tab does nothing anywhere: no jumping between buttons and no focus outline on them.
function installTabBlock() {
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Tab") event.preventDefault();
    },
    { capture: true }
  );
}

// Click drip: a drop of blood falls where the mouse presses on empty space (the owner's pick on the
// "DEARTH Cursor Lab" page); none on buttons, locked buttons or text fields (owner's ask, Dec 2026). Mouse only.
// With the ink arrow cursor, every click spreads a ring of ink instead, wherever it lands (owner, Dec 10 2026).
function installClickDrip() {
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      if (document.documentElement.dataset.cursor === "ink") {
        const ink = document.createElement("div");
        ink.className = "click-ink";
        ink.setAttribute("aria-hidden", "true");
        ink.style.left = `${event.clientX}px`;
        ink.style.top = `${event.clientY}px`;
        ink.innerHTML = "<i></i><i></i>";
        document.body.appendChild(ink);
        window.setTimeout(() => ink.remove(), 700);
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      const kind = target ? cursorKindOf(target) : "";
      if (kind !== "default" && kind !== "help") return;
      const drip = document.createElement("div");
      drip.className = "click-drip";
      drip.setAttribute("aria-hidden", "true");
      drip.style.left = `${event.clientX}px`;
      drip.style.top = `${event.clientY}px`;
      drip.innerHTML = '<i class="click-drip-trail"></i><i class="click-drip-drop"></i>';
      document.body.appendChild(drip);
      window.setTimeout(() => drip.remove(), 1000);
    },
    { capture: true, passive: true }
  );
}

// Which cursor a place wants, read from its CSS cursor's keyword (styles.css --cursor-*):
// "pointer" (clickable), "help" (shows info), "locked" (disabled), "text" (text field) or "default"
function cursorKindOf(element) {
  if (!(element instanceof Element)) return "default";
  const value = getComputedStyle(element).cursor || "";
  const keyword = value.slice(value.lastIndexOf(",") + 1).trim();
  if (keyword === "pointer") return "pointer";
  if (keyword === "not-allowed") return "locked";
  if (keyword === "help" || keyword === "text") return keyword;
  return "default";
}

// Cursor (Settings > Display > Cursor): the game draws the cross, the quill and the ink arrow itself, because
// a system cursor can neither turn nor fade; "System" leaves the system's own.
// The cross (owner's design, Dec 2026): a white gothic cross. The click point is where its bars cross. Over anything clickable it turns upside down and red
// in CROSS_CURSOR_TURN_MS and comes back twice as fast. Once it is fully upside down, it comes back by turning
// on clockwise, all the way round; a turn left unfinished (a short pass over a button, or going back onto one
// on the way round) turns back the way it came. A click (left button held) turns it fully over at once, anywhere. Grey with a stop mark on locked buttons, an eye where hovering shows info, plain on text
// fields. Under reduced motion it only changes colour. Mouse only: touch and pens keep the system cursors.
// The quill and the ink arrow are pictures (assets/ui/cursor/, clicking with their tip): over anything clickable
// their red picture fades in over PICTURE_CURSOR_FADE_MS and out twice as fast; the eye, the locked one and
// the writing nib on text simply take their place.
const CROSS_CURSOR_TURN_MS = 540; // 3x the first 180 ms on the owner's ask; back in half that
// while the mouse button is held the cross is fully upside down and red (owner, Dec 13 2026), getting there this fast
const CROSS_CURSOR_PRESS_MS = 110;
const CROSS_CURSOR_SCALE = 0.2935; // the drawing is 102.2 units tall: 30 px on screen
const CROSS_CURSOR_COLORS = { white: [255, 255, 255], red: [220, 42, 47], grey: [141, 135, 124] };
const PICTURE_CURSOR_FADE_MS = 260; // a bit gradual on the owner's ask, instead of an instant swap
// each kind's picture (32px unless `size` says otherwise, @2x beside it) and its click point when not the tip at 2,2
const PICTURE_CURSORS = {
  quill: {
    default: "cursor",
    pointer: "cursor-pointer",
    help: "cursor-help",
    locked: "cursor-locked",
    text: "cursor-text",
    hot: { text: [2, 30] }
  },
  // the hand-inked arrow with the writing quill on text, 24px (the owner's pick on the "DEARTH Cursor Lab" page,
  // Dec 10 2026: Μελανένιο βέλος, Φτερό γραφής, red on buttons, the ink ring on every click)
  ink: {
    default: "ink",
    pointer: "ink-pointer",
    help: "ink-help",
    locked: "ink-locked",
    text: "ink-text",
    size: 24,
    hot: { text: [2, 23] }
  }
};
const CROSS_CURSOR_PATH =
  "M -4.20 -4.20 L -4.20 -12.10 C -4.20 -16.47 -6.35 -20.34 -8.50 -21.80 C -4.00 -23.60 -1.20 -27.60 0.00 -31.60 " +
  "C 1.20 -27.60 4.00 -23.60 8.50 -21.80 C 6.35 -20.34 4.20 -16.47 4.20 -12.10 L 4.20 -4.20 L 12.50 -4.20 " +
  "C 16.87 -4.20 20.74 -6.35 22.20 -8.50 C 24.00 -4.00 28.00 -1.20 32.00 0.00 C 28.00 1.20 24.00 4.00 22.20 8.50 " +
  "C 20.74 6.35 16.87 4.20 12.50 4.20 L 4.20 4.20 L 4.20 38.80 C 4.20 52.00 6.01 59.04 8.50 60.80 " +
  "C 4.00 62.60 1.20 66.60 0.00 70.60 C -1.20 66.60 -4.00 62.60 -8.50 60.80 C -6.01 59.04 -4.20 52.00 -4.20 38.80 " +
  "L -4.20 4.20 L -12.50 4.20 C -16.87 4.20 -20.74 6.35 -22.20 8.50 C -24.00 4.00 -28.00 1.20 -32.00 0.00 " +
  "C -28.00 -1.20 -24.00 -4.00 -22.20 -8.50 C -20.74 -6.35 -16.87 -4.20 -12.50 -4.20 Z";

function crossCursorMarkup() {
  // the drawing spans x -32..32 and y -31.6..70.6 around the crossing; 5 units more on every side for the outline
  const box = { x: -37, y: -36.6, width: 74, height: 112.2 };
  const width = (box.width * CROSS_CURSOR_SCALE).toFixed(2);
  const height = (box.height * CROSS_CURSOR_SCALE).toFixed(2);
  const hotX = -box.x * CROSS_CURSOR_SCALE;
  const hotY = -box.y * CROSS_CURSOR_SCALE;
  // the quill's eye and stop mark (assets/ui/cursor/cursor-help.svg, cursor-locked.svg), up and right of the crossing
  const badge = (className, inner) =>
    `<svg class="cross-cursor-badge ${className}" width="14" height="12" viewBox="19.5 0 14 12" ` +
    `style="left:3.5px;top:-12.5px">${inner}</svg>`;
  return {
    hotX,
    hotY,
    html:
      `<svg class="cross-cursor-body" width="${width}" height="${height}" ` +
      `viewBox="${box.x} ${box.y} ${box.width} ${box.height}" ` +
      `style="left:${(-hotX).toFixed(2)}px;top:${(-hotY).toFixed(2)}px;transform-origin:${hotX.toFixed(2)}px ${hotY.toFixed(2)}px">` +
      `<path d="${CROSS_CURSOR_PATH}" fill="#fff" stroke="#000" stroke-width="8" stroke-linejoin="round" paint-order="stroke"/></svg>` +
      badge(
        "cross-cursor-eye",
        '<path d="M21.2 6 Q26.5 1.6 31.4 6 Q26.5 10.4 21.2 6 Z" fill="#000" stroke="#000" stroke-width="3"/>' +
          '<path d="M21.2 6 Q26.5 1.6 31.4 6 Q26.5 10.4 21.2 6 Z" fill="none" stroke="#fff" stroke-width="1.1"/>' +
          '<circle cx="26.3" cy="6" r="1.5" fill="#fff"/>'
      ) +
      badge(
        "cross-cursor-stop",
        '<circle cx="26.5" cy="6" r="4" fill="#000" stroke="#000" stroke-width="3"/>' +
          '<circle cx="26.5" cy="6" r="4" fill="none" stroke="#8d877c" stroke-width="1.1"/>' +
          '<path d="M23.7 8.8 L29.3 3.2" stroke="#8d877c" stroke-width="1.1"/>'
      ),
  };
}

function pictureCursorMarkup() {
  return Object.entries(PICTURE_CURSORS)
    .map(([style, set]) =>
      ["default", "help", "locked", "text", "pointer"]
        .map((kind) => {
          const [hotX, hotY] = set.hot[kind] || [2, 2];
          const size = set.size || 32;
          const file = `assets/ui/cursor/${set[kind]}`;
          return (
            `<img class="picture-cursor" data-style="${style}" data-kind="${kind}" src="${file}.png" ` +
            `srcset="${file}.png 1x, ${file}@2x.png 2x" width="${size}" height="${size}" alt="" draggable="false" ` +
            `style="left:${-hotX}px;top:${-hotY}px;width:${size}px;height:${size}px">`
          );
        })
        .join("")
    )
    .join("");
}

function installGameCursor() {
  if (!document.body || !window.matchMedia?.("(any-pointer: fine)").matches) return;
  const cursor = document.createElement("div");
  cursor.className = "game-cursor";
  cursor.setAttribute("aria-hidden", "true");
  cursor.innerHTML = crossCursorMarkup().html + pictureCursorMarkup();
  document.body.appendChild(cursor);
  const body = cursor.querySelector(".cross-cursor-body");
  const cross = body.querySelector("path");
  const pictures = [...cursor.querySelectorAll(".picture-cursor")];
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  let x = 0;
  let y = 0;
  let kind = "default";
  let under = null;
  let turn = 0; // 0 upright / white .. 1 upside down / red
  let fullTurn = false; // the cross reached upside down: the way back goes on clockwise (180 to 360 degrees)
  let pressed = false; // the mouse button is down: the cross turns fully over (the pictures do not)
  let frame = 0;
  let lastTime = 0;
  const style = () => root.dataset.cursor || "cross";
  const isShown = () => cursor.classList.contains("is-shown");

  const draw = () => {
    const eased = turn < 0.5 ? 4 * turn ** 3 : 1 - (-2 * turn + 2) ** 3 / 2;
    cursor.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    if (cursor.dataset.kind !== kind) cursor.dataset.kind = kind;
    if (cursor.dataset.style !== style()) cursor.dataset.style = style();
    if (style() === "cross") {
      const angle = reducedMotion?.matches ? 0 : fullTurn ? 360 - 180 * eased : 180 * eased;
      const base = kind === "locked" ? CROSS_CURSOR_COLORS.grey : CROSS_CURSOR_COLORS.white;
      const color = base.map((value, index) => Math.round(value + (CROSS_CURSOR_COLORS.red[index] - value) * eased));
      body.style.transform = angle ? `rotate(${angle.toFixed(2)}deg)` : "";
      cross.style.fill = `rgb(${color.join(",")})`;
      return;
    }
    // a picture: the place's own picture (the white one under the red), the red one fading over it
    const below = kind === "pointer" ? "default" : kind;
    pictures.forEach((picture) => {
      if (picture.dataset.style !== style()) return;
      const opacity = picture.dataset.kind === "pointer" ? eased : picture.dataset.kind === below ? 1 : 0;
      picture.style.opacity = opacity ? String(Math.round(opacity * 1000) / 1000) : "0";
    });
  };
  const step = (now) => {
    frame = 0;
    const elapsed = lastTime ? Math.min(64, now - lastTime) : 16;
    const pressing = pressed && style() === "cross";
    const inMs = style() === "cross" ? (pressing ? CROSS_CURSOR_PRESS_MS : CROSS_CURSOR_TURN_MS) : PICTURE_CURSOR_FADE_MS;
    const goal = kind === "pointer" || pressing ? 1 : 0;
    if (turn < goal) turn = Math.min(goal, turn + elapsed / inMs);
    else if (turn > goal) turn = Math.max(goal, turn - (2 * elapsed) / inMs);
    if (turn === 1) fullTurn = true;
    else if (turn === 0) fullTurn = false;
    draw();
    if (turn !== goal) {
      lastTime = now;
      frame = requestAnimationFrame(step);
    } else {
      lastTime = 0;
    }
  };
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(step);
  };
  const look = (element) => {
    under = element;
    kind = cursorKindOf(element);
    wake();
  };
  const hide = () => {
    cursor.classList.remove("is-shown");
  };

  document.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse" || style() === "system") {
        hide();
        root.classList.remove("game-cursor-on");
        return;
      }
      x = event.clientX;
      y = event.clientY;
      if (!isShown()) {
        root.classList.add("game-cursor-on");
        cursor.classList.add("is-shown");
        turn = 0;
        fullTurn = false;
      }
      if (event.target !== under) look(event.target);
      else wake();
    },
    { capture: true, passive: true }
  );
  // a click turns the cross fully over while the button is held; letting go, it comes back as from a button
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      pressed = true;
      wake();
    },
    { capture: true, passive: true }
  );
  const release = () => {
    if (!pressed) return;
    pressed = false;
    wake();
  };
  document.addEventListener("pointerup", release, { capture: true, passive: true });
  document.addEventListener("pointercancel", release, { capture: true, passive: true });
  window.addEventListener("blur", release);
  // leaving the window
  document.addEventListener("mouseout", (event) => {
    if (!event.relatedTarget) hide();
  });
  // the game redraws under a still mouse (a button appears, goes away or gets locked): look again now and then
  window.setInterval(() => {
    if (!isShown()) return;
    const element = document.elementFromPoint(x, y);
    if (element !== under || cursorKindOf(element) !== kind) look(element);
  }, 120);
}

function installNativeSelectionGuards() {
  document.addEventListener("selectstart", blockSelection, { passive: false });
  if (!nativeSelectionGuardsWanted()) return;
  document.addEventListener("contextmenu", blockNativeSelection, { passive: false });
  document.addEventListener("dragstart", blockNativeSelection, { passive: false });
}

window.addEventListener("resize", updateFullscreenLayoutClass);
window.addEventListener("pagehide", saveArcadeRunForNativeExit);
window.addEventListener("beforeunload", saveArcadeRunForNativeExit);
document.addEventListener("fullscreenchange", updateFullscreenLayoutClass);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    saveArcadeRunForNativeExit();
    if (muteWhenInBackground()) pauseGameAudioForBackground();
    return;
  }
  if (isNativeArcadeApp() && state.mode === "menu") resumeNativeArcadeOnForeground();
  if (muteWhenInBackground()) resumeGameAudioAfterForeground();
});
// Settings > Audio > Mute in background (always on in the phone app)
function muteWhenInBackground() {
  return isNativeArcadeApp() || state.sound.muteInBackground !== false;
}

window.addEventListener("blur", () => {
  if (muteWhenInBackground()) pauseGameAudioForBackground();
});
window.addEventListener("focus", () => {
  if (muteWhenInBackground()) resumeGameAudioAfterForeground();
});
function refreshFullscreenSettingLabels() {
  document.querySelectorAll('[data-setting-value="fullscreen"]').forEach((label) => {
    label.textContent = isGameFullscreen() ? "Fullscreen" : "Windowed";
  });
}
document.addEventListener("fullscreenchange", refreshFullscreenSettingLabels);
// Desktop app: F11, Alt+Enter and Settings > Display > Window all change the Electron window.
desktopApp()?.onFullscreenChange?.(() => {
  refreshFullscreenSettingLabels();
  updateFullscreenLayoutClass();
});

loadLanguageSetting();
// text fitted before the fonts arrived is measured again once they have, and after the window changes size
document.fonts?.ready?.then(() => fitTextsToBoxes(document));
document.fonts?.addEventListener?.("loadingdone", () => fitTextsToBoxes(document));
window.addEventListener("resize", () => { clearTimeout(window.__fitTextTimer); window.__fitTextTimer = setTimeout(() => fitTextsToBoxes(document), 150); });
loadSoundSettings();
loadDisplaySettings();
installAnimationSpeed();
installSoundtrack();
installArcadeEnterShortcut();
installPauseEscapeShortcut();
installMenuKeyNavigation();
installShiftTooltipMore();
installNativeSelectionGuards();
installTabBlock();
installClickDrip();
installGameCursor();
updateFullscreenLayoutClass();
if (!resumeNativeArcadeOnForeground()) {
  if (pvpShouldAutoStartFromHash()) {
    if (window.history?.replaceState) window.history.replaceState(null, "", `${location.pathname}${location.search}`);
    startPvpMode();
  } else if (shouldPlayIntroOnLaunch()) {
    startIntroSequence();
  } else {
    showMainMenu();
  }
}
// SEALS whose achievement is already met open now: progress from before the achievements changed, and
// value rules (demons, Archangels, discoveries, Records) that grew outside a run
try {
  evaluateSealUnlocks(true);
  saveCollectionProgress();
} catch (error) {}
