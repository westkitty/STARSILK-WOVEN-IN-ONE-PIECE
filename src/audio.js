/** Original, bounded Web Audio sound design. The application owns update time. */

const MAX_VOICES = 16;
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export class SoundSystem {
  constructor({ contextFactory = null, initialVolumes = {} } = {}) {
    this.contextFactory = contextFactory;
    this.context = null;
    this.master = null;
    this.buses = {};
    this.beds = [];
    this.voices = new Set();
    this.volumes = { music: 0.08, ambience: 0.18, effects: 0.3 };
    for (const key of Object.keys(this.volumes)) if (Number.isFinite(Number(initialVolumes[key]))) this.volumes[key] = clamp(Number(initialVolumes[key]));
    this.muted = false;
    this.disposed = false;
    this.lastError = '';
    this.lastPhase = '';
    this.lastLoom = '';
    this.lastTopology = null;
    this.lastModulation = -Infinity;
    this.noise = null;
  }

  get supported() {
    return Boolean(this.contextFactory || globalThis.AudioContext || globalThis.webkitAudioContext);
  }

  async unlock() {
    if (this.unlocking) return this.unlocking;
    this.unlocking = this._unlockOnce();
    try { return await this.unlocking; } finally { this.unlocking = null; }
  }

  async _unlockOnce() {
    if (this.disposed || !this.supported) {
      this.lastError = this.disposed ? 'Sound has been disposed.' : 'Audio is unavailable in this browser.';
      return false;
    }
    const initializing = !this.context;
    try {
      if (!this.context) {
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
        this.context = this.contextFactory ? this.contextFactory() : new Context({ latencyHint: 'interactive' });
        this.master = this.context.createGain();
        this.master.gain.value = this.muted ? 0 : 0.72;
        this.master.connect(this.context.destination);
        for (const key of ['music', 'ambience', 'effects']) {
          this.buses[key] = this.context.createGain();
          this.buses[key].gain.value = clamp(Number(this.volumes[key]) || 0);
          this.buses[key].connect(this.master);
        }
        this._makeNoise();
        this._bed(47, 'sine', 'ambience', 0.15, -0.45);
        this._bed(94.15, 'sine', 'ambience', 0.04, 0.45);
        this._bed(130.8128, 'sine', 'music', 0.08, -0.6);
        this._bed(196, 'sine', 'music', 0.05, 0.5);
        this._bed(261.6256, 'triangle', 'music', 0.016, 0.15);
      }
      if (this.context.state !== 'running') await this.context.resume();
      this.lastError = '';
      return !this.disposed && this.context?.state === 'running';
    } catch (error) {
      if (initializing) await this._releaseContext();
      this.lastError = `Audio could not start: ${error.message}`;
      return false;
    }
  }

  _connect(output, bus, pan = 0) {
    if (this.context.createStereoPanner) {
      const panner = this.context.createStereoPanner();
      panner.pan.value = clamp(pan, -1, 1);
      output.connect(panner);
      panner.connect(this.buses[bus]);
      return panner;
    }
    output.connect(this.buses[bus]);
    return null;
  }

  _bed(frequency, type, bus, volume, pan) {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.value = volume;
    oscillator.connect(gain);
    const panner = this._connect(gain, bus, pan);
    oscillator.start();
    this.beds.push({ oscillator, gain, panner, bus, baseFrequency: frequency, baseVolume: volume });
  }

  _makeNoise() {
    this.noise = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
    const data = this.noise.getChannelData(0);
    let seed = 73;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff * 2 - 1) * 0.45;
    }
  }

  _register(source, nodes) {
    while (this.voices.size + this.beds.length >= MAX_VOICES) {
      const first = this.voices.values().next().value;
      if (!first) return false;
      first.stop();
    }
    let finished = false;
    const voice = {
      stop: () => {
        if (finished) return;
        finished = true;
        try { source.stop(); } catch { /* Already stopped. */ }
        for (const node of nodes) { try { node.disconnect(); } catch { /* Already detached. */ } }
        this.voices.delete(voice);
      },
    };
    source.onended = voice.stop;
    this.voices.add(voice);
    return true;
  }

  _tone(frequency, end, duration = 0.2, volume = 0.14, type = 'sine', pan = 0, delay = 0) {
    if (!this.context || this.context.state !== 'running' || this.muted || this.volumes.effects === 0) return;
    const start = this.context.currentTime + clamp(delay, 0, 1);
    const life = clamp(duration, 0.025, 2.5);
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(clamp(frequency, 25, 6000), start);
    oscillator.frequency.exponentialRampToValueAtTime(clamp(end, 25, 6000), start + life);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(clamp(volume, 0.001, 0.35), start + Math.min(0.018, life / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + life);
    oscillator.connect(gain);
    const panner = this._connect(gain, 'effects', pan);
    if (!this._register(oscillator, [oscillator, gain, ...(panner ? [panner] : [])])) return;
    oscillator.start(start);
    oscillator.stop(start + life + 0.025);
  }

  _air(duration = 0.4, frequency = 700, pan = 0) {
    if (!this.context || this.context.state !== 'running' || this.muted || this.volumes.effects === 0) return;
    const start = this.context.currentTime;
    const life = clamp(duration, 0.05, 0.9);
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.value = clamp(frequency, 100, 5000);
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.16, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + life);
    source.connect(filter);
    filter.connect(gain);
    const panner = this._connect(gain, 'effects', pan);
    if (!this._register(source, [source, filter, gain, ...(panner ? [panner] : [])])) return;
    source.start(start);
    source.stop(start + life + 0.025);
  }

  _phase(phase) {
    switch (phase) {
      case 'lock-on': this._tone(660, 880, 0.13, 0.09, 'sine', -0.25); break;
      case 'launch': this._air(0.5, 1600, 0.3); this._tone(180, 58, 0.32, 0.11, 'triangle'); break;
      case 'mag-lock': this._tone(112, 48, 0.28, 0.23, 'sine'); this._tone(900, 480, 0.06, 0.08, 'triangle', -0.2); break;
      case 'tension': this._tone(64, 195, 0.85, 0.1, 'triangle'); break;
      case 'transit': this._air(0.8, 950); break;
      case 'arrival': this._tone(392, 392, 0.6, 0.12, 'sine', -0.3); this._tone(587.33, 587.33, 0.72, 0.09, 'sine', 0.3, 0.16); break;
      case 'release': this._tone(320, 85, 0.08, 0.1, 'triangle', 0.25); break;
      case 'retraction': this._air(0.3, 1900, -0.4); this._tone(280, 110, 0.3, 0.055, 'sine'); break;
      case 'reorientation': this._tone(220, 280, 0.14, 0.065, 'sine', 0.2); break;
      default: break;
    }
  }

  setVolumes(values = {}) {
    for (const key of ['music', 'ambience', 'effects']) {
      if (Object.prototype.hasOwnProperty.call(values, key) && Number.isFinite(Number(values[key]))) {
        this.volumes[key] = clamp(Number(values[key]));
        if (this.context && this.buses[key]) this.buses[key].gain.setTargetAtTime(this.volumes[key], this.context.currentTime, 0.04);
      }
    }
    return this.getStatus();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.context && this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.context.currentTime, 0.04);
    return this.getStatus();
  }

  /** Called from the application's sole render lifecycle; it creates no timers. */
  update(world, mode, vessel, art = null) {
    if (!this.context || this.context.state !== 'running' || this.disposed) return;
    const phaseKey = vessel ? `${vessel.id}:${vessel.phase}` : '';
    if (phaseKey && phaseKey !== this.lastPhase && !/archive|absence|histor/.test(mode)) this._phase(vessel.phase);
    this.lastPhase = phaseKey;
    const loomKey = art ? `${art.id}:${Math.floor(art.manufactured / art.config.columns)}` : '';
    if (loomKey && this.lastLoom && loomKey !== this.lastLoom && /loom|textile|weav/.test(mode)) {
      const row = Math.floor(art.manufactured / art.config.columns);
      this._tone(76, 42, 0.08, 0.09, 'triangle', row % 2 ? 0.35 : -0.35);
      this._air(0.08, 2200, row % 2 ? 0.35 : -0.35);
    }
    this.lastLoom = loomKey;
    const operational = (world?.edges ?? []).filter(edge => edge.status === 'operational').length;
    if (this.lastTopology !== null && operational > this.lastTopology && /foundry|observatory/.test(mode)) this._tone(96, 144, 0.45, 0.09, 'triangle');
    this.lastTopology = operational;
    const now = this.context.currentTime;
    if (now - this.lastModulation < 0.2) return;
    this.lastModulation = now;
    const archive = /archive|absence|histor/.test(mode);
    const traveling = /journey|travel/.test(mode);
    const exhibit = /exhibit/.test(mode);
    const activity = clamp((world?.vessels ?? []).filter(item => item.phase === 'transit').length / 80);
    const chordIndex = Math.floor((world?.time ?? 0) / 32) % 4;
    const ratios = [1, 0.890898718, 1.122462048, 1.059463094];
    for (const bed of this.beds) {
      const music = bed.bus === 'music';
      const level = archive ? 0 : bed.baseVolume * (music ? exhibit ? 0.7 : traveling ? 0.75 : 0.45 : 0.65 + activity * 0.35);
      bed.gain.gain.setTargetAtTime(level, now, archive ? 0.3 : 1.4);
      bed.oscillator.frequency.setTargetAtTime(bed.baseFrequency * (music ? ratios[chordIndex] : 1 + activity * 0.05), now, 2);
    }
  }

  async suspend() {
    if (!this.context || this.context.state === 'closed') return false;
    try { await this.context.suspend(); return true; } catch (error) { this.lastError = error.message; return false; }
  }

  async resume() {
    if (!this.context || this.disposed) return false;
    try { await this.context.resume(); return this.context.state === 'running'; } catch (error) { this.lastError = error.message; return false; }
  }

  getStatus() {
    return {
      supported: this.supported,
      unlocked: Boolean(this.context),
      muted: this.muted,
      state: this.disposed ? 'closed' : this.context?.state ?? 'locked',
      volumes: { ...this.volumes },
      voices: this.voices.size + this.beds.length,
      voiceLimit: MAX_VOICES,
      lastError: this.lastError,
    };
  }

  async dispose() {
    this.disposed = true;
    await this._releaseContext();
  }

  async _releaseContext() {
    const context = this.context;
    for (const voice of [...this.voices]) voice.stop();
    for (const bed of this.beds) {
      try { bed.oscillator.stop(); } catch { /* Already stopped. */ }
      for (const node of [bed.oscillator, bed.gain, bed.panner]) { try { node?.disconnect(); } catch { /* Already detached. */ } }
    }
    this.beds.length = 0;
    for (const bus of Object.values(this.buses)) { try { bus.disconnect(); } catch { /* Partial initialization. */ } }
    try { this.master?.disconnect(); } catch { /* Partial initialization. */ }
    this.context = null; this.master = null; this.buses = {};
    this.noise = null;
    this.lastPhase = ''; this.lastLoom = ''; this.lastTopology = null; this.lastModulation = -Infinity;
    if (context && context.state !== 'closed') { try { await context.close(); } catch { /* Browser may already have released it. */ } }
  }
}
