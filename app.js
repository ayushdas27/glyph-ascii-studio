/* ==========================================================================
   GLYPH — Fullscreen Rotating Gargantua ASCII Studio
   - Default scene: live rotating assets/gargantua.mp4 rendered in ASCII
     across the entire viewport with interactive hover warp & click pulse
   - Clean sorted top-right menu bar: Upload & Editor collapsible drawers
   - Loader: ONLY yellow, orange & brown scramble -> plain white -> shine
   ========================================================================== */

import { initCloudBackground } from './cloud-bg.js';
import { createBlackHoleSim } from './blackhole-sim.js';
import {
  buildInteractiveField,
  renderInteractiveField,
  renderAsciiFrame,
  extractAsciiText,
} from './ascii-engine.js';
import { createSampleImage, renderVideoDemoFrame } from './samples.js';

// Real-time RK4 Kerr/Schwarzschild physics black hole raytracer (enhanced resolution)
const bhSim = createBlackHoleSim(512, 288);

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
const state = {
  mode: 'video',              // live RK4 Kerr/Schwarzschild ASCII physics simulation
  colorMode: 'color',         // 'color' | 'bw'
  monoTint: '#f5f5f5',
  cols: 160,
  charset: 'classic',         // " .:-=+*#%@"
  brightness: 0,
  contrast: 1.18,
  saturation: 1.35,
  invert: false,
  glow: true,
  interactive: true,

  // Media
  currentImageSource: null,
  currentField: null,
  activeImageSample: 'blackhole',
  videoSourceType: 'physics', // 'physics' | 'demo' | 'file' | 'webcam'
  activeVideoSample: 'physics',
  isPlaying: true,
  compareEnabled: false,
  comparePct: 50,

  // Recording
  mediaRecorder: null,
  recordedChunks: [],
  isRecording: false,

  // Loops
  imageRafId: null,
  videoRafId: null,
  webcamStream: null,
  videoObjectUrl: null,
  demoStartTime: performance.now(),
};

const interaction = {
  pointerActive: false,
  px: 0,
  py: 0,
  rippleActive: false,
  rx: 0,
  ry: 0,
  rippleStart: 0,
  rippleAge: 0,
  introActive: false,
  introStart: 0,
  introElapsed: 0,
  introDuration: 2.2,
  interactiveEnabled: true,
};

const demoCanvas = document.createElement('canvas');
demoCanvas.width = 640;
demoCanvas.height = 360;

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const el = {
  cloudBg: document.getElementById('cloud-bg'),

  loader: document.getElementById('loader'),
  loaderGlyphs: document.getElementById('loader-glyphs'),
  loaderTitleWrap: document.getElementById('loader-title-wrap'),
  loaderTitle: document.getElementById('loader-title'),
  loaderProgress: document.getElementById('loader-progress-bar'),

  btnMenuUpload: document.getElementById('btn-menu-upload'),
  btnMenuEditor: document.getElementById('btn-menu-editor'),
  drawerUpload: document.getElementById('drawer-upload'),
  drawerEditor: document.getElementById('drawer-editor'),

  tabVideo: document.getElementById('tab-video'),
  tabImage: document.getElementById('tab-image'),
  uploadBtnLabel: document.getElementById('upload-btn-label'),
  fileInput: document.getElementById('file-input'),
  uploadActions: document.getElementById('upload-actions'),
  btnScatter: document.getElementById('btn-scatter'),
  btnCompare: document.getElementById('btn-compare'),
  btnRemoveFile: document.getElementById('btn-remove-file'),

  dropzone: document.getElementById('dropzone'),
  asciiCanvas: document.getElementById('ascii-canvas'),
  compareLayer: document.getElementById('compare-layer'),
  originalCanvas: document.getElementById('original-canvas'),
  compareHandle: document.getElementById('compare-handle'),

  videoControls: document.getElementById('video-controls'),
  btnPlayPause: document.getElementById('btn-play-pause'),
  iconPlay: document.getElementById('icon-play'),
  iconPause: document.getElementById('icon-pause'),
  timeCurrent: document.getElementById('time-current'),
  timeDuration: document.getElementById('time-duration'),
  videoSeek: document.getElementById('video-seek'),
  btnMute: document.getElementById('btn-mute'),
  iconVolOn: document.getElementById('icon-vol-on'),
  iconVolOff: document.getElementById('icon-vol-off'),
  sourceVideo: document.getElementById('source-video'),

  btnSceneBlackhole: document.getElementById('btn-scene-blackhole'),
  btnWebcam: document.getElementById('btn-webcam'),

  colorSegBtns: document.querySelectorAll('[data-colormode]'),
  monoTintRow: document.getElementById('mono-tint-row'),
  tintDots: document.querySelectorAll('[data-tint]'),
  satWrap: document.getElementById('sat-wrap'),

  ctrlCols: document.getElementById('ctrl-cols'),
  valCols: document.getElementById('val-cols'),
  ctrlCharset: document.getElementById('ctrl-charset'),
  ctrlBrightness: document.getElementById('ctrl-brightness'),
  valBrightness: document.getElementById('val-brightness'),
  ctrlContrast: document.getElementById('ctrl-contrast'),
  valContrast: document.getElementById('val-contrast'),
  ctrlSaturation: document.getElementById('ctrl-saturation'),
  valSaturation: document.getElementById('val-saturation'),
  ctrlInteractive: document.getElementById('ctrl-interactive'),
  ctrlInvert: document.getElementById('ctrl-invert'),
  ctrlGlow: document.getElementById('ctrl-glow'),
  btnReset: document.getElementById('btn-reset'),

  btnDownloadPng: document.getElementById('btn-download-png'),
  btnRecordWebm: document.getElementById('btn-record-webm'),
  recordLabel: document.getElementById('record-label'),
  btnCopyTxt: document.getElementById('btn-copy-txt'),
  btnDownloadTxt: document.getElementById('btn-download-txt'),

  toast: document.getElementById('toast'),
};

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------
let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2200);
}

