// ---------- the in-game music: one piece by Stephen Yee with a main theme and a BOSS theme ----------
// SCORE (00-audio-sfx-config.js) says where its parts are, in bars. A run plays the main theme from the start and
// loops it; while a BOSS is on the table the BOSS theme plays and loops; when the last one is down the written
// transition leads back into the main loop. Every change waits for the next bar (2.2 s at most), so it stays in time.
// It is one decoded buffer in Web Audio, because <audio> can neither loop nor jump without a gap. The object below
// answers to the same names as an <audio> (play, pause, paused, volume, currentTime), so the fades, the ducking and
// the pausing in 01-persistence-audio.js treat it like any other track. It plays through the music bus Pause muffles.

// where a stretch of music really is, `seconds` after it started at `from` in this part: { part, at } in seconds
function scorePosition(part, from, seconds) {
  const bar = SCORE.barSeconds;
  const main = SCORE.main, boss = SCORE.boss, out = SCORE.out;
  let at = from + Math.max(0, seconds);
  if (part === "out") {
    if (at < out.end * bar) return { part, at };
    at = main.loopStart * bar + (at - out.end * bar);
    part = "main";
  }
  const loop = part === "boss" ? boss : main;
  const start = loop.loopStart * bar, end = loop.loopEnd * bar;
  if (at >= end) at = start + ((at - start) % (end - start));
  return { part, at };
}

// the part to go to from `part` when a BOSS is (not) on the table; null = stay
function scoreNextPart(part, bossOnTable) {
  if (bossOnTable) return part === "boss" ? null : "boss";
  return part === "boss" ? "out" : null;
}

// a BOSS on the table, as the screen shows it: one that fell keeps its theme until the READY animation is over
function scoreBossOnTable() {
  if (state.mode !== "arcade") return false;
  return state.bots.some((bot) => bot.isBoss && !bot.eliminated && bot.hp > 0);
}

