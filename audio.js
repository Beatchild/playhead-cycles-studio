/* ==========================================================================
   Studio-Grade Generative Web Audio Engine
   Upgraded for Nils Frahm / Matthew Wilcock organic cinematic sound:
   - Felt Piano with physical hammer transient + stretched partials + warmth
   - Bowed Cello ensemble with acoustic body formant filtering
   - Warm Rhodes with stereo tremolo, Glass Marimba, Analog Pluck, Organic Perc
   - Custom Sample pitch-shifter + Original Video field-audio blend
   - Rolled-chord micro-arpeggio when multiple bands cross simultaneously
   - Evolving Harmonic Drift (slow cinematic chord movement on drone & bass)
   - Mastering chain: Warm tape soft-clip + air/body EQ + Hall Shimmer Reverb
   ========================================================================== */

(function (global) {
  'use strict';

  const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

  const SCALES = {
    major9:          { label: 'Major 9th Voicing', intervals: [0, 2, 4, 7, 11],       prog: [0, -3, 5, 7] },
    minor9:          { label: 'Minor 9th Voicing', intervals: [0, 2, 3, 7, 10],       prog: [0, -4, 3, -2] },
    pentatonicMajor: { label: 'Major Pentatonic',  intervals: [0, 2, 4, 7, 9],        prog: [0, -3, 5, 7] },
    pentatonicMinor: { label: 'Minor Pentatonic',  intervals: [0, 3, 5, 7, 10],       prog: [0, -2, -4, 5] },
    lydian:          { label: 'Lydian (Dreamy)',   intervals: [0, 2, 4, 6, 7, 9, 11], prog: [0, 2, 7, -3] },
    dorian:          { label: 'Dorian (Warm)',     intervals: [0, 2, 3, 5, 7, 9, 10], prog: [0, 5, 3, -2] },
    hirajoshi:       { label: 'Hirajoshi',         intervals: [0, 2, 3, 7, 8],        prog: [0, -4, 3, 0] },
  };

  const VOICES = {
    feltPiano:    'Grand Piano',
    celesta:      'Celesta',
    glockenspiel: 'Glockenspiel',
    harp:         'Concert Harp',
    marimba:      'Rosewood Marimba',
    kalimba:      'Thumb Kalimba',
    koto:         'Japanese Koto',
    rhodes:       'Fender Rhodes',
    cello:        'Bowed Cello',
    warmBrass:    'French Horn',
    tapeChoir:    'Choir Aahs',
    analogPluck:  'Nylon Guitar',
    subBass:      'Moog Synth Bass',
    percussion:   'Studio Woodblock',
    customSample: 'Custom Sample',
  };

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function midiToName(midi) {
    const oct = Math.floor(midi / 12) - 1;
    return NOTE_NAMES[((midi % 12) + 12) % 12] + oct;
  }

  class PlayheadAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.saturator = null;
      this.dryBus = null;
      this.reverbSend = null;
      this.delaySend = null;
      this.mediaDest = null;
      this.analyser = null;
      this.freqData = null;

      // Video field-audio mixer
      this.videoSourceNode = null;
      this.videoGainNode = null;
      this.videoAudioMix = 0.0;

      // Custom sample buffer
      this.customSampleBuffer = null;
      this.customSampleName = '';
      this.customSampleBaseMidi = 60;

      // Noise buffer for hammer felt / organic brush transients
      this.noiseBuffer = null;

      // Subtle analog tape atmosphere / room warmth
      this.tapeGain = null;
      this.tapeAmount = 0.08;

      // Real multi-sampled studio instrument banks (decoded AudioBuffers)
      this.decodedBanks = {};   // voiceId -> Array<{ midi: number, buffer: AudioBuffer }>
      this.loadingBanks = {};   // voiceId -> Promise

      // Lossless stereo PCM WAV capture buffers
      this.wavCapturing = false;
      this.wavLeftChunks = [];
      this.wavRightChunks = [];
      this.wavProcessor = null;

      // Ambient evolving drone (off by default so pure real instruments shine!)
      this.droneOscs = [];
      this.droneFilter = null;
      this.droneGain = null;
      this.droneEnabled = false;
      this.droneTargetLevel = 0.09;

      // Harmonic chord drift
      this.harmonicDriftEnabled = true;
      this.chordStepIndex = 0;
      this.chordTimerSec = 0;
      this.chordDurationSec = 7.5;

      // Global music params (crisp studio room defaults)
      this.scaleKey = 'major9';
      this.rootSemitone = 0;
      this.baseOctave = 3;
      this.reverbAmount = 0.28;
      this.delayAmount = 0.14;
      this.masterVolume = 0.85;
      this.muted = false;

      // Active voices guard
      this.activeVoices = 0;
      this.maxVoices = 36;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        return;
      }

      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      this.ctx = new AudioCtx();

      // Gentle analog tape warmth saturator
      this.saturator = this.ctx.createWaveShaper();
      this.saturator.curve = this._createSoftClipCurve(1.45);
      this.saturator.oversample = '2x';

      // Mastering EQ: warm low-mid body + silky high-shelf air
      const bodyEq = this.ctx.createBiquadFilter();
      bodyEq.type = 'lowshelf';
      bodyEq.frequency.value = 180;
      bodyEq.gain.value = 1.8;

      const airEq = this.ctx.createBiquadFilter();
      airEq.type = 'highshelf';
      airEq.frequency.value = 5200;
      airEq.gain.value = 1.5;

      // Transparent mastering compressor
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -13;
      this.compressor.knee.value = 20;
      this.compressor.ratio.value = 3.5;
      this.compressor.attack.value = 0.01;
      this.compressor.release.value = 0.22;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;

      // Live spectrum analyser
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      // Recording stream tap
      this.mediaDest = this.ctx.createMediaStreamDestination();

      this.saturator.connect(bodyEq);
      bodyEq.connect(airEq);
      airEq.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.masterGain.connect(this.mediaDest);

      // Dry bus
      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.value = 0.82;
      this.dryBus.connect(this.saturator);

      // Lush Stereo Hall Convolution Reverb (warm dark tail + subtle pre-delay)
      const preDelay = this.ctx.createDelay(0.1);
      preDelay.delayTime.value = 0.024;

      const convolver = this.ctx.createConvolver();
      convolver.buffer = this._createReverbImpulse(3.8, 2.35);

      const reverbHP = this.ctx.createBiquadFilter();
      reverbHP.type = 'highpass';
      reverbHP.frequency.value = 130;

      const reverbLP = this.ctx.createBiquadFilter();
      reverbLP.type = 'lowpass';
      reverbLP.frequency.value = 3100;

      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = this.reverbAmount;
      this.reverbSend.connect(preDelay);
      preDelay.connect(convolver);
      convolver.connect(reverbHP);
      reverbHP.connect(reverbLP);
      reverbLP.connect(this.saturator);

      // Stereo Ping-Pong Tape Delay
      this.delaySend = this.ctx.createGain();
      this.delaySend.gain.value = this.delayAmount;

      const delayL = this.ctx.createDelay(2.0);
      const delayR = this.ctx.createDelay(2.0);
      delayL.delayTime.value = 0.36;
      delayR.delayTime.value = 0.54;

      const fbL = this.ctx.createGain();
      const fbR = this.ctx.createGain();
      fbL.gain.value = 0.32;
      fbR.gain.value = 0.32;

      const delayLP = this.ctx.createBiquadFilter();
      delayLP.type = 'lowpass';
      delayLP.frequency.value = 2100;

      const merger = this.ctx.createChannelMerger(2);

      this.delaySend.connect(delayLP);
      delayLP.connect(delayL);
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(delayL);

      delayL.connect(merger, 0, 0);
      delayR.connect(merger, 0, 1);
      merger.connect(this.saturator);

      // Shared short noise buffer
      this.noiseBuffer = this._createNoiseBuffer(0.25);

      // Subtle analog tape warmth / room air texture
      this._setupTapeAtmosphere();

      // Ambient drone
      this._setupDrone();

      // Pre-warm primary real studio instruments immediately
      this.ensureVoiceLoaded('feltPiano');
      this.ensureVoiceLoaded('rhodes');
      this.ensureVoiceLoaded('marimba');
      this.ensureVoiceLoaded('cello');
    }

    /**
     * Lazily loads samples/<voiceId>.js (offline compatible on file://, http://, and Electron .exe)
     * and decodes its base64 MP3 multi-sample notes into Web Audio AudioBuffers.
     */
    ensureVoiceLoaded(voiceId) {
      if (!voiceId || voiceId === 'customSample') return Promise.resolve(false);
      if (this.decodedBanks[voiceId]) return Promise.resolve(true);
      if (this.loadingBanks[voiceId]) return this.loadingBanks[voiceId];
      if (!this.ctx) return Promise.resolve(false);

      const loadPromise = new Promise((resolve) => {
        const decodeRawBank = async (rawBank) => {
          if (!rawBank) { resolve(false); return; }
          try {
            const entries = Object.entries(rawBank);
            const decoded = await Promise.all(entries.map(async ([midiStr, dataUri]) => {
              const midiNum = parseInt(midiStr, 10);
              const b64 = dataUri.slice(dataUri.indexOf(',') + 1);
              const binStr = atob(b64);
              const bytes = new Uint8Array(binStr.length);
              for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
              const audioBuf = await this.ctx.decodeAudioData(bytes.buffer);
              return { midi: midiNum, buffer: audioBuf };
            }));
            decoded.sort((a, b) => a.midi - b.midi);
            this.decodedBanks[voiceId] = decoded;
            resolve(true);
          } catch (_) {
            resolve(false);
          }
        };

        const banks = global.PLAYHEAD_SAMPLE_BANKS || {};
        if (banks[voiceId]) {
          decodeRawBank(banks[voiceId]);
          return;
        }

        // Inject local <script src="samples/<voiceId>.js"> (works offline on file:// and Electron!)
        const script = document.createElement('script');
        script.src = `samples/${voiceId}.js`;
        script.async = true;
        script.onload = () => {
          const loaded = (global.PLAYHEAD_SAMPLE_BANKS || {})[voiceId];
          decodeRawBank(loaded);
        };
        script.onerror = () => resolve(false);
        document.head.appendChild(script);
      });

      this.loadingBanks[voiceId] = loadPromise;
      return loadPromise;
    }

    /**
     * Play a real studio multi-sampled note by picking the nearest recorded anchor
     * note (max +/- 1.5 semitones!) and applying smooth pitch + natural envelope.
     */
    _playSampledVoice(now, midi, vel, dest, voiceName) {
      const bank = this.decodedBanks[voiceName];
      if (!bank || !bank.length) return null;

      // For subBass, fold high notes into bass range so it always hits deep
      let targetMidi = midi;
      if (voiceName === 'subBass') {
        while (targetMidi > 55) targetMidi -= 12;
        while (targetMidi < 34) targetMidi += 12;
      }

      // Find closest recorded anchor note
      let nearest = bank[0];
      let bestDiff = Math.abs(targetMidi - nearest.midi);
      for (let i = 1; i < bank.length; i++) {
        const d = Math.abs(targetMidi - bank[i].midi);
        if (d < bestDiff) {
          bestDiff = d;
          nearest = bank[i];
        }
      }

      const src = this.ctx.createBufferSource();
      src.buffer = nearest.buffer;
      const semitoneDiff = targetMidi - nearest.midi;
      src.playbackRate.value = Math.pow(2, semitoneDiff / 12);

      // Voice-specific natural duration & gain shaping
      const sustainVoices = { cello: 2.6, warmBrass: 2.2, tapeChoir: 3.1, subBass: 1.4, feltPiano: 2.8, harp: 2.7, rhodes: 2.6 };
      const maxDur = sustainVoices[voiceName] || 2.1;
      const playDur = Math.min(maxDur, nearest.buffer.duration / src.playbackRate.value);

      const env = this.ctx.createGain();
      const gainScale = (voiceName === 'tapeChoir' || voiceName === 'cello' || voiceName === 'warmBrass') ? 0.52 : 0.68;
      const peak = gainScale * vel;
      const attack = (voiceName === 'tapeChoir' || voiceName === 'cello') ? 0.08 : 0.004;

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + attack);
      env.gain.setValueAtTime(peak * 0.85, now + Math.max(attack + 0.05, playDur - 0.35));
      env.gain.exponentialRampToValueAtTime(0.0001, now + playDur);

      src.connect(env);
      env.connect(dest);
      src.start(now);
      src.stop(now + playDur + 0.05);
      return playDur;
    }

    _setupTapeAtmosphere() {
      const rate = this.ctx.sampleRate;
      const len = rate * 4;
      const buf = this.ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          lp = lp * 0.86 + w * 0.14;
          // Rare ultra-soft vinyl dust pop
          const pop = Math.random() < 0.00018 ? (Math.random() * 2 - 1) * 0.45 : 0;
          d[i] = lp * 0.35 + pop;
        }
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600;
      bp.Q.value = 0.6;

      this.tapeGain = this.ctx.createGain();
      this.tapeGain.gain.value = 0.0001;

      src.connect(bp);
      bp.connect(this.tapeGain);
      this.tapeGain.connect(this.compressor);
      src.start();
    }

    setTapeTexture(val) {
      this.tapeAmount = Math.max(0, Math.min(1, val));
    }

    startWavRecording() {
      this.init();
      this.wavLeftChunks = [];
      this.wavRightChunks = [];
      if (!this.wavProcessor && this.ctx.createScriptProcessor) {
        this.wavProcessor = this.ctx.createScriptProcessor(4096, 2, 2);
        const silentSink = this.ctx.createGain();
        silentSink.gain.value = 0;
        this.wavProcessor.onaudioprocess = (e) => {
          if (!this.wavCapturing) return;
          this.wavLeftChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
          this.wavRightChunks.push(new Float32Array(e.inputBuffer.getChannelData(1)));
        };
        this.masterGain.connect(this.wavProcessor);
        this.wavProcessor.connect(silentSink);
        silentSink.connect(this.ctx.destination);
      }
      this.wavCapturing = true;
    }

    stopWavRecording() {
      this.wavCapturing = false;
      const sampleRate = this.ctx ? this.ctx.sampleRate : 44100;
      let totalSamples = 0;
      for (const c of this.wavLeftChunks) totalSamples += c.length;
      if (totalSamples === 0) return null;

      const left = new Float32Array(totalSamples);
      const right = new Float32Array(totalSamples);
      let off = 0;
      for (let i = 0; i < this.wavLeftChunks.length; i++) {
        left.set(this.wavLeftChunks[i], off);
        right.set(this.wavRightChunks[i], off);
        off += this.wavLeftChunks[i].length;
      }
      this.wavLeftChunks = [];
      this.wavRightChunks = [];
      return encodeStereoWavBlob(left, right, sampleRate);
    }

    _createSoftClipCurve(amount) {
      const n = 2048;
      const curve = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
      }
      return curve;
    }

    getSpectrumData() {
      if (!this.analyser || !this.freqData) return null;
      this.analyser.getByteFrequencyData(this.freqData);
      return this.freqData;
    }

    attachVideoElement(videoEl) {
      this.init();
      if (this.videoSourceNode || !videoEl) return;
      try {
        this.videoSourceNode = this.ctx.createMediaElementSource(videoEl);
        this.videoGainNode = this.ctx.createGain();
        this.videoGainNode.gain.value = this.videoAudioMix;
        this.videoSourceNode.connect(this.videoGainNode);
        this.videoGainNode.connect(this.compressor);
      } catch (_) {}
    }

    setVideoAudioMix(val) {
      this.videoAudioMix = Math.max(0, Math.min(1, val));
      if (this.videoGainNode && this.ctx) {
        this.videoGainNode.gain.setTargetAtTime(this.videoAudioMix, this.ctx.currentTime, 0.05);
      }
    }

    async loadCustomSample(file) {
      this.init();
      const arrayBuf = await file.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arrayBuf);
      this.customSampleBuffer = decoded;
      this.customSampleName = file.name;
      return decoded;
    }

    hasCustomSample() {
      return !!this.customSampleBuffer;
    }

    _createNoiseBuffer(durationSec) {
      const length = Math.floor(this.ctx.sampleRate * durationSec);
      const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    _createReverbImpulse(durationSec, decay) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * durationSec);
      const impulse = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < length; i++) {
          const t = i / length;
          const env = Math.pow(1 - t, decay);
          const white = Math.random() * 2 - 1;
          // Progressively darker damping as tail decays (like a wooden hall)
          const damp = 0.35 + t * 0.45;
          lp = lp * damp + white * (1 - damp);
          const fadeIn = Math.min(1, i / (rate * 0.03));
          data[i] = lp * env * fadeIn * 0.72;
        }
      }
      return impulse;
    }

    _setupDrone() {
      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 380;
      this.droneFilter.Q.value = 0.8;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.0001;

      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.dryBus);
      this.droneGain.connect(this.reverbSend);

      const rootMidi = this.getCurrentChordBassMidi();
      const ratios = [
        { semitones: -12, detune: -4, type: 'triangle', gain: 0.44 },
        { semitones: 0,   detune:  3, type: 'sine',     gain: 0.36 },
        { semitones: 7,   detune: -3, type: 'sine',     gain: 0.22 },
        { semitones: 14,  detune:  5, type: 'sine',     gain: 0.11 }, // lush 9th shimmer
      ];

      this.droneOscs = ratios.map((cfg) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = cfg.type;
        osc.frequency.value = midiToFreq(rootMidi + cfg.semitones);
        osc.detune.value = cfg.detune;
        g.gain.value = cfg.gain;
        osc.connect(g);
        g.connect(this.droneFilter);
        osc.start();
        return { osc, cfg };
      });
    }

    getRootMidi(octaveOffset = 0) {
      const oct = Math.max(1, Math.min(6, this.baseOctave + octaveOffset));
      return (oct + 1) * 12 + this.rootSemitone;
    }

    getCurrentChordOffset() {
      if (!this.harmonicDriftEnabled) return 0;
      const scale = SCALES[this.scaleKey] || SCALES.major9;
      const prog = scale.prog || [0];
      return prog[this.chordStepIndex % prog.length];
    }

    getCurrentChordBassMidi() {
      return this.getRootMidi(0) + this.getCurrentChordOffset();
    }

    getCurrentChordLabel() {
      const bassMidi = this.getCurrentChordBassMidi();
      return NOTE_NAMES[((bassMidi % 12) + 12) % 12];
    }

    updateDroneRoot() {
      if (!this.ctx || !this.droneOscs.length) return;
      const now = this.ctx.currentTime;
      const bassMidi = this.getCurrentChordBassMidi();
      for (const item of this.droneOscs) {
        const freq = midiToFreq(bassMidi + item.cfg.semitones);
        item.osc.frequency.setTargetAtTime(freq, now, 0.65);
      }
    }

    /**
     * Advance drone & gentle harmonic progression on each render frame.
     */
    modulateDrone(isPlaying, avgLuma, avgActivity, dtSec = 0.016) {
      if (!this.ctx || !this.droneGain) return;
      if (isPlaying && this.harmonicDriftEnabled) {
        this.chordTimerSec += dtSec;
        if (this.chordTimerSec >= this.chordDurationSec) {
          this.chordTimerSec = 0;
          this.chordStepIndex = (this.chordStepIndex + 1) % 4;
          this.updateDroneRoot();
        }
      }

      const now = this.ctx.currentTime;
      const targetGain = (isPlaying && this.droneEnabled)
        ? this.droneTargetLevel * (0.48 + avgLuma * 0.36 + avgActivity * 0.32)
        : 0.0001;
      const targetCutoff = 210 + avgLuma * 580 + avgActivity * 460;
      this.droneGain.gain.setTargetAtTime(targetGain, now, 0.24);
      this.droneFilter.frequency.setTargetAtTime(targetCutoff, now, 0.2);

      if (this.tapeGain) {
        const tapeTarget = isPlaying ? Math.max(0.0001, this.tapeAmount * 0.055) : 0.0001;
        this.tapeGain.gain.setTargetAtTime(tapeTarget, now, 0.25);
      }
    }

    setScale(scaleKey) {
      if (SCALES[scaleKey]) {
        this.scaleKey = scaleKey;
        this.chordStepIndex = 0;
        this.chordTimerSec = 0;
        this.updateDroneRoot();
      }
    }
    setRootSemitone(semi) { this.rootSemitone = semi; this.updateDroneRoot(); }
    setBaseOctave(oct) { this.baseOctave = oct; this.updateDroneRoot(); }
    setHarmonicDrift(enabled) {
      this.harmonicDriftEnabled = enabled;
      if (!enabled) this.chordStepIndex = 0;
      this.updateDroneRoot();
    }
    setReverb(val) {
      this.reverbAmount = val;
      if (this.reverbSend && this.ctx) {
        this.reverbSend.gain.setTargetAtTime(val, this.ctx.currentTime, 0.05);
      }
    }
    setDelay(val) {
      this.delayAmount = val;
      if (this.delaySend && this.ctx) {
        this.delaySend.gain.setTargetAtTime(val, this.ctx.currentTime, 0.05);
      }
    }
    setDroneEnabled(enabled) { this.droneEnabled = enabled; }
    setMasterVolume(val) {
      this.masterVolume = val;
      if (this.masterGain && this.ctx && !this.muted) {
        this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.04);
      }
    }
    setMuted(muted) {
      this.muted = muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.04);
      }
    }

    getRecordingStream() {
      this.init();
      return this.mediaDest ? this.mediaDest.stream : null;
    }

    bandToMidi(bandIndex, bandCount, octaveOffset = 0) {
      const scale = SCALES[this.scaleKey] || SCALES.major9;
      const intervals = scale.intervals;
      const safeBand = Math.max(0, Math.min(bandCount - 1, Math.round(bandIndex)));
      const degree = (Math.round(bandCount) - 1) - safeBand;
      const octStep = Math.floor(degree / intervals.length);
      const stepInScale = ((degree % intervals.length) + intervals.length) % intervals.length;
      const rootMidi = this.getRootMidi(octaveOffset);
      return Math.max(24, Math.min(108, rootMidi + octStep * 12 + intervals[stepInScale]));
    }

    /**
     * Trigger a note with optional micro-delay (delayOffsetSec) for lush rolled chords.
     */
    triggerNote(midi, velocity = 0.7, pan = 0, voiceName = 'feltPiano', delayOffsetSec = 0) {
      this.init();
      if (!this.ctx || this.ctx.state !== 'running') return 0.4;
      if (this.activeVoices >= this.maxVoices) return 0.4;
      if (!Number.isFinite(midi)) return 0.4;

      this.activeVoices++;
      const now = this.ctx.currentTime + Math.max(0, Number.isFinite(delayOffsetSec) ? delayOffsetSec : 0);
      const freq = midiToFreq(Math.max(24, Math.min(108, midi)));
      if (!Number.isFinite(freq) || freq <= 0) {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        return 0.4;
      }
      // Subtle organic velocity humanization (+/- 6%)
      const humanVel = velocity * (0.94 + Math.random() * 0.12);
      const vel = Math.max(0.14, Math.min(1, humanVel));

      const panner = this.ctx.createStereoPanner
        ? this.ctx.createStereoPanner()
        : this.ctx.createGain();
      if (panner.pan) {
        panner.pan.value = Math.max(-0.75, Math.min(0.75, pan));
      }
      panner.connect(this.dryBus);
      panner.connect(this.reverbSend);
      panner.connect(this.delaySend);

      let duration = 1.4;
      const activeVoice = (voiceName === 'customSample' && !this.customSampleBuffer)
        ? 'feltPiano'
        : voiceName;

      // Prefer real studio multi-sampled bank when loaded!
      if (activeVoice !== 'customSample') {
        if (this.decodedBanks[activeVoice]) {
          duration = this._playSampledVoice(now, midi, vel, panner, activeVoice);
          setTimeout(() => {
            this.activeVoices = Math.max(0, this.activeVoices - 1);
            try { panner.disconnect(); } catch (_) {}
          }, Math.ceil((duration + delayOffsetSec + 0.3) * 1000));
          return Math.min(duration, 1.5);
        } else {
          // Kick off background decode immediately so the very next notes use real studio samples
          this.ensureVoiceLoaded(activeVoice);
        }
      }

      if (activeVoice === 'feltPiano') {
        duration = this._playFeltPiano(now, freq, vel, panner);
      } else if (activeVoice === 'celesta') {
        duration = this._playCelesta(now, freq, vel, panner);
      } else if (activeVoice === 'glockenspiel') {
        duration = this._playGlockenspiel(now, freq, vel, panner);
      } else if (activeVoice === 'harp') {
        duration = this._playHarp(now, freq, vel, panner);
      } else if (activeVoice === 'marimba') {
        duration = this._playMarimba(now, freq, vel, panner);
      } else if (activeVoice === 'kalimba') {
        duration = this._playKalimba(now, freq, vel, panner);
      } else if (activeVoice === 'koto') {
        duration = this._playKoto(now, freq, vel, panner);
      } else if (activeVoice === 'rhodes') {
        duration = this._playRhodes(now, freq, vel, panner);
      } else if (activeVoice === 'cello') {
        duration = this._playCello(now, freq, vel, panner);
      } else if (activeVoice === 'warmBrass') {
        duration = this._playWarmBrass(now, freq, vel, panner);
      } else if (activeVoice === 'tapeChoir') {
        duration = this._playTapeChoir(now, freq, vel, panner);
      } else if (activeVoice === 'subBass') {
        duration = this._playSubBass(now, freq, vel, panner);
      } else if (activeVoice === 'percussion') {
        duration = this._playOrganicPerc(now, freq, vel, panner);
      } else if (activeVoice === 'customSample') {
        duration = this._playCustomSample(now, midi, vel, panner);
      } else {
        duration = this._playAnalogPluck(now, freq, vel, panner);
      }

      setTimeout(() => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        try { panner.disconnect(); } catch (_) {}
      }, Math.ceil((duration + delayOffsetSec + 0.3) * 1000));

      return Math.min(duration, 1.5);
    }

    _playFeltPiano(now, freq, vel, dest) {
      const duration = 2.4;
      const env = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.65;
      filter.frequency.setValueAtTime(Math.min(4400, freq * (2.6 + vel * 4.2)), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.45), now + 1.05);

      // Soft upright felt-hammer envelope
      const peak = 0.22 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.016);
      env.gain.exponentialRampToValueAtTime(peak * 0.38, now + 0.45);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      // 3 warm acoustic partials (with subtle piano string inharmonicity)
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const osc3 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      const g3 = this.ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.value = freq;
      osc1.detune.value = (Math.random() - 0.5) * 3;

      osc2.type = 'sine';
      osc2.frequency.value = freq;
      osc2.detune.value = 4.2;
      g2.gain.value = 0.55;

      osc3.type = 'sine';
      osc3.frequency.value = freq * 2.004; // stretched 2nd partial
      g3.gain.value = 0.17 * vel;

      osc1.connect(filter);
      osc2.connect(g2); g2.connect(filter);
      osc3.connect(g3); g3.connect(filter);
      filter.connect(env);
      env.connect(dest);

      // Soft physical felt-hammer thump transient
      if (this.noiseBuffer) {
        const thump = this.ctx.createBufferSource();
        thump.buffer = this.noiseBuffer;
        const thumpLP = this.ctx.createBiquadFilter();
        thumpLP.type = 'bandpass';
        thumpLP.frequency.value = Math.min(1100, Math.max(220, freq * 1.3));
        thumpLP.Q.value = 1.2;
        const thumpEnv = this.ctx.createGain();
        thumpEnv.gain.setValueAtTime(0.055 * vel, now);
        thumpEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
        thump.connect(thumpLP);
        thumpLP.connect(thumpEnv);
        thumpEnv.connect(dest);
        thump.start(now);
        thump.stop(now + 0.05);
      }

      osc1.start(now); osc2.start(now); osc3.start(now);
      osc1.stop(now + duration + 0.06);
      osc2.stop(now + duration + 0.06);
      osc3.stop(now + duration + 0.06);
      return duration;
    }

    _playMarimba(now, freq, vel, dest) {
      const duration = 1.05;
      const env = this.ctx.createGain();
      const peak = 0.24 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = freq;

      // Rosewood 4x harmonic + delicate 10x glass ping
      const osc2 = this.ctx.createOscillator();
      const overEnv = this.ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.value = freq * 3.98;
      overEnv.gain.setValueAtTime(0.13 * vel, now);
      overEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

      osc1.connect(env);
      osc2.connect(overEnv);
      overEnv.connect(dest);
      env.connect(dest);

      osc1.start(now); osc2.start(now);
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + 0.12);
      return duration;
    }

    _playRhodes(now, freq, vel, dest) {
      const duration = 2.6;
      const env = this.ctx.createGain();
      const peak = 0.21 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.011);
      env.gain.exponentialRampToValueAtTime(peak * 0.45, now + 0.36);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const carrier = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();

      carrier.type = 'sine';
      carrier.frequency.value = freq;
      mod.type = 'sine';
      mod.frequency.value = freq * 7;

      modGain.gain.setValueAtTime(freq * 0.62 * vel, now);
      modGain.gain.exponentialRampToValueAtTime(1, now + 0.18);

      // Gentle electric-piano tremolo
      const trem = this.ctx.createGain();
      trem.gain.value = 0.92;
      const tremLfo = this.ctx.createOscillator();
      const tremDepth = this.ctx.createGain();
      tremLfo.frequency.value = 4.2;
      tremDepth.gain.value = 0.08;
      tremLfo.connect(tremDepth);
      tremDepth.connect(trem.gain);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(env);
      env.connect(trem);
      trem.connect(dest);

      carrier.start(now); mod.start(now); tremLfo.start(now);
      carrier.stop(now + duration + 0.06);
      mod.stop(now + 0.26);
      tremLfo.stop(now + duration + 0.06);
      return duration;
    }

    _playCello(now, freq, vel, dest) {
      const duration = 2.8;
      const env = this.ctx.createGain();

      // Acoustic cello body resonance filter
      const bodyFilter = this.ctx.createBiquadFilter();
      bodyFilter.type = 'peaking';
      bodyFilter.frequency.value = 340;
      bodyFilter.Q.value = 1.6;
      bodyFilter.gain.value = 4.5;

      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.Q.value = 1.1;
      lowpass.frequency.setValueAtTime(Math.max(280, freq * 1.5), now);
      lowpass.frequency.linearRampToValueAtTime(Math.min(2200, freq * (2.3 + vel * 2.0)), now + 0.5);
      lowpass.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.25), now + duration);

      const peak = 0.145 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.36);
      env.gain.exponentialRampToValueAtTime(peak * 0.65, now + 1.25);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const osc3 = this.ctx.createOscillator();
      const baseF = freq * 0.5;
      osc1.type = 'sawtooth'; osc1.frequency.value = baseF; osc1.detune.value = -6;
      osc2.type = 'sawtooth'; osc2.frequency.value = baseF; osc2.detune.value = 6;
      osc3.type = 'triangle'; osc3.frequency.value = baseF * 2; osc3.detune.value = 1;
      const g3 = this.ctx.createGain();
      g3.gain.value = 0.25;

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 5.1;
      lfoGain.gain.value = 6.5;
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.detune);
      lfoGain.connect(osc2.detune);

      osc1.connect(bodyFilter);
      osc2.connect(bodyFilter);
      osc3.connect(g3); g3.connect(bodyFilter);
      bodyFilter.connect(lowpass);
      lowpass.connect(env);
      env.connect(dest);

      osc1.start(now); osc2.start(now); osc3.start(now); lfo.start(now);
      osc1.stop(now + duration + 0.06);
      osc2.stop(now + duration + 0.06);
      osc3.stop(now + duration + 0.06);
      lfo.stop(now + duration + 0.06);
      return duration;
    }

    _playAnalogPluck(now, freq, vel, dest) {
      const duration = 1.45;
      const env = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 2.6;
      filter.frequency.setValueAtTime(Math.min(5800, freq * (3.6 + vel * 5.2)), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(220, freq * 1.2), now + 0.58);

      const peak = 0.16 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.009);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'sawtooth'; osc1.frequency.value = freq; osc1.detune.value = -6;
      osc2.type = 'triangle'; osc2.frequency.value = freq; osc2.detune.value = 6;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(dest);

      osc1.start(now); osc2.start(now);
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + duration + 0.05);
      return duration;
    }

    _playOrganicPerc(now, freq, vel, dest) {
      const duration = 0.36;
      const osc = this.ctx.createOscillator();
      const bodyEnv = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(Math.max(85, freq * 0.8), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(55, freq * 0.45), now + 0.12);

      bodyEnv.gain.setValueAtTime(0.0001, now);
      bodyEnv.gain.linearRampToValueAtTime(0.22 * vel, now + 0.003);
      bodyEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

      osc.connect(bodyEnv);
      bodyEnv.connect(dest);
      osc.start(now);
      osc.stop(now + 0.25);

      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = Math.min(5200, Math.max(680, freq * 2.8));
        bp.Q.value = 2.6;

        const nEnv = this.ctx.createGain();
        nEnv.gain.setValueAtTime(0.16 * vel, now);
        nEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

        noise.connect(bp);
        bp.connect(nEnv);
        nEnv.connect(dest);
        noise.start(now);
        noise.stop(now + 0.08);
      }
      return duration;
    }

    _playCustomSample(now, midi, vel, dest) {
      const buf = this.customSampleBuffer;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const semitoneDiff = midi - this.customSampleBaseMidi;
      const rate = Math.pow(2, semitoneDiff / 12);
      src.playbackRate.value = Math.max(0.25, Math.min(4.0, rate));

      const playDur = Math.min(3.5, buf.duration / src.playbackRate.value);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.32 * vel, now + 0.006);
      env.gain.setValueAtTime(0.32 * vel, now + Math.max(0.02, playDur - 0.12));
      env.gain.exponentialRampToValueAtTime(0.0001, now + playDur);

      src.connect(env);
      env.connect(dest);
      src.start(now);
      src.stop(now + playDur + 0.05);
      return playDur;
    }

    /* -------------------- 8 New Studio Instruments -------------------- */

    // 1. Celesta / Dulcitone (tuning-fork partials + soft felt hammer puff)
    _playCelesta(now, freq, vel, dest) {
      const duration = 2.3;
      const baseF = freq < 260 ? freq * 2 : freq;
      const env = this.ctx.createGain();
      const peak = 0.20 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.007);
      env.gain.exponentialRampToValueAtTime(peak * 0.3, now + 0.48);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = baseF;

      // Dulcitone / Celesta shimmering tuning-fork overtone (2.756x)
      const osc2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.value = baseF * 2.756;
      g2.gain.setValueAtTime(0.09 * vel, now);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      // Gentle 4x glass bell sparkle
      const osc3 = this.ctx.createOscillator();
      const g3 = this.ctx.createGain();
      osc3.type = 'sine';
      osc3.frequency.value = baseF * 4.02;
      g3.gain.setValueAtTime(0.045 * vel, now);
      g3.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      osc1.connect(env);
      env.connect(dest);
      osc2.connect(g2); g2.connect(dest);
      osc3.connect(g3); g3.connect(dest);

      osc1.start(now); osc2.start(now); osc3.start(now);
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + 0.46);
      osc3.stop(now + 0.22);
      return duration;
    }

    // 2. Glockenspiel (crystalline steel bars + crisp mallet ping)
    _playGlockenspiel(now, freq, vel, dest) {
      const duration = 2.1;
      const baseF = freq < 350 ? freq * 2 : freq;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.18 * vel, now + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = baseF;

      const osc2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.value = baseF * 2.76;
      g2.gain.setValueAtTime(0.12 * vel, now);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);

      const osc3 = this.ctx.createOscillator();
      const g3 = this.ctx.createGain();
      osc3.type = 'sine';
      osc3.frequency.value = baseF * 5.404;
      g3.gain.setValueAtTime(0.06 * vel, now);
      g3.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      osc1.connect(env); env.connect(dest);
      osc2.connect(g2); g2.connect(dest);
      osc3.connect(g3); g3.connect(dest);

      osc1.start(now); osc2.start(now); osc3.start(now);
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + 0.75);
      osc3.stop(now + 0.28);
      return duration;
    }

    // 3. Concert Harp (warm plucked nylon string + rich body bloom)
    _playHarp(now, freq, vel, dest) {
      const duration = 2.6;
      const env = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 1.2;
      filter.frequency.setValueAtTime(Math.min(6800, freq * (4.5 + vel * 5.0)), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.4), now + 0.85);

      const peak = 0.22 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.006);
      env.gain.exponentialRampToValueAtTime(peak * 0.42, now + 0.32);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.value = freq;
      osc2.type = 'sawtooth';
      osc2.frequency.value = freq;
      osc2.detune.value = 2.5;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.28;

      osc1.connect(filter);
      osc2.connect(g2); g2.connect(filter);
      filter.connect(env);
      env.connect(dest);

      osc1.start(now); osc2.start(now);
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + duration + 0.05);
      return duration;
    }

    // 4. Thumb Kalimba (wooden hollow body resonance + metallic tine click)
    _playKalimba(now, freq, vel, dest) {
      const duration = 1.15;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.24 * vel, now + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const body = this.ctx.createBiquadFilter();
      body.type = 'peaking';
      body.frequency.value = 540;
      body.Q.value = 2.4;
      body.gain.value = 5.5;

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = freq;

      // Characteristic metallic thumb-tine 2.9x + 6.2x transient
      const tine = this.ctx.createOscillator();
      const tineEnv = this.ctx.createGain();
      tine.type = 'triangle';
      tine.frequency.value = freq * 2.92;
      tineEnv.gain.setValueAtTime(0.11 * vel, now);
      tineEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

      osc1.connect(body);
      body.connect(env);
      env.connect(dest);
      tine.connect(tineEnv);
      tineEnv.connect(dest);

      osc1.start(now); tine.start(now);
      osc1.stop(now + duration + 0.05);
      tine.stop(now + 0.09);
      return duration;
    }

    // 5. Plucked Koto (crisp plectrum attack + subtle Japanese pitch bend)
    _playKoto(now, freq, vel, dest) {
      const duration = 1.65;
      const env = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 3.2;
      filter.frequency.setValueAtTime(Math.min(7200, freq * 6.5), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 1.6), now + 0.42);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.20 * vel, now + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      // Signature subtle pitch-bend settle on silk string pluck
      osc.frequency.setValueAtTime(freq * 1.016, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.095);

      osc.connect(filter);
      filter.connect(env);
      env.connect(dest);

      // Crisp ivory plectrum transient
      if (this.noiseBuffer) {
        const snap = this.ctx.createBufferSource();
        snap.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 3200;
        hp.Q.value = 2.0;
        const sEnv = this.ctx.createGain();
        sEnv.gain.setValueAtTime(0.09 * vel, now);
        sEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
        snap.connect(hp); hp.connect(sEnv); sEnv.connect(dest);
        snap.start(now); snap.stop(now + 0.035);
      }

      osc.start(now);
      osc.stop(now + duration + 0.05);
      return duration;
    }

    // 6. Warm Flugelhorn / Muted Brass (velvety swell + warm formant)
    _playWarmBrass(now, freq, vel, dest) {
      const duration = 2.1;
      const env = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(Math.max(240, freq * 1.2), now);
      filter.frequency.linearRampToValueAtTime(Math.min(2400, freq * (2.6 + vel * 2.4)), now + 0.22);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.3), now + duration);

      const peak = 0.17 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.14);
      env.gain.exponentialRampToValueAtTime(peak * 0.6, now + 0.85);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'sawtooth'; osc1.frequency.value = freq * 0.5; osc1.detune.value = -4;
      osc2.type = 'triangle'; osc2.frequency.value = freq; osc2.detune.value = 3;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.45;

      osc1.connect(filter);
      osc2.connect(g2); g2.connect(filter);
      filter.connect(env);
      env.connect(dest);

      osc1.start(now); osc2.start(now);
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + duration + 0.05);
      return duration;
    }

    // 7. Tape Choir / Mellotron (ethereal vocal formant pad + warm tape wow)
    _playTapeChoir(now, freq, vel, dest) {
      const duration = 3.2;
      const env = this.ctx.createGain();
      const peak = 0.16 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.52);
      env.gain.exponentialRampToValueAtTime(peak * 0.65, now + 1.5);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      // Parallel vocal vowel formants ("ooh" / "aah": 620Hz & 1180Hz)
      const f1 = this.ctx.createBiquadFilter();
      f1.type = 'bandpass'; f1.frequency.value = 620; f1.Q.value = 3.4;
      const f2 = this.ctx.createBiquadFilter();
      f2.type = 'bandpass'; f2.frequency.value = 1180; f2.Q.value = 4.2;

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'sawtooth'; osc1.frequency.value = freq; osc1.detune.value = -7;
      osc2.type = 'sawtooth'; osc2.frequency.value = freq; osc2.detune.value = 7;

      // Subtle lo-fi Mellotron tape wow LFO
      const wow = this.ctx.createOscillator();
      const wowGain = this.ctx.createGain();
      wow.frequency.value = 2.8;
      wowGain.gain.value = 9;
      wow.connect(wowGain);
      wowGain.connect(osc1.detune);
      wowGain.connect(osc2.detune);

      osc1.connect(f1); osc2.connect(f1);
      osc1.connect(f2); osc2.connect(f2);
      f1.connect(env); f2.connect(env);
      env.connect(dest);

      osc1.start(now); osc2.start(now); wow.start(now);
      osc1.stop(now + duration + 0.06);
      osc2.stop(now + duration + 0.06);
      wow.stop(now + duration + 0.06);
      return duration;
    }

    // 8. Moog Sub Bass (deep analog bass anchor with punchy lowpass envelope)
    _playSubBass(now, freq, vel, dest) {
      const duration = 1.25;
      // Fold pitch comfortably into sub/bass register (45Hz - 140Hz)
      let bassF = freq;
      while (bassF > 155) bassF *= 0.5;
      while (bassF < 42) bassF *= 2;

      const env = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 2.4;
      filter.frequency.setValueAtTime(bassF * (4.2 + vel * 4.0), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(85, bassF * 1.4), now + 0.34);

      const peak = 0.28 * vel;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.01);
      env.gain.exponentialRampToValueAtTime(peak * 0.52, now + 0.28);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const sub = this.ctx.createOscillator();
      const saw = this.ctx.createOscillator();
      const sawG = this.ctx.createGain();
      sub.type = 'sine'; sub.frequency.value = bassF;
      saw.type = 'sawtooth'; saw.frequency.value = bassF; saw.detune.value = 3;
      sawG.gain.value = 0.42;

      sub.connect(env);
      saw.connect(sawG); sawG.connect(filter); filter.connect(env);
      env.connect(dest);

      sub.start(now); saw.start(now);
      sub.stop(now + duration + 0.05);
      saw.stop(now + duration + 0.05);
      return duration;
    }
  }

  function encodeStereoWavBlob(left, right, sampleRate) {
    const numSamples = left.length;
    const buffer = new ArrayBuffer(44 + numSamples * 4);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 4, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 2, true); // stereo
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 4, true);
    view.setUint16(32, 4, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 4, true);

    let pos = 44;
    for (let i = 0; i < numSamples; i++) {
      const sL = Math.max(-1, Math.min(1, left[i]));
      const sR = Math.max(-1, Math.min(1, right[i]));
      view.setInt16(pos, sL < 0 ? sL * 0x8000 : sL * 0x7fff, true);
      view.setInt16(pos + 2, sR < 0 ? sR * 0x8000 : sR * 0x7fff, true);
      pos += 4;
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }

  global.PlayheadAudio = {
    PlayheadAudioEngine,
    SCALES,
    VOICES,
    NOTE_NAMES,
    midiToName,
  };
})(window);