function formatTime(secs) {
  if (!isFinite(secs) || secs < 0) return '00:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getRenderOptions() {
  return {
    cols: state.cols,
    charset: state.charset,
    colorMode: state.colorMode,
    monoTint: state.monoTint,
    brightness: state.brightness,
    contrast: state.contrast,
    saturation: state.saturation,
    invert: state.invert,
    glow: state.glow,
  };
}

// ---------------------------------------------------------------------------
// 1. Loading Screen: ONLY Yellow, Orange & Brown -> Plain White -> Shine
// ---------------------------------------------------------------------------
const LOADER_ASCII_CHARS = [
  '@', '#', '%', '*', '+', '=', ':', '.', '/', '\\', '|', '{', '}',
  '[', ']', '~', '^', '$', '&', '<', '>', '_', '0', '1', ';', '!',
  '?', '-', '(', ')',
];

// Strictly yellow, orange, and brown palette
const LOADER_COLORS = [
  '#ffe57f', // bright solar yellow
  '#ffcf5c', // warm gold yellow
  '#ff9f2e', // luminous orange
  '#e86a17', // deep accretion orange
  '#c95812', // burnt orange
  '#a64610', // amber brown
  '#8c3c12', // warm espresso brown
  '#d48a2e', // golden ochre
];

let loaderAbort = null;

function initLoaderParallax() {
  window.addEventListener('mousemove', (e) => {
    if (el.loader.classList.contains('is-done')) return;
    const dx = (e.clientX / window.innerWidth - 0.5) * -28;
    const dy = (e.clientY / window.innerHeight - 0.5) * -20;
    el.loaderGlyphs.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  });
}

