/* ==========================================================================
   Playhead Cycles Studio Suite — Main Application Controller
   4 Unified Generative Modes:
   1. Video Mode (Train, Motorway, Birds, Waves, Lava, Local Video, Webcam)
      + Up to 4 angled playheads + Docked Live Ableton MIDI Strip + Quantize
   2. Artwork + DAW Mode (50/50 Split-Screen + 7-Track Ableton Arrangement)
   3. Chess Mode (The Music Of Chess — Eb/G Jazz Chords, Score, Board, Roll)
   4. Metro Mode (London Underground 12-Line & Tbilisi Metro Arrival Map)
   Plus: Live WebMIDI Out, 1x Perfect Loop Auto-Recording, MP4 & Multi-MIDI
   ========================================================================== */

(function () {
  'use strict';

  const { PlayheadAudioEngine, SCALES, VOICES, midiToName } = window.PlayheadAudio;
  const { MidiRecorder } = window.PlayheadMidi;
  const { WebMidiOut } = window.PlayheadWebMidi;
  const { DemoSceneManager } = window.PlayheadDemo;
  const { FrameSampler, PlayheadAnalyzer, getPlayheadEndpoints } = window.PlayheadAnalyzerLib;
  const { ArtworkCyclesEngine, CLIP_THEMES } = window.PlayheadArtwork;
  const { ChessMusicEngine } = window.PlayheadChess;
  const { MetroMusicEngine } = window.PlayheadMetro;
  const { COMPOSER_STYLES } = window.PlayheadComposers || { COMPOSER_STYLES: [] };
  const billing = window.PlayheadBilling || {
    isPro: () => true,
    getPlanInfo: () => ({ plan: 'pro', badge: 'PRO', label: 'Studio Pro' }),
    isStyleUnlocked: () => true,
    maxPlayheads: () => 4,
    canExportWav: () => true,
    canExportMidi: () => true,
    canUseWebMidi: () => true,
    needsWatermark: () => false,
    getWatermarkText: () => 'playheadcycles.studio',
    getCheckoutUrl: () => '',
    activateLicenseKey: async () => ({ ok: false, message: 'Billing unavailable' }),
    deactivateLicense: () => {},
    onChange: () => {},
  };
  const cloud = window.PlayheadCloud || {
    isFirebaseConfigured: () => false,
    getStatus: () => ({ configured: false, ready: false, user: null, patches: [] }),
    encodePatchToUrl: () => window.location.href,
    decodePatchFromHash: () => null,
    saveNamedPatch: async () => null,
    deletePatch: async () => {},
    getPatchById: () => null,
    signInWithGoogle: async () => ({ ok: false, message: 'Cloud unavailable' }),
    signInWithEmail: async () => ({ ok: false, message: 'Cloud unavailable' }),
    signOut: async () => {},
    onChange: () => {},
  };

  const audio = new PlayheadAudioEngine();
  const midiRecorder = new MidiRecorder();
  const webMidi = new WebMidiOut();
  const demoManager = new DemoSceneManager();
  const frameSampler = new FrameSampler();
  const artworkEngine = new ArtworkCyclesEngine();
  const chessEngine = new ChessMusicEngine();
  const metroEngine = new MetroMusicEngine();

  // Offscreen render buffer for Video Mode clean frames
  const cleanFrameCanvas = document.createElement('canvas');
  cleanFrameCanvas.width = 960;
  cleanFrameCanvas.height = 540;
  const cleanFrameCtx = cleanFrameCanvas.getContext('2d');

  // DOM Refs
  const appShell = document.getElementById('appShell');
  const zenToggleBtn = document.getElementById('zenToggleBtn');
  const inspectorTabBar = document.getElementById('inspectorTabBar');
  const itabCompose = document.getElementById('itabCompose');
  const itabSound = document.getElementById('itabSound');

  const stageContainer = document.getElementById('stageContainer');
  const stageCanvas = document.getElementById('stageCanvas');
  const ctx = stageCanvas.getContext('2d');
  const spectrumCanvas = document.getElementById('spectrumCanvas');
  const specCtx = spectrumCanvas.getContext('2d');
  const sourceVideo = document.getElementById('sourceVideo');
  const phoneStreamImg = document.getElementById('phoneStreamImg');

  const playHintOverlay = document.getElementById('playHintOverlay');
  const bigPlayBtn = document.getElementById('bigPlayBtn');
  const dropOverlay = document.getElementById('dropOverlay');
  const recBanner = document.getElementById('recBanner');
  const recTimer = document.getElementById('recTimer');
  const harmonyBadge = document.getElementById('harmonyBadge');
  const harmonyText = document.getElementById('harmonyText');
  const toastEl = document.getElementById('toast');

  const studioModeSelector = document.getElementById('studioModeSelector');
  const sceneSelector = document.getElementById('sceneSelector');
  const artworkSelector = document.getElementById('artworkSelector');
  const chessSelector = document.getElementById('chessSelector');
  const metroSelector = document.getElementById('metroSelector');
  const loadVideoLabel = document.getElementById('loadVideoLabel');
  const youtubeBtn = document.getElementById('youtubeBtn');
  const phoneCamBtn = document.getElementById('phoneCamBtn');
  const webcamBtn = document.getElementById('webcamBtn');
  const phoneModal = document.getElementById('phoneModal');
  const closePhoneModalBtn = document.getElementById('closePhoneModalBtn');
  const phoneQrSection = document.getElementById('phoneQrSection');
  const phoneQrImg = document.getElementById('phoneQrImg');
  const phoneIfaceSelect = document.getElementById('phoneIfaceSelect');
  const phoneUrlText = document.getElementById('phoneUrlText');
  const phoneConnBadge = document.getElementById('phoneConnBadge');
  const useRearCamBtn = document.getElementById('useRearCamBtn');
  const useFrontCamBtn = document.getElementById('useFrontCamBtn');
  const cameraDeviceSelect = document.getElementById('cameraDeviceSelect');
  const useSelectedCamBtn = document.getElementById('useSelectedCamBtn');
  const youtubeModal = document.getElementById('youtubeModal');
  const closeYoutubeModalBtn = document.getElementById('closeYoutubeModalBtn');
  const ytUrlInput = document.getElementById('ytUrlInput');
  const ytPreviewBox = document.getElementById('ytPreviewBox');
  const ytThumbImg = document.getElementById('ytThumbImg');
  const ytIdBadge = document.getElementById('ytIdBadge');
  const ytQuickPicks = document.getElementById('ytQuickPicks');
  const ytWatchPageToggle = document.getElementById('ytWatchPageToggle');
  const ytStartCaptureBtn = document.getElementById('ytStartCaptureBtn');
  const ytCaptureAnyTabBtn = document.getElementById('ytCaptureAnyTabBtn');
  const ytHelperTip = document.getElementById('ytHelperTip');
  const loadImageLabel = document.getElementById('loadImageLabel');
  const aspectSelector = document.getElementById('aspectSelector');
  const videoFileInput = document.getElementById('videoFileInput');
  const imageFileInput = document.getElementById('imageFileInput');

  const videoPanels = document.getElementById('videoPanels');
  const artworkPanels = document.getElementById('artworkPanels');
  const chessPanels = document.getElementById('chessPanels');
  const metroPanels = document.getElementById('metroPanels');

  // Composer Styles Browser
  const composerCard = document.getElementById('composerCard');
  const composerCountBadge = document.getElementById('composerCountBadge');
  const composerRandomBtn = document.getElementById('composerRandomBtn');
  const composerSearchInput = document.getElementById('composerSearchInput');
  const composerGenrePills = document.getElementById('composerGenrePills');
  const composerGrid = document.getElementById('composerGrid');
  const composerNoteBar = document.getElementById('composerNoteBar');

  const recordVideoBtn = document.getElementById('recordVideoBtn');
  const recordBtnLabel = document.getElementById('recordBtnLabel');
  const recordLoopBtn = document.getElementById('recordLoopBtn');
  const exportWavBtn = document.getElementById('exportWavBtn');
  const wavBtnLabel = document.getElementById('wavBtnLabel');
  const exportMidiBtn = document.getElementById('exportMidiBtn');
  const midiCountBadge = document.getElementById('midiCountBadge');
  const muteBtn = document.getElementById('muteBtn');
  const volIconOn = document.getElementById('volIconOn');
  const volIconOff = document.getElementById('volIconOff');
  const helpBtn = document.getElementById('helpBtn');
  const shortcutsModal = document.getElementById('shortcutsModal');
  const closeShortcutsBtn = document.getElementById('closeShortcutsBtn');

  // Post-Export Share Modal
  const exportDoneModal = document.getElementById('exportDoneModal');
  const closeExportDoneBtn = document.getElementById('closeExportDoneBtn');
  const exportDoneSub = document.getElementById('exportDoneSub');
  const exportShareLinkBtn = document.getElementById('exportShareLinkBtn');
  const exportCopyCaptionBtn = document.getElementById('exportCopyCaptionBtn');
  const exportUpsellBox = document.getElementById('exportUpsellBox');
  const exportUpgradeBtn = document.getElementById('exportUpgradeBtn');

  // Share & Creator Account / Patch Library Modal
  const sharePatchBtn = document.getElementById('sharePatchBtn');
  const accountBtn = document.getElementById('accountBtn');
  const accountModal = document.getElementById('accountModal');
  const closeAccountModalBtn = document.getElementById('closeAccountModalBtn');
  const patchNameInput = document.getElementById('patchNameInput');
  const saveNamedPatchBtn = document.getElementById('saveNamedPatchBtn');
  const copyShareUrlModalBtn = document.getElementById('copyShareUrlModalBtn');
  const patchCountMeta = document.getElementById('patchCountMeta');
  const patchLibraryList = document.getElementById('patchLibraryList');
  const exportPatchJsonBtn = document.getElementById('exportPatchJsonBtn');
  const importPatchJsonInput = document.getElementById('importPatchJsonInput');
  const cloudSignedOutView = document.getElementById('cloudSignedOutView');
  const cloudSignedInView = document.getElementById('cloudSignedInView');
  const cloudConfigChip = document.getElementById('cloudConfigChip');
  const googleSignInBtn = document.getElementById('googleSignInBtn');
  const authEmailInput = document.getElementById('authEmailInput');
  const authPasswordInput = document.getElementById('authPasswordInput');
  const emailSignInBtn = document.getElementById('emailSignInBtn');
  const cloudAuthMsg = document.getElementById('cloudAuthMsg');
  const cloudUserName = document.getElementById('cloudUserName');
  const cloudUserEmail = document.getElementById('cloudUserEmail');
  const cloudSignOutBtn = document.getElementById('cloudSignOutBtn');

  // Pro Upgrade & License Modal
  const planBtn = document.getElementById('planBtn');
  const planBtnLabel = document.getElementById('planBtnLabel');
  const upgradeModal = document.getElementById('upgradeModal');
  const closeUpgradeModalBtn = document.getElementById('closeUpgradeModalBtn');
  const upgradeModalTitle = document.getElementById('upgradeModalTitle');
  const upgradeModalSub = document.getElementById('upgradeModalSub');
  const upgradePlanArea = document.getElementById('upgradePlanArea');
  const upgradeTiers = document.getElementById('upgradeTiers');
  const upgradeCheckoutBtn = document.getElementById('upgradeCheckoutBtn');
  const proActiveBox = document.getElementById('proActiveBox');
  const proKeyMask = document.getElementById('proKeyMask');
  const deactivateLicenseBtn = document.getElementById('deactivateLicenseBtn');
  const licenseActivateBox = document.getElementById('licenseActivateBox');
  const licenseKeyInput = document.getElementById('licenseKeyInput');
  const activateLicenseBtn = document.getElementById('activateLicenseBtn');
  const licenseStatusMsg = document.getElementById('licenseStatusMsg');

  const inspireBtn = document.getElementById('inspireBtn');
  const savePatchBtn = document.getElementById('savePatchBtn');
  const loadPatchBtn = document.getElementById('loadPatchBtn');
  const tapTempoBtn = document.getElementById('tapTempoBtn');
  const tapeAirSlider = document.getElementById('tapeAirSlider');
  const tapeAirVal = document.getElementById('tapeAirVal');
  const toneBrightnessSlider = document.getElementById('toneBrightnessSlider');
  const toneBrightnessVal = document.getElementById('toneBrightnessVal');
  const voicingSelector = document.getElementById('voicingSelector');
  const studioLangBtn = document.getElementById('studioLangBtn');
  const filmGradeSelect = document.getElementById('filmGradeSelect');
  const galleryTitleInput = document.getElementById('galleryTitleInput');

  const playPauseBtn = document.getElementById('playPauseBtn');
  const playPauseLabel = document.getElementById('playPauseLabel');
  const playIcon = document.getElementById('playIcon');
  const pauseIcon = document.getElementById('pauseIcon');
  const restartBtn = document.getElementById('restartBtn');
  const liveKeysToggleBtn = document.getElementById('liveKeysToggleBtn');
  const liveKeysDock = document.getElementById('liveKeysDock');
  const scrubber = document.getElementById('scrubber');
  const timeCurrent = document.getElementById('timeCurrent');
  const timeTotal = document.getElementById('timeTotal');
  const noteTicker = document.getElementById('noteTicker');
  const sourceTag = document.getElementById('sourceTag');

  // Video inspector
  const presetGrid = document.getElementById('presetGrid');
  const playheadTabs = document.getElementById('playheadTabs');
  const addPlayheadBtn = document.getElementById('addPlayheadBtn');
  const orientSelector = document.getElementById('orientSelector');
  const phMuteBtn = document.getElementById('phMuteBtn');
  const phRemoveBtn = document.getElementById('phRemoveBtn');
  const phPosXSlider = document.getElementById('phPosXSlider');
  const phPosXVal = document.getElementById('phPosXVal');
  const phPosYSlider = document.getElementById('phPosYSlider');
  const phPosYVal = document.getElementById('phPosYVal');
  const phAngleSlider = document.getElementById('phAngleSlider');
  const phAngleVal = document.getElementById('phAngleVal');
  const phVoiceSelect = document.getElementById('phVoiceSelect');
  const phOctaveSelect = document.getElementById('phOctaveSelect');
  const phModeSelect = document.getElementById('phModeSelect');
  const phColorSwatches = document.getElementById('phColorSwatches');
  const phSensitivitySlider = document.getElementById('phSensitivitySlider');
  const phSensitivityVal = document.getElementById('phSensitivityVal');
  const phCooldownSlider = document.getElementById('phCooldownSlider');
  const phCooldownVal = document.getElementById('phCooldownVal');
  const phBandsSlider = document.getElementById('phBandsSlider');
  const phBandsVal = document.getElementById('phBandsVal');
  const phWidthSlider = document.getElementById('phWidthSlider');
  const phWidthVal = document.getElementById('phWidthVal');
  const dockedDawToggle = document.getElementById('dockedDawToggle');

  // Artwork inspector
  const artSourceTag = document.getElementById('artSourceTag');
  const artDurationSlider = document.getElementById('artDurationSlider');
  const artDurationVal = document.getElementById('artDurationVal');
  const artDensitySlider = document.getElementById('artDensitySlider');
  const artDensityVal = document.getElementById('artDensityVal');
  const clipThemeSelector = document.getElementById('clipThemeSelector');
  const artEnsembleSelector = document.getElementById('artEnsembleSelector');
  const artTrackMixer = document.getElementById('artTrackMixer');

  // Chess inspector
  const chessSpeedSlider = document.getElementById('chessSpeedSlider');
  const chessSpeedVal = document.getElementById('chessSpeedVal');
  const chessWhiteVoice = document.getElementById('chessWhiteVoice');
  const chessBlackVoice = document.getElementById('chessBlackVoice');
  const pgnInput = document.getElementById('pgnInput');
  const loadPgnBtn = document.getElementById('loadPgnBtn');

  // Metro inspector
  const metroCityTag = document.getElementById('metroCityTag');
  const metroSpeedSlider = document.getElementById('metroSpeedSlider');
  const metroSpeedVal = document.getElementById('metroSpeedVal');
  const metroLineMixer = document.getElementById('metroLineMixer');

  // Global Harmony, Quantize, WebMIDI & Visual Output
  const scaleSelect = document.getElementById('scaleSelect');
  const rootSelect = document.getElementById('rootSelect');
  const octaveSelect = document.getElementById('octaveSelect');
  const quantizeSelect = document.getElementById('quantizeSelect');
  const bpmSlider = document.getElementById('bpmSlider');
  const bpmVal = document.getElementById('bpmVal');
  const reverbSlider = document.getElementById('reverbSlider');
  const reverbVal = document.getElementById('reverbVal');
  const delaySlider = document.getElementById('delaySlider');
  const delayVal = document.getElementById('delayVal');
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeVal = document.getElementById('volumeVal');
  const videoAudioSlider = document.getElementById('videoAudioSlider');
  const videoAudioVal = document.getElementById('videoAudioVal');
  const sampleFileInput = document.getElementById('sampleFileInput');
  const sampleStatus = document.getElementById('sampleStatus');
  const connectWebMidiBtn = document.getElementById('connectWebMidiBtn');
  const webMidiPortSelect = document.getElementById('webMidiPortSelect');
  const droneToggle = document.getElementById('droneToggle');
  const driftToggle = document.getElementById('driftToggle');
  const hudToggle = document.getElementById('hudToggle');
  const beamPulseToggle = document.getElementById('beamPulseToggle');
  const cleanRecordToggle = document.getElementById('cleanRecordToggle');

  const DEFAULT_COLORS = ['#ff2bd6', '#00e5ff', '#ffb800', '#58ff7a'];
  const DEFAULT_VOICES = ['feltPiano', 'marimba', 'cello', 'percussion'];
  let nextPlayheadId = 1;

  const state = {
    studioMode: 'video', // 'video' | 'artwork' | 'chess' | 'metro'
    sourceType: 'demo',  // 'demo' | 'video' | 'webcam'
    aspect: '16:9',
    isPlaying: false,
    showHud: true,
    beamPulse: true,
    cleanWhenRecording: true,
    dockedDaw: false,
    filmGrade: 'natural',
    galleryTitle: '',
    isRecordingWav: false,
    quantize: 'off',     // 'off' | '16' | '8' | '4'
    bpm: 116,
    voicingMax: 3,       // 1 (Solo) | 2 (Duo) | 3 (Open Chord)
    activeComposerId: null,
    playheads: [],
    selectedId: null,
    draggingId: null,
    draggingArtworkPlayhead: false,
    scrubbing: false,
    lastFrameMs: performance.now(),
    recentNotes: [],
    videoObjectUrl: null,
    webcamStream: null,
    // Docked Live Video DAW history (rolling 12-second window of notes per playhead)
    dockedNotes: [], // { phId, color, timeSec, midi, durSec }
    dockedClockSec: 0,
    // Recorder
    isRecordingVideo: false,
    autoStopLoopAtMs: 0,
    mediaRecorder: null,
    recordedChunks: [],
    recordStartMs: 0,
  };

  const ripples = [];

  /* -------------------- Smart Musical Conductor & Voice Preloader -------------------- */
  function preloadActiveVoices(extraVoices = []) {
    if (!audio.ctx) return;
    const set = new Set(extraVoices);
    state.playheads.forEach((ph) => { if (ph.voice) set.add(ph.voice); });
    artworkEngine.tracks.forEach((tr) => { if (tr.voice) set.add(tr.voice); });
    set.forEach((v) => {
      if (v && v !== 'customSample') audio.ensureVoiceLoaded(v);
    });
  }

  /**
   * When a tall object crosses a playhead and triggers 5-10 bands on one frame,
   * pick up to maxNotes musically spaced voices (open voicings instead of muddy
   * adjacent clusters), ordered bottom-to-top for an expressive rolled chord.
   */
  function selectMusicalTriggers(triggers, maxNotes = 3) {
    if (triggers.length <= maxNotes) {
      return triggers.slice().sort((a, b) => b.band - a.band);
    }
    const byEnergy = triggers.slice().sort((a, b) => b.velocity - a.velocity);
    const chosen = [];
    // Pass 1: prefer non-adjacent bands (spacing >= 2) for open, lush chord voicings
    for (const trig of byEnergy) {
      if (chosen.length >= maxNotes) break;
      if (chosen.every((c) => Math.abs(c.band - trig.band) >= 2)) {
        chosen.push(trig);
      }
    }
    // Pass 2: fill remaining slot if needed
    for (const trig of byEnergy) {
      if (chosen.length >= maxNotes) break;
      if (!chosen.includes(trig)) chosen.push(trig);
    }
    return chosen.sort((a, b) => b.band - a.band);
  }

  /* -------------------- Rhythmic Quantize Calculation -------------------- */
  function getQuantizeDelaySec(nowAudioSec) {
    if (state.quantize === 'off') return 0;
    const div = parseInt(state.quantize, 10) || 16;
    const stepSec = (60 / state.bpm) * (4 / div);
    const nextGrid = Math.ceil(nowAudioSec / stepSec) * stepSec;
    return Math.max(0, Math.min(stepSec, nextGrid - nowAudioSec));
  }

  /* -------------------- Unified Note Dispatch (Audio + WebMIDI + MIDI File) -------------------- */
  function dispatchNote(midi, velocity, pan, voice, delaySec, curTimeSec, trackId, trackName, color, channel = 0) {
    const dur = audio.triggerNote(midi, velocity, pan, voice, delaySec);
    midiRecorder.addNote(curTimeSec + delaySec, midi, velocity, dur, trackId, trackName);
    webMidi.sendNote(midi, velocity, dur, channel, delaySec);
    midiCountBadge.textContent = String(midiRecorder.getCount());
    pushNoteTicker(midiToName(midi), color);
    return dur;
  }

  /* -------------------- Playhead Management -------------------- */
  function createPlayhead(opts = {}) {
    const idx = state.playheads.length;
    const id = `ph-${nextPlayheadId++}`;
    const analyzer = new PlayheadAnalyzer(opts.bandCount || 10);
    analyzer.setMode(opts.mode || 'motion');
    analyzer.setSensitivity(opts.sensitivity != null ? opts.sensitivity : 0.56);
    analyzer.setCooldownMs(opts.cooldownMs != null ? opts.cooldownMs : 240);

    return {
      id,
      name: opts.name || `Line ${idx + 1}`,
      shape: opts.shape || 'line', // 'line' | 'radar'
      posX: opts.posX != null ? opts.posX : 0.70,
      posY: opts.posY != null ? opts.posY : 0.50,
      angle: opts.angle != null ? opts.angle : 0,
      color: opts.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
      lineWidth: opts.lineWidth || 5,
      voice: opts.voice || DEFAULT_VOICES[idx % DEFAULT_VOICES.length],
      octaveOffset: opts.octaveOffset != null ? opts.octaveOffset : 0,
      muted: false,
      analyzer,
    };
  }

  function getSelectedPlayhead() {
    return state.playheads.find((p) => p.id === state.selectedId) || state.playheads[0];
  }

  function renderPlayheadTabs() {
    playheadTabs.innerHTML = '';
    state.playheads.forEach((ph, i) => {
      const btn = document.createElement('button');
      btn.className = 'ph-tab' +
        (ph.id === state.selectedId ? ' active' : '') +
        (ph.muted ? ' muted' : '');
      btn.innerHTML = `<span class="ph-dot" style="background:${ph.color};box-shadow:0 0 8px ${ph.color}"></span>Line ${i + 1}`;
      btn.addEventListener('click', () => {
        state.selectedId = ph.id;
        syncInspectorToSelected();
      });
      playheadTabs.appendChild(btn);
    });
    addPlayheadBtn.disabled = state.playheads.length >= 4;
    phRemoveBtn.disabled = state.playheads.length <= 1;
  }

  function syncInspectorToSelected() {
    const ph = getSelectedPlayhead();
    if (!ph) return;
    state.selectedId = ph.id;
    renderPlayheadTabs();

    phPosXSlider.value = String(Math.round(ph.posX * 1000) / 10);
    phPosXVal.textContent = `${Math.round(ph.posX * 100)}%`;
    phPosYSlider.value = String(Math.round(ph.posY * 1000) / 10);
    phPosYVal.textContent = `${Math.round(ph.posY * 100)}%`;
    const dispAngle = Math.round(ph.angle);
    phAngleSlider.value = String(Math.max(-90, Math.min(90, dispAngle)));
    phAngleVal.textContent = `${dispAngle}°`;

    orientSelector.querySelectorAll('.seg-btn').forEach((b) => {
      const shape = b.dataset.shape || 'line';
      const a = parseInt(b.dataset.angle, 10);
      let isMatch = false;
      if (shape === 'radar') {
        isMatch = ph.shape === 'radar';
      } else if (ph.shape !== 'radar') {
        isMatch = (a === 0 && Math.abs(ph.angle) <= 4) ||
          (a === 90 && Math.abs(Math.abs(ph.angle) - 90) <= 4) ||
          (a === 32 && Math.abs(ph.angle) > 4 && Math.abs(Math.abs(ph.angle) - 90) > 4);
      }
      b.classList.toggle('active', isMatch);
    });

    phVoiceSelect.value = ph.voice;
    phOctaveSelect.value = String(ph.octaveOffset);
    phModeSelect.value = ph.analyzer.mode;

    phColorSwatches.querySelectorAll('.swatch').forEach((s) => {
      s.classList.toggle('active', s.dataset.color.toLowerCase() === ph.color.toLowerCase());
    });

    const sens = Math.round(ph.analyzer.sensitivity * 100);
    phSensitivitySlider.value = String(sens);
    phSensitivityVal.textContent = `${sens}%`;
    phCooldownSlider.value = String(ph.analyzer.cooldownMs);
    phCooldownVal.textContent = `${ph.analyzer.cooldownMs} ms`;
    phBandsSlider.value = String(ph.analyzer.bandCount);
    phBandsVal.textContent = String(ph.analyzer.bandCount);
    phWidthSlider.value = String(ph.lineWidth);
    phWidthVal.textContent = `${ph.lineWidth} px`;

    phMuteBtn.classList.toggle('active', ph.muted);
    phMuteBtn.textContent = ph.muted ? 'Muted' : 'Mute';
    syncAllFaders();
  }

  /* -------------------- Composer & Musician Style Profiles -------------------- */
  let activeComposerGenre = 'all';
  let activeComposerQuery = '';
  const COMPOSER_DEFAULT_NOTE = 'Choose a composer to reshape harmony, instruments & film feel';

  function getFilteredComposers(genre = activeComposerGenre, query = activeComposerQuery) {
    const q = String(query || '').trim().toLowerCase();
    return COMPOSER_STYLES.filter((c) => {
      if (genre !== 'all' && c.genre !== genre) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.genreLabel.toLowerCase().includes(q) ||
        c.genre.toLowerCase().includes(q) ||
        c.note.toLowerCase().includes(q)
      );
    });
  }

  function renderComposerGrid(genre = activeComposerGenre, query = activeComposerQuery) {
    if (!composerGrid) return;
    activeComposerGenre = genre;
    activeComposerQuery = query;
    const list = getFilteredComposers(genre, query);

    if (composerCountBadge) {
      composerCountBadge.textContent = `${list.length} ${list.length === 1 ? 'Style' : 'Styles'}`;
    }

    composerGrid.innerHTML = '';
    if (!list.length) {
      composerGrid.innerHTML = '<div class="composer-empty">No matching composers</div>';
      return;
    }

    list.forEach((comp) => {
      const unlocked = billing.isStyleUnlocked(comp);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'composer-btn' +
        (comp.id === state.activeComposerId ? ' active' : '') +
        (unlocked ? '' : ' locked');
      btn.dataset.composer = comp.id;
      btn.title = unlocked ? comp.note : `PRO Style — ${comp.note}`;
      btn.innerHTML = `<span class="composer-name">${comp.name}</span><span class="composer-tag">${comp.genreLabel}</span>${unlocked ? '' : '<span class="composer-pro-tag">PRO</span>'}`;
      composerGrid.appendChild(btn);
    });
  }

  function clearComposerSelection() {
    if (!state.activeComposerId) return;
    state.activeComposerId = null;
    if (composerNoteBar) composerNoteBar.textContent = COMPOSER_DEFAULT_NOTE;
    renderComposerGrid(activeComposerGenre);
  }

  function applyComposerStyle(composerId) {
    const comp = COMPOSER_STYLES.find((c) => c.id === composerId);
    if (!comp) return;

    if (!billing.isStyleUnlocked(comp)) {
      openUpgradeModal(`Unlock "${comp.name}" & all 40 Signature Styles with Studio Pro.`);
      return;
    }

    state.activeComposerId = comp.id;

    // Clear basic Video preset & Artwork ensemble highlights since composer profile drives both
    presetGrid.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
    artEnsembleSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));

    // Harmony & Rhythm
    scaleSelect.value = comp.scale;
    audio.setScale(comp.scale);
    rootSelect.value = String(comp.root);
    audio.setRootSemitone(comp.root);
    octaveSelect.value = String(comp.octave);
    audio.setBaseOctave(comp.octave);
    state.quantize = comp.quantize;
    quantizeSelect.value = comp.quantize;
    state.bpm = comp.bpm;
    bpmSlider.value = String(comp.bpm);
    bpmVal.textContent = `${comp.bpm} BPM`;
    audio.setBpm(comp.bpm);

    // Space, Tape Texture, Drone & Film Feel
    const revPct = Math.round(comp.reverb * 100);
    reverbSlider.value = String(revPct);
    reverbVal.textContent = `${revPct}%`;
    audio.setReverb(comp.reverb);

    const delPct = Math.round(comp.delay * 100);
    delaySlider.value = String(delPct);
    delayVal.textContent = `${delPct}%`;
    audio.setDelay(comp.delay);

    const airPct = Math.round(comp.tapeAir * 100);
    tapeAirSlider.value = String(airPct);
    tapeAirVal.textContent = `${airPct}%`;
    audio.setTapeTexture(comp.tapeAir);

    droneToggle.checked = !!comp.drone;
    audio.setDroneEnabled(!!comp.drone);
    driftToggle.checked = !!comp.drift;
    audio.setHarmonicDrift(!!comp.drift);

    state.filmGrade = comp.filmGrade;
    filmGradeSelect.value = comp.filmGrade;

    // Video Playheads Choreography
    if (Array.isArray(comp.playheads) && comp.playheads.length) {
      state.playheads = comp.playheads.map((p) => createPlayhead(p));
      state.selectedId = state.playheads[0].id;
      syncInspectorToSelected();
    }

    // Artwork + DAW 7-Track Orchestration
    if (Array.isArray(comp.artworkVoices)) {
      artworkEngine.setTrackVoices(comp.artworkVoices);
      renderArtworkTrackMixer();
    }

    if (composerNoteBar) composerNoteBar.textContent = comp.note;
    renderComposerGrid(activeComposerGenre);
    syncAllFaders();
    updateHarmonyLabel();
    previewVoice(comp.previewVoice || 'feltPiano');
    preloadActiveVoices([comp.previewVoice, ...(comp.artworkVoices || [])]);
    showToast(`Composer Style: ${comp.name}`);
  }

  /* -------------------- Presets -------------------- */
  function applyPreset(name) {
    clearComposerSelection();
    presetGrid.querySelectorAll('.preset-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.preset === name);
    });

    state.playheads = [];
    if (name === 'classic') {
      state.playheads.push(createPlayhead({
        posX: 0.70, posY: 0.50, angle: 0, color: '#ff2bd6',
        voice: 'feltPiano', mode: 'motion', sensitivity: 0.56, cooldownMs: 240, bandCount: 10,
      }));
      scaleSelect.value = 'major9';
      audio.setScale('major9');
    } else if (name === 'polyrhythm') {
      state.playheads.push(createPlayhead({
        posX: 0.34, posY: 0.50, angle: 0, color: '#00e5ff',
        voice: 'marimba', octaveOffset: 1, mode: 'motion', sensitivity: 0.52, cooldownMs: 260, bandCount: 8,
      }));
      state.playheads.push(createPlayhead({
        posX: 0.72, posY: 0.50, angle: 0, color: '#ff2bd6',
        voice: 'feltPiano', octaveOffset: 0, mode: 'motion', sensitivity: 0.56, cooldownMs: 240, bandCount: 10,
      }));
      scaleSelect.value = 'lydian';
      audio.setScale('lydian');
    } else if (name === 'crosshair') {
      state.playheads.push(createPlayhead({
        posX: 0.68, posY: 0.50, angle: 0, color: '#ff2bd6',
        voice: 'feltPiano', octaveOffset: 0, mode: 'motion', sensitivity: 0.56, cooldownMs: 230, bandCount: 10,
      }));
      state.playheads.push(createPlayhead({
        posX: 0.50, posY: 0.62, angle: 90, color: '#ffb800',
        voice: 'cello', octaveOffset: -1, mode: 'motion', sensitivity: 0.48, cooldownMs: 420, bandCount: 6,
      }));
      scaleSelect.value = 'dorian';
      audio.setScale('dorian');
    } else if (name === 'nightTraffic') {
      if (state.sourceType === 'demo') selectDemoScene('motorway', false);
      state.playheads.push(createPlayhead({
        posX: 0.66, posY: 0.50, angle: 0, color: '#ff2bd6',
        voice: 'rhodes', octaveOffset: 0, mode: 'bright', sensitivity: 0.62, cooldownMs: 220, bandCount: 8,
      }));
      state.playheads.push(createPlayhead({
        posX: 0.34, posY: 0.50, angle: 0, color: '#00e5ff',
        voice: 'percussion', octaveOffset: 0, mode: 'bright', sensitivity: 0.58, cooldownMs: 180, bandCount: 6,
      }));
      scaleSelect.value = 'minor9';
      audio.setScale('minor9');
    }

    state.selectedId = state.playheads[0].id;
    syncInspectorToSelected();
    updateHarmonyLabel();
  }

  /* -------------------- Aspect Ratio & Canvas Sizing -------------------- */
  function setAspectRatio(aspect) {
    state.aspect = aspect;
    aspectSelector.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.aspect === aspect);
    });

    stageContainer.classList.remove('aspect-16-9', 'aspect-9-16', 'aspect-1-1');
    if (aspect === '9:16') {
      stageContainer.classList.add('aspect-9-16');
      stageCanvas.width = 540;
      stageCanvas.height = 960;
    } else if (aspect === '1:1') {
      stageContainer.classList.add('aspect-1-1');
      stageCanvas.width = 720;
      stageCanvas.height = 720;
    } else {
      stageContainer.classList.add('aspect-16-9');
      stageCanvas.width = 960;
      stageCanvas.height = 540;
    }

    cleanFrameCanvas.width = stageCanvas.width;
    cleanFrameCanvas.height = stageCanvas.height;
    state.playheads.forEach((ph) => ph.analyzer.reset());
  }

  /* -------------------- Helpers -------------------- */
  let toastTimeout = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toastEl.classList.add('hidden'), 3200);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function updateHarmonyLabel() {
    if (state.studioMode === 'chess') {
      harmonyText.textContent = 'Eb Maj / G Maj';
    } else if (state.studioMode === 'metro') {
      harmonyText.textContent = 'Eb Pent + Db/E';
    } else {
      const scaleObj = SCALES[audio.scaleKey];
      const rootLabel = audio.getCurrentChordLabel();
      const activeComp = state.activeComposerId
        ? COMPOSER_STYLES.find((c) => c.id === state.activeComposerId)
        : null;
      harmonyText.textContent = `${rootLabel} · ${scaleObj ? scaleObj.label.split(' ')[0] : ''}${activeComp ? ' · ' + activeComp.name : ''}`;
    }
    renderLiveKeysDock();
  }

  /* -------------------- On-Screen Live Scale Performance Keyboard -------------------- */
  const LIVE_KEY_LETTERS = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K'];

  function triggerLiveKeyIndex(keyIdx) {
    if (keyIdx < 0 || keyIdx >= LIVE_KEY_LETTERS.length) return;
    audio.init();
    const ph = getSelectedPlayhead();
    const voice = ph ? ph.voice : 'feltPiano';
    const color = ph ? ph.color : '#ff2bd6';
    const bandIdx = (LIVE_KEY_LETTERS.length - 1) - keyIdx;
    const midi = audio.bandToMidi(bandIdx, LIVE_KEY_LETTERS.length, ph ? ph.octaveOffset : 0);
    const pan = ((keyIdx / (LIVE_KEY_LETTERS.length - 1)) - 0.5) * 0.7;
    dispatchNote(midi, 0.78, pan, voice, 0, getCurrentTime(), 'live-keys', `Live Keys (${VOICES[voice] || voice})`, color, 0);

    if (liveKeysDock && !liveKeysDock.classList.contains('hidden')) {
      const pad = liveKeysDock.querySelector(`[data-kidx="${keyIdx}"]`);
      if (pad) {
        pad.classList.add('hit');
        setTimeout(() => pad.classList.remove('hit'), 160);
      }
    }
  }

  function renderLiveKeysDock() {
    if (!liveKeysDock || liveKeysDock.classList.contains('hidden')) return;
    const ph = getSelectedPlayhead();
    const octOff = ph ? ph.octaveOffset : 0;
    liveKeysDock.innerHTML = '';
    LIVE_KEY_LETTERS.forEach((letter, idx) => {
      const bandIdx = (LIVE_KEY_LETTERS.length - 1) - idx;
      const midi = audio.bandToMidi(bandIdx, LIVE_KEY_LETTERS.length, octOff);
      const pad = document.createElement('button');
      pad.type = 'button';
      pad.className = 'live-key-pad';
      pad.dataset.kidx = String(idx);
      pad.innerHTML = `<span class="live-key-note">${midiToName(midi)}</span><span class="live-key-kbd">${letter}</span>`;
      pad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        triggerLiveKeyIndex(idx);
      });
      liveKeysDock.appendChild(pad);
    });
  }

  function updatePlayUI() {
    if (state.isPlaying) {
      playHintOverlay.classList.add('hidden');
      playIcon.classList.add('hidden');
      pauseIcon.classList.remove('hidden');
      playPauseLabel.textContent = 'Pause';
    } else {
      playIcon.classList.remove('hidden');
      pauseIcon.classList.add('hidden');
      playPauseLabel.textContent = 'Play';
    }
  }

  function pushNoteTicker(noteName, color) {
    state.recentNotes.unshift({ name: noteName, color });
    if (state.recentNotes.length > 5) state.recentNotes.pop();
    noteTicker.innerHTML = '';
    for (const item of state.recentNotes) {
      const span = document.createElement('span');
      span.className = 'note-pill';
      span.style.background = hexToRgba(item.color, 0.18);
      span.style.borderColor = hexToRgba(item.color, 0.55);
      span.style.color = '#fff';
      span.textContent = item.name;
      noteTicker.appendChild(span);
    }
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 255;
    const g = parseInt(clean.slice(2, 4), 16) || 43;
    const b = parseInt(clean.slice(4, 6), 16) || 214;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  /* -------------------- Playback Control -------------------- */
  function startPlayback() {
    audio.init();
    audio.setBpm(state.bpm);
    preloadActiveVoices();
    if (!state.isPlaying) {
      state.isPlaying = true;
      state.lastFrameMs = performance.now();
      state.playheads.forEach((ph) => ph.analyzer.reset());
      if (!midiRecorder.isRecording) {
        midiRecorder.start(getCurrentTime());
        midiCountBadge.textContent = '0';
      }
      if (state.studioMode === 'video' && (state.sourceType === 'video' || state.sourceType === 'webcam')) {
        if (state.sourceType === 'video') audio.attachVideoElement(sourceVideo);
        sourceVideo.play().catch(() => {});
      }
      updatePlayUI();
    }
  }

  function pausePlayback() {
    state.isPlaying = false;
    if (state.sourceType === 'video') sourceVideo.pause();
    audio.modulateDrone(false, 0, 0, 0);
    updatePlayUI();
  }

  function togglePlayback() {
    if (state.isPlaying) pausePlayback();
    else startPlayback();
  }

  function restartPlayback() {
    state.playheads.forEach((ph) => ph.analyzer.reset());
    state.dockedNotes = [];
    state.dockedClockSec = 0;
    midiRecorder.start(0);
    midiCountBadge.textContent = '0';
    if (state.studioMode === 'artwork') artworkEngine.reset();
    else if (state.studioMode === 'chess') chessEngine.reset();
    else if (state.studioMode === 'metro') metroEngine.reset();
    else if (state.sourceType === 'demo') demoManager.reset();
    else if (state.sourceType === 'video') sourceVideo.currentTime = 0;
  }

  function getCurrentTime() {
    if (state.studioMode === 'artwork') return artworkEngine.progress * artworkEngine.duration;
    if (state.studioMode === 'chess') return chessEngine.currentTime;
    if (state.studioMode === 'metro') return metroEngine.elapsedSec;
    if (state.sourceType === 'demo') return demoManager.time;
    return sourceVideo.currentTime || 0;
  }

  function getDuration() {
    if (state.studioMode === 'artwork') return artworkEngine.duration;
    if (state.studioMode === 'chess') return chessEngine.totalDuration;
    if (state.studioMode === 'metro') return metroEngine.duration;
    if (state.sourceType === 'demo') return demoManager.duration;
    if (state.sourceType === 'webcam') return 24;
    return sourceVideo.duration || 24;
  }

  /* -------------------- 4-Mode Studio Switching -------------------- */
  function renderArtworkTrackMixer() {
    const theme = CLIP_THEMES[artworkEngine.clipTheme] || CLIP_THEMES.pink;
    artTrackMixer.innerHTML = '';
    artworkEngine.tracks.forEach((tr) => {
      const row = document.createElement('div');
      row.className = 'track-row' + (tr.muted ? ' muted' : '');
      row.innerHTML = `
        <div class="track-row-left">
          <span class="track-chip" style="background:${tr.muted ? '#6a6d74' : theme.fill}"></span>
          <span>${tr.name}</span>
        </div>
        <span class="track-status">${tr.muted ? 'MUTED' : (VOICES[tr.voice] || tr.voice)}</span>
      `;
      row.addEventListener('click', () => {
        tr.muted = !tr.muted;
        renderArtworkTrackMixer();
      });
      artTrackMixer.appendChild(row);
    });
  }

  function renderMetroLineMixer() {
    metroLineMixer.innerHTML = '';
    metroEngine.getLines().forEach((line) => {
      const muted = metroEngine.mutedLines.has(line.id);
      const row = document.createElement('div');
      row.className = 'track-row' + (muted ? ' muted' : '');
      row.innerHTML = `
        <div class="track-row-left">
          <span class="track-chip" style="background:${muted ? '#6a6d74' : line.color}"></span>
          <span>${line.name}</span>
        </div>
        <span class="track-status">${muted ? 'MUTED' : line.note}</span>
      `;
      row.addEventListener('click', () => {
        metroEngine.toggleLineMute(line.id);
        renderMetroLineMixer();
      });
      metroLineMixer.appendChild(row);
    });
  }

  /* -------------------- Illuminated Fader Fill Sync -------------------- */
  function syncFaderFill(input) {
    if (!input) return;
    const min = parseFloat(input.min || '0');
    const max = parseFloat(input.max || '100');
    const val = parseFloat(input.value || '0');
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--fill', `${Math.max(0, Math.min(100, pct))}%`);
  }

  function syncAllFaders() {
    document.querySelectorAll('input[type="range"].fader').forEach(syncFaderFill);
  }

  function setInspectorTab(tab) {
    const isSound = tab === 'sound';
    inspectorTabBar.querySelectorAll('.itab').forEach((b) => {
      b.classList.toggle('active', b.dataset.itab === tab);
    });
    itabCompose.classList.toggle('hidden', isSound);
    itabSound.classList.toggle('hidden', !isSound);
  }

  function setStudioMode(mode) {
    state.studioMode = mode;
    setInspectorTab('compose');

    studioModeSelector.querySelectorAll('.mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });

    sceneSelector.classList.toggle('hidden', mode !== 'video');
    loadVideoLabel.classList.toggle('hidden', mode !== 'video');
    youtubeBtn.classList.toggle('hidden', mode !== 'video');
    phoneCamBtn.classList.toggle('hidden', mode !== 'video');
    webcamBtn.classList.toggle('hidden', mode !== 'video');
    artworkSelector.classList.toggle('hidden', mode !== 'artwork');
    loadImageLabel.classList.toggle('hidden', mode !== 'artwork');
    chessSelector.classList.toggle('hidden', mode !== 'chess');
    metroSelector.classList.toggle('hidden', mode !== 'metro');

    if (composerCard) composerCard.classList.toggle('hidden', mode !== 'video' && mode !== 'artwork');
    videoPanels.classList.toggle('hidden', mode !== 'video');
    artworkPanels.classList.toggle('hidden', mode !== 'artwork');
    chessPanels.classList.toggle('hidden', mode !== 'chess');
    metroPanels.classList.toggle('hidden', mode !== 'metro');

    if (mode !== 'video' && state.sourceType === 'video') {
      sourceVideo.pause();
    }

    if (mode === 'artwork') {
      setAspectRatio('1:1');
      renderArtworkTrackMixer();
      midiRecorder.start(0);
      midiCountBadge.textContent = '0';
    } else if (mode === 'chess') {
      setAspectRatio('9:16');
      midiRecorder.start(0);
      midiCountBadge.textContent = '0';
    } else if (mode === 'metro') {
      setAspectRatio('9:16');
      renderMetroLineMixer();
      midiRecorder.start(0);
      midiCountBadge.textContent = '0';
    } else {
      setAspectRatio('16:9');
      state.playheads.forEach((ph) => ph.analyzer.reset());
      if (state.isPlaying && state.sourceType === 'video') {
        sourceVideo.play().catch(() => {});
      }
    }
    updateHarmonyLabel();
  }

  /* -------------------- Video Sources (Demo, File, Webcam) -------------------- */
  function stopWebcam(keepYouTubeWin = false) {
    if (state.webcamStream) {
      state.webcamStream.getTracks().forEach((t) => t.stop());
      state.webcamStream = null;
    }
    if (!keepYouTubeWin && window.playheadDesktop && window.playheadDesktop.closeYouTubePlayer) {
      window.playheadDesktop.closeYouTubePlayer().catch(() => {});
    }
    phoneStreamImg.removeAttribute('src');
    webcamBtn.classList.remove('active-live');
    youtubeBtn.classList.remove('active-live');
    phoneCamBtn.classList.remove('active-live');
  }

  /* -------------------- Wireless Phone Cam (Wi-Fi QR) & Camera Device Picker -------------------- */
  let phonePollTimer = null;
  let phoneInterfacesCache = [];

  function renderSelectedPhoneInterface() {
    const idx = parseInt(phoneIfaceSelect.value, 10) || 0;
    const item = phoneInterfacesCache[idx];
    if (!item) return;
    phoneQrImg.src = item.qrDataUrl;
    phoneUrlText.textContent = item.url;
  }

  async function refreshCameraDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      cameraDeviceSelect.innerHTML = '';
      if (!cams.length) {
        cameraDeviceSelect.innerHTML = '<option value="">Default Camera</option>';
        return;
      }
      cams.forEach((cam, i) => {
        const opt = document.createElement('option');
        opt.value = cam.deviceId;
        opt.textContent = cam.label || `Camera ${i + 1}`;
        cameraDeviceSelect.appendChild(opt);
      });
    } catch (_) {}
  }

  function attachPhoneStream(streamUrl) {
    stopWebcam();
    state.sourceType = 'phone';
    phoneStreamImg.crossOrigin = 'anonymous';
    phoneStreamImg.src = `${streamUrl}?t=${Date.now()}`;
    sceneSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
    phoneCamBtn.classList.add('active-live');
    sourceTag.textContent = 'Phone Live';
    state.playheads.forEach((ph) => ph.analyzer.reset());
    state.dockedNotes = [];
    closePhoneModal();
    startPlayback();
    showToast('Phone camera streaming live into Playhead Cycles!');
  }

  async function fetchPhoneBridgeStatus() {
    try {
      if (window.playheadDesktop && window.playheadDesktop.startPhoneBridge) {
        return await window.playheadDesktop.startPhoneBridge();
      }
    } catch (_) {}
    try {
      const res = await fetch('http://127.0.0.1:8767/status', { cache: 'no-store' });
      if (res.ok) return await res.json();
    } catch (_) {}
    return null;
  }

  async function openPhoneModal() {
    phoneModal.classList.remove('hidden');
    refreshCameraDevices();

    const st = await fetchPhoneBridgeStatus();
    if (!st || !st.interfaces || !st.interfaces.length) {
      // Public web app mode: hide desktop-only local Wi-Fi bridge and highlight direct Rear/Front device camera!
      if (phoneQrSection) phoneQrSection.classList.add('hidden');
      return;
    }
    if (phoneQrSection) phoneQrSection.classList.remove('hidden');

    phoneInterfacesCache = st.interfaces;
    phoneIfaceSelect.innerHTML = '';
    st.interfaces.forEach((iface, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = `${iface.name} (${iface.ip})`;
      phoneIfaceSelect.appendChild(opt);
    });
    renderSelectedPhoneInterface();

    if (st.connected) {
      phoneConnBadge.textContent = `● Connected (${st.fps} FPS)`;
      phoneConnBadge.classList.add('live');
    } else {
      phoneConnBadge.textContent = 'Waiting for phone…';
      phoneConnBadge.classList.remove('live');
    }

    clearInterval(phonePollTimer);
    phonePollTimer = setInterval(async () => {
      if (phoneModal.classList.contains('hidden')) {
        clearInterval(phonePollTimer);
        return;
      }
      const cur = await fetchPhoneBridgeStatus();
      if (cur && cur.connected) {
        phoneConnBadge.textContent = `● Connected (${cur.fps} FPS)`;
        phoneConnBadge.classList.add('live');
        if (state.sourceType !== 'phone') {
          attachPhoneStream(cur.streamUrl);
        }
      }
    }, 1000);
  }

  function closePhoneModal() {
    phoneModal.classList.add('hidden');
    clearInterval(phonePollTimer);
  }

  async function startCameraByFacing(facingMode) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Camera access requires HTTPS or localhost.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      stopWebcam();
      state.webcamStream = stream;
      state.sourceType = 'webcam';
      sourceVideo.src = '';
      sourceVideo.srcObject = stream;
      sourceVideo.muted = true;
      await sourceVideo.play();
      sceneSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
      phoneCamBtn.classList.add('active-live');
      sourceTag.textContent = facingMode === 'environment' ? 'Rear Camera' : 'Front Camera';
      state.playheads.forEach((ph) => ph.analyzer.reset());
      closePhoneModal();
      showToast(`${facingMode === 'environment' ? 'Rear' : 'Front'} camera streaming live!`);
      startPlayback();
    } catch (err) {
      showToast('Could not open camera: ' + (err.message || 'Permission denied'));
    }
  }

  async function startCameraByDeviceId(deviceId) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Camera access is not available in this browser.');
      return;
    }
    try {
      const constraints = deviceId
        ? { video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }
        : { video: true, audio: false };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      stopWebcam();
      state.webcamStream = stream;
      state.sourceType = 'webcam';
      sourceVideo.src = '';
      sourceVideo.srcObject = stream;
      sourceVideo.muted = true;
      await sourceVideo.play();
      sceneSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
      webcamBtn.classList.add('active-live');
      sourceTag.textContent = 'Live Camera';
      state.playheads.forEach((ph) => ph.analyzer.reset());
      closePhoneModal();
      showToast('Camera streaming live — move across the playhead to compose!');
      startPlayback();
    } catch (err) {
      showToast('Could not open camera: ' + (err.message || 'Permission denied'));
    }
  }

  /* -------------------- YouTube URL Parser & Live Stream Capture -------------------- */
  function extractYouTubeId(rawUrl) {
    const str = String(rawUrl || '').trim();
    if (!str) return null;
    if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
    const patterns = [
      /[?&]v=([a-zA-Z0-9_-]{11})/,
      /youtu\.be\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/live\/([a-zA-Z0-9_-]{11})/,
    ];
    for (const re of patterns) {
      const m = str.match(re);
      if (m && m[1]) return m[1];
    }
    return null;
  }

  function updateYouTubePreview() {
    const id = extractYouTubeId(ytUrlInput.value);
    if (id) {
      ytThumbImg.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      ytIdBadge.textContent = `YT · ${id}`;
      ytPreviewBox.classList.remove('hidden');
    } else {
      ytPreviewBox.classList.add('hidden');
    }
  }

  async function attachCapturedStream(stream, tagLabel, keepYouTubeWin = true) {
    stopWebcam(keepYouTubeWin);
    state.webcamStream = stream;
    state.sourceType = 'webcam'; // uses live MediaStream rendering path
    sourceVideo.src = '';
    sourceVideo.srcObject = stream;
    sourceVideo.muted = true;
    await sourceVideo.play();

    // If captured stream stopped externally (user clicked browser "Stop sharing"), cleanly return to Train demo
    const vTrack = stream.getVideoTracks()[0];
    if (vTrack) {
      vTrack.onended = () => {
        if (state.webcamStream === stream) {
          selectDemoScene('train', false);
          showToast('YouTube stream ended — returned to Train Demo.');
        }
      };
    }

    sceneSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
    youtubeBtn.classList.add('active-live');
    sourceTag.textContent = tagLabel;
    state.playheads.forEach((ph) => ph.analyzer.reset());
    state.dockedNotes = [];
    youtubeModal.classList.add('hidden');
    startPlayback();
  }

  async function startYouTubeCaptureFromUrl() {
    const id = extractYouTubeId(ytUrlInput.value);
    if (!id) {
      showToast('Please paste a valid YouTube link (e.g. youtube.com/watch?v=... or youtu.be/...)');
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      showToast('Display capture is not supported in this browser.');
      return;
    }

    const useWatchPage = ytWatchPageToggle.checked;

    try {
      if (window.playheadDesktop && window.playheadDesktop.isElectron) {
        // Desktop .exe: opens dedicated companion YouTube player and auto-captures seamlessly!
        showToast('Opening YouTube stream…');
        await window.playheadDesktop.openYouTubePlayer(id, useWatchPage);
        await new Promise((r) => setTimeout(r, 700));
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 60 },
          audio: false,
        });
        await attachCapturedStream(stream, `YouTube · ${id.slice(0, 6)}`);
        showToast('YouTube video streaming live into Playhead Cycles!');
      } else {
        // Browser mode: open real YouTube watch page (avoids Error 153 on /embed/ without Referer)
        const playerUrl = `https://www.youtube.com/watch?v=${id}`;
        window.open(playerUrl, 'playhead_yt_player', 'width=1100,height=640');
        showToast('Select the opened YouTube tab/window in the picker to stream live!');
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 60 },
          audio: false,
        });
        await attachCapturedStream(stream, `YouTube · ${id.slice(0, 6)}`);
        showToast('YouTube video streaming live into Playhead Cycles!');
      }
    } catch (err) {
      showToast('YouTube capture cancelled: ' + (err.message || 'No source selected'));
    }
  }

  async function captureAnyOpenTab() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      showToast('Tab/window capture is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 60 },
        audio: false,
      });
      await attachCapturedStream(stream, 'YouTube Live');
      showToast('Live tab/window streaming into Playhead Cycles!');
    } catch (err) {
      showToast('Capture cancelled.');
    }
  }

  function selectDemoScene(sceneId, autoOrient = true) {
    stopWebcam();
    state.sourceType = 'demo';
    sourceVideo.pause();
    demoManager.setScene(sceneId);
    sceneSelector.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.scene === sceneId);
    });
    const labels = {
      train: 'Train Demo',
      motorway: 'Motorway Demo',
      birds: 'Birds Demo',
      waves: 'Ocean Waves',
      lava: 'Molten Lava',
    };
    sourceTag.textContent = labels[sceneId] || 'Demo';

    // Automatically orient primary playhead horizontally for top-down Waves & Lava!
    if (autoOrient && state.playheads.length === 1) {
      const ph = state.playheads[0];
      if (sceneId === 'waves' || sceneId === 'lava') {
        ph.angle = 90;
        ph.posY = 0.50;
        ph.analyzer.setMode(sceneId === 'waves' ? 'bright' : 'motion');
      } else if (ph.angle === 90) {
        ph.angle = 0;
        ph.posX = 0.70;
        ph.analyzer.setMode(sceneId === 'motorway' ? 'bright' : 'motion');
      }
      syncInspectorToSelected();
    }

    state.playheads.forEach((ph) => ph.analyzer.reset());
    state.dockedNotes = [];
    midiRecorder.start(0);
    midiCountBadge.textContent = '0';
  }

  function loadVideoFile(file) {
    if (!file || !file.type.startsWith('video/')) {
      showToast('Please choose a valid video file (.mp4, .mov, .webm).');
      return;
    }
    stopWebcam();
    if (state.videoObjectUrl) URL.revokeObjectURL(state.videoObjectUrl);
    state.videoObjectUrl = URL.createObjectURL(file);
    sourceVideo.srcObject = null;
    sourceVideo.src = state.videoObjectUrl;
    sourceVideo.muted = false;
    sourceVideo.load();

    sourceVideo.onloadedmetadata = () => {
      state.sourceType = 'video';
      sceneSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
      const shortName = file.name.length > 16 ? file.name.slice(0, 13) + '…' : file.name;
      sourceTag.textContent = shortName;
      state.playheads.forEach((ph) => ph.analyzer.reset());
      state.dockedNotes = [];
      midiRecorder.start(0);
      midiCountBadge.textContent = '0';
      showToast(`Loaded "${file.name}" — drag playheads or enable Docked DAW!`);
      startPlayback();
    };
  }

  async function toggleWebcam() {
    if (state.sourceType === 'webcam') {
      selectDemoScene('train');
      showToast('Webcam stopped — back to Train Demo.');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Webcam access is not available in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      state.webcamStream = stream;
      state.sourceType = 'webcam';
      sourceVideo.src = '';
      sourceVideo.srcObject = stream;
      sourceVideo.muted = true;
      await sourceVideo.play();
      sceneSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
      webcamBtn.classList.add('active-live');
      sourceTag.textContent = 'Live Webcam';
      state.playheads.forEach((ph) => ph.analyzer.reset());
      showToast('Live Webcam active — move across the playhead to compose!');
      startPlayback();
    } catch (err) {
      showToast('Could not open webcam: ' + (err.message || 'Permission denied'));
    }
  }

  /* -------------------- Artwork Upload & Gallery -------------------- */
  function selectGalleryArtwork(artId) {
    artworkEngine.generateArtwork(artId);
    artworkSelector.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.art === artId);
    });
    const labels = { inkSwirl: 'Ink Swirl', cobalt: 'Cobalt Gesture', albers: 'Albers Lines' };
    artSourceTag.textContent = labels[artId] || 'Artwork';
    artworkEngine.reset();
    midiRecorder.start(0);
    midiCountBadge.textContent = '0';
    renderArtworkTrackMixer();
  }

  async function loadImageFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      showToast('Please choose a valid image (.png, .jpg, .webp).');
      return;
    }
    try {
      await artworkEngine.loadImageFile(file);
      if (state.studioMode !== 'artwork') setStudioMode('artwork');
      artworkSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
      artSourceTag.textContent = file.name.length > 16 ? file.name.slice(0, 13) + '…' : file.name;
      artworkEngine.reset();
      midiRecorder.start(0);
      midiCountBadge.textContent = '0';
      renderArtworkTrackMixer();
      showToast(`Analyzed "${file.name}" into 7 Ableton-style MIDI tracks!`);
      startPlayback();
    } catch (err) {
      showToast('Could not load image: ' + err.message);
    }
  }

  /* -------------------- Draw Video Cover Helper -------------------- */
  function drawCover(targetCtx, media, mw, mh, cw, ch) {
    if (!mw || !mh) return;
    const scale = Math.max(cw / mw, ch / mh);
    const dw = mw * scale;
    const dh = mh * scale;
    targetCtx.drawImage(media, (cw - dw) * 0.5, (ch - dh) * 0.5, dw, dh);
  }

  /* -------------------- Docked Live Ableton MIDI Strip (Video Mode) -------------------- */
  function drawDockedVideoDaw(targetCtx, x, y, w, h) {
    const windowSec = 12; // 12-second looping DAW timeline
    const loopPos = (state.dockedClockSec % windowSec) / windowSec;

    // Dark Ableton grid with 8 alternating bar columns
    const bars = 8;
    const barW = w / bars;
    for (let b = 0; b < bars; b++) {
      targetCtx.fillStyle = b % 2 === 0 ? '#232428' : '#2c2e33';
      targetCtx.fillRect(x + b * barW, y, Math.ceil(barW) + 1, h);
    }

    const lanes = Math.max(2, state.playheads.length);
    const laneH = h / lanes;

    for (let i = 0; i < lanes; i++) {
      const ly = y + i * laneH;
      targetCtx.strokeStyle = 'rgba(0,0,0,0.55)';
      targetCtx.lineWidth = 1;
      targetCtx.beginPath();
      targetCtx.moveTo(x, ly);
      targetCtx.lineTo(x + w, ly);
      targetCtx.stroke();

      const ph = state.playheads[i];
      if (!ph) continue;

      // Active Ableton-style pink/colored clip block behind recorded notes up to playhead
      const clipW = Math.max(4, loopPos * w);
      const cy = ly + 2;
      const ch = Math.max(8, laneH - 4);
      const headerH = Math.max(4, Math.round(ch * 0.22));

      targetCtx.fillStyle = hexToRgba(ph.color, 0.72);
      targetCtx.fillRect(x, cy, clipW, ch);
      targetCtx.fillStyle = hexToRgba(ph.color, 0.92);
      targetCtx.fillRect(x, cy, clipW, headerH);

      // Crisp black MIDI note bars triggered by this playhead
      const bodyY = cy + headerH + 2;
      const bodyH = Math.max(4, ch - headerH - 4);
      targetCtx.fillStyle = '#111114';

      const currentCycleStart = state.dockedClockSec - (state.dockedClockSec % windowSec);
      for (const n of state.dockedNotes) {
        if (n.phId !== ph.id || n.timeSec < currentCycleStart) continue;
        const rel = (n.timeSec - currentCycleStart) / windowSec;
        if (rel < 0 || rel > 1) continue;
        const nx = x + rel * w;
        const nw = Math.max(3, Math.min(28, (n.durSec / windowSec) * w));
        const pitchNorm = 1 - Math.max(0, Math.min(1, (n.midi - 42) / 42));
        const ny = bodyY + pitchNorm * (bodyH - 2.5);
        targetCtx.fillRect(nx, ny, nw, 2.4);
      }
    }

    // Crisp divider at top of DAW strip
    targetCtx.fillStyle = '#07080a';
    targetCtx.fillRect(x, y - 3, w, 3);

    // Synchronized thin white DAW transport cursor
    const cx = x + loopPos * w;
    targetCtx.strokeStyle = 'rgba(255,255,255,0.92)';
    targetCtx.lineWidth = 1.6;
    targetCtx.beginPath();
    targetCtx.moveTo(cx, y);
    targetCtx.lineTo(cx, y + h);
    targetCtx.stroke();
  }

  /* -------------------- Video + Audio Recording & 1-Click Loop Export -------------------- */
  function startVideoRecording(isAutoLoop = false) {
    if (typeof MediaRecorder === 'undefined') {
      showToast('MediaRecorder is not supported in this browser.');
      return;
    }

    audio.init();
    if (isAutoLoop) {
      restartPlayback();
    }
    if (!state.isPlaying) startPlayback();

    midiRecorder.start(getCurrentTime());
    midiCountBadge.textContent = '0';

    const videoStream = stageCanvas.captureStream(30);
    const audioStream = audio.getRecordingStream();
    const tracks = [...videoStream.getVideoTracks()];
    if (audioStream) tracks.push(...audioStream.getAudioTracks());
    const combinedStream = new MediaStream(tracks);

    const mimeCandidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    state.recordedChunks = [];
    try {
      state.mediaRecorder = new MediaRecorder(
        combinedStream,
        mimeType ? { mimeType, videoBitsPerSecond: 7_500_000 } : undefined
      );
    } catch (err) {
      showToast('Recorder error: ' + err.message);
      return;
    }

    state.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) state.recordedChunks.push(e.data);
    };

    state.mediaRecorder.onstop = () => {
      const type = state.mediaRecorder.mimeType || 'video/webm';
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(state.recordedChunks, { type });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `playhead-${state.studioMode}-${state.aspect.replace(':', 'x')}-${Date.now()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast(`Exported ${state.studioMode} ${state.aspect} video (.${ext}) with studio audio!`);
      if (exportDoneModal) {
        if (exportDoneSub) {
          exportDoneSub.textContent = `Saved ${state.studioMode} ${state.aspect} (.${ext}) with studio audio to your Downloads.`;
        }
        if (exportUpsellBox) {
          exportUpsellBox.classList.toggle('hidden', billing.isPro());
        }
        exportDoneModal.classList.remove('hidden');
      }
    };

    state.mediaRecorder.start(250);
    state.isRecordingVideo = true;
    state.recordStartMs = performance.now();
    state.autoStopLoopAtMs = isAutoLoop ? (state.recordStartMs + getDuration() * 1000) : 0;

    recordVideoBtn.classList.add('recording');
    recordBtnLabel.textContent = 'Stop';
    recBanner.classList.remove('hidden');
    showToast(isAutoLoop
      ? `Recording 1 seamless loop (${Math.round(getDuration())}s) — will auto-save!`
      : `Recording ${state.studioMode} ${state.aspect} video + audio…`
    );
  }

  function stopVideoRecording() {
    state.autoStopLoopAtMs = 0;
    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      state.mediaRecorder.stop();
    }
    state.isRecordingVideo = false;
    recordVideoBtn.classList.remove('recording');
    recordBtnLabel.textContent = 'Record';
    recBanner.classList.add('hidden');
  }

  function exportMidiFile() {
    const count = midiRecorder.getCount();
    if (count === 0) {
      showToast('Press Play first to capture notes before exporting MIDI.');
      return;
    }
    const blob = midiRecorder.exportBlob(state.bpm);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `playhead-${state.studioMode}-${Date.now()}.mid`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast(`Exported ${count} notes across multi-track MIDI (.mid)!`);
  }

  /* -------------------- Live Audio Spectrum -------------------- */
  function drawSpectrum() {
    const sw = spectrumCanvas.width;
    const sh = spectrumCanvas.height;
    specCtx.clearRect(0, 0, sw, sh);
    const data = audio.getSpectrumData();
    const bars = 24;
    const barW = Math.floor((sw - 8) / bars) - 1;

    for (let i = 0; i < bars; i++) {
      const val = (data && state.isPlaying) ? data[i + 1] / 255 : 0.04;
      const bh = Math.max(2, val * (sh - 6));
      const x = 4 + i * (barW + 1);
      const y = (sh - bh) * 0.5;
      const grad = specCtx.createLinearGradient(0, y, 0, y + bh);
      grad.addColorStop(0, '#ff4d1c');
      grad.addColorStop(1, '#e4e4e7');
      specCtx.fillStyle = state.isPlaying ? grad : 'rgba(255,255,255,0.12)';
      specCtx.fillRect(x, y, barW, bh);
    }
  }

  function getFilmFilterCss() {
    if (state.filmGrade === 'kodak') return 'sepia(0.16) saturate(1.18) contrast(1.06)';
    if (state.filmGrade === 'mono') return 'grayscale(1) contrast(1.18)';
    if (state.filmGrade === 'nordic') return 'saturate(0.82) hue-rotate(10deg) contrast(1.08) brightness(0.97)';
    return 'none';
  }

  function drawGalleryTitleOverlay(targetCtx, w, h) {
    const title = state.galleryTitle.trim();
    if (!title) return;
    targetCtx.save();
    const yBase = (state.studioMode === 'video' && state.dockedDaw) ? Math.round(h * 0.75) - 14 : h - 16;
    targetCtx.font = `600 ${Math.max(11, Math.round(w * 0.0155))}px Inter, -apple-system, sans-serif`;
    targetCtx.fillStyle = (state.studioMode === 'chess' || state.studioMode === 'metro')
      ? 'rgba(16, 18, 24, 0.72)'
      : 'rgba(255, 255, 255, 0.86)';
    targetCtx.shadowColor = (state.studioMode === 'chess' || state.studioMode === 'metro')
      ? 'transparent'
      : 'rgba(0, 0, 0, 0.75)';
    targetCtx.shadowBlur = 8;
    targetCtx.textBaseline = 'bottom';
    targetCtx.fillText(title, 16, yBase);
    targetCtx.restore();
  }

  function drawExportWatermark(targetCtx, w, h) {
    const label = billing.getWatermarkText();
    targetCtx.save();
    const fontSize = Math.max(11, Math.round(w * 0.0135));
    targetCtx.font = `600 ${fontSize}px Inter, -apple-system, sans-serif`;
    const padX = 10;
    const textW = targetCtx.measureText(label).width;
    const boxW = textW + padX * 2;
    const boxH = fontSize + 10;
    const bx = w - boxW - 14;
    const by = (state.studioMode === 'video' && state.dockedDaw) ? Math.round(h * 0.75) - boxH - 10 : h - boxH - 12;

    targetCtx.fillStyle = 'rgba(7, 8, 12, 0.56)';
    targetCtx.beginPath();
    if (targetCtx.roundRect) targetCtx.roundRect(bx, by, boxW, boxH, 99);
    else targetCtx.rect(bx, by, boxW, boxH);
    targetCtx.fill();

    targetCtx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    targetCtx.textBaseline = 'middle';
    targetCtx.fillText(label, bx + padX, by + boxH * 0.52);
    targetCtx.restore();
  }

  /* -------------------- Studio Pro Upgrade & Billing UI -------------------- */
  let selectedUpgradePlan = 'yearly';

  function syncPlanUI() {
    const info = billing.getPlanInfo();
    const isPro = info.plan === 'pro';
    if (planBtn && planBtnLabel) {
      planBtn.classList.toggle('is-pro', isPro);
      planBtnLabel.textContent = isPro ? 'PRO' : (studioLang === 'ka' ? 'Pro ვერსია' : 'Upgrade Pro');
    }
    if (upgradePlanArea) upgradePlanArea.classList.toggle('hidden', isPro);
    if (proActiveBox) proActiveBox.classList.toggle('hidden', !isPro);
    if (licenseActivateBox) licenseActivateBox.classList.toggle('hidden', isPro);
    if (proKeyMask) proKeyMask.textContent = info.keyMask || info.label;
    if (deactivateLicenseBtn) {
      deactivateLicenseBtn.classList.toggle('hidden', info.source === 'desktop');
    }
    renderComposerGrid(activeComposerGenre, activeComposerQuery);
  }

  function openUpgradeModal(reasonText = '', preselectPlan = null) {
    if (!upgradeModal) return;
    if (preselectPlan && ['yearly', 'monthly', 'lifetime'].includes(preselectPlan)) {
      selectedUpgradePlan = preselectPlan;
      if (upgradeTiers) {
        upgradeTiers.querySelectorAll('.tier-opt').forEach((b) => {
          b.classList.toggle('active', b.dataset.plan === selectedUpgradePlan);
        });
      }
    }
    const isPro = billing.isPro();
    if (upgradeModalTitle) {
      upgradeModalTitle.textContent = isPro ? 'Playhead Cycles Studio Pro' : 'Unlock Playhead Cycles Pro';
    }
    if (upgradeModalSub) {
      upgradeModalSub.textContent = reasonText || (isPro
        ? 'Your Pro license is active on this browser.'
        : 'Clean 1080p exports, all 40 Signature Styles, Lossless WAV & DAW MIDI');
    }
    if (licenseStatusMsg) {
      licenseStatusMsg.className = 'license-msg';
      licenseStatusMsg.innerHTML = 'Instant activation · <a href="legal.html#refunds" target="_blank" rel="noopener">14-day refund guarantee</a>';
    }
    syncPlanUI();
    upgradeModal.classList.remove('hidden');
  }

  function closeUpgradeModal() {
    if (upgradeModal) upgradeModal.classList.add('hidden');
  }

  /* -------------------- Main Render & Engine Loop -------------------- */
  function renderFrame(nowMs) {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - state.lastFrameMs) / 1000));
    state.lastFrameMs = nowMs;

    const w = stageCanvas.width;
    const h = stageCanvas.height;

    if (state.studioMode === 'artwork') {
      if (state.isPlaying && !state.draggingArtworkPlayhead && !state.scrubbing) {
        artworkEngine.advanceAndTrigger(dt, audio, midiRecorder, (midi, color) => {
          midiCountBadge.textContent = String(midiRecorder.getCount());
          pushNoteTicker(midiToName(midi), color);
          webMidi.sendNote(midi, 0.72, 0.45, 0, 0);
        });
        updateHarmonyLabel();
      }
      artworkEngine.renderSplitScreen(ctx, w, h);
    } else if (state.studioMode === 'chess') {
      if (state.isPlaying && !state.scrubbing) {
        chessEngine.advanceAndTrigger(dt, audio, midiRecorder, (midi, color, chordLabel) => {
          midiCountBadge.textContent = String(midiRecorder.getCount());
          pushNoteTicker(chordLabel || midiToName(midi), color);
          webMidi.sendNote(midi, 0.75, 0.65, 0, 0);
        });
      }
      chessEngine.render(ctx, w, h);
    } else if (state.studioMode === 'metro') {
      if (state.isPlaying && !state.scrubbing) {
        metroEngine.advanceAndTrigger(dt, audio, midiRecorder, (midi, color) => {
          midiCountBadge.textContent = String(midiRecorder.getCount());
          pushNoteTicker(midiToName(midi), color);
          webMidi.sendNote(midi, 0.70, 0.50, 0, 0);
        });
      }
      metroEngine.render(ctx, w, h);
    } else {
      // ---- VIDEO MODE ----
      const videoH = state.dockedDaw ? Math.round(h * 0.75) : h;
      const dawH = h - videoH;

      let hasFrame = false;
      if (state.sourceType === 'demo') {
        if (state.isPlaying) demoManager.advance(dt);
        demoManager.render(cleanFrameCtx, w, videoH);
        hasFrame = true;
      } else if (state.sourceType === 'phone') {
        if (phoneStreamImg.complete && phoneStreamImg.naturalWidth > 0) {
          cleanFrameCtx.fillStyle = '#050608';
          cleanFrameCtx.fillRect(0, 0, w, videoH);
          drawCover(cleanFrameCtx, phoneStreamImg, phoneStreamImg.naturalWidth, phoneStreamImg.naturalHeight, w, videoH);
          hasFrame = true;
        } else {
          cleanFrameCtx.fillStyle = '#07090e';
          cleanFrameCtx.fillRect(0, 0, w, videoH);
        }
      } else if (sourceVideo.readyState >= 2) {
        cleanFrameCtx.fillStyle = '#050608';
        cleanFrameCtx.fillRect(0, 0, w, videoH);
        drawCover(cleanFrameCtx, sourceVideo, sourceVideo.videoWidth, sourceVideo.videoHeight, w, videoH);
        hasFrame = true;
      } else {
        cleanFrameCtx.fillStyle = '#07090e';
        cleanFrameCtx.fillRect(0, 0, w, videoH);
      }

      // Apply selected Film Grade directly to rendered footage (baked into MP4!)
      ctx.save();
      ctx.filter = getFilmFilterCss();
      ctx.drawImage(cleanFrameCanvas, 0, 0, w, videoH, 0, 0, w, videoH);
      ctx.restore();

      if (state.isPlaying && hasFrame) {
        state.dockedClockSec += dt;
        frameSampler.capture(cleanFrameCanvas, w, videoH);

        let sumLuma = 0;
        let sumAct = 0;
        let activeCount = 0;
        const curTime = getCurrentTime();
        const audioNow = audio.ctx ? audio.ctx.currentTime : 0;

        state.playheads.forEach((ph, phIdx) => {
          if (ph.shape === 'radar') {
            ph.angle = (ph.angle + dt * 36) % 360;
          }
          const res = ph.analyzer.analyze(frameSampler, ph.posX, ph.posY, ph.angle, nowMs, ph.shape);
          sumLuma += res.avgLuma;
          sumAct += res.avgActivity;
          activeCount++;

          if (ph.muted || !res.triggers.length) return;
          const pts = getPlayheadEndpoints(ph.posX, ph.posY, ph.angle, w, videoH, ph.shape);

          // Smart open-voicing conductor: keeps simultaneous crossings musical, never muddy
          const baseMax = (ph.voice === 'subBass' || ph.voice === 'warmBrass' || ph.voice === 'cello') ? 2 : 3;
          const maxVoicesPerCross = Math.min(baseMax, state.voicingMax || 3);
          const chosen = selectMusicalTriggers(res.triggers, maxVoicesPerCross);
          const qDelay = getQuantizeDelaySec(audioNow);
          const strumStep = Math.max(0.022, Math.min(0.044, (60 / state.bpm) * 0.055));
          const chordGainNorm = 1 / Math.pow(Math.max(1, chosen.length), 0.32);

          chosen.forEach((trig, idx) => {
            const midi = audio.bandToMidi(trig.band, ph.analyzer.bandCount, ph.octaveOffset);
            const microDelay = qDelay + idx * strumStep;
            const pan = (ph.posX - 0.5) * 0.85 + ((trig.band / Math.max(1, ph.analyzer.bandCount - 1)) - 0.5) * 0.35;
            const trackLabel = `${ph.name} (${VOICES[ph.voice] || ph.voice})`;
            const noteVel = Math.max(0.22, Math.min(0.95, trig.velocity * chordGainNorm));
            const dur = dispatchNote(midi, noteVel, pan, ph.voice, microDelay, curTime, ph.id, trackLabel, ph.color, phIdx);

            // Store note for Docked Live DAW visualization
            state.dockedNotes.push({
              phId: ph.id,
              color: ph.color,
              timeSec: state.dockedClockSec,
              midi,
              durSec: dur,
            });
            if (state.dockedNotes.length > 260) state.dockedNotes.shift();

            const rx = pts.x1 + (pts.x2 - pts.x1) * trig.spanFrac;
            const ry = pts.y1 + (pts.y2 - pts.y1) * trig.spanFrac;
            ripples.push({ x: rx, y: ry, radius: 5, alpha: 0.92, color: ph.color });
          });
        });

        if (activeCount > 0) {
          audio.modulateDrone(true, sumLuma / activeCount, sumAct / activeCount, dt);
          updateHarmonyLabel();
        }
      }

      // Draw Playhead beams clipped cleanly to videoH
      const drawHud = state.showHud && !(state.isRecordingVideo && state.cleanWhenRecording);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, videoH);
      ctx.clip();

      for (const ph of state.playheads) {
        const pts = getPlayheadEndpoints(ph.posX, ph.posY, ph.angle, w, videoH, ph.shape);
        const pulse = state.beamPulse ? ph.analyzer.linePulse : 0;
        const isSelected = ph.id === state.selectedId && state.playheads.length > 1;
        const alpha = ph.muted ? 0.32 : 1.0;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Radar concentric orbit rings & hub when shape === 'radar'
        if (ph.shape === 'radar' && pts.radius) {
          ctx.strokeStyle = hexToRgba(ph.color, 0.32);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(pts.x1, pts.y1, pts.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = hexToRgba(ph.color, 0.16);
          ctx.beginPath();
          ctx.arc(pts.x1, pts.y1, pts.radius * 0.55, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = ph.color;
          ctx.beginPath();
          ctx.arc(pts.x1, pts.y1, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.strokeStyle = ph.color;
        ctx.lineWidth = ph.lineWidth + pulse * 2.4;
        ctx.shadowColor = ph.color;
        ctx.shadowBlur = Math.max(10, ph.lineWidth * 2.4 + pulse * 18);
        ctx.beginPath();
        ctx.moveTo(pts.x1, pts.y1);
        ctx.lineTo(pts.x2, pts.y2);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = pulse > 0.25 ? '#ffffff' : ph.color;
        ctx.globalAlpha = alpha * (pulse > 0.25 ? 0.45 + pulse * 0.45 : 1);
        ctx.lineWidth = Math.max(1.8, ph.lineWidth * (pulse > 0.25 ? 0.45 : 0.9));
        ctx.beginPath();
        ctx.moveTo(pts.x1, pts.y1);
        ctx.lineTo(pts.x2, pts.y2);
        ctx.stroke();
        ctx.restore();

        if (drawHud && !ph.muted) {
          const nx = -pts.dy;
          const ny = pts.dx;
          const n = ph.analyzer.bandCount;

          ctx.save();
          if (isSelected) {
            ctx.beginPath();
            ctx.arc(ph.posX * w, ph.posY * videoH, 8, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }

          for (let b = 0; b < n; b++) {
            const frac = ph.analyzer.getBandSpanFrac(b);
            const bx = pts.x1 + (pts.x2 - pts.x1) * frac;
            const by = pts.y1 + (pts.y2 - pts.y1) * frac;
            const energy = ph.analyzer.energies[b] || 0;
            const flash = ph.analyzer.flashDecay[b] || 0;

            const len = 4 + energy * 30;
            ctx.strokeStyle = flash > 0.05
              ? `rgba(255, 255, 255, ${0.5 + flash * 0.5})`
              : 'rgba(255, 255, 255, 0.26)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(bx + nx * (ph.lineWidth * 0.7), by + ny * (ph.lineWidth * 0.7));
            ctx.lineTo(bx + nx * (ph.lineWidth * 0.7 + len), by + ny * (ph.lineWidth * 0.7 + len));
            ctx.stroke();

            if (flash > 0.02) {
              ctx.beginPath();
              ctx.arc(bx, by, 3.5 + flash * 7.5, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.92})`;
              ctx.fill();
            }
          }
          ctx.restore();
        }
      }

      if (drawHud) {
        ctx.save();
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          r.radius += 1.85;
          r.alpha *= 0.89;
          if (r.alpha < 0.02) { ripples.splice(i, 1); continue; }
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(r.color, r.alpha * 0.85);
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        ctx.restore();
      } else if (ripples.length) {
        ripples.length = 0;
      }
      ctx.restore();

      // Draw Docked Live Ableton MIDI Strip underneath video when enabled!
      if (state.dockedDaw && dawH > 20) {
        drawDockedVideoDaw(ctx, 0, videoH, w, dawH);
      }
    }

    // Minimal Swiss Gallery Title (if configured)
    drawGalleryTitleOverlay(ctx, w, h);

    // Tasteful Free-plan export watermark (baked only during video recording on Free plan)
    if (state.isRecordingVideo && billing.needsWatermark()) {
      drawExportWatermark(ctx, w, h);
    }

    // Update transport UI, harmony badge & 1x Auto-Loop Recording cutoff
    const cur = getCurrentTime();
    const dur = getDuration();
    if (!state.scrubbing && dur > 0) {
      scrubber.value = String(Math.round((cur / dur) * 1000));
      syncFaderFill(scrubber);
    }
    timeCurrent.textContent = formatTime(cur);
    timeTotal.textContent = formatTime(dur);

    const hideBadge = (state.isRecordingVideo && state.cleanWhenRecording) ||
      state.studioMode === 'chess' || state.studioMode === 'metro';
    harmonyBadge.classList.toggle('hidden', hideBadge);

    if (state.isRecordingVideo) {
      recTimer.textContent = `REC ${formatTime((nowMs - state.recordStartMs) / 1000)}`;
      if (state.autoStopLoopAtMs && nowMs >= state.autoStopLoopAtMs) {
        stopVideoRecording();
      }
    }

    drawSpectrum();
  }

  function loop(nowMs) {
    renderFrame(nowMs);
    requestAnimationFrame(loop);
  }

  /* -------------------- Canvas Interactions -------------------- */
  function pointToLineDistance(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 < 1e-6) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  function findClosestPlayhead(normX, normY) {
    const w = stageCanvas.width;
    const h = state.dockedDaw ? Math.round(stageCanvas.height * 0.75) : stageCanvas.height;
    const px = normX * w;
    const py = normY * h;
    let best = state.playheads[0];
    let bestDist = Infinity;
    for (const ph of state.playheads) {
      const pts = getPlayheadEndpoints(ph.posX, ph.posY, ph.angle, w, h, ph.shape);
      const d = pointToLineDistance(px, py, pts.x1, pts.y1, pts.x2, pts.y2);
      if (d < bestDist) { bestDist = d; best = ph; }
    }
    return best;
  }

  function movePlayheadFromPointer(ph, clientX, clientY) {
    const rect = stageCanvas.getBoundingClientRect();
    const nx = Math.max(0.02, Math.min(0.98, (clientX - rect.left) / rect.width));
    const maxYFrac = state.dockedDaw ? 0.75 : 1.0;
    const ny = Math.max(0.02, Math.min(0.98, ((clientY - rect.top) / rect.height) / maxYFrac));

    if (ph.shape === 'radar') {
      ph.posX = nx; ph.posY = ny;
    } else if (Math.abs(ph.angle) <= 2) {
      ph.posX = nx;
    } else if (Math.abs(Math.abs(ph.angle) - 90) <= 2) {
      ph.posY = ny;
    } else {
      ph.posX = nx; ph.posY = ny;
    }
    ph.analyzer.reset();
    syncInspectorToSelected();
  }

  stageCanvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const rect = stageCanvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    if (state.studioMode === 'artwork') {
      if (ny >= 0.53) {
        const toggled = artworkEngine.toggleClipAtPoint(nx, ny);
        if (toggled) {
          renderArtworkTrackMixer();
          showToast(`${toggled.label}: ${toggled.muted ? 'Muted' : 'Active'}`);
        }
      } else {
        state.draggingArtworkPlayhead = true;
        stageCanvas.setPointerCapture(e.pointerId);
        artworkEngine.progress = Math.max(0, Math.min(0.999, (nx - 0.018) / 0.964));
      }
      return;
    }

    if (state.studioMode !== 'video') return;

    const target = findClosestPlayhead(nx, ny);
    if (!target) return;
    state.selectedId = target.id;
    state.draggingId = target.id;
    stageCanvas.setPointerCapture(e.pointerId);
    movePlayheadFromPointer(target, e.clientX, e.clientY);
  });

  stageCanvas.addEventListener('pointermove', (e) => {
    if (state.draggingArtworkPlayhead) {
      const rect = stageCanvas.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      artworkEngine.progress = Math.max(0, Math.min(0.999, (nx - 0.018) / 0.964));
      return;
    }
    if (!state.draggingId) return;
    const ph = state.playheads.find((p) => p.id === state.draggingId);
    if (ph) movePlayheadFromPointer(ph, e.clientX, e.clientY);
  });

  stageCanvas.addEventListener('pointerup', () => {
    state.draggingId = null;
    state.draggingArtworkPlayhead = false;
  });
  stageCanvas.addEventListener('pointercancel', () => {
    state.draggingId = null;
    state.draggingArtworkPlayhead = false;
  });

  /* -------------------- Drag & Drop Files -------------------- */
  let dragDepth = 0;
  stageContainer.addEventListener('dragenter', (e) => { e.preventDefault(); dragDepth++; dropOverlay.classList.remove('hidden'); });
  stageContainer.addEventListener('dragover', (e) => e.preventDefault());
  stageContainer.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (dragDepth === 0) dropOverlay.classList.add('hidden'); });
  stageContainer.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.add('hidden');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!file) return;
    if (file.type.startsWith('image/')) loadImageFile(file);
    else if (file.type.startsWith('video/')) { if (state.studioMode !== 'video') setStudioMode('video'); loadVideoFile(file); }
    else showToast('Drop any Video (.mp4/.mov/.webm) or Image (.png/.jpg/.webp).');
  });

  /* -------------------- UI Event Bindings -------------------- */
  bigPlayBtn.addEventListener('click', startPlayback);
  playPauseBtn.addEventListener('click', togglePlayback);
  restartBtn.addEventListener('click', restartPlayback);

  studioModeSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.mode-btn');
    if (btn && btn.dataset.mode) setStudioMode(btn.dataset.mode);
  });

  inspectorTabBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.itab');
    if (btn && btn.dataset.itab) setInspectorTab(btn.dataset.itab);
  });

  zenToggleBtn.addEventListener('click', () => {
    appShell.classList.toggle('zen-mode');
    zenToggleBtn.classList.toggle('active-live', appShell.classList.contains('zen-mode'));
  });

  document.addEventListener('input', (e) => {
    if (e.target && e.target.matches('input[type="range"].fader')) {
      syncFaderFill(e.target);
    }
  });

  sceneSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (btn && btn.dataset.scene) selectDemoScene(btn.dataset.scene, true);
  });

  artworkSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (btn && btn.dataset.art) selectGalleryArtwork(btn.dataset.art);
  });

  chessSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn || !btn.dataset.game) return;
    chessSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
    chessEngine.loadBuiltinGame(btn.dataset.game);
    midiRecorder.start(0);
    midiCountBadge.textContent = '0';
  });

  metroSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn || !btn.dataset.city) return;
    metroSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
    metroEngine.setCity(btn.dataset.city);
    metroCityTag.textContent = btn.dataset.city === 'tbilisi' ? 'Tbilisi' : 'London';
    renderMetroLineMixer();
    midiRecorder.start(0);
    midiCountBadge.textContent = '0';
  });

  aspectSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (btn && btn.dataset.aspect) setAspectRatio(btn.dataset.aspect);
  });

  videoFileInput.addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) loadVideoFile(f); videoFileInput.value = ''; });
  webcamBtn.addEventListener('click', toggleWebcam);
  phoneCamBtn.addEventListener('click', openPhoneModal);
  closePhoneModalBtn.addEventListener('click', closePhoneModal);
  phoneModal.addEventListener('click', (e) => { if (e.target === phoneModal) closePhoneModal(); });
  phoneIfaceSelect.addEventListener('change', renderSelectedPhoneInterface);
  useRearCamBtn.addEventListener('click', () => startCameraByFacing('environment'));
  useFrontCamBtn.addEventListener('click', () => startCameraByFacing('user'));
  useSelectedCamBtn.addEventListener('click', () => startCameraByDeviceId(cameraDeviceSelect.value));
  youtubeBtn.addEventListener('click', () => {
    if (window.playheadDesktop && window.playheadDesktop.isElectron) {
      ytHelperTip.textContent = 'Desktop Studio mode: paste any YouTube URL and click Load — it automatically opens & streams the video into Playhead Cycles with zero extra pickers.';
    }
    youtubeModal.classList.remove('hidden');
    ytUrlInput.focus();
  });
  closeYoutubeModalBtn.addEventListener('click', () => youtubeModal.classList.add('hidden'));
  youtubeModal.addEventListener('click', (e) => { if (e.target === youtubeModal) youtubeModal.classList.add('hidden'); });
  ytUrlInput.addEventListener('input', updateYouTubePreview);
  ytUrlInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') startYouTubeCaptureFromUrl(); });
  ytQuickPicks.addEventListener('click', (e) => {
    const b = e.target.closest('.btn-mini');
    if (!b || !b.dataset.yt) return;
    ytUrlInput.value = b.dataset.yt;
    updateYouTubePreview();
  });
  ytStartCaptureBtn.addEventListener('click', startYouTubeCaptureFromUrl);
  ytCaptureAnyTabBtn.addEventListener('click', captureAnyOpenTab);
  imageFileInput.addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) loadImageFile(f); imageFileInput.value = ''; });

  recordVideoBtn.addEventListener('click', () => { if (state.isRecordingVideo) stopVideoRecording(); else startVideoRecording(false); });
  recordLoopBtn.addEventListener('click', () => { if (state.isRecordingVideo) stopVideoRecording(); else startVideoRecording(true); });

  exportWavBtn.addEventListener('click', () => {
    if (!billing.canExportWav()) {
      openUpgradeModal('Lossless 16-bit Stereo WAV recording is included in Studio Pro.');
      return;
    }
    if (!state.isRecordingWav) {
      if (!state.isPlaying) startPlayback();
      audio.startWavRecording();
      state.isRecordingWav = true;
      exportWavBtn.classList.add('recording-wav');
      wavBtnLabel.textContent = 'Save WAV';
      showToast('Recording lossless 16-bit Stereo WAV — click Save WAV to download!');
    } else {
      const blob = audio.stopWavRecording();
      state.isRecordingWav = false;
      exportWavBtn.classList.remove('recording-wav');
      wavBtnLabel.textContent = 'WAV';
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `playhead-${state.studioMode}-${Date.now()}.wav`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast('Saved lossless Stereo WAV audio track!');
      } else {
        showToast('No audio captured yet.');
      }
    }
  });

  exportMidiBtn.addEventListener('click', () => {
    if (!billing.canExportMidi()) {
      openUpgradeModal('Multi-track Standard MIDI (.mid) export for Ableton, Logic & FL Studio is included in Studio Pro.');
      return;
    }
    exportMidiFile();
  });

  if (planBtn) planBtn.addEventListener('click', () => openUpgradeModal());
  if (closeUpgradeModalBtn) closeUpgradeModalBtn.addEventListener('click', closeUpgradeModal);
  if (upgradeModal) upgradeModal.addEventListener('click', (e) => { if (e.target === upgradeModal) closeUpgradeModal(); });

  if (upgradeTiers) {
    upgradeTiers.addEventListener('click', (e) => {
      const b = e.target.closest('.tier-opt');
      if (!b || !b.dataset.plan) return;
      selectedUpgradePlan = b.dataset.plan;
      upgradeTiers.querySelectorAll('.tier-opt').forEach((x) => x.classList.toggle('active', x === b));
    });
  }

  if (upgradeCheckoutBtn) {
    upgradeCheckoutBtn.addEventListener('click', () => {
      const url = billing.getCheckoutUrl(selectedUpgradePlan);
      if (url) {
        window.open(url, '_blank', 'noopener');
      } else {
        if (licenseStatusMsg) {
          licenseStatusMsg.className = 'license-msg';
          licenseStatusMsg.textContent = 'Store checkout links not set yet — enter "PLAYHEAD-PRO-DEMO" below to preview Pro right now!';
        }
        if (licenseKeyInput) licenseKeyInput.focus();
      }
    });
  }

  if (activateLicenseBtn && licenseKeyInput) {
    const runActivate = async () => {
      activateLicenseBtn.disabled = true;
      const res = await billing.activateLicenseKey(licenseKeyInput.value);
      activateLicenseBtn.disabled = false;
      if (licenseStatusMsg) {
        licenseStatusMsg.className = 'license-msg ' + (res.ok ? 'ok' : 'err');
        licenseStatusMsg.textContent = res.message;
      }
      if (res.ok) {
        licenseKeyInput.value = '';
        syncPlanUI();
        showToast('★ Studio Pro unlocked!');
      }
    };
    activateLicenseBtn.addEventListener('click', runActivate);
    licenseKeyInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') runActivate(); });
  }

  if (deactivateLicenseBtn) {
    deactivateLicenseBtn.addEventListener('click', () => {
      billing.deactivateLicense();
      syncPlanUI();
      showToast('Switched back to Free plan.');
    });
  }

  billing.onChange(syncPlanUI);

  helpBtn.addEventListener('click', () => shortcutsModal.classList.toggle('hidden'));
  closeShortcutsBtn.addEventListener('click', () => shortcutsModal.classList.add('hidden'));
  shortcutsModal.addEventListener('click', (e) => {
    if (e.target === shortcutsModal) shortcutsModal.classList.add('hidden');
  });

  muteBtn.addEventListener('click', () => {
    audio.init();
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    volIconOn.classList.toggle('hidden', nextMuted);
    volIconOff.classList.toggle('hidden', !nextMuted);
  });

  scrubber.addEventListener('pointerdown', () => { state.scrubbing = true; });
  scrubber.addEventListener('input', () => {
    const dur = getDuration();
    if (!dur) return;
    const target = (parseFloat(scrubber.value) / 1000) * dur;
    if (state.studioMode === 'artwork') artworkEngine.progress = Math.max(0, Math.min(0.999, target / dur));
    else if (state.studioMode === 'chess') chessEngine.seek(target);
    else if (state.studioMode === 'metro') metroEngine.elapsedSec = target;
    else if (state.sourceType === 'demo') demoManager.time = target;
    else if (state.sourceType === 'video') sourceVideo.currentTime = target;
    state.playheads.forEach((ph) => ph.analyzer.reset());
  });
  scrubber.addEventListener('pointerup', () => { state.scrubbing = false; });

  // Composer Styles Browser
  if (composerSearchInput) {
    composerSearchInput.addEventListener('input', () => {
      renderComposerGrid(activeComposerGenre, composerSearchInput.value);
    });
  }

  if (composerRandomBtn) {
    composerRandomBtn.addEventListener('click', () => {
      const pool = getFilteredComposers(activeComposerGenre, activeComposerQuery)
        .filter((c) => billing.isStyleUnlocked(c));
      if (!pool.length) {
        openUpgradeModal('All styles in this filter are Pro — unlock all 40 Signature Styles with Studio Pro.');
        return;
      }
      const others = pool.length > 1 ? pool.filter((c) => c.id !== state.activeComposerId) : pool;
      const pick = others[Math.floor(Math.random() * others.length)];
      if (pick) applyComposerStyle(pick.id);
    });
  }

  if (composerGenrePills) {
    composerGenrePills.addEventListener('click', (e) => {
      const btn = e.target.closest('.genre-pill');
      if (!btn || !btn.dataset.genre) return;
      composerGenrePills.querySelectorAll('.genre-pill').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderComposerGrid(btn.dataset.genre, activeComposerQuery);
    });
  }

  if (composerGrid) {
    composerGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.composer-btn');
      if (btn && btn.dataset.composer) applyComposerStyle(btn.dataset.composer);
    });
  }

  // Video Inspector
  presetGrid.addEventListener('click', (e) => { const b = e.target.closest('.preset-btn'); if (b && b.dataset.preset) applyPreset(b.dataset.preset); });
  addPlayheadBtn.addEventListener('click', () => {
    if (state.playheads.length >= billing.maxPlayheads()) {
      if (!billing.isPro()) {
        openUpgradeModal('Layer up to 4 simultaneous playheads & Radar sweeps with Studio Pro.');
      }
      return;
    }
    const offsetX = [0.70, 0.32, 0.50, 0.84][state.playheads.length] || 0.5;
    const ph = createPlayhead({ posX: offsetX, posY: 0.5 });
    state.playheads.push(ph);
    state.selectedId = ph.id;
    syncInspectorToSelected();
    showToast(`Added ${ph.name} (${VOICES[ph.voice]})!`);
  });
  phMuteBtn.addEventListener('click', () => { const ph = getSelectedPlayhead(); if (!ph) return; ph.muted = !ph.muted; syncInspectorToSelected(); });
  phRemoveBtn.addEventListener('click', () => { if (state.playheads.length <= 1) return; state.playheads = state.playheads.filter((p) => p.id !== state.selectedId); state.selectedId = state.playheads[0].id; syncInspectorToSelected(); });
  orientSelector.addEventListener('click', (e) => {
    const b = e.target.closest('.seg-btn');
    const ph = getSelectedPlayhead();
    if (!b || !ph) return;
    ph.shape = b.dataset.shape || 'line';
    if (ph.shape !== 'radar') {
      ph.angle = parseInt(b.dataset.angle, 10);
    } else {
      ph.posX = 0.5; ph.posY = 0.5;
    }
    ph.analyzer.reset();
    syncInspectorToSelected();
  });

  // Inspire Me (curated harmonious audiovisual recipes)
  const INSPIRE_RECIPES = [
    { name: 'Nordic Waves Radar', scene: 'waves', scale: 'lydian', grade: 'nordic', lines: [{ shape: 'radar', posX: 0.5, posY: 0.5, color: '#00e5ff', voice: 'celesta', mode: 'bright', sens: 0.58 }, { shape: 'line', posX: 0.5, posY: 0.52, angle: 90, color: '#ff2bd6', voice: 'tapeChoir', mode: 'bright', sens: 0.45, cool: 480 }] },
    { name: 'Kyoto Zen Train', scene: 'train', scale: 'hirajoshi', grade: 'kodak', lines: [{ shape: 'line', posX: 0.72, posY: 0.5, angle: 0, color: '#ffb800', voice: 'koto', mode: 'motion', sens: 0.56 }, { shape: 'line', posX: 0.32, posY: 0.5, angle: 0, color: '#ff2bd6', voice: 'harp', mode: 'motion', sens: 0.52 }] },
    { name: 'Volcanic Choir', scene: 'lava', scale: 'minor9', grade: 'natural', lines: [{ shape: 'line', posX: 0.5, posY: 0.48, angle: 90, color: '#ff2bd6', voice: 'tapeChoir', mode: 'motion', sens: 0.52, cool: 420 }, { shape: 'radar', posX: 0.5, posY: 0.5, color: '#ffb800', voice: 'kalimba', mode: 'motion', sens: 0.55 }] },
    { name: 'Noir Night Drive', scene: 'motorway', scale: 'dorian', grade: 'mono', lines: [{ shape: 'line', posX: 0.66, posY: 0.5, angle: 0, color: '#ffffff', voice: 'rhodes', mode: 'bright', sens: 0.62 }, { shape: 'line', posX: 0.34, posY: 0.5, angle: 0, color: '#00e5ff', voice: 'subBass', mode: 'bright', sens: 0.56 }] },
    { name: 'Golden Dusk Flock', scene: 'birds', scale: 'major9', grade: 'kodak', lines: [{ shape: 'line', posX: 0.62, posY: 0.5, angle: 18, color: '#ff2bd6', voice: 'glockenspiel', mode: 'dark', sens: 0.60 }, { shape: 'line', posX: 0.36, posY: 0.5, angle: -18, color: '#58ff7a', voice: 'warmBrass', mode: 'dark', sens: 0.50, cool: 380 }] },
  ];
  let inspireIdx = 0;

  inspireBtn.addEventListener('click', () => {
    clearComposerSelection();
    const rec = INSPIRE_RECIPES[inspireIdx % INSPIRE_RECIPES.length];
    inspireIdx++;
    if (state.sourceType === 'demo') selectDemoScene(rec.scene, false);
    scaleSelect.value = rec.scale;
    audio.setScale(rec.scale);
    state.filmGrade = rec.grade;
    filmGradeSelect.value = rec.grade;
    state.playheads = rec.lines.map((l) => createPlayhead({
      shape: l.shape, posX: l.posX, posY: l.posY, angle: l.angle || 0,
      color: l.color, voice: l.voice, mode: l.mode,
      sensitivity: l.sens, cooldownMs: l.cool || 240, bandCount: 9,
    }));
    state.selectedId = state.playheads[0].id;
    syncInspectorToSelected();
    updateHarmonyLabel();
    showToast(`✦ Inspired: ${rec.name}`);
  });

  // Save / Load / Share / Export Patch Helpers
  const PATCH_KEY = 'playhead_cycles_saved_patch_v1';

  function serializeCurrentPatch() {
    return {
      v: 2,
      scale: audio.scaleKey,
      root: audio.rootSemitone,
      octave: audio.baseOctave,
      bpm: state.bpm,
      quantize: state.quantize,
      reverb: audio.reverbAmount,
      delay: audio.delayAmount,
      tapeAir: audio.tapeAmount,
      drone: audio.droneEnabled,
      drift: audio.harmonicDriftEnabled,
      filmGrade: state.filmGrade,
      galleryTitle: state.galleryTitle,
      dockedDaw: state.dockedDaw,
      scene: demoManager.sceneId,
      artworkVoices: artworkEngine.tracks.map((t) => t.voice),
      playheads: state.playheads.map((p) => ({
        shape: p.shape, posX: p.posX, posY: p.posY, angle: p.angle,
        color: p.color, lineWidth: p.lineWidth, voice: p.voice, octaveOffset: p.octaveOffset,
        mode: p.analyzer.mode, sensitivity: p.analyzer.sensitivity,
        cooldownMs: p.analyzer.cooldownMs, bandCount: p.analyzer.bandCount,
      })),
    };
  }

  function applyPatchData(data) {
    if (!data || typeof data !== 'object') return false;
    if (data.scene && state.sourceType === 'demo') selectDemoScene(data.scene, false);
    if (data.scale) { scaleSelect.value = data.scale; audio.setScale(data.scale); }
    if (data.root != null) { rootSelect.value = String(data.root); audio.setRootSemitone(data.root); }
    if (data.octave != null) { octaveSelect.value = String(data.octave); audio.setBaseOctave(data.octave); }
    if (data.bpm) {
      state.bpm = data.bpm;
      bpmSlider.value = String(data.bpm);
      bpmVal.textContent = `${data.bpm} BPM`;
      audio.setBpm(data.bpm);
    }
    if (data.quantize) { state.quantize = data.quantize; quantizeSelect.value = data.quantize; }
    if (typeof data.reverb === 'number') {
      const rp = Math.round(data.reverb * 100);
      reverbSlider.value = String(rp); reverbVal.textContent = `${rp}%`; audio.setReverb(data.reverb);
    }
    if (typeof data.delay === 'number') {
      const dp = Math.round(data.delay * 100);
      delaySlider.value = String(dp); delayVal.textContent = `${dp}%`; audio.setDelay(data.delay);
    }
    if (typeof data.tapeAir === 'number') {
      const ap = Math.round(data.tapeAir * 100);
      tapeAirSlider.value = String(ap); tapeAirVal.textContent = `${ap}%`; audio.setTapeTexture(data.tapeAir);
    }
    if (typeof data.drone === 'boolean') { droneToggle.checked = data.drone; audio.setDroneEnabled(data.drone); }
    if (typeof data.drift === 'boolean') { driftToggle.checked = data.drift; audio.setHarmonicDrift(data.drift); }
    if (data.filmGrade) { state.filmGrade = data.filmGrade; filmGradeSelect.value = data.filmGrade; }
    if (data.galleryTitle != null) { state.galleryTitle = data.galleryTitle; galleryTitleInput.value = data.galleryTitle; }
    if (data.dockedDaw != null) { state.dockedDaw = data.dockedDaw; dockedDawToggle.checked = data.dockedDaw; }
    if (Array.isArray(data.artworkVoices) && data.artworkVoices.length) {
      artworkEngine.setTrackVoices(data.artworkVoices);
      renderArtworkTrackMixer();
    }
    if (Array.isArray(data.playheads) && data.playheads.length) {
      const capped = data.playheads.slice(0, billing.maxPlayheads());
      state.playheads = capped.map((p) => createPlayhead(p));
      state.selectedId = state.playheads[0].id;
    }
    clearComposerSelection();
    syncInspectorToSelected();
    syncAllFaders();
    updateHarmonyLabel();
    preloadActiveVoices();
    return true;
  }

  async function copyShareLinkForPatch(patchObj, label = 'composition') {
    const url = cloud.encodePatchToUrl(patchObj);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showToast(`Copied shareable link for ${label}!`);
    } catch (_) {
      window.location.hash = url.slice(url.indexOf('#'));
      showToast('Share link added to address bar — copy URL to share!');
    }
  }

  function renderAccountAndPatchesUI() {
    const st = cloud.getStatus();
    if (accountBtn) {
      accountBtn.classList.toggle('active-live', !!st.user);
    }
    if (cloudConfigChip) {
      cloudConfigChip.textContent = st.configured ? (st.ready ? 'Firebase Ready' : 'Connecting…') : 'Local Mode';
    }
    if (cloudSignedOutView) cloudSignedOutView.classList.toggle('hidden', !!st.user);
    if (cloudSignedInView) cloudSignedInView.classList.toggle('hidden', !st.user);
    if (st.user) {
      if (cloudUserName) cloudUserName.textContent = st.user.displayName;
      if (cloudUserEmail) cloudUserEmail.textContent = st.user.email;
    }
    if (patchCountMeta) {
      const limitLabel = billing.isPro() ? 'Unlimited' : `${st.patches.length}/3 Free`;
      patchCountMeta.textContent = `${st.patches.length} saved · ${limitLabel}`;
    }
    if (!patchLibraryList) return;
    patchLibraryList.innerHTML = '';
    if (!st.patches.length) {
      patchLibraryList.innerHTML = '<div class="patch-lib-empty">No saved patches yet — enter a name above and click Save.</div>';
      return;
    }
    st.patches.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'patch-lib-row';
      row.innerHTML = `
        <div class="patch-lib-info">
          <span class="patch-lib-name">${p.name}</span>
          <span class="patch-lib-tag">${p.synced ? 'Cloud' : 'Local'}</span>
        </div>
        <div class="patch-lib-actions">
          <button type="button" class="btn-mini" data-action="load" data-id="${p.id}">Load</button>
          <button type="button" class="btn-mini" data-action="share" data-id="${p.id}">Share</button>
          <button type="button" class="btn-mini danger" data-action="del" data-id="${p.id}" title="Delete">✕</button>
        </div>
      `;
      patchLibraryList.appendChild(row);
    });
  }

  if (sharePatchBtn) {
    sharePatchBtn.addEventListener('click', () => copyShareLinkForPatch(serializeCurrentPatch(), 'current composition'));
  }
  if (copyShareUrlModalBtn) {
    copyShareUrlModalBtn.addEventListener('click', () => copyShareLinkForPatch(serializeCurrentPatch(), 'current composition'));
  }
  if (accountBtn && accountModal) {
    accountBtn.addEventListener('click', () => {
      renderAccountAndPatchesUI();
      accountModal.classList.remove('hidden');
    });
  }
  if (closeAccountModalBtn && accountModal) {
    closeAccountModalBtn.addEventListener('click', () => accountModal.classList.add('hidden'));
    accountModal.addEventListener('click', (e) => { if (e.target === accountModal) accountModal.classList.add('hidden'); });
  }

  if (saveNamedPatchBtn) {
    saveNamedPatchBtn.addEventListener('click', async () => {
      const existing = cloud.getStatus().patches.length;
      if (!billing.isPro() && existing >= 3) {
        if (accountModal) accountModal.classList.add('hidden');
        openUpgradeModal('Save unlimited compositions & Cloud patches with Studio Pro.');
        return;
      }
      const name = (patchNameInput && patchNameInput.value.trim()) || `Cycle ${existing + 1}`;
      await cloud.saveNamedPatch(name, serializeCurrentPatch());
      if (patchNameInput) patchNameInput.value = '';
      renderAccountAndPatchesUI();
      showToast(`Saved "${name}"!`);
    });
  }

  if (patchLibraryList) {
    patchLibraryList.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const item = cloud.getPatchById(btn.dataset.id);
      if (!item) return;
      if (btn.dataset.action === 'load') {
        applyPatchData(item.data);
        if (accountModal) accountModal.classList.add('hidden');
        showToast(`Loaded "${item.name}"!`);
      } else if (btn.dataset.action === 'share') {
        copyShareLinkForPatch(item.data, `"${item.name}"`);
      } else if (btn.dataset.action === 'del') {
        await cloud.deletePatch(item.id);
        renderAccountAndPatchesUI();
      }
    });
  }

  if (exportPatchJsonBtn) {
    exportPatchJsonBtn.addEventListener('click', () => {
      if (!billing.isPro()) {
        if (accountModal) accountModal.classList.add('hidden');
        openUpgradeModal('Exporting .playhead.json preset packs is included in Studio Pro.');
        return;
      }
      const payload = serializeCurrentPatch();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `playhead-patch-${Date.now()}.playhead.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('Exported .playhead.json preset file!');
    });
  }

  if (importPatchJsonInput) {
    importPatchJsonInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (applyPatchData(data)) {
          if (accountModal) accountModal.classList.add('hidden');
          showToast(`Imported preset "${file.name}"!`);
        } else {
          showToast('Invalid preset JSON file.');
        }
      } catch (_) {
        showToast('Could not read preset JSON file.');
      }
      importPatchJsonInput.value = '';
    });
  }

  if (googleSignInBtn) {
    googleSignInBtn.addEventListener('click', async () => {
      const res = await cloud.signInWithGoogle();
      if (cloudAuthMsg) {
        cloudAuthMsg.className = 'license-msg ' + (res.ok ? 'ok' : 'err');
        cloudAuthMsg.textContent = res.message;
      }
      if (res.ok) renderAccountAndPatchesUI();
    });
  }

  if (emailSignInBtn) {
    emailSignInBtn.addEventListener('click', async () => {
      const email = authEmailInput ? authEmailInput.value.trim() : '';
      const pass = authPasswordInput ? authPasswordInput.value : '';
      if (!email || !pass) {
        if (cloudAuthMsg) { cloudAuthMsg.className = 'license-msg err'; cloudAuthMsg.textContent = 'Enter email and password.'; }
        return;
      }
      const res = await cloud.signInWithEmail(email, pass, false);
      if (cloudAuthMsg) {
        cloudAuthMsg.className = 'license-msg ' + (res.ok ? 'ok' : 'err');
        cloudAuthMsg.textContent = res.message;
      }
      if (res.ok) renderAccountAndPatchesUI();
    });
  }

  if (cloudSignOutBtn) {
    cloudSignOutBtn.addEventListener('click', async () => {
      await cloud.signOut();
      renderAccountAndPatchesUI();
      showToast('Signed out of Cloud account.');
    });
  }

  cloud.onChange(renderAccountAndPatchesUI);

  savePatchBtn.addEventListener('click', () => {
    try {
      localStorage.setItem(PATCH_KEY, JSON.stringify(serializeCurrentPatch()));
      showToast('Studio patch saved to browser storage!');
    } catch (_) {
      showToast('Could not save patch.');
    }
  });

  loadPatchBtn.addEventListener('click', () => {
    try {
      const raw = localStorage.getItem(PATCH_KEY);
      if (!raw) { showToast('No saved patch yet — click Save Patch first.'); return; }
      applyPatchData(JSON.parse(raw));
      showToast('Restored saved studio patch!');
    } catch (_) {
      showToast('Could not load saved patch.');
    }
  });
  phPosXSlider.addEventListener('input', () => { const ph = getSelectedPlayhead(); if (!ph) return; const v = parseFloat(phPosXSlider.value); ph.posX = v / 100; phPosXVal.textContent = `${Math.round(v)}%`; ph.analyzer.reset(); });
  phPosYSlider.addEventListener('input', () => { const ph = getSelectedPlayhead(); if (!ph) return; const v = parseFloat(phPosYSlider.value); ph.posY = v / 100; phPosYVal.textContent = `${Math.round(v)}%`; ph.analyzer.reset(); });
  phAngleSlider.addEventListener('input', () => { const ph = getSelectedPlayhead(); if (!ph) return; ph.angle = parseInt(phAngleSlider.value, 10); phAngleVal.textContent = `${ph.angle}°`; ph.analyzer.reset(); syncInspectorToSelected(); });
  async function previewVoice(voiceName) {
    audio.init();
    audio.setBpm(state.bpm);
    await audio.ensureVoiceLoaded(voiceName);
    const scale = SCALES[audio.scaleKey] || SCALES.major9;
    const ivs = scale.intervals || [0, 4, 7];
    const base = audio.getRootMidi(0);
    const n1 = base + (ivs[0] || 0);
    const n2 = base + (ivs[Math.min(2, ivs.length - 1)] || 4);
    const n3 = base + (ivs[Math.min(3, ivs.length - 1)] || 7);
    audio.triggerNote(n1, 0.68, -0.18, voiceName, 0);
    audio.triggerNote(n2, 0.62, 0.04, voiceName, 0.095);
    audio.triggerNote(n3, 0.66, 0.20, voiceName, 0.19);
  }

  phVoiceSelect.addEventListener('change', () => {
    const ph = getSelectedPlayhead();
    if (!ph) return;
    ph.voice = phVoiceSelect.value;
    if (ph.voice === 'customSample' && !audio.hasCustomSample()) {
      showToast('Load a .wav/.mp3 audio sample in Sound & FX tab first.');
    } else {
      previewVoice(ph.voice);
    }
  });
  phOctaveSelect.addEventListener('change', () => { const ph = getSelectedPlayhead(); if (ph) ph.octaveOffset = parseInt(phOctaveSelect.value, 10); });
  phModeSelect.addEventListener('change', () => { const ph = getSelectedPlayhead(); if (ph) ph.analyzer.setMode(phModeSelect.value); });
  phColorSwatches.addEventListener('click', (e) => { const b = e.target.closest('.swatch'); const ph = getSelectedPlayhead(); if (!b || !ph) return; ph.color = b.dataset.color; syncInspectorToSelected(); });
  phSensitivitySlider.addEventListener('input', () => { const ph = getSelectedPlayhead(); if (!ph) return; const v = parseInt(phSensitivitySlider.value, 10); phSensitivityVal.textContent = `${v}%`; ph.analyzer.setSensitivity(v / 100); });
  phCooldownSlider.addEventListener('input', () => { const ph = getSelectedPlayhead(); if (!ph) return; const v = parseInt(phCooldownSlider.value, 10); phCooldownVal.textContent = `${v} ms`; ph.analyzer.setCooldownMs(v); });
  phBandsSlider.addEventListener('input', () => { const ph = getSelectedPlayhead(); if (!ph) return; const v = parseInt(phBandsSlider.value, 10); phBandsVal.textContent = String(v); ph.analyzer.setBandCount(v); });
  phWidthSlider.addEventListener('input', () => { const ph = getSelectedPlayhead(); if (!ph) return; const v = parseInt(phWidthSlider.value, 10); phWidthVal.textContent = `${v} px`; ph.lineWidth = v; });
  dockedDawToggle.addEventListener('change', () => { state.dockedDaw = dockedDawToggle.checked; state.dockedNotes = []; });

  // Artwork Inspector
  artDurationSlider.addEventListener('input', () => { const v = parseInt(artDurationSlider.value, 10); artDurationVal.textContent = `${v} s`; artworkEngine.setDuration(v); });
  artDensitySlider.addEventListener('input', () => { const v = parseInt(artDensitySlider.value, 10); artDensityVal.textContent = `${v}%`; artworkEngine.setDensity(v / 100); });
  clipThemeSelector.addEventListener('click', (e) => { const b = e.target.closest('.seg-btn'); if (!b || !b.dataset.theme) return; clipThemeSelector.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === b)); artworkEngine.setClipTheme(b.dataset.theme); renderArtworkTrackMixer(); });
  artEnsembleSelector.addEventListener('click', (e) => {
    const b = e.target.closest('.seg-btn');
    if (!b || !b.dataset.ens) return;
    artEnsembleSelector.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === b));
    artworkEngine.setEnsemble(b.dataset.ens);
    renderArtworkTrackMixer();
    const sampleVoice = b.dataset.ens === 'ethereal' ? 'celesta' : (b.dataset.ens === 'koto' ? 'koto' : 'feltPiano');
    previewVoice(sampleVoice);
  });

  // Chess Inspector
  chessSpeedSlider.addEventListener('input', () => { const v = parseFloat(chessSpeedSlider.value); chessSpeedVal.textContent = `${v.toFixed(1)}x`; chessEngine.setSpeed(v); });
  chessWhiteVoice.addEventListener('change', () => {
    chessEngine.setVoices(chessWhiteVoice.value, null);
    previewVoice(chessWhiteVoice.value);
  });
  chessBlackVoice.addEventListener('change', () => {
    chessEngine.setVoices(null, chessBlackVoice.value);
    previewVoice(chessBlackVoice.value);
  });
  loadPgnBtn.addEventListener('click', () => {
    const raw = pgnInput.value.trim();
    if (!raw) { showToast('Paste a Chess.com or Lichess PGN first.'); return; }
    if (chessEngine.loadCustomPgn(raw)) {
      chessSelector.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
      midiRecorder.start(0);
      midiCountBadge.textContent = '0';
      showToast(`Loaded custom PGN (${chessEngine.moves.length} moves)!`);
      startPlayback();
    } else {
      showToast('Could not parse moves from PGN — check algebraic notation (e.g. 1. e4 e5 2. Nf3).');
    }
  });

  // Metro Inspector
  metroSpeedSlider.addEventListener('input', () => { const v = parseInt(metroSpeedSlider.value, 10); metroSpeedVal.textContent = `${v}x`; metroEngine.setSpeed(v); });

  // Global Harmony, Quantize, WebMIDI & Mastering
  scaleSelect.addEventListener('change', () => { audio.setScale(scaleSelect.value); updateHarmonyLabel(); });
  rootSelect.addEventListener('change', () => { audio.setRootSemitone(parseInt(rootSelect.value, 10)); updateHarmonyLabel(); });
  octaveSelect.addEventListener('change', () => audio.setBaseOctave(parseInt(octaveSelect.value, 10)));
  quantizeSelect.addEventListener('change', () => { state.quantize = quantizeSelect.value; });
  bpmSlider.addEventListener('input', () => { state.bpm = parseInt(bpmSlider.value, 10); bpmVal.textContent = `${state.bpm} BPM`; audio.setBpm(state.bpm); });

  // Tap Tempo
  const tapTimes = [];
  tapTempoBtn.addEventListener('click', () => {
    const now = performance.now();
    if (tapTimes.length && now - tapTimes[tapTimes.length - 1] > 2200) tapTimes.length = 0;
    tapTimes.push(now);
    if (tapTimes.length > 5) tapTimes.shift();
    if (tapTimes.length >= 2) {
      let sum = 0;
      for (let i = 1; i < tapTimes.length; i++) sum += tapTimes[i] - tapTimes[i - 1];
      const avgMs = sum / (tapTimes.length - 1);
      const bpm = Math.max(65, Math.min(155, Math.round(60000 / avgMs)));
      state.bpm = bpm;
      bpmSlider.value = String(bpm);
      bpmVal.textContent = `${bpm} BPM`;
      audio.setBpm(bpm);
      syncFaderFill(bpmSlider);
    }
  });

  reverbSlider.addEventListener('input', () => { const v = parseInt(reverbSlider.value, 10); reverbVal.textContent = `${v}%`; audio.setReverb(v / 100); });
  delaySlider.addEventListener('input', () => { const v = parseInt(delaySlider.value, 10); delayVal.textContent = `${v}%`; audio.setDelay(v / 100); });
  volumeSlider.addEventListener('input', () => { const v = parseInt(volumeSlider.value, 10); volumeVal.textContent = `${v}%`; audio.setMasterVolume(v / 100); });
  videoAudioSlider.addEventListener('input', () => { const v = parseInt(videoAudioSlider.value, 10); videoAudioVal.textContent = `${v}%`; audio.setVideoAudioMix(v / 100); });
  tapeAirSlider.addEventListener('input', () => { const v = parseInt(tapeAirSlider.value, 10); tapeAirVal.textContent = `${v}%`; audio.setTapeTexture(v / 100); });
  if (toneBrightnessSlider) {
    toneBrightnessSlider.addEventListener('input', () => {
      const v = parseInt(toneBrightnessSlider.value, 10);
      if (toneBrightnessVal) toneBrightnessVal.textContent = `${v}%`;
      audio.setToneBrightness(v / 100);
    });
  }
  if (voicingSelector) {
    voicingSelector.addEventListener('click', (e) => {
      const b = e.target.closest('.seg-btn');
      if (!b || !b.dataset.voicing) return;
      state.voicingMax = parseInt(b.dataset.voicing, 10) || 3;
      voicingSelector.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === b));
    });
  }

  // Synced EN / ქარ Language Switcher for Studio Core Chrome
  const STUDIO_I18N = {
    en: {
      toggle: 'ქარ',
      compose: 'Compose',
      sound: 'Sound & FX',
      start: 'Start Studio',
      play: 'Play',
      pause: 'Pause',
      record: 'Record',
      stop: 'Stop',
      loop: '1x Loop',
      keys: 'Keys',
      upgrade: 'Upgrade Pro',
      stylesTitle: 'Composer Styles',
      shuffle: 'Shuffle',
      searchPh: 'Search style, genre or instrument…',
    },
    ka: {
      toggle: 'EN',
      compose: 'კომპოზიცია',
      sound: 'ხმა და FX',
      start: 'სტუდიის დაწყება',
      play: 'დაკვრა',
      pause: 'პაუზა',
      record: 'ჩაწერა',
      stop: 'გაჩერება',
      loop: '1x ციკლი',
      keys: 'კლავიშები',
      upgrade: 'Pro ვერსია',
      stylesTitle: 'მუსიკალური სტილები',
      shuffle: 'შემთხვევითი',
      searchPh: 'ძებნა სტილით, ჟანრით ან ინსტრუმენტით…',
    },
  };

  let studioLang = 'en';
  try {
    const saved = localStorage.getItem('playhead_lang');
    if (saved === 'ka' || saved === 'en') studioLang = saved;
  } catch (_) {}

  function applyStudioLang(next) {
    studioLang = next;
    try { localStorage.setItem('playhead_lang', studioLang); } catch (_) {}
    const d = STUDIO_I18N[studioLang];
    if (studioLangBtn) studioLangBtn.textContent = d.toggle;
    const tabC = inspectorTabBar.querySelector('[data-itab="compose"]');
    const tabS = inspectorTabBar.querySelector('[data-itab="sound"]');
    if (tabC) tabC.textContent = d.compose;
    if (tabS) tabS.textContent = d.sound;
    const bigSpan = bigPlayBtn ? bigPlayBtn.querySelector('span') : null;
    if (bigSpan) bigSpan.textContent = d.start;
    if (playPauseLabel) playPauseLabel.textContent = state.isPlaying ? d.pause : d.play;
    if (recordBtnLabel) recordBtnLabel.textContent = state.isRecordingVideo ? d.stop : d.record;
    const loopSpan = recordLoopBtn ? recordLoopBtn.querySelector('span') : null;
    if (loopSpan) loopSpan.textContent = d.loop;
    const keysSpan = liveKeysToggleBtn ? liveKeysToggleBtn.querySelector('span') : null;
    if (keysSpan) keysSpan.textContent = d.keys;
    if (planBtnLabel && !billing.isPro()) planBtnLabel.textContent = d.upgrade;
    const styleH2 = composerCard ? composerCard.querySelector('.card-header h2') : null;
    if (styleH2) styleH2.textContent = d.stylesTitle;
    if (composerRandomBtn) composerRandomBtn.textContent = d.shuffle;
    if (composerSearchInput) composerSearchInput.placeholder = d.searchPh;
  }

  if (studioLangBtn) {
    studioLangBtn.addEventListener('click', () => applyStudioLang(studioLang === 'en' ? 'ka' : 'en'));
    if (studioLang === 'ka') applyStudioLang('ka');
  }
  filmGradeSelect.addEventListener('change', () => { state.filmGrade = filmGradeSelect.value; });
  galleryTitleInput.addEventListener('input', () => { state.galleryTitle = galleryTitleInput.value; });

  sampleFileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      await audio.loadCustomSample(file);
      sampleStatus.textContent = file.name;
      const ph = getSelectedPlayhead();
      if (ph) { ph.voice = 'customSample'; syncInspectorToSelected(); }
      showToast(`Loaded sample "${file.name}"!`);
    } catch (err) {
      showToast('Could not decode audio: ' + err.message);
    }
    sampleFileInput.value = '';
  });

  connectWebMidiBtn.addEventListener('click', async () => {
    if (!billing.canUseWebMidi()) {
      openUpgradeModal('Real-time Live WebMIDI Out to Ableton, Logic & hardware synths is included in Studio Pro.');
      return;
    }
    const res = await webMidi.connect();
    if (!res.ok) { showToast(res.reason); return; }
    webMidiPortSelect.innerHTML = '';
    if (!res.outputs.length) {
      webMidiPortSelect.innerHTML = '<option value="">No MIDI outputs found</option>';
      webMidiPortSelect.disabled = true;
      showToast('WebMIDI ready — start loopMIDI or connect a MIDI device to stream live!');
      return;
    }
    const offOpt = document.createElement('option');
    offOpt.value = ''; offOpt.textContent = 'Off';
    webMidiPortSelect.appendChild(offOpt);
    res.outputs.forEach((out) => {
      const opt = document.createElement('option');
      opt.value = out.id; opt.textContent = out.name || out.id;
      webMidiPortSelect.appendChild(opt);
    });
    webMidiPortSelect.disabled = false;
    webMidiPortSelect.value = res.outputs[0].id;
    webMidi.selectOutputById(res.outputs[0].id);
    connectWebMidiBtn.classList.add('active-live');
    showToast(`Streaming live MIDI to "${res.outputs[0].name}"!`);
  });

  webMidiPortSelect.addEventListener('change', () => {
    webMidi.selectOutputById(webMidiPortSelect.value);
    connectWebMidiBtn.classList.toggle('active-live', webMidi.enabled);
  });

  droneToggle.addEventListener('change', () => audio.setDroneEnabled(droneToggle.checked));
  driftToggle.addEventListener('change', () => { audio.setHarmonicDrift(driftToggle.checked); updateHarmonyLabel(); });
  hudToggle.addEventListener('change', () => { state.showHud = hudToggle.checked; });
  beamPulseToggle.addEventListener('change', () => { state.beamPulse = beamPulseToggle.checked; });
  cleanRecordToggle.addEventListener('change', () => { state.cleanWhenRecording = cleanRecordToggle.checked; });

  if (closeExportDoneBtn && exportDoneModal) {
    closeExportDoneBtn.addEventListener('click', () => exportDoneModal.classList.add('hidden'));
    exportDoneModal.addEventListener('click', (e) => { if (e.target === exportDoneModal) exportDoneModal.classList.add('hidden'); });
  }
  if (exportShareLinkBtn) {
    exportShareLinkBtn.addEventListener('click', () => copyShareLinkForPatch(serializeCurrentPatch(), 'your reel'));
  }
  if (exportCopyCaptionBtn) {
    exportCopyCaptionBtn.addEventListener('click', async () => {
      const cap = `Composed live from motion with Playhead Cycles Studio 🎹✨ Try it free: https://beatchild.github.io/playhead-cycles-studio/`;
      try {
        await navigator.clipboard.writeText(cap);
        showToast('Copied social caption to clipboard!');
      } catch (_) {
        showToast('Caption ready to share!');
      }
    });
  }
  if (exportUpgradeBtn) {
    exportUpgradeBtn.addEventListener('click', () => {
      if (exportDoneModal) exportDoneModal.classList.add('hidden');
      openUpgradeModal('Remove export watermarks & unlock 40 styles, WAV, and DAW MIDI.');
    });
  }

  if (liveKeysToggleBtn && liveKeysDock) {
    liveKeysToggleBtn.addEventListener('click', () => {
      const open = liveKeysDock.classList.toggle('hidden') === false;
      liveKeysToggleBtn.classList.toggle('active-live', open);
      if (open) renderLiveKeysDock();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      shortcutsModal.classList.add('hidden');
      youtubeModal.classList.add('hidden');
      if (accountModal) accountModal.classList.add('hidden');
      if (exportDoneModal) exportDoneModal.classList.add('hidden');
      closeUpgradeModal();
      closePhoneModal();
      return;
    }
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (e.repeat) return;

    // Live Musical Typing (A S D F G H J K) — improvise over any mode & record straight to MP4/WAV/MIDI!
    const keyIdx = LIVE_KEY_LETTERS.indexOf(e.key.toUpperCase());
    if (keyIdx !== -1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      triggerLiveKeyIndex(keyIdx);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlayback();
    } else if (e.key === 'm' || e.key === 'M') {
      muteBtn.click();
    } else if (e.key === 'z' || e.key === 'Z') {
      zenToggleBtn.click();
    } else if (e.key === 'r' || e.key === 'R') {
      recordVideoBtn.click();
    } else if (e.key === '?') {
      shortcutsModal.classList.toggle('hidden');
    } else if (e.key === '1') {
      setStudioMode('video');
    } else if (e.key === '2') {
      setStudioMode('artwork');
    } else if (e.key === '3') {
      setStudioMode('chess');
    } else if (e.key === '4') {
      setStudioMode('metro');
    }
  });

  // Boot
  syncPlanUI();
  renderAccountAndPatchesUI();
  renderComposerGrid('all');
  applyPreset('classic');
  setAspectRatio('16:9');
  syncAllFaders();
  function handleLocationHash() {
    if (window.location.hash && window.location.hash.startsWith('#patch=')) {
      const shared = cloud.decodePatchFromHash(window.location.hash);
      if (shared && applyPatchData(shared)) {
        showToast('Loaded shared Playhead Cycles composition!');
      }
    } else if (window.location.hash && window.location.hash.startsWith('#mode=')) {
      const m = window.location.hash.slice('#mode='.length);
      if (['video', 'artwork', 'chess', 'metro'].includes(m)) {
        setStudioMode(m);
      }
    } else if (window.location.hash && window.location.hash.startsWith('#upgrade')) {
      const planHint = window.location.hash.split('-')[1] || null;
      openUpgradeModal('', planHint);
    }
  }
  window.addEventListener('hashchange', handleLocationHash);
  handleLocationHash();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  requestAnimationFrame(loop);
})();
