(() => {
  'use strict';

  /**
   * G1500: Gondola Clepsydra
   * Foundation: Responsive 2D Canvas, State Machine, Render Loop & Mountain Tramway Theme
   */

  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const MAX_DPR = 2;
  const MAX_DT = 0.05;
  const MATCH_EPSILON = 1e-9;
  const LANE_BUTTON_WIDTH = 82;
  const GATE_BUTTON_WIDTH = 76;
  const GATE_FEEDBACK_SHAKE = 3;

  const LEVEL_CONFIGS = Object.freeze({
    1: {
      number: 1,
      name: 'Level 1: Alpine Equilibrium',
      objective: 'Match V1 (65%) & V2 (50%), then open both gates.',
      dripRate: 1.1,
      targets: [0.65, 0.5],
      startingLevels: [0.2, 0.15],
      tolerance: 0.05,
      maxMistakes: 3,
    },
    2: {
      number: 2,
      name: 'Level 2: Twin Currents',
      objective: 'Match V1 (75%) & V2 (45%) (±3.5%) before levers submerge.',
      dripRate: 2.0,
      targets: [0.75, 0.45],
      startingLevels: [0.15, 0.1],
      tolerance: 0.035,
      maxMistakes: 3,
    },
  });

  const FAR_MOUNTAIN_POINTS = [
    [0, 455],
    [150, 330],
    [295, 405],
    [490, 235],
    [670, 370],
    [860, 265],
    [1045, 185],
    [1280, 320],
  ];
  const MID_MOUNTAIN_POINTS = [
    [0, 535],
    [185, 435],
    [375, 495],
    [595, 395],
    [790, 475],
    [1015, 340],
    [1280, 415],
  ];
  const NEAR_MOUNTAIN_POINTS = [
    [0, 615],
    [230, 565],
    [490, 635],
    [770, 585],
    [1020, 535],
    [1280, 585],
  ];
  const STAR_POSITIONS = [
    [110, 58, 1.3],
    [240, 92, 1.0],
    [380, 44, 1.5],
    [530, 76, 1.1],
    [690, 38, 1.4],
    [830, 68, 1.0],
    [1150, 52, 1.2],
    [1220, 95, 1.1],
  ];
  const TRAMWAY_STATIONS = Object.freeze({
    valley: Object.freeze({ x: 120, y: 495 }),
    pylon: Object.freeze({ x: 710, y: 345 }),
    summit: Object.freeze({ x: 1165, y: 225 }),
  });
  const INSTRUCTION_SECTIONS = [
    {
      title: '1. OBJECTIVE',
      body: 'Fill both target vessels (V1 & V2) to their dashed target lines, then open both gates.',
    },
    {
      title: '2. WATER-DRIP & TARGET MATCHING',
      body: 'Level 1: Click a vessel to route the siphon. Level 2: Press [Q]/[E] or click SIPHON ON/OFF to pause/resume each lane.',
    },
    {
      title: '3. GATE OPERATION',
      body: 'Press [1]/[2], [G], or click GATE 1 / GATE 2 when a vessel matches its target. 3 mistimed attempts = Game Over.',
    },
    {
      title: '4. LEVEL 2 HAZARDS: RISING WATER & CROSSWIND',
      body: 'Every 10s the waterline rises and submerges lower gate levers (upper siphons stay active). Crosswind sways both lanes.',
    },
    {
      title: '5. CONTROLS',
      body: 'Mouse: Click Vessel / Siphon / Gate   |   Keys: [Q]/[E] Siphons, [1]/[2]/[G] Gates, [P]/[Esc] Pause, [M] Sound',
    },
  ];

  const GAME_STATES = Object.freeze({
    BOOT: 'BOOT',
    TITLE: 'TITLE',
    INSTRUCTIONS: 'INSTRUCTIONS',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    VICTORY: 'VICTORY',
    GAME_OVER: 'GAME_OVER',
  });

  const THEME = Object.freeze({
    skyTop: '#08111b',
    skyMid: '#152b40',
    skyHorizon: '#3a5b73',
    sunGlow: 'rgba(247, 198, 130, 0.28)',
    sunCore: 'rgba(255, 228, 178, 0.45)',
    mistColor: 'rgba(195, 218, 235, 0.08)',
    mountainFar: '#1f384f',
    mountainFarShadow: '#16293b',
    mountainMid: '#15283a',
    mountainMidShadow: '#0f1e2c',
    mountainNear: '#0b1723',
    snowLit: '#e8f1f8',
    snowShade: '#9ab4c9',
    pineDark: '#091520',
    cableSteel: '#6d8497',
    cableHighlight: '#c4d4e0',
    stationConcrete: '#223344',
    stationConcreteLight: '#2f455a',
    stationSteel: '#465e73',
    stationDeck: '#192634',
    lanternGlow: 'rgba(255, 199, 115, 0.85)',
    gondolaBody: '#d96b38',
    gondolaBodyDark: '#a84c23',
    gondolaTrim: '#f2e8dc',
    gondolaGlass: '#8ecae6',
    gondolaInterior: '#ffe0a3',
    textPrimary: '#f2f6f9',
    textMuted: '#a6bac9',
    accentGold: '#eab676',
    accentCyan: '#6ec4db',
    panelBg: 'rgba(11, 21, 32, 0.72)',
    panelBorder: 'rgba(185, 202, 215, 0.24)',
  });

  const app = {
    canvas: null,
    ctx: null,
    dpr: 1,
    viewport: {
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    },
    state: GAME_STATES.BOOT,
    time: 0,
    lastTimestamp: 0,
    rafId: null,
    ambientT: 0.38,
    clepsydra: {
      x: 640,
      y: 555,
      active: true,
      sheaveAngle: 0,
      gearAngle: 0,
      pulleyAngle: 0,
      angularVelocity: 0.35,
      waterLevel: 0.62,
      waterPulse: 0,
      gateOpen: false,
    },
    siphon: {
      dripRate: 1.5, // drops per second (adjustable for timing puzzles)
      dripAccumulator: 0,
      flowPhase: 0,
      activeOutlet: 0,
      laneActive: [true, true],
      drops: [],
      vessels: [
        {
          id: 'V1',
          x: 470,
          y: 605,
          width: 40,
          height: 58,
          level: 0.28,
          displayLevel: 0.28,
          targetLevel: 0.7,
          matched: false,
          ripple: 0,
        },
        {
          id: 'V2',
          x: 810,
          y: 605,
          width: 40,
          height: 58,
          level: 0.22,
          displayLevel: 0.22,
          targetLevel: 0.55,
          matched: false,
          ripple: 0,
        },
      ],
      targetTolerance: 0.05,
    },
    gates: [
      {
        id: 1,
        isOpen: false,
        scored: false,
        openProgress: 0,
        feedbackType: 'none',
        feedbackTimer: 0,
        feedbackText: '',
      },
      {
        id: 2,
        isOpen: false,
        scored: false,
        openProgress: 0,
        feedbackType: 'none',
        feedbackTimer: 0,
        feedbackText: '',
      },
    ],
    level: {
      number: 1,
      name: 'Level 1: Alpine Equilibrium',
      objective: 'Match V1 (65%) & V2 (50%), then open both gates.',
      elapsedTime: 0,
      mistakes: 0,
      maxMistakes: 3,
      failureReason: '',
    },
    risingWater: {
      active: false,
      level: 0, // 0.0 (bottom) to 1.0 (submerges lower mechanical area)
      targetLevel: 0,
      stepTimer: 0,
      stepInterval: 10, // every 10 seconds
      maxHeight: 190,
      wavePhase: 0,
    },
    wind: {
      active: false,
      strength: 0,
      direction: 1,
      elapsed: 0,
      swayOffset: 0,
      gondolaSway: 0,
    },
    score: {
      total: 0,
      levelScore: 0,
      levelStartTotal: 0,
      lastBonusText: '',
      lastBonusTimer: 0,
      lastBonusColor: '#5eead4',
    },
    audio: {
      enabled: true,
      ctx: null,
      tickAccum: 0,
    },
    splashes: [],
  };

  /* -------------------------------------------------------------------------- */
  /*  Initialization & Viewport                                                 */
  /* -------------------------------------------------------------------------- */

  function init() {
    app.canvas = document.getElementById('game-canvas');
    if (!app.canvas) {
      throw new Error('Canvas element #game-canvas not found.');
    }

    app.ctx = app.canvas.getContext('2d');
    if (!app.ctx) {
      throw new Error('2D rendering context could not be initialized.');
    }

    handleResize();
    bindEvents();
    setState(GAME_STATES.TITLE);

    app.lastTimestamp = performance.now();
    app.rafId = requestAnimationFrame(loop);
  }

  function handleResize() {
    const rect = app.canvas.parentElement.getBoundingClientRect();
    const cssWidth = Math.max(1, Math.floor(rect.width));
    const cssHeight = Math.max(1, Math.floor(rect.height));

    app.dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    app.canvas.width = Math.floor(cssWidth * app.dpr);
    app.canvas.height = Math.floor(cssHeight * app.dpr);

    const scaleX = cssWidth / LOGICAL_WIDTH;
    const scaleY = cssHeight / LOGICAL_HEIGHT;
    const scale = Math.min(scaleX, scaleY);

    app.viewport.width = cssWidth;
    app.viewport.height = cssHeight;
    app.viewport.scale = scale;
    app.viewport.offsetX = (cssWidth - LOGICAL_WIDTH * scale) * 0.5;
    app.viewport.offsetY = (cssHeight - LOGICAL_HEIGHT * scale) * 0.5;
  }

  function bindEvents() {
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown);
    app.canvas.addEventListener('pointerdown', handlePointerDown);
  }

  function unlockAudio() {
    if (!app.audio.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        app.audio.ctx = new AudioCtx();
      }
    }
    if (app.audio.ctx && app.audio.ctx.state === 'suspended') {
      app.audio.ctx.resume().catch(() => {});
    }
  }

  function toggleSound() {
    app.audio.enabled = !app.audio.enabled;
  }

  function playTone(freqStart, freqEnd, duration, gainVal, type = 'sine', delay = 0) {
    if (!app.audio.enabled || !app.audio.ctx || app.audio.ctx.state !== 'running') return;
    const ctx = app.audio.ctx;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playDripSound() {
    playTone(880, 520, 0.06, 0.035, 'sine');
  }

  function playTickSound() {
    playTone(220, 180, 0.025, 0.015, 'triangle');
  }

  function playTargetMatchSound() {
    playTone(784, 784, 0.12, 0.05, 'sine');
  }

  function playGateOpenSound() {
    playTone(523, 523, 0.09, 0.06, 'sine', 0);
    playTone(659, 659, 0.13, 0.06, 'sine', 0.07);
  }

  function playErrorSound() {
    playTone(165, 115, 0.18, 0.06, 'sawtooth');
  }

  function playVictorySound() {
    playTone(523, 523, 0.1, 0.06, 'sine', 0);
    playTone(659, 659, 0.1, 0.06, 'sine', 0.09);
    playTone(784, 784, 0.2, 0.07, 'sine', 0.18);
  }

  function handleKeyDown(event) {
    unlockAudio();
    if (event.code === 'KeyM') {
      toggleSound();
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') {
      if (app.state === GAME_STATES.TITLE || app.state === GAME_STATES.INSTRUCTIONS) {
        event.preventDefault();
        startLevel(1);
      } else if (app.state === GAME_STATES.GAME_OVER) {
        event.preventDefault();
        retryLevel();
      } else if (app.state === GAME_STATES.VICTORY) {
        event.preventDefault();
        proceedFromVictory();
      } else if (app.state === GAME_STATES.PAUSED) {
        event.preventDefault();
        setState(GAME_STATES.PLAYING);
      }
    } else if (event.code === 'KeyI' && app.state === GAME_STATES.TITLE) {
      setState(GAME_STATES.INSTRUCTIONS);
    } else if (event.code === 'Escape' || event.code === 'KeyP') {
      if (app.state === GAME_STATES.INSTRUCTIONS) {
        setState(GAME_STATES.TITLE);
      } else if (app.state === GAME_STATES.PLAYING) {
        setState(GAME_STATES.PAUSED);
      } else if (app.state === GAME_STATES.PAUSED) {
        setState(GAME_STATES.PLAYING);
      }
    } else if (event.code === 'KeyR' && app.state !== GAME_STATES.TITLE) {
      if (app.state === GAME_STATES.INSTRUCTIONS) {
        setState(GAME_STATES.TITLE);
      } else {
        startLevel(1);
      }
    } else if (app.state === GAME_STATES.PLAYING) {
      if (event.code === 'Digit1' || event.code === 'Numpad1') {
        toggleGate(0);
      } else if (event.code === 'Digit2' || event.code === 'Numpad2') {
        toggleGate(1);
      } else if (event.code === 'KeyG') {
        toggleGate(app.siphon.activeOutlet);
      } else if (app.level.number === 2 && event.code === 'KeyQ') {
        toggleLaneSiphon(0);
      } else if (app.level.number === 2 && event.code === 'KeyE') {
        toggleLaneSiphon(1);
      }
    }
  }

  function handlePointerDown(event) {
    unlockAudio();
    const rect = app.canvas.getBoundingClientRect();
    const lx = (event.clientX - rect.left - app.viewport.offsetX) / app.viewport.scale;
    const ly = (event.clientY - rect.top - app.viewport.offsetY) / app.viewport.scale;

    if (app.state === GAME_STATES.TITLE) {
      const playBtn = { x: LOGICAL_WIDTH * 0.5 - 150, y: 315, w: 135, h: 38 };
      const instBtn = { x: LOGICAL_WIDTH * 0.5 + 15, y: 315, w: 135, h: 38 };
      if (lx >= playBtn.x && lx <= playBtn.x + playBtn.w && ly >= playBtn.y && ly <= playBtn.y + playBtn.h) {
        startLevel(1);
      } else if (lx >= instBtn.x && lx <= instBtn.x + instBtn.w && ly >= instBtn.y && ly <= instBtn.y + instBtn.h) {
        setState(GAME_STATES.INSTRUCTIONS);
      }
      return;
    }

    if (app.state === GAME_STATES.INSTRUCTIONS) {
      const backBtn = { x: LOGICAL_WIDTH * 0.5 - 150, y: 552, w: 130, h: 38 };
      const playBtn = { x: LOGICAL_WIDTH * 0.5 + 20, y: 552, w: 130, h: 38 };
      if (lx >= backBtn.x && lx <= backBtn.x + backBtn.w && ly >= backBtn.y && ly <= backBtn.y + backBtn.h) {
        setState(GAME_STATES.TITLE);
      } else if (lx >= playBtn.x && lx <= playBtn.x + playBtn.w && ly >= playBtn.y && ly <= playBtn.y + playBtn.h) {
        startLevel(1);
      }
      return;
    }

    if (app.state === GAME_STATES.VICTORY) {
      // Explicit button hitboxes prevent accidental transitions
      const nextBtn = { x: LOGICAL_WIDTH * 0.5 - 110, y: 390, w: 220, h: 42 };
      const replayBtn = { x: LOGICAL_WIDTH * 0.5 - 80, y: 446, w: 160, h: 34 };
      if (
        lx >= nextBtn.x &&
        lx <= nextBtn.x + nextBtn.w &&
        ly >= nextBtn.y &&
        ly <= nextBtn.y + nextBtn.h
      ) {
        proceedFromVictory();
      } else if (
        lx >= replayBtn.x &&
        lx <= replayBtn.x + replayBtn.w &&
        ly >= replayBtn.y &&
        ly <= replayBtn.y + replayBtn.h
      ) {
        retryLevel();
      } else {
        const restartBtn = { x: LOGICAL_WIDTH * 0.5 - 155, y: 486, w: 145, h: 38 };
        const menuBtn = { x: LOGICAL_WIDTH * 0.5 + 10, y: 486, w: 145, h: 38 };
        if (
          lx >= restartBtn.x &&
          lx <= restartBtn.x + restartBtn.w &&
          ly >= restartBtn.y &&
          ly <= restartBtn.y + restartBtn.h
        ) {
          startLevel(1);
        } else if (
          lx >= menuBtn.x &&
          lx <= menuBtn.x + menuBtn.w &&
          ly >= menuBtn.y &&
          ly <= menuBtn.y + menuBtn.h
        ) {
          showMainMenu();
        }
      }
      return;
    }

    if (app.state === GAME_STATES.GAME_OVER) {
      const retryBtn = { x: LOGICAL_WIDTH * 0.5 - 155, y: 390, w: 145, h: 40 };
      const restartBtn = { x: LOGICAL_WIDTH * 0.5 + 10, y: 390, w: 145, h: 40 };
      const menuBtn = { x: LOGICAL_WIDTH * 0.5 - 80, y: 446, w: 160, h: 34 };
      if (
        lx >= retryBtn.x &&
        lx <= retryBtn.x + retryBtn.w &&
        ly >= retryBtn.y &&
        ly <= retryBtn.y + retryBtn.h
      ) {
        retryLevel();
      } else if (
        lx >= restartBtn.x &&
        lx <= restartBtn.x + restartBtn.w &&
        ly >= restartBtn.y &&
        ly <= restartBtn.y + restartBtn.h
      ) {
        startLevel(1);
      } else if (
        lx >= menuBtn.x &&
        lx <= menuBtn.x + menuBtn.w &&
        ly >= menuBtn.y &&
        ly <= menuBtn.y + menuBtn.h
      ) {
        showMainMenu();
      }
      return;
    }

    if (app.state === GAME_STATES.PLAYING) {
      if (lx >= 24 && lx <= 120 && ly >= 152 && ly <= 174) {
        toggleSound();
        return;
      }

      app.siphon.vessels.forEach((vessel, index) => {
        const laneButtonHalfWidth = LANE_BUTTON_WIDTH * 0.5;
        const gateButtonHalfWidth = GATE_BUTTON_WIDTH * 0.5 + GATE_FEEDBACK_SHAKE;
        const inLaneButton =
          app.level.number === 2 &&
          lx >= vessel.x - laneButtonHalfWidth &&
          lx <= vessel.x + laneButtonHalfWidth &&
          ly >= vessel.y - 52 &&
          ly <= vessel.y - 34;
        const inGateButton =
          lx >= vessel.x - gateButtonHalfWidth &&
          lx <= vessel.x + gateButtonHalfWidth &&
          ly >= vessel.y + vessel.height + 22 &&
          ly <= vessel.y + vessel.height + 42;
        const inVessel =
          lx >= vessel.x - vessel.width * 0.5 - 10 &&
          lx <= vessel.x + vessel.width * 0.5 + 10 &&
          ly >= vessel.y - 14 &&
          ly <= vessel.y + vessel.height + 19;

        if (inLaneButton) {
          toggleLaneSiphon(index);
        } else if (inGateButton) {
          toggleGate(index);
        } else if (inVessel) {
          app.siphon.activeOutlet = index;
        }
      });
    }
  }

  /* -------------------------------------------------------------------------- */
  /*  State Machine                                                             */
  /* -------------------------------------------------------------------------- */

  function setState(nextState) {
    if (!Object.values(GAME_STATES).includes(nextState)) {
      throw new Error(`Invalid game state: ${nextState}`);
    }
    app.state = nextState;
  }

  function startLevel(
    levelNum,
    { preserveScore = false, retry = false, state = GAME_STATES.PLAYING } = {}
  ) {
    const cfg = LEVEL_CONFIGS[levelNum] || LEVEL_CONFIGS[1];
    app.level.number = cfg.number;
    app.level.name = cfg.name;
    app.level.objective = cfg.objective;
    app.level.maxMistakes = cfg.maxMistakes;
    app.level.elapsedTime = 0;
    app.level.mistakes = 0;
    app.level.failureReason = '';

    setDripRate(cfg.dripRate);
    setVesselTargets(cfg.targets);
    app.siphon.targetTolerance = cfg.tolerance ?? 0.05;

    app.siphon.vessels.forEach((vessel, idx) => {
      vessel.level = cfg.startingLevels[idx] ?? 0.2;
      vessel.displayLevel = vessel.level;
      vessel.matched = false;
      vessel.ripple = 0;
    });
    app.siphon.drops = [];
    app.siphon.dripAccumulator = 0;
    app.siphon.flowPhase = 0;
    app.siphon.activeOutlet = 0;
    app.siphon.laneActive = [true, true];
    app.splashes = [];
    app.audio.tickAccum = 0;

    for (const gate of app.gates) {
      gate.isOpen = false;
      gate.scored = false;
      gate.openProgress = 0;
      gate.feedbackType = 'none';
      gate.feedbackTimer = 0;
      gate.feedbackText = '';
    }
    app.clepsydra.gateOpen = false;
    app.clepsydra.active = state === GAME_STATES.PLAYING || state === GAME_STATES.TITLE;
    app.clepsydra.sheaveAngle = 0;
    app.clepsydra.gearAngle = 0;
    app.clepsydra.pulleyAngle = 0;
    app.clepsydra.angularVelocity = 0;
    app.clepsydra.waterLevel = 0.62;
    app.clepsydra.waterPulse = 0;

    app.risingWater.active = cfg.number === 2;
    app.risingWater.level = 0;
    app.risingWater.targetLevel = 0;
    app.risingWater.stepTimer = 0;
    app.risingWater.wavePhase = 0;

    app.wind.active = cfg.number === 2;
    app.wind.strength = 0;
    app.wind.direction = 1;
    app.wind.elapsed = 0;
    app.wind.swayOffset = 0;
    app.wind.gondolaSway = 0;

    if (retry) {
      app.score.total = app.score.levelStartTotal;
    } else if (!preserveScore) {
      app.score.total = 0;
    }
    app.score.levelStartTotal = app.score.total;
    app.score.levelScore = 0;
    app.score.lastBonusText = '';
    app.score.lastBonusTimer = 0;
    app.score.lastBonusColor = '#5eead4';

    setState(state);
  }

  function retryLevel() {
    startLevel(app.level.number, { retry: true, preserveScore: true });
  }

  function proceedFromVictory() {
    const nextLevel = LEVEL_CONFIGS[app.level.number + 1] ? app.level.number + 1 : 1;
    startLevel(nextLevel, { preserveScore: nextLevel !== 1 });
  }

  function showMainMenu() {
    startLevel(1, { state: GAME_STATES.TITLE });
  }

  /* -------------------------------------------------------------------------- */
  /*  Main Loop                                                                 */
  /* -------------------------------------------------------------------------- */

  function loop(timestamp) {
    const rawDt = (timestamp - app.lastTimestamp) / 1000;
    app.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);

    update(dt);
    render();

    app.rafId = requestAnimationFrame(loop);
  }

  function update(dt) {
    app.time += dt;

    if (app.state === GAME_STATES.TITLE || app.state === GAME_STATES.PLAYING) {
      // Gentle ambient gondola oscillation along the span
      app.ambientT = 0.5 + 0.24 * Math.sin(app.time * 0.22);
    }

    if (app.state === GAME_STATES.PLAYING) {
      app.level.elapsedTime += dt;
    }

    updateClepsydra(dt);
    updateSiphon(dt);
    updateGates(dt);
    updateRisingWater(dt);
    updateWind(dt);
  }

  function updateWind(dt) {
    const w = app.wind;
    if (!w.active || app.state !== GAME_STATES.PLAYING) {
      w.strength = 0;
      w.swayOffset = 0;
      w.gondolaSway = 0;
      return;
    }

    w.elapsed += dt;
    const wave = Math.sin(w.elapsed * 0.45);
    w.direction = wave >= 0 ? 1 : -1;
    w.strength = Math.abs(wave) * 0.8 + 0.2;
    w.swayOffset = Math.sin(w.elapsed * 2.1) * (10 * w.strength);
    w.gondolaSway = Math.sin(w.elapsed * 2.4) * (0.085 * w.strength) * w.direction;
  }

  function updateRisingWater(dt) {
    const rw = app.risingWater;
    if (!rw.active || app.state !== GAME_STATES.PLAYING) return;

    rw.stepTimer += dt;
    if (rw.stepTimer >= rw.stepInterval) {
      rw.stepTimer -= rw.stepInterval;
      rw.targetLevel = Math.min(1, rw.targetLevel + 0.25);
    }

    rw.level += (rw.targetLevel - rw.level) * Math.min(1, dt * 3.5);
    rw.wavePhase += dt * 2.2;
  }

  function isLowerControlSubmerged(index) {
    const rw = app.risingWater;
    if (!rw.active || rw.level <= 0) return false;
    const vessel = app.siphon.vessels[index];
    if (!vessel) return false;
    const surfaceY = LOGICAL_HEIGHT - rw.level * rw.maxHeight;
    return surfaceY <= vessel.y + vessel.height + 28;
  }

  function addScore(points, label) {
    app.score.total = Math.max(0, app.score.total + points);
    app.score.levelScore = Math.max(0, app.score.levelScore + points);
    app.score.lastBonusText = label || (points >= 0 ? `+${points}` : `${points}`);
    app.score.lastBonusTimer = 2.0;
    app.score.lastBonusColor = points >= 0 ? '#5eead4' : '#f87171';
  }

  function toggleGate(index) {
    const gate = app.gates[index];
    const vessel = app.siphon.vessels[index];
    if (!gate || !vessel) return;

    if (isLowerControlSubmerged(index)) {
      gate.feedbackType = 'error';
      gate.feedbackTimer = 1.2;
      gate.feedbackText = 'SUBMERGED!';
      playErrorSound();
      return;
    }

    if (gate.isOpen) {
      gate.isOpen = false;
      gate.feedbackType = 'none';
      gate.feedbackTimer = 0;
      return;
    }

    if (vessel.matched) {
      gate.isOpen = true;
      gate.feedbackType = 'success';
      gate.feedbackTimer = 1.6;
      gate.feedbackText = 'GATE OPEN!';
      playGateOpenSound();

      if (!gate.scored) {
        const basePts = 100 * app.level.number;
        const isPrecise = Math.abs(vessel.level - vessel.targetLevel) <= 0.015 + MATCH_EPSILON;
        const precisionBonus = isPrecise ? 50 : 0;
        addScore(
          basePts + precisionBonus,
          isPrecise ? `+${basePts + precisionBonus} PRECISION!` : `+${basePts} GATE`
        );
        gate.scored = true;
      }
    } else {
      gate.isOpen = false;
      gate.feedbackType = 'error';
      gate.feedbackTimer = 1.4;
      gate.feedbackText = 'NOT AT TARGET!';
      playErrorSound();
      if (app.state === GAME_STATES.PLAYING) {
        app.level.mistakes += 1;
        addScore(-50, '-50 MISTAKE');
      }
    }
  }

  function updateGates(dt) {
    if (app.state !== GAME_STATES.PLAYING) return;

    let allOpen = true;
    for (const gate of app.gates) {
      const target = gate.isOpen ? 1 : 0;
      gate.openProgress += (target - gate.openProgress) * Math.min(1, dt * 8);

      if (gate.feedbackTimer > 0) {
        gate.feedbackTimer = Math.max(0, gate.feedbackTimer - dt);
        if (gate.feedbackTimer === 0) {
          gate.feedbackType = 'none';
        }
      }

      if (!gate.isOpen) {
        allOpen = false;
      }
    }
    app.clepsydra.gateOpen = allOpen;

    if (app.score.lastBonusTimer > 0) {
      app.score.lastBonusTimer = Math.max(0, app.score.lastBonusTimer - dt);
    }

    if (app.state === GAME_STATES.PLAYING) {
      if (allOpen) {
        const clearPts = 200 * app.level.number;
        const noMistakeBonus = app.level.mistakes === 0 ? 250 : 0;
        addScore(
          clearPts + noMistakeBonus,
          noMistakeBonus > 0 ? `+${clearPts + noMistakeBonus} PERFECT!` : `+${clearPts} CLEAR`
        );
        playVictorySound();
        setState(GAME_STATES.VICTORY);
      } else if (app.level.mistakes >= app.level.maxMistakes) {
        app.level.failureReason = 'mistakes';
        playErrorSound();
        setState(GAME_STATES.GAME_OVER);
      } else if (
        app.risingWater.active &&
        isLowerControlSubmerged(0) &&
        isLowerControlSubmerged(1) &&
        !allOpen
      ) {
        app.level.failureReason = 'submerged';
        playErrorSound();
        setState(GAME_STATES.GAME_OVER);
      }
    }
  }

  function toggleLaneSiphon(index) {
    if (index < 0 || index >= app.siphon.laneActive.length) return;
    app.siphon.laneActive[index] = !app.siphon.laneActive[index];
  }

  function setDripRate(rate) {
    app.siphon.dripRate = Math.max(0.25, Math.min(6.0, rate));
  }

  function setVesselTargets(targets) {
    if (!Array.isArray(targets)) return;
    app.siphon.vessels.forEach((vessel, idx) => {
      if (typeof targets[idx] === 'number') {
        vessel.targetLevel = Math.max(0.1, Math.min(0.95, targets[idx]));
      }
    });
  }

  function updateSiphon(dt) {
    if (app.state !== GAME_STATES.PLAYING) return;

    const s = app.siphon;
    const c = app.clepsydra;

    if (c.active) {
      s.flowPhase = (s.flowPhase + dt * (1.4 + s.dripRate * 0.75)) % 1;
      s.dripAccumulator += dt * s.dripRate;

      if (s.dripAccumulator >= 1) {
        s.dripAccumulator -= 1;
        if (app.level.number === 2) {
          // Level 2: dual independent lanes
          s.vessels.forEach((vessel, idx) => {
            if (s.laneActive[idx]) {
              s.drops.push({
                x: vessel.x,
                y: vessel.y - 26,
                vy: 35,
                radius: 3.2,
                targetIndex: idx,
              });
            }
          });
        } else {
          // Level 1: single routed siphon
          const targetIndex = s.activeOutlet;
          const vessel = s.vessels[targetIndex];
          s.drops.push({
            x: vessel.x,
            y: vessel.y - 26,
            vy: 35,
            radius: 3.2,
            targetIndex,
          });
        }
      }
    }

    // Update falling droplets
    for (let i = s.drops.length - 1; i >= 0; i--) {
      const drop = s.drops[i];
      drop.vy += 420 * dt;
      drop.y += drop.vy * dt;

      const vessel = s.vessels[drop.targetIndex];
      const surfaceY = vessel.y + vessel.height - 4 - (vessel.height - 8) * vessel.level;

      if (drop.y >= surfaceY) {
        vessel.level = vessel.level >= 0.94 ? 0.15 : vessel.level + 0.035;
        vessel.ripple = 1;
        if (app.state === GAME_STATES.PLAYING) {
          playDripSound();
        }
        // Spawn lightweight water splash particles
        for (let p = 0; p < 3; p++) {
          app.splashes.push({
            x: drop.x + (p - 1) * 3,
            y: surfaceY,
            vx: (p - 1) * 28 + (Math.random() - 0.5) * 12,
            vy: -38 - Math.random() * 20,
            life: 0.35,
            maxLife: 0.35,
          });
        }
        s.drops.splice(i, 1);
      }
    }

    // Update splash particles
    for (let i = app.splashes.length - 1; i >= 0; i--) {
      const sp = app.splashes[i];
      sp.vy += 180 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) {
        app.splashes.splice(i, 1);
      }
    }

    // Smoothly animate displayLevel, decay ripples, and sync gate-matching state
    let allMatched = true;
    for (const vessel of s.vessels) {
      const wasMatched = vessel.matched;
      vessel.displayLevel += (vessel.level - vessel.displayLevel) * Math.min(1, dt * 8);
      vessel.matched =
        Math.abs(vessel.level - vessel.targetLevel) <= s.targetTolerance + MATCH_EPSILON;
      if (!wasMatched && vessel.matched && app.state === GAME_STATES.PLAYING) {
        playTargetMatchSound();
      }
      if (!vessel.matched) {
        allMatched = false;
      }
      if (vessel.ripple > 0) {
        vessel.ripple = Math.max(0, vessel.ripple - dt * 2.4);
      }
    }
    c.gateOpen = allMatched;
  }

  function updateClepsydra(dt) {
    const c = app.clepsydra;
    let targetVel = 0;

    if (app.state === GAME_STATES.PLAYING) {
      c.active = true;
      targetVel = 0.85;
    } else if (app.state === GAME_STATES.TITLE) {
      c.active = true;
      targetVel = 0.35;
    } else {
      c.active = false;
      targetVel = 0;
    }

    // Smooth acceleration/deceleration
    const ease = Math.min(1, dt * 4.5);
    c.angularVelocity += (targetVel - c.angularVelocity) * ease;

    c.sheaveAngle = (c.sheaveAngle + c.angularVelocity * dt) % (Math.PI * 2);
    c.gearAngle = (c.gearAngle - c.angularVelocity * 1.6 * dt) % (Math.PI * 2);
    c.pulleyAngle = (c.pulleyAngle + c.angularVelocity * 2.2 * dt) % (Math.PI * 2);
    c.waterPulse += dt * (c.active ? 2.8 : 0.6);

    if (app.state === GAME_STATES.PLAYING && c.active) {
      app.audio.tickAccum += Math.abs(c.angularVelocity) * dt;
      if (app.audio.tickAccum >= 0.78) {
        app.audio.tickAccum -= 0.78;
        playTickSound();
      }
    }
  }

  /* -------------------------------------------------------------------------- */
  /*  Rendering                                                                 */
  /* -------------------------------------------------------------------------- */

  function render() {
    const ctx = app.ctx;
    const { width, height, scale, offsetX, offsetY } = app.viewport;

    ctx.save();
    ctx.scale(app.dpr, app.dpr);

    // Clear full viewport
    ctx.fillStyle = THEME.skyTop;
    ctx.fillRect(0, 0, width, height);

    // Enter logical 1280x720 coordinate space
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    renderMountainBackdrop(ctx);
    renderTramwaySpan(ctx);
    renderClepsydraMechanism(ctx);
    renderSiphonSystem(ctx);
    renderGates(ctx);
    renderRisingWater(ctx);
    renderStateOverlay(ctx);

    ctx.restore();
  }

  function renderMountainBackdrop(ctx) {
    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    skyGrad.addColorStop(0, THEME.skyTop);
    skyGrad.addColorStop(0.55, THEME.skyMid);
    skyGrad.addColorStop(1, THEME.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle high-altitude stars
    renderStars(ctx);

    // Warm alpine dawn glow behind summit
    const glowGrad = ctx.createRadialGradient(980, 175, 12, 980, 175, 320);
    glowGrad.addColorStop(0, THEME.sunCore);
    glowGrad.addColorStop(0.35, THEME.sunGlow);
    glowGrad.addColorStop(1, 'rgba(244, 198, 134, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(620, 0, 660, 500);

    // Far mountain range with sunlit & shadow facets
    drawMountainLayer(ctx, FAR_MOUNTAIN_POINTS, THEME.mountainFar);

    // Snow caps on far peaks
    drawSnowFacet(ctx, 490, 235, 95, 62);
    drawSnowFacet(ctx, 860, 265, 72, 48);
    drawSnowFacet(ctx, 1045, 185, 110, 74);

    // Drifting valley mist behind mid-ground
    renderMistBand(ctx, 390, 55, 0.09);

    // Mid-ground rocky ridge
    drawMountainLayer(ctx, MID_MOUNTAIN_POINTS, THEME.mountainMid);
    drawSnowFacet(ctx, 595, 395, 56, 34, 0.45);
    drawSnowFacet(ctx, 1015, 340, 74, 42, 0.55);

    // Mid-ground mist
    renderMistBand(ctx, 510, 48, 0.07);

    // Foothill pine silhouettes
    renderPineRidge(ctx, 575, 34);

    // Foreground valley cliffs
    drawMountainLayer(ctx, NEAR_MOUNTAIN_POINTS, THEME.mountainNear);
  }

  function renderStars(ctx) {
    ctx.save();
    ctx.fillStyle = '#dce9f2';
    for (const [x, y, r] of STAR_POSITIONS) {
      ctx.globalAlpha = 0.28 + 0.18 * Math.sin(app.time * 1.4 + x);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMountainLayer(ctx, points, fillColor) {
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    for (const [x, y] of points) {
      ctx.lineTo(x, y);
    }
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }

  function drawSnowFacet(ctx, peakX, peakY, halfWidth, height, alpha = 0.78) {
    ctx.save();
    ctx.globalAlpha = alpha;

    // Sunlit right face
    ctx.fillStyle = THEME.snowLit;
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX + halfWidth, peakY + height);
    ctx.lineTo(peakX + halfWidth * 0.25, peakY + height * 0.74);
    ctx.lineTo(peakX, peakY + height * 0.92);
    ctx.closePath();
    ctx.fill();

    // Shaded left face
    ctx.fillStyle = THEME.snowShade;
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX - halfWidth, peakY + height);
    ctx.lineTo(peakX - halfWidth * 0.3, peakY + height * 0.72);
    ctx.lineTo(peakX, peakY + height * 0.92);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function renderMistBand(ctx, y, height, alpha) {
    ctx.save();
    const grad = ctx.createLinearGradient(0, y - height, 0, y + height);
    grad.addColorStop(0, 'rgba(195, 218, 235, 0)');
    grad.addColorStop(0.5, `rgba(195, 218, 235, ${alpha})`);
    grad.addColorStop(1, 'rgba(195, 218, 235, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y - height, LOGICAL_WIDTH, height * 2);
    ctx.restore();
  }

  function renderPineRidge(ctx, baseY, count) {
    ctx.save();
    ctx.fillStyle = THEME.pineDark;
    const step = LOGICAL_WIDTH / count;
    for (let i = 0; i <= count; i++) {
      const x = i * step + ((i % 3) - 1) * 6;
      const h = 22 + ((i * 17) % 24);
      const w = 10 + ((i * 7) % 6);
      ctx.beginPath();
      ctx.moveTo(x, baseY - h);
      ctx.lineTo(x - w, baseY + 18);
      ctx.lineTo(x + w, baseY + 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function renderTramwaySpan(ctx) {
    // Span geometry: Valley Station -> Support Pylon -> Summit Station
    const { valley, pylon, summit } = TRAMWAY_STATIONS;

    // Mechanical platforms & support tower
    drawMechanicalStation(ctx, valley.x, valley.y, 'VALLEY', 1);
    drawSupportPylon(ctx, pylon.x, pylon.y, 265);
    drawMechanicalStation(ctx, summit.x, summit.y, 'SUMMIT', -1);

    // Primary track cables (upper) & haulage cables (lower)
    const sag1 = 34 + app.wind.swayOffset;
    const sag2 = 24 + app.wind.swayOffset * 0.85;
    drawCatenaryCable(ctx, valley.x, valley.y, pylon.x, pylon.y, sag1, THEME.cableHighlight, 2.8);
    drawCatenaryCable(ctx, pylon.x, pylon.y, summit.x, summit.y, sag2, THEME.cableHighlight, 2.8);

    drawCatenaryCable(ctx, valley.x, valley.y + 13, pylon.x, pylon.y + 13, sag1 + 5, THEME.cableSteel, 1.6);
    drawCatenaryCable(ctx, pylon.x, pylon.y + 13, summit.x, summit.y + 13, sag2 + 4, THEME.cableSteel, 1.6);

    // Level 2: second split tramway lane
    if (app.level.number === 2) {
      const laneOffset = 46;
      drawCatenaryCable(
        ctx,
        valley.x,
        valley.y + laneOffset,
        pylon.x,
        pylon.y + laneOffset,
        sag1,
        THEME.accentGold,
        2.2
      );
      drawCatenaryCable(
        ctx,
        pylon.x,
        pylon.y + laneOffset,
        summit.x,
        summit.y + laneOffset,
        sag2,
        THEME.accentGold,
        2.2
      );
    }

    // Counter-balanced gondola cabins
    const tA = app.ambientT;
    const posA = getPointOnCatenary(valley.x, valley.y, pylon.x, pylon.y, sag1, tA);
    const swayA = Math.sin(app.time * 1.15) * 0.032 + app.wind.gondolaSway;
    drawGondolaCabin(ctx, posA.x, posA.y, swayA, 'G1');

    const tB = 1 - app.ambientT * 0.85;
    const posB = getPointOnCatenary(pylon.x, pylon.y, summit.x, summit.y, sag2, tB);
    const swayB = Math.sin(app.time * 1.15 + 1.4) * 0.028 + app.wind.gondolaSway;
    drawGondolaCabin(ctx, posB.x, posB.y, swayB, 'G2');
  }

  function drawMechanicalStation(ctx, x, y, label, dir) {
    ctx.save();
    const deckW = 148;
    const deckH = 20;
    const baseX = dir > 0 ? x - 78 : x - 70;

    // Concrete foundation & cliff abutment
    ctx.fillStyle = THEME.stationConcrete;
    ctx.fillRect(baseX, y + 36, deckW, 190);
    ctx.fillStyle = THEME.stationConcreteLight;
    ctx.fillRect(baseX, y + 36, deckW, 8);

    // Steel platform deck
    ctx.fillStyle = THEME.stationDeck;
    ctx.fillRect(baseX - 8, y + 24, deckW + 16, deckH);

    // Safety railing
    ctx.strokeStyle = THEME.cableSteel;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(baseX - 6, y + 10);
    ctx.lineTo(baseX + deckW + 6, y + 10);
    for (let rx = baseX; rx <= baseX + deckW; rx += 24) {
      ctx.moveTo(rx, y + 10);
      ctx.lineTo(rx, y + 24);
    }
    ctx.stroke();

    // Overhead steel gantry & bullwheel housing
    ctx.strokeStyle = THEME.stationSteel;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 22 * dir, y + 24);
    ctx.lineTo(x, y - 6);
    ctx.lineTo(x + 22 * dir, y + 24);
    ctx.stroke();

    // Rotating bullwheel (sheave)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(app.time * 0.45 * dir);
    ctx.strokeStyle = THEME.cableHighlight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.restore();

    // Warm station lantern
    const lanternX = x - 38 * dir;
    const lanternY = y + 6;
    ctx.fillStyle = THEME.lanternGlow;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 4, 0, Math.PI * 2);
    ctx.fill();

    // Subtle station label
    ctx.fillStyle = THEME.textMuted;
    ctx.font = '600 10px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, baseX + deckW * 0.5, y + 58);

    ctx.restore();
  }

  function drawSupportPylon(ctx, x, y, height) {
    ctx.save();
    ctx.strokeStyle = THEME.stationSteel;
    ctx.lineWidth = 4;

    // Tapered steel lattice legs
    ctx.beginPath();
    ctx.moveTo(x - 26, y + height);
    ctx.lineTo(x - 7, y);
    ctx.moveTo(x + 26, y + height);
    ctx.lineTo(x + 7, y);
    ctx.stroke();

    // Cross-bracing
    ctx.lineWidth = 2;
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const t1 = i / steps;
      const t2 = (i + 1) / steps;
      const y1 = y + t1 * height;
      const y2 = y + t2 * height;
      const w1 = 7 + t1 * 19;
      const w2 = 7 + t2 * 19;
      ctx.beginPath();
      ctx.moveTo(x - w1, y1);
      ctx.lineTo(x + w2, y2);
      ctx.moveTo(x + w1, y1);
      ctx.lineTo(x - w2, y2);
      ctx.stroke();
    }

    // Saddle crossbar & cable rollers
    ctx.fillStyle = THEME.stationDeck;
    ctx.fillRect(x - 22, y - 6, 44, 10);
    ctx.fillStyle = THEME.cableHighlight;
    ctx.beginPath();
    ctx.arc(x - 14, y - 2, 3.5, 0, Math.PI * 2);
    ctx.arc(x + 14, y - 2, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawCatenaryCable(ctx, x1, y1, x2, y2, sag, color, lineWidth) {
    const midX = (x1 + x2) * 0.5;
    const midY = (y1 + y2) * 0.5 + sag;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function getPointOnCatenary(x1, y1, x2, y2, sag, t) {
    const midX = (x1 + x2) * 0.5;
    const midY = (y1 + y2) * 0.5 + sag;
    const inv = 1 - t;

    return {
      x: inv * inv * x1 + 2 * inv * t * midX + t * t * x2,
      y: inv * inv * y1 + 2 * inv * t * midY + t * t * y2,
    };
  }

  function drawGondolaCabin(ctx, x, y, angle, label = '') {
    ctx.save();
    ctx.translate(x, y);

    // Cable bogie / roller carriage
    ctx.fillStyle = THEME.stationDeck;
    ctx.fillRect(-12, -5, 24, 7);
    ctx.fillStyle = THEME.cableHighlight;
    ctx.beginPath();
    ctx.arc(-7, -1, 2.5, 0, Math.PI * 2);
    ctx.arc(7, -1, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle);

    // Hanger arm
    ctx.strokeStyle = THEME.cableHighlight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, 26);
    ctx.stroke();

    // Cabin body with subtle lower shadow band
    ctx.fillStyle = THEME.gondolaBody;
    ctx.beginPath();
    ctx.roundRect(-24, 26, 48, 36, 7);
    ctx.fill();

    ctx.fillStyle = THEME.gondolaBodyDark;
    ctx.beginPath();
    ctx.roundRect(-24, 52, 48, 10, [0, 0, 7, 7]);
    ctx.fill();

    // Roof trim
    ctx.fillStyle = THEME.gondolaTrim;
    ctx.fillRect(-19, 26, 38, 5);

    // Warm lit panoramic windows
    ctx.fillStyle = THEME.gondolaInterior;
    ctx.beginPath();
    ctx.roundRect(-18, 34, 15, 14, 3);
    ctx.roundRect(3, 34, 15, 14, 3);
    ctx.fill();

    // Subtle glass reflection
    ctx.fillStyle = THEME.gondolaGlass;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(-17, 35, 6, 12);
    ctx.fillRect(4, 35, 6, 12);
    ctx.globalAlpha = 1;

    if (label) {
      ctx.fillStyle = THEME.gondolaTrim;
      ctx.font = '700 8px "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, 60);
    }

    ctx.restore();
  }

  /* -------------------------------------------------------------------------- */
  /*  Central Cable-Sheave Clepsydra Mechanism                                  */
  /* -------------------------------------------------------------------------- */

  function renderClepsydraMechanism(ctx) {
    const c = app.clepsydra;
    const cx = c.x;
    const cy = c.y;

    ctx.save();

    // Mechanical housing pedestal anchored to foreground ridge
    ctx.fillStyle = THEME.stationConcrete;
    ctx.beginPath();
    ctx.roundRect(cx - 118, cy - 16, 236, 128, 10);
    ctx.fill();

    ctx.strokeStyle = THEME.stationSteel;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Top mounting plate & rivets
    ctx.fillStyle = THEME.stationDeck;
    ctx.fillRect(cx - 124, cy - 22, 248, 12);

    // Drive cables connecting flanking pulleys to central sheave
    ctx.strokeStyle = THEME.cableSteel;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy + 16);
    ctx.lineTo(cx, cy - 36);
    ctx.lineTo(cx + 72, cy + 16);
    ctx.stroke();

    // Connected interlocking drive gear (left-lower)
    drawToothedGear(ctx, cx - 44, cy + 34, 24, 12, c.gearAngle, THEME.accentGold);

    // Flanking guide pulley wheels
    drawPulleyWheel(ctx, cx - 76, cy + 18, 14, c.pulleyAngle);
    drawPulleyWheel(ctx, cx + 76, cy + 18, 14, -c.pulleyAngle);

    // Central rotating mechanical sheave
    drawMechanicalSheave(ctx, cx, cy + 10, 44, c.sheaveAngle, c.active);

    // Visible water-meter indicator (right side of housing)
    drawWaterMeter(ctx, cx + 96, cy - 6, 20, 74, c.waterLevel, c.waterPulse, c.active);

    // Activity status indicator lamp
    const lampColor = c.active ? THEME.accentCyan : THEME.textMuted;
    ctx.fillStyle = lampColor;
    ctx.globalAlpha = c.active ? 0.75 + 0.25 * Math.sin(c.waterPulse) : 0.35;
    ctx.beginPath();
    ctx.arc(cx - 96, cy + 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Mechanism label
    ctx.fillStyle = THEME.textMuted;
    ctx.font = '600 9px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CLEPSYDRA SHEAVE', cx, cy + 88);

    ctx.restore();
  }

  function drawToothedGear(ctx, x, y, radius, teeth, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.fillStyle = color;
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.35;
      const a2 = a0 + step * 0.5;
      const a3 = a0 + step * 0.85;
      const rIn = radius - 4;
      const rOut = radius + 3;
      if (i === 0) {
        ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      } else {
        ctx.lineTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      }
      ctx.lineTo(Math.cos(a1) * rOut, Math.sin(a1) * rOut);
      ctx.lineTo(Math.cos(a2) * rOut, Math.sin(a2) * rOut);
      ctx.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
    }
    ctx.closePath();
    ctx.fill();

    // Inner hub
    ctx.fillStyle = THEME.stationDeck;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPulleyWheel(ctx, x, y, radius, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.fillStyle = THEME.stationSteel;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = THEME.cableHighlight;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-radius + 3, 0);
    ctx.lineTo(radius - 3, 0);
    ctx.moveTo(0, -radius + 3);
    ctx.lineTo(0, radius - 3);
    ctx.stroke();

    ctx.fillStyle = THEME.stationDeck;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawMechanicalSheave(ctx, x, y, radius, angle, active) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Outer grooved rim
    ctx.strokeStyle = active ? THEME.cableHighlight : THEME.cableSteel;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner brass ring
    ctx.strokeStyle = THEME.accentGold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 7, 0, Math.PI * 2);
    ctx.stroke();

    // 6 spokes
    ctx.strokeStyle = THEME.stationSteel;
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (radius - 7), Math.sin(a) * (radius - 7));
      ctx.stroke();
    }

    // Center hub
    ctx.fillStyle = THEME.stationDeck;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = THEME.accentGold;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  function drawWaterMeter(ctx, x, y, width, height, level, pulse, active) {
    ctx.save();

    // Glass cylinder background
    ctx.fillStyle = 'rgba(11, 21, 32, 0.85)';
    ctx.strokeStyle = THEME.cableHighlight;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 4);
    ctx.fill();
    ctx.stroke();

    // Water fill
    const clamped = Math.max(0, Math.min(1, level));
    const fillH = Math.max(0, (height - 6) * clamped);
    const fillY = y + height - 3 - fillH;

    if (fillH > 0) {
      ctx.fillStyle = THEME.accentCyan;
      ctx.globalAlpha = active ? 0.78 + 0.12 * Math.sin(pulse) : 0.55;
      ctx.beginPath();
      ctx.roundRect(x + 3, fillY, width - 6, fillH, 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Meniscus highlight
      ctx.fillStyle = '#e0f7ff';
      ctx.fillRect(x + 3, fillY, width - 6, 2);
    }

    // Graduated tick marks
    ctx.strokeStyle = THEME.textMuted;
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      const ty = y + (height / 5) * i;
      ctx.beginPath();
      ctx.moveTo(x + 2, ty);
      ctx.lineTo(x + 7, ty);
      ctx.stroke();
    }

    ctx.restore();
  }

  /* -------------------------------------------------------------------------- */
  /*  Water-Drip Siphon System                                                  */
  /* -------------------------------------------------------------------------- */

  function renderSiphonSystem(ctx) {
    const c = app.clepsydra;
    const s = app.siphon;
    const sourceX = c.x + 96;
    const sourceY = c.y + 52;

    // Draw siphon tubes from clepsydra reservoir to each target vessel nozzle
    s.vessels.forEach((vessel, index) => {
      const isLevel2 = app.level.number === 2;
      const laneOn = isLevel2 ? s.laneActive[index] : true;
      const isActiveOutlet = isLevel2 ? laneOn : index === s.activeOutlet;

      drawSiphonTube(ctx, sourceX, sourceY, vessel.x, vessel.y - 28, s.flowPhase, c.active && laneOn);
      drawTargetVessel(ctx, vessel, isActiveOutlet);

      if (isLevel2) {
        drawLaneSiphonToggle(ctx, vessel.x, vessel.y - 52, index, laneOn);
      }
    });

    // Draw falling water droplets
    ctx.save();
    for (const drop of s.drops) {
      ctx.fillStyle = THEME.accentCyan;
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, drop.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e0f7ff';
      ctx.beginPath();
      ctx.arc(drop.x - 1, drop.y - 1, drop.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw lightweight water splash particles
    for (const sp of app.splashes) {
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = '#e0f7ff';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawLaneSiphonToggle(ctx, x, y, index, isOn) {
    const w = LANE_BUTTON_WIDTH;
    const h = 18;
    const key = index === 0 ? 'Q' : 'E';
    ctx.save();
    ctx.fillStyle = isOn ? 'rgba(110, 196, 219, 0.22)' : 'rgba(11, 21, 32, 0.78)';
    ctx.strokeStyle = isOn ? THEME.accentCyan : THEME.panelBorder;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y, w, h, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isOn ? THEME.accentCyan : THEME.textMuted;
    ctx.font = '600 9px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SIPHON ${isOn ? 'ON' : 'OFF'} [${key}]`, x, y + 12);
    ctx.restore();
  }

  function drawSiphonTube(ctx, x1, y1, x2, y2, flowPhase, active) {
    const ctrlX = (x1 + x2) * 0.5;
    const ctrlY = Math.min(y1, y2) - 24;

    ctx.save();

    // Outer brass/glass tube
    ctx.strokeStyle = THEME.stationSteel;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
    ctx.stroke();

    // Inner water flow highlight
    ctx.strokeStyle = active ? THEME.accentCyan : THEME.cableSteel;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    ctx.lineDashOffset = -flowPhase * 18;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Brass nozzle tip
    ctx.fillStyle = THEME.accentGold;
    ctx.fillRect(x2 - 3, y2 - 2, 6, 6);

    ctx.restore();
  }

  function drawTargetVessel(ctx, vessel, isActiveOutlet) {
    const { x, y, width, height, level, displayLevel, targetLevel, matched, ripple, id } = vessel;
    const left = x - width * 0.5;

    ctx.save();

    // Vessel glass body
    ctx.fillStyle = 'rgba(11, 21, 32, 0.85)';
    ctx.strokeStyle = matched
      ? THEME.accentCyan
      : isActiveOutlet
      ? THEME.accentGold
      : THEME.cableHighlight;
    ctx.lineWidth = isActiveOutlet || matched ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.roundRect(left, y, width, height, 5);
    ctx.fill();
    ctx.stroke();

    // Animated water fill using displayLevel
    const clamped = Math.max(0, Math.min(1, displayLevel));
    const fillH = Math.max(0, (height - 8) * clamped);
    const fillY = y + height - 4 - fillH;

    if (fillH > 0) {
      ctx.fillStyle = matched ? '#5eead4' : THEME.accentCyan;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.roundRect(left + 3, fillY, width - 6, fillH, 3);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Meniscus highlight
      ctx.fillStyle = '#e0f7ff';
      ctx.fillRect(left + 3, fillY, width - 6, 2);

      // Surface impact ripple
      if (ripple > 0) {
        ctx.strokeStyle = '#e0f7ff';
        ctx.globalAlpha = ripple * 0.8;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(x, fillY + 1, (width * 0.36) * (1 - ripple * 0.4), 2.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Configurable target level marker
    const targetY = y + height - 4 - (height - 8) * Math.max(0, Math.min(1, targetLevel));
    ctx.strokeStyle = matched ? '#5eead4' : THEME.accentGold;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(left + 2, targetY);
    ctx.lineTo(left + width - 2, targetY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small target pointer triangle on right edge
    ctx.fillStyle = matched ? '#5eead4' : THEME.accentGold;
    ctx.beginPath();
    ctx.moveTo(left + width + 2, targetY);
    ctx.lineTo(left + width + 7, targetY - 3.5);
    ctx.lineTo(left + width + 7, targetY + 3.5);
    ctx.closePath();
    ctx.fill();

    // Numeric level indicator (current% / target%)
    const currentPct = Math.round(level * 100);
    const targetPct = Math.round(targetLevel * 100);
    ctx.fillStyle = matched ? '#5eead4' : THEME.textPrimary;
    ctx.font = '600 10px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${id}: ${currentPct}% / ${targetPct}%`, x, y + height + 15);

    ctx.restore();
  }

  /* -------------------------------------------------------------------------- */
  /*  Interactive Gate Controls                                                 */
  /* -------------------------------------------------------------------------- */

  function renderGates(ctx) {
    app.siphon.vessels.forEach((vessel, index) => {
      const gate = app.gates[index];
      if (!gate) return;

      const gx = vessel.x;
      const gy = vessel.y - 12;
      const barW = vessel.width + 12;

      ctx.save();

      // Mechanical sliding gate bar above the vessel
      const slideOffset = gate.openProgress * (barW * 0.52);
      ctx.fillStyle = gate.isOpen ? '#5eead4' : THEME.stationSteel;
      ctx.fillRect(gx - barW * 0.5 - slideOffset, gy, barW * 0.48, 5);
      ctx.fillRect(gx + barW * 0.02 + slideOffset, gy, barW * 0.48, 5);

      // Clickable Gate Control Button below numeric readout
      const btnW = GATE_BUTTON_WIDTH;
      const btnH = 20;
      const btnX = gx - btnW * 0.5;
      const btnY = vessel.y + vessel.height + 22;

      const isSubmerged = isLowerControlSubmerged(index);
      const isError = gate.feedbackType === 'error';
      const shakeX = isError ? Math.sin(app.time * 45) * GATE_FEEDBACK_SHAKE : 0;

      ctx.fillStyle = isSubmerged
        ? 'rgba(15, 28, 42, 0.55)'
        : gate.isOpen
        ? 'rgba(94, 234, 212, 0.22)'
        : isError
        ? 'rgba(239, 68, 68, 0.28)'
        : THEME.panelBg;
      ctx.strokeStyle = isSubmerged
        ? 'rgba(166, 186, 201, 0.25)'
        : gate.isOpen
        ? '#5eead4'
        : isError
        ? '#f87171'
        : vessel.matched
        ? THEME.accentGold
        : THEME.panelBorder;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(btnX + shakeX, btnY, btnW, btnH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSubmerged
        ? THEME.textMuted
        : gate.isOpen
        ? '#5eead4'
        : isError
        ? '#fca5a5'
        : THEME.textPrimary;
      ctx.font = '600 9px "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      const label = isSubmerged
        ? 'SUBMERGED'
        : gate.isOpen
        ? `GATE ${gate.id}: OPEN`
        : `GATE ${gate.id} [${gate.id}]`;
      ctx.fillText(label, gx + shakeX, btnY + 13);

      // Floating timing feedback
      if (gate.feedbackTimer > 0 && gate.feedbackText) {
        ctx.globalAlpha = Math.min(1, gate.feedbackTimer);
        ctx.fillStyle = gate.feedbackType === 'success' ? '#5eead4' : '#f87171';
        ctx.font = '700 10px "Segoe UI", Roboto, sans-serif';
        ctx.fillText(gate.feedbackText, gx, vessel.y - 42);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    });
  }

  function renderRisingWater(ctx) {
    const rw = app.risingWater;
    if (!rw.active || rw.level <= 0) return;

    const surfaceY = LOGICAL_HEIGHT - rw.level * rw.maxHeight;

    ctx.save();

    // Translucent rising water body over lower mechanical area
    const waterGrad = ctx.createLinearGradient(0, surfaceY, 0, LOGICAL_HEIGHT);
    waterGrad.addColorStop(0, 'rgba(110, 196, 219, 0.32)');
    waterGrad.addColorStop(1, 'rgba(14, 48, 72, 0.62)');
    ctx.fillStyle = waterGrad;

    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    for (let x = 0; x <= LOGICAL_WIDTH; x += 32) {
      const waveY = surfaceY + Math.sin(rw.wavePhase + x * 0.02) * 3;
      ctx.lineTo(x, waveY);
    }
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Bright waterline meniscus
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= LOGICAL_WIDTH; x += 32) {
      const waveY = surfaceY + Math.sin(rw.wavePhase + x * 0.02) * 3;
      if (x === 0) ctx.moveTo(x, waveY);
      else ctx.lineTo(x, waveY);
    }
    ctx.stroke();

    ctx.restore();
  }

  function renderStateOverlay(ctx) {
    if (app.state === GAME_STATES.TITLE) {
      renderTitleScreen(ctx);
    } else if (app.state === GAME_STATES.INSTRUCTIONS) {
      renderInstructionsScreen(ctx);
    } else if (app.state === GAME_STATES.PLAYING) {
      renderLevelHud(ctx);
    } else if (app.state === GAME_STATES.PAUSED) {
      renderPausedOverlay(ctx);
    } else if (app.state === GAME_STATES.VICTORY) {
      renderVictoryOverlay(ctx);
    } else if (app.state === GAME_STATES.GAME_OVER) {
      renderGameOverOverlay(ctx);
    }
  }

  function renderTitleScreen(ctx) {
    ctx.save();

    // Center card
    const cardW = 540;
    const cardH = 230;
    const cardX = (LOGICAL_WIDTH - cardW) * 0.5;
    const cardY = 140;

    ctx.fillStyle = THEME.panelBg;
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 14);
    ctx.fill();
    ctx.stroke();

    // Eyebrow
    ctx.fillStyle = THEME.accentGold;
    ctx.font = '600 13px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ALPINE LOGIC TRAMWAY', LOGICAL_WIDTH * 0.5, cardY + 46);

    // Title
    ctx.fillStyle = THEME.textPrimary;
    ctx.font = '700 40px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('G1500: Gondola Clepsydra', LOGICAL_WIDTH * 0.5, cardY + 98);

    // Subtitle
    ctx.fillStyle = THEME.textMuted;
    ctx.font = '400 16px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(
      'Balance time, counterweight, and elevation across the mountain.',
      LOGICAL_WIDTH * 0.5,
      cardY + 136
    );

    // Play & Instructions buttons (match hitboxes in handlePointerDown)
    const playBtn = { x: LOGICAL_WIDTH * 0.5 - 150, y: 315, w: 135, h: 38 };
    const instBtn = { x: LOGICAL_WIDTH * 0.5 + 15, y: 315, w: 135, h: 38 };

    ctx.fillStyle = 'rgba(94, 234, 212, 0.22)';
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(playBtn.x, playBtn.y, playBtn.w, playBtn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5eead4';
    ctx.font = '700 14px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('PLAY', playBtn.x + playBtn.w * 0.5, playBtn.y + 24);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(instBtn.x, instBtn.y, instBtn.w, instBtn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = THEME.textPrimary;
    ctx.font = '600 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('INSTRUCTIONS', instBtn.x + instBtn.w * 0.5, instBtn.y + 24);

    ctx.restore();
  }

  function renderInstructionsScreen(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(11, 21, 32, 0.72)';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const panelW = 760;
    const panelH = 510;
    const panelX = (LOGICAL_WIDTH - panelW) * 0.5;
    const panelY = 100;

    ctx.fillStyle = THEME.panelBg;
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 14);
    ctx.fill();
    ctx.stroke();

    // Header
    ctx.fillStyle = THEME.accentGold;
    ctx.font = '700 12px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOW TO PLAY', LOGICAL_WIDTH * 0.5, panelY + 34);

    ctx.fillStyle = THEME.textPrimary;
    ctx.font = '700 26px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('G1500: Gondola Clepsydra', LOGICAL_WIDTH * 0.5, panelY + 66);

    const leftX = panelX + 36;
    ctx.textAlign = 'left';

    let y = panelY + 108;
    for (const sec of INSTRUCTION_SECTIONS) {
      ctx.fillStyle = THEME.accentCyan;
      ctx.font = '700 13px "Segoe UI", Roboto, sans-serif';
      ctx.fillText(sec.title, leftX, y);

      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '400 13px "Segoe UI", Roboto, sans-serif';
      ctx.fillText(sec.body, leftX, y + 20);
      y += 66;
    }

    // Back & Play buttons (match hitboxes in handlePointerDown)
    const backBtn = { x: LOGICAL_WIDTH * 0.5 - 150, y: 552, w: 130, h: 38 };
    const playBtn = { x: LOGICAL_WIDTH * 0.5 + 20, y: 552, w: 130, h: 38 };

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(backBtn.x, backBtn.y, backBtn.w, backBtn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = THEME.textMuted;
    ctx.font = '600 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('BACK [ESC]', backBtn.x + backBtn.w * 0.5, backBtn.y + 24);

    ctx.fillStyle = 'rgba(94, 234, 212, 0.22)';
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(playBtn.x, playBtn.y, playBtn.w, playBtn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5eead4';
    ctx.font = '700 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('PLAY LEVEL 1', playBtn.x + playBtn.w * 0.5, playBtn.y + 24);

    ctx.restore();
  }

  function renderLevelHud(ctx) {
    ctx.save();
    const cardX = 24;
    const cardY = 18;
    const cardW = 490;
    const cardH = 128;

    ctx.fillStyle = THEME.panelBg;
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 10);
    ctx.fill();
    ctx.stroke();

    // Row 1: Level name, Elapsed Time, Mistake pips
    ctx.fillStyle = THEME.accentGold;
    ctx.font = '700 13px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(app.level.name.toUpperCase(), cardX + 16, cardY + 24);

    ctx.fillStyle = THEME.textMuted;
    ctx.font = '600 12px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`TIME: ${app.level.elapsedTime.toFixed(1)}s`, cardX + 270, cardY + 24);

    ctx.textAlign = 'right';
    ctx.fillText('MISTAKES', cardX + cardW - 64, cardY + 24);
    for (let i = 0; i < app.level.maxMistakes; i++) {
      const px = cardX + cardW - 48 + i * 15;
      const py = cardY + 20;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      if (i < app.level.mistakes) {
        ctx.fillStyle = '#f87171';
        ctx.fill();
      } else {
        ctx.strokeStyle = THEME.textMuted;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Row 2: Target vessel levels & live match status
    const v1 = app.siphon.vessels[0];
    const v2 = app.siphon.vessels[1];
    ctx.textAlign = 'left';
    ctx.font = '600 12px "Segoe UI", Roboto, sans-serif';

    if (v1) {
      ctx.fillStyle = v1.matched ? '#5eead4' : THEME.textPrimary;
      ctx.fillText(
        `${v1.matched ? '✓' : '○'} V1: ${Math.round(v1.level * 100)}% / ${Math.round(v1.targetLevel * 100)}%`,
        cardX + 16,
        cardY + 52
      );
    }
    if (v2) {
      ctx.fillStyle = v2.matched ? '#5eead4' : THEME.textPrimary;
      ctx.fillText(
        `${v2.matched ? '✓' : '○'} V2: ${Math.round(v2.level * 100)}% / ${Math.round(v2.targetLevel * 100)}%`,
        cardX + 175,
        cardY + 52
      );
    }

    // Row 3: Remaining objectives, Live Score & Bonus callout
    let openGates = 0;
    for (const gate of app.gates) {
      if (gate.isOpen) openGates += 1;
    }
    ctx.fillStyle = openGates === app.gates.length ? '#5eead4' : THEME.accentGold;
    ctx.fillText(`Gates: ${openGates}/${app.gates.length}`, cardX + 16, cardY + 78);

    ctx.textAlign = 'right';
    ctx.fillStyle = THEME.accentCyan;
    ctx.font = '700 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`SCORE: ${app.score.total}`, cardX + cardW - 16, cardY + 78);

    if (app.score.lastBonusTimer > 0 && app.score.lastBonusText) {
      ctx.globalAlpha = Math.min(1, app.score.lastBonusTimer);
      ctx.fillStyle = app.score.lastBonusColor;
      ctx.font = '700 11px "Segoe UI", Roboto, sans-serif';
      ctx.fillText(app.score.lastBonusText, cardX + cardW - 16, cardY + 52);
      ctx.globalAlpha = 1;
    }

    // Row 4: Controls hint
    ctx.textAlign = 'left';
    ctx.fillStyle = THEME.textMuted;
    ctx.font = '400 11px "Segoe UI", Roboto, sans-serif';
    const hint =
      app.level.number === 2
        ? 'Siphons: [Q]/[E] or Click  |  Gates: [1]/[2] or Click  |  [P] Pause'
        : 'Click vessel to route  |  [1]/[2] or Click GATE to open  |  [P] Pause';
    ctx.fillText(hint, cardX + 16, cardY + 108);

    ctx.restore();

    // Sound toggle pill (top-left below HUD)
    ctx.save();
    ctx.fillStyle = THEME.panelBg;
    ctx.strokeStyle = app.audio.enabled ? THEME.accentCyan : THEME.panelBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(24, 152, 96, 22, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = app.audio.enabled ? THEME.accentCyan : THEME.textMuted;
    ctx.font = '600 10px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SFX: ${app.audio.enabled ? 'ON' : 'OFF'} [M]`, 72, 167);
    ctx.restore();

    if (app.level.number === 2) {
      renderLevel2StatusHud(ctx);
    }

    // Clear pre-change warning before 10s waterline surge
    if (app.risingWater.active && app.risingWater.targetLevel < 1) {
      const remaining = app.risingWater.stepInterval - app.risingWater.stepTimer;
      if (remaining <= 2.5) {
        ctx.save();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.92)';
        ctx.font = '700 13px "Segoe UI", Roboto, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `⚠ WATERLINE RISING IN ${remaining.toFixed(1)}s`,
          LOGICAL_WIDTH * 0.5,
          34
        );
        ctx.restore();
      }
    }
  }

  function renderLevel2StatusHud(ctx) {
    const w = app.wind;
    const rw = app.risingWater;
    const boxW = 210;
    const boxH = 104;
    const boxX = LOGICAL_WIDTH - boxW - 24;
    const boxY = 18;

    ctx.save();
    ctx.fillStyle = THEME.panelBg;
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    // Crosswind
    const arrow = w.direction > 0 ? '→' : '←';
    const strengthPct = Math.round(w.strength * 100);
    ctx.fillStyle = THEME.accentGold;
    ctx.font = '700 10px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CROSSWIND', boxX + 12, boxY + 20);

    ctx.fillStyle = w.strength >= 0.78 ? '#fca5a5' : THEME.accentCyan;
    ctx.font = '700 12px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${arrow} ${strengthPct}%${w.strength >= 0.78 ? ' ⚠' : ''}`, boxX + boxW - 12, boxY + 20);

    const barX = boxX + 12;
    const barW = boxW - 24;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.roundRect(barX, boxY + 28, barW, 6, 3);
    ctx.fill();

    ctx.fillStyle = w.strength > 0.7 ? THEME.accentGold : THEME.accentCyan;
    ctx.beginPath();
    ctx.roundRect(barX, boxY + 28, barW * w.strength, 6, 3);
    ctx.fill();

    // Rising Waterline
    const waterPct = Math.round(rw.level * 100);
    ctx.fillStyle = THEME.textMuted;
    ctx.font = '700 10px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WATERLINE', boxX + 12, boxY + 56);

    ctx.fillStyle = waterPct >= 70 ? '#f87171' : waterPct >= 40 ? THEME.accentGold : THEME.accentCyan;
    ctx.font = '700 12px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${waterPct}%`, boxX + boxW - 12, boxY + 56);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.roundRect(barX, boxY + 64, barW, 6, 3);
    ctx.fill();

    ctx.fillStyle = waterPct >= 70 ? '#f87171' : THEME.accentCyan;
    ctx.beginPath();
    ctx.roundRect(barX, boxY + 64, barW * rw.level, 6, 3);
    ctx.fill();

    // Lever Availability
    const anySubmerged = isLowerControlSubmerged(0) || isLowerControlSubmerged(1);
    ctx.textAlign = 'left';
    ctx.fillStyle = THEME.textMuted;
    ctx.font = '700 10px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('LOWER LEVERS', boxX + 12, boxY + 90);

    ctx.textAlign = 'right';
    ctx.fillStyle = anySubmerged ? '#f87171' : '#5eead4';
    ctx.font = '700 11px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(anySubmerged ? 'SUBMERGED' : 'READY', boxX + boxW - 12, boxY + 90);

    ctx.restore();
  }

  function renderVictoryOverlay(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(11, 21, 32, 0.68)';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Completion panel
    const panelW = 460;
    const panelH = 310;
    const panelX = (LOGICAL_WIDTH - panelW) * 0.5;
    const panelY = 235;

    ctx.fillStyle = THEME.panelBg;
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5eead4';
    ctx.font = '700 30px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`LEVEL ${app.level.number} COMPLETE!`, LOGICAL_WIDTH * 0.5, panelY + 56);

    ctx.fillStyle = THEME.textPrimary;
    ctx.font = '500 15px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(
      `Time: ${app.level.elapsedTime.toFixed(1)}s   |   Mistakes: ${app.level.mistakes}/${app.level.maxMistakes}`,
      LOGICAL_WIDTH * 0.5,
      panelY + 92
    );

    ctx.fillStyle = THEME.accentGold;
    ctx.font = '700 15px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(
      `Total Score: ${app.score.total}   (+${app.score.levelScore} this level)`,
      LOGICAL_WIDTH * 0.5,
      panelY + 118
    );

    // Proceed to Level 2 button (matches hitbox in handlePointerDown)
    const hasNext = Boolean(LEVEL_CONFIGS[app.level.number + 1]);
    const nextLabel = hasNext ? `PROCEED TO LEVEL ${app.level.number + 1}` : 'PLAY LEVEL 1 AGAIN';
    const nextBtn = { x: LOGICAL_WIDTH * 0.5 - 110, y: 390, w: 220, h: 42 };

    ctx.fillStyle = 'rgba(94, 234, 212, 0.22)';
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(nextBtn.x, nextBtn.y, nextBtn.w, nextBtn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5eead4';
    ctx.font = '700 14px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(nextLabel, LOGICAL_WIDTH * 0.5, nextBtn.y + 26);

    // Replay button
    const replayBtn = { x: LOGICAL_WIDTH * 0.5 - 80, y: 446, w: 160, h: 34 };
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(replayBtn.x, replayBtn.y, replayBtn.w, replayBtn.h, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = THEME.textMuted;
    ctx.font = '600 12px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`RETRY LEVEL ${app.level.number}`, LOGICAL_WIDTH * 0.5, replayBtn.y + 21);

    // Restart and Main Menu buttons
    const restartBtn = { x: LOGICAL_WIDTH * 0.5 - 155, y: 486, w: 145, h: 38 };
    const menuBtn = { x: LOGICAL_WIDTH * 0.5 + 10, y: 486, w: 145, h: 38 };

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(restartBtn.x, restartBtn.y, restartBtn.w, restartBtn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = THEME.textPrimary;
    ctx.font = '600 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('RESTART GAME', restartBtn.x + restartBtn.w * 0.5, restartBtn.y + 24);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = THEME.textMuted;
    ctx.font = '600 12px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('MAIN MENU', menuBtn.x + menuBtn.w * 0.5, menuBtn.y + 24);

    ctx.restore();
  }

  function renderGameOverOverlay(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(11, 21, 32, 0.72)';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const panelW = 460;
    const panelH = 265;
    const panelX = (LOGICAL_WIDTH - panelW) * 0.5;
    const panelY = 235;

    ctx.fillStyle = THEME.panelBg;
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f87171';
    ctx.font = '700 30px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LEVEL FAILED', LOGICAL_WIDTH * 0.5, panelY + 54);

    const submergedFail = app.level.failureReason === 'submerged';
    ctx.fillStyle = THEME.textPrimary;
    ctx.font = '500 14px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(
      submergedFail
        ? 'Lower gate levers were submerged before completion.'
        : 'Too many mistimed gate attempts.',
      LOGICAL_WIDTH * 0.5,
      panelY + 92
    );

    ctx.fillStyle = THEME.textMuted;
    ctx.font = '600 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`Score: ${app.score.total}`, LOGICAL_WIDTH * 0.5, panelY + 120);

    // Retry Level & Restart Game buttons (match hitboxes in handlePointerDown)
    const retryBtn = { x: LOGICAL_WIDTH * 0.5 - 155, y: 390, w: 145, h: 40 };
    const restartBtn = { x: LOGICAL_WIDTH * 0.5 + 10, y: 390, w: 145, h: 40 };
    const menuBtn = { x: LOGICAL_WIDTH * 0.5 - 80, y: 446, w: 160, h: 34 };

    ctx.fillStyle = 'rgba(234, 182, 118, 0.22)';
    ctx.strokeStyle = THEME.accentGold;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(retryBtn.x, retryBtn.y, retryBtn.w, retryBtn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = THEME.accentGold;
    ctx.font = '700 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`RETRY LEVEL ${app.level.number}`, retryBtn.x + retryBtn.w * 0.5, retryBtn.y + 25);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(restartBtn.x, restartBtn.y, restartBtn.w, restartBtn.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = THEME.textPrimary;
    ctx.font = '600 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('RESTART GAME', restartBtn.x + restartBtn.w * 0.5, restartBtn.y + 25);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = THEME.textMuted;
    ctx.font = '600 11px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('MAIN MENU', LOGICAL_WIDTH * 0.5, menuBtn.y + 21);

    ctx.restore();
  }

  function renderPausedOverlay(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(11, 21, 32, 0.55)';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    ctx.fillStyle = THEME.textPrimary;
    ctx.font = '700 32px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.46);

    ctx.fillStyle = THEME.textMuted;
    ctx.font = '400 16px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Press SPACE, ESC, or P to Resume', LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.52);
    ctx.restore();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