function runLoaderSequence() {
  if (loaderAbort) loaderAbort.abort();
  const controller = new AbortController();
  loaderAbort = controller;

  document.body.classList.add('loading-active');
  el.loader.classList.remove('is-done');
  el.loaderTitleWrap.classList.remove('shine');
  el.loaderProgress.style.width = '0%';

  el.loaderGlyphs.innerHTML = '';
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const spreadX = Math.min(vw * 0.44, 520);
  const spreadY = Math.min(vh * 0.4, 340);

  const glyphEls = [];
  for (let i = 0; i < 38; i++) {
    const span = document.createElement('span');
    span.className = 'floating-glyph';
    span.textContent = LOADER_ASCII_CHARS[i % LOADER_ASCII_CHARS.length];

    const col = LOADER_COLORS[i % LOADER_COLORS.length];
    span.style.color = col;
    span.style.textShadow = `0 0 12px ${col}`;

    const angle = (i / 38) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    const radius = 0.28 + Math.random() * 0.72;
    const tx = Math.cos(angle) * spreadX * radius;
    const ty = Math.sin(angle) * spreadY * radius;
    const rot = (Math.random() - 0.5) * 26;
    const size = 15 + Math.random() * 34;
    const blur = Math.random() > 0.58 ? (0.8 + Math.random() * 1.6).toFixed(2) : 0;
    const opacity = (0.24 + Math.random() * 0.44).toFixed(2);

    span.style.fontSize = `${size}px`;
    if (blur > 0) span.style.filter = `blur(${blur}px)`;
    span.style.setProperty('--g-opacity', opacity);
    span.style.transform = `translate(${tx * 0.88}px, ${ty * 0.88}px) scale(0.75) rotate(${rot}deg)`;

    el.loaderGlyphs.appendChild(span);
    glyphEls.push({ span, tx, ty, rot, delay: 40 + i * 24 });
  }

  glyphEls.forEach(({ span, tx, ty, rot, delay }) => {
    const t = setTimeout(() => {
      if (controller.signal.aborted) return;
      span.classList.add('visible');
      span.style.transform = `translate(${tx}px, ${ty}px) scale(1) rotate(${rot}deg)`;
    }, delay);
    controller.signal.addEventListener('abort', () => clearTimeout(t));
  });

  const letterSpans = Array.from(el.loaderTitle.querySelectorAll('span'));
  letterSpans.forEach((sp) => {
    sp.classList.remove('locked');
    sp.classList.add('scrambling');
  });

  const scrambleDuration = 1650;
  const start = performance.now();
  let shineTriggered = false;

  const tick = (now) => {
    if (controller.signal.aborted) return;
    const elapsed = now - start;
    el.loaderProgress.style.width = `${Math.min(100, (elapsed / scrambleDuration) * 100)}%`;

    letterSpans.forEach((sp, idx) => {
      const targetChar = sp.dataset.char;
      const lockAt = 460 + idx * 230;
      if (elapsed >= lockAt) {
        if (sp.textContent !== targetChar) sp.textContent = targetChar;
        sp.classList.remove('scrambling');
        sp.classList.add('locked');
        sp.style.color = '#ffffff';
        sp.style.textShadow = 'none';
      } else if (Math.random() > 0.3) {
        const rc = LOADER_COLORS[Math.floor(Math.random() * LOADER_COLORS.length)];
        sp.textContent =
          LOADER_ASCII_CHARS[Math.floor(Math.random() * LOADER_ASCII_CHARS.length)];
        sp.style.color = rc;
        sp.style.textShadow = `0 0 18px ${rc}`;
      }
    });

    if (elapsed < scrambleDuration) {
      requestAnimationFrame(tick);
    } else if (!shineTriggered) {
      shineTriggered = true;
      letterSpans.forEach((sp) => {
        sp.textContent = sp.dataset.char;
        sp.classList.remove('scrambling');
        sp.classList.add('locked');
        sp.style.color = '#ffffff';
        sp.style.textShadow = 'none';
      });
      el.loaderTitleWrap.classList.add('shine');
      const exitTimer = setTimeout(() => {
        if (!controller.signal.aborted) dismissLoader();
      }, 820);
      controller.signal.addEventListener('abort', () => clearTimeout(exitTimer));
    }
  };

  requestAnimationFrame(tick);
}

function dismissLoader() {
  if (loaderAbort) {
    loaderAbort.abort();
    loaderAbort = null;
  }
  el.loader.classList.add('is-done');
  document.body.classList.remove('loading-active');
}

// ---------------------------------------------------------------------------
// 2. Sorted Menu Drawers (Upload | Editor)
// ---------------------------------------------------------------------------
function toggleDrawer(target) {
  const isUpload = target === 'upload';
  const drawer = isUpload ? el.drawerUpload : el.drawerEditor;
  const other = isUpload ? el.drawerEditor : el.drawerUpload;
  const btn = isUpload ? el.btnMenuUpload : el.btnMenuEditor;
  const otherBtn = isUpload ? el.btnMenuEditor : el.btnMenuUpload;

  const opening = drawer.classList.contains('hidden');
  other.classList.add('hidden');
  otherBtn.classList.remove('active');
  otherBtn.setAttribute('aria-expanded', 'false');

  drawer.classList.toggle('hidden', !opening);
  btn.classList.toggle('active', opening);
  btn.setAttribute('aria-expanded', String(opening));
}

function closeAllDrawers() {
  el.drawerUpload.classList.add('hidden');
  el.drawerEditor.classList.add('hidden');
  el.btnMenuUpload.classList.remove('active');
  el.btnMenuEditor.classList.remove('active');
  el.btnMenuUpload.setAttribute('aria-expanded', 'false');
  el.btnMenuEditor.setAttribute('aria-expanded', 'false');
}

// ---------------------------------------------------------------------------
// 3. Fullscreen Interactive Cursor & Shockwave (Works on BOTH Video & Image)
// ---------------------------------------------------------------------------
function canvasCoordsFromEvent(e) {
  const w = el.asciiCanvas.width;
  const h = el.asciiCanvas.height;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!w || !h || !vw || !vh) return { x: 0, y: 0 };

  // Account for object-fit: contain
  const scale = Math.min(vw / w, vh / h);
  const drawW = w * scale;
  const drawH = h * scale;
  const offsetX = (vw - drawW) / 2;
  const offsetY = (vh - drawH) / 2;

  return {
    x: (e.clientX - offsetX) / scale,
    y: (e.clientY - offsetY) / scale,
  };
}

