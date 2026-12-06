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

// Click drip: a drop of blood falls from where the mouse presses anything clickable, that is where the
// cursor turns red (styles.css --cursor-pointer); the owner's pick on the "DEARTH Cursor Lab" page. Mouse only.
function installClickDrip() {
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      const target = event.target instanceof Element ? event.target : null;
      if (!target || !getComputedStyle(target).cursor.includes("cursor-pointer")) return;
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
