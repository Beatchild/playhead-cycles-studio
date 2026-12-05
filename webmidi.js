/* ==========================================================================
   Live WebMIDI Out Controller
   Streams real-time MIDI Note On/Off messages directly to external DAWs
   (Ableton Live, FL Studio, Logic via loopMIDI / IAC Driver) or hardware synths.
   ========================================================================== */

(function (global) {
  'use strict';

  class WebMidiOut {
    constructor() {
      this.access = null;
      this.outputs = [];
      this.selectedOutput = null;
      this.enabled = false;
      this.supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
    }

    async connect() {
      if (!this.supported) {
        return { ok: false, reason: 'WebMIDI is supported in Chrome/Edge/Opera.' };
      }
      try {
        this.access = await navigator.requestMIDIAccess({ sysex: false });
        this._refreshOutputs();
        this.access.onstatechange = () => this._refreshOutputs();
        return { ok: true, outputs: this.outputs };
      } catch (err) {
        return { ok: false, reason: err.message || 'MIDI permission denied.' };
      }
    }

    _refreshOutputs() {
      if (!this.access) return;
      this.outputs = Array.from(this.access.outputs.values());
      if (this.selectedOutput && !this.outputs.includes(this.selectedOutput)) {
        this.selectedOutput = this.outputs[0] || null;
      } else if (!this.selectedOutput && this.outputs.length) {
        this.selectedOutput = this.outputs[0];
      }
    }

    selectOutputById(id) {
      if (!id) {
        this.selectedOutput = null;
        this.enabled = false;
        return;
      }
      this.selectedOutput = this.outputs.find((o) => o.id === id) || null;
      this.enabled = !!this.selectedOutput;
    }

    sendNote(midi, velocity = 0.7, durationSec = 0.4, channel = 0, delaySec = 0) {
      if (!this.enabled || !this.selectedOutput) return;
      const note = Math.max(0, Math.min(127, Math.round(midi)));
      const vel = Math.max(1, Math.min(127, Math.round(velocity * 127)));
      const ch = Math.max(0, Math.min(15, channel));
      const now = performance.now() + Math.max(0, delaySec * 1000);
      const offAt = now + Math.max(60, durationSec * 1000);
      try {
        this.selectedOutput.send([0x90 | ch, note, vel], now);
        this.selectedOutput.send([0x80 | ch, note, 0], offAt);
      } catch (_) {}
    }
  }

  global.PlayheadWebMidi = { WebMidiOut };
})(window);
