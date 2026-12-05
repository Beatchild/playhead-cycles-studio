/* ==========================================================================
   The Music Of Chess (Inspired by Matthew Wilcock's "The Music Of Chess v2")
   - Exact Tonal Rules:
     * White = Eb Major, Black = G Major
     * Rook: maj7 | Knight: min9 | Bishop: min7 | Queen: maj7#11 | King: 7#9#13
     * Upward chord inversions as pieces advance ranks
     * Captures add #13 tension
     * Pawns play single notes from Eb / G Mixolydian scales
   - Swiss-Editorial White / Black / Hot-Pink Visual Layout:
     * Top Band: Scrolling 5-line geometric graphic score + stationary center
       magenta playhead + Bézier splines + live curved tether line to board
     * Middle Band: Reverse-chronological move/chord log + minimalist 8x8 board
       with hot-pink from/to highlights
     * Bottom Band: Full-width hot-pink scrolling Piano Roll with black bars
   - Built-in iconic bullet/blitz games + paste ANY Chess.com / Lichess PGN!
   ========================================================================== */

(function (global) {
  'use strict';

  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const NOTE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

  const BUILTIN_GAMES = {
    firouzjaCarlsen: {
      title: 'Firouzja2003 vs MagnusCarlsen',
      meta: '1+0 bullet · chess.com · 19 Jul 2023 · won by checkmate',
      pgn: `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O Nbd7 11. g4 b5 12. g5 b4 13. Ne2 Ne8 14. f4 a5 15. f5 a4 16. Nbd4 exd4 17. Nxd4 Bxa2 18. Nc6 Qc7 19. Nxe7+ Kh8 20. g6 b3 21. Bd4 Nef6 22. gxh7 Qxc2+ 23. Qxc2 bxc2 24. Kxc2 Bb3+ 25. Kd2 Bxd1 26. Kxd1 Nxe4 27. Rg1 Ndf6 28. Bd3 Rfe8 29. Nd5 a3 30. bxa3 Rxa3 31. Bxe4 Rxe4 32. Nxf6 Rxd4+ 33. Kc2 gxf6 34. Rg8+ Kxh7`,
    },
    talSacrifice: {
      title: 'Mikhail Tal vs Bent Larsen',
      meta: 'Candidates Semi-Final · 1965 · sharp tactical attack',
      pgn: `1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 e6 5. Nc3 d6 6. Be3 Nf6 7. f4 Be7 8. Qf3 O-O 9. O-O-O Qc7 10. Ndb5 Qb8 11. g4 a6 12. Nd4 Nxd4 13. Bxd4 b5 14. g5 Nd7 15. Bd3 b4 16. Nd5 exd5 17. exd5 f5 18. Rde1 Rf7 19. h4 Bb7 20. Bxf5 Rxf5 21. Rxe7 Ne5 22. Qe4 Qf8 23. fxe5 Rf4 24. Qe3 Rf3 25. Qe2 Qxe7 26. Qxf3 dxe5 27. Re1 Rd8 28. Rxe5 Qd6 29. Qf4 Rf8 30. Qe4`,
    },
    kasparovImmortal: {
      title: 'Garry Kasparov vs Veselin Topalov',
      meta: 'Wijk aan Zee · 1999 · king hunt masterpiece',
      pgn: `1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2`,
    },
  };

  /* -------------------- Minimal Chess Board & SAN Parser -------------------- */
  function createInitialBoard() {
    // 8x8 array: board[rank 0..7 (0=rank 1, 7=rank 8)][file 0..7 (0=a, 7=h)]
    // Piece object: { color: 'w'|'b', type: 'P'|'N'|'B'|'R'|'Q'|'K' }
    const b = Array.from({ length: 8 }, () => Array(8).fill(null));
    const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
    for (let f = 0; f < 8; f++) {
      b[0][f] = { color: 'w', type: back[f] };
      b[1][f] = { color: 'w', type: 'P' };
      b[6][f] = { color: 'b', type: 'P' };
      b[7][f] = { color: 'b', type: back[f] };
    }
    return b;
  }

  function cloneBoard(b) {
    return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  }

  function isPathClear(board, r1, f1, r2, f2) {
    const dr = Math.sign(r2 - r1);
    const df = Math.sign(f2 - f1);
    let r = r1 + dr;
    let f = f1 + df;
    while (r !== r2 || f !== f2) {
      if (board[r][f]) return false;
      r += dr;
      f += df;
    }
    return true;
  }

  function canPieceReach(board, type, color, r1, f1, r2, f2, isCapture) {
    const dr = r2 - r1;
    const df = f2 - f1;
    const adr = Math.abs(dr);
    const adf = Math.abs(df);
    if (type === 'N') return (adr === 2 && adf === 1) || (adr === 1 && adf === 2);
    if (type === 'B') return adr === adf && adr > 0 && isPathClear(board, r1, f1, r2, f2);
    if (type === 'R') return (dr === 0 || df === 0) && (adr + adf > 0) && isPathClear(board, r1, f1, r2, f2);
    if (type === 'Q') return (adr === adf || dr === 0 || df === 0) && (adr + adf > 0) && isPathClear(board, r1, f1, r2, f2);
    if (type === 'K') return adr <= 1 && adf <= 1 && (adr + adf > 0);
    if (type === 'P') {
      const dir = color === 'w' ? 1 : -1;
      if (isCapture) return dr === dir && adf === 1;
      if (df === 0 && dr === dir && !board[r2][f2]) return true;
      const startRank = color === 'w' ? 1 : 6;
      if (df === 0 && r1 === startRank && dr === 2 * dir && !board[r1 + dir][f1] && !board[r2][f2]) return true;
    }
    return false;
  }

  function parsePgnToTimeline(pgnText) {
    // Strip PGN headers & comments (optionally reading clock hints, otherwise realistic bullet deltas)
    const clean = pgnText
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\{[^}]*\}/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\d+\.(\.\.)?/g, ' ')
      .replace(/(1-0|0-1|1\/2-1\/2|\*)/g, ' ')
      .trim();

    const tokens = clean.split(/\s+/).filter(Boolean);
    const board = createInitialBoard();
    const moves = [];
    const rand = mulberry32(tokens.length * 733 + 17);

    let timeSec = 0.4;
    let color = 'w';

    for (let i = 0; i < tokens.length; i++) {
      const raw = tokens[i];
      const san = raw.replace(/[!?]+$/g, '');
      if (!san) continue;

      const isCheck = san.includes('+');
      const isMate = san.includes('#');
      const stripped = san.replace(/[+#]/g, '');

      let fromR = -1, fromF = -1, toR = -1, toF = -1;
      let pieceType = 'P';
      let isCapture = stripped.includes('x');
      let capturedType = null;

      if (stripped === 'O-O' || stripped === '0-0') {
        const rank = color === 'w' ? 0 : 7;
        pieceType = 'K';
        fromR = rank; fromF = 4; toR = rank; toF = 6;
        board[rank][6] = board[rank][4]; board[rank][4] = null;
        board[rank][5] = board[rank][7]; board[rank][7] = null;
      } else if (stripped === 'O-O-O' || stripped === '0-0-0') {
        const rank = color === 'w' ? 0 : 7;
        pieceType = 'K';
        fromR = rank; fromF = 4; toR = rank; toF = 2;
        board[rank][2] = board[rank][4]; board[rank][4] = null;
        board[rank][3] = board[rank][0]; board[rank][0] = null;
      } else {
        let body = stripped;
        let promoType = null;
        const promoIdx = body.indexOf('=');
        if (promoIdx !== -1) {
          promoType = body[promoIdx + 1] || 'Q';
          body = body.slice(0, promoIdx);
        }

        const first = body[0];
        if ('NBRQK'.includes(first)) {
          pieceType = first;
          body = body.slice(1);
        } else {
          pieceType = 'P';
        }

        body = body.replace('x', '');
        const destStr = body.slice(-2);
        const disambig = body.slice(0, -2);
        toF = FILES.indexOf(destStr[0]);
        toR = parseInt(destStr[1], 10) - 1;
        if (toF < 0 || toF > 7 || toR < 0 || toR > 7) {
          color = color === 'w' ? 'b' : 'w';
          continue;
        }

        let reqF = -1, reqR = -1;
        for (const ch of disambig) {
          if (FILES.includes(ch)) reqF = FILES.indexOf(ch);
          else if (ch >= '1' && ch <= '8') reqR = parseInt(ch, 10) - 1;
        }

        // Find matching piece on board
        outer: for (let r = 0; r < 8; r++) {
          if (reqR !== -1 && r !== reqR) continue;
          for (let f = 0; f < 8; f++) {
            if (reqF !== -1 && f !== reqF) continue;
            const cell = board[r][f];
            if (cell && cell.color === color && cell.type === pieceType) {
              if (canPieceReach(board, pieceType, color, r, f, toR, toF, isCapture)) {
                fromR = r; fromF = f;
                break outer;
              }
            }
          }
        }

        if (fromR === -1) {
          color = color === 'w' ? 'b' : 'w';
          continue;
        }

        const targetCell = board[toR][toF];
        if (targetCell) {
          isCapture = true;
          capturedType = targetCell.type;
        } else if (pieceType === 'P' && isCapture) {
          // En passant capture
          capturedType = 'P';
          board[fromR][toF] = null;
        }

        board[toR][toF] = { color, type: promoType || pieceType };
        board[fromR][fromF] = null;
      }

      // Compute realistic bullet move timing delta (0.4s - 1.7s; slower on captures/tactics)
      const delta = Number((0.42 + rand() * 0.85 + (isCapture ? 0.25 : 0) + (isCheck ? 0.18 : 0)).toFixed(1));
      const harmony = mapMoveToHarmony(color, pieceType, toR, toF, isCapture);

      moves.push({
        ply: moves.length + 1,
        moveNum: Math.floor(moves.length / 2) + 1,
        color,
        san,
        pieceType,
        fromR, fromF, toR, toF,
        isCapture,
        capturedType,
        isCheck,
        isMate,
        deltaSec: delta,
        timeSec,
        durationSec: delta,
        boardAfter: cloneBoard(board),
        chordLabel: harmony.label,
        midiNotes: harmony.notes,
        staffY: harmony.staffY,
      });

      timeSec += delta;
      color = color === 'w' ? 'b' : 'w';
    }

    // Set duration of each move to time until next move
    for (let i = 0; i < moves.length - 1; i++) {
      moves[i].durationSec = Math.max(0.25, moves[i + 1].timeSec - moves[i].timeSec);
    }
    if (moves.length) {
      moves[moves.length - 1].durationSec = 2.4;
    }

    return {
      moves,
      totalDuration: Math.max(4, timeSec + 2.6),
    };
  }

  /* -------------------- Exact Matthew Wilcock Jazz Harmony Mapping -------------------- */
  function mapMoveToHarmony(color, pieceType, toR, toF, isCapture) {
    // White = Eb Major (Eb3 = 51), Black = G Major (G3 = 55)
    const keyRoot = color === 'w' ? 51 : 55;
    const progressRank = color === 'w' ? toR : (7 - toR); // 0..7 advancing up board

    if (pieceType === 'P') {
      // Pawns: single notes in Eb or G Mixolydian scale
      const mixo = [0, 2, 4, 5, 7, 9, 10];
      const deg = (toF + progressRank) % mixo.length;
      const oct = progressRank >= 4 ? 12 : 0;
      const note = keyRoot + 12 + mixo[deg] + oct;
      const label = NOTE_NAMES[note % 12];
      return {
        label,
        notes: [note],
        staffY: 0.20 + (1 - (progressRank / 7)) * 0.56,
      };
    }

    // Piece chord qualities from Matthew's exact rules:
    // Rook: I maj7 | Knight: ii min9 | Bishop: iii min7 | Queen: IV maj7#11 | King: V 7#9#13
    const chordSpecs = {
      R: { offset: 0, intervals: [0, 4, 7, 11],         suffix: 'maj7' },
      N: { offset: 2, intervals: [0, 3, 7, 10, 14],     suffix: 'min9' },
      B: { offset: 4, intervals: [0, 3, 7, 10],         suffix: 'min7' },
      Q: { offset: 5, intervals: [0, 4, 7, 11, 18],     suffix: 'maj7#11' },
      K: { offset: 7, intervals: [0, 4, 10, 15, 21],    suffix: '7#9#13' },
    };

    const spec = chordSpecs[pieceType] || chordSpecs.R;
    const rootMidi = keyRoot + spec.offset;
    const notes = spec.intervals.map((iv) => rootMidi + iv);

    // Captures add a #13 (or b7/13 tension)
    let suffix = spec.suffix;
    if (isCapture && !suffix.includes('#13')) {
      notes.push(rootMidi + 21);
      suffix += '#13';
    }

    // Invert chords upward as the piece advances up the board!
    const inversions = Math.floor(progressRank / 2); // 0..3 inversions
    for (let inv = 0; inv < inversions; inv++) {
      notes.sort((a, b) => a - b);
      notes[0] += 12;
    }
    notes.sort((a, b) => a - b);

    const rootName = NOTE_NAMES[rootMidi % 12];
    return {
      label: rootName + suffix,
      notes,
      staffY: 0.16 + (1 - (progressRank / 7)) * 0.64,
    };
  }

  /* -------------------- Chess Visual & Playback Engine -------------------- */
  class ChessMusicEngine {
    constructor() {
      this.gameId = 'firouzjaCarlsen';
      this.title = BUILTIN_GAMES.firouzjaCarlsen.title;
      this.meta = BUILTIN_GAMES.firouzjaCarlsen.meta;
      this.moves = [];
      this.totalDuration = 20;
      this.currentTime = 0;
      this.speed = 1.0;
      this.whiteVoice = 'feltPiano';
      this.blackVoice = 'rhodes';
      this.lastTriggeredPly = -1;
      this.activeBoard = createInitialBoard();
      this.loadBuiltinGame('firouzjaCarlsen');
    }

    loadBuiltinGame(id) {
      const g = BUILTIN_GAMES[id] || BUILTIN_GAMES.firouzjaCarlsen;
      this.gameId = id;
      this.title = g.title;
      this.meta = g.meta;
      const parsed = parsePgnToTimeline(g.pgn);
      this.moves = parsed.moves;
      this.totalDuration = parsed.totalDuration;
      this.reset();
    }

    loadCustomPgn(pgnText, customTitle = 'Custom Chess Game') {
      const parsed = parsePgnToTimeline(pgnText);
      if (!parsed.moves.length) return false;
      this.gameId = 'custom';
      this.title = customTitle;
      this.meta = `${parsed.moves.length} plies · custom PGN`;
      this.moves = parsed.moves;
      this.totalDuration = parsed.totalDuration;
      this.reset();
      return true;
    }

    setSpeed(mult) {
      this.speed = Math.max(0.4, Math.min(2.5, mult));
    }

    setVoices(whiteVoice, blackVoice) {
      if (whiteVoice) this.whiteVoice = whiteVoice;
      if (blackVoice) this.blackVoice = blackVoice;
    }

    reset() {
      this.currentTime = 0;
      this.lastTriggeredPly = -1;
      this.activeBoard = createInitialBoard();
    }

    seek(sec) {
      this.currentTime = Math.max(0, Math.min(this.totalDuration, sec));
      this.lastTriggeredPly = -1;
      this.activeBoard = createInitialBoard();
      for (let i = 0; i < this.moves.length; i++) {
        if (this.moves[i].timeSec <= this.currentTime) {
          this.lastTriggeredPly = i;
          this.activeBoard = this.moves[i].boardAfter;
        } else {
          break;
        }
      }
    }

    advanceAndTrigger(dtSec, audioEngine, midiRecorder, onNoteFired) {
      const prev = this.currentTime;
      let next = prev + dtSec * this.speed;
      if (next >= this.totalDuration) {
        this.reset();
        next = 0;
      }
      this.currentTime = next;

      // Subtle atmospheric jazz drone modulated gently
      audioEngine.modulateDrone(true, 0.35, 0.3, dtSec);

      for (let i = 0; i < this.moves.length; i++) {
        const mv = this.moves[i];
        if (i > this.lastTriggeredPly && mv.timeSec <= next) {
          this.lastTriggeredPly = i;
          this.activeBoard = mv.boardAfter;

          // Trigger jazzy rolled chord using selected White / Black voices
          const voice = mv.color === 'w' ? this.whiteVoice : this.blackVoice;
          const pan = mv.color === 'w' ? -0.25 : 0.25;
          const baseVel = mv.isCapture ? 0.86 : (mv.pieceType === 'P' ? 0.56 : 0.72);
          const trackId = mv.color === 'w' ? 'chess-white' : 'chess-black';
          const trackName = mv.color === 'w' ? 'White (Eb Maj Piano)' : 'Black (G Maj Rhodes)';

          mv.midiNotes.forEach((midi, idx) => {
            const stagger = idx * 0.024; // lush jazz piano roll!
            const dur = Math.min(2.2, Math.max(0.35, mv.durationSec * 1.15));
            audioEngine.triggerNote(midi, baseVel, pan + (idx - 1.5) * 0.08, voice, stagger);
            midiRecorder.addNote(mv.timeSec + stagger, midi, baseVel, dur, trackId, trackName);
            if (idx === mv.midiNotes.length - 1 && onNoteFired) {
              onNoteFired(midi, mv.color === 'w' ? '#ff2bd6' : '#111114', mv.chordLabel);
            }
          });
        }
      }
    }

    /**
     * Render the exact Swiss-editorial 3-band layout (White / Black / Hot-Pink).
     */
    render(ctx, w, h) {
      const pink = '#e619c8';
      const palePink = 'rgba(230, 25, 200, 0.14)';

      // Clean white editorial poster ground
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);

      const pad = Math.round(w * 0.032);
      const headerH = Math.round(h * 0.068);
      const scoreTop = headerH;
      const scoreH = Math.round(h * 0.27);
      const midTop = scoreTop + scoreH + Math.round(h * 0.018);
      const midH = Math.round(h * 0.365);
      const rollTop = midTop + midH + Math.round(h * 0.022);
      const rollH = h - rollTop - pad * 0.45;

      // ---- 1. Header ----
      ctx.save();
      ctx.fillStyle = '#111114';
      ctx.font = `700 ${Math.max(13, Math.round(h * 0.024))}px Inter, -apple-system, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText('The Music Of Chess', pad, headerH * 0.54);

      ctx.textAlign = 'right';
      ctx.font = `600 ${Math.max(10, Math.round(h * 0.0155))}px Inter, -apple-system, sans-serif`;
      ctx.fillText(this.title, w - pad, headerH * 0.40);
      ctx.fillStyle = '#757882';
      ctx.font = `400 ${Math.max(9, Math.round(h * 0.012))}px Inter, -apple-system, sans-serif`;
      ctx.fillText(this.meta, w - pad, headerH * 0.72);
      ctx.restore();

      // Top hairline rule
      ctx.strokeStyle = '#d4d6dc';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, scoreTop);
      ctx.lineTo(w, scoreTop);
      ctx.stroke();

      // ---- 2. Top Band: Scrolling Geometric Graphic Score ----
      const playheadX = w * 0.5;
      const pxPerSec = w * 0.145;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, scoreTop, w, scoreH);
      ctx.clip();

      // 5 faint horizontal staff lines
      ctx.strokeStyle = '#e5e7ec';
      ctx.lineWidth = 1;
      for (let s = 1; s <= 5; s++) {
        const sy = scoreTop + (s / 6) * scoreH;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
        ctx.stroke();
      }

      // Soft grey shadow gradient right of the stationary center magenta playhead
      const pGrad = ctx.createLinearGradient(playheadX, 0, playheadX + 22, 0);
      pGrad.addColorStop(0, 'rgba(230, 25, 200, 0.16)');
      pGrad.addColorStop(1, 'rgba(230, 25, 200, 0)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(playheadX, scoreTop, 22, scoreH);

      // Compute visible glyph positions
      const visible = [];
      for (let i = 0; i < this.moves.length; i++) {
        const mv = this.moves[i];
        const gx = playheadX + (mv.timeSec - this.currentTime) * pxPerSec;
        if (gx < -80 || gx > w + 80) continue;
        const gy = scoreTop + mv.staffY * scoreH;
        visible.push({ mv, gx, gy, index: i });
      }

      // Connecting Bézier splines between consecutive move glyphs
      if (visible.length > 1) {
        ctx.strokeStyle = 'rgba(30, 32, 38, 0.45)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let i = 0; i < visible.length - 1; i++) {
          const a = visible[i];
          const b = visible[i + 1];
          const midX = (a.gx + b.gx) * 0.5;
          if (i === 0) ctx.moveTo(a.gx, a.gy);
          ctx.bezierCurveTo(midX, a.gy, midX, b.gy, b.gx, b.gy);
        }
        ctx.stroke();
      }

      // Draw each geometric piece glyph
      let activeGlyphPos = null;
      for (const item of visible) {
        const { mv, gx, gy, index } = item;
        const isActive = index === this.lastTriggeredPly;
        if (isActive) activeGlyphPos = { gx, gy, mv };
        this._drawScoreGlyph(ctx, gx, gy, mv, Math.max(8, scoreH * 0.09), pxPerSec);
      }

      // Stationary center pink playhead
      ctx.strokeStyle = pink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(playheadX, scoreTop);
      ctx.lineTo(playheadX, scoreTop + scoreH);
      ctx.stroke();

      ctx.restore();

      // Divider under score
      ctx.strokeStyle = '#d4d6dc';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, scoreTop + scoreH);
      ctx.lineTo(w, scoreTop + scoreH);
      ctx.stroke();

      // ---- 3. Middle Band: Split Move/Chord Table (Left) + 8x8 Chessboard (Right) ----
      const boardSize = Math.min(midH * 0.94, (w - pad * 3) * 0.48);
      const boardX = w - pad - boardSize;
      const boardY = midTop + (midH - boardSize) * 0.42;

      const tableX = pad;
      const tableW = Math.max(120, boardX - pad * 1.8);
      const tableY = boardY;
      const tableH = boardSize;

      this._drawMoveTable(ctx, tableX, tableY, tableW, tableH, pink, palePink);
      const activeSqCenter = this._drawChessBoard(ctx, boardX, boardY, boardSize, pink);

      // ---- Live Curved Tether Line from Active Glyph -> Active Chessboard Square! ----
      if (activeGlyphPos && activeSqCenter) {
        ctx.save();
        ctx.strokeStyle = 'rgba(20, 20, 24, 0.52)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(activeGlyphPos.gx, activeGlyphPos.gy);
        const cpY = (activeGlyphPos.gy + activeSqCenter.y) * 0.52;
        ctx.bezierCurveTo(
          activeGlyphPos.gx, cpY,
          activeSqCenter.x, cpY,
          activeSqCenter.x, activeSqCenter.y
        );
        ctx.stroke();

        // Tiny pin dot on destination square
        ctx.fillStyle = '#111114';
        ctx.beginPath();
        ctx.arc(activeSqCenter.x, activeSqCenter.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ---- 4. Bottom Band: Hot-Pink Scrolling MIDI Piano Roll ----
      this._drawPianoRoll(ctx, 0, rollTop, w, rollH, pink);
    }

    _drawScoreGlyph(ctx, x, y, mv, r, pxPerSec) {
      const isWhite = mv.color === 'w';
      ctx.save();
      ctx.fillStyle = isWhite ? '#ffffff' : '#111114';
      ctx.strokeStyle = '#111114';
      ctx.lineWidth = 1.5;

      // Duration tail bar
      const tailLen = Math.min(48, mv.durationSec * pxPerSec * 0.45);
      ctx.strokeStyle = 'rgba(17, 17, 20, 0.35)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + tailLen, y);
      ctx.stroke();
      ctx.strokeStyle = '#111114';

      // Capture pre-accent triangle
      if (mv.isCapture) {
        ctx.beginPath();
        ctx.moveTo(x - r * 1.75, y - r * 0.45);
        ctx.lineTo(x - r * 1.15, y);
        ctx.lineTo(x - r * 1.75, y + r * 0.45);
        ctx.closePath();
        ctx.fillStyle = '#111114';
        ctx.fill();
        ctx.fillStyle = isWhite ? '#ffffff' : '#111114';
      }

      if (mv.pieceType === 'P') {
        // Small circle + rotating stem based on rank progress
        const pr = r * 0.36;
        ctx.beginPath();
        ctx.arc(x, y, pr, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        const ang = (mv.toR / 7) * Math.PI * 1.5 - Math.PI * 0.75;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * r * 0.9, y + Math.sin(ang) * r * 0.9);
        ctx.stroke();
      } else if (mv.pieceType === 'R') {
        // Bold D-shape
        ctx.beginPath();
        ctx.arc(x, y, r * 0.85, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (mv.pieceType === 'N') {
        // Circle + overlapping rectangle tab
        ctx.beginPath();
        ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillRect(x, y - r * 0.32, r * 0.95, r * 0.64);
        ctx.strokeRect(x, y - r * 0.32, r * 0.95, r * 0.64);
      } else if (mv.pieceType === 'B') {
        // Dome / top semicircle
        ctx.beginPath();
        ctx.arc(x, y + r * 0.25, r * 0.88, Math.PI, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (mv.pieceType === 'Q') {
        // Stacked concentric crescent slices
        ctx.beginPath();
        ctx.arc(x, y, r * 1.05, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = isWhite ? '#111114' : '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // King: Diamond + vertical crown line
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.lineTo(x + r * 0.9, y);
        ctx.lineTo(x, y + r);
        ctx.lineTo(x - r * 0.9, y);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }

      // Capture strike-through slash
      if (mv.isCapture) {
        ctx.strokeStyle = '#e619c8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x - r * 1.1, y + r * 0.9);
        ctx.lineTo(x + r * 1.1, y - r * 0.9);
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawMoveTable(ctx, x, y, w, h, pink, palePink) {
      ctx.save();
      ctx.strokeStyle = '#d8dae0';
      ctx.lineWidth = 1;
      roundRect(ctx, x, y, w, h, 8);
      ctx.stroke();

      const rows = 10;
      const rowH = h / rows;
      const fontSize = Math.max(9, Math.min(12.5, Math.round(rowH * 0.46)));

      // Gather 10 latest moves in reverse chronological order
      const list = [];
      for (let i = this.lastTriggeredPly; i >= 0 && list.length < rows; i--) {
        list.push(this.moves[i]);
      }

      for (let r = 0; r < rows; r++) {
        const ry = y + r * rowH;
        const mv = list[r];
        if (!mv) continue;

        if (r === 0) {
          ctx.fillStyle = palePink;
          ctx.fillRect(x + 1, ry + 1, w - 2, rowH - 1);
        }

        if (r > 0) {
          ctx.strokeStyle = '#eceef2';
          ctx.beginPath();
          ctx.moveTo(x + 6, ry);
          ctx.lineTo(x + w - 6, ry);
          ctx.stroke();
        }

        const cy = ry + rowH * 0.54;
        ctx.textBaseline = 'middle';

        // Move number
        ctx.fillStyle = '#8b909c';
        ctx.font = `400 ${fontSize - 1}px ui-monospace, monospace`;
        ctx.fillText(`${mv.moveNum}${mv.color === 'w' ? '.' : '..'}`, x + 8, cy);

        // Algebraic notation (bold black)
        ctx.fillStyle = '#111114';
        ctx.font = `700 ${fontSize}px Inter, sans-serif`;
        ctx.fillText(mv.san, x + w * 0.19, cy);

        // Mapped jazz chord in vibrant pink/magenta
        ctx.fillStyle = pink;
        ctx.font = `600 ${fontSize - 0.5}px Inter, sans-serif`;
        ctx.fillText(mv.chordLabel, x + w * 0.42, cy);

        // Capture / check / delta timing
        const tag = `${mv.isCapture ? 'x' + (mv.capturedType || 'p').toLowerCase() + '·' : ''}${mv.isCheck ? 'chk·' : ''}${mv.deltaSec.toFixed(1)}s`;
        ctx.fillStyle = '#8b909c';
        ctx.textAlign = 'right';
        ctx.font = `400 ${fontSize - 1.5}px ui-monospace, monospace`;
        ctx.fillText(tag, x + w - 8, cy);
        ctx.textAlign = 'left';
      }

      ctx.restore();
    }

    _drawChessBoard(ctx, bx, by, size, pink) {
      const sq = size / 8;
      const activeMv = this.lastTriggeredPly >= 0 ? this.moves[this.lastTriggeredPly] : null;
      let destCenter = null;

      ctx.save();
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const sx = bx + f * sq;
          const sy = by + (7 - r) * sq;
          const isLight = (r + f) % 2 === 1;
          const isFrom = activeMv && activeMv.fromR === r && activeMv.fromF === f;
          const isTo = activeMv && activeMv.toR === r && activeMv.toF === f;

          if (isTo) {
            ctx.fillStyle = pink;
            destCenter = { x: sx + sq * 0.5, y: sy + sq * 0.5 };
          } else if (isFrom) {
            ctx.fillStyle = 'rgba(230, 25, 200, 0.42)';
          } else {
            ctx.fillStyle = isLight ? '#f7f8fa' : '#d5d8de';
          }
          ctx.fillRect(sx, sy, sq + 0.4, sq + 0.4);

          const piece = this.activeBoard[r][f];
          if (piece) {
            this._drawBoardPiece(ctx, sx + sq * 0.5, sy + sq * 0.5, sq * 0.34, piece);
          }
        }
      }

      // Crisp hairline board frame
      ctx.strokeStyle = '#c4c7ce';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, size, size);

      // File labels a-h
      ctx.fillStyle = '#8c909c';
      ctx.font = `500 ${Math.max(8, Math.round(sq * 0.28))}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      for (let f = 0; f < 8; f++) {
        ctx.fillText(FILES[f], bx + (f + 0.5) * sq, by + size + Math.max(9, sq * 0.32));
      }

      ctx.restore();
      return destCenter;
    }

    _drawBoardPiece(ctx, cx, cy, r, piece) {
      const isW = piece.color === 'w';
      ctx.save();
      ctx.fillStyle = isW ? '#ffffff' : '#14151a';
      ctx.strokeStyle = '#14151a';
      ctx.lineWidth = 1.3;

      if (piece.type === 'P') {
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.85);
        ctx.lineTo(cx + r * 0.65, cy + r * 0.75);
        ctx.lineTo(cx - r * 0.65, cy + r * 0.75);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (piece.type === 'R') {
        ctx.fillRect(cx - r * 0.68, cy - r * 0.68, r * 1.36, r * 1.36);
        ctx.strokeRect(cx - r * 0.68, cy - r * 0.68, r * 1.36, r * 1.36);
      } else if (piece.type === 'N') {
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.55, cy + r * 0.75);
        ctx.lineTo(cx - r * 0.35, cy - r * 0.75);
        ctx.lineTo(cx + r * 0.7, cy - r * 0.25);
        ctx.lineTo(cx + r * 0.25, cy + r * 0.15);
        ctx.lineTo(cx + r * 0.65, cy + r * 0.75);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (piece.type === 'B') {
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.95);
        ctx.lineTo(cx + r * 0.65, cy + r * 0.2);
        ctx.lineTo(cx, cy + r * 0.85);
        ctx.lineTo(cx - r * 0.65, cy + r * 0.2);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (piece.type === 'Q') {
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
        ctx.strokeStyle = isW ? '#14151a' : '#ffffff';
        ctx.stroke();
      } else {
        // King cross
        ctx.fillRect(cx - r * 0.75, cy - r * 0.25, r * 1.5, r * 0.5);
        ctx.fillRect(cx - r * 0.25, cy - r * 0.75, r * 0.5, r * 1.5);
        ctx.strokeRect(cx - r * 0.75, cy - r * 0.25, r * 1.5, r * 0.5);
        ctx.strokeRect(cx - r * 0.25, cy - r * 0.75, r * 0.5, r * 1.5);
      }
      ctx.restore();
    }

    _drawPianoRoll(ctx, x, y, w, h, pink) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      // Vibrant hot-pink piano roll background
      ctx.fillStyle = '#e538be';
      ctx.fillRect(x, y, w, h);

      const rollPlayheadX = x + w * 0.38;
      const pxPerSec = w * 0.085;

      // Scrolling vertical beat gridlines
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.lineWidth = 1;
      const firstBeat = Math.floor((this.currentTime - 10) * 2) / 2;
      for (let b = firstBeat; b < this.currentTime + 14; b += 0.5) {
        const bx = rollPlayheadX + (b - this.currentTime) * pxPerSec;
        if (bx < x || bx > x + w) continue;
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.lineTo(bx, y + h);
        ctx.stroke();
      }

      // Black horizontal MIDI note bars
      const minMidi = 48;
      const maxMidi = 88;
      const noteH = Math.max(2.6, h / (maxMidi - minMidi) * 0.9);
      ctx.fillStyle = '#0e0e12';

      for (const mv of this.moves) {
        const nx = rollPlayheadX + (mv.timeSec - this.currentTime) * pxPerSec;
        const nw = Math.max(4, mv.durationSec * pxPerSec - 1.5);
        if (nx + nw < x || nx > x + w) continue;

        for (const midi of mv.midiNotes) {
          const norm = 1 - Math.max(0, Math.min(1, (midi - minMidi) / (maxMidi - minMidi)));
          const ny = y + 6 + norm * (h - 12 - noteH);
          ctx.fillRect(nx, ny, nw, noteH);
        }
      }

      // Stationary dark playhead line at ~38%
      ctx.strokeStyle = '#111114';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(rollPlayheadX, y);
      ctx.lineTo(rollPlayheadX, y + h);
      ctx.stroke();

      ctx.restore();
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

  function mulberry32(seed) {
    return function () {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  global.PlayheadChess = {
    ChessMusicEngine,
    BUILTIN_GAMES,
  };
})(window);
