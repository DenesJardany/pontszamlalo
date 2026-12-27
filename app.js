(() => {
  "use strict";

  const STORAGE_KEY = "wood_scoreboard_state_v1";
  const IDB_NAME = "wood_scoreboard_db";
  const IDB_STORE = "boards";
  const IDB_RECORD_KEY = "device_board";
  const WINDOW_NAME_PREFIX = "WOOD_SCOREBOARD_STATE:";
  const MAX_HISTORY = 40;
  const MAX_UNDO = 30;
  const SCORE_LIMIT = 9999999;

  /* 12 curated high-contrast tabletop token colors (WCAG AA on light & dark plaques) */
  const COLOR_PALETTE = [
    {
      id: "crimson",
      name: "Mélyvörös",
      accent: "#b52b27",
      onAccent: "#ffffff",
      tintLight: "#fdf2f2",
      tintBorderLight: "#f1c4c2",
      inkLight: "#8e1f1c",
      tintDark: "#2d1a19",
      tintBorderDark: "#5e2d2a",
      inkDark: "#ffb3b0"
    },
    {
      id: "cobalt",
      name: "Tengerkék",
      accent: "#1b5ea8",
      onAccent: "#ffffff",
      tintLight: "#f0f6fd",
      tintBorderLight: "#bed7f2",
      inkLight: "#144882",
      tintDark: "#182332",
      tintBorderDark: "#2c4c73",
      inkDark: "#a6cef8"
    },
    {
      id: "pine",
      name: "Erdőzöld",
      accent: "#1b754e",
      onAccent: "#ffffff",
      tintLight: "#eff9f4",
      tintBorderLight: "#b8e2ce",
      inkLight: "#13583a",
      tintDark: "#172921",
      tintBorderDark: "#295944",
      inkDark: "#94e0bc"
    },
    {
      id: "ochre",
      name: "Borostyán",
      accent: "#a65e0a",
      onAccent: "#ffffff",
      tintLight: "#fef7ec",
      tintBorderLight: "#f0d3a3",
      inkLight: "#804706",
      tintDark: "#2c2114",
      tintBorderDark: "#63431c",
      inkDark: "#f6c982"
    },
    {
      id: "plum",
      name: "Szilva",
      accent: "#77368a",
      onAccent: "#ffffff",
      tintLight: "#f8f2fa",
      tintBorderLight: "#dec4e6",
      inkLight: "#5c276c",
      tintDark: "#261a2b",
      tintBorderDark: "#532f60",
      inkDark: "#dfaef0"
    },
    {
      id: "teal",
      name: "Pávakék",
      accent: "#0e727a",
      onAccent: "#ffffff",
      tintLight: "#eff9fa",
      tintBorderLight: "#b5dfe3",
      inkLight: "#0a575d",
      tintDark: "#15282a",
      tintBorderDark: "#235459",
      inkDark: "#8edce3"
    },
    {
      id: "terracotta",
      name: "Terrakotta",
      accent: "#b84a24",
      onAccent: "#ffffff",
      tintLight: "#fdf4f0",
      tintBorderLight: "#f0cabd",
      inkLight: "#8f3719",
      tintDark: "#2d1d17",
      tintBorderDark: "#613626",
      inkDark: "#f8b9a3"
    },
    {
      id: "indigo",
      name: "Indigó",
      accent: "#3c46a3",
      onAccent: "#ffffff",
      tintLight: "#f2f3fc",
      tintBorderLight: "#c6cbf0",
      inkLight: "#2c347d",
      tintDark: "#1b1d30",
      tintBorderDark: "#383f78",
      inkDark: "#b5bcf7"
    },
    {
      id: "berry",
      name: "Bogyó",
      accent: "#a32960",
      onAccent: "#ffffff",
      tintLight: "#fcf1f6",
      tintBorderLight: "#ecc1d5",
      inkLight: "#7e1d49",
      tintDark: "#2b1822",
      tintBorderDark: "#5e2943",
      inkDark: "#f5a9cd"
    },
    {
      id: "olive",
      name: "Olíva",
      accent: "#546e1c",
      onAccent: "#ffffff",
      tintLight: "#f5f8ee",
      tintBorderLight: "#d0dfb3",
      inkLight: "#3e5312",
      tintDark: "#212716",
      tintBorderDark: "#455424",
      inkDark: "#c7de92"
    },
    {
      id: "slate",
      name: "Palaszürke",
      accent: "#395670",
      onAccent: "#ffffff",
      tintLight: "#f2f6f9",
      tintBorderLight: "#c3d4e3",
      inkLight: "#294054",
      tintDark: "#1b2229",
      tintBorderDark: "#374d61",
      inkDark: "#adc8e0"
    },
    {
      id: "burgundy",
      name: "Bordó",
      accent: "#87233b",
      onAccent: "#ffffff",
      tintLight: "#fbf1f3",
      tintBorderLight: "#e6bfc8",
      inkLight: "#69182c",
      tintDark: "#29171c",
      tintBorderDark: "#572633",
      inkDark: "#f0a8b8"
    }
  ];

  /* Fallback generator when more than 12 players are active */
  function buildDynamicColor(index) {
    const hue = (index * 137.508) % 360;
    return {
      id: `dyn-${index}`,
      name: `Egyedi szín ${index + 1}`,
      accent: `hsl(${Math.round(hue)} 58% 36%)`,
      onAccent: "#ffffff",
      tintLight: `hsl(${Math.round(hue)} 45% 96%)`,
      tintBorderLight: `hsl(${Math.round(hue)} 38% 82%)`,
      inkLight: `hsl(${Math.round(hue)} 62% 28%)`,
      tintDark: `hsl(${Math.round(hue)} 28% 15%)`,
      tintBorderDark: `hsl(${Math.round(hue)} 35% 30%)`,
      inkDark: `hsl(${Math.round(hue)} 72% 76%)`
    };
  }

  function getColorSpec(colorId) {
    const found = COLOR_PALETTE.find((c) => c.id === colorId);
    if (found) return found;
    if (typeof colorId === "string" && colorId.startsWith("dyn-")) {
      const idx = parseInt(colorId.slice(4), 10);
      if (Number.isFinite(idx)) return buildDynamicColor(idx);
    }
    return COLOR_PALETTE[0];
  }

  /* State */
  let state = {
    players: [],
    history: [],
    sortByScore: false,
    historyOpen: false,
    theme: "oak",
    nextId: 3,
    savedAt: null
  };

  let storageBackend = "checking"; /* "localStorage" | "indexedDB" | "windowName" | "memory" */
  let undoStack = [];
  let activeColorPopoverId = null;
  let editingNameId = null;
  let editingScoreId = null;
  let lastAnimatedPlayerId = null;
  let lastAnimatedDelta = 0;

  /* DOM refs */
  const playersGrid = document.getElementById("playersGrid");
  const emptyBoard = document.getElementById("emptyBoard");
  const playerCountBadge = document.getElementById("playerCountBadge");
  const leaderStrip = document.getElementById("leaderStrip");
  const addPlayerBtn = document.getElementById("addPlayerBtn");
  const emptyAddBtn = document.getElementById("emptyAddBtn");
  const undoBtn = document.getElementById("undoBtn");
  const sortBtn = document.getElementById("sortBtn");
  const historyToggleBtn = document.getElementById("historyToggleBtn");
  const historyDrawer = document.getElementById("historyDrawer");
  const historyList = document.getElementById("historyList");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");
  const resetScoresBtn = document.getElementById("resetScoresBtn");
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const themeIcon = document.getElementById("themeIcon");
  const resetDialog = document.getElementById("resetDialog");
  const cancelResetBtn = document.getElementById("cancelResetBtn");
  const confirmResetBtn = document.getElementById("confirmResetBtn");
  const factoryResetBtn = document.getElementById("factoryResetBtn");
  const factoryResetDialog = document.getElementById("factoryResetDialog");
  const cancelFactoryResetBtn = document.getElementById("cancelFactoryResetBtn");
  const confirmFactoryResetBtn = document.getElementById("confirmFactoryResetBtn");
  const exportBtn = document.getElementById("exportBtn");
  const importBtn = document.getElementById("importBtn");
  const importFileInput = document.getElementById("importFileInput");
  const saveStatus = document.getElementById("saveStatus");
  const saveStatusIcon = document.getElementById("saveStatusIcon");
  const saveStatusText = document.getElementById("saveStatusText");
  const toastRegion = document.getElementById("toastRegion");

  /* Helpers */
  function formatNumber(n) {
    return new Intl.NumberFormat("hu-HU").format(n);
  }

  function formatTime(ts) {
    const d = new Date(ts);
    return d.toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });
  }

  function pickUnusedColorId(players) {
    const used = new Set(players.map((p) => p.colorId));
    for (const c of COLOR_PALETTE) {
      if (!used.has(c.id)) return c.id;
    }
    let idx = COLOR_PALETTE.length;
    while (used.has(`dyn-${idx}`)) idx += 1;
    return `dyn-${idx}`;
  }

  function cloneSnapshot() {
    return {
      players: state.players.map((p) => ({ ...p })),
      history: state.history.map((h) => ({ ...h })),
      nextId: state.nextId
    };
  }

  function pushUndoSnapshot() {
    undoStack.push(cloneSnapshot());
    if (undoStack.length > MAX_UNDO) {
      undoStack.shift();
    }
  }

  /* Per-device persistent storage helpers (localStorage -> IndexedDB -> window.name) */
  function openIdb() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("No IndexedDB"));
        return;
      }
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error("IDB open failed"));
      } catch (err) {
        reject(err);
      }
    });
  }

  async function idbRead() {
    const db = await openIdb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        db.close();
        resolve(req.result || null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  }

  async function idbWrite(payload) {
    const db = await openIdb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(payload, IDB_RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  }

  function updateSaveStatusUI() {
    if (!saveStatus || !saveStatusText || !saveStatusIcon) return;
    if (storageBackend === "localStorage" || storageBackend === "indexedDB") {
      saveStatus.classList.remove("is-warning");
      saveStatusIcon.innerHTML = '<use href="#i-device-floppy"/>';
      const timeSuffix = state.savedAt ? ` (${formatTime(state.savedAt)})` : "";
      saveStatusText.textContent = `Mentve ezen az eszközön${timeSuffix}`;
    } else if (storageBackend === "windowName") {
      saveStatus.classList.add("is-warning");
      saveStatusIcon.innerHTML = '<use href="#i-alert"/>';
      saveStatusText.textContent = "Csak ezen a lapon mentve (használd a fájlmentést)";
    } else {
      saveStatus.classList.add("is-warning");
      saveStatusIcon.innerHTML = '<use href="#i-alert"/>';
      saveStatusText.textContent = "Helyi mentés blokkolva (használd a fájlmentést)";
    }
  }

  function normalizeLoadedState(parsed, defaultTheme) {
    if (!parsed || !Array.isArray(parsed.players)) return null;
    const players = parsed.players
      .filter((p) => p && typeof p.id === "number")
      .map((p) => ({
        id: p.id,
        name: typeof p.name === "string" && p.name.trim() ? p.name.trim().slice(0, 32) : `Játékos ${p.id}`,
        score: Number.isFinite(Number(p.score))
          ? Math.max(-SCORE_LIMIT, Math.min(SCORE_LIMIT, Math.trunc(Number(p.score))))
          : 0,
        colorId: typeof p.colorId === "string" ? p.colorId : COLOR_PALETTE[0].id
      }));

    const seenColors = new Set();
    players.forEach((p) => {
      if (seenColors.has(p.colorId)) {
        p.colorId = pickUnusedColorId(players.filter((x) => x !== p));
      }
      seenColors.add(p.colorId);
    });

    return {
      players,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, MAX_HISTORY) : [],
      sortByScore: Boolean(parsed.sortByScore),
      historyOpen: Boolean(parsed.historyOpen),
      theme: parsed.theme === "walnut" || parsed.theme === "oak" ? parsed.theme : defaultTheme,
      nextId:
        typeof parsed.nextId === "number" && parsed.nextId > 0
          ? parsed.nextId
          : players.reduce((m, p) => Math.max(m, p.id), 0) + 1,
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : null
    };
  }

  function saveState() {
    state.savedAt = Date.now();
    const serialized = JSON.stringify(state);
    let savedLocally = false;

    try {
      localStorage.setItem(STORAGE_KEY, serialized);
      storageBackend = "localStorage";
      savedLocally = true;
    } catch (_) {
      /* Try IndexedDB or window.name fallback */
    }

    /* Also mirror to IndexedDB asynchronously for extra resilience on this device */
    idbWrite(serialized)
      .then(() => {
        if (!savedLocally) {
          storageBackend = "indexedDB";
          updateSaveStatusUI();
        }
      })
      .catch(() => {
        if (!savedLocally) {
          try {
            window.name = WINDOW_NAME_PREFIX + serialized;
            storageBackend = "windowName";
          } catch (_) {
            storageBackend = "memory";
          }
          updateSaveStatusUI();
        }
      });

    if (savedLocally) {
      updateSaveStatusUI();
    }
  }

  function createDefaultPlayers() {
    return [
      { id: 1, name: "1. játékos", score: 0, colorId: "crimson" },
      { id: 2, name: "2. játékos", score: 0, colorId: "cobalt" }
    ];
  }

  function getDefaultTheme() {
    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    return prefersDark ? "walnut" : "oak";
  }

  async function loadState() {
    const defaultTheme = getDefaultTheme();
    let loaded = null;

    /* 1. Try localStorage (fast, synchronous, per-device) */
    try {
      const testKey = "__wood_sb_probe__";
      localStorage.setItem(testKey, "1");
      localStorage.removeItem(testKey);
      storageBackend = "localStorage";
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        loaded = normalizeLoadedState(JSON.parse(raw), defaultTheme);
      }
    } catch (_) {
      storageBackend = "memory";
    }

    /* 2. If nothing in localStorage (or blocked), try IndexedDB on this device */
    if (!loaded) {
      try {
        const idbRaw = await idbRead();
        if (typeof idbRaw === "string") {
          const parsed = normalizeLoadedState(JSON.parse(idbRaw), defaultTheme);
          if (parsed) {
            loaded = parsed;
            if (storageBackend !== "localStorage") storageBackend = "indexedDB";
          }
        }
      } catch (_) {
        /* Ignore IDB unavailability on restricted origins */
      }
    }

    /* 3. Fallback: same-tab reload via window.name */
    if (!loaded && typeof window.name === "string" && window.name.startsWith(WINDOW_NAME_PREFIX)) {
      try {
        const parsed = normalizeLoadedState(
          JSON.parse(window.name.slice(WINDOW_NAME_PREFIX.length)),
          defaultTheme
        );
        if (parsed) {
          loaded = parsed;
          if (storageBackend === "memory") storageBackend = "windowName";
        }
      } catch (_) {
        /* Ignore malformed window.name */
      }
    }

    if (loaded) {
      state = loaded;
      return;
    }

    state = {
      players: createDefaultPlayers(),
      history: [],
      sortByScore: false,
      historyOpen: false,
      theme: defaultTheme,
      nextId: 3,
      savedAt: null
    };
    saveState();
  }

  function addHistoryEntry(text, colorId) {
    state.history.unshift({
      id: Date.now() + Math.random(),
      text,
      colorId,
      time: Date.now()
    });
    if (state.history.length > MAX_HISTORY) {
      state.history.length = MAX_HISTORY;
    }
  }

  /* Toast notifications (Undo toast pauses auto-dismiss on hover/focus) */
  let toastTimer = null;

  function showToast(message, options = {}) {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    toastRegion.innerHTML = "";

    const toast = document.createElement("div");
    toast.className = "toast";

    const textSpan = document.createElement("span");
    textSpan.textContent = message;
    toast.appendChild(textSpan);

    if (options.undo) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toast-undo-btn";
      btn.textContent = "Visszavonás";
      btn.addEventListener("click", () => {
        dismissToast(toast);
        performUndo();
      });
      toast.appendChild(btn);
    }

    toastRegion.appendChild(toast);

    const duration = options.undo ? 6000 : 2800;
    let remaining = duration;
    let startedAt = Date.now();

    function scheduleDismiss() {
      startedAt = Date.now();
      toastTimer = setTimeout(() => dismissToast(toast), remaining);
    }

    function pauseDismiss() {
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
        remaining = Math.max(1200, remaining - (Date.now() - startedAt));
      }
    }

    toast.addEventListener("mouseenter", pauseDismiss);
    toast.addEventListener("mouseleave", scheduleDismiss);
    toast.addEventListener("focusin", pauseDismiss);
    toast.addEventListener("focusout", scheduleDismiss);

    scheduleDismiss();
  }

  function dismissToast(toastEl) {
    if (!toastEl || !toastEl.isConnected) return;
    toastEl.classList.add("is-leaving");
    setTimeout(() => {
      if (toastEl.isConnected) toastEl.remove();
    }, 130);
  }

  /* Core Actions */
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const isWalnut = state.theme === "walnut";
    themeIcon.innerHTML = `<use href="#${isWalnut ? "i-sun" : "i-moon"}"/>`;
    themeToggleBtn.setAttribute(
      "aria-label",
      isWalnut ? "Világos tölgyfa háttérre váltás" : "Sötét diófa háttérre váltás"
    );
    themeToggleBtn.title = isWalnut ? "Váltás világos tölgyre" : "Váltás sötét dióra";
  }

  function toggleTheme() {
    state.theme = state.theme === "oak" ? "walnut" : "oak";
    applyTheme();
    saveState();
    renderPlayers();
  }

  function addPlayer() {
    pushUndoSnapshot();
    const id = state.nextId++;
    const colorId = pickUnusedColorId(state.players);
    const nextNumber = state.players.length + 1;
    const player = {
      id,
      name: `${nextNumber}. játékos`,
      score: 0,
      colorId
    };
    state.players.push(player);
    addHistoryEntry(`${player.name} hozzáadva`, colorId);
    saveState();
    render();

    /* Gently bring new card into view on mobile/long boards */
    const newCard = playersGrid.querySelector(`[data-player-id="${id}"]`);
    if (newCard) {
      newCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function removePlayer(playerId) {
    const idx = state.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;
    const removed = state.players[idx];

    pushUndoSnapshot();
    if (activeColorPopoverId === playerId) activeColorPopoverId = null;
    if (editingNameId === playerId) editingNameId = null;
    if (editingScoreId === playerId) editingScoreId = null;

    state.players.splice(idx, 1);
    addHistoryEntry(`${removed.name} eltávolítva (${formatNumber(removed.score)} pont)`, removed.colorId);
    saveState();
    render();
    showToast(`"${removed.name}" eltávolítva.`, { undo: true });
  }

  function updateScore(playerId, delta, sourceLabel) {
    const player = state.players.find((p) => p.id === playerId);
    if (!player || delta === 0) return;

    const nextScore = Math.max(-SCORE_LIMIT, Math.min(SCORE_LIMIT, player.score + delta));
    const appliedDelta = nextScore - player.score;
    if (appliedDelta === 0) return;

    pushUndoSnapshot();
    const prev = player.score;
    player.score = nextScore;
    lastAnimatedPlayerId = playerId;
    lastAnimatedDelta = appliedDelta;

    const sign = appliedDelta > 0 ? "+" : "";
    const detail = sourceLabel ? ` (${sourceLabel})` : "";
    addHistoryEntry(
      `${player.name}: ${sign}${formatNumber(appliedDelta)} (${formatNumber(prev)} -> ${formatNumber(nextScore)})${detail}`,
      player.colorId
    );
    saveState();
    render();
  }

  function setExactScore(playerId, exactValue) {
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return;

    const clamped = Math.max(-SCORE_LIMIT, Math.min(SCORE_LIMIT, exactValue));
    const diff = clamped - player.score;
    editingScoreId = null;

    if (diff === 0) {
      render();
      return;
    }

    pushUndoSnapshot();
    const prev = player.score;
    player.score = clamped;
    lastAnimatedPlayerId = playerId;
    lastAnimatedDelta = diff;

    addHistoryEntry(
      `${player.name}: beírva ${formatNumber(clamped)} (előző: ${formatNumber(prev)})`,
      player.colorId
    );
    saveState();
    render();
  }

  function renamePlayer(playerId, newName) {
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return;
    const trimmed = newName.trim();
    if (!trimmed) return;

    editingNameId = null;
    if (trimmed === player.name) {
      render();
      return;
    }

    pushUndoSnapshot();
    const oldName = player.name;
    player.name = trimmed;
    addHistoryEntry(`Átnevezés: ${oldName} -> ${trimmed}`, player.colorId);
    saveState();
    render();
  }

  function changePlayerColor(playerId, targetColorId) {
    const player = state.players.find((p) => p.id === playerId);
    if (!player) return;
    activeColorPopoverId = null;

    if (player.colorId === targetColorId) {
      render();
      return;
    }

    pushUndoSnapshot();
    const other = state.players.find((p) => p.id !== playerId && p.colorId === targetColorId);
    if (other) {
      const prevColor = player.colorId;
      player.colorId = targetColorId;
      other.colorId = prevColor;
      addHistoryEntry(`Színcsere: ${player.name} és ${other.name}`, targetColorId);
      saveState();
      render();
      showToast(`Szín felcserélve: ${player.name} és ${other.name}.`);
    } else {
      player.colorId = targetColorId;
      saveState();
      render();
    }
  }

  function resetAllScores() {
    const hasNonZero = state.players.some((p) => p.score !== 0);
    if (!hasNonZero) return;

    pushUndoSnapshot();
    state.players.forEach((p) => {
      p.score = 0;
    });
    addHistoryEntry("Minden pont nullázva", COLOR_PALETTE[0].id);
    saveState();
    render();
    showToast("Minden pontszám 0-ra állítva.", { undo: true });
  }

  function performUndo() {
    if (undoStack.length === 0) return;
    const prev = undoStack.pop();
    state.players = prev.players;
    state.history = prev.history;
    state.nextId = prev.nextId;
    activeColorPopoverId = null;
    editingNameId = null;
    editingScoreId = null;
    lastAnimatedPlayerId = null;
    saveState();
    render();
    showToast("Utolsó lépés visszavonva.");
  }

  /* Leader computation */
  function getLeaders() {
    if (state.players.length === 0) return [];
    let maxScore = -Infinity;
    for (const p of state.players) {
      if (p.score > maxScore) maxScore = p.score;
    }
    const leaders = state.players.filter((p) => p.score === maxScore);
    if (leaders.length === state.players.length && state.players.length > 1) {
      return []; /* All tied */
    }
    return leaders;
  }

  /* Render Header Status */
  function renderHeaderStatus() {
    const count = state.players.length;
    playerCountBadge.textContent = `${count} játékos`;

    undoBtn.disabled = undoStack.length === 0;
    resetScoresBtn.disabled = !state.players.some((p) => p.score !== 0);
    sortBtn.setAttribute("aria-pressed", String(state.sortByScore));

    leaderStrip.innerHTML = "";
    if (count === 0) {
      const span = document.createElement("span");
      span.className = "leader-muted";
      span.textContent = "Nincs aktív játékos";
      leaderStrip.appendChild(span);
      return;
    }

    const leaders = getLeaders();
    if (leaders.length === 0) {
      const span = document.createElement("span");
      span.className = "leader-muted";
      const tiedScore = state.players[0].score;
      span.textContent =
        tiedScore === 0
          ? "Döntetlen állás (0 pont)"
          : `Döntetlen az élen (${formatNumber(tiedScore)} pont)`;
      leaderStrip.appendChild(span);
      return;
    }

    const trophy = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    trophy.setAttribute("class", "icon");
    trophy.setAttribute("aria-hidden", "true");
    trophy.innerHTML = '<use href="#i-trophy"/>';
    leaderStrip.appendChild(trophy);

    const label = document.createElement("span");
    label.textContent = leaders.length === 1 ? "Vezet:" : "Holtvágány az élen:";
    leaderStrip.appendChild(label);

    leaders.slice(0, 3).forEach((leader) => {
      const spec = getColorSpec(leader.colorId);
      const chip = document.createElement("span");
      chip.className = "leader-chip";

      const dot = document.createElement("span");
      dot.className = "leader-dot";
      dot.style.backgroundColor = spec.accent;
      chip.appendChild(dot);

      const text = document.createElement("span");
      text.textContent = `${leader.name} (${formatNumber(leader.score)})`;
      chip.appendChild(text);

      leaderStrip.appendChild(chip);
    });
  }

  /* Render History List */
  function renderHistory() {
    historyList.innerHTML = "";
    if (state.history.length === 0) {
      const li = document.createElement("li");
      li.className = "history-empty";
      li.textContent = "Még nem történt pontozás ebben a játékban.";
      historyList.appendChild(li);
      clearHistoryBtn.hidden = true;
      return;
    }

    clearHistoryBtn.hidden = false;
    state.history.forEach((entry) => {
      const li = document.createElement("li");
      li.className = "history-item";

      const main = document.createElement("div");
      main.className = "history-item-main";

      const dot = document.createElement("span");
      dot.className = "history-dot";
      dot.style.backgroundColor = getColorSpec(entry.colorId).accent;
      main.appendChild(dot);

      const text = document.createElement("span");
      text.className = "history-text";
      text.textContent = entry.text;
      main.appendChild(text);

      const time = document.createElement("span");
      time.className = "history-meta";
      time.textContent = formatTime(entry.time);

      li.appendChild(main);
      li.appendChild(time);
      historyList.appendChild(li);
    });
  }

  function syncColorPopovers() {
    playersGrid.querySelectorAll(".player-card").forEach((card) => {
      const id = Number(card.dataset.playerId);
      const isOpen = activeColorPopoverId === id;
      const popover = card.querySelector(".color-popover");
      const trigger = card.querySelector(".color-trigger");
      if (popover) popover.hidden = !isOpen;
      if (trigger) trigger.setAttribute("aria-expanded", String(isOpen));
    });
  }

  /* Build Player Card */
  function createPlayerCard(player, isLeader) {
    const spec = getColorSpec(player.colorId);
    const isDark = state.theme === "walnut";

    const card = document.createElement("article");
    card.className = `player-card${isLeader ? " is-leader" : ""}`;
    card.dataset.playerId = String(player.id);
    card.style.setProperty("--player-accent", spec.accent);
    card.style.setProperty("--player-on-accent", spec.onAccent);
    card.style.setProperty("--player-tint", isDark ? spec.tintDark : spec.tintLight);
    card.style.setProperty("--player-tint-border", isDark ? spec.tintBorderDark : spec.tintBorderLight);
    card.style.setProperty("--player-ink", isDark ? spec.inkDark : spec.inkLight);

    /* Header */
    const header = document.createElement("div");
    header.className = "player-header";

    const colorBtn = document.createElement("button");
    colorBtn.type = "button";
    colorBtn.className = "color-trigger";
    colorBtn.title = `Szín választása (${spec.name})`;
    colorBtn.setAttribute("aria-label", `${player.name} színének módosítása (${spec.name})`);
    colorBtn.setAttribute("aria-expanded", String(activeColorPopoverId === player.id));
    colorBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-palette"/></svg>';
    colorBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      activeColorPopoverId = activeColorPopoverId === player.id ? null : player.id;
      syncColorPopovers();
    });
    header.appendChild(colorBtn);

    const nameWrap = document.createElement("div");
    nameWrap.className = "player-name-wrap";

    if (editingNameId === player.id) {
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.className = "player-name-input";
      nameInput.value = player.name;
      nameInput.maxLength = 32;
      nameInput.setAttribute("aria-label", "Játékos neve");

      let committed = false;
      const commit = () => {
        if (committed) return;
        committed = true;
        const val = nameInput.value.trim();
        if (!val) {
          editingNameId = null;
          showToast("A név nem lehet üres, az előző név megmaradt.");
          renderPlayers();
          return;
        }
        renamePlayer(player.id, val);
      };

      nameInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          committed = true;
          editingNameId = null;
          renderPlayers();
        }
      });
      nameInput.addEventListener("blur", commit);
      nameWrap.appendChild(nameInput);

      queueMicrotask(() => {
        nameInput.focus();
        nameInput.select();
      });
    } else {
      const nameBtn = document.createElement("button");
      nameBtn.type = "button";
      nameBtn.className = "player-name-btn";
      nameBtn.title = "Kattints az átnevezéshez";
      nameBtn.setAttribute("aria-label", `${player.name} átnevezése`);

      const nameText = document.createElement("span");
      nameText.className = "player-name-text";
      nameText.textContent = player.name;

      const editIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      editIcon.setAttribute("class", "icon player-name-edit-icon");
      editIcon.setAttribute("aria-hidden", "true");
      editIcon.innerHTML = '<use href="#i-pencil"/>';

      nameBtn.appendChild(nameText);
      nameBtn.appendChild(editIcon);
      nameBtn.addEventListener("click", () => {
        editingNameId = player.id;
        editingScoreId = null;
        activeColorPopoverId = null;
        renderPlayers();
      });
      nameWrap.appendChild(nameBtn);
    }

    header.appendChild(nameWrap);

    if (isLeader) {
      const badge = document.createElement("span");
      badge.className = "leader-pill";
      badge.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-trophy"/></svg><span>1.</span>';
      header.appendChild(badge);
    }

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "remove-player-btn";
    removeBtn.title = `${player.name} eltávolítása`;
    removeBtn.setAttribute("aria-label", `${player.name} eltávolítása`);
    removeBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-trash"/></svg>';
    removeBtn.addEventListener("click", () => {
      card.classList.add("is-removing");
      setTimeout(() => removePlayer(player.id), 115);
    });
    header.appendChild(removeBtn);

    card.appendChild(header);

    /* Color picker popover */
    const popover = document.createElement("div");
    popover.className = "color-popover";
    popover.hidden = activeColorPopoverId !== player.id;
    popover.addEventListener("click", (e) => e.stopPropagation());

    const popTitle = document.createElement("p");
    popTitle.className = "color-popover-title";
    popTitle.textContent = "Játékos színe";
    popover.appendChild(popTitle);

    const swatches = document.createElement("div");
    swatches.className = "color-swatches";
    swatches.setAttribute("role", "radiogroup");
    swatches.setAttribute("aria-label", `${player.name} színválasztó`);

    COLOR_PALETTE.forEach((c) => {
      const owner = state.players.find((p) => p.id !== player.id && p.colorId === c.id);
      const isSelected = player.colorId === c.id;
      const swatch = document.createElement("button");
      swatch.type = "button";
      swatch.className = `color-swatch${owner ? " is-taken" : ""}`;
      swatch.style.backgroundColor = c.accent;
      swatch.setAttribute("role", "radio");
      swatch.setAttribute("aria-checked", String(isSelected));
      swatch.title = owner ? `${c.name} (${owner.name} színe, kattintásra csere)` : c.name;
      swatch.setAttribute("aria-label", owner ? `${c.name}, jelenleg ${owner.name} használja, csere` : c.name);
      if (isSelected) {
        swatch.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-check"/></svg>';
      }
      swatch.addEventListener("click", () => changePlayerColor(player.id, c.id));
      swatches.appendChild(swatch);
    });

    popover.appendChild(swatches);

    const popNote = document.createElement("p");
    popNote.className = "color-popover-note";
    popNote.textContent = "A ponttal jelölt színek foglaltak (kattintásra csere).";
    popover.appendChild(popNote);
    card.appendChild(popover);

    /* Body */
    const body = document.createElement("div");
    body.className = "player-body";

    /* Score Stage */
    const stage = document.createElement("div");
    stage.className = "score-stage";

    if (editingScoreId === player.id) {
      const form = document.createElement("form");
      form.className = "score-editor-form";
      form.noValidate = true;

      const scoreInput = document.createElement("input");
      scoreInput.type = "text";
      scoreInput.inputMode = "numeric";
      scoreInput.className = "score-exact-input";
      scoreInput.value = String(player.score);
      scoreInput.setAttribute("aria-label", `${player.name} pontos pontszáma`);

      const errEl = document.createElement("div");
      errEl.className = "field-error";
      errEl.hidden = true;
      errEl.id = `score-err-${player.id}`;
      scoreInput.setAttribute("aria-describedby", errEl.id);

      const okBtn = document.createElement("button");
      okBtn.type = "submit";
      okBtn.className = "score-editor-btn confirm";
      okBtn.title = "Pontszám mentése";
      okBtn.setAttribute("aria-label", "Pontszám mentése");
      okBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-check"/></svg>';

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "score-editor-btn";
      cancelBtn.title = "Mégse";
      cancelBtn.setAttribute("aria-label", "Szerkesztés megszakítása");
      cancelBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-x"/></svg>';
      cancelBtn.addEventListener("click", () => {
        editingScoreId = null;
        renderPlayers();
      });

      scoreInput.addEventListener("input", () => {
        if (!errEl.hidden) {
          errEl.hidden = true;
          scoreInput.removeAttribute("aria-invalid");
        }
      });

      scoreInput.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          editingScoreId = null;
          renderPlayers();
        }
      });

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const cleaned = scoreInput.value.trim().replace(/\s+/g, "");
        if (!/^-?\d+$/.test(cleaned)) {
          scoreInput.setAttribute("aria-invalid", "true");
          errEl.innerHTML =
            '<svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><span>Adj meg egy egész számot (pl. 25 vagy -5).</span>';
          errEl.hidden = false;
          scoreInput.focus();
          return;
        }
        const parsed = parseInt(cleaned, 10);
        if (!Number.isSafeInteger(parsed) || Math.abs(parsed) > SCORE_LIMIT) {
          scoreInput.setAttribute("aria-invalid", "true");
          errEl.innerHTML =
            '<svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><span>A szám túl nagy (legfeljebb 9 999 999).</span>';
          errEl.hidden = false;
          scoreInput.focus();
          return;
        }
        setExactScore(player.id, parsed);
      });

      form.appendChild(scoreInput);
      form.appendChild(okBtn);
      form.appendChild(cancelBtn);
      stage.appendChild(form);
      stage.appendChild(errEl);

      queueMicrotask(() => {
        scoreInput.focus();
        scoreInput.select();
      });
    } else {
      const scoreBtn = document.createElement("button");
      scoreBtn.type = "button";
      scoreBtn.className = "score-display-btn";
      scoreBtn.textContent = formatNumber(player.score);
      scoreBtn.title = "Kattints a pontos pontszám beírásához";
      scoreBtn.setAttribute("aria-label", `${player.name} pontszáma: ${player.score}. Kattints a szerkesztéshez.`);

      if (lastAnimatedPlayerId === player.id && lastAnimatedDelta !== 0) {
        scoreBtn.classList.add(lastAnimatedDelta > 0 ? "bump-up" : "bump-down");

        const floatEl = document.createElement("span");
        floatEl.className = `delta-float ${lastAnimatedDelta > 0 ? "positive" : "negative"}`;
        floatEl.textContent = `${lastAnimatedDelta > 0 ? "+" : ""}${formatNumber(lastAnimatedDelta)}`;
        floatEl.setAttribute("aria-hidden", "true");
        stage.appendChild(floatEl);
      }

      scoreBtn.addEventListener("click", () => {
        editingScoreId = player.id;
        editingNameId = null;
        activeColorPopoverId = null;
        renderPlayers();
      });

      const hint = document.createElement("span");
      hint.className = "score-edit-hint";
      hint.textContent = "Kattints a számra a közvetlen beíráshoz";

      stage.appendChild(scoreBtn);
      stage.appendChild(hint);
    }

    body.appendChild(stage);

    /* Quick +/- step buttons */
    const stepsRow = document.createElement("div");
    stepsRow.className = "quick-steps";
    stepsRow.setAttribute("role", "group");
    stepsRow.setAttribute("aria-label", `${player.name} gyors pont módosítás`);

    const steps = [-5, -1, 1, 5];
    steps.forEach((step) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `step-btn ${step > 0 ? "step-add" : "step-sub"}`;
      btn.textContent = step > 0 ? `+${step}` : `${step}`;
      btn.setAttribute(
        "aria-label",
        step > 0
          ? `${step} pont hozzáadása (${player.name})`
          : `${Math.abs(step)} pont elvonása (${player.name})`
      );
      btn.addEventListener("click", () => updateScore(player.id, step));
      stepsRow.appendChild(btn);
    });
    body.appendChild(stepsRow);

    /* Custom delta entry (type amount to add or subtract) */
    const customWrap = document.createElement("div");
    customWrap.className = "custom-entry";

    const customLabel = document.createElement("label");
    customLabel.className = "custom-entry-label";
    customLabel.htmlFor = `custom-pts-${player.id}`;
    customLabel.textContent = "Egyéni pont hozzáadása vagy elvonása";
    customWrap.appendChild(customLabel);

    const customRow = document.createElement("div");
    customRow.className = "custom-entry-row";

    const customInput = document.createElement("input");
    customInput.type = "text";
    customInput.inputMode = "numeric";
    customInput.id = `custom-pts-${player.id}`;
    customInput.className = "custom-input";
    customInput.placeholder = "pl. 10";
    customInput.autocomplete = "off";

    const customErr = document.createElement("div");
    customErr.className = "field-error";
    customErr.id = `custom-err-${player.id}`;
    customErr.hidden = true;
    customInput.setAttribute("aria-describedby", customErr.id);

    function applyCustom(direction) {
      const raw = customInput.value.trim().replace(/\s+/g, "");
      if (!raw) {
        customInput.setAttribute("aria-invalid", "true");
        customErr.innerHTML =
          '<svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><span>Írj be egy számot előbb (pl. 10).</span>';
        customErr.hidden = false;
        customInput.focus();
        return;
      }
      if (!/^\d+$/.test(raw)) {
        customInput.setAttribute("aria-invalid", "true");
        customErr.innerHTML =
          '<svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><span>Csak pozitív egész számot írj ide, az előjelet a gomb adja.</span>';
        customErr.hidden = false;
        customInput.focus();
        return;
      }
      const val = parseInt(raw, 10);
      if (val === 0) {
        customInput.setAttribute("aria-invalid", "true");
        customErr.innerHTML =
          '<svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><span>Adj meg 0-nál nagyobb pontszámot.</span>';
        customErr.hidden = false;
        customInput.focus();
        return;
      }
      if (val > SCORE_LIMIT) {
        customInput.setAttribute("aria-invalid", "true");
        customErr.innerHTML =
          '<svg class="icon" aria-hidden="true"><use href="#i-alert"/></svg><span>Túl nagy érték (legfeljebb 9 999 999).</span>';
        customErr.hidden = false;
        customInput.focus();
        return;
      }
      customInput.value = "";
      customErr.hidden = true;
      customInput.removeAttribute("aria-invalid");
      updateScore(player.id, direction * val, "egyéni");
    }

    customInput.addEventListener("input", () => {
      if (!customErr.hidden) {
        customErr.hidden = true;
        customInput.removeAttribute("aria-invalid");
      }
    });

    customInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyCustom(e.shiftKey ? -1 : 1);
      }
    });

    const subCustomBtn = document.createElement("button");
    subCustomBtn.type = "button";
    subCustomBtn.className = "custom-op-btn op-sub";
    subCustomBtn.title = "Beírt pont elvonása";
    subCustomBtn.setAttribute("aria-label", `Beírt pont elvonása (${player.name})`);
    subCustomBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-minus"/></svg>';
    subCustomBtn.addEventListener("click", () => applyCustom(-1));

    const addCustomBtn = document.createElement("button");
    addCustomBtn.type = "button";
    addCustomBtn.className = "custom-op-btn op-add";
    addCustomBtn.title = "Beírt pont hozzáadása (Enter)";
    addCustomBtn.setAttribute("aria-label", `Beírt pont hozzáadása (${player.name})`);
    addCustomBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-plus"/></svg>';
    addCustomBtn.addEventListener("click", () => applyCustom(1));

    customRow.appendChild(subCustomBtn);
    customRow.appendChild(customInput);
    customRow.appendChild(addCustomBtn);
    customWrap.appendChild(customRow);
    customWrap.appendChild(customErr);
    body.appendChild(customWrap);

    card.appendChild(body);
    return card;
  }

  function renderPlayers() {
    playersGrid.innerHTML = "";

    if (state.players.length === 0) {
      emptyBoard.hidden = false;
      playersGrid.hidden = true;
      return;
    }

    emptyBoard.hidden = true;
    playersGrid.hidden = false;
    playersGrid.dataset.count = String(state.players.length);

    const leaders = new Set(getLeaders().map((l) => l.id));
    const ordered = state.sortByScore
      ? [...state.players].sort((a, b) => b.score - a.score || a.id - b.id)
      : state.players;

    const frag = document.createDocumentFragment();
    ordered.forEach((player) => {
      frag.appendChild(createPlayerCard(player, leaders.has(player.id)));
    });
    playersGrid.appendChild(frag);

    /* Clear one-shot bump animation flag after paint */
    lastAnimatedPlayerId = null;
    lastAnimatedDelta = 0;
  }

  function factoryResetDevice() {
    pushUndoSnapshot();
    state.players = createDefaultPlayers();
    state.history = [];
    state.sortByScore = false;
    state.nextId = 3;
    activeColorPopoverId = null;
    editingNameId = null;
    editingScoreId = null;
    saveState();
    render();
    showToast("Tábla visszaállítva alaphelyzetbe ezen az eszközön.", { undo: true });
  }

  function exportBoardToFile() {
    const payload = JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        players: state.players,
        history: state.history,
        sortByScore: state.sortByScore,
        theme: state.theme,
        nextId: state.nextId
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `pontszamlalo-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Állás elmentve JSON fájlba.");
  }

  function importBoardFromFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const normalized = normalizeLoadedState(parsed, state.theme);
        if (!normalized) {
          showToast("A kiválasztott fájl nem érvényes pontszámláló mentés.");
          return;
        }
        pushUndoSnapshot();
        state = normalized;
        activeColorPopoverId = null;
        editingNameId = null;
        editingScoreId = null;
        saveState();
        render();
        showToast("Mentés betöltve erre az eszközre.", { undo: true });
      } catch (_) {
        showToast("Nem sikerült beolvasni a fájlt (hibás JSON formátum).");
      }
    };
    reader.readAsText(file);
  }

  function render() {
    applyTheme();
    historyDrawer.setAttribute("data-open", String(state.historyOpen));
    historyToggleBtn.setAttribute("aria-expanded", String(state.historyOpen));
    renderHeaderStatus();
    renderHistory();
    renderPlayers();
    updateSaveStatusUI();
  }

  /* Event Wiring */
  addPlayerBtn.addEventListener("click", addPlayer);
  emptyAddBtn.addEventListener("click", addPlayer);
  undoBtn.addEventListener("click", performUndo);
  themeToggleBtn.addEventListener("click", toggleTheme);

  sortBtn.addEventListener("click", () => {
    state.sortByScore = !state.sortByScore;
    saveState();
    render();
    showToast(state.sortByScore ? "Rangsor szerinti rendezés bekapcsolva." : "Eredeti sorrend visszaállítva.");
  });

  historyToggleBtn.addEventListener("click", () => {
    state.historyOpen = !state.historyOpen;
    historyDrawer.setAttribute("data-open", String(state.historyOpen));
    historyToggleBtn.setAttribute("aria-expanded", String(state.historyOpen));
    saveState();
  });

  clearHistoryBtn.addEventListener("click", () => {
    if (state.history.length === 0) return;
    pushUndoSnapshot();
    state.history = [];
    saveState();
    renderHistory();
    renderHeaderStatus();
    showToast("Napló törölve.", { undo: true });
  });

  resetScoresBtn.addEventListener("click", () => {
    if (typeof resetDialog.showModal === "function") {
      resetDialog.showModal();
    } else {
      resetAllScores();
    }
  });

  cancelResetBtn.addEventListener("click", () => resetDialog.close());
  confirmResetBtn.addEventListener("click", () => {
    resetDialog.close();
    resetAllScores();
  });

  resetDialog.addEventListener("click", (e) => {
    if (e.target === resetDialog) resetDialog.close();
  });

  factoryResetBtn.addEventListener("click", () => {
    if (typeof factoryResetDialog.showModal === "function") {
      factoryResetDialog.showModal();
    } else {
      factoryResetDevice();
    }
  });

  cancelFactoryResetBtn.addEventListener("click", () => factoryResetDialog.close());
  confirmFactoryResetBtn.addEventListener("click", () => {
    factoryResetDialog.close();
    factoryResetDevice();
  });

  factoryResetDialog.addEventListener("click", (e) => {
    if (e.target === factoryResetDialog) factoryResetDialog.close();
  });

  exportBtn.addEventListener("click", exportBoardToFile);
  importBtn.addEventListener("click", () => {
    importFileInput.value = "";
    importFileInput.click();
  });
  importFileInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) importBoardFromFile(file);
  });

  /* Live sync across tabs on the same device */
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    try {
      const synced = normalizeLoadedState(JSON.parse(e.newValue), getDefaultTheme());
      if (synced) {
        state = synced;
        render();
      }
    } catch (_) {
      /* Ignore malformed external storage updates */
    }
  });

  /* Close open color popover on outside click or Escape */
  document.addEventListener("click", () => {
    if (activeColorPopoverId !== null) {
      activeColorPopoverId = null;
      syncColorPopovers();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeColorPopoverId !== null) {
      activeColorPopoverId = null;
      syncColorPopovers();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        performUndo();
      }
    }
  });

  /* Boot */
  loadState().then(() => render());
})();
