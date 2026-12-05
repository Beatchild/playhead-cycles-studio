/* ==========================================================================
   Cinema-Grade Procedural Demo Scenes (3 Scenes)
   1. Countryside Train — sunlit cumulus clouds, atmospheric horizon haze,
      parallax fields, catenary power lines, motion-blurred poles & pylons,
      diagonal country roads, birds, subtle 35mm film grain.
   2. Night Motorway — wet dark multi-lane highway with golden headlights
      and crimson taillight trails + wet road reflections (Cycle Series classic).
   3. Golden Hour Flock — warm amber/violet dusk over shimmering sea with
      a murmuration of birds gliding smoothly across the sky.
   ========================================================================== */

(function (global) {
  'use strict';

  class DemoSceneManager {
    constructor() {
      this.sceneId = 'train'; // 'train' | 'motorway' | 'birds'
      this.time = 0;
      this.duration = 24;

      // Pre-generated subtle 35mm film grain tile (super fast to stamp!)
      this.grainCanvas = document.createElement('canvas');
      this.grainCanvas.width = 160;
      this.grainCanvas.height = 160;
      this._buildGrainTile();

      this._initTrainScene();
      this._initMotorwayScene();
      this._initBirdsScene();
      this._initWavesScene();
      this._initLavaScene();
    }

    _buildGrainTile() {
      const gCtx = this.grainCanvas.getContext('2d');
      const img = gCtx.createImageData(160, 160);
      const d = img.data;
      const rand = mulberry32(9911);
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.floor(rand() * 255);
        d[i] = v; d[i + 1] = v; d[i + 2] = v;
        d[i + 3] = 10; // ultra-subtle organic film grain
      }
      gCtx.putImageData(img, 0, 0);
    }

    _initTrainScene() {
      const rand = mulberry32(42019);
      this.clouds = Array.from({ length: 12 }, (_, i) => ({
        x: (i / 12) * 1.45 - 0.2,
        y: 0.1 + rand() * 0.30,
        scale: 0.75 + rand() * 1.05,
        speed: 0.015 + rand() * 0.014,
        puffs: Array.from({ length: 7 }, (_, j) => ({
          dx: (j - 3) * 26 + (rand() - 0.5) * 22,
          dy: (rand() - 0.5) * 18 - (3 - Math.abs(j - 3)) * 5,
          r: 22 + rand() * 32,
        })),
      }));

      this.hills = Array.from({ length: 20 }, (_, i) => ({
        x: (i / 20) * 1.6,
        w: 0.09 + rand() * 0.12,
        h: 0.025 + rand() * 0.045,
        tone: Math.floor(rand() * 14),
      }));

      this.distantTrees = Array.from({ length: 30 }, (_, i) => ({
        x: (i / 30) * 1.6,
        w: 0.02 + rand() * 0.045,
        h: 0.02 + rand() * 0.042,
        shade: Math.floor(rand() * 16),
      }));

      this.poles = [];
      for (let i = 0; i < 10; i++) {
        this.poles.push({
          x: i * 0.24 + (rand() - 0.5) * 0.014,
          isPylon: i % 4 === 2,
          heightFrac: i % 4 === 2 ? 0.64 : 0.58,
        });
      }

      this.roads = [
        { x: 0.32, width: 0.09 },
        { x: 1.48, width: 0.11 },
      ];

      this.foreground = Array.from({ length: 18 }, (_, i) => ({
        x: i * 0.19 + rand() * 0.11,
        type: rand() > 0.35 ? 'bush' : 'post',
        h: 0.14 + rand() * 0.26,
        w: 0.05 + rand() * 0.09,
        hueShift: (rand() - 0.5) * 16,
      }));

      this.trainBirds = Array.from({ length: 9 }, (_, i) => ({
        x: i * 0.31 + rand() * 0.15,
        y: 0.13 + rand() * 0.22,
        speed: 0.32 + rand() * 0.14,
        wingPhase: rand() * Math.PI * 2,
        size: 5 + rand() * 3.5,
      }));
    }

    _initMotorwayScene() {
      const rand = mulberry32(77312);
      // 6 highway lanes: top 3 moving right->left (amber/white headlights), bottom 3 left->right (crimson taillights)
      this.cars = [];
      for (let lane = 0; lane < 6; lane++) {
        const isTop = lane < 3;
        const count = 4 + Math.floor(rand() * 3);
        const laneSpeed = (0.28 + (lane % 3) * 0.09 + rand() * 0.05) * (isTop ? -1 : 1);
        for (let c = 0; c < count; c++) {
          this.cars.push({
            lane,
            x: (c / count) * 1.5 + rand() * 0.18,
            speed: laneSpeed,
            length: 0.048 + rand() * 0.038,
            isHeadlight: isTop,
            brightness: 0.78 + rand() * 0.22,
          });
        }
      }
      this.streetLamps = Array.from({ length: 7 }, (_, i) => ({
        x: (i / 7) * 1.2 - 0.05,
      }));
    }

    _initBirdsScene() {
      const rand = mulberry32(55821);
      this.flock = Array.from({ length: 34 }, (_, i) => ({
        x: (i / 34) * 1.5 + rand() * 0.12,
        y: 0.12 + rand() * 0.54,
        speed: 0.14 + rand() * 0.14,
        waveAmp: 0.012 + rand() * 0.025,
        waveFreq: 0.7 + rand() * 1.2,
        phase: rand() * Math.PI * 2,
        size: 5 + rand() * 7.5,
        depth: 0.45 + rand() * 0.55,
      }));
    }

    _initWavesScene() {
      const rand = mulberry32(31415);
      // Organic breaking wave fronts rushing top-to-bottom across black water
      this.waveFronts = Array.from({ length: 7 }, (_, i) => ({
        y: (i / 7) * 1.4,
        speed: 0.14 + rand() * 0.06,
        amp: 0.025 + rand() * 0.035,
        freq: 2.2 + rand() * 2.4,
        phase: rand() * Math.PI * 2,
        thickness: 0.035 + rand() * 0.055,
      }));
      this.foamSpecks = Array.from({ length: 75 }, () => ({
        x: rand(),
        y: rand() * 1.3,
        speed: 0.11 + rand() * 0.09,
        r: 2 + rand() * 9,
        alpha: 0.18 + rand() * 0.45,
      }));
    }

    _initLavaScene() {
      const rand = mulberry32(90901);
      // Cooled basalt rock chunks drifting along incandescent magma streams
      this.lavaChunks = Array.from({ length: 34 }, (_, i) => ({
        x: (i / 34) * 1.15 - 0.07 + (rand() - 0.5) * 0.1,
        y: rand() * 1.4,
        speed: 0.09 + rand() * 0.07,
        rx: 0.025 + rand() * 0.06,
        ry: 0.02 + rand() * 0.05,
        rot: rand() * Math.PI,
        rotSpeed: (rand() - 0.5) * 0.25,
        sides: 5 + Math.floor(rand() * 4),
        jitter: Array.from({ length: 9 }, () => 0.65 + rand() * 0.5),
      }));
    }

    setScene(id) {
      if (['train', 'motorway', 'birds', 'waves', 'lava'].includes(id)) {
        this.sceneId = id;
        this.time = 0;
      }
    }

    reset() { this.time = 0; }

    advance(dt) {
      this.time = (this.time + dt) % this.duration;
    }

    render(ctx, w, h) {
      if (this.sceneId === 'motorway') {
        this._renderMotorway(ctx, w, h);
      } else if (this.sceneId === 'birds') {
        this._renderBirds(ctx, w, h);
      } else if (this.sceneId === 'waves') {
        this._renderWaves(ctx, w, h);
      } else if (this.sceneId === 'lava') {
        this._renderLava(ctx, w, h);
      } else {
        this._renderTrain(ctx, w, h);
      }

      // Subtle animated 35mm organic film grain overlay
      ctx.save();
      const ox = Math.floor((this.time * 137) % 80);
      const oy = Math.floor((this.time * 93) % 80);
      const pat = ctx.createPattern(this.grainCanvas, 'repeat');
      if (pat) {
        ctx.translate(-ox, -oy);
        ctx.fillStyle = pat;
        ctx.fillRect(ox, oy, w, h);
      }
      ctx.restore();
    }

    /* -------------------- Scene 1: Countryside Train -------------------- */
    _renderTrain(ctx, w, h) {
      const t = this.time;
      const horizonY = h * 0.585;

      // 1. Rich cinematic sky gradient with subtle warm daylight horizon haze
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, '#1f4772');
      skyGrad.addColorStop(0.45, '#467ba8');
      skyGrad.addColorStop(0.82, '#8eb3ca');
      skyGrad.addColorStop(1, '#d3dfe2');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, horizonY + 2);

      // Soft sun glow high left
      const sunGlow = ctx.createRadialGradient(w * 0.18, h * 0.16, 10, w * 0.18, h * 0.16, w * 0.45);
      sunGlow.addColorStop(0, 'rgba(255, 248, 228, 0.28)');
      sunGlow.addColorStop(1, 'rgba(255, 248, 228, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, w, horizonY);

      // 2. Painterly cumulus clouds (warm sunlit tops, cool shaded bottoms)
      for (const c of this.clouds) {
        const cx = wrap01(c.x + t * c.speed, 1.45) * w - w * 0.22;
        const cy = c.y * h;
        // Underside shadow
        for (const p of c.puffs) {
          const px = cx + p.dx * c.scale * (w / 960);
          const py = cy + (p.dy + 9) * c.scale * (h / 540);
          const pr = p.r * c.scale * (w / 960);
          const sGrad = ctx.createRadialGradient(px, py, pr * 0.08, px, py, pr);
          sGrad.addColorStop(0, 'rgba(155, 178, 198, 0.48)');
          sGrad.addColorStop(1, 'rgba(155, 178, 198, 0)');
          ctx.fillStyle = sGrad;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
        // Sunlit top
        for (const p of c.puffs) {
          const px = cx + p.dx * c.scale * (w / 960);
          const py = cy + p.dy * c.scale * (h / 540);
          const pr = p.r * c.scale * (w / 960);
          const grad = ctx.createRadialGradient(px - pr * 0.18, py - pr * 0.22, pr * 0.05, px, py, pr);
          grad.addColorStop(0, 'rgba(255, 253, 248, 0.88)');
          grad.addColorStop(0.58, 'rgba(235, 240, 244, 0.62)');
          grad.addColorStop(1, 'rgba(200, 214, 226, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Soft blue-grey distant hills (atmospheric depth)
      for (const hl of this.hills) {
        const hx = wrap01(hl.x + t * 0.032, 1.6) * w - w * 0.3;
        ctx.fillStyle = `rgba(${104 + hl.tone}, ${124 + hl.tone}, ${112 + hl.tone}, 0.55)`;
        ctx.beginPath();
        ctx.ellipse(hx, horizonY + 4, hl.w * w, hl.h * h, 0, Math.PI, 0);
        ctx.fill();
      }

      // 4. Sunlit fields & speed-streaked crop bands
      const fieldGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      fieldGrad.addColorStop(0, '#8d9856');
      fieldGrad.addColorStop(0.18, '#73823d');
      fieldGrad.addColorStop(0.58, '#4a5a23');
      fieldGrad.addColorStop(1, '#263012');
      ctx.fillStyle = fieldGrad;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      ctx.fillStyle = 'rgba(202, 188, 98, 0.24)';
      ctx.fillRect(0, horizonY + h * 0.025, w, h * 0.042);
      ctx.fillStyle = 'rgba(138, 150, 62, 0.22)';
      ctx.fillRect(0, horizonY + h * 0.105, w, h * 0.052);

      // Horizon atmospheric mist blend
      const mist = ctx.createLinearGradient(0, horizonY - h * 0.04, 0, horizonY + h * 0.04);
      mist.addColorStop(0, 'rgba(215, 226, 230, 0)');
      mist.addColorStop(0.5, 'rgba(215, 226, 230, 0.34)');
      mist.addColorStop(1, 'rgba(215, 226, 230, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, horizonY - h * 0.04, w, h * 0.08);

      // 5. Distant treeline clusters
      for (const tr of this.distantTrees) {
        const tx = wrap01(tr.x + t * 0.075, 1.6) * w - w * 0.3;
        ctx.fillStyle = `rgb(${40 + tr.shade}, ${56 + tr.shade}, ${30 + tr.shade})`;
        ctx.beginPath();
        ctx.ellipse(tx, horizonY + 2, tr.w * w * 0.65, tr.h * h, 0, Math.PI, 0);
        ctx.fill();
      }

      // 6. Sweeping diagonal country roads
      for (const road of this.roads) {
        const rx = wrap01(road.x + t * 0.22, 2.2) * w - w * 0.4;
        const topX = rx + w * 0.22;
        const botX = rx - w * 0.28;
        const rw = road.width * w;

        const roadGrad = ctx.createLinearGradient(0, horizonY, 0, h);
        roadGrad.addColorStop(0, '#9fa5a2');
        roadGrad.addColorStop(0.5, '#767d7b');
        roadGrad.addColorStop(1, '#4c5150');
        ctx.fillStyle = roadGrad;
        ctx.beginPath();
        ctx.moveTo(topX - rw * 0.09, horizonY + 1);
        ctx.lineTo(topX + rw * 0.09, horizonY + 1);
        ctx.lineTo(botX + rw * 1.35, h);
        ctx.lineTo(botX - rw * 0.78, h);
        ctx.closePath();
        ctx.fill();
      }

      // 7. Overhead catenary power lines
      const poleSpan = 2.4;
      const poleSpeed = 0.36;
      const sortedPoles = this.poles
        .map((p) => ({
          ...p,
          screenX: (wrap01(p.x + t * poleSpeed, poleSpan) - 0.2) * w,
        }))
        .sort((a, b) => a.screenX - b.screenX);

      ctx.strokeStyle = 'rgba(24, 30, 38, 0.5)';
      ctx.lineWidth = Math.max(1.1, w / 720);
      for (let i = 0; i < sortedPoles.length - 1; i++) {
        const a = sortedPoles[i];
        const b = sortedPoles[i + 1];
        if (b.screenX - a.screenX > w * 0.55) continue;
        for (let wire = 0; wire < 2; wire++) {
          const yA = h * (0.24 + wire * 0.044);
          const midX = (a.screenX + b.screenX) * 0.5;
          ctx.beginPath();
          ctx.moveTo(a.screenX, yA);
          ctx.quadraticCurveTo(midX, yA + h * 0.038, b.screenX, yA);
          ctx.stroke();
        }
      }

      // 8. Utility poles & lattice pylons (horizontal motion blur)
      for (const p of sortedPoles) {
        const px = p.screenX;
        if (px < -w * 0.15 || px > w * 1.15) continue;
        const topY = h * (1 - p.heightFrac) * 0.45;
        const botY = h * 0.94;

        if (p.isPylon) {
          ctx.save();
          ctx.strokeStyle = 'rgba(28, 32, 36, 0.68)';
          ctx.fillStyle = 'rgba(28, 32, 36, 0.5)';
          ctx.lineWidth = Math.max(1.8, w / 380);
          ctx.beginPath();
          ctx.moveTo(px - w * 0.008, topY);
          ctx.lineTo(px + w * 0.008, topY);
          ctx.lineTo(px + w * 0.024, botY);
          ctx.lineTo(px - w * 0.024, botY);
          ctx.closePath();
          ctx.stroke();
          ctx.fillRect(px - w * 0.032, topY + h * 0.06, w * 0.064, h * 0.011);
          ctx.fillRect(px - w * 0.025, topY + h * 0.145, w * 0.05, h * 0.011);
          ctx.restore();
        } else {
          const poleW = Math.max(5, w * 0.01);
          const poleGrad = ctx.createLinearGradient(px - poleW * 2.4, 0, px + poleW * 2.4, 0);
          poleGrad.addColorStop(0, 'rgba(30, 28, 24, 0)');
          poleGrad.addColorStop(0.32, 'rgba(28, 26, 22, 0.62)');
          poleGrad.addColorStop(0.5, 'rgba(20, 18, 16, 0.92)');
          poleGrad.addColorStop(0.68, 'rgba(28, 26, 22, 0.62)');
          poleGrad.addColorStop(1, 'rgba(30, 28, 24, 0)');
          ctx.fillStyle = poleGrad;
          ctx.fillRect(px - poleW * 2.4, topY, poleW * 4.8, botY - topY);
          ctx.fillStyle = 'rgba(22, 22, 22, 0.72)';
          ctx.fillRect(px - poleW * 3.5, topY + h * 0.048, poleW * 7, Math.max(4, h * 0.013));
        }
      }

      // 9. Sky birds
      for (const b of this.trainBirds) {
        const bx = (wrap01(b.x + t * b.speed, 2.8) - 0.1) * w;
        const by = b.y * h + Math.sin(t * 3 + b.wingPhase) * 8;
        if (bx < -30 || bx > w + 30) continue;
        const flap = Math.sin(t * 14 + b.wingPhase) * b.size * 0.7;
        ctx.strokeStyle = 'rgba(20, 26, 36, 0.85)';
        ctx.lineWidth = Math.max(1.6, w / 520);
        ctx.beginPath();
        ctx.moveTo(bx - b.size * 1.4, by - flap);
        ctx.quadraticCurveTo(bx - b.size * 0.4, by - b.size * 0.6, bx, by);
        ctx.quadraticCurveTo(bx + b.size * 0.4, by - b.size * 0.6, bx + b.size * 1.4, by - flap);
        ctx.stroke();
      }

      // 10. Fast foreground shrubs & roadside markers
      for (const fg of this.foreground) {
        const fx = (wrap01(fg.x + t * 0.68, 3.4) - 0.2) * w;
        if (fx < -w * 0.25 || fx > w * 1.25) continue;
        if (fg.type === 'bush') {
          const bw = fg.w * w * 1.55;
          const bh = fg.h * h;
          const by = h - bh * 0.44;
          const bGrad = ctx.createRadialGradient(fx, by, bw * 0.08, fx, by, bw * 0.85);
          bGrad.addColorStop(0, `rgba(${30 + fg.hueShift}, ${44 + fg.hueShift}, 18, 0.92)`);
          bGrad.addColorStop(0.55, `rgba(${38 + fg.hueShift}, ${52 + fg.hueShift}, 20, 0.6)`);
          bGrad.addColorStop(1, 'rgba(26, 36, 14, 0)');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.ellipse(fx, by, bw, bh * 0.68, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const pw = Math.max(7, w * 0.015);
          const ph = fg.h * h * 0.82;
          ctx.fillStyle = 'rgba(222, 226, 218, 0.62)';
          ctx.fillRect(fx - pw * 0.5, h - ph, pw, ph);
          ctx.fillStyle = 'rgba(30, 30, 28, 0.75)';
          ctx.fillRect(fx - pw * 0.5, h - ph, pw, ph * 0.22);
        }
      }

      this._drawVignette(ctx, w, h, 0.28);
    }

    /* -------------------- Scene 2: Night Motorway (Wet Rain) -------------------- */
    _renderMotorway(ctx, w, h) {
      const t = this.time;

      // Dark rain-slicked midnight asphalt
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#070910');
      bg.addColorStop(0.14, '#111520');
      bg.addColorStop(0.5, '#151924');
      bg.addColorStop(0.86, '#111520');
      bg.addColorStop(1, '#070910');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle overhead streetlamp pools
      for (const lamp of this.streetLamps) {
        const lx = lamp.x * w;
        const pool = ctx.createRadialGradient(lx, h * 0.5, 4, lx, h * 0.5, w * 0.16);
        pool.addColorStop(0, 'rgba(255, 198, 125, 0.10)');
        pool.addColorStop(1, 'rgba(255, 198, 125, 0)');
        ctx.fillStyle = pool;
        ctx.fillRect(lx - w * 0.18, 0, w * 0.36, h);
      }

      // Highway road edges & central median divider
      const topEdge = h * 0.12;
      const botEdge = h * 0.88;
      const midY = h * 0.5;
      const laneH = (botEdge - topEdge) / 6;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, topEdge); ctx.lineTo(w, topEdge);
      ctx.moveTo(0, botEdge); ctx.lineTo(w, botEdge);
      ctx.stroke();

      // Dashed lane dividers
      ctx.save();
      ctx.setLineDash([28, 32]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.6;
      for (let i = 1; i < 6; i++) {
        if (i === 3) continue;
        const ly = topEdge + i * laneH;
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(w, ly);
        ctx.stroke();
      }
      ctx.restore();

      // Double amber central barrier
      ctx.fillStyle = 'rgba(255, 168, 52, 0.32)';
      ctx.fillRect(0, midY - 4, w, 2.5);
      ctx.fillRect(0, midY + 2, w, 2.5);

      // Cars with glowing headlight cones / crimson taillight trails
      for (const car of this.cars) {
        const cx = (wrap01(car.x + t * car.speed, 1.5) - 0.25) * w;
        const cy = topEdge + (car.lane + 0.5) * laneH;
        const cw = car.length * w;
        const ch = laneH * 0.44;

        if (car.isHeadlight) {
          // Warm headlight beam cast forward (leftward)
          const beam = ctx.createLinearGradient(cx - cw * 1.9, cy, cx - cw * 0.4, cy);
          beam.addColorStop(0, 'rgba(255, 232, 185, 0)');
          beam.addColorStop(1, `rgba(255, 238, 200, ${0.42 * car.brightness})`);
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(cx - cw * 0.45, cy - ch * 0.45);
          ctx.lineTo(cx - cw * 1.95, cy - ch * 1.05);
          ctx.lineTo(cx - cw * 1.95, cy + ch * 1.05);
          ctx.lineTo(cx - cw * 0.45, cy + ch * 0.45);
          ctx.closePath();
          ctx.fill();

          // Car chassis silhouette
          ctx.fillStyle = 'rgba(28, 34, 48, 0.92)';
          roundRect(ctx, cx - cw * 0.5, cy - ch * 0.5, cw, ch, 6);
          ctx.fill();

          // Bright twin headlights
          ctx.save();
          ctx.shadowColor = '#ffe4a8';
          ctx.shadowBlur = 16;
          ctx.fillStyle = '#fff9e6';
          ctx.beginPath();
          ctx.arc(cx - cw * 0.48, cy - ch * 0.28, 3.6, 0, Math.PI * 2);
          ctx.arc(cx - cw * 0.48, cy + ch * 0.28, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          // Crimson taillight streak trailing behind (leftward)
          const trail = ctx.createLinearGradient(cx - cw * 1.8, cy, cx - cw * 0.4, cy);
          trail.addColorStop(0, 'rgba(255, 32, 64, 0)');
          trail.addColorStop(1, `rgba(255, 44, 78, ${0.48 * car.brightness})`);
          ctx.fillStyle = trail;
          ctx.fillRect(cx - cw * 1.8, cy - ch * 0.42, cw * 1.4, ch * 0.84);

          // Car chassis silhouette
          ctx.fillStyle = 'rgba(26, 30, 42, 0.92)';
          roundRect(ctx, cx - cw * 0.5, cy - ch * 0.5, cw, ch, 6);
          ctx.fill();

          // Glowing ruby taillights
          ctx.save();
          ctx.shadowColor = '#ff2448';
          ctx.shadowBlur = 16;
          ctx.fillStyle = '#ff5470';
          ctx.beginPath();
          ctx.arc(cx - cw * 0.46, cy - ch * 0.28, 3.6, 0, Math.PI * 2);
          ctx.arc(cx - cw * 0.46, cy + ch * 0.28, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      this._drawVignette(ctx, w, h, 0.36);
    }

    /* -------------------- Scene 3: Golden Hour Flock -------------------- */
    _renderBirds(ctx, w, h) {
      const t = this.time;
      const seaY = h * 0.74;

      // Golden-hour dusk sky (deep indigo -> rose magenta -> warm apricot horizon)
      const sky = ctx.createLinearGradient(0, 0, 0, seaY);
      sky.addColorStop(0, '#181e3c');
      sky.addColorStop(0.38, '#4e3c6b');
      sky.addColorStop(0.72, '#c86f6b');
      sky.addColorStop(1, '#f4ba7c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, seaY + 2);

      // Setting sun orb & warm reflection
      const sunX = w * 0.32;
      const sunY = seaY - h * 0.04;
      const sunHalo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, w * 0.32);
      sunHalo.addColorStop(0, 'rgba(255, 240, 200, 0.85)');
      sunHalo.addColorStop(0.25, 'rgba(255, 190, 120, 0.35)');
      sunHalo.addColorStop(1, 'rgba(255, 150, 90, 0)');
      ctx.fillStyle = sunHalo;
      ctx.fillRect(0, 0, w, seaY);

      // Shimmering ocean water
      const sea = ctx.createLinearGradient(0, seaY, 0, h);
      sea.addColorStop(0, '#3a2b46');
      sea.addColorStop(0.45, '#1f1d35');
      sea.addColorStop(1, '#101222');
      ctx.fillStyle = sea;
      ctx.fillRect(0, seaY, w, h - seaY);

      // Gentle sun glints rippling on water
      for (let r = 0; r < 18; r++) {
        const frac = r / 18;
        const ry = seaY + frac * (h - seaY);
        const rw = (22 + frac * 110) * (0.7 + 0.3 * Math.sin(t * 3 + r * 1.7));
        const rx = sunX + Math.sin(t * 1.4 + r * 2.1) * (10 + frac * 35);
        ctx.fillStyle = `rgba(255, 204, 138, ${0.42 * (1 - frac * 0.7)})`;
        ctx.fillRect(rx - rw * 0.5, ry, rw, 2.2);
      }

      // Gliding murmuration of silhouetted birds
      for (const b of this.flock) {
        const bx = (wrap01(b.x + t * b.speed, 1.5) - 0.25) * w;
        const by = (b.y + Math.sin(t * b.waveFreq + b.phase) * b.waveAmp) * h;
        const flap = Math.sin(t * (9 + b.speed * 18) + b.phase) * b.size * 0.78;
        ctx.strokeStyle = `rgba(18, 14, 28, ${0.55 + b.depth * 0.42})`;
        ctx.lineWidth = Math.max(1.8, b.size * 0.24);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx - b.size * 1.5, by - flap);
        ctx.quadraticCurveTo(bx - b.size * 0.45, by - b.size * 0.55, bx, by);
        ctx.quadraticCurveTo(bx + b.size * 0.45, by - b.size * 0.55, bx + b.size * 1.5, by - flap);
        ctx.stroke();
      }

      this._drawVignette(ctx, w, h, 0.25);
    }

    /* -------------------- Scene 4: Ocean Waves (Top-Down Surf) -------------------- */
    _renderWaves(ctx, w, h) {
      const t = this.time;

      // Deep matte charcoal-slate black volcanic ocean water
      const sea = ctx.createLinearGradient(0, 0, 0, h);
      sea.addColorStop(0, '#0a0e14');
      sea.addColorStop(0.5, '#111720');
      sea.addColorStop(1, '#090c11');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 0, w, h);

      // Subtle trailing foam specks across the dark water
      for (const sp of this.foamSpecks) {
        const sy = (wrap01(sp.y + t * sp.speed, 1.3) - 0.15) * h;
        const sx = (sp.x + Math.sin(t * 0.9 + sp.y * 8) * 0.015) * w;
        const g = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, sp.r * (w / 640));
        g.addColorStop(0, `rgba(235, 242, 248, ${sp.alpha})`);
        g.addColorStop(1, 'rgba(200, 215, 228, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, sp.r * (w / 640), 0, Math.PI * 2);
        ctx.fill();
      }

      // Breaking bright white surf wave bands rushing top-to-bottom
      for (const wf of this.waveFronts) {
        const baseY = (wrap01(wf.y + t * wf.speed, 1.4) - 0.2) * h;
        const bandH = wf.thickness * h;

        // Soft trailing lacy foam sheet behind wave crest
        ctx.save();
        ctx.beginPath();
        const segs = 32;
        for (let i = 0; i <= segs; i++) {
          const fx = i / segs;
          const crestOffset =
            Math.sin(fx * Math.PI * wf.freq + t * 1.4 + wf.phase) * wf.amp * h +
            Math.sin(fx * Math.PI * 7.5 - t * 2.1 + wf.phase) * wf.amp * h * 0.35;
          const x = fx * w;
          const y = baseY + crestOffset;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = segs; i >= 0; i--) {
          const fx = i / segs;
          const trailOffset =
            Math.sin(fx * Math.PI * wf.freq + t * 1.1 + wf.phase) * wf.amp * h * 0.6;
          ctx.lineTo(fx * w, baseY + trailOffset - bandH * 1.85);
        }
        ctx.closePath();

        const foamGrad = ctx.createLinearGradient(0, baseY - bandH * 2, 0, baseY + bandH * 0.5);
        foamGrad.addColorStop(0, 'rgba(205, 220, 232, 0)');
        foamGrad.addColorStop(0.55, 'rgba(225, 235, 244, 0.38)');
        foamGrad.addColorStop(0.92, 'rgba(250, 252, 255, 0.92)');
        foamGrad.addColorStop(1, 'rgba(255, 255, 255, 0.98)');
        ctx.fillStyle = foamGrad;
        ctx.fill();

        // Crisp glowing leading surf ridge
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = Math.max(2.5, h * 0.009);
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const fx = i / segs;
          const crestOffset =
            Math.sin(fx * Math.PI * wf.freq + t * 1.4 + wf.phase) * wf.amp * h +
            Math.sin(fx * Math.PI * 7.5 - t * 2.1 + wf.phase) * wf.amp * h * 0.35;
          const x = fx * w;
          const y = baseY + crestOffset;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      this._drawVignette(ctx, w, h, 0.32);
    }

    /* -------------------- Scene 5: Molten Lava Flow -------------------- */
    _renderLava(ctx, w, h) {
      const t = this.time;

      // Glowing molten volcanic channel background
      const base = ctx.createLinearGradient(0, 0, w, 0);
      base.addColorStop(0, '#2a0804');
      base.addColorStop(0.22, '#9e1c06');
      base.addColorStop(0.48, '#ff5908');
      base.addColorStop(0.66, '#ff9814');
      base.addColorStop(0.84, '#b82008');
      base.addColorStop(1, '#260704');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Undulating incandescent magma currents flowing downward
      for (let i = 0; i < 9; i++) {
        const cx = ((i + 0.5) / 9) * w + Math.sin(t * 0.8 + i * 1.7) * w * 0.04;
        const cy = (wrap01(i * 0.17 + t * 0.11, 1.4) - 0.2) * h;
        const r = w * (0.12 + (i % 3) * 0.05);
        const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
        g.addColorStop(0, 'rgba(255, 232, 115, 0.82)');
        g.addColorStop(0.45, 'rgba(255, 104, 12, 0.52)');
        g.addColorStop(1, 'rgba(180, 22, 4, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 0.65, r * 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dark jagged cooled basalt rock islands drifting down the magma river
      for (const ch of this.lavaChunks) {
        const cx = (ch.x + Math.sin(t * 0.6 + ch.y * 5) * 0.012) * w;
        const cy = (wrap01(ch.y + t * ch.speed, 1.4) - 0.2) * h;
        const rx = ch.rx * w;
        const ry = ch.ry * h;
        const rot = ch.rot + t * ch.rotSpeed;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.beginPath();
        for (let s = 0; s < ch.sides; s++) {
          const a = (s / ch.sides) * Math.PI * 2;
          const j = ch.jitter[s];
          const px = Math.cos(a) * rx * j;
          const py = Math.sin(a) * ry * j;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        // Warm glowing ember rim around basalt rock
        ctx.shadowColor = '#ff720a';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#181314';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 140, 32, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      this._drawVignette(ctx, w, h, 0.35);
    }

    _drawVignette(ctx, w, h, strength) {
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, w * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, `rgba(6, 8, 14, ${strength})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrap01(val, span) {
    return ((val % span) + span) % span;
  }

  function mulberry32(seed) {
    return function () {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  global.PlayheadDemo = { DemoSceneManager };
})(window);