function initCanvasInteraction() {
  el.dropzone.addEventListener('pointermove', (e) => {
    if (bhSim && state.videoSourceType === 'physics' && (state.mode === 'video' || state.activeImageSample === 'blackhole')) {
      bhSim.setMouse(
        e.clientX / Math.max(window.innerWidth, 1),
        e.clientY / Math.max(window.innerHeight, 1)
      );
    }
    if (!state.interactive) return;
    const pt = canvasCoordsFromEvent(e);
    interaction.pointerActive = true;
    interaction.px = pt.x;
    interaction.py = pt.y;
  });

  el.dropzone.addEventListener('pointerleave', () => {
    interaction.pointerActive = false;
  });

  el.dropzone.addEventListener('pointerdown', (e) => {
    if (!state.interactive) return;
    const pt = canvasCoordsFromEvent(e);
    interaction.rippleActive = true;
    interaction.rx = pt.x;
    interaction.ry = pt.y;
    interaction.rippleStart = performance.now();
    interaction.rippleAge = 0;
  });
}

// ---------------------------------------------------------------------------
// 4. Image Field (Interactive + Scatter Intro)
// ---------------------------------------------------------------------------
function rebuildImageField(triggerIntro = false) {
  if (!state.currentImageSource) return;
  const field = buildInteractiveField(state.currentImageSource, getRenderOptions());
  if (!field) return;
  state.currentField = field;

  if (state.compareEnabled) {
    el.originalCanvas.width = field.targetW;
    el.originalCanvas.height = field.targetH;
    el.originalCanvas
      .getContext('2d')
      .drawImage(state.currentImageSource, 0, 0, field.targetW, field.targetH);
    updateCompareClip();
  }

  if (triggerIntro) {
    triggerScatterIntro();
  } else {
    renderInteractiveField(state.currentField, el.asciiCanvas, interaction, state.glow);
  }
}

function triggerScatterIntro() {
  if (!state.currentField) return;
  interaction.introActive = true;
  interaction.introStart = performance.now();
  interaction.introElapsed = 0;
}

function stopImageLoop() {
  if (state.imageRafId) {
    cancelAnimationFrame(state.imageRafId);
    state.imageRafId = null;
  }
}

