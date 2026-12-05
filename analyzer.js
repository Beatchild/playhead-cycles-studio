/* ==========================================================================
   Angled & Multi-Playhead Line Sampler & Trigger Engine
   Supports arbitrary line orientations (vertical, horizontal, or any angle
   -90°..+90°) passing through anchor (cx, cy).
   Samples directly from a small downscaled analysis frame (240x135) once per
   video frame, so 4 simultaneous playheads run effortlessly at 60 FPS!
   ========================================================================== */

(function (global) {
  'use strict';

  /**
   * Shared per-frame tiny canvas snapshot so multiple playheads share a single
   * GPU->CPU getImageData() readback per animation frame.
   */
  class FrameSampler {
    constructor() {
      this.canvas = document.createElement('canvas');
      this.canvas.width = 240;
      this.canvas.height = 135;
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      this.data = null;
      this.width = 240;
      this.height = 135;
    }

    capture(source, aspectW, aspectH) {
      if (!source || !aspectW || !aspectH) {
        this.data = null;
        return false;
      }
      // Match aspect ratio while keeping pixel count tiny (~26k pixels)
      const targetW = aspectW >= aspectH ? 240 : Math.max(90, Math.round(180 * (aspectW / aspectH)));
      const targetH = aspectW >= aspectH ? Math.max(90, Math.round(240 * (aspectH / aspectW))) : 180;
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
        this.width = targetW;
        this.height = targetH;
      }
      this.ctx.drawImage(source, 0, 0, targetW, targetH);
      this.data = this.ctx.getImageData(0, 0, targetW, targetH).data;
      return true;
    }
  }

  /**
   * Compute line endpoints inside [0..w] x [0..h] for a playhead with anchor
   * (posX, posY) in [0..1] and angleDeg (0 = vertical, 90 = horizontal),
   * OR a rotating Radar sweep arm when shape === 'radar'.
   */
  function getPlayheadEndpoints(posX, posY, angleDeg, w, h, shape = 'line') {
    const cx = posX * w;
    const cy = posY * h;
    const rad = (angleDeg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = Math.cos(rad);

    if (shape === 'radar') {
      const radius = Math.min(w, h) * 0.44;
      return {
        x1: cx,
        y1: cy,
        x2: cx + dx * radius,
        y2: cy - dy * radius,
        dx,
        dy: -dy,
        radius,
      };
    }

    // Clip ray (cx + t*dx, cy + t*dy) to rectangle [0, w] x [0, h]
    let tMin = -1e9;
    let tMax = 1e9;

    if (Math.abs(dx) > 1e-6) {
      const tx1 = (0 - cx) / dx;
      const tx2 = (w - cx) / dx;
      tMin = Math.max(tMin, Math.min(tx1, tx2));
      tMax = Math.min(tMax, Math.max(tx1, tx2));
    }
    if (Math.abs(dy) > 1e-6) {
      const ty1 = (0 - cy) / dy;
      const ty2 = (h - cy) / dy;
      tMin = Math.max(tMin, Math.min(ty1, ty2));
      tMax = Math.min(tMax, Math.max(ty1, ty2));
    }

    return {
      x1: cx + tMin * dx,
      y1: cy + tMin * dy,
      x2: cx + tMax * dx,
      y2: cy + tMax * dy,
      dx,
      dy,
    };
  }

  class PlayheadAnalyzer {
    constructor(bandCount = 10) {
      this.bandCount = bandCount;
      this.mode = 'motion';     // 'motion' | 'dark' | 'bright'
      this.sensitivity = 0.56;
      this.cooldownMs = 240;
      this.spanMin = 0.08;
      this.spanMax = 0.92;
      this.linePulse = 0;       // 0..1 optical glow pulse when notes trigger
      this._resetBuffers();
    }

    _resetBuffers() {
      const n = this.bandCount;
      this.prevLuma = new Float32Array(n);
      this.prevR = new Float32Array(n);
      this.prevG = new Float32Array(n);
      this.prevB = new Float32Array(n);
      this.baselineLuma = new Float32Array(n);
      this.energies = new Float32Array(n);
      this.wasAbove = new Uint8Array(n);
      this.lastTriggerMs = new Float64Array(n);
      this.flashDecay = new Float32Array(n);
      this.initialized = false;
    }

    reset() { this._resetBuffers(); }

    setBandCount(count) {
      const c = Math.max(4, Math.min(20, Math.round(count)));
      if (c !== this.bandCount) {
        this.bandCount = c;
        this._resetBuffers();
      }
    }

    setMode(mode) { this.mode = mode; this.initialized = false; }
    setSensitivity(val) { this.sensitivity = Math.max(0.05, Math.min(1, val)); }
    setCooldownMs(ms) { this.cooldownMs = Math.max(60, Math.min(1200, ms)); }
    setSpanRange(minFrac, maxFrac) {
      this.spanMin = Math.max(0, Math.min(0.85, minFrac));
      this.spanMax = Math.max(this.spanMin + 0.1, Math.min(1, maxFrac));
    }

    /**
     * Sample along the arbitrary angled line inside the captured FrameSampler.
     */
    analyze(sampler, posX, posY, angleDeg, nowMs, shape = 'line') {
      if (!sampler || !sampler.data) {
        return { triggers: [], avgLuma: 0.5, avgActivity: 0 };
      }

      const sw = sampler.width;
      const sh = sampler.height;
      const data = sampler.data;
      const pts = getPlayheadEndpoints(posX, posY, angleDeg, sw, sh, shape);

      // Perpendicular normal for 3-pixel thickness sampling
      const nx = -pts.dy;
      const ny = pts.dx;

      const n = this.bandCount;
      const threshold = 0.035 + Math.pow(1 - this.sensitivity, 1.55) * 0.38;

      const triggers = [];
      let totalLuma = 0;
      let totalEnergy = 0;

      for (let b = 0; b < n; b++) {
        const f0 = this.spanMin + (b / n) * (this.spanMax - this.spanMin);
        const f1 = this.spanMin + ((b + 1) / n) * (this.spanMax - this.spanMin);

        let sumR = 0, sumG = 0, sumB = 0, count = 0;
        const steps = 6;
        for (let s = 0; s < steps; s++) {
          const frac = f0 + ((s + 0.5) / steps) * (f1 - f0);
          const lx = pts.x1 + (pts.x2 - pts.x1) * frac;
          const ly = pts.y1 + (pts.y2 - pts.y1) * frac;

          // Sample 3 pixels across normal thickness (-1, 0, +1)
          for (let off = -1; off <= 1; off++) {
            const px = Math.max(0, Math.min(sw - 1, Math.round(lx + nx * off)));
            const py = Math.max(0, Math.min(sh - 1, Math.round(ly + ny * off)));
            const idx = (py * sw + px) * 4;
            sumR += data[idx];
            sumG += data[idx + 1];
            sumB += data[idx + 2];
            count++;
          }
        }

        const r = (sumR / count) / 255;
        const g = (sumG / count) / 255;
        const bl = (sumB / count) / 255;
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * bl;
        totalLuma += luma;

        if (!this.initialized) {
          this.prevLuma[b] = luma;
          this.prevR[b] = r; this.prevG[b] = g; this.prevB[b] = bl;
          this.baselineLuma[b] = luma;
          this.energies[b] = 0;
          this.flashDecay[b] = 0;
          continue;
        }

        this.baselineLuma[b] = this.baselineLuma[b] * 0.94 + luma * 0.06;

        let energy = 0;
        if (this.mode === 'motion') {
          const colorDelta =
            Math.abs(r - this.prevR[b]) * 0.35 +
            Math.abs(g - this.prevG[b]) * 0.45 +
            Math.abs(bl - this.prevB[b]) * 0.2;
          const contrastDelta = Math.abs(luma - this.baselineLuma[b]);
          energy = colorDelta * 1.35 + contrastDelta * 0.55;
        } else if (this.mode === 'dark') {
          const dropFromBase = Math.max(0, this.baselineLuma[b] - luma);
          const suddenDrop = Math.max(0, this.prevLuma[b] - luma);
          energy = dropFromBase * 1.1 + suddenDrop * 1.2;
        } else {
          const riseFromBase = Math.max(0, luma - this.baselineLuma[b]);
          const suddenRise = Math.max(0, luma - this.prevLuma[b]);
          energy = riseFromBase * 1.15 + suddenRise * 1.25;
        }

        this.energies[b] = Math.min(1, energy);
        totalEnergy += this.energies[b];

        const above = energy > threshold;
        const resetBelow = energy < threshold * 0.62;

        if (above && !this.wasAbove[b] && (nowMs - this.lastTriggerMs[b] >= this.cooldownMs)) {
          this.lastTriggerMs[b] = nowMs;
          this.wasAbove[b] = 1;
          this.flashDecay[b] = 1.0;
          this.linePulse = Math.min(1, this.linePulse + 0.55);

          const overshoot = (energy - threshold) / Math.max(0.08, 0.55 - threshold);
          const velocity = Math.max(0.26, Math.min(1.0, 0.36 + overshoot * 0.64));
          const spanFrac = this.spanMin + ((b + 0.5) / n) * (this.spanMax - this.spanMin);

          triggers.push({ band: b, velocity, spanFrac });
        } else if (resetBelow) {
          this.wasAbove[b] = 0;
        }

        this.flashDecay[b] *= 0.87;
        if (this.flashDecay[b] < 0.01) this.flashDecay[b] = 0;

        this.prevLuma[b] = luma;
        this.prevR[b] = r; this.prevG[b] = g; this.prevB[b] = bl;
      }

      this.linePulse *= 0.90;
      if (this.linePulse < 0.01) this.linePulse = 0;

      if (!this.initialized) {
        this.initialized = true;
      }

      return {
        triggers,
        avgLuma: totalLuma / n,
        avgActivity: Math.min(1, (totalEnergy / n) * 2.5),
      };
    }

    getBandSpanFrac(bandIndex) {
      return this.spanMin + ((bandIndex + 0.5) / this.bandCount) * (this.spanMax - this.spanMin);
    }
  }

  global.PlayheadAnalyzerLib = {
    FrameSampler,
    PlayheadAnalyzer,
    getPlayheadEndpoints,
  };
})(window);
