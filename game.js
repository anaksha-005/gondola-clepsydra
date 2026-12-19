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

  const GAME_STATES = Object.freeze({
    BOOT: 'BOOT',
    TITLE: 'TITLE',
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

  function handleKeyDown(event) {
    if (event.code === 'Space' || event.code === 'Enter') {
      if (app.state === GAME_STATES.TITLE) {
        event.preventDefault();
        setState(GAME_STATES.PLAYING);
      } else if (app.state === GAME_STATES.PAUSED) {
        event.preventDefault();
        setState(GAME_STATES.PLAYING);
      }
    } else if (event.code === 'Escape' || event.code === 'KeyP') {
      if (app.state === GAME_STATES.PLAYING) {
        setState(GAME_STATES.PAUSED);
      } else if (app.state === GAME_STATES.PAUSED) {
        setState(GAME_STATES.PLAYING);
      }
    } else if (event.code === 'KeyR' && app.state !== GAME_STATES.TITLE) {
      setState(GAME_STATES.TITLE);
    }
  }

  function handlePointerDown() {
    if (app.state === GAME_STATES.TITLE) {
      setState(GAME_STATES.PLAYING);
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
    drawMountainLayer(
      ctx,
      [
        [0, 455],
        [150, 330],
        [295, 405],
        [490, 235],
        [670, 370],
        [860, 265],
        [1045, 185],
        [1280, 320],
      ],
      THEME.mountainFar
    );

    // Snow caps on far peaks
    drawSnowFacet(ctx, 490, 235, 95, 62);
    drawSnowFacet(ctx, 860, 265, 72, 48);
    drawSnowFacet(ctx, 1045, 185, 110, 74);

    // Drifting valley mist behind mid-ground
    renderMistBand(ctx, 390, 55, 0.09);

    // Mid-ground rocky ridge
    drawMountainLayer(
      ctx,
      [
        [0, 535],
        [185, 435],
        [375, 495],
        [595, 395],
        [790, 475],
        [1015, 340],
        [1280, 415],
      ],
      THEME.mountainMid
    );
    drawSnowFacet(ctx, 595, 395, 56, 34, 0.45);
    drawSnowFacet(ctx, 1015, 340, 74, 42, 0.55);

    // Mid-ground mist
    renderMistBand(ctx, 510, 48, 0.07);

    // Foothill pine silhouettes
    renderPineRidge(ctx, 575, 34);

    // Foreground valley cliffs
    drawMountainLayer(
      ctx,
      [
        [0, 615],
        [230, 565],
        [490, 635],
        [770, 585],
        [1020, 535],
        [1280, 585],
      ],
      THEME.mountainNear
    );
  }

  function renderStars(ctx) {
    ctx.save();
    ctx.fillStyle = '#dce9f2';
    const stars = [
      [110, 58, 1.3],
      [240, 92, 1.0],
      [380, 44, 1.5],
      [530, 76, 1.1],
      [690, 38, 1.4],
      [830, 68, 1.0],
      [1150, 52, 1.2],
      [1220, 95, 1.1],
    ];
    for (const [x, y, r] of stars) {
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
    const valley = { x: 120, y: 495 };
    const pylon = { x: 710, y: 345 };
    const summit = { x: 1165, y: 225 };

    // Mechanical platforms & support tower
    drawMechanicalStation(ctx, valley.x, valley.y, 'VALLEY', 1);
    drawSupportPylon(ctx, pylon.x, pylon.y, 265);
    drawMechanicalStation(ctx, summit.x, summit.y, 'SUMMIT', -1);

    // Primary track cables (upper) & haulage cables (lower)
    drawCatenaryCable(ctx, valley.x, valley.y, pylon.x, pylon.y, 34, THEME.cableHighlight, 2.8);
    drawCatenaryCable(ctx, pylon.x, pylon.y, summit.x, summit.y, 24, THEME.cableHighlight, 2.8);

    drawCatenaryCable(ctx, valley.x, valley.y + 13, pylon.x, pylon.y + 13, 39, THEME.cableSteel, 1.6);
    drawCatenaryCable(ctx, pylon.x, pylon.y + 13, summit.x, summit.y + 13, 28, THEME.cableSteel, 1.6);

    // Counter-balanced gondola cabins
    const tA = app.ambientT;
    const posA = getPointOnCatenary(valley.x, valley.y, pylon.x, pylon.y, 34, tA);
    const swayA = Math.sin(app.time * 1.15) * 0.032;
    drawGondolaCabin(ctx, posA.x, posA.y, swayA, 'G1');

    const tB = 1 - app.ambientT * 0.85;
    const posB = getPointOnCatenary(pylon.x, pylon.y, summit.x, summit.y, 24, tB);
    const swayB = Math.sin(app.time * 1.15 + 1.4) * 0.028;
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

  function renderStateOverlay(ctx) {
    if (app.state === GAME_STATES.TITLE) {
      renderTitleScreen(ctx);
    } else if (app.state === GAME_STATES.PLAYING) {
      renderPlayingPlaceholder(ctx);
    } else if (app.state === GAME_STATES.PAUSED) {
      renderPausedOverlay(ctx);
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

    // Prompt
    const pulse = 0.65 + 0.35 * Math.sin(app.time * 3);
    ctx.fillStyle = THEME.accentCyan;
    ctx.globalAlpha = pulse;
    ctx.font = '600 15px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('CLICK OR PRESS SPACE TO ENTER', LOGICAL_WIDTH * 0.5, cardY + 190);

    ctx.restore();
  }

  function renderPlayingPlaceholder(ctx) {
    ctx.save();
    ctx.fillStyle = THEME.panelBg;
    ctx.strokeStyle = THEME.panelBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(28, 24, 340, 66, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = THEME.textPrimary;
    ctx.font = '600 15px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STATE: PLAYING (FOUNDATION READY)', 46, 52);

    ctx.fillStyle = THEME.textMuted;
    ctx.font = '400 13px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Press ESC or P to Pause  |  R for Title', 46, 74);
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
