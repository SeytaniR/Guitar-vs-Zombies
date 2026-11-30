// Audio Engine using Web Audio API (Procedural Rock Sounds)
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.audioSettingsKey = 'gvs_audio_settings_v1';
        this.volumes = this.loadAudioSettings();
        this.masterGain = null;
        this.distortionCurve = this.makeDistortionCurve(50);
        this.initialized = false;
        this.crowdMasterGain = null;
        this.crowdPaths = { cheer: 'assets/audio/crowd_cheer.ogg', boo: 'assets/audio/crowd_boo.mp3' };
        this.crowdBuffers = { cheer: null, boo: null };
        this.crowdLoading = { cheer: null, boo: null };
        this.crowdActive = null;
        this._crowdReqToken = 0;
        this.menuBgmAudio = null;
        this.menuBgmTrackIndex = -1;
        this.menuBgmPausedByContext = false;
        this.menuBgmNeedsUnlock = false;
        this.menuBgmUnlockBound = false;
        this.currentScreen = 'menu';

        // Rock power chords (frequencies in Hz: Root, 5th, Octave)
        this.chords = [
            [82.41, 123.47, 164.81],   // E5
            [98.00, 146.83, 196.00],   // G5
            [110.00, 164.81, 220.00],  // A5
            [130.81, 196.00, 261.63],  // C5
            [146.83, 220.00, 293.66]   // D5
        ];
    }

    init() {
        if (this.initialized) return;
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.setValueAtTime(this.getSfxGain(), this.ctx.currentTime);
            this.masterGain.connect(this.ctx.destination);
            this.crowdMasterGain = this.ctx.createGain();
            this.crowdMasterGain.gain.setValueAtTime(this.getCrowdGain(), this.ctx.currentTime);
            this.crowdMasterGain.connect(this.ctx.destination);
            // Persistent stereo/drive guitar bus avoids per-chord WaveShaper/Filter allocations
            if (typeof this.ctx.createWaveShaper === 'function' && typeof this.ctx.createBiquadFilter === 'function') {
                this.guitarShaper = this.ctx.createWaveShaper();
                this.guitarShaper.curve = this.distortionCurve;
                this.guitarShaper.oversample = 'none';
                this.guitarFilter = this.ctx.createBiquadFilter();
                this.guitarFilter.type = 'lowpass';
                this.guitarFilter.frequency.setValueAtTime(2200, this.ctx.currentTime);
                this.guitarShaper.connect(this.guitarFilter);
                this.guitarFilter.connect(this.masterGain);
            }
            this.initialized = true;
            this.preloadCrowdSfx();
        } catch (e) {
            console.warn("Web Audio not supported", e);
        }
    }

    resume() {
        if (!this.initialized) this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        this.applyVolumes();
        if (!this.muted && this.currentScreen !== 'battle' && this.volumes.menuMusic > 0) {
            this.resumeMenuBgm();
        }
        return this.muted;
    }

    makeDistortionCurve(amount = 50) {
        const k = typeof amount === 'number' ? amount : 50;
        const n_samples = 1024;
        const curve = new Float32Array(n_samples);
        const deg = Math.PI / 180;
        for (let i = 0; i < n_samples; ++i) {
            const x = (i * 2) / n_samples - 1;
            curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
        }
        return curve;
    }

    playGuitarChord(chordIndex = 0) {
        if (!this.ctx || this.muted || (this.volumes && this.volumes.sfx <= 0)) return;
        const tMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (this._lastChordMs && (tMs - this._lastChordMs) < 22) return;
        this._lastChordMs = tMs;
        this.resume();

        const chord = this.chords[chordIndex % this.chords.length];
        const now = this.ctx.currentTime;
        const duration = 0.55;

        const chordGain = this.ctx.createGain();
        chordGain.gain.setValueAtTime(0.35, now);
        chordGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        const dest = this.guitarShaper || this.masterGain;
        chordGain.connect(dest);

        for (let idx = 0; idx < chord.length; idx++) {
            const osc = this.ctx.createOscillator();
            osc.type = idx === 0 ? 'sawtooth' : 'square';
            osc.frequency.setValueAtTime(chord[idx], now);
            osc.detune.setValueAtTime((idx - 1) * 7, now);
            osc.connect(chordGain);
            osc.start(now);
            osc.stop(now + duration);
        }
    }

    playSustainTick(lane = 0) {
        if (!this.ctx || this.muted) return;
        this.resume();
        const now = this.ctx.currentTime;
        const chord = this.chords[lane % this.chords.length];
        const freq = chord[1] || 164.81;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq * 1.5, now);
        osc.frequency.linearRampToValueAtTime(freq * 1.52, now + 0.04);
        osc.frequency.linearRampToValueAtTime(freq * 1.48, now + 0.08);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.09);
    }

    playDrum(type = 'kick') {
        if (!this.ctx || this.muted) return;
        this.resume();
        const now = this.ctx.currentTime;

        if (type === 'kick') {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.frequency.setValueAtTime(140, now);
            osc.frequency.exponentialRampToValueAtTime(30, now + 0.15);
            gain.gain.setValueAtTime(0.6, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now);
            osc.stop(now + 0.18);
        } else if (type === 'snare') {
            // Reuse cached noise buffer per sampleRate (zero per-hit Float32Array allocation)
            if (!this._snareNoiseBuf || this._snareNoiseBuf.sampleRate !== this.ctx.sampleRate) {
                const bufferSize = Math.floor(this.ctx.sampleRate * 0.12);
                const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
                this._snareNoiseBuf = buffer;
            }
            const noise = this.ctx.createBufferSource();
            noise.buffer = this._snareNoiseBuf;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.setValueAtTime(1000, now);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.4, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);
            noise.start(now);
        }
    }

    playHit() {
        if (!this.ctx || this.muted) return;
        this.resume();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.08);
    }

    playExplosion() {
        if (!this.ctx || this.muted) return;
        const tMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (this._lastExplMs && (tMs - this._lastExplMs) < 45) return;
        this._lastExplMs = tMs;
        this.resume();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(90, now);
        osc.frequency.exponentialRampToValueAtTime(20, now + 0.35);
        gain.gain.setValueAtTime(0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.35);
    }

    playPowerChord(chordIndex = 0) {
        this.playGuitarChord(chordIndex || 0);
    }

    playMultiKill(tier = 1) {
        if (!this.ctx || this.muted) return;
        this.resume();
        const now = this.ctx.currentTime;
        const baseFreq = 120 * Math.pow(1.14, Math.min(8, tier));
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = tier >= 4 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.55, now + 0.16);
        gain.gain.setValueAtTime(Math.min(0.42, 0.2 + tier * 0.03), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.22);

        if (tier >= 3) this.playDrum('kick');
        if (tier >= 5) this.playExplosion();
    }

    playSkillSfx(type = 'dps') {
        if (!this.ctx || this.muted) return;
        const tMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (this._lastSkillMs && (tMs - this._lastSkillMs) < 40) return;
        this._lastSkillMs = tMs;
        this.resume();
        const now = this.ctx.currentTime;

        try {
            if (type === 'burn' || type === 'aoe_burn' || type === 'fire') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(160, now);
                osc.frequency.exponentialRampToValueAtTime(45, now + 0.32);
                gain.gain.setValueAtTime(0.35, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.32);
            } else if (type === 'stun' || type === 'emp' || type === 'chain_lightning' || type === 'radiation') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(680, now);
                osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
                gain.gain.setValueAtTime(0.28, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.22);
            } else if (type === 'earthquake' || type === 'heavy_dps' || type === 'cataclysm' || type === 'heavy_aoe') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(95, now);
                osc.frequency.exponentialRampToValueAtTime(25, now + 0.40);
                gain.gain.setValueAtTime(0.48, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.40);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.40);
                this.playDrum('kick');
            } else if (type === 'heal' || type === 'shield' || type === 'buff') {
                [330, 440, 660].forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.04);
                    gain.gain.setValueAtTime(0.18, now + idx * 0.04);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
                    osc.connect(gain);
                    gain.connect(this.masterGain);
                    osc.start(now + idx * 0.04);
                    osc.stop(now + 0.35);
                });
            } else {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(280, now);
                osc.frequency.exponentialRampToValueAtTime(80, now + 0.18);
                gain.gain.setValueAtTime(0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.18);
            }
        } catch(e) {}
    }

    preloadCrowdSfx() {
        if (!this.ctx || typeof fetch !== 'function') return;
        this.loadCrowdBuffer('cheer');
        this.loadCrowdBuffer('boo');
    }

    loadCrowdBuffer(type) {
        if (this.crowdBuffers[type]) return Promise.resolve(this.crowdBuffers[type]);
        if (this.crowdLoading[type]) return this.crowdLoading[type];
        const url = this.crowdPaths[type];
        if (!this.ctx || !url || typeof fetch !== 'function') return Promise.resolve(null);
        this.crowdLoading[type] = fetch(url)
            .then(res => res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP ' + res.status)))
            .then(buf => this.ctx.decodeAudioData(buf))
            .then(decoded => {
                this.crowdBuffers[type] = decoded;
                this.crowdLoading[type] = null;
                return decoded;
            })
            .catch(() => { this.crowdLoading[type] = null; return null; });
        return this.crowdLoading[type];
    }

    fadeOutAndStopCrowd(entry, fadeSec = 0.30) {
        if (!entry) return;
        entry.isFadingOut = true;
        if (entry.fadeTimer) { clearInterval(entry.fadeTimer); entry.fadeTimer = null; }
        if (entry.stopTimer) { clearTimeout(entry.stopTimer); entry.stopTimer = null; }

        if (entry.gainNode && entry.source && this.ctx) {
            try {
                const now = this.ctx.currentTime;
                const g = entry.gainNode.gain;
                const curVal = Math.max(0.0001, (typeof g.value === 'number' && g.value > 0) ? g.value : (entry.targetVol || 0.6));
                g.cancelScheduledValues(now);
                g.setValueAtTime(curVal, now);
                g.linearRampToValueAtTime(0.0001, now + fadeSec);
                entry.source.stop(now + fadeSec + 0.03);
            } catch (e) {}
        } else if (entry.audioEl) {
            const el = entry.audioEl;
            const steps = Math.max(2, Math.round((fadeSec * 1000) / 30));
            const startVol = el.volume || 0;
            let step = 0;
            entry.fadeTimer = setInterval(() => {
                step++;
                el.volume = Math.max(0, startVol * (1 - step / steps));
                if (step >= steps) {
                    clearInterval(entry.fadeTimer);
                    entry.fadeTimer = null;
                    try { el.pause(); el.currentTime = 0; } catch (e) {}
                }
            }, 30);
        }
        if (this.crowdActive === entry) this.crowdActive = null;
    }

    stopCrowdSfx(fadeSec = 0.35) {
        this._crowdReqToken++;
        if (this.crowdActive) this.fadeOutAndStopCrowd(this.crowdActive, fadeSec);
    }

    _startWebAudioCrowd(type, buffer, fadeIn, fadeOut, volume) {
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        const gainNode = this.ctx.createGain();
        source.connect(gainNode);
        gainNode.connect(this.crowdMasterGain || this.ctx.destination);

        const now = this.ctx.currentTime;
        const dur = Math.max(0.5, buffer.duration || (type === 'cheer' ? 9.5 : 2.5));
        const fi = Math.min(fadeIn, dur * 0.35);
        const fo = Math.min(fadeOut, dur * 0.45);
        const fadeOutStart = Math.max(now + fi, now + dur - fo);

        gainNode.gain.setValueAtTime(0.0001, now);
        gainNode.gain.linearRampToValueAtTime(volume, now + fi);
        gainNode.gain.setValueAtTime(volume, fadeOutStart);
        gainNode.gain.linearRampToValueAtTime(0.0001, now + dur);

        const entry = {
            type, source, gainNode, audioEl: null, startedAt: now, duration: dur,
            endTime: now + dur, fadeOutSec: fo, targetVol: volume,
            isFadingOut: false, fadeTimer: null, stopTimer: null
        };
        this.crowdActive = entry;
        source.onended = () => { if (this.crowdActive === entry) this.crowdActive = null; };
        source.start(now);
        return entry;
    }

    _startHtmlAudioCrowd(type, fadeIn, fadeOut, volume) {
        const url = this.crowdPaths[type];
        if (typeof Audio === 'undefined' || !url) return null;
        const audioEl = new Audio(url);
        audioEl.volume = 0;
        audioEl.muted = this.muted;
        const entry = {
            type, source: null, gainNode: null, audioEl, startedAt: performance.now() / 1000,
            duration: type === 'cheer' ? 9.5 : 2.5, fadeOutSec: fadeOut,
            targetVol: volume, isFadingOut: false, fadeTimer: null, stopTimer: null
        };
        this.crowdActive = entry;

        const fiMs = Math.max(60, fadeIn * 1000);
        const steps = Math.max(2, Math.round(fiMs / 30));
        let step = 0;
        entry.fadeTimer = setInterval(() => {
            if (entry.isFadingOut) { clearInterval(entry.fadeTimer); entry.fadeTimer = null; return; }
            step++;
            audioEl.volume = Math.min(entry.targetVol, entry.targetVol * (step / steps));
            if (step >= steps) { clearInterval(entry.fadeTimer); entry.fadeTimer = null; }
        }, 30);

        audioEl.addEventListener('timeupdate', () => {
            if (entry.isFadingOut || !audioEl.duration || isNaN(audioEl.duration)) return;
            entry.duration = audioEl.duration;
            const rem = audioEl.duration - audioEl.currentTime;
            if (rem <= entry.fadeOutSec && rem >= 0) {
                audioEl.volume = Math.max(0, entry.targetVol * (rem / Math.max(0.05, entry.fadeOutSec)));
            }
        });
        audioEl.addEventListener('ended', () => {
            if (entry.fadeTimer) { clearInterval(entry.fadeTimer); entry.fadeTimer = null; }
            if (this.crowdActive === entry) this.crowdActive = null;
        });
        const p = audioEl.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        return entry;
    }

    playCrowdSfx(type, opts = {}) {
        if (this.muted || (this.volumes && this.volumes.sfx <= 0)) return { started: false, continued: false, muted: true, type };
        const fadeIn = opts.fadeIn != null ? opts.fadeIn : 0.30;
        const fadeOut = opts.fadeOut != null ? opts.fadeOut : 0.75;
        const volume = opts.volume != null ? opts.volume : 0.62;
        this.resume();

        const active = this.crowdActive;
        if (active) {
            let remaining = 0;
            if (active.gainNode && this.ctx) {
                remaining = active.endTime - this.ctx.currentTime;
            } else if (active.audioEl) {
                const dur = (active.audioEl.duration && !isNaN(active.audioEl.duration)) ? active.audioEl.duration : active.duration;
                remaining = !active.audioEl.ended ? Math.max(0, dur - (active.audioEl.currentTime || 0)) : 0;
            }
            const minContinue = (type === 'cheer') ? 1.2 : 0.6;
            if (active.type === type && remaining > minContinue) {
                const target = Math.max(active.targetVol, volume);
                active.targetVol = target;
                active.isFadingOut = false;
                if (active.gainNode && this.ctx) {
                    const now = this.ctx.currentTime;
                    const g = active.gainNode.gain;
                    const curVal = Math.max(0.0001, (typeof g.value === 'number' && g.value > 0) ? g.value : active.targetVol);
                    const swellDur = Math.min(fadeIn, 0.30, remaining * 0.3);
                    const tailFade = Math.min(fadeOut, Math.max(0.25, (remaining - swellDur) * 0.45));
                    const tailStart = Math.max(now + swellDur, active.endTime - tailFade);
                    g.cancelScheduledValues(now);
                    g.setValueAtTime(curVal, now);
                    g.linearRampToValueAtTime(target, now + swellDur);
                    g.setValueAtTime(target, tailStart);
                    g.linearRampToValueAtTime(0.0001, active.endTime);
                } else if (active.audioEl) {
                    if (active.fadeTimer) { clearInterval(active.fadeTimer); active.fadeTimer = null; }
                    const startV = active.audioEl.volume || 0;
                    let step = 0;
                    active.fadeTimer = setInterval(() => {
                        step++;
                        active.audioEl.volume = Math.min(target, startV + (target - startV) * (step / 6));
                        if (step >= 6) { clearInterval(active.fadeTimer); active.fadeTimer = null; }
                    }, 30);
                }
                return { started: false, continued: true, type };
            }
            this.fadeOutAndStopCrowd(active, active.type === type ? 0.25 : 0.22);
        }

        const token = ++this._crowdReqToken;
        if (this.ctx && this.crowdBuffers[type]) {
            this._startWebAudioCrowd(type, this.crowdBuffers[type], fadeIn, fadeOut, volume);
            return { started: true, continued: false, type, backend: 'webaudio' };
        }
        if (this.ctx && typeof fetch === 'function') {
            this.loadCrowdBuffer(type).then(buf => {
                if (token !== this._crowdReqToken || this.muted) return;
                if (this.crowdActive && this.crowdActive.type === type) return;
                if (buf) this._startWebAudioCrowd(type, buf, fadeIn, fadeOut, volume);
                else this._startHtmlAudioCrowd(type, fadeIn, fadeOut, volume);
            });
            return { started: true, continued: false, pending: true, type };
        }
        this._startHtmlAudioCrowd(type, fadeIn, fadeOut, volume);
        return { started: true, continued: false, type, backend: 'htmlaudio' };
    }

    playCrowdCheer(opts = {}) { return this.playCrowdSfx('cheer', { fadeIn: 0.35, fadeOut: 0.85, volume: 0.62, ...opts }); }
    playCrowdBoo(opts = {}) { return this.playCrowdSfx('boo', { fadeIn: 0.18, fadeOut: 0.55, volume: 0.65, ...opts }); }

    clampVol(val, fallback = 50) {
        const n = Number(val);
        if (!Number.isFinite(n)) return fallback;
        return Math.max(0, Math.min(100, Math.round(n)));
    }

    loadAudioSettings() {
        const defaults = { sfx: 50, battleMusic: 50, menuMusic: 50 };
        try {
            if (typeof localStorage !== 'undefined') {
                const raw = localStorage.getItem(this.audioSettingsKey || 'gvs_audio_settings_v1');
                if (raw) {
                    const p = JSON.parse(raw);
                    return {
                        sfx: this.clampVol(p && p.sfx, 50),
                        battleMusic: this.clampVol(p && p.battleMusic, 50),
                        menuMusic: this.clampVol(p && p.menuMusic, 50)
                    };
                }
            }
        } catch (e) {}
        return defaults;
    }

    saveAudioSettings() {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(this.audioSettingsKey, JSON.stringify(this.volumes));
            }
        } catch (e) {}
    }

    getSfxGain() { return this.muted ? 0 : (this.volumes.sfx / 100) * 0.6; }
    getCrowdGain() { return this.muted ? 0 : (this.volumes.sfx / 100); }
    getBattleMusicGain() { return this.muted ? 0 : (this.volumes.battleMusic / 100); }
    getMenuMusicGain() { return this.muted ? 0 : (this.volumes.menuMusic / 100); }

    setVolume(channel, value) {
        if (channel !== 'sfx' && channel !== 'battleMusic' && channel !== 'menuMusic') return null;
        const clamped = this.clampVol(value, 50);
        this.volumes[channel] = clamped;
        this.saveAudioSettings();
        this.applyVolumes();
        if (channel === 'menuMusic') {
            if (clamped <= 0 && this.menuBgmAudio) {
                try { this.menuBgmAudio.pause(); } catch (e) {}
            } else if (clamped > 0 && !this.muted && !this.menuBgmPausedByContext && this.currentScreen !== 'battle') {
                this.resumeMenuBgm();
            }
        }
        return clamped;
    }

    applyVolumes() {
        if (this.ctx) {
            if (this.masterGain) this.masterGain.gain.setValueAtTime(this.getSfxGain(), this.ctx.currentTime);
            if (this.crowdMasterGain) this.crowdMasterGain.gain.setValueAtTime(this.getCrowdGain(), this.ctx.currentTime);
        }
        if (this.crowdActive && this.crowdActive.audioEl) {
            this.crowdActive.audioEl.muted = this.muted || this.volumes.sfx <= 0;
        }
        if (typeof window !== 'undefined' && window.game && window.game.rhythm && window.game.rhythm.songAudio) {
            const sa = window.game.rhythm.songAudio;
            sa.muted = this.muted;
            sa.volume = this.getBattleMusicGain();
        }
        if (this.menuBgmAudio) {
            this.menuBgmAudio.muted = this.muted;
            this.menuBgmAudio.volume = this.getMenuMusicGain();
            if ((this.muted || this.volumes.menuMusic <= 0) && !this.menuBgmAudio.paused) {
                try { this.menuBgmAudio.pause(); } catch (e) {}
            }
        }
        this.syncVolumeSlidersUI();
    }

    getMenuMusicPool() {
        const pool = [], seen = new Set();
        const pushList = (list) => {
            if (!Array.isArray(list)) return;
            for (let i = 0; i < list.length; i++) {
                const s = list[i];
                const src = s && s.audioData;
                if (typeof src === 'string' && !src.startsWith('blob:') && src.length > 5 && !seen.has(src)) {
                    seen.add(src);
                    pool.push(s);
                }
            }
        };
        if (typeof window !== 'undefined') pushList(window.OFFICIAL_SONGS);
        else if (typeof globalThis !== 'undefined' && globalThis.OFFICIAL_SONGS) pushList(globalThis.OFFICIAL_SONGS);
        if (typeof window !== 'undefined' && window.songDB && typeof window.songDB.getAllSongs === 'function') {
            try { pushList(window.songDB.getAllSongs()); } catch (e) {}
        }
        return pool;
    }

    startMenuBgm(forceNext = false) {
        if (this.currentScreen === 'battle' || this.menuBgmPausedByContext || this.muted || this.volumes.menuMusic <= 0) {
            return { playing: false };
        }
        if (typeof Audio !== 'function') return { playing: false, reason: 'no_audio_api' };
        const pool = this.getMenuMusicPool();
        if (pool.length === 0) return { playing: false, reason: 'empty_pool' };

        let nextIdx = Math.floor(Math.random() * pool.length);
        if (pool.length > 1 && nextIdx === this.menuBgmTrackIndex) {
            nextIdx = (nextIdx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
        }
        this.menuBgmTrackIndex = nextIdx;
        const track = pool[nextIdx];

        if (this.menuBgmAudio && !forceNext && this.menuBgmAudio._trackSrc === track.audioData && !this.menuBgmAudio.ended) {
            this.menuBgmAudio.volume = this.getMenuMusicGain();
            this.menuBgmAudio.muted = this.muted;
            const p0 = this.menuBgmAudio.play();
            if (p0 && typeof p0.catch === 'function') p0.catch(() => { this.menuBgmNeedsUnlock = true; this.bindMenuBgmUnlock(); });
            return { playing: true, track };
        }

        if (this.menuBgmAudio) { try { this.menuBgmAudio.pause(); } catch (e) {} }
        try {
            const audio = new Audio(track.audioData);
            audio._trackSrc = track.audioData;
            audio.volume = this.getMenuMusicGain();
            audio.muted = this.muted;
            audio.onended = () => { if (this.menuBgmAudio === audio) this.startMenuBgm(true); };
            audio.onerror = () => { if (this.menuBgmAudio === audio) this.menuBgmAudio = null; };
            this.menuBgmAudio = audio;
            const p = audio.play();
            if (p && typeof p.catch === 'function') {
                p.catch(() => { this.menuBgmNeedsUnlock = true; this.bindMenuBgmUnlock(); });
            }
            return { playing: true, track };
        } catch (e) {
            return { playing: false };
        }
    }

    pauseMenuBgm(byContext = true) {
        if (byContext) this.menuBgmPausedByContext = true;
        if (this.menuBgmAudio) { try { this.menuBgmAudio.pause(); } catch (e) {} }
    }

    resumeMenuBgm() {
        this.menuBgmPausedByContext = false;
        if (this.currentScreen === 'battle' || this.muted || this.volumes.menuMusic <= 0) return;
        if (this.menuBgmAudio && !this.menuBgmAudio.ended) {
            this.menuBgmAudio.volume = this.getMenuMusicGain();
            this.menuBgmAudio.muted = this.muted;
            const p = this.menuBgmAudio.play();
            if (p && typeof p.catch === 'function') p.catch(() => { this.menuBgmNeedsUnlock = true; this.bindMenuBgmUnlock(); });
        } else {
            this.startMenuBgm();
        }
    }

    onScreenChange(screenName) {
        this.currentScreen = screenName || 'menu';
        if (this.currentScreen === 'battle') this.pauseMenuBgm(true);
        else this.resumeMenuBgm();
    }

    bindMenuBgmUnlock() {
        if (this.menuBgmUnlockBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
        this.menuBgmUnlockBound = true;
        const unlock = () => {
            if (!this.menuBgmNeedsUnlock) return;
            this.menuBgmNeedsUnlock = false;
            this.resume();
            if (this.currentScreen !== 'battle' && !this.menuBgmPausedByContext && this.volumes.menuMusic > 0) {
                this.resumeMenuBgm();
            }
        };
        document.addEventListener('pointerdown', unlock, { once: true });
        document.addEventListener('keydown', unlock, { once: true });
    }

    syncVolumeSlidersUI() {
        if (typeof document === 'undefined') return;
        const map = [
            ['vol-sfx-slider', 'vol-sfx-val', this.volumes.sfx],
            ['vol-battle-music-slider', 'vol-battle-music-val', this.volumes.battleMusic],
            ['vol-menu-music-slider', 'vol-menu-music-val', this.volumes.menuMusic]
        ];
        for (let i = 0; i < map.length; i++) {
            const sl = document.getElementById(map[i][0]), lb = document.getElementById(map[i][1]);
            if (sl) {
                sl.value = String(map[i][2]);
                if (sl.style && typeof sl.style.setProperty === 'function') sl.style.setProperty('--pct', `${map[i][2]}%`);
            }
            if (lb) lb.innerText = `${map[i][2]}%`;
        }
    }

    initAudioSettingsUI() {
        if (typeof document === 'undefined') return;
        const bindings = [
            ['vol-sfx-slider', 'sfx', 'vol-sfx-val'],
            ['vol-battle-music-slider', 'battleMusic', 'vol-battle-music-val'],
            ['vol-menu-music-slider', 'menuMusic', 'vol-menu-music-val']
        ];
        bindings.forEach(([id, key, valId]) => {
            const el = document.getElementById(id);
            if (!el || el._volBound) return;
            el._volBound = true;
            el.addEventListener('input', (e) => {
                const v = this.setVolume(key, e.target.value);
                if (v !== null && el.style && typeof el.style.setProperty === 'function') el.style.setProperty('--pct', `${v}%`);
                const lb = document.getElementById(valId);
                if (lb && v !== null) lb.innerText = `${v}%`;
            });
        });
        this.syncVolumeSlidersUI();
    }
}

window.soundEngine = new SoundEngine();