function createScoreTrack() {
  const FADE = 0.012; // the seam of a change, just before the bar
  const track = { isScore: true };
  let buffer = null;
  let loading = null;
  let fallback = null; // a plain looping <audio>, if the piece cannot be decoded
  let wanted = false;
  let volume = 1;
  let part = "main";
  let from = 0; // where in the piece this stretch started...
  let startedAt = 0; // ...and when, on the context's clock
  let jump = null; // a change already scheduled: { at, part, from }
  let ctx = null;
  let output = null; // the track's own volume
  let voices = []; // { source, gain } playing or scheduled

  // the part and place at a time of the context's clock, a scheduled change included
  const positionAt = (time) =>
    jump && time >= jump.at ? scorePosition(jump.part, jump.from, time - jump.at) : scorePosition(part, from, time - startedAt);

  function connect() {
    const bus = scoreMusicBus();
    if (!bus) return false;
    if (bus.ctx !== ctx || !output) {
      ctx = bus.ctx;
      output = ctx.createGain();
      output.gain.value = volume;
      output.connect(bus.input);
    }
    return true;
  }

  function voice(offset, when, loop, stopAt) {
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    if (loop) {
      source.loop = true;
      source.loopStart = loop.loopStart * SCORE.barSeconds;
      source.loopEnd = loop.loopEnd * SCORE.barSeconds;
    }
    source.connect(gain);
    gain.connect(output);
    // in over the last FADE seconds before `when`, so the bar's first beat is whole
    const lead = Math.min(FADE, offset, Math.max(0, when - ctx.currentTime));
    if (lead > 0) {
      gain.gain.setValueAtTime(0, when - lead);
      gain.gain.linearRampToValueAtTime(1, when);
    }
    source.start(when - lead, offset - lead);
    const entry = { source, gain, startsAt: when - lead };
    source.onended = () => {
      voices = voices.filter((other) => other !== entry);
      try {
        source.disconnect();
        gain.disconnect();
      } catch (error) {}
    };
    voices.push(entry);
    if (stopAt) endVoice(entry, stopAt);
    return entry;
  }

  function endVoice(entry, when) {
    try {
      if (entry.startsAt >= when - FADE) {
        entry.source.stop();
        return;
      }
      entry.gain.gain.setValueAtTime(1, Math.max(ctx.currentTime, when - FADE));
      entry.gain.gain.linearRampToValueAtTime(0, when);
      entry.source.stop(when);
    } catch (error) {}
  }

  // schedule a part from `at` (seconds into the piece) at the time `when`
  function schedule(which, at, when) {
    if (which !== "out") {
      voice(at, when, SCORE[which]);
      return;
    }
    const back = when + SCORE.out.end * SCORE.barSeconds - at;
    voice(at, when, null, back);
    voice(SCORE.main.loopStart * SCORE.barSeconds, back, SCORE.main);
  }

  function settleJump() {
    if (!jump || !ctx || ctx.currentTime < jump.at) return;
    part = jump.part;
    from = jump.from;
    startedAt = jump.at;
    jump = null;
  }

  function start() {
    if (!wanted || !buffer || voices.length || !connect()) return;
    // a run opened with a BOSS already on the table goes straight to its theme
    if (part === "main" && from === 0 && scoreBossOnTable()) {
      part = "boss";
      from = SCORE.boss.start * SCORE.barSeconds;
    }
    startedAt = ctx.currentTime + 0.02;
    jump = null;
    schedule(part, from, startedAt);
  }

  function stop() {
    if (!voices.length) return;
    const now = positionAt(ctx.currentTime);
    part = now.part;
    from = now.at;
    jump = null;
    voices.forEach(({ source }) => {
      try {
        source.stop();
      } catch (error) {}
    });
    voices = [];
  }

  track.load = () => {
    if (loading) return loading;
    loading = loadScoreData()
      .then((data) => decodeScore(data))
      .then((decoded) => {
        buffer = decoded;
        start();
      })
      .catch(() => {
        fallback = new Audio(SOUNDTRACKS.game.src);
        fallback.loop = true;
        fallback.volume = volume;
        if (wanted) fallback.play().catch(() => {});
      });
    return loading;
  };

  track.play = () => {
    wanted = true;
    track.load();
    if (fallback) return fallback.play();
    const bus = scoreMusicBus();
    if (bus && bus.ctx.state === "suspended") bus.ctx.resume().catch(() => {});
    start();
    return Promise.resolve();
  };

  track.pause = () => {
    wanted = false;
    if (fallback) fallback.pause();
    stop();
  };

  // called on every render: goes to the BOSS theme or back at the next bar
  track.sync = () => {
    if (!voices.length || !ctx) return;
    settleJump();
    const bossOnTable = scoreBossOnTable();
    if (!bossOnTable && roundRevealAnimationActive()) return;
    const heading = jump ? jump.part : positionAt(ctx.currentTime).part;
    const next = scoreNextPart(heading, bossOnTable);
    if (!next) return;
    const bar = SCORE.barSeconds;
    const soon = ctx.currentTime + 0.06;
    // the parts all start on a bar, so the bars stay on one grid through every loop and change
    const grid = startedAt - (from % bar);
    const at = grid + Math.ceil((soon - grid) / bar) * bar;
    const now = positionAt(ctx.currentTime);
    if (jump) {
      // a change that has not come yet is called off: the voices it scheduled never start
      voices.filter((entry) => entry.startsAt > ctx.currentTime).forEach((entry) => entry.source.stop());
      jump = null;
      if (next !== "boss" && now.part !== "boss") {
        // the BOSS came and went within the bar: the main theme just goes on
        stop();
        start();
        return;
      }
      if (next === "boss" && now.part === "boss") {
        stop();
        start();
        return;
      }
    }
    voices.slice().forEach((entry) => endVoice(entry, at));
    const target = SCORE[next].start * bar;
    schedule(next, target, at);
    jump = { at, part: next, from: target };
  };

  // iPhone makes a fresh audio context after the app was away (setupIosAudio): stop before, carry on after
  track.hold = () => stop();
  track.release = () => start();

  Object.defineProperties(track, {
    paused: { get: () => !wanted },
    loop: { get: () => true },
    volume: {
      get: () => volume,
      set: (value) => {
        volume = Math.min(1, Math.max(0, Number(value) || 0));
        if (fallback) fallback.volume = volume;
        // glides between the steps of a fade, so they are not heard
        if (output) output.gain.setTargetAtTime(volume, ctx.currentTime, 0.015);
      }
    },
    currentTime: {
      get: () => (voices.length ? positionAt(ctx.currentTime).at : from),
      // only ever set to 0: a new run starts the piece again
      set: () => {
        const playing = voices.length > 0;
        stop();
        part = "main";
        from = 0;
        if (playing) start();
      }
    },
    part: { get: () => (voices.length ? positionAt(ctx.currentTime).part : part) }
  });
  return track;
}

// the encoded piece. fetch() is not allowed when index.html is opened straight from the disk, so there it comes
// as a script that holds it (desktop and phone builds leave that file out)
function loadScoreData() {
  if (location.protocol !== "file:") return fetch(SOUNDTRACKS.game.src).then((response) => {
    if (!response.ok) throw new Error("soundtrack");
    return response.arrayBuffer();
  });
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCORE.fileSrc;
    script.onload = () => {
      const text = atob(window.DEARTH_THEME_BASE64 || "");
      delete window.DEARTH_THEME_BASE64;
      script.remove();
      resolve(Uint8Array.from(text, (letter) => letter.charCodeAt(0)).buffer);
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

// phones decode it at a lower rate, to take less memory (as the menu's music on iPhone)
function decodeScore(data) {
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const phone = typeof isNativeArcadeApp === "function" && isNativeArcadeApp();
  const decoder = new OfflineCtx(2, 1, phone ? 32000 : 44100);
  return new Promise((resolve, reject) => decoder.decodeAudioData(data, resolve, reject));
}

function scoreMusicBus() {
  return iosAudio ? iosAudio.musicInput() : ensurePageMusicBus();
}

function scoreSupported() {
  return (
    typeof window !== "undefined" &&
    typeof location !== "undefined" &&
    typeof fetch === "function" &&
    Boolean(window.AudioContext || window.webkitAudioContext) &&
    Boolean(window.OfflineAudioContext || window.webkitOfflineAudioContext)
  );
}
