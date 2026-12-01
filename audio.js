/* ==========================================================================
   THE SILVER ATLAS — Dynamic Tolkien-Style Fantasy Soundtrack (Web Audio API)
   Pure client-side synthesis: medieval harp, wooden flute, ambient cello drone,
   and narrative chimes. Evolves from Shire warmth -> silver mist eeriness.
   ========================================================================== */

(function () {
  class FantasyAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.reverbNode = null;
      this.droneOscs = [];
      this.droneGain = null;
      this.loopTimer = null;
      this.stepIndex = 0;
      this.mood = "trust"; // "trust" | "mystery" | "finale"
      this.muted = false;
      this.running = false;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume();
        }
        return;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.65;

      // Lush cathedral/woodland reverb impulse
      this.reverbNode = this.createReverb(2.6, 2.2);
      const dryGain = this.ctx.createGain();
      const wetGain = this.ctx.createGain();
      dryGain.gain.value = 0.68;
      wetGain.gain.value = 0.48;

      this.musicGain.connect(dryGain);
      dryGain.connect(this.masterGain);
      this.musicGain.connect(this.reverbNode);
      this.reverbNode.connect(wetGain);
      wetGain.connect(this.masterGain);

      this.startDrone();
    }

    createReverb(duration, decay) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const env = Math.pow(1 - i / length, decay);
          data[i] = (Math.random() * 2 - 1) * env * 0.6;
        }
      }
      const convolver = this.ctx.createConvolver();
      convolver.buffer = impulse;
      return convolver;
    }

    startDrone() {
      const now = this.ctx.currentTime;
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.setValueAtTime(0.0001, now);
      this.droneGain.gain.exponentialRampToValueAtTime(0.065, now + 3.0);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 260;

      this.droneGain.connect(filter);
      filter.connect(this.musicGain);

      // Warm low D2 (73.42Hz) + A2 (110Hz) medieval fifth drone
      [73.42, 110.0].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = i === 0 ? "triangle" : "sine";
        osc.frequency.value = freq;
        osc.connect(this.droneGain);
        osc.start(now);
        this.droneOscs.push(osc);
      });
    }

    midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    playHarp(midi, time, velocity = 0.22, duration = 2.4) {
      if (!this.ctx) return;
      const freq = this.midiToFreq(midi);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(velocity, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2400, time);
      filter.frequency.exponentialRampToValueAtTime(520, time + duration * 0.75);

      const osc1 = this.ctx.createOscillator();
      osc1.type = "triangle";
      osc1.frequency.setValueAtTime(freq, time);

      const osc2 = this.ctx.createOscillator();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 2, time);
      const ovGain = this.ctx.createGain();
      ovGain.gain.value = 0.25;

      osc1.connect(filter);
      osc2.connect(ovGain);
      ovGain.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + duration + 0.05);
      osc2.stop(time + duration + 0.05);
    }

    playFlute(midi, time, velocity = 0.13, duration = 1.6) {
      if (!this.ctx) return;
      const freq = this.midiToFreq(midi);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(velocity, time + 0.18);
      gain.gain.setValueAtTime(velocity * 0.85, time + duration * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, time);

      // Gentle wooden flute vibrato
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 4.6;
      lfoGain.gain.value = 3.2;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1800;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(time);
      lfo.start(time);
      osc.stop(time + duration + 0.05);
      lfo.stop(time + duration + 0.05);
    }

    start() {
      this.init();
      if (!this.ctx || this.running) return;
      this.running = true;
      this.stepIndex = 0;

      // D Dorian warm Tolkien progression (Trust) vs D Phrygian/Minor silver mist (Mystery)
      const TRUST_CHORDS = [
        [50, 57, 62, 65], // Dm
        [48, 55, 60, 64], // C
        [43, 50, 55, 59], // G (Dorian lift!)
        [45, 52, 57, 60], // Am
        [50, 57, 62, 65], // Dm
        [46, 53, 58, 62], // Bb
        [48, 55, 60, 64], // C
        [50, 57, 62, 69]  // Dm9
      ];
      const TRUST_MELODY = [
        74, null, 76, 77, null, 76, 74, 72,
        74, null, 79, 77, null, 76, 74, null,
        77, null, 76, 74, 72, null, 69, 72,
        74, null, null, 72, 69, null, null, null
      ];

      const MYSTERY_CHORDS = [
        [50, 57, 62, 65], // Dm
        [51, 58, 62, 67], // EbMaj7 (eerie Phrygian shimmer!)
        [48, 55, 60, 63], // Cm
        [46, 53, 58, 62], // Bb
        [50, 57, 61, 65], // Dm(maj7) unsettling silver light
        [51, 58, 63, 67], // Eb
        [45, 52, 57, 61], // A (tension)
        [50, 57, 62, 65]  // Dm
      ];
      const MYSTERY_MELODY = [
        74, null, 75, null, 74, 72, null, 69,
        70, null, 74, null, 75, null, 74, null,
        77, null, 75, 74, null, 73, 74, null,
        72, null, 70, null, 69, null, null, null
      ];

      const FINALE_CHORDS = [
        [50, 57, 62, 69],
        [51, 58, 65, 70],
        [48, 55, 62, 67],
        [50, 57, 62, 65]
      ];

      const tick = () => {
        if (!this.running || !this.ctx) return;
        const now = this.ctx.currentTime + 0.04;
        const beat = this.stepIndex;

        const isMystery = this.mood === "mystery";
        const isFinale = this.mood === "finale";
        const chords = isFinale ? FINALE_CHORDS : isMystery ? MYSTERY_CHORDS : TRUST_CHORDS;
        const chordIdx = Math.floor(beat / 4) % chords.length;
        const chord = chords[chordIdx];
        const arpNote = chord[beat % 4];

        // Flowing harp arpeggio
        const harpVel = beat % 4 === 0 ? 0.21 : 0.14;
        this.playHarp(arpNote + (isFinale ? 12 : 0), now, harpVel, isFinale ? 3.2 : 2.3);

        // Occasional crystalline upper silver chime in mystery/finale
        if ((isMystery || isFinale) && beat % 8 === 6) {
          this.playHarp(chord[3] + 12, now + 0.18, 0.09, 2.8);
        }

        // Gentle wooden flute singing the theme
        if (!isFinale) {
          const melody = isMystery ? MYSTERY_MELODY : TRUST_MELODY;
          const melNote = melody[beat % melody.length];
          if (melNote !== null) {
            this.playFlute(melNote, now, isMystery ? 0.11 : 0.13, 1.55);
          }
        }

        this.stepIndex += 1;
        const tempoMs = isFinale ? 680 : isMystery ? 560 : 470;
        this.loopTimer = window.setTimeout(tick, tempoMs);
      };

      tick();
    }

    setMood(mood) {
      this.mood = mood;
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, now, 0.08);
      }
      return this.muted;
    }

    playRuneChime() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime + 0.02;
      [62, 66, 69, 74].forEach((n, i) => {
        this.playHarp(n, now + i * 0.09, 0.22, 2.8);
      });
    }

    playLoopSigh() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime + 0.02;
      [62, 60, 57, 53].forEach((n, i) => {
        this.playHarp(n, now + i * 0.14, 0.16, 2.2);
      });
    }

    playVictoryChord() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime + 0.02;
      [50, 57, 62, 66, 69, 74].forEach((n, i) => {
        this.playHarp(n, now + i * 0.08, 0.24, 3.6);
      });
    }
  }

  window.GAME_AUDIO = new FantasyAudio();
})();