function startImageLoop() {
  stopImageLoop();
  const loop = (now) => {
    if (state.mode !== 'image') return;

    if (interaction.introActive) {
      interaction.introElapsed = (now - interaction.introStart) / 1000;
      if (interaction.introElapsed >= interaction.introDuration + 0.15) {
        interaction.introActive = false;
      }
    }
    if (interaction.rippleActive) {
      interaction.rippleAge = (now - interaction.rippleStart) / 1000;
      if (interaction.rippleAge > 1.15) interaction.rippleActive = false;
    }
    interaction.interactiveEnabled = state.interactive;

    if (state.currentField) {
      renderInteractiveField(
        state.currentField,
        el.asciiCanvas,
        interaction,
        state.glow,
        now,
        false
      );
    }
    state.imageRafId = requestAnimationFrame(loop);
  };
  state.imageRafId = requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------------
// 5. Video Loop (Default: Rotating Gargantua Black Hole MP4)
// ---------------------------------------------------------------------------
function loadGargantuaVideo() {
  stopWebcam();
  state.videoSourceType = 'gargantua';
  state.activeVideoSample = 'gargantua';

  el.sourceVideo.srcObject = null;
  el.sourceVideo.src = 'assets/gargantua.mp4';
  el.sourceVideo.loop = true;
  el.sourceVideo.muted = true;
  el.btnMute.classList.add('hidden');
  el.videoSeek.disabled = false;

  el.sourceVideo.onloadedmetadata = () => {
    el.timeDuration.textContent = formatTime(el.sourceVideo.duration);
    el.sourceVideo.play().catch(() => {});
  };
  el.sourceVideo.play().catch(() => {});
  state.isPlaying = true;
  syncPlayPauseIcons();
}

function stopVideoLoop() {
  if (state.videoRafId) {
    cancelAnimationFrame(state.videoRafId);
    state.videoRafId = null;
  }
}

function stopWebcam() {
  if (state.webcamStream) {
    state.webcamStream.getTracks().forEach((t) => t.stop());
    state.webcamStream = null;
  }
}

function startVideoLoop() {
  stopVideoLoop();
  const loop = (now) => {
    const showingDefaultBg = state.mode === 'image' && state.activeImageSample === 'blackhole';
    if (state.mode !== 'video' && !showingDefaultBg) return;

    if (interaction.rippleActive) {
      interaction.rippleAge = (now - interaction.rippleStart) / 1000;
      if (interaction.rippleAge > 1.15) interaction.rippleActive = false;
    }
    interaction.interactiveEnabled = state.interactive;

    let src = null;
    if (state.videoSourceType === 'physics' && bhSim) {
      if (state.isPlaying) {
        const elapsedSec = (now - state.demoStartTime) / 1000;
        bhSim.render(elapsedSec);
        el.timeCurrent.textContent = formatTime(elapsedSec);
        el.timeDuration.textContent = 'LIVE';
      }
      src = bhSim.canvas;
    } else if (state.videoSourceType === 'demo') {
      if (state.isPlaying) {
        const elapsedSec = (now - state.demoStartTime) / 1000;
        renderVideoDemoFrame(demoCanvas, state.activeVideoSample, elapsedSec);
        el.timeCurrent.textContent = formatTime(elapsedSec);
        el.timeDuration.textContent = 'LOOP';
      }
      src = demoCanvas;
    } else if (el.sourceVideo.readyState >= 2) {
      src = el.sourceVideo;
      if (isFinite(el.sourceVideo.duration)) {
        el.videoSeek.value = (el.sourceVideo.currentTime / el.sourceVideo.duration) * 100 || 0;
        el.timeCurrent.textContent = formatTime(el.sourceVideo.currentTime);
        el.timeDuration.textContent = formatTime(el.sourceVideo.duration);
      }
    }

    if (src) {
      renderAsciiFrame(
        src,
        el.asciiCanvas,
        getRenderOptions(),
        state.compareEnabled ? el.originalCanvas : null,
        interaction
      );
      updateCompareClip();
    }

    state.videoRafId = requestAnimationFrame(loop);
  };
  state.videoRafId = requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------------
// 6. Split Compare Slider
// ---------------------------------------------------------------------------
function updateCompareClip() {
  if (!state.compareEnabled) {
    el.compareLayer.classList.add('hidden');
    el.compareHandle.classList.add('hidden');
    return;
  }
  el.compareLayer.classList.remove('hidden');
  el.compareHandle.classList.remove('hidden');
  const pct = Math.max(0, Math.min(100, state.comparePct));
  el.originalCanvas.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
  el.compareHandle.style.left = `${pct}%`;
}

function initCompareSlider() {
  let dragging = false;
  el.compareHandle.addEventListener('pointerdown', (e) => {
    dragging = true;
    el.compareHandle.setPointerCapture(e.pointerId);
    e.stopPropagation();
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    state.comparePct = (e.clientX / window.innerWidth) * 100;
    updateCompareClip();
  });
  window.addEventListener('pointerup', () => {
    dragging = false;
  });

  el.btnCompare.addEventListener('click', () => {
    state.compareEnabled = !state.compareEnabled;
    el.btnCompare.classList.toggle('active', state.compareEnabled);
    if (state.mode === 'image' && state.currentImageSource && state.currentField) {
      el.originalCanvas.width = state.currentField.targetW;
      el.originalCanvas.height = state.currentField.targetH;
      el.originalCanvas
        .getContext('2d')
        .drawImage(state.currentImageSource, 0, 0, state.currentField.targetW, state.currentField.targetH);
    }
    updateCompareClip();
  });
}

// ---------------------------------------------------------------------------
// 7. Mode Switching
// ---------------------------------------------------------------------------
function switchMode(newMode) {
  if (state.mode === newMode) return;
  if (state.isRecording) stopRecording();

  state.mode = newMode;
  const isImage = newMode === 'image';

  el.tabVideo.classList.toggle('active', !isImage);
  el.tabVideo.setAttribute('aria-selected', String(!isImage));
  el.tabImage.classList.toggle('active', isImage);
  el.tabImage.setAttribute('aria-selected', String(isImage));

  el.uploadBtnLabel.textContent = isImage ? 'Upload Image' : 'Upload Video';
  syncVideoBarVisibility();
  el.btnRecordWebm.classList.toggle('hidden', isImage);

  if (isImage) {
    el.sourceVideo.pause();
    if (state.activeImageSample === 'upload' && state.currentImageSource) {
      // Uploaded image: completely still ASCII
      stopVideoLoop();
      rebuildImageField(false);
      startImageLoop();
    } else {
      // Default Black Hole background stays animated across the entire website
      stopImageLoop();
      state.activeImageSample = 'blackhole';
      state.videoSourceType = 'physics';
      state.isPlaying = true;
      startVideoLoop();
    }
  } else {
    stopImageLoop();
    if (state.videoSourceType === 'gargantua' || state.videoSourceType === 'file') {
      el.sourceVideo.play().catch(() => {});
    }
    state.isPlaying = true;
    syncPlayPauseIcons();
    startVideoLoop();
  }
}

function loadBlackHoleImage(triggerIntro = false) {
  // Capture a still frame of the exact same RK4 Kerr black hole used in Video mode
  if (bhSim) {
    bhSim.setMouse(0.5, 0.5);
    bhSim.render(0);
    const snap = document.createElement('canvas');
    snap.width = bhSim.canvas.width;
    snap.height = bhSim.canvas.height;
    snap.getContext('2d').drawImage(bhSim.canvas, 0, 0);
    state.currentImageSource = snap;
    rebuildImageField(triggerIntro);
    return;
  }
  const img = new Image();
  img.onload = () => {
    state.currentImageSource = img;
    rebuildImageField(triggerIntro);
  };
  img.onerror = () => {
    state.currentImageSource = createSampleImage('dune');
    rebuildImageField(triggerIntro);
  };
  img.src = 'assets/blackhole.jpg';
}

function hasUploadedFile() {
  return (
    (state.mode === 'image' && state.activeImageSample === 'upload' && Boolean(state.currentImageSource)) ||
    (state.mode === 'video' && state.videoSourceType === 'file')
  );
}

function syncUploadActionsVisibility() {
  const uploaded = hasUploadedFile();
  const isImageUploaded = state.mode === 'image' && uploaded;
  el.btnCompare.classList.toggle('hidden', !uploaded);
  el.btnRemoveFile.classList.toggle('hidden', !uploaded);
  el.btnScatter.classList.toggle('hidden', !isImageUploaded);
  el.uploadActions.classList.toggle('hidden', !uploaded);

  if (!uploaded && state.compareEnabled) {
    state.compareEnabled = false;
    el.btnCompare.classList.remove('active');
    updateCompareClip();
  }
}

function syncVideoBarVisibility() {
  const showBar = state.mode === 'video' && state.videoSourceType === 'file';
  el.videoControls.classList.toggle('hidden', !showBar);
  syncUploadActionsVisibility();
}

function clearUploadedFile() {
  if (state.isRecording) stopRecording();
  stopWebcam();
  stopImageLoop();
  el.sourceVideo.pause();
  el.sourceVideo.removeAttribute('src');
  el.sourceVideo.srcObject = null;
  if (state.videoObjectUrl) {
    URL.revokeObjectURL(state.videoObjectUrl);
    state.videoObjectUrl = null;
  }
  state.currentImageSource = null;
  state.currentField = null;
  state.activeImageSample = 'blackhole';
  state.videoSourceType = 'physics';
  state.activeVideoSample = 'physics';
  state.demoStartTime = performance.now();
  state.isPlaying = true;
  state.compareEnabled = false;
  el.btnCompare.classList.remove('active');
  updateCompareClip();
  el.fileInput.value = '';
  el.btnSceneBlackhole?.classList.add('active');
  el.btnWebcam?.classList.remove('active');
  el.btnMute.classList.add('hidden');
  el.videoSeek.disabled = true;
  el.timeDuration.textContent = 'LIVE';
  syncPlayPauseIcons();
  syncVideoBarVisibility();
  startVideoLoop();
  showToast('File removed');
}

function syncPlayPauseIcons() {
  el.iconPause.classList.toggle('hidden', !state.isPlaying);
  el.iconPlay.classList.toggle('hidden', state.isPlaying);
}

// ---------------------------------------------------------------------------
// 8. Upload & Drag/Drop
// ---------------------------------------------------------------------------
function handleUploadedFile(file) {
  if (!file) return;

  if (file.type.startsWith('image/')) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        state.activeImageSample = 'upload';
        state.currentImageSource = img;
        el.btnSceneBlackhole?.classList.remove('active');
        el.btnWebcam?.classList.remove('active');
        if (state.mode !== 'image') switchMode('image');
        else {
          stopVideoLoop();
          rebuildImageField(false);
          startImageLoop();
        }
        syncUploadActionsVisibility();
        showToast('Image converted');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  } else if (file.type.startsWith('video/')) {
    stopWebcam();
    if (state.videoObjectUrl) URL.revokeObjectURL(state.videoObjectUrl);
    state.videoObjectUrl = URL.createObjectURL(file);

    state.videoSourceType = 'file';
    el.sourceVideo.srcObject = null;
    el.sourceVideo.src = state.videoObjectUrl;
    el.sourceVideo.loop = true;
    el.sourceVideo.muted = true;
    el.videoSeek.disabled = false;
    el.btnMute.classList.remove('hidden');
    el.iconVolOn.classList.add('hidden');
    el.iconVolOff.classList.remove('hidden');

    el.btnSceneBlackhole?.classList.remove('active');
    el.btnWebcam?.classList.remove('active');

    el.sourceVideo.onloadedmetadata = () => {
      el.timeDuration.textContent = formatTime(el.sourceVideo.duration);
      el.sourceVideo.play().catch(() => {});
      state.isPlaying = true;
      syncPlayPauseIcons();
      syncVideoBarVisibility();
      if (state.mode !== 'video') switchMode('video');
      else startVideoLoop();
      showToast('Video loaded');
    };
  } else {
    showToast('Unsupported file type');
  }
}

// ---------------------------------------------------------------------------
// 9. Exports
// ---------------------------------------------------------------------------
function downloadPng() {
  const out = document.createElement('canvas');
  out.width = el.asciiCanvas.width;
  out.height = el.asciiCanvas.height;
  const octx = out.getContext('2d');
  octx.fillStyle = '#030201';
  octx.fillRect(0, 0, out.width, out.height);
  octx.drawImage(el.asciiCanvas, 0, 0);

  const link = document.createElement('a');
  const tag = state.colorMode === 'color' ? 'color' : 'bw';
  link.download = `glyph-ascii-${state.mode}-${tag}-${Date.now()}.png`;
  link.href = out.toDataURL('image/png');
  link.click();
  showToast('PNG saved');
}

function getActiveSource() {
  if (state.mode === 'image') return state.currentImageSource;
  if (state.videoSourceType === 'physics' && bhSim) return bhSim.canvas;
  if (state.videoSourceType === 'demo') return demoCanvas;
  return el.sourceVideo;
}

function copyAsciiText() {
  const src = getActiveSource();
  if (!src) return;
  const txt = extractAsciiText(src, getRenderOptions());
  navigator.clipboard
    .writeText(txt)
    .then(() => showToast('ASCII copied'))
    .catch(() => showToast('Copy failed'));
}

function downloadAsciiText() {
  const src = getActiveSource();
  if (!src) return;
  const txt = extractAsciiText(src, getRenderOptions());
  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = `glyph-ascii-${Date.now()}.txt`;
  link.href = url;
  link.click();
  URL.revokeObjectURL(url);
  showToast('.TXT saved');
}

function startRecording() {
  if (!('MediaRecorder' in window)) {
    showToast('Recording not supported');
    return;
  }
  const stream = el.asciiCanvas.captureStream(30);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';

  state.recordedChunks = [];
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) state.recordedChunks.push(e.data);
  };
  recorder.onstop = () => {
    const blob = new Blob(state.recordedChunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `glyph-ascii-video-${Date.now()}.webm`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('WebM saved');
  };

  state.mediaRecorder = recorder;
  state.isRecording = true;
  recorder.start();
  el.btnRecordWebm.classList.add('recording');
  el.recordLabel.textContent = 'Stop & Save (.WebM)';
  showToast('Recording started');
}

