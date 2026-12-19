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
    skyTop: '#0b1520',
    skyMid: '#183047',
    skyHorizon: '#3c5d75',
    sunGlow: 'rgba(244, 198, 134, 0.22)',
    mountainFar: '#1e354a',
    mountainMid: '#142638',
    mountainNear: '#0d1b28',
    snowHighlight: '#dce9f2',
    cableSteel: '#7c93a6',
    cableHighlight: '#b9cad7',
    gondolaBody: '#d96b38',
    gondolaTrim: '#f2e8dc',
    gondolaGlass: '#8ecae6',
    stationDark: '#101d2b',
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
    skyGrad.addColorStop(0.58, THEME.skyMid);
    skyGrad.addColorStop(1, THEME.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle alpine sun/moon glow
    const glowGrad = ctx.createRadialGradient(960, 190, 10, 960, 190, 260);
    glowGrad.addColorStop(0, THEME.sunGlow);
    glowGrad.addColorStop(1, 'rgba(244, 198, 134, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(680, 0, 560, 460);

    // Far mountain range
    ctx.fillStyle = THEME.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    ctx.lineTo(0, 440);
    ctx.lineTo(190, 320);
    ctx.lineTo(360, 410);
    ctx.lineTo(580, 250);
    ctx.lineTo(790, 385);
    ctx.lineTo(1030, 210);
    ctx.lineTo(1280, 340);
    ctx.lineTo(1280, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Snow caps on far peaks
    ctx.fillStyle = THEME.snowHighlight;
    ctx.globalAlpha = 0.22;
    drawSnowCap(ctx, 580, 250, 72, 46);
    drawSnowCap(ctx, 1030, 210, 92, 58);
    ctx.globalAlpha = 1;

    // Mid-ground ridge
    ctx.fillStyle = THEME.mountainMid;
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    ctx.lineTo(0, 530);
    ctx.lineTo(250, 445);
    ctx.lineTo(520, 520);
    ctx.lineTo(840, 420);
    ctx.lineTo(1110, 490);
    ctx.lineTo(1280, 430);
    ctx.lineTo(1280, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Foreground valley silhouette
    ctx.fillStyle = THEME.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    ctx.lineTo(0, 620);
    ctx.lineTo(340, 575);
    ctx.lineTo(720, 635);
    ctx.lineTo(1040, 565);
    ctx.lineTo(1280, 610);
    ctx.lineTo(1280, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }

  function drawSnowCap(ctx, peakX, peakY, halfWidth, height) {
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX - halfWidth, peakY + height);
    ctx.lineTo(peakX - halfWidth * 0.35, peakY + height * 0.72);
    ctx.lineTo(peakX, peakY + height * 0.92);
    ctx.lineTo(peakX + halfWidth * 0.4, peakY + height * 0.68);
    ctx.lineTo(peakX + halfWidth, peakY + height);
    ctx.closePath();
    ctx.fill();
  }

  function renderTramwaySpan(ctx) {
    const startX = 110;
    const startY = 470;
    const endX = 1170;
    const endY = 235;
    const sag = 58;

    // Valley & Summit station pylons
    drawStationPylon(ctx, startX, startY, 175);
    drawStationPylon(ctx, endX, endY, 210);

    // Track cable (upper) & haulage cable (lower) with catenary sag
    drawCatenaryCable(ctx, startX, startY, endX, endY, sag, THEME.cableHighlight, 2.5);
    drawCatenaryCable(ctx, startX, startY + 14, endX, endY + 14, sag + 8, THEME.cableSteel, 1.5);

    // Ambient gondola cabin
    const pos = getPointOnCatenary(startX, startY, endX, endY, sag, app.ambientT);
    const sway = Math.sin(app.time * 1.1) * 0.035;
    drawGondolaCabin(ctx, pos.x, pos.y, sway);
  }

  function drawStationPylon(ctx, x, y, height) {
    ctx.save();
    ctx.strokeStyle = THEME.stationDark;
    ctx.fillStyle = THEME.stationDark;
    ctx.lineWidth = 6;

    ctx.beginPath();
    ctx.moveTo(x - 24, y + height);
    ctx.lineTo(x - 6, y);
    ctx.lineTo(x + 6, y);
    ctx.lineTo(x + 24, y + height);
    ctx.stroke();

    // Crossbar
    ctx.fillRect(x - 18, y - 6, 36, 10);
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

  function drawGondolaCabin(ctx, x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Hanger arm
    ctx.strokeStyle = THEME.cableHighlight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 26);
    ctx.stroke();

    // Cabin body
    ctx.fillStyle = THEME.gondolaBody;
    ctx.beginPath();
    ctx.roundRect(-22, 26, 44, 34, 7);
    ctx.fill();

    // Roof trim
    ctx.fillStyle = THEME.gondolaTrim;
    ctx.fillRect(-18, 26, 36, 5);

    // Windows
    ctx.fillStyle = THEME.gondolaGlass;
    ctx.beginPath();
    ctx.roundRect(-16, 34, 13, 14, 3);
    ctx.roundRect(3, 34, 13, 14, 3);
    ctx.fill();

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
