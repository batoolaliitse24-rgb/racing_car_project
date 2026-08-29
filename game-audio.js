// ==========================================
    // AUDIO ENGINE (Web Audio API - Pure Synthesizer)
    // ==========================================
    class SoundFX {
        constructor() {
            this.ctx = null;
            this.muted = false;
            this.engineOsc = null;
            this.engineGain = null;
            this.engineFilter = null;
        }
        init() {
            if (!this.ctx) {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (!AudioContext) return false;
                try {
                    this.ctx = new AudioContext();
                } catch (error) {
                    // Audio is an enhancement; the game must still run without it.
                    this.ctx = null;
                    return false;
                }
            } else if (this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return true;
        }

        // --- Continuous engine hum, pitch scales with speed ---
        startEngine() {
            if (!this.ctx || this.muted || this.engineOsc) return;
            this.engineOsc = this.ctx.createOscillator();
            this.engineFilter = this.ctx.createBiquadFilter();
            this.engineGain = this.ctx.createGain();

            this.engineOsc.type = 'sawtooth';
            this.engineOsc.frequency.value = 55;
            this.engineFilter.type = 'lowpass';
            this.engineFilter.frequency.value = 350;
            this.engineGain.gain.value = 0.0001;

            this.engineOsc.connect(this.engineFilter);
            this.engineFilter.connect(this.engineGain);
            this.engineGain.connect(this.ctx.destination);

            this.engineOsc.start();
            this.engineGain.gain.linearRampToValueAtTime(0.05, this.ctx.currentTime + 0.3);
        }
        updateEngine(speedRatio) {
            if (!this.engineOsc || this.muted) return;
            const t = this.ctx.currentTime;
            const freq = 55 + Math.max(0, Math.min(1, speedRatio)) * 190;
            this.engineOsc.frequency.linearRampToValueAtTime(freq, t + 0.08);
            this.engineFilter.frequency.linearRampToValueAtTime(320 + speedRatio * 1600, t + 0.08);
            this.engineGain.gain.linearRampToValueAtTime(0.04 + speedRatio * 0.055, t + 0.08);
        }
        stopEngine() {
            if (!this.engineOsc) return;
            try {
                const t = this.ctx.currentTime;
                this.engineGain.gain.linearRampToValueAtTime(0.0001, t + 0.15);
                this.engineOsc.stop(t + 0.2);
            } catch (e) { /* already stopped */ }
            this.engineOsc = null;
            this.engineGain = null;
            this.engineFilter = null;
        }

        // --- Tire screech on quick lane change ---
        playBrake() {
            if (!this.ctx || this.muted) return;
            const bufferSize = this.ctx.sampleRate * 0.16;
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);

            const noise = this.ctx.createBufferSource();
            noise.buffer = buffer;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.value = 1600;
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.22, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.16);

            noise.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
            noise.start(); noise.stop(this.ctx.currentTime + 0.16);
        }

        playCoin() {
            if (!this.ctx || this.muted) return;
            const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(850, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1500, this.ctx.currentTime + 0.12);
            gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.12);
            osc.connect(gain); gain.connect(this.ctx.destination);
            osc.start(); osc.stop(this.ctx.currentTime + 0.12);
        }

        playPowerup() {
            if (!this.ctx || this.muted) return;
            const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(440, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(920, this.ctx.currentTime + 0.18);
            gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
            osc.connect(gain); gain.connect(this.ctx.destination);
            osc.start(); osc.stop(this.ctx.currentTime + 0.2);
        }

        playSlowdown() {
            if (!this.ctx || this.muted) return;
            const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(600, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(180, this.ctx.currentTime + 0.4);
            gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);
            osc.connect(gain); gain.connect(this.ctx.destination);
            osc.start(); osc.stop(this.ctx.currentTime + 0.4);
        }

        playShieldBreak() {
            if (!this.ctx || this.muted) return;
            const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(300, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(900, this.ctx.currentTime + 0.15);
            gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
            osc.connect(gain); gain.connect(this.ctx.destination);
            osc.start(); osc.stop(this.ctx.currentTime + 0.2);
        }

        playCrash() {
            if (!this.ctx || this.muted) return;
            const bufferSize = this.ctx.sampleRate * 0.4;
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

            const noise = this.ctx.createBufferSource();
            noise.buffer = buffer;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(800, this.ctx.currentTime);
            filter.frequency.linearRampToValueAtTime(40, this.ctx.currentTime + 0.4);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.7, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);

            noise.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
            noise.start(); noise.stop(this.ctx.currentTime + 0.4);
        }
    }
    const sfx = new SoundFX();

    // ==========================================