function stopRecording() {
  if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
    state.mediaRecorder.stop();
  }
  state.isRecording = false;
  el.btnRecordWebm.classList.remove('recording');
  el.recordLabel.textContent = 'Record Video (.WebM)';
}

// ---------------------------------------------------------------------------
// 10. Event Bindings
// ---------------------------------------------------------------------------
function bindEvents() {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!el.loader.classList.contains('is-done')) dismissLoader();
      else closeAllDrawers();
    }
  });

  // Menu drawers
  el.btnMenuUpload.addEventListener('click', () => toggleDrawer('upload'));
  el.btnMenuEditor.addEventListener('click', () => toggleDrawer('editor'));
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', closeAllDrawers);
  });

  // Mode tabs
  el.tabVideo.addEventListener('click', () => switchMode('video'));
  el.tabImage.addEventListener('click', () => switchMode('image'));

  // File upload & drag/drop
  el.fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    handleUploadedFile(file);
    e.target.value = '';
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    el.dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      el.dropzone.classList.add('is-dragging');
    });
  });
  ['dragleave', 'drop'].forEach((evt) => {
    el.dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      el.dropzone.classList.remove('is-dragging');
    });
  });
  el.dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    handleUploadedFile(file);
  });

  el.btnScatter.addEventListener('click', () => {
    if (state.mode === 'image') triggerScatterIntro();
  });

  el.btnRemoveFile.addEventListener('click', clearUploadedFile);

  // Shared scene buttons (available in both Video & Image modes)
  if (el.btnSceneBlackhole) {
    el.btnSceneBlackhole.addEventListener('click', () => {
      stopWebcam();
      stopImageLoop();
      el.sourceVideo.pause();
      el.sourceVideo.srcObject = null;
      el.btnSceneBlackhole.classList.add('active');
      el.btnWebcam.classList.remove('active');

      // Animated rotating Black Hole is the default background for both modes
      state.activeImageSample = 'blackhole';
      state.videoSourceType = 'physics';
      state.activeVideoSample = 'physics';
      state.demoStartTime = performance.now();
      state.isPlaying = true;
      syncPlayPauseIcons();
      el.btnMute.classList.add('hidden');
      el.videoSeek.disabled = true;
      el.timeDuration.textContent = 'LIVE';
      syncVideoBarVisibility();
      startVideoLoop();
    });
  }

  // Webcam (works from both Video & Image modes)
  el.btnWebcam.addEventListener('click', async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Webcam unavailable');
      return;
    }
    try {
      stopWebcam();
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      state.webcamStream = stream;
      state.videoSourceType = 'webcam';
      el.sourceVideo.srcObject = stream;
      el.sourceVideo.muted = true;
      await el.sourceVideo.play();
      state.isPlaying = true;
      syncPlayPauseIcons();
      el.btnMute.classList.add('hidden');
      el.videoSeek.disabled = true;
      el.btnSceneBlackhole?.classList.remove('active');
      el.btnWebcam.classList.add('active');
      syncVideoBarVisibility();
      if (state.mode !== 'video') switchMode('video');
      else startVideoLoop();
      showToast('Webcam active');
    } catch {
      showToast('Webcam denied');
    }
  });

  // Video playback
  el.btnPlayPause.addEventListener('click', () => {
    state.isPlaying = !state.isPlaying;
    syncPlayPauseIcons();
    if (state.videoSourceType !== 'demo') {
      if (state.isPlaying) el.sourceVideo.play().catch(() => {});
      else el.sourceVideo.pause();
    }
  });

  el.videoSeek.addEventListener('input', () => {
    if (state.videoSourceType !== 'demo' && isFinite(el.sourceVideo.duration)) {
      el.sourceVideo.currentTime = (Number(el.videoSeek.value) / 100) * el.sourceVideo.duration;
    }
  });

  el.btnMute.addEventListener('click', () => {
    el.sourceVideo.muted = !el.sourceVideo.muted;
    el.iconVolOn.classList.toggle('hidden', el.sourceVideo.muted);
    el.iconVolOff.classList.toggle('hidden', !el.sourceVideo.muted);
  });

  // Color mode toggle
  el.colorSegBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.colormode;
      state.colorMode = mode;
      el.colorSegBtns.forEach((b) => {
        const active = b.dataset.colormode === mode;
        b.classList.toggle('active', active);
        b.setAttribute('aria-checked', String(active));
      });
      const isBw = mode === 'bw';
      el.monoTintRow.classList.toggle('hidden', !isBw);
      el.satWrap.classList.toggle('hidden', isBw);
      if (state.mode === 'image') rebuildImageField(false);
    });
  });

  el.tintDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      state.monoTint = dot.dataset.tint;
      el.tintDots.forEach((d) => d.classList.toggle('active', d === dot));
      if (state.mode === 'image') rebuildImageField(false);
    });
  });

  const refreshImage = () => {
    if (state.mode === 'image') rebuildImageField(false);
  };

  el.ctrlCols.addEventListener('input', () => {
    state.cols = Number(el.ctrlCols.value);
    el.valCols.textContent = `${state.cols} COLS`;
    refreshImage();
  });

  el.ctrlCharset.addEventListener('change', () => {
    state.charset = el.ctrlCharset.value;
    refreshImage();
  });

  el.ctrlBrightness.addEventListener('input', () => {
    state.brightness = Number(el.ctrlBrightness.value);
    el.valBrightness.textContent = String(state.brightness);
    refreshImage();
  });

  el.ctrlContrast.addEventListener('input', () => {
    state.contrast = Number(el.ctrlContrast.value);
    el.valContrast.textContent = state.contrast.toFixed(2);
    refreshImage();
  });

  el.ctrlSaturation.addEventListener('input', () => {
    state.saturation = Number(el.ctrlSaturation.value);
    el.valSaturation.textContent = state.saturation.toFixed(2);
    refreshImage();
  });

  el.ctrlInteractive.addEventListener('change', () => {
    state.interactive = el.ctrlInteractive.checked;
    el.dropzone.classList.toggle('interactive-cursor', state.interactive);
  });

  el.ctrlInvert.addEventListener('change', () => {
    state.invert = el.ctrlInvert.checked;
    refreshImage();
  });

  el.ctrlGlow.addEventListener('change', () => {
    state.glow = el.ctrlGlow.checked;
  });

  el.btnReset.addEventListener('click', () => {
    state.cols = 160;
    state.charset = 'classic';
    state.brightness = 0;
    state.contrast = 1.18;
    state.saturation = 1.35;
    state.invert = false;
    state.glow = true;
    state.interactive = true;

    el.ctrlCols.value = '160';
    el.valCols.textContent = '160 COLS';
    el.ctrlCharset.value = 'classic';
    el.ctrlBrightness.value = '0';
    el.valBrightness.textContent = '0';
    el.ctrlContrast.value = '1.18';
    el.valContrast.textContent = '1.18';
    el.ctrlSaturation.value = '1.35';
    el.valSaturation.textContent = '1.35';
    el.ctrlInvert.checked = false;
    el.ctrlGlow.checked = true;
    el.ctrlInteractive.checked = true;
    refreshImage();
    showToast('Reset');
  });

  // Exports
  el.btnDownloadPng.addEventListener('click', downloadPng);
  el.btnCopyTxt.addEventListener('click', copyAsciiText);
  el.btnDownloadTxt.addEventListener('click', downloadAsciiText);
  el.btnRecordWebm.addEventListener('click', () => {
    if (state.isRecording) stopRecording();
    else startRecording();
  });
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
function init() {
  initCloudBackground(el.cloudBg);
  initLoaderParallax();
  initCanvasInteraction();
  initCompareSlider();
  bindEvents();

  // Start fullscreen real-time RK4 Kerr Black Hole physics ASCII simulation
  el.videoSeek.disabled = true;
  el.timeDuration.textContent = 'LIVE';
  syncUploadActionsVisibility();
  startVideoLoop();

  // Play yellow/orange/brown scramble -> plain white -> shine loading screen
  runLoaderSequence();
}

init();
