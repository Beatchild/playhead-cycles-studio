/* ==========================================================================
   Multi-Track MIDI Exporter (Standard MIDI File Format 1)
   Pure JS — zero dependencies. Records timed Note On/Off events per playhead
   track and exports a DAW-ready multi-track .mid file (Ableton, Logic, FL).
   ========================================================================== */

(function (global) {
  'use strict';

  class MidiRecorder {
    constructor() {
      this.events = []; // { trackId, trackName, timeSec, midi, velocity, durationSec }
      this.isRecording = false;
      this.startTimeSec = 0;
    }

    start(currentVideoTimeSec = 0) {
      this.events = [];
      this.isRecording = true;
      this.startTimeSec = currentVideoTimeSec;
    }

    stop() {
      this.isRecording = false;
    }

    clear() {
      this.events = [];
    }

    addNote(timeSec, midi, velocity = 0.7, durationSec = 0.45, trackId = 'ph-1', trackName = 'Playhead 1') {
      if (!this.isRecording) return;
      const relTime = Math.max(0, timeSec - this.startTimeSec);
      this.events.push({
        trackId,
        trackName,
        timeSec: relTime,
        midi: Math.max(0, Math.min(127, Math.round(midi))),
        velocity: Math.max(1, Math.min(127, Math.round(velocity * 127))),
        durationSec: Math.max(0.08, durationSec),
      });
    }

    getCount() {
      return this.events.length;
    }

    /**
     * Build a binary Standard MIDI File (SMF Type 1) Uint8Array.
     * Track 0 = tempo map, Tracks 1..N = one named track per active playhead.
     */
    exportBlob(bpm = 120) {
      const ppq = 480;
      const ticksPerSec = (ppq * bpm) / 60;

      // Group events by trackId
      const grouped = new Map();
      for (const ev of this.events) {
        if (!grouped.has(ev.trackId)) {
          grouped.set(ev.trackId, { name: ev.trackName, items: [] });
        }
        grouped.get(ev.trackId).items.push(ev);
      }

      const chunks = [];

      // Tempo track (Track 0)
      const tempoTrack = [];
      const microPerBeat = Math.round(60000000 / bpm);
      writeTextMeta(tempoTrack, 0x03, 'Playhead Cycles Tempo');
      tempoTrack.push(
        0x00, 0xff, 0x51, 0x03,
        (microPerBeat >> 16) & 0xff,
        (microPerBeat >> 8) & 0xff,
        microPerBeat & 0xff
      );
      tempoTrack.push(0x00, 0xff, 0x2f, 0x00);
      chunks.push(wrapTrackChunk(tempoTrack));

      // One MIDI track per playhead
      let channel = 0;
      for (const [, group] of grouped) {
        const ch = channel % 16;
        channel++;
        const rawMessages = [];

        for (const ev of group.items) {
          const onTick = Math.round(ev.timeSec * ticksPerSec);
          const offTick = Math.round((ev.timeSec + ev.durationSec) * ticksPerSec);
          rawMessages.push({ tick: onTick, order: 1, bytes: [0x90 | ch, ev.midi, ev.velocity] });
          rawMessages.push({ tick: Math.max(onTick + 1, offTick), order: 0, bytes: [0x80 | ch, ev.midi, 0] });
        }

        rawMessages.sort((a, b) => (a.tick - b.tick) || (a.order - b.order));

        const trackBytes = [];
        writeTextMeta(trackBytes, 0x03, group.name);

        let lastTick = 0;
        for (const msg of rawMessages) {
          const delta = Math.max(0, msg.tick - lastTick);
          lastTick = msg.tick;
          writeVarLen(trackBytes, delta);
          trackBytes.push(...msg.bytes);
        }

        trackBytes.push(0x00, 0xff, 0x2f, 0x00);
        chunks.push(wrapTrackChunk(trackBytes));
      }

      const numTracks = chunks.length;
      const header = new Uint8Array([
        0x4d, 0x54, 0x68, 0x64, // MThd
        0x00, 0x00, 0x00, 0x06, // header length 6
        0x00, 0x01,             // format 1 (multi-track)
        (numTracks >> 8) & 0xff, numTracks & 0xff,
        (ppq >> 8) & 0xff, ppq & 0xff,
      ]);

      let totalLen = header.length;
      for (const c of chunks) totalLen += c.length;

      const full = new Uint8Array(totalLen);
      full.set(header, 0);
      let offset = header.length;
      for (const c of chunks) {
        full.set(c, offset);
        offset += c.length;
      }

      return new Blob([full], { type: 'audio/midi' });
    }
  }

  function writeTextMeta(arr, metaType, text) {
    const clean = String(text || 'Track').slice(0, 64);
    arr.push(0x00, 0xff, metaType, clean.length);
    for (let i = 0; i < clean.length; i++) {
      arr.push(clean.charCodeAt(i) & 0x7f);
    }
  }

  function wrapTrackChunk(trackBytes) {
    const len = trackBytes.length;
    const out = new Uint8Array(8 + len);
    out[0] = 0x4d; out[1] = 0x54; out[2] = 0x72; out[3] = 0x6b; // MTrk
    out[4] = (len >>> 24) & 0xff;
    out[5] = (len >>> 16) & 0xff;
    out[6] = (len >>> 8) & 0xff;
    out[7] = len & 0xff;
    out.set(trackBytes, 8);
    return out;
  }

  function writeVarLen(arr, value) {
    let buffer = value & 0x7f;
    while ((value >>= 7) > 0) {
      buffer <<= 8;
      buffer |= (value & 0x7f) | 0x80;
    }
    while (true) {
      arr.push(buffer & 0xff);
      if (buffer & 0x80) buffer >>= 8;
      else break;
    }
  }

  global.PlayheadMidi = { MidiRecorder };
})(window);
