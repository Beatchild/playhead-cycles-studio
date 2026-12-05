/* ==========================================================================
   The Music Of The Underground (London 12-Line Network + Bonus Tbilisi Metro)
   Inspired by Matthew Wilcock's "The Music Of The London Underground":
   - Every train arrival triggers a pitch assigned to its transit line:
     Eb pentatonic + Db + E across piano, glockenspiel/marimba, Rhodes & synth.
   - 4-Band Light-Mode Editorial Interface:
     1. Top (~35%): Zoomed-in station map that smoothly auto-pans to every
        arriving train with an expanding color-coded circular ripple.
     2. Middle (~36%): Full-city network overview pulsing simultaneously.
     3. Lower-Middle (~18%): Live scrolling arrival log (newest row bold).
     4. Bottom (~11%): Official color & pitch legend for every line.
   ========================================================================== */

(function (global) {
  'use strict';

  const CITIES = {
    london: {
      name: 'London Underground',
      river: [
        [0.02, 0.72], [0.16, 0.66], [0.28, 0.68], [0.40, 0.62],
        [0.50, 0.56], [0.60, 0.54], [0.72, 0.60], [0.85, 0.55], [0.98, 0.57],
      ],
      lines: [
        { id: 'bakerloo',     name: 'Bakerloo',            color: '#B36305', midi: 51, note: 'Eb3', voice: 'feltPiano',    stations: [['Harrow & Wealdstone',0.20,0.16],['Queen\'s Park',0.32,0.34],['Paddington',0.38,0.45],['Oxford Circus',0.47,0.47],['Waterloo',0.52,0.57],['Elephant & Castle',0.55,0.68]] },
        { id: 'central',      name: 'Central',             color: '#E32017', midi: 60, note: 'C4',  voice: 'rhodes',       stations: [['Ealing Broadway',0.12,0.49],['Shepherd\'s Bush',0.26,0.50],['Notting Hill Gate',0.33,0.49],['Oxford Circus',0.47,0.47],['Bank',0.60,0.49],['Liverpool Street',0.64,0.46],['Stratford',0.79,0.40],['Epping',0.89,0.18]] },
        { id: 'circle',       name: 'Circle',              color: '#FFD300', midi: 49, note: 'Db3', voice: 'celesta',      stations: [['Hammersmith',0.24,0.57],['Paddington',0.38,0.45],['King\'s Cross',0.52,0.37],['Liverpool Street',0.64,0.46],['Tower Hill',0.65,0.53],['Victoria',0.45,0.60],['South Kensington',0.36,0.58]] },
        { id: 'district',     name: 'District',            color: '#00782A', midi: 67, note: 'G4',  voice: 'harp',         stations: [['Richmond',0.14,0.72],['Earl\'s Court',0.31,0.60],['South Kensington',0.36,0.58],['Victoria',0.45,0.60],['Westminster',0.50,0.57],['Tower Hill',0.65,0.53],['Mile End',0.74,0.46],['Upminster',0.93,0.44]] },
        { id: 'hammersmith',  name: 'Hammersmith & City',  color: '#F3A9BB', midi: 58, note: 'Bb3', voice: 'celesta',      stations: [['Hammersmith',0.24,0.57],['Paddington',0.38,0.45],['Baker Street',0.43,0.42],['King\'s Cross',0.52,0.37],['Liverpool Street',0.64,0.46],['Barking',0.86,0.45]] },
        { id: 'jubilee',      name: 'Jubilee',             color: '#A0A5A9', midi: 63, note: 'Eb4', voice: 'rhodes',       stations: [['Stanmore',0.24,0.14],['Wembley Park',0.27,0.28],['Baker Street',0.43,0.42],['Green Park',0.45,0.53],['Westminster',0.50,0.57],['Waterloo',0.52,0.57],['London Bridge',0.60,0.56],['Canary Wharf',0.76,0.58],['Stratford',0.79,0.40]] },
        { id: 'metropolitan', name: 'Metropolitan',        color: '#9B0056', midi: 46, note: 'Bb2', voice: 'cello',        stations: [['Uxbridge',0.08,0.32],['Harrow-on-the-Hill',0.19,0.26],['Wembley Park',0.27,0.28],['Baker Street',0.43,0.42],['King\'s Cross',0.52,0.37],['Aldgate',0.66,0.50]] },
        { id: 'northern',     name: 'Northern',            color: '#111114', midi: 48, note: 'C3',  voice: 'feltPiano',    stations: [['Edgware',0.31,0.13],['Camden Town',0.47,0.31],['King\'s Cross',0.52,0.37],['Bank',0.60,0.49],['London Bridge',0.60,0.56],['Elephant & Castle',0.55,0.68],['Clapham Common',0.46,0.77],['Morden',0.39,0.88]] },
        { id: 'piccadilly',   name: 'Piccadilly',          color: '#003688', midi: 70, note: 'Bb4', voice: 'glockenspiel', stations: [['Heathrow T5',0.07,0.66],['Acton Town',0.19,0.54],['South Kensington',0.36,0.58],['Green Park',0.45,0.53],['Piccadilly Circus',0.48,0.50],['King\'s Cross',0.52,0.37],['Finsbury Park',0.56,0.25],['Cockfosters',0.57,0.10]] },
        { id: 'victoria',     name: 'Victoria',            color: '#0098D4', midi: 55, note: 'G3',  voice: 'kalimba',      stations: [['Walthamstow Central',0.72,0.22],['Finsbury Park',0.56,0.25],['King\'s Cross',0.52,0.37],['Oxford Circus',0.47,0.47],['Green Park',0.45,0.53],['Victoria',0.45,0.60],['Vauxhall',0.49,0.66],['Brixton',0.51,0.78]] },
        { id: 'waterloo',     name: 'Waterloo & City',     color: '#95CDBA', midi: 37, note: 'Db2', voice: 'subBass',      stations: [['Waterloo',0.52,0.57],['Bank',0.60,0.49]] },
        { id: 'elizabeth',    name: 'Elizabeth line',      color: '#6950A1', midi: 79, note: 'G5',  voice: 'glockenspiel', stations: [['Heathrow T2/3',0.10,0.63],['Paddington',0.38,0.45],['Tottenham Court Rd',0.49,0.47],['Farringdon',0.56,0.45],['Liverpool Street',0.64,0.46],['Canary Wharf',0.76,0.58],['Abbey Wood',0.91,0.62]] },
      ],
    },
    tbilisi: {
      name: 'Tbilisi Metro',
      river: [
        [0.14, 0.06], [0.22, 0.22], [0.34, 0.38], [0.46, 0.50],
        [0.56, 0.62], [0.68, 0.74], [0.82, 0.88], [0.92, 0.96],
      ],
      lines: [
        { id: 'akhmeteli', name: 'Akhmeteli–Varketili (North)', color: '#E1251B', midi: 55, note: 'G3',  voice: 'feltPiano', stations: [['Akhmeteli Theatre',0.32,0.10],['Sarajishvili',0.33,0.19],['Guramishvili',0.35,0.28],['Ghrmaghele',0.37,0.35],['Didube',0.39,0.42],['Gotsiridze',0.42,0.47],['Nadzaladevi',0.45,0.51],['Station Square',0.46,0.56]] },
        { id: 'varketili', name: 'Akhmeteli–Varketili (South)', color: '#B91C1C', midi: 51, note: 'Eb3', voice: 'rhodes',    stations: [['Station Square',0.46,0.56],['Marjanishvili',0.48,0.61],['Rustaveli',0.45,0.67],['Liberty Square',0.51,0.72],['Avlabari',0.59,0.73],['300 Aragveli',0.66,0.77],['Isani',0.72,0.80],['Samgori',0.79,0.82],['Varketili',0.87,0.85]] },
        { id: 'saburtalo', name: 'Saburtalo Line (Eastbound)',  color: '#009E49', midi: 63, note: 'Eb4', voice: 'marimba',   stations: [['State University',0.14,0.56],['Vazha-Pshavela',0.21,0.55],['Delisi',0.28,0.54],['Medical University',0.34,0.55],['Technical University',0.39,0.57],['Tsereteli',0.43,0.55],['Station Square',0.46,0.56]] },
        { id: 'saburtaloW', name: 'Saburtalo Line (Westbound)', color: '#10B981', midi: 70, note: 'Bb4', voice: 'feltPiano', stations: [['Station Square',0.46,0.56],['Tsereteli',0.43,0.55],['Technical University',0.39,0.57],['Medical University',0.34,0.55],['Delisi',0.28,0.54],['Vazha-Pshavela',0.21,0.55],['State University',0.14,0.56]] },
        { id: 'mtkvari',   name: 'Central Interchange Pulse',   color: '#6950A1', midi: 60, note: 'C4',  voice: 'cello',     stations: [['Didube',0.39,0.42],['Station Square',0.46,0.56],['Rustaveli',0.45,0.67],['Liberty Square',0.51,0.72]] },
        { id: 'express',   name: 'Evening Express Chimes',      color: '#0098D4', midi: 67, note: 'G4',  voice: 'marimba',   stations: [['Akhmeteli Theatre',0.32,0.10],['Delisi',0.28,0.54],['Rustaveli',0.45,0.67],['Varketili',0.87,0.85]] },
      ],
    },
  };

  class MetroMusicEngine {
    constructor() {
      this.cityId = 'london';
      this.speed = 4; // 4x speed like Matthew's post
      this.simClockSec = 16 * 3600 + 18 * 60; // 04:18:00 PM
      this.elapsedSec = 0;
      this.duration = 45; // loop marker for transport scrubber

      // Smooth auto-panning zoom camera center (normalized 0..1)
      this.camX = 0.48;
      this.camY = 0.50;
      this.targetCamX = 0.48;
      this.targetCamY = 0.50;

      this.ripples = [];     // { x, y, color, radius, alpha, station }
      this.arrivalLog = [];  // latest 14 arrivals
      this.nextEventTimer = 0.25;
      this.rand = mulberry32(20260820);
      this.mutedLines = new Set();
    }

    setCity(id) {
      if (!CITIES[id]) return;
      this.cityId = id;
      this.mutedLines.clear();
      this.reset();
    }

    setSpeed(mult) {
      this.speed = Math.max(1, Math.min(8, mult));
    }

    toggleLineMute(lineId) {
      if (this.mutedLines.has(lineId)) this.mutedLines.delete(lineId);
      else this.mutedLines.add(lineId);
    }

    getLines() {
      return CITIES[this.cityId].lines;
    }

    reset() {
      this.elapsedSec = 0;
      this.simClockSec = 16 * 3600 + 18 * 60;
      this.ripples = [];
      this.arrivalLog = [];
      this.nextEventTimer = 0.12;
      this.camX = 0.48; this.camY = 0.52;
      this.targetCamX = 0.48; this.targetCamY = 0.52;
    }

    _formatClock(sec) {
      const total = Math.floor(sec) % 86400;
      const h24 = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      const ampm = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} ${ampm}`;
    }

    advanceAndTrigger(dtSec, audioEngine, midiRecorder, onNoteFired) {
      this.elapsedSec = (this.elapsedSec + dtSec) % this.duration;
      this.simClockSec += dtSec * this.speed;

      // Smooth spring camera pan toward latest arriving station
      const panRate = 1 - Math.exp(-dtSec * 4.5);
      this.camX += (this.targetCamX - this.camX) * panRate;
      this.camY += (this.targetCamY - this.camY) * panRate;

      // Update active station ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.radius += dtSec * 42;
        r.alpha -= dtSec * 0.68;
        if (r.alpha <= 0.01) this.ripples.splice(i, 1);
      }

      audioEngine.modulateDrone(true, 0.45, Math.min(1, this.ripples.length * 0.14), dtSec);

      // Emit realistic Poisson-like train arrivals scaled by playback speed (1x..8x)
      this.nextEventTimer -= dtSec * (this.speed / 4);
      if (this.nextEventTimer <= 0) {
        const city = CITIES[this.cityId];
        const line = city.lines[Math.floor(this.rand() * city.lines.length)];
        const stIdx = Math.floor(this.rand() * line.stations.length);
        const st = line.stations[stIdx];
        // Pick destination terminus at either end of the line
        const dest = (this.rand() > 0.5)
          ? line.stations[line.stations.length - 1][0]
          : line.stations[0][0];

        const [stationName, sx, sy] = st;
        this.targetCamX = sx;
        this.targetCamY = sy;

        const isMuted = this.mutedLines.has(line.id);
        this.ripples.push({
          x: sx, y: sy, color: line.color, radius: 4, alpha: isMuted ? 0.3 : 1.0, station: stationName,
        });

        this.arrivalLog.unshift({
          timeStr: this._formatClock(this.simClockSec),
          station: stationName,
          dest: dest === stationName ? 'Terminus' : dest,
          lineName: line.name,
          color: line.color,
          note: line.note,
        });
        if (this.arrivalLog.length > 14) this.arrivalLog.pop();

        if (!isMuted) {
          const pan = (sx - 0.5) * 1.1;
          const vel = 0.52 + this.rand() * 0.36;
          const dur = audioEngine.triggerNote(line.midi, vel, pan, line.voice, 0);
          midiRecorder.addNote(this.elapsedSec, line.midi, vel, dur, `metro-${line.id}`, `${line.name} [${line.note}]`);
          if (onNoteFired) onNoteFired(line.midi, line.color);
        }

        // Next arrival interval (organic cluster rhythm like real TfL feed)
        this.nextEventTimer = 0.24 + this.rand() * 0.62;
      }
    }

    /**
     * Render the 4-band light-mode editorial Metro interface.
     */
    render(ctx, w, h) {
      const city = CITIES[this.cityId];

      // Crisp gallery white background
      ctx.fillStyle = '#f8f9fb';
      ctx.fillRect(0, 0, w, h);

      const zoomH = Math.round(h * 0.35);
      const mapTop = zoomH;
      const mapH = Math.round(h * 0.36);
      const logTop = mapTop + mapH;
      const logH = Math.round(h * 0.175);
      const legTop = logTop + logH;
      const legH = h - legTop;

      // ---- 1. Top Band: Zoomed-In Auto-Panning Station Map ----
      this._drawTransitMap(ctx, 0, 0, w, zoomH, city, {
        zoom: 3.1,
        centerX: this.camX,
        centerY: this.camY,
        showLabels: true,
        lineWidth: 5.5,
        stationR: 5.2,
      });

      // Divider
      ctx.strokeStyle = '#cfd3dc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, mapTop); ctx.lineTo(w, mapTop);
      ctx.stroke();

      // ---- 2. Middle Band: Full-Network Overview Map ----
      this._drawTransitMap(ctx, 0, mapTop, w, mapH, city, {
        zoom: 1.0,
        centerX: 0.5,
        centerY: 0.5,
        showLabels: false,
        lineWidth: 2.4,
        stationR: 2.3,
      });

      // Tiny city badge top-left of overview
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.strokeStyle = '#d4d8e0';
      ctx.lineWidth = 1;
      ctx.fillRect(10, mapTop + 10, 152, 22);
      ctx.strokeRect(10, mapTop + 10, 152, 22);
      ctx.fillStyle = '#181a20';
      ctx.font = '600 10.5px Inter, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${city.name} · ${this.speed}x`, 18, mapTop + 21);
      ctx.restore();

      // Divider
      ctx.strokeStyle = '#cfd3dc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, logTop); ctx.lineTo(w, logTop);
      ctx.stroke();

      // ---- 3. Lower-Middle Band: Live Scrolling Arrival Log ----
      this._drawArrivalLog(ctx, 0, logTop, w, logH);

      // Divider
      ctx.strokeStyle = '#d8dce4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, legTop); ctx.lineTo(w, legTop);
      ctx.stroke();

      // ---- 4. Bottom Footer: Line Color & Pitch Legend ----
      this._drawLegend(ctx, 0, legTop, w, legH, city);
    }

    _drawTransitMap(ctx, vx, vy, vw, vh, city, opts) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, vy, vw, vh);
      ctx.clip();

      ctx.fillStyle = '#f2f4f7';
      ctx.fillRect(vx, vy, vw, vh);

      const toScreen = (nx, ny) => ({
        x: vx + vw * 0.5 + (nx - opts.centerX) * vw * opts.zoom,
        y: vy + vh * 0.5 + (ny - opts.centerY) * vh * opts.zoom,
      });

      // Subtle map grid roads
      ctx.strokeStyle = 'rgba(180, 188, 200, 0.25)';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 10; g++) {
        const p1 = toScreen(g / 10, 0);
        const p2 = toScreen(g / 10, 1);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        const q1 = toScreen(0, g / 10);
        const q2 = toScreen(1, g / 10);
        ctx.beginPath(); ctx.moveTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.stroke();
      }

      // River (Thames / Mtkvari)
      if (city.river && city.river.length > 1) {
        ctx.strokeStyle = '#d7e3ee';
        ctx.lineWidth = Math.max(8, 12 * opts.zoom * 0.65);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        city.river.forEach(([rx, ry], idx) => {
          const p = toScreen(rx, ry);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      }

      // Draw all colored transit lines
      for (const line of city.lines) {
        const isMuted = this.mutedLines.has(line.id);
        ctx.strokeStyle = line.color;
        ctx.globalAlpha = isMuted ? 0.22 : 0.92;
        ctx.lineWidth = opts.lineWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        line.stations.forEach(([, sx, sy], idx) => {
          const p = toScreen(sx, sy);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Draw stations & labels
      const drawnLabels = new Set();
      for (const line of city.lines) {
        for (const [name, sx, sy] of line.stations) {
          const p = toScreen(sx, sy);
          if (p.x < vx - 20 || p.x > vx + vw + 20 || p.y < vy - 20 || p.y > vy + vh + 20) continue;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#181a20';
          ctx.lineWidth = opts.zoom > 1.5 ? 1.8 : 1.0;
          ctx.beginPath();
          ctx.arc(p.x, p.y, opts.stationR, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();

          if (opts.showLabels && !drawnLabels.has(name)) {
            drawnLabels.add(name);
            ctx.fillStyle = '#14161c';
            ctx.font = '600 10.5px Inter, -apple-system, sans-serif';
            ctx.textBaseline = 'middle';
            ctx.fillText(name, p.x + opts.stationR + 5, p.y - 1);
          }
        }
      }

      // Draw expanding event-driven circular ripples
      for (const r of this.ripples) {
        const p = toScreen(r.x, r.y);
        const rad = r.radius * (opts.zoom > 1.5 ? 1.05 : 0.65);

        ctx.save();
        ctx.fillStyle = hexToRgba(r.color, r.alpha * 0.25);
        ctx.strokeStyle = hexToRgba(r.color, r.alpha * 0.92);
        ctx.lineWidth = opts.zoom > 1.5 ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Solid glowing core dot
        ctx.fillStyle = r.color;
        ctx.globalAlpha = Math.min(1, r.alpha * 1.2);
        ctx.beginPath();
        ctx.arc(p.x, p.y, opts.stationR * 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    _drawArrivalLog(ctx, x, y, w, h) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, w, h);

      const rows = 8;
      const rowH = h / rows;
      const fontSize = Math.max(8.5, Math.min(11.5, Math.round(rowH * 0.62)));

      for (let i = 0; i < rows; i++) {
        const ev = this.arrivalLog[i];
        const ry = y + i * rowH;

        if (i > 0) {
          ctx.strokeStyle = '#eef0f4';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + 8, ry);
          ctx.lineTo(x + w - 8, ry);
          ctx.stroke();
        }
        if (!ev) continue;

        const cy = ry + rowH * 0.54;
        ctx.textBaseline = 'middle';

        // Color bullet
        ctx.fillStyle = ev.color;
        ctx.beginPath();
        ctx.arc(x + 12, cy, 3, 0, Math.PI * 2);
        ctx.fill();

        const isLatest = i === 0;
        ctx.fillStyle = isLatest ? '#0f1116' : '#555b68';
        ctx.font = `${isLatest ? 700 : 400} ${fontSize}px ui-monospace, monospace`;
        ctx.fillText(ev.timeStr, x + 21, cy);

        ctx.font = `${isLatest ? 700 : 500} ${fontSize}px Inter, sans-serif`;
        ctx.fillText(`${ev.station} → ${ev.dest}`, x + Math.min(118, w * 0.24), cy);

        // Line name & Pitch on right
        ctx.textAlign = 'right';
        ctx.fillStyle = '#7b8190';
        ctx.font = `500 ${fontSize - 0.5}px Inter, sans-serif`;
        ctx.fillText(ev.lineName, x + w - 42, cy);

        ctx.fillStyle = isLatest ? '#0f1116' : '#3d424e';
        ctx.font = `700 ${fontSize}px ui-monospace, monospace`;
        ctx.fillText(ev.note, x + w - 10, cy);
        ctx.textAlign = 'left';
      }

      ctx.restore();
    }

    _drawLegend(ctx, x, y, w, h, city) {
      ctx.save();
      ctx.fillStyle = '#f8f9fb';
      ctx.fillRect(x, y, w, h);

      const lines = city.lines;
      const cols = 3;
      const rows = Math.ceil(lines.length / cols);
      const cellW = (w - 20) / cols;
      const cellH = (h - 10) / Math.max(1, rows);
      const fontSize = Math.max(8, Math.min(10.5, Math.round(cellH * 0.52)));

      lines.forEach((line, idx) => {
        const col = Math.floor(idx / rows);
        const row = idx % rows;
        const cx = x + 10 + col * cellW;
        const cy = y + 5 + (row + 0.5) * cellH;
        const isMuted = this.mutedLines.has(line.id);

        ctx.globalAlpha = isMuted ? 0.35 : 1;
        ctx.fillStyle = line.color;
        ctx.fillRect(cx, cy - 4, 8, 8);

        ctx.fillStyle = '#181a20';
        ctx.font = `500 ${fontSize}px Inter, sans-serif`;
        ctx.textBaseline = 'middle';
        ctx.fillText(`${line.name} [${line.note}]`, cx + 13, cy);
      });
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
  }

  function mulberry32(seed) {
    return function () {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  global.PlayheadMetro = {
    MetroMusicEngine,
    CITIES,
  };
})(window);
