// 7-Day Daily Login Rock Event System (Guitar vs Zombies - 281Games)
(function (globalScope) {
    const STORAGE_KEY = 'gvs_daily_login_v1';
    const DAILY_REWARDS = [1000, 2000, 3000, 4000, 5000, 6000, 10000];
    const DAILY_ART = [
        'assets/events/daily_gold_small.jpg',
        'assets/events/daily_gold_small.jpg',
        'assets/events/daily_gold_medium.jpg',
        'assets/events/daily_gold_medium.jpg',
        'assets/events/daily_gold_large.jpg',
        'assets/events/daily_gold_large.jpg',
        'assets/events/daily_gold_jackpot.jpg'
    ];

    class DailyLoginSystem {
        constructor(initialDate = null) {
            this.rewards = DAILY_REWARDS.slice();
            this.artPaths = DAILY_ART.slice();
            this.state = this.loadState(initialDate);
            this.promptedDayKey = null;
            this.bound = false;
        }

        tr(key, fallback, params) {
            return (typeof i18n !== 'undefined' && typeof i18n.t === 'function')
                ? i18n.t(key, fallback, params)
                : fallback;
        }

        toDayKey(dateObj) {
            const d = (dateObj instanceof Date) ? dateObj : new Date(dateObj || Date.now());
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        }

        diffDays(fromKey, toKey) {
            if (!fromKey || !toKey) return 0;
            const a = fromKey.split('-').map(Number);
            const b = toKey.split('-').map(Number);
            const utcA = Date.UTC(a[0], (a[1] || 1) - 1, a[2] || 1);
            const utcB = Date.UTC(b[0], (b[1] || 1) - 1, b[2] || 1);
            return Math.round((utcB - utcA) / 86400000);
        }

        createFreshState(todayKey, cyclesCompleted = 0) {
            return {
                cycleStartDate: todayKey,
                days: ['available', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked'],
                lastOpenedDate: null,
                cyclesCompleted: cyclesCompleted
            };
        }

        loadState(initialDate = null) {
            try {
                if (typeof localStorage !== 'undefined') {
                    const raw = localStorage.getItem(STORAGE_KEY);
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (parsed && Array.isArray(parsed.days) && parsed.days.length === 7 && parsed.cycleStartDate) {
                            return parsed;
                        }
                    }
                }
            } catch (e) {}
            return this.createFreshState(this.toDayKey(initialDate || new Date()), 0);
        }

        saveState() {
            try {
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
                }
            } catch (e) {}
        }

        syncCalendar(nowDate = new Date()) {
            const todayKey = this.toDayKey(nowDate);
            if (!this.state || !this.state.cycleStartDate || !Array.isArray(this.state.days) || this.state.days.length !== 7) {
                this.state = this.createFreshState(todayKey, 0);
            }
            let dayIndex = this.diffDays(this.state.cycleStartDate, todayKey);
            if (dayIndex < 0) dayIndex = 0;

            if (dayIndex >= 7) {
                const nextCycle = (this.state.cyclesCompleted || 0) + 1;
                this.state = this.createFreshState(todayKey, nextCycle);
                dayIndex = 0;
            }

            // Strict missed-day rule: any prior day left unclaimed becomes 'missed' forever in this cycle
            for (let i = 0; i < 7; i++) {
                if (i < dayIndex) {
                    if (this.state.days[i] !== 'claimed') this.state.days[i] = 'missed';
                } else if (i === dayIndex) {
                    if (this.state.days[i] === 'locked' || this.state.days[i] === 'missed') {
                        this.state.days[i] = 'available';
                    }
                } else {
                    if (this.state.days[i] !== 'claimed') this.state.days[i] = 'locked';
                }
            }

            this.currentDayIndex = dayIndex;
            this.todayKey = todayKey;
            this.saveState();
            return { dayIndex, todayKey, state: this.state };
        }

        canClaimToday(nowDate = new Date()) {
            const { dayIndex, state } = this.syncCalendar(nowDate);
            return state.days[dayIndex] === 'available';
        }

        claimToday(nowDate = new Date()) {
            const { dayIndex, state } = this.syncCalendar(nowDate);
            if (state.days[dayIndex] !== 'available') {
                return { claimed: false, reason: state.days[dayIndex] || 'unavailable', dayIndex, amount: 0 };
            }
            const amount = this.rewards[dayIndex] || 1000;
            state.days[dayIndex] = 'claimed';
            this.saveState();

            if (typeof window !== 'undefined' && window.talentSystem && typeof window.talentSystem.addGold === 'function') {
                window.talentSystem.addGold(amount);
            }
            if (typeof window !== 'undefined' && window.soundEngine) {
                if (typeof window.soundEngine.playPowerChord === 'function') window.soundEngine.playPowerChord(dayIndex === 6 ? 3 : 1);
                if (typeof window.soundEngine.playCrowdCheer === 'function') {
                    window.soundEngine.playCrowdCheer({ fadeIn: 0.1, fadeOut: 0.65, volume: dayIndex === 6 ? 0.6 : 0.42 });
                }
            }
            this.renderModal(nowDate);
            this.spawnCoinBurst();
            this.updateBadge(nowDate);
            if (typeof window !== 'undefined' && window.game) {
                if (typeof window.game.updateMenuHUD === 'function') window.game.updateMenuHUD();
                if (typeof window.game.showToast === 'function') {
                    const fmt = amount.toLocaleString('pt-BR');
                    window.game.showToast(this.tr('dailyClaimedToast', `🪙 +${fmt} Ouro resgatado (Dia ${dayIndex + 1})!`, { gold: fmt, day: dayIndex + 1 }));
                }
            }
            return { claimed: true, dayIndex, amount };
        }

        checkAutoOpen(immediate = false) {
            const { todayKey } = this.syncCalendar();
            if (!this.canClaimToday()) return false;
            if (typeof window !== 'undefined' && window.i18n && typeof window.i18n.needsLanguageOnboarding === 'function' && window.i18n.needsLanguageOnboarding()) {
                return false;
            }
            if (this.promptedDayKey === todayKey) return false;
            const onMenu = (typeof window === 'undefined' || !window.game || window.game.currentScreen === 'menu' || window.game.currentScreen === 'main-menu');
            if (!onMenu) return false;
            this.promptedDayKey = todayKey;
            if (immediate) {
                this.openModal();
            } else {
                setTimeout(() => {
                    if (this.canClaimToday() && (typeof window === 'undefined' || !window.game || window.game.currentScreen === 'menu' || window.game.currentScreen === 'main-menu')) {
                        this.openModal();
                    }
                }, 350);
            }
            return true;
        }

        init() {
            this.syncCalendar();
            this.bindUI();
            this.updateBadge();
            this.checkAutoOpen(false);
        }

        bindUI() {
            if (this.bound || typeof document === 'undefined') return;
            const openBtn = document.getElementById('menu-btn-daily-login');
            const closeBtn = document.getElementById('daily-login-close-btn');
            const claimBtn = document.getElementById('daily-login-claim-btn');
            const modal = document.getElementById('daily-login-modal');
            if (openBtn) openBtn.addEventListener('click', () => this.openModal());
            if (closeBtn) closeBtn.addEventListener('click', () => this.closeModal());
            if (claimBtn) claimBtn.addEventListener('click', () => this.claimToday());
            if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) this.closeModal(); });
            this.bound = true;
        }

        updateBadge(nowDate = new Date()) {
            if (typeof document === 'undefined') return;
            const badge = document.getElementById('daily-login-badge');
            const btn = document.getElementById('menu-btn-daily-login');
            const claimable = this.canClaimToday(nowDate);
            if (badge && badge.style) badge.style.display = claimable ? 'inline-flex' : 'none';
            if (btn && btn.classList) {
                if (typeof btn.classList.toggle === 'function') btn.classList.toggle('has-reward', claimable);
                else if (claimable && typeof btn.classList.add === 'function') btn.classList.add('has-reward');
                else if (!claimable && typeof btn.classList.remove === 'function') btn.classList.remove('has-reward');
            }
        }

        openModal(nowDate = new Date()) {
            if (typeof document === 'undefined') return;
            this.renderModal(nowDate);
            const modal = document.getElementById('daily-login-modal');
            if (modal) modal.classList.add('open');
        }

        closeModal() {
            if (typeof document === 'undefined') return;
            const modal = document.getElementById('daily-login-modal');
            if (modal) modal.classList.remove('open');
        }

        spawnCoinBurst() {
            if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
            const layer = document.getElementById('daily-coin-vfx-layer');
            if (!layer) return;
            layer.innerHTML = '';
            for (let i = 0; i < 20; i++) {
                const p = document.createElement('span');
                p.className = 'daily-coin-particle';
                p.textContent = i % 4 === 0 ? '⚡' : '🪙';
                p.style.left = `${15 + Math.random() * 70}%`;
                p.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 140)}px`);
                p.style.setProperty('--dy', `${Math.round(-70 - Math.random() * 110)}px`);
                p.style.animationDelay = `${(Math.random() * 0.16).toFixed(2)}s`;
                layer.appendChild(p);
            }
            setTimeout(() => { if (layer) layer.innerHTML = ''; }, 1150);
        }

        renderModal(nowDate = new Date()) {
            if (typeof document === 'undefined') return;
            const { dayIndex, state } = this.syncCalendar(nowDate);
            const grid = document.getElementById('daily-login-grid');
            const claimBtn = document.getElementById('daily-login-claim-btn');
            const statusLabels = {
                claimed: this.tr('dailyStatusClaimed', 'RESGATADO ✓'),
                available: this.tr('dailyStatusAvailable', 'DISPONÍVEL!'),
                missed: this.tr('dailyStatusMissed', 'PERDIDO ✕'),
                locked: this.tr('dailyStatusLocked', 'EM BREVE')
            };
            if (grid) {
                grid.innerHTML = this.rewards.map((gold, idx) => {
                    const st = state.days[idx] || 'locked';
                    const isDay7 = idx === 6;
                    const dayText = this.tr('dailyDayLabel', `DIA ${idx + 1}`, { day: idx + 1 });
                    if (isDay7) {
                        return `<div class="daily-day-card status-${st} day-jackpot" data-day="7">
                            <img class="daily-day-art" src="${this.artPaths[idx]}" alt="Day 7" loading="lazy">
                            <div class="daily-jackpot-meta">
                                <span class="daily-day-num">${dayText} • JACKPOT</span>
                                <strong class="daily-day-gold">+${gold.toLocaleString('pt-BR')} 🪙</strong>
                            </div>
                            <span class="daily-day-status">${statusLabels[st] || statusLabels.locked}</span>
                        </div>`;
                    }
                    return `<div class="daily-day-card status-${st}" data-day="${idx + 1}">
                        <span class="daily-day-num">${dayText}</span>
                        <img class="daily-day-art" src="${this.artPaths[idx]}" alt="Day ${idx + 1}" loading="lazy">
                        <strong class="daily-day-gold">+${gold.toLocaleString('pt-BR')} 🪙</strong>
                        <span class="daily-day-status">${statusLabels[st] || statusLabels.locked}</span>
                    </div>`;
                }).join('');
                if (typeof grid.querySelectorAll === 'function') {
                    grid.querySelectorAll('.daily-day-card.status-available').forEach(el => {
                        el.onclick = () => this.claimToday();
                    });
                }
            }
            if (claimBtn) {
                const canClaim = state.days[dayIndex] === 'available';
                claimBtn.disabled = !canClaim;
                const amtFmt = (this.rewards[dayIndex] || 1000).toLocaleString('pt-BR');
                claimBtn.textContent = canClaim
                    ? this.tr('dailyClaimBtn', `🪙 RESGATAR DIA ${dayIndex + 1} (+${amtFmt})`, { day: dayIndex + 1, gold: amtFmt })
                    : (state.days[dayIndex] === 'claimed'
                        ? this.tr('dailyClaimedBtn', '✓ RECOMPENSA DE HOJE RESGATADA')
                        : this.tr('dailyStatusMissed', 'PERDIDO ✕'));
            }
            this.updateBadge(nowDate);
        }
    }

    globalScope.DailyLoginSystem = DailyLoginSystem;
    globalScope.DAILY_LOGIN_REWARDS = DAILY_REWARDS;
    if (typeof window !== 'undefined') window.DailyLoginSystem = DailyLoginSystem;
    if (typeof module !== 'undefined' && module.exports) module.exports = DailyLoginSystem;
})(typeof window !== 'undefined' ? window : globalThis);
