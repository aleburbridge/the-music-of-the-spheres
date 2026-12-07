const openingFade = 6;
const muteFade = 0.12;

class SphereAudio {
  constructor(planets, onChange) {
    this.planets = planets;
    this.onChange = onChange;
    this.enabled = new Set(planets);
    this.mix = null;
  }

  get isEnabled() {
    return this.enabled.size > 0;
  }

  isPlanetEnabled(planet) {
    return this.enabled.has(planet);
  }

  toggleAll() {
    this.enabled = this.isEnabled ? new Set() : new Set(this.planets);
    this.applySelection();
  }

  togglePlanet(planet) {
    if (this.isPlanetEnabled(planet)) {
      this.enabled.delete(planet);
    } else {
      this.enabled.add(planet);
    }
    this.applySelection();
  }

  applySelection() {
    this.onChange();
    this.syncMix();
  }

  createVoice(output) {
    const gate = new Tone.Gain(0).connect(output);
    const reverb = new Tone.Reverb({ decay: 5, wet: 0.42 }).connect(gate);
    const synth = new Tone.FMSynth({
      volume: -13,
      harmonicity: 2,
      modulationIndex: 0.65,
      envelope: { attack: 0.3, decay: 1.2, sustain: 0.56, release: 3 },
      modulationEnvelope: { attack: 0.5, decay: 1, sustain: 0.3, release: 2 },
    }).connect(reverb);
    return { gate, reverb, synth, sounding: false };
  }

  balanceMix(start) {
    const voicesByPitch = new Map();
    for (const { pitch } of this.enabled) {
      voicesByPitch.set(pitch.frequency, (voicesByPitch.get(pitch.frequency) ?? 0) + 1);
    }

    // Different pitches add power. Voices on the same pitch can add amplitude.
    let power = 0;
    for (const count of voicesByPitch.values()) {
      power += count ** 2;
    }

    const gain = power > 0 ? 1 / Math.sqrt(power) : 0;
    if (gain !== this.mix.balanceTarget) {
      this.mix.balanceTarget = gain;
      this.mix.balance.gain.linearRampTo(gain, muteFade, start);
    }
  }

  syncMix() {
    const mix = this.mix;
    if (!mix?.running) return;

    const start = Tone.now();
    this.balanceMix(start);
    if (this.isEnabled && !mix.openingStarted) {
      mix.openingStarted = true;
      mix.intro.gain.setValueAtTime(0, start);
      mix.intro.gain.linearRampToValueAtTime(1, start + openingFade);
    }
    if (mix.unmuted !== this.isEnabled) {
      mix.unmuted = this.isEnabled;
      mix.output.gain.linearRampTo(mix.unmuted ? 1 : 0, muteFade, start);
    }

    for (const [planet, voice] of mix.voices) {
      const enabled = this.isPlanetEnabled(planet);
      if (voice.sounding === enabled) continue;
      voice.sounding = enabled;
      voice.gate.gain.linearRampTo(enabled ? 1 : 0, muteFade, start);

      if (enabled) {
        voice.synth.triggerAttack(planet.pitch.frequency, start, 0.55);
      } else {
        voice.synth.triggerRelease(start);
      }
    }
  }

  updatePitches() {
    if (!this.mix?.running) return;
    for (const [planet, voice] of this.mix.voices) {
      if (voice.sounding && voice.synth.frequency.value !== planet.pitch.frequency) {
        voice.synth.frequency.rampTo(planet.pitch.frequency, 0.15);
      }
    }
    this.balanceMix(Tone.now());
  }

  async resume() {
    if (!this.isEnabled) return;
    if (!this.mix) {
      this.start();
    } else if (Tone.getContext().state !== 'running') {
      await Tone.start();
    }
    await this.mix?.ready;
  }

  start() {
    const unlocked = Tone.start();
    const output = new Tone.Gain(0).toDestination();
    const intro = new Tone.Gain(0).connect(output);
    const balance = new Tone.Gain(0).connect(intro);
    const mix = {
      output, intro, balance, balanceTarget: 0, voices: new Map(),
      running: false, unmuted: false, openingStarted: false,
    };
    this.mix = mix;

    for (const planet of this.planets) {
      mix.voices.set(planet, this.createVoice(balance));
    }

    const effects = Array.from(mix.voices.values(), ({ reverb }) => reverb.ready);
    mix.ready = Promise.all([unlocked, ...effects]).then(() => {
      mix.running = true;
      this.syncMix();
    }).catch((error) => {
      for (const { synth, reverb, gate } of mix.voices.values()) {
        synth.dispose();
        reverb.dispose();
        gate.dispose();
      }
      balance.dispose();
      intro.dispose();
      output.dispose();
      this.mix = null;
      this.enabled.clear();
      this.onChange();
      throw error;
    });
  }
}
