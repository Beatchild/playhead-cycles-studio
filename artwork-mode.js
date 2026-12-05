/* ==========================================================================
   Artwork Cycles Mode (Inspired by Matthew Wilcock's "The Artwork Cycles")
   - 50/50 Split-Screen: Static Artwork on top + Ableton-style MIDI Arrangement
     View on bottom, with 1:1 X-locked sweeping playheads.
   - 3 Built-In Gallery Artworks (Ink Swirl on Linen, Cobalt Gesture, Albers Lines)
     + drag/upload any custom image (.png, .jpg, .webp).
   - Automatic Image-to-MIDI 7-Track Arrangement Generator: scans painting ink,
     contrast, texture, and brushstrokes horizontally to generate realistic
     colored Ableton MIDI clips (plus muted grey clips) with exact note events.
   ========================================================================== */

(function (global) {
  'use strict';

  const CLIP_THEMES = {
    pink:     { fill: '#d35096', header: '#b53b7d', mutedFill: '#5d6066', mutedHeader: '#4b4e54', note: '#111114', mutedNote: '#9a9da3' },
    lavender: { fill: '#9f7ee0', header: '#8260c4', mutedFill: '#5d6066', mutedHeader: '#4b4e54', note: '#111114', mutedNote: '#9a9da3' },
    cyan:     { fill: '#3cb4cf', header: '#2a92aa', mutedFill: '#5d6066', mutedHeader: '#4b4e54', note: '#0e1418', mutedNote: '#9a9da3' },
  };

  // 7 Ableton-style arrangement track definitions
  const TRACK_DEFS = [
    { id: 'art-t1', name: 'Track 1 · High Texture', voice: 'marimba',    octaveOffset: 1,  role: 'arp' },
    { id: 'art-t2', name: 'Track 2 · Upper Piano',  voice: 'feltPiano',  octaveOffset: 1,  role: 'chordHigh' },
    { id: 'art-t3', name: 'Track 3 · Mid Chords',   voice: 'feltPiano',  octaveOffset: 0,  role: 'chordMid' },
    { id: 'art-t4', name: 'Track 4 · Warm Rhodes',  voice: 'rhodes',     octaveOffset: 0,  role: 'chordLow' },
    { id: 'art-t5', name: 'Track 5 · Cello Swell',  voice: 'cello',      octaveOffset: 0,  role: 'counter' },
    { id: 'art-t6', name: 'Track 6 · Brush Perc',   voice: 'percussion', octaveOffset: 0,  role: 'pulse' },
    { id: 'art-t7', name: 'Track 7 · Deep Bass',    voice: 'cello',      octaveOffset: -1, role: 'bass' },
  ];

  class ArtworkCyclesEngine {
    constructor() {
      this.artId = 'inkSwirl'; // 'inkSwirl' | 'cobalt' | 'albers' | 'custom'
      this.clipTheme = 'pink';
      this.duration = 16;      // sweep seconds (0% -> 100%)
      this.progress = 0;       // 0..1
      this.density = 0.65;     // 0.2..1.0
      this.playheadColor = '#e622ec';
      this.playheadWidth = 5;

      // Cached rendered artwork bitmap
      this.artCanvas = document.createElement('canvas');
      this.artCanvas.width = 960;
      this.artCanvas.height = 540;
      this.artCtx = this.artCanvas.getContext('2d', { willReadFrequently: true });

      this.customImage = null;
      this.customImageName = '';

      // Generated 7-track arrangement clips & notes
      this.tracks = TRACK_DEFS.map((d) => ({
        ...d,
        muted: false,
        clips: [], // { startFrac, endFrac, muted, notes: [{ startFrac, durFrac, pitchRow, velocity, degree }] }
      }));

      this.generateArtwork(this.artId);
    }

    setDuration(sec) {
      this.duration = Math.max(6, Math.min(40, sec));
    }

    setDensity(val) {
      this.density = Math.max(0.2, Math.min(1, val));
      this.analyzeArtworkToArrangement();
    }

    setClipTheme(theme) {
      if (CLIP_THEMES[theme]) this.clipTheme = theme;
    }

    setEnsemble(ensembleId) {
      const maps = {
        chamber:  ['marimba', 'feltPiano', 'feltPiano', 'rhodes', 'cello', 'percussion', 'cello'],
        ethereal: ['glockenspiel', 'celesta', 'harp', 'tapeChoir', 'tapeChoir', 'kalimba', 'subBass'],
        koto:     ['koto', 'harp', 'kalimba', 'koto', 'warmBrass', 'percussion', 'subBass'],
      };
      const voices = maps[ensembleId] || maps.chamber;
      this.setTrackVoices(voices);
    }

    setTrackVoices(voices) {
      if (!Array.isArray(voices)) return;
      this.tracks.forEach((tr, i) => {
        if (voices[i]) tr.voice = voices[i];
      });
    }

    setPlayheadColor(color) {
      this.playheadColor = color;
    }

    reset() {
      this.progress = 0;
    }

    /**
     * Load a user image file into Artwork Cycles and rebuild the 7-track arrangement.
     */
    loadImageFile(file) {
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          this.customImage = img;
          this.customImageName = file.name;
          this.artId = 'custom';
          this._renderCustomImage();
          this.analyzeArtworkToArrangement();
          URL.revokeObjectURL(url);
          resolve();
        };
        img.onerror = (err) => {
          URL.revokeObjectURL(url);
          reject(err);
        };
        img.src = url;
      });
    }

    generateArtwork(id) {
      this.artId = id;
      if (id === 'custom' && this.customImage) {
        this._renderCustomImage();
      } else if (id === 'cobalt') {
        this._paintCobaltGesture();
      } else if (id === 'albers') {
        this._paintAlbersLines();
      } else {
        this._paintInkSwirl();
      }
      this.analyzeArtworkToArrangement();
    }

    _renderCustomImage() {
      const ctx = this.artCtx;
      const w = this.artCanvas.width;
      const h = this.artCanvas.height;
      ctx.fillStyle = '#08080a';
      ctx.fillRect(0, 0, w, h);
      const img = this.customImage;
      const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    }

    /* -------------------- Built-in Gallery Artwork 1: Ink Swirl on Linen -------------------- */
    _paintInkSwirl() {
      const ctx = this.artCtx;
      const w = this.artCanvas.width;
      const h = this.artCanvas.height;
      const rand = mulberry32(8831);

      // Raw oatmeal linen background with subtle woven texture
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#d5cdbb');
      bg.addColorStop(0.5, '#cdc4b0');
      bg.addColorStop(1, '#c3b9a4');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Fine linen weave crosshatch
      ctx.strokeStyle = 'rgba(95, 86, 68, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 4) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += 4) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Thin organic ink tendril curving toward lower-left
      ctx.save();
      ctx.strokeStyle = '#101012';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * 0.80);
      ctx.bezierCurveTo(w * 0.19, h * 0.52, w * 0.30, h * 0.60, w * 0.42, h * 0.40);
      ctx.stroke();

      // Deep matte black central ink mass (right-center tornado swell)
      ctx.fillStyle = '#0c0c0e';
      ctx.beginPath();
      ctx.moveTo(w * 0.22, h * 0.0);
      ctx.bezierCurveTo(w * 0.25, h * 0.42, w * 0.46, h * 0.65, w * 0.64, h * 0.94);
      ctx.bezierCurveTo(w * 0.72, h * 0.78, w * 0.75, h * 0.62, w * 0.87, h * 0.38);
      ctx.bezierCurveTo(w * 0.92, h * 0.20, w * 0.82, h * 0.04, w * 0.68, h * 0.0);
      ctx.closePath();
      ctx.fill();

      // Fanned combed dry-brush bristle striations sweeping through the vortex
      for (let i = 0; i < 150; i++) {
        const f = i / 150;
        const light = i % 3 === 0 ? 198 + rand() * 24 : 26 + rand() * 35;
        ctx.strokeStyle = `rgba(${light}, ${light - 6}, ${light - 14}, ${0.35 + rand() * 0.48})`;
        ctx.lineWidth = 1.1 + rand() * 2.4;
        ctx.beginPath();
        const sx = w * (0.20 + f * 0.46);
        const sy = h * (0.0 + Math.sin(f * Math.PI) * 0.10);
        const cx1 = w * (0.28 + f * 0.36);
        const cy1 = h * (0.34 + f * 0.24);
        const cx2 = w * (0.58 + f * 0.22);
        const cy2 = h * (0.48 - f * 0.16);
        const ex = w * (0.55 + Math.sin(f * 3.1) * 0.24);
        const ey = h * (0.12 + f * 0.78);
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(cx1, cy1, cx2, cy2, ex, ey);
        ctx.stroke();
      }

      // Dramatic sweeping dark tail bristles at bottom
      for (let i = 0; i < 42; i++) {
        const f = i / 42;
        ctx.strokeStyle = `rgba(12, 12, 14, ${0.65 + rand() * 0.35})`;
        ctx.lineWidth = 1.5 + rand() * 3;
        ctx.beginPath();
        ctx.moveTo(w * (0.46 + f * 0.16), h * (0.56 + f * 0.12));
        ctx.quadraticCurveTo(w * (0.54 + f * 0.14), h * (0.76 + f * 0.1), w * (0.64 + (rand() - 0.5) * 0.12), h * (0.90 + rand() * 0.08));
        ctx.stroke();
      }

      // Delicate ink splatter droplets on left and upper-right
      ctx.fillStyle = '#0d0d10';
      for (let i = 0; i < 28; i++) {
        const isLeft = i < 16;
        const dx = isLeft ? w * (0.04 + rand() * 0.16) : w * (0.80 + rand() * 0.14);
        const dy = isLeft ? h * (0.64 + rand() * 0.26) : h * (0.08 + rand() * 0.48);
        ctx.beginPath();
        ctx.arc(dx, dy, 1.4 + rand() * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /* -------------------- Built-in Gallery Artwork 2: Cobalt Gesture -------------------- */
    _paintCobaltGesture() {
      const ctx = this.artCtx;
      const w = this.artCanvas.width;
      const h = this.artCanvas.height;
      const rand = mulberry32(4109);

      // Warm archival cotton rag paper
      ctx.fillStyle = '#ebe5d8';
      ctx.fillRect(0, 0, w, h);

      // Subtle paper fiber grain
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = `rgba(120, 110, 90, ${rand() * 0.05})`;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 6, 1.5);
      }

      // Bold expressive ultramarine / cobalt brushstrokes (Motherwell-inspired)
      ctx.save();
      for (let layer = 0; layer < 45; layer++) {
        const f = layer / 45;
        ctx.strokeStyle = `rgba(${18 + rand() * 25}, ${62 + rand() * 45}, ${178 + rand() * 48}, ${0.35 + rand() * 0.45})`;
        ctx.lineWidth = 14 + rand() * 38;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(w * (0.14 + rand() * 0.08), h * (0.72 + (rand() - 0.5) * 0.14));
        ctx.bezierCurveTo(
          w * (0.30 + f * 0.18), h * (0.12 + rand() * 0.22),
          w * (0.56 + rand() * 0.14), h * (0.78 - rand() * 0.2),
          w * (0.76 + rand() * 0.12), h * (0.28 + rand() * 0.34)
        );
        ctx.stroke();
      }

      // Deep indigo accent slashes & droplets
      ctx.fillStyle = 'rgba(14, 34, 110, 0.82)';
      for (let i = 0; i < 22; i++) {
        ctx.beginPath();
        ctx.arc(w * (0.15 + rand() * 0.72), h * (0.18 + rand() * 0.64), 2 + rand() * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /* -------------------- Built-in Gallery Artwork 3: Albers Geometric Lines -------------------- */
    _paintAlbersLines() {
      const ctx = this.artCtx;
      const w = this.artCanvas.width;
      const h = this.artCanvas.height;

      // Deep matte slate-black background
      ctx.fillStyle = '#111216';
      ctx.fillRect(0, 0, w, h);

      // Crisp white impossible-geometry Structural Constellation lines
      ctx.save();
      ctx.strokeStyle = '#f2f3f5';
      ctx.lineWidth = 2.4;

      const xL = w * 0.14;
      const xR = w * 0.86;
      const yT = h * 0.14;
      const yB = h * 0.86;
      const cx = w * 0.50;
      const cy = h * 0.50;

      // Outer geometric frame
      ctx.strokeRect(xL, yT, xR - xL, yB - yT);

      // Asymmetric nested perspective planes
      const lines = [
        [xL, yT, cx - w * 0.08, cy - h * 0.12],
        [xL, yB, cx - w * 0.08, cy + h * 0.16],
        [cx - w * 0.08, cy - h * 0.12, cx + w * 0.14, cy - h * 0.12],
        [cx - w * 0.08, cy + h * 0.16, cx + w * 0.14, cy + h * 0.16],
        [cx - w * 0.08, cy - h * 0.12, cx - w * 0.08, cy + h * 0.16],
        [cx + w * 0.14, cy - h * 0.12, xR, yT],
        [cx + w * 0.14, cy + h * 0.16, xR, yB],
        [cx + w * 0.14, cy - h * 0.12, cx + w * 0.14, cy + h * 0.16],
        [xL + w * 0.12, yT, xL + w * 0.12, yB],
        [xR - w * 0.14, yT, xR - w * 0.14, yB],
        [xL + w * 0.12, cy, cx + w * 0.14, yT],
        [cx - w * 0.08, yB, xR - w * 0.14, cy],
        [xL, cy - h * 0.12, xR, cy + h * 0.16],
      ];
      for (const [a, b, c, d] of lines) {
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.lineTo(c, d);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* -------------------- Image-to-MIDI 7-Track Arrangement Analyzer -------------------- */
    analyzeArtworkToArrangement() {
      const w = this.artCanvas.width;
      const h = this.artCanvas.height;
      const img = this.artCtx.getImageData(0, 0, w, h).data;

      // Estimate background color from the 4 corners so both dark-on-light (Ink/Cobalt)
      // and light-on-dark (Albers) artworks extract paint/strokes cleanly!
      const cornerCoords = [
        [8, 8], [w - 9, 8], [8, h - 9], [w - 9, h - 9],
      ];
      let bgR = 0, bgG = 0, bgB = 0;
      for (const [cx, cy] of cornerCoords) {
        const idx = (cy * w + cx) * 4;
        bgR += img[idx]; bgG += img[idx + 1]; bgB += img[idx + 2];
      }
      bgR /= 4; bgG /= 4; bgB /= 4;

      // Scan horizontally into 64 musical 16th-note grid columns across 7 vertical bands
      const cols = 64;
      const bands = 7;
      const grid = Array.from({ length: bands }, () => new Float32Array(cols));
      const colPeak = new Float32Array(cols);

      for (let c = 0; c < cols; c++) {
        const x0 = Math.floor((c / cols) * w);
        const x1 = Math.max(x0 + 1, Math.floor(((c + 1) / cols) * w));

        for (let b = 0; b < bands; b++) {
          const y0 = Math.floor((b / bands) * h);
          const y1 = Math.max(y0 + 1, Math.floor(((b + 1) / bands) * h));
          let sumDiff = 0;
          let count = 0;

          // Stride by 3px for ultra-fast scan
          for (let y = y0; y < y1; y += 3) {
            for (let x = x0; x < x1; x += 3) {
              const idx = (y * w + x) * 4;
              const dr = Math.abs(img[idx] - bgR);
              const dg = Math.abs(img[idx + 1] - bgG);
              const db = Math.abs(img[idx + 2] - bgB);
              const diff = (dr + dg + db) / (3 * 255);
              sumDiff += diff;
              count++;
            }
          }
          const avg = count ? sumDiff / count : 0;
          grid[b][c] = Math.min(1, avg * 2.4);
          if (grid[b][c] > colPeak[c]) colPeak[c] = grid[b][c];
        }
      }

      // Find main active artwork span [artStart..artEnd]
      let artStartCol = 0;
      let artEndCol = cols - 1;
      for (let c = 0; c < cols; c++) {
        if (colPeak[c] > 0.14) { artStartCol = c; break; }
      }
      for (let c = cols - 1; c >= 0; c--) {
        if (colPeak[c] > 0.14) { artEndCol = c; break; }
      }
      // Ensure reasonable span if image is uniform
      if (artEndCol - artStartCol < 12) {
        artStartCol = 8;
        artEndCol = cols - 8;
      }

      // Split point for Ableton-style musical section A -> B arrangement variation (~68% of active span)
      const splitCol = Math.round(artStartCol + (artEndCol - artStartCol) * 0.68);
      const stepFrac = 1 / cols;
      const densityThresh = 0.36 - this.density * 0.24;

      // Build authentic multi-track Ableton MIDI clips for all 7 tracks
      this.tracks = TRACK_DEFS.map((def, tIdx) => {
        const prevMuted = this.tracks[tIdx] ? this.tracks[tIdx].muted : false;
        const bandRow = grid[tIdx];
        const clips = [];

        if (def.role === 'arp') {
          // Track 1: Continuous active clip spanning the artwork with crisp rhythmic upper subdivisions
          const notes = [];
          for (let c = artStartCol; c <= artEndCol; c++) {
            const val = Math.max(bandRow[c], colPeak[c] * 0.65);
            if (val > densityThresh * 0.75) {
              const degree = Math.floor(val * 8) + (c % 3);
              notes.push({
                startFrac: c * stepFrac,
                durFrac: stepFrac * 0.82,
                pitchRow: 0.14 + (1 - val) * 0.45,
                velocity: Math.min(1, 0.38 + val * 0.6),
                degree,
              });
              // Sustained lower anchor dash every 8 steps (matches Slide 2 Track 1!)
              if ((c - artStartCol) % 8 === 0) {
                notes.push({
                  startFrac: c * stepFrac,
                  durFrac: Math.min(stepFrac * 7.6, (artEndCol - c + 1) * stepFrac),
                  pitchRow: 0.80,
                  velocity: 0.46,
                  degree: 0,
                });
              }
            }
          }
          clips.push({
            startFrac: artStartCol * stepFrac,
            endFrac: (artEndCol + 1) * stepFrac,
            muted: false,
            notes,
          });
        } else if (def.role === 'chordHigh' || def.role === 'chordMid' || def.role === 'chordLow') {
          // Tracks 2-4: Active pink chord clips through section A, transitioning to muted grey clip in section B
          const indent = def.role === 'chordMid' ? Math.round((splitCol - artStartCol) * 0.22) : 0;
          const cStart = artStartCol + indent;
          const notesA = [];
          const chordIntervals = def.role === 'chordHigh' ? [4, 7, 9] : def.role === 'chordMid' ? [2, 4, 6] : [0, 2, 4];

          for (let c = cStart; c < splitCol; c += 8) {
            const segEnd = Math.min(splitCol, c + 8);
            let segEnergy = 0;
            for (let k = c; k < segEnd; k++) segEnergy += Math.max(bandRow[k], colPeak[k] * 0.45);
            segEnergy /= Math.max(1, segEnd - c);
            if (segEnergy > densityThresh * 0.45) {
              chordIntervals.forEach((deg, idx) => {
                notesA.push({
                  startFrac: c * stepFrac,
                  durFrac: (segEnd - c) * stepFrac * 0.94,
                  pitchRow: 0.22 + idx * 0.28,
                  velocity: Math.min(0.92, 0.36 + segEnergy * 0.55),
                  degree: deg + (Math.floor(c / 16) % 2),
                });
              });
            }
          }
          if (notesA.length) {
            clips.push({ startFrac: cStart * stepFrac, endFrac: splitCol * stepFrac, muted: false, notes: notesA });
          }

          // Section B muted grey clip (visual variation just like Ableton Live!)
          const notesB = chordIntervals.map((deg, idx) => ({
            startFrac: splitCol * stepFrac,
            durFrac: (artEndCol - splitCol + 1) * stepFrac * 0.9,
            pitchRow: 0.25 + idx * 0.26,
            velocity: 0.35,
            degree: deg,
          }));
          if (artEndCol > splitCol + 2) {
            clips.push({ startFrac: splitCol * stepFrac, endFrac: (artEndCol + 1) * stepFrac, muted: true, notes: notesB });
          }
        } else if (def.role === 'counter') {
          // Track 5: Enters cleanly at Section B precisely when Tracks 2-4 mute! (Iconic Slide 2 pattern!)
          const notes = [];
          for (let c = splitCol; c <= artEndCol; c += 4) {
            const val = Math.max(bandRow[c], colPeak[c] * 0.6);
            notes.push({
              startFrac: c * stepFrac,
              durFrac: Math.min(stepFrac * 3.8, (artEndCol - c + 1) * stepFrac),
              pitchRow: 0.2 + ((c % 12) / 12) * 0.6,
              velocity: Math.min(0.95, 0.48 + val * 0.48),
              degree: 2 + (Math.floor(c / 4) % 5),
            });
          }
          if (artEndCol > splitCol + 2) {
            clips.push({ startFrac: splitCol * stepFrac, endFrac: (artEndCol + 1) * stepFrac, muted: false, notes });
          }
        } else if (def.role === 'pulse') {
          // Track 6: Organic percussive texture aligned to dense brush peaks
          const startC = artStartCol + Math.round((splitCol - artStartCol) * 0.20);
          const notes = [];
          for (let c = startC; c < splitCol; c += 2) {
            const val = bandRow[c];
            if (val > densityThresh * 0.85) {
              notes.push({
                startFrac: c * stepFrac,
                durFrac: stepFrac * 1.4,
                pitchRow: 0.25 + (1 - val) * 0.5,
                velocity: Math.min(0.85, 0.35 + val * 0.5),
                degree: Math.floor(val * 6),
              });
            }
          }
          if (notes.length) {
            clips.push({ startFrac: startC * stepFrac, endFrac: splitCol * stepFrac, muted: false, notes });
          }
        } else {
          // Track 7: Deep foundational bass notes anchored to bottom-band weight
          const notes = [];
          for (let c = artStartCol; c <= artEndCol; c += 8) {
            const segEnd = Math.min(artEndCol + 1, c + 8);
            const val = Math.max(bandRow[c], colPeak[c] * 0.5);
            if (val > densityThresh * 0.5) {
              notes.push({
                startFrac: c * stepFrac,
                durFrac: (segEnd - c) * stepFrac * 0.92,
                pitchRow: 0.65,
                velocity: Math.min(0.9, 0.45 + val * 0.42),
                degree: (Math.floor(c / 16) % 3) === 1 ? 3 : 0,
              });
            }
          }
          if (notes.length) {
            clips.push({ startFrac: artStartCol * stepFrac, endFrac: (artEndCol + 1) * stepFrac, muted: false, notes });
          }
        }

        return { ...def, muted: prevMuted, clips };
      });
    }

    /**
     * Advance playhead and trigger any MIDI clip notes crossed during [prevProg, currProg].
     */
    advanceAndTrigger(dtSec, audioEngine, midiRecorder, onNoteFired) {
      const prev = this.progress;
      let next = prev + dtSec / this.duration;
      let wrapped = false;
      if (next >= 1) {
        next -= 1;
        wrapped = true;
      }
      this.progress = next;

      // Estimate artwork column brightness at current progress for ambient drone modulation
      const colX = Math.min(this.artCanvas.width - 1, Math.floor(next * this.artCanvas.width));
      const px = this.artCtx.getImageData(colX, Math.floor(this.artCanvas.height * 0.5), 1, 1).data;
      const luma = (0.2126 * px[0] + 0.7152 * px[1] + 0.0722 * px[2]) / 255;
      audioEngine.modulateDrone(true, luma, 0.42, dtSec);

      const curTimeSec = next * this.duration;

      for (let tIdx = 0; tIdx < this.tracks.length; tIdx++) {
        const track = this.tracks[tIdx];
        if (track.muted) continue;

        let chordIdx = 0;
        for (const clip of track.clips) {
          if (clip.muted) continue;
          for (const note of clip.notes) {
            const crossed = wrapped
              ? (note.startFrac >= prev || note.startFrac < next)
              : (note.startFrac >= prev && note.startFrac < next);

            if (crossed) {
              const midi = audioEngine.bandToMidi(
                Math.max(0, 9 - note.degree),
                10,
                track.octaveOffset
              );
              const pan = ((tIdx / 6) - 0.5) * 0.65;
              const microDelay = chordIdx * 0.015;
              chordIdx++;

              const durSec = Math.max(0.18, note.durFrac * this.duration);
              audioEngine.triggerNote(midi, note.velocity, pan, track.voice, microDelay);
              midiRecorder.addNote(curTimeSec + microDelay, midi, note.velocity, durSec, track.id, track.name);
              if (onNoteFired) {
                onNoteFired(midi, this.playheadColor);
              }
            }
          }
        }
      }
    }

    /**
     * Toggle mute on a specific clicked MIDI clip block (Ableton '0' style),
     * or toggle the whole track if clicking empty space on a lane.
     */
    toggleClipAtPoint(normX, normY) {
      if (normY < 0.53) return null;
      const dawFracY = (normY - 0.53) / 0.47;
      const idx = Math.max(0, Math.min(this.tracks.length - 1, Math.floor(dawFracY * this.tracks.length)));
      const track = this.tracks[idx];
      const dawX = Math.max(0, Math.min(1, (normX - 0.018) / 0.964));

      for (const clip of track.clips) {
        if (dawX >= clip.startFrac && dawX <= clip.endFrac) {
          clip.muted = !clip.muted;
          return { label: `${track.name} Clip`, muted: clip.muted };
        }
      }

      track.muted = !track.muted;
      return { label: track.name, muted: track.muted };
    }

    toggleTrackAtY(normY) {
      return this.toggleClipAtPoint(0, normY);
    }

    /**
     * Render the exact 50/50 split-screen (Artwork + thick magenta sweep on top,
     * Ableton Live Arrangement View + 1:1 locked white playhead on bottom).
     */
    renderSplitScreen(ctx, w, h) {
      const splitY = Math.round(h * 0.525);
      const dividerH = Math.max(4, Math.round(h * 0.012));
      const dawY = splitY + dividerH;
      const dawH = h - dawY;
      const theme = CLIP_THEMES[this.clipTheme] || CLIP_THEMES.pink;

      // Clear background to crisp black (frame margins)
      ctx.fillStyle = '#060608';
      ctx.fillRect(0, 0, w, h);

      // ---- TOP HALF: Artwork with narrow cinematic side margins ----
      const marginX = Math.round(w * 0.018);
      const artW = w - marginX * 2;
      const artH = splitY;
      drawCover(ctx, this.artCanvas, this.artCanvas.width, this.artCanvas.height, marginX, 0, artW, artH);

      // Thick solid neon magenta vertical playhead sweeping across the artwork
      const playX = marginX + this.progress * artW;
      ctx.save();
      ctx.fillStyle = this.playheadColor;
      ctx.shadowColor = this.playheadColor;
      ctx.shadowBlur = 10;
      ctx.fillRect(playX - this.playheadWidth * 0.5, 0, this.playheadWidth, artH);
      ctx.shadowBlur = 0;
      ctx.fillRect(playX - this.playheadWidth * 0.5, 0, this.playheadWidth, artH);
      ctx.restore();

      // ---- DIVIDER ----
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, splitY, w, dividerH);

      // ---- BOTTOM HALF: Authentic Ableton Live Arrangement View ----
      const dawX = marginX;
      const dawW = artW;

      // Alternating bar columns (8 bars, alternating dark charcoal shades)
      const bars = 8;
      const barW = dawW / bars;
      for (let b = 0; b < bars; b++) {
        ctx.fillStyle = b % 2 === 0 ? '#242528' : '#2d2f33';
        ctx.fillRect(dawX + b * barW, dawY, Math.ceil(barW) + 1, dawH);

        // Subtle beat subdivision hairlines inside each bar
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
        ctx.lineWidth = 1;
        for (let beat = 1; beat < 4; beat++) {
          const bx = dawX + b * barW + (beat / 4) * barW;
          ctx.beginPath();
          ctx.moveTo(bx, dawY);
          ctx.lineTo(bx, dawY + dawH);
          ctx.stroke();
        }
      }

      // 7 Horizontal Track Lanes + Ableton MIDI Clips
      const laneCount = this.tracks.length;
      const laneH = dawH / laneCount;

      for (let t = 0; t < laneCount; t++) {
        const track = this.tracks[t];
        const ly = dawY + t * laneH;

        // Horizontal lane separator
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dawX, ly);
        ctx.lineTo(dawX + dawW, ly);
        ctx.stroke();

        // Draw clips on this lane
        for (const clip of track.clips) {
          const isMuted = track.muted || clip.muted;
          const cx = dawX + clip.startFrac * dawW;
          const cw = Math.max(4, (clip.endFrac - clip.startFrac) * dawW);
          const cy = ly + 1.5;
          const ch = Math.max(8, laneH - 3);
          const headerH = Math.max(4, Math.round(ch * 0.20));

          // Clip body fill
          ctx.fillStyle = isMuted ? theme.mutedFill : theme.fill;
          ctx.fillRect(cx, cy, cw, ch);

          // Clip header strip (slightly darker shade, classic Ableton look)
          ctx.fillStyle = isMuted ? theme.mutedHeader : theme.header;
          ctx.fillRect(cx, cy, cw, headerH);

          // Crisp dark border around clip
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);

          // Crisp horizontal black MIDI note dashes inside clip body
          const bodyY = cy + headerH + 2;
          const bodyH = Math.max(4, ch - headerH - 4);
          ctx.fillStyle = isMuted ? theme.mutedNote : theme.note;

          for (const note of clip.notes) {
            const nx = dawX + note.startFrac * dawW;
            const nw = Math.max(2.2, note.durFrac * dawW - 1);
            const ny = bodyY + note.pitchRow * (bodyH - 2.5);
            const nh = Math.max(1.8, Math.min(3.0, bodyH * 0.14));
            ctx.fillRect(nx, ny, nw, nh);
          }
        }
      }

      // Outer subtle border around DAW view
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dawX + 0.5, dawY + 0.5, dawW - 1, dawH - 1);

      // 1:1 X-locked thin crisp white Ableton DAW playhead
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(playX, dawY);
      ctx.lineTo(playX, dawY + dawH);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawCover(ctx, src, sw, sh, dx, dy, dw, dh) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, dw, dh);
    ctx.clip();
    const scale = Math.max(dw / sw, dh / sh);
    const rw = sw * scale;
    const rh = sh * scale;
    ctx.drawImage(src, dx + (dw - rw) * 0.5, dy + (dh - rh) * 0.5, rw, rh);
    ctx.restore();
  }

  function mulberry32(seed) {
    return function () {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  global.PlayheadArtwork = {
    ArtworkCyclesEngine,
    CLIP_THEMES,
  };
})(window);
