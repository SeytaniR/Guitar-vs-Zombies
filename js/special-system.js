// ==========================================================================
// SPECIAL SYSTEM - Solo Especial 2x Power-Up (PvE & PvP)
// Charges via player combo up to 100%. Single-use per match.
// Grants 2x Points and 2x Damage for the duration defined by the active guitarist.
// After activation, the meter exhausts and CANNOT recharge for that match.
// ==========================================================================
class SpecialSystem {
    constructor() {
        this.specialMeter = 0;           // 0 to 100 (%)
        this.isSpecialActive = false;     // True during active duration
        this.specialUsed = false;         // True once activated; blocks recharging
        this.specialDuration = 6.0;       // Duration in seconds (from active guitarist)
        this.specialDurationMax = 12.0;   // Strict ceiling/cap in seconds
        this.specialTimeLeft = 0;         // Countdown timer
        this.btnEl = null;
        this.fillEl = null;
        this.pctEl = null;
        this.initialized = false;
    }

    init() {
        this.btnEl = document.getElementById('battle-special-btn');
        this.fillEl = document.getElementById('special-progress-fill');
        this.pctEl = document.getElementById('special-meter-text');

        if (this.btnEl && !this.initialized) {
            if (typeof this.btnEl.addEventListener === 'function') {
                this._lastTriggerAt = 0;
                const tryPointerActivate = (e) => {
                    if (e && e.cancelable && typeof e.preventDefault === 'function') e.preventDefault();
                    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                    const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
                    if (now - this._lastTriggerAt < 220) return;
                    this._lastTriggerAt = now;
                    this.activateSpecial();
                };
                this.btnEl.addEventListener('pointerdown', tryPointerActivate);
                this.btnEl.addEventListener('touchstart', tryPointerActivate, { passive: false });
                this.btnEl.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
                    if (now - this._lastTriggerAt < 220) return;
                    this._lastTriggerAt = now;
                    this.activateSpecial();
                });
            }
        }

        if (!this.initialized && typeof window !== 'undefined') {
            window.addEventListener('keydown', (e) => {
                if (e.code === 'Space' || e.key === ' ' || e.key === 's' || e.key === 'S') {
                    if (window.game && window.game.currentScreen === 'battle' && !window.game.isBattlePaused) {
                        if (this.canActivate()) {
                            e.preventDefault();
                            this.activateSpecial();
                        }
                    }
                }
            });
            this.initialized = true;
        }

        this.reset();
    }

    reset() {
        this.specialMeter = 0;
        this.isSpecialActive = false;
        this.specialUsed = false;
        this.specialTimeLeft = 0;

        // Fetch active hero special duration + Talent Tree bonuses
        const heroStats = (window.guitaristPool && typeof window.guitaristPool.getHeroStats === 'function')
            ? window.guitaristPool.getHeroStats(window.guitaristPool.selectedGuitaristId)
            : null;
        this.specialDuration = this.getEffectiveDuration(heroStats);
        this.specialDurationMax = Math.max((heroStats && heroStats.specialDurationMax) ? heroStats.specialDurationMax : 12.0, this.specialDuration);

        if (window.game && window.game.combat) {
            window.game.combat.isSpecialActive = false;
        }

        this.updateUI();
    }

    onComboHit(combo) {
        if (this.specialUsed || this.isSpecialActive) return;
        // Charges based on combo: each hit gives base 2.0% + combo scaling up to 5.0%
        const comboBonus = Math.min(3.0, (combo || 0) * 0.08);
        const gain = 2.0 + comboBonus;
        this.specialMeter = Math.min(100, this.specialMeter + gain);
        this.updateUI();
    }

    getSpecialDamageMult() {
        const bonus = (window.talentSystem && typeof window.talentSystem.getStat === 'function')
            ? (window.talentSystem.getStat('special_fury') || 0) : 0;
        return Math.min(3.0, Math.max(2.0, Math.round((2.0 + bonus) * 10) / 10));
    }

    getEffectiveDuration(heroStats = null) {
        const base = (heroStats && heroStats.specialDuration) ? heroStats.specialDuration : 6.0;
        const bonus = (window.talentSystem && typeof window.talentSystem.getStat === 'function')
            ? (window.talentSystem.getStat('special_encore') || 0) : 0;
        return Math.round((base + bonus) * 10) / 10;
    }

    canActivate() {
        return !this.specialUsed && !this.isSpecialActive && this.specialMeter >= 100;
    }

    activateSpecial() {
        if (!this.canActivate()) return false;

        // Mark as used immediately - can only be activated ONCE per battle!
        this.specialUsed = true;
        this.isSpecialActive = true;

        // Refresh duration from active hero + Talent Tree bonus
        const heroStats = (window.guitaristPool && typeof window.guitaristPool.getHeroStats === 'function')
            ? window.guitaristPool.getHeroStats(window.guitaristPool.selectedGuitaristId)
            : null;
        this.specialDuration = this.getEffectiveDuration(heroStats);
        this.specialDurationMax = Math.max((heroStats && heroStats.specialDurationMax) ? heroStats.specialDurationMax : 12.0, this.specialDuration);
        this.specialTimeLeft = Math.min(this.specialDurationMax, this.specialDuration);
        if (window.soundEngine && typeof window.soundEngine.playCrowdCheer === 'function') {
            window.soundEngine.playCrowdCheer({ fadeIn: 0.35, fadeOut: 0.85, volume: 0.58 });
        }

        if (window.game && window.game.combat) {
            window.game.combat.isSpecialActive = true;
            const combat = window.game.combat;
            const heroPos = combat.getHeroPosition();

            // Audio & VFX explosive activation feedback
            if (window.soundEngine && typeof window.soundEngine.playPowerChord === 'function') {
                window.soundEngine.playPowerChord();
            }
            if (combat.fx) {
                combat.fx.spawnBurst(heroPos.x, heroPos.y, '#ffd700', 16, 90, 4, 0.5);
                combat.fx.shockwaves.push({ x: heroPos.x, y: heroPos.y, radius: 6, maxRadius: 55, color: '#ffd700', lineWidth: 4, alpha: 1.0 });
            }
            combat.triggerShake(9);
            const mult = this.getSpecialDamageMult();
            const multStr = (mult % 1 === 0) ? mult.toFixed(0) : mult.toFixed(1);
            const tr = (k, f, p) => (typeof i18n !== 'undefined' ? i18n.t(k, f, p) : f);
            combat.addFloatingText(tr('specialActivatedToast', `🔥 SOLO ESPECIAL ${multStr}X ATIVADO! ⚡`, { mult: multStr }), combat.canvas.width / 2, combat.canvas.height * 0.42, '#ffd700', true);
        }

        this.updateUI();
        return true;
    }

    update(dt) {
        if (!this.isSpecialActive) return;

        this.specialTimeLeft -= dt;
        if (this.specialTimeLeft <= 0) {
            this.specialTimeLeft = 0;
            this.isSpecialActive = false;
            this.specialMeter = 0;

            if (window.game && window.game.combat) {
                const tr = (k, f) => (typeof i18n !== 'undefined' ? i18n.t(k, f) : f);
                window.game.combat.isSpecialActive = false;
                window.game.combat.addFloatingText(tr('specialEnded', '⚡ ESPECIAL ENCERRADO!'), window.game.combat.canvas.width / 2, window.game.combat.canvas.height * 0.42, '#aaaaaa', false);
            }
        } else {
            // Visual meter drain while active to show duration remaining
            this.specialMeter = Math.max(0, (this.specialTimeLeft / this.specialDuration) * 100);
        }

        this.updateUI();
    }

    updateUI() {
        if (!this.btnEl) {
            this.btnEl = document.getElementById('battle-special-btn');
            this.fillEl = document.getElementById('special-progress-fill');
            this.pctEl = document.getElementById('special-meter-text');
            this._lastUIState = {};
        }
        if (!this.btnEl) return;
        const s = this._lastUIState || (this._lastUIState = {});

        const isReady = this.canActivate();
        const isActive = this.isSpecialActive;
        const isExhausted = this.specialUsed && !isActive;

        // Button interactive state
        const shouldDisable = !isReady && !isActive;
        if (s.disabled !== shouldDisable) {
            s.disabled = shouldDisable;
            this.btnEl.disabled = shouldDisable;
        }

        // CSS Classes (Cached state check)
        if (s.ready !== isReady || s.active !== isActive || s.exhausted !== isExhausted) {
            s.ready = isReady; s.active = isActive; s.exhausted = isExhausted;
            if (this.btnEl.classList) {
                if (typeof this.btnEl.classList.toggle === 'function') {
                    this.btnEl.classList.toggle('ready', isReady);
                    this.btnEl.classList.toggle('active', isActive);
                    this.btnEl.classList.toggle('exhausted', isExhausted);
                } else {
                    if (isReady) this.btnEl.classList.add('ready'); else this.btnEl.classList.remove('ready');
                    if (isActive) this.btnEl.classList.add('active'); else this.btnEl.classList.remove('active');
                    if (isExhausted) this.btnEl.classList.add('exhausted'); else this.btnEl.classList.remove('exhausted');
                }
            }
        }

        // Progress bar fill width (integer-percentage throttling prevents continuous layout repaint)
        const meterInt = Math.floor(this.specialMeter);
        if (s.meterInt !== meterInt && this.fillEl && this.fillEl.style) {
            s.meterInt = meterInt;
            this.fillEl.style.width = `${Math.min(100, Math.max(0, meterInt))}%`;
        }

        // Percentage / Status label
        if (this.pctEl) {
            const tr = (k, f) => (typeof i18n !== 'undefined' ? i18n.t(k, f) : f);
            const mult = this.getSpecialDamageMult();
            const multStr = (mult % 1 === 0) ? mult.toFixed(0) : mult.toFixed(1);
            let labelText;
            if (isActive) labelText = `🔥 ${multStr}X (${this.specialTimeLeft.toFixed(1)}s)`;
            else if (isExhausted) labelText = tr('specialUsed', 'USADO ✖');
            else if (isReady) labelText = tr('specialReady', 'PRONTO! ⚡');
            else labelText = `${meterInt}%`;

            if (s.labelText !== labelText) {
                s.labelText = labelText;
                this.pctEl.innerText = labelText;
            }
        }
    }
}

if (typeof window !== 'undefined') {
    window.SpecialSystem = SpecialSystem;
    window.specialSystem = new SpecialSystem();
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SpecialSystem;
}
