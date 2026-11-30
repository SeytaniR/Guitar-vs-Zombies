// Player Online Profile & Nickname System (Guitar vs Zombies - 281Games)
(function (globalScope) {
    const STORAGE_KEY = 'gvs_player_nickname';
    const DEFAULT_NICK = 'Rockstar#0281';

    class PlayerProfileSystem {
        constructor() {
            this.nickname = this.loadNickname();
            this.bound = false;
        }

        tr(key, fallback, params) {
            return (typeof i18n !== 'undefined' && typeof i18n.t === 'function')
                ? i18n.t(key, fallback, params)
                : fallback;
        }

        sanitize(raw) {
            if (typeof raw !== 'string') return '';
            return raw.replace(/[<>"'`\\\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
        }

        loadNickname() {
            try {
                if (typeof localStorage !== 'undefined') {
                    const saved = this.sanitize(localStorage.getItem(STORAGE_KEY) || '');
                    if (saved.length >= 2) return saved;
                }
            } catch (e) {}
            return '';
        }

        hasCustomNickname() {
            return Boolean(this.nickname && this.nickname.length >= 2);
        }

        getNickname() {
            return this.hasCustomNickname() ? this.nickname : DEFAULT_NICK;
        }

        setNickname(raw) {
            const cleaned = this.sanitize(raw);
            if (cleaned.length < 2) {
                return { ok: false, reason: 'too_short', nickname: this.getNickname() };
            }
            this.nickname = cleaned;
            try {
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem(STORAGE_KEY, cleaned);
                }
            } catch (e) {}
            this.syncUI();
            return { ok: true, nickname: cleaned };
        }

        init() {
            this.bindUI();
            this.syncUI();
        }

        bindUI() {
            if (this.bound || typeof document === 'undefined') return;
            const input = document.getElementById('menu-player-nick-input');
            const saveBtn = document.getElementById('menu-player-nick-save-btn');
            const submit = () => {
                if (!input) return;
                if (!input.value.trim() && document.activeElement !== input) {
                    input.focus();
                    return;
                }
                const res = this.setNickname(input.value);
                if (res.ok) {
                    if (window.soundEngine && typeof window.soundEngine.playPowerChord === 'function') {
                        window.soundEngine.playPowerChord(2);
                    }
                    if (window.game && typeof window.game.showToast === 'function') {
                        window.game.showToast(this.tr('nickSavedToast', `🎸 Nick salvo: ${res.nickname}`, { nick: res.nickname }));
                    }
                    input.blur();
                } else if (window.game && typeof window.game.showToast === 'function') {
                    window.game.showToast(this.tr('nickTooShortToast', '⚠️ Nick precisa de pelo menos 2 letras!'));
                }
            };
            if (saveBtn) saveBtn.addEventListener('click', submit);
            if (input) {
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); submit(); }
                });
            }
            this.bound = true;
        }

        syncUI() {
            if (typeof document === 'undefined') return;
            const input = document.getElementById('menu-player-nick-input');
            const rankEl = document.getElementById('menu-online-rank');
            const avatarEl = document.getElementById('menu-online-avatar');
            const tagEl = document.getElementById('menu-online-display');
            const nick = this.getNickname();
            if (input && document.activeElement !== input) {
                input.value = this.hasCustomNickname() ? this.nickname : '';
                input.placeholder = this.hasCustomNickname() ? nick : DEFAULT_NICK;
            }
            if (tagEl) tagEl.textContent = nick;
            if (avatarEl && window.guitaristPool) {
                const hero = (typeof window.guitaristPool.getSelectedGuitarist === 'function' ? window.guitaristPool.getSelectedGuitarist() : null)
                    || (typeof window.guitaristPool.getActiveGuitarist === 'function' ? window.guitaristPool.getActiveGuitarist() : null);
                if (hero && (hero.icon || hero.avatar)) avatarEl.src = hero.icon || hero.avatar;
            }
            if (rankEl && window.pvpSystem && typeof window.pvpSystem.getRank === 'function') {
                const r = window.pvpSystem.getRank();
                rankEl.textContent = `${r.badge} ${window.pvpSystem.playerTrophies || 0}`;
            }
        }
    }

    globalScope.PlayerProfileSystem = PlayerProfileSystem;
    if (typeof window !== 'undefined') window.PlayerProfileSystem = PlayerProfileSystem;
    if (typeof module !== 'undefined' && module.exports) module.exports = PlayerProfileSystem;
})(typeof window !== 'undefined' ? window : globalThis);
