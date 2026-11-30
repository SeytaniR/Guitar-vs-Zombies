// PvP System Module (Asynchronous Simulated Online Matchmaking, Realistic Virtual Opponent, Center Spawning & Cross-Healing)

class PvPSystem {
    constructor() {
        this.state = 'idle'; // 'idle', 'searching', 'matched', 'versus', 'playing', 'ended'
        this.opponent = null;
        this.searchTimer = 0;
        this.searchTargetTime = 3.2;
        this.versusCountdown = 3;
        this.matchInterval = null;
        this.playerTrophies = parseInt(localStorage.getItem('gvs_pvp_trophies') || '0', 10);
        this.playerWins = parseInt(localStorage.getItem('gvs_pvp_wins') || '0', 10);
        this.playerLosses = parseInt(localStorage.getItem('gvs_pvp_losses') || '0', 10);
        this.selectedSong = null;
        this.availableSongs = [];
        this.overhealsPlayer = 0;
        this.overhealsOpponent = 0;
        this.opponentZombiesKilled = 0;
        this.oppLaneFlashes = [0, 0, 0, 0];
        this.oppParticles = [];
        this.oppFloatingRatings = [];
        this.oppStreak = 0;
        this.oppMultiplier = 1;

        // Realistic Player Nicknames Pool (Brazilian & Global rhythm gamers)
        this.nicknamesPool = [
            'Lucas_ShredBR', 'Thiago_Solo99', 'FretMaster_BR', 'Gabriel_Riffs', 'Matheus_Rock',
            'Dinho_Slash', 'Rafael_MetalBR', 'Leo_HyperFret', 'Bia_BassGirl', 'Vinicius_Power',
            'Pedro_AxeLord', 'Caio_Overdrive', 'Andre_DeathRiff', 'Bruna_Rocker', 'Rodrigo_Vortex',
            'SlashJunior_94', 'NeonSolo_X', 'DarkMetalBR', 'ThunderPick_7', 'IronClaw_BR',
            'CyberRocker', 'CrimsonChord', 'DeathFret_66', 'DragonForce_Fan', 'RiffGod_2026',
            'HeavyStrings_X', 'StrumKing_BR', 'StaticShock_BR', 'SonicBlade_99', 'Blackout_Solo',
            'GhostFretter', 'NightmareRocker', 'Hellfire_Fret', 'ToxicStrummer', 'TitanRiff',
            'Axel_Rose_BR', 'Zakk_Wylde_BR', 'GuitarHeroPro', 'SpeedyFingers', 'PowerChordMaster',
            'DistortionKing', 'MetalHead_BR', 'RockStar_Leo', 'FretboardWizard', 'Overdrive_Max',
            'Alexandre_V', 'Felipe_Speed', 'Marcelo_Axe', 'Igor_Cavalera9', 'Renato_RockBR'
        ];
    }

    getTrophies() { return this.playerTrophies; }
    addTrophies(amount) {
        this.playerTrophies = Math.max(0, this.playerTrophies + amount);
        try { localStorage.setItem('gvs_pvp_trophies', this.playerTrophies.toString()); } catch (e) {}
        return this.playerTrophies;
    }

    tr(k, f, p) { return (typeof i18n !== 'undefined') ? i18n.t(k, f, p) : f; }

    getRank(trophies = this.playerTrophies) {
        if (trophies >= 2500) return { name: this.tr('rank_master', 'Mestre do Rock'), tier: 'master', badge: this.tr('rank_badge_master', '👑 Mestre'), color: '#ffd700' };
        if (trophies >= 1800) return { name: this.tr('rank_diamond', 'Diamante'), tier: 'diamond', badge: this.tr('rank_badge_diamond', '💠 Diamante'), color: '#00ffff' };
        if (trophies >= 1200) return { name: this.tr('rank_platinum', 'Platina'), tier: 'platinum', badge: this.tr('rank_badge_platinum', '💎 Platina'), color: '#d44dff' };
        if (trophies >= 700) return { name: this.tr('rank_gold', 'Ouro'), tier: 'gold', badge: this.tr('rank_badge_gold', '🥇 Ouro'), color: '#ffaa00' };
        if (trophies >= 300) return { name: this.tr('rank_silver', 'Prata'), tier: 'silver', badge: this.tr('rank_badge_silver', '🥈 Prata'), color: '#c0c0c0' };
        return { name: this.tr('rank_bronze', 'Bronze'), tier: 'bronze', badge: this.tr('rank_badge_bronze', '🥉 Bronze'), color: '#cd7f32' };
    }

    generateOpponent(playerHeroData = null, playerStats = {}) {
        const pool = (window.guitaristPool && window.guitaristPool.guitarists) || [];
        const hero = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : { id: 'vulkan_ironhead', name: 'Vulkan Ironhead', sheet: 'heroDracoSheet' };
        const rawNick = this.nicknamesPool[Math.floor(Math.random() * this.nicknamesPool.length)];
        const pLevel = (playerHeroData && playerHeroData.level) || 1;
        const oppLevel = Math.max(1, Math.min(100, pLevel + (Math.floor(Math.random() * 3) - 1)));
        const oppTrophies = Math.max(0, this.playerTrophies + (Math.floor(Math.random() * 60) - 30));
        const oppRank = this.getRank(oppTrophies);
        const damageBase = Math.round(45 * (1 + 0.01 * (oppLevel - 1)));
        const oppDrone = (window.droneSystem && typeof window.droneSystem.getOpponentDroneForLevel === 'function')
            ? window.droneSystem.getOpponentDroneForLevel(oppLevel)
            : { id: 'pyro_shredder', name: 'Pyro-Shredder MK-I', type: 'offensive', sheet: 'droneOffensiveSheet' };

        return {
            id: `opp_${Date.now()}`,
            name: rawNick,
            guitarist: hero,
            sheetKey: hero.sheet || 'heroSheet',
            drone: oppDrone,
            droneLevel: oppLevel,
            level: oppLevel,
            trophies: oppTrophies,
            rank: oppRank,
            hp: 100,
            maxHp: 100,
            score: 0,
            streak: 0,
            maxStreak: 0,
            notesHit: 0,
            totalNotes: 0,
            damage: damageBase,
            accuracy: 0.92 + Math.random() * 0.05,
            ping: Math.floor(Math.random() * 22) + 22,
            flashTime: 0
        };
    }

    openMatchmakingModal(songs = [], defaultSong = null, onStartQueue = null) {
        this.availableSongs = (songs && songs.length > 0) ? songs : [];
        this.selectedSong = defaultSong || (this.availableSongs.length > 0 ? this.availableSongs[0] : null);

        const modal = document.getElementById('pvp-matchmaking-modal');
        if (modal) modal.classList.add('open');

        const songView = document.getElementById('pvp-song-select-view');
        const queueView = document.getElementById('pvp-queue-searching-view');
        const versusView = document.getElementById('pvp-versus-found-view');
        if (songView) songView.style.display = 'flex';
        if (queueView) queueView.style.display = 'none';
        if (versusView) versusView.style.display = 'none';

        const dropdown = document.getElementById('pvp-song-dropdown');
        if (dropdown && typeof document.createElement === 'function') {
            dropdown.innerHTML = '';
            this.availableSongs.forEach((s) => {
                const opt = document.createElement('option');
                opt.value = s.id;
                opt.innerText = `${s.title} - ${s.artist || this.tr('songUnknownArtist', 'Artista')} (${s.bpm || 120} BPM)`;
                if (this.selectedSong && s.id === this.selectedSong.id) opt.selected = true;
                dropdown.appendChild(opt);
            });
            dropdown.onchange = (e) => {
                const chosen = this.availableSongs.find(s => s.id === e.target.value);
                if (chosen) {
                    this.selectedSong = chosen;
                    this.updateSongCardPreview(chosen);
                }
            };
        }

        if (this.selectedSong) this.updateSongCardPreview(this.selectedSong);

        // Configure Character (Hero), Companion Drone & Lane Skills Loadout
        this.populateHeroDropdown();
        this.updateHeroCardPreview();
        this.renderPvPLaneSkills();
        if (window.droneSystem) { window.droneSystem.populatePvPDroneDropdown(); window.droneSystem.updatePvPDroneCardPreview(); }

        const startBtn = document.getElementById('pvp-start-queue-btn');
        if (startBtn) {
            startBtn.onclick = () => {
                if (typeof onStartQueue === 'function') onStartQueue(this.selectedSong);
                else this.startMatchmaking();
            };
        }

        const closeBtn = document.getElementById('pvp-close-dialog-btn');
        if (closeBtn) {
            closeBtn.onclick = () => this.cancelMatchmaking();
        }
    }

    updateSongCardPreview(song) {
        if (!song) return;
        const cover = document.getElementById('pvp-song-cover');
        const title = document.getElementById('pvp-song-title');
        const artist = document.getElementById('pvp-song-artist');
        const info = document.getElementById('pvp-song-info');
        if (cover) cover.src = song.cover || 'assets/covers/default_cover.jpg';
        if (title) title.innerText = song.title || this.tr('songDefaultTitle', 'Música');
        if (artist) artist.innerText = song.artist || this.tr('studioDefaultArtist', 'Artista Desconhecido');
        if (info) info.innerText = this.tr('pvpSongDurationMeta', `BPM: ${song.bpm || 120} • Duração: ${Math.round(song.duration || 30)}s`, { bpm: song.bpm || 120, dur: Math.round(song.duration || 30) });
    }

    populateHeroDropdown() {
        const dropdown = document.getElementById('pvp-hero-dropdown');
        if (!dropdown || !window.guitaristPool || typeof document.createElement !== 'function') return;
        const pool = window.guitaristPool;
        const all = pool.getAllGuitarists ? pool.getAllGuitarists() : [];
        const active = pool.getSelectedGuitarist ? pool.getSelectedGuitarist() : all[0];

        dropdown.innerHTML = '';
        all.forEach(h => {
            if (pool.isHeroUnlocked && !pool.isHeroUnlocked(h.id)) return;
            const opt = document.createElement('option');
            opt.value = h.id;
            const lvl = pool.getHeroLevelData ? pool.getHeroLevelData(h.id).level : (h.level || 1);
            opt.innerText = `${h.name} (${this.tr('levelShort', 'Nv.')} ${lvl})`;
            if (active && h.id === active.id) opt.selected = true;
            dropdown.appendChild(opt);
        });

        dropdown.onchange = (e) => {
            const newId = e.target.value;
            if (pool.setSelectedGuitarist) {
                pool.setSelectedGuitarist(newId);
            }
            const newHero = pool.getSelectedGuitarist();
            this.updateHeroCardPreview(newHero);
            this.renderPvPLaneSkills();
            if (window.soundEngine && typeof window.soundEngine.playGuitarChord === 'function') {
                window.soundEngine.playGuitarChord(0);
            }
        };
    }

    updateHeroCardPreview(hero = null) {
        if (!hero && window.guitaristPool) hero = window.guitaristPool.getSelectedGuitarist();
        if (!hero) return;

        const pool = window.guitaristPool;
        const lvlData = pool && pool.getHeroLevelData ? pool.getHeroLevelData(hero.id) : { level: 1 };
        const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };

        const avatar = document.getElementById('pvp-hero-avatar');
        if (avatar) avatar.src = hero.avatar || hero.icon || 'assets/heroes/johnny_blaze.jpg';

        setVal('pvp-hero-name', hero.name || this.tr('heroFallback', 'Guitarrista'));
        setVal('pvp-hero-level', `⭐ ${this.tr('levelShort', 'Nv.')} ${lvlData.level || 1}`);
        const hStats = (window.guitaristPool && typeof window.guitaristPool.getHeroStats === 'function') ? window.guitaristPool.getHeroStats(hero.id) : null;
        const hInst = this.tr('hero_' + hero.id + '_inst', hero.instrument || this.tr('electricGuitarFallback', 'Guitarra Elétrica'));
        const spChip = this.tr('specialActiveChip', '🔥 Especial: {duration}s', { duration: (hStats && hStats.specialDuration) || 6 });
        setVal('pvp-hero-inst', `🎸 ${hInst} • ${spChip}`);
        const passFb = (hero.passive && hero.passive.desc) || hero.passiveDesc || this.tr('hero_' + hero.id + '_title', hero.title) || this.tr('pvpHeroTitleFallback', 'Poder do Rock');
        setVal('pvp-hero-passive', this.tr('hero_' + hero.id + '_pass_desc', passFb));

        const rarityEl = document.getElementById('pvp-hero-rarity');
        if (rarityEl) {
            const rk = hero.rarityKey || 'common';
            const rCols = { common: '#888888', rare: '#00a2ff', epic: '#b000ff', legendary: '#ffd700', mythic: '#ff0055', ancestral: '#ff6600', cosmic: '#00ffcc', divine: '#ffea00' };
            rarityEl.innerText = this.tr('rarity_' + rk, hero.rarity || 'COMUM').toUpperCase();
            rarityEl.style.backgroundColor = rCols[rk] || hero.themeColor || '#00d4ff';
            rarityEl.style.color = (rk === 'legendary' || rk === 'divine' || rk === 'cosmic') ? '#000' : '#fff';
        }
    }

    renderPvPLaneSkills() {
        const grid = document.getElementById('pvp-lane-skills-grid');
        if (!grid || !window.skillSystem || typeof document.createElement !== 'function') return;

        grid.innerHTML = '';
        const hero = window.guitaristPool ? window.guitaristPool.getSelectedGuitarist() : null;
        const hid = hero ? hero.id : null;

        for (let l = 0; l < 4; l++) {
            const skill = window.skillSystem.getEquippedSkill(l, hid);
            const badge = window.skillSystem.getSkillTypeBadge ? window.skillSystem.getSkillTypeBadge(skill) : { label: 'SKILL', color: '#00d4ff', bg: 'rgba(0,0,0,0.3)' };
            const costText = (skill && skill.manaCost > 0) ? `⚡ ${skill.manaCost} MP` : this.tr('fretBasicBadge', 'BÁSICO');
            const sName = skill ? this.tr('skill_' + skill.id + '_name', skill.name) : this.tr('pvpSkillFallback', 'Ataque');
            const slot = document.createElement('div');
            slot.className = `pvp-lane-slot lane-${l}`;
            slot.innerHTML = `<span class="pvp-lane-tag">${this.tr('laneShortTag', 'Trilho {num}', { num: l + 1 })}</span><span class="pvp-lane-icon">${(skill && skill.icon) || '⚡'}</span><span class="pvp-lane-skill-name" title="${sName}">${sName}</span><span class="pvp-lane-cost-badge" style="background: ${badge.bg}; color: ${badge.color};">${costText}</span>`;
            slot.onclick = () => {
                if (window.game && typeof window.game.openSkillPickerModal === 'function') {
                    window.game.openSkillPickerModal(l);
                }
            };
            grid.appendChild(slot);
        }
    }

    startMatchmaking(onMatchFound, onCancel) {
        this.state = 'searching';
        this.searchTimer = 0;
        this.searchTargetTime = (Math.random() * 1.8 + 2.4); // 2.4s to 4.2s realistic queue
        this.versusCountdown = 3;
        this.opponent = null;
        this.hudCache = null;
        this.overhealsPlayer = 0;
        this.overhealsOpponent = 0;
        this.opponentZombiesKilled = 0;
        this.oppLaneFlashes = [0, 0, 0, 0];
        this.oppParticles = [];
        this.oppFloatingRatings = [];
        this.oppStreak = 0;
        this.oppMultiplier = 1;

        const modal = document.getElementById('pvp-matchmaking-modal');
        if (modal) modal.classList.add('open');

        const songView = document.getElementById('pvp-song-select-view');
        const queueView = document.getElementById('pvp-queue-searching-view');
        const versusView = document.getElementById('pvp-versus-found-view');
        if (songView) songView.style.display = 'none';
        if (queueView) queueView.style.display = 'flex';
        if (versusView) versusView.style.display = 'none';

        const timerEl = document.getElementById('pvp-timer-display');
        const statusEl = document.getElementById('pvp-status-text');
        const songBadge = document.getElementById('pvp-chosen-song-badge');
        const tr = (k, f, p) => (typeof i18n !== 'undefined' ? i18n.t(k, f, p) : f);
        if (songBadge && this.selectedSong) {
            songBadge.innerText = tr('pvpChosenSongBadge', `🎵 Música: ${this.selectedSong.title} (${this.selectedSong.bpm || 120} BPM)`, { song: this.selectedSong.title, bpm: this.selectedSong.bpm || 120 });
        }

        const steps = [
            tr('pvpConnecting', 'Conectando ao servidor SA-East (São Paulo)...'),
            tr('pvpSearching', 'Buscando guitarristas no mesmo tier de troféus...'),
            tr('pvpLocating', 'Localizando adversário compatível...')
        ];

        let stepIndex = 0;
        if (this.matchInterval) clearInterval(this.matchInterval);

        this.matchInterval = setInterval(() => {
            this.searchTimer += 0.2;
            const sec = Math.floor(this.searchTimer);
            const m = Math.floor(sec / 60);
            const s = sec % 60;
            if (timerEl) timerEl.innerText = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;

            if (this.searchTimer > 0.8 && stepIndex === 0) { stepIndex = 1; if (statusEl) statusEl.innerText = steps[1]; }
            if (this.searchTimer > 1.8 && stepIndex === 1) { stepIndex = 2; if (statusEl) statusEl.innerText = steps[2]; }

            // Match Found!
            if (this.searchTimer >= this.searchTargetTime) {
                clearInterval(this.matchInterval);
                this.matchInterval = null;
                this.state = 'matched';

                const pPool = window.guitaristPool;
                const pActive = pPool ? pPool.getSelectedGuitarist() : null;
                this.opponent = this.generateOpponent(pActive);

                if (window.soundEngine && typeof window.soundEngine.playPowerChord === 'function') {
                    window.soundEngine.playPowerChord(0);
                }

                // Show Versus Face-off
                if (queueView) queueView.style.display = 'none';
                if (versusView) versusView.style.display = 'flex';

                this.populateVersusView(pActive, this.opponent);

                // 3... 2... 1... Launch Battle
                let count = 3;
                const countEl = document.getElementById('pvp-countdown-val');
                const countInterval = setInterval(() => {
                    count--;
                    if (countEl) countEl.innerText = count > 0 ? count : this.tr('pvpGo', 'VAI! ⚡');
                    if (count <= 0) {
                        clearInterval(countInterval);
                        if (modal) modal.classList.remove('open');
                        this.state = 'playing';
                        if (typeof onMatchFound === 'function') onMatchFound(this.opponent);
                    }
                }, 900);
            }
        }, 200);

        const cancelBtn = document.getElementById('pvp-cancel-queue-btn');
        if (cancelBtn) {
            cancelBtn.onclick = () => {
                this.cancelMatchmaking();
                if (typeof onCancel === 'function') onCancel();
            };
        }
    }

    cancelMatchmaking() {
        if (this.matchInterval) clearInterval(this.matchInterval);
        this.matchInterval = null;
        this.state = 'idle';
        const modal = document.getElementById('pvp-matchmaking-modal');
        if (modal) modal.classList.remove('open');
    }

    populateVersusView(playerHero, opponent) {
        const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
        const setImg = (id, src) => { const el = document.getElementById(id); if (el) el.src = src; };
        const tr = (k, f) => (typeof i18n !== 'undefined' ? i18n.t(k, f) : f);
        const lvlStr = tr('levelShort', 'Nv.');

        // Player Side
        const pDrone = (window.droneSystem && typeof window.droneSystem.getActiveDrone === 'function') ? window.droneSystem.getActiveDrone() : null;
        setVal('pvp-player-name', (window.playerProfile && window.playerProfile.hasCustomNickname()) ? window.playerProfile.getNickname() : ((playerHero && playerHero.name) || tr('pvpYou', 'Você')));
        setVal('pvp-player-level', `${lvlStr} ${(playerHero && playerHero.level) || 1}`);
        setVal('pvp-player-rank', this.getRank().badge);
        if (pDrone) setVal('pvp-player-drone', `🛸 ${tr('drone_' + pDrone.id + '_name', pDrone.name)}`);
        setImg('pvp-player-avatar', (playerHero && playerHero.avatar) || 'assets/covers/default_cover.jpg');

        // Opponent Side
        setVal('pvp-opp-versus-name', opponent.name);
        setVal('pvp-opp-versus-hero', opponent.guitarist.name);
        setVal('pvp-opp-versus-level', `${lvlStr} ${opponent.level}`);
        setVal('pvp-opp-versus-rank', opponent.rank.badge);
        if (opponent.drone) setVal('pvp-opp-versus-drone', `🛸 ${tr('drone_' + opponent.drone.id + '_name', opponent.drone.name)}`);
        setImg('pvp-opp-versus-avatar', opponent.guitarist.avatar || 'assets/covers/default_cover.jpg');
    }

    getOpponentPosition(combat) {
        const cw = Math.max(200, (combat && combat.canvas && combat.canvas.width) || 800);
        const heroPos = (combat && combat.getHeroPosition) ? combat.getHeroPosition() : { x: cw * 0.11, y: 200 };
        return { x: Math.round(cw * 0.89), y: heroPos.y };
    }

    spawnZombiePair(combat, forceDef = null) {
        if (!combat || !combat.canvas) return;
        const cw = combat.canvas.width;
        const metrics = combat.getRoadMetrics ? combat.getRoadMetrics() : { laneY: combat.canvas.height * 0.78 };

        // 1. Cap active zombies in PvP to max 3 per side to avoid mobbing
        const activePlayerZombies = combat.entities.zombies.filter(z => z.active && z.side === 'player').length;
        const activeOppZombies = combat.entities.zombies.filter(z => z.active && z.side === 'opponent').length;
        if (activePlayerZombies >= 3 && activeOppZombies >= 3 && !forceDef) return;

        // 2. Normalized PvP Duel Level (independent of PvE campaign stage)
        const pPool = window.guitaristPool;
        const pActive = pPool ? pPool.getSelectedGuitarist() : null;
        const pLevel = (pActive && pActive.level) || 1;
        const oLevel = (this.opponent && this.opponent.level) || pLevel;
        const avgLevel = Math.round((pLevel + oLevel) / 2);
        const zLevel = Math.max(1, Math.min(10, Math.round(1 + (avgLevel - 1) * 0.08)));

        let enemyDef = forceDef;
        if (!enemyDef) {
            const pool = (combat.activeEnemyTypes && combat.activeEnemyTypes.length > 0)
                ? combat.activeEnemyTypes
                : (window.enemyPool ? window.enemyPool.getEnemiesForCurrentMatch() : []);
            enemyDef = pool.length > 0
                ? pool[Math.floor(Math.random() * pool.length)]
                : { type: 'normal', scale: 0.50, speed: 38, hp: 68, attackDamage: 4, name: 'Zumbi Punk' };
        }

        // 3. Balanced PvP Stats Overrides
        const baseRawSpeed = (forceDef && forceDef.speed !== undefined) ? forceDef.speed : (enemyDef.speed || 38);
        const pvpSpeed = (forceDef && forceDef.isPvP && forceDef.speed !== undefined) ? forceDef.speed : Math.max(16, Math.min(22, baseRawSpeed * 0.48));
        const pvpDmg = (forceDef && forceDef.isPvP && forceDef.attackDamage !== undefined) ? forceDef.attackDamage : Math.max(3, Math.min(6, Math.round(3 + Math.min(10, zLevel) * 0.22)));
        const pvpBaseHp = Math.round(68 + Math.min(10, zLevel) * 3.2);
        const pvpHp = (forceDef && forceDef.isPvP && forceDef.hp !== undefined) ? forceDef.hp : (forceDef && forceDef.hp ? Math.min(forceDef.hp, 100) : pvpBaseHp);

        const pvpBaseDef = {
            ...enemyDef,
            isPvP: true,
            isBoss: false,
            scale: Math.min(enemyDef.scale || 0.50, 0.52),
            hp: pvpHp,
            attackDamage: pvpDmg,
            speed: pvpSpeed,
            attackInterval: 1.6,
            attackCooldown: 1.2
        };

        const ZombieClass = window.ZombieEntity || ZombieEntity;
        const centerX = cw * 0.50;

        // Center Portal Spawn VFX
        if (combat.fx && typeof combat.fx.spawnBurst === 'function') {
            combat.fx.spawnBurst(centerX, metrics.laneY - 14, '#b336ff', 8, 38, 2.2, 0.35);
            if (Array.isArray(combat.fx.shockwaves)) {
                combat.fx.shockwaves.push({ x: centerX, y: metrics.laneY - 14, radius: 4, maxRadius: 36, color: '#b336ff', lineWidth: 2.2, alpha: 1.0 });
            }
        }
        if (typeof combat.addFloatingText === 'function') {
            combat.addFloatingText(this.tr('pvpPortal', '🌀 PORTAL!'), centerX, metrics.laneY - 38, '#b336ff', false);
        }

        // Zombie 1: Player Side (starts at center, moves left towards player)
        if (activePlayerZombies < 3 || forceDef) {
            const defPlayer = { ...pvpBaseDef, side: 'player' };
            const zPlayer = new ZombieClass(defPlayer, metrics.laneY, cw, zLevel, centerX);
            zPlayer.side = 'player';
            zPlayer.isPvP = true;
            zPlayer.speed = pvpSpeed;
            zPlayer.hp = pvpHp;
            zPlayer.maxHp = pvpHp;
            zPlayer.attackDamage = pvpDmg;
            zPlayer.attackInterval = 1.6;
            combat.entities.zombies.push(zPlayer);
        }

        // Zombie 2: Opponent Side (starts at center, moves right towards opponent)
        if (activeOppZombies < 3 || forceDef) {
            const defOpponent = { ...pvpBaseDef, side: 'opponent' };
            const zOpponent = new ZombieClass(defOpponent, metrics.laneY, cw, zLevel, centerX);
            zOpponent.side = 'opponent';
            zOpponent.isPvP = true;
            zOpponent.speed = pvpSpeed;
            zOpponent.hp = pvpHp;
            zOpponent.maxHp = pvpHp;
            zOpponent.attackDamage = pvpDmg;
            zOpponent.attackInterval = 1.6;
            combat.entities.zombies.push(zOpponent);
        }
    }

    onSongNotePassed(note, rating, songTime, combat) {
        if (!this.opponent || this.state !== 'playing' || !combat) return;
        this.opponent.totalNotes++;

        const track = (note && note.track !== undefined) ? note.track : 0;
        const roll = Math.random();
        let oppRating = 'perfect';
        if (roll > this.opponent.accuracy) oppRating = 'miss';
        else if (roll > 0.70) oppRating = 'great';
        else if (roll > 0.88) oppRating = 'good';

        const oppPos = this.getOpponentPosition(combat);

        if (oppRating === 'miss') {
            this.opponent.streak = 0;
            this.oppStreak = 0;
            this.oppMultiplier = 1;
            this.addOpponentRating('MISS', track, '#ff4444');
            combat.addFloatingText(this.tr('pvpOppMiss', 'MISS (RIVAL)'), oppPos.x - 15, oppPos.y - 45, '#ff4444', false);
            return;
        }

        this.opponent.streak++;
        this.oppStreak = this.opponent.streak;
        this.opponent.maxStreak = Math.max(this.opponent.maxStreak, this.opponent.streak);
        this.opponent.notesHit++;
        this.oppMultiplier = Math.min(4, 1 + Math.floor(this.oppStreak / 6));

        const mult = oppRating === 'perfect' ? 1.5 : (oppRating === 'great' ? 1.2 : 1.0);
        const dmg = Math.round(this.opponent.damage * mult);
        const scoreGained = Math.round(150 * mult * this.oppMultiplier);
        this.opponent.score += scoreGained;

        const ratingText = oppRating === 'perfect' ? 'PERFECT!' : (oppRating === 'great' ? 'GREAT!' : 'GOOD');
        const ratingCol = oppRating === 'perfect' ? '#ffcc00' : (oppRating === 'great' ? '#00ff66' : '#00d4ff');
        this.oppLaneFlashes[track] = 1.0;
        this.addOpponentRating(ratingText, track, ratingCol);
        this.addOpponentHitSparks(track, ratingCol);

        // Find target for opponent projectile
        let target = null, maxDist = -Infinity;
        for (const z of combat.entities.zombies) {
            if (z.active && z.side === 'opponent' && z.x >= combat.canvas.width * 0.48 && z.x > maxDist) {
                maxDist = z.x; target = z;
            }
        }
        if (!target) {
            let maxPX = -Infinity;
            for (const z of combat.entities.zombies) {
                if (z.active && z.side === 'player' && z.x > maxPX) { maxPX = z.x; target = z; }
            }
        }
        if (!target) {
            const heroPos = combat.getHeroPosition();
            target = { x: heroPos.x, y: heroPos.y - 12 };
        }

        // Fire opponent projectile from right side towards center/left
        const startX = oppPos.x - 22, startY = oppPos.y - 18;
        let angle = Math.PI;
        if (target) angle = Math.atan2((target.y - 15) - startY, target.x - startX);

        combat.entities.projectiles.push({
            x: startX, y: startY,
            vx: Math.cos(angle) * 440, vy: Math.sin(angle) * 440,
            owner: 'opponent', target: target,
            isCrit: oppRating === 'perfect', damage: dmg,
            frame: 3 + Math.floor(Math.random() * 4),
            trailTimer: 0, active: true, projColor: '#ff3344'
        });

        combat.fx.shockwaves.push({ x: startX, y: startY, radius: 4, maxRadius: 22, color: '#ff3344', lineWidth: 2, alpha: 1.0 });
    }

    checkDirectHeroHit(p, combat) {
        if (!combat || !p || !p.active || p.isMiss) return false;
        const pOwner = p.owner || 'player';

        if (pOwner === 'player') {
            const oppPos = this.getOpponentPosition(combat);
            if (p.x >= oppPos.x - 24 && Math.abs(p.y - oppPos.y) < 55) {
                p.active = false;
                // Direct hero hit: damage reduced by 95% (deals only 5% of normal damage)
                const directDmg = Math.max(1, Math.round(p.damage * 0.05));
                this.damageOpponent(directDmg, false, this.tr('pvpDirectHitDef', '-{amt} HP 🎯 (95% DEF)', { amt: directDmg }), '#ffaa00', combat);
                if (combat.fx) {
                    combat.fx.spawnBurst(oppPos.x, oppPos.y - 15, '#ffaa00', 8, 45, 2, 0.3);
                    combat.fx.shockwaves.push({ x: oppPos.x, y: oppPos.y - 15, radius: 4, maxRadius: 30, color: '#ffaa00', lineWidth: 2, alpha: 1.0 });
                }
                return true;
            }
        } else if (pOwner === 'opponent') {
            const heroPos = combat.getHeroPosition();
            if (p.x <= heroPos.x + 24 && Math.abs(p.y - heroPos.y) < 55) {
                p.active = false;
                // Direct hero hit: damage reduced by 95% (deals only 5% of normal damage)
                const directDmg = Math.max(1, Math.round(p.damage * 0.05));
                combat.takeDamage(directDmg, false, this.tr('pvpDirectHitDef', '-{amt} HP 🎯 (95% DEF)', { amt: directDmg }), '#ffaa00');
                if (combat.fx) {
                    combat.fx.spawnBurst(heroPos.x, heroPos.y - 15, '#ffaa00', 8, 45, 2, 0.3);
                    combat.fx.shockwaves.push({ x: heroPos.x, y: heroPos.y - 15, radius: 4, maxRadius: 30, color: '#ffaa00', lineWidth: 2, alpha: 1.0 });
                }
                return true;
            }
        }
        return false;
    }

    handleCollision(p, z, combat) {
        if (!combat || !p || !z || !p.active || !z.active) return false;
        const pOwner = p.owner || 'player';

        // 1. Player Projectile Collision Logic
        if (pOwner === 'player') {
            const hasPlayerZombies = combat.entities.zombies.some(other => other.active && other.side === 'player' && other.x <= combat.canvas.width * 0.52);

            // If player projectile reaches opponent zombie when player side is clear -> OVER-SHOOT HEALS OPPONENT ZOMBIE!
            if (!hasPlayerZombies && z.side === 'opponent') {
                const healAmt = Math.max(6, Math.round(p.damage * 0.30));
                z.hp = Math.min(z.maxHp * 1.5, z.hp + healAmt);
                z.flashTime = 0.22;
                p.active = false;
                this.overhealsPlayer++;

                combat.addFloatingText(this.tr('pvpBuffHeal', '+{amt} HP 💚 (CURA!)', { amt: healAmt }), z.x, z.y - 40, '#00ff66', true);
                combat.fx.spawnBurst(z.x, z.y - 15, '#00ff66', 10, 60, 2.5, 0.4);
                combat.fx.shockwaves.push({ x: z.x, y: z.y - 15, radius: 4, maxRadius: 35, color: '#00ff66', lineWidth: 2.5, alpha: 1.0 });
                return true;
            }

            // Normal hit on player-side zombie
            if (z.side === 'player') return false; // Handled by combat's standard damage logic
            return true; // Ignore opponent zombie if player still has player-side zombies
        }

        // 2. Opponent Projectile Collision Logic
        if (pOwner === 'opponent') {
            const hasOpponentZombies = combat.entities.zombies.some(other => other.active && other.side === 'opponent' && other.x >= combat.canvas.width * 0.48);

            // Opponent projectile crosses to player side -> HEALS PLAYER ZOMBIE!
            if (!hasOpponentZombies && z.side === 'player') {
                const healAmt = Math.max(6, Math.round(p.damage * 0.30));
                z.hp = Math.min(z.maxHp * 1.5, z.hp + healAmt);
                z.flashTime = 0.22;
                p.active = false;
                this.overhealsOpponent++;

                combat.addFloatingText(this.tr('pvpOppBuffHeal', '+{amt} HP 💚 (CURA RIVAL!)', { amt: healAmt }), z.x, z.y - 40, '#00ff66', true);
                combat.fx.spawnBurst(z.x, z.y - 15, '#00ff66', 10, 60, 2.5, 0.4);
                combat.fx.shockwaves.push({ x: z.x, y: z.y - 15, radius: 4, maxRadius: 35, color: '#00ff66', lineWidth: 2.5, alpha: 1.0 });
                return true;
            }

            // Hits opponent-side zombie -> Deals damage to opponent zombie
            if (z.side === 'opponent') {
                z.hp -= p.damage;
                z.x = Math.max(combat.canvas.width * 0.50, z.x - 8);
                z.flashTime = 0.14;
                p.active = false;
                combat.addFloatingText(`${p.damage}`, z.x, z.y - 32, p.projColor || '#ff3344', p.isCrit);
                combat.fx.spawnBurst(p.x, p.y, '#ff3344', 6, 50, 2, 0.25);

                if (z.hp <= 0 && z.active) {
                    z.active = false;
                    this.opponentZombiesKilled++;
                    this.opponent.score += 150;
                    combat.addFloatingText(this.tr('pvpOppKill', 'ABATE RIVAL! 💀'), z.x, z.y - 30, '#ff3344', true);
                    combat.fx.spawnBurst(z.x, z.y, '#ff3344', 12, 70, 3, 0.4);
                    combat.fx.shockwaves.push({ x: z.x, y: z.y, radius: 4, maxRadius: 35, color: '#ff3344', lineWidth: 2, alpha: 1.0 });
                }
                return true;
            }
            return true;
        }
        return false;
    }

    damageOpponent(amount, isHeavy = false, label = '', color = '#ff3344', combat = null) {
        if (!this.opponent || this.opponent.hp <= 0) return;
        this.opponent.hp = Math.max(0, this.opponent.hp - amount);
        this.opponent.flashTime = 0.25;

        if (combat) {
            const oppPos = this.getOpponentPosition(combat);
            combat.addFloatingText(label || `-${amount} HP`, oppPos.x - 10, oppPos.y - 42, color, isHeavy);
            combat.triggerShake(isHeavy ? 6 : 3);
        }

        // KO Victory Check
        if (this.opponent.hp <= 0 && this.state === 'playing') {
            this.endPvPBattle('player_ko', combat, window.game ? window.game.rhythm : null);
        }
    }

    update(dt, combat) {
        if (!this.opponent) return;

        // 1. PvP Finale Sequence Timer Loop
        if (this.state === 'finale') {
            this.finaleTimer -= dt;
            if (this.finaleTimer <= 0) {
                this.state = 'ended';
                const rhythm = window.game ? window.game.rhythm : null;
                if (rhythm) {
                    rhythm.pvpFinaleMode = null;
                    rhythm.stopCustomSong();
                }
                if (combat) {
                    combat.matchActive = false;
                    combat.isPaused = true;
                }
                if (window.game && typeof window.game.pauseBattle === 'function') {
                    window.game.pauseBattle();
                }
                if (window.soundEngine && typeof window.soundEngine.stopSong === 'function') {
                    window.soundEngine.stopSong();
                }
                this.showPvPResultsModal(this.finaleIsWin, this.finaleOutcomeKey, this.finaleGold, this.finaleXp, this.finaleTrophies, combat, rhythm);
            }
            return;
        }

        if (this.state !== 'playing') return;
        if (this.opponent.flashTime > 0) this.opponent.flashTime -= dt;

        for (let i = 0; i < 4; i++) {
            if (this.oppLaneFlashes[i] > 0) this.oppLaneFlashes[i] = Math.max(0, this.oppLaneFlashes[i] - 5 * dt);
        }

        this.oppParticles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= 2.2 * dt; });
        this.oppParticles = this.oppParticles.filter(p => p.life > 0);

        this.oppFloatingRatings.forEach(r => { r.y += r.vy * dt; r.alpha -= 2.2 * dt; });
        this.oppFloatingRatings = this.oppFloatingRatings.filter(r => r.alpha > 0);

        // Player Defeat Check
        if (combat.heroHp <= 0) {
            this.endPvPBattle('opponent_ko', combat, window.game ? window.game.rhythm : null);
        }
    }

    addOpponentRating(text, track, color = '#00ff66') {
        this.oppFloatingRatings.push({ text, track, color, alpha: 1.0 });
        if (this.oppFloatingRatings.length > 10) this.oppFloatingRatings.shift();
    }

    addOpponentHitSparks(track, color) {
        this.oppParticles.push({ track, color, life: 0.35 });
        if (this.oppParticles.length > 20) this.oppParticles.shift();
    }

    drawOpponentHighway() {
        // Intentionally hidden: only the player's highway is rendered on screen per user preference.
    }

    draw(ctx, combat) {
        if (!this.opponent || !combat) return;
        const oppPos = this.getOpponentPosition(combat);
        const sheet = (combat.assets && combat.assets[this.opponent.sheetKey]) || combat.assets.heroSheet;
        const totalFrames = sheet ? (sheet.totalFrames || 12) : 12;
        const heroFrame = (combat.time / 100) % totalFrames;

        // Draw Opponent Shadow & Amp (behind opponent)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(oppPos.x, oppPos.y + 2, 16, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Opponent Amp
        const ampX = oppPos.x + 18, ampY = oppPos.y - 26, ampW = 16, ampH = 26;
        ctx.fillStyle = '#1a0508'; ctx.fillRect(ampX, ampY, ampW, ampH);
        ctx.strokeStyle = '#ff3344'; ctx.lineWidth = 1.2; ctx.strokeRect(ampX, ampY, ampW, ampH);

        // Draw Opponent Sprite facing LEFT (flip = true)
        if (sheet && typeof sheet.drawFrame === 'function') {
            sheet.drawFrame(ctx, heroFrame, oppPos.x, oppPos.y - 12, 0.52, true, this.opponent.flashTime > 0);
        }

        // Opponent Nameplate
        ctx.save();
        ctx.font = "bold 9px 'Segoe UI', sans-serif";
        ctx.textAlign = 'center';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#000000';
        ctx.strokeText(this.opponent.name, oppPos.x - 4, oppPos.y - 42);
        ctx.fillStyle = '#ff5566';
        ctx.fillText(this.opponent.name, oppPos.x - 4, oppPos.y - 42);
        ctx.restore();

        // Draw Center Confrontation Line in Arena
        const cw = combat.canvas.width, ch = combat.canvas.height;
        const metrics = combat.getRoadMetrics ? combat.getRoadMetrics() : { laneY: ch * 0.78 };
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 212, 255, 0.35)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(cw * 0.5, metrics.laneY - 70);
        ctx.lineTo(cw * 0.5, metrics.laneY + 25);
        ctx.stroke();
        const pulse = 0.5 + 0.5 * Math.sin((combat.time || 0) * 0.005);
        ctx.fillStyle = `rgba(179, 54, 255, ${0.12 + pulse * 0.16})`;
        ctx.beginPath();
        ctx.ellipse(cw * 0.5, metrics.laneY - 6, 16, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Update In-Battle Opponent HUD
        this.updateBattleHUD();

        // Draw PvP Finale Top Emphasis Banner if in finale state
        if (this.state === 'finale') {
            const isWin = this.finaleIsWin;
            const bannerW = Math.min(360, cw * 0.92);
            const bannerH = 46;
            const bannerX = (cw - bannerW) / 2;
            const bannerY = 14;

            ctx.save();
            ctx.fillStyle = isWin ? 'rgba(0, 32, 12, 0.94)' : 'rgba(38, 4, 10, 0.94)';
            ctx.strokeStyle = isWin ? '#00ff66' : '#ff3344';
            ctx.lineWidth = 2.5;

            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 8);
            else ctx.rect(bannerX, bannerY, bannerW, bannerH);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.font = "900 16px 'Impact', 'Segoe UI Black', sans-serif";
            ctx.fillStyle = isWin ? '#55ff99' : '#ff5566';
            ctx.fillText(this.tr(isWin ? 'pvpCanvasWinTitle' : 'pvpCanvasLoseTitle', isWin ? '⚔️ 🏆 VITÓRIA NO DUELO PVP! 🏆 ⚔️' : '⚔️ ☠️ DERROTA NO DUELO! ☠️ ⚔️'), cw / 2, bannerY + 22);

            ctx.font = "bold 10px 'Segoe UI', sans-serif";
            ctx.fillStyle = '#ffffff';
            const sub = this.tr(isWin ? 'pvpCanvasWinSub' : 'pvpCanvasLoseSub', isWin ? 'DOMÍNIO TOTAL NO PALCO!' : 'O ADVERSÁRIO SUPEROU O RITMO!');
            ctx.fillText(sub, cw / 2, bannerY + 38);
            ctx.restore();
        }
    }

    updateBattleHUD() {
        if (!this.opponent) return;
        if (!this.hudCache) {
            this.hudCache = {
                hpBar: document.getElementById('pvp-opp-hp-bar'),
                scoreEl: document.getElementById('pvp-opp-score-val'),
                nameEl: document.getElementById('pvp-opp-hud-name'),
                avatarEl: document.getElementById('pvp-opp-hud-avatar'),
                lastPct: -1, lastScore: -1, lastName: '', lastAvatar: ''
            };
        }
        const h = this.hudCache;
        if (h.hpBar) {
            const pct = Math.max(0, Math.min(100, Math.round((this.opponent.hp / this.opponent.maxHp) * 100)));
            if (pct !== h.lastPct) { h.lastPct = pct; h.hpBar.style.width = `${pct}%`; }
        }
        if (h.scoreEl && this.opponent.score !== h.lastScore) {
            h.lastScore = this.opponent.score;
            h.scoreEl.innerText = this.opponent.score.toLocaleString();
        }
        if (h.nameEl && this.opponent.name !== h.lastName) {
            h.lastName = this.opponent.name;
            h.nameEl.innerText = this.opponent.name;
        }
        if (h.avatarEl && this.opponent.guitarist) {
            const av = this.opponent.guitarist.avatar || 'assets/covers/default_cover.jpg';
            if (av !== h.lastAvatar) { h.lastAvatar = av; h.avatarEl.src = av; }
        }
    }

    endPvPBattle(reason = 'song_complete', combat = null, rhythm = null) {
        if (this.state === 'ended' || this.state === 'finale') return;

        const playerScore = (combat && combat.score) || 0;
        const oppScore = (this.opponent && this.opponent.score) || 0;

        let isPlayerWinner = false;
        let outcomeKey = 'pvpWinScore';

        if (reason === 'player_ko') {
            isPlayerWinner = true;
            outcomeKey = 'pvpWinKo';
        } else if (reason === 'opponent_ko') {
            isPlayerWinner = false;
            outcomeKey = 'pvpLoseKo';
        } else {
            // Evaluated by score
            isPlayerWinner = playerScore >= oppScore;
            outcomeKey = isPlayerWinner ? 'pvpWinScore' : 'pvpLoseScore';
        }

        // Fair economy rewards:
        const goldReward = isPlayerWinner ? 45 : 15;
        const xpReward = isPlayerWinner ? 50 : 20;
        const trophyChange = isPlayerWinner ? 25 : -10;

        this.addTrophies(trophyChange);
        if (isPlayerWinner) {
            this.playerWins++;
            try { localStorage.setItem('gvs_pvp_wins', this.playerWins.toString()); } catch (e) {}
        } else {
            this.playerLosses++;
            try { localStorage.setItem('gvs_pvp_losses', this.playerLosses.toString()); } catch (e) {}
        }

        if (window.talentSystem) window.talentSystem.addGold(goldReward);
        const pActive = window.guitaristPool ? window.guitaristPool.getSelectedGuitarist() : null;
        if (pActive && window.guitaristPool) window.guitaristPool.addHeroXp(pActive.id, xpReward);
        if (window.droneSystem && typeof window.droneSystem.addDroneXp === 'function') window.droneSystem.addDroneXp(window.droneSystem.selectedId, xpReward);
        if (window.metaMissionSystem && typeof window.metaMissionSystem.recordPvPOutcome === 'function') {
            const pKills = (combat && combat.battleStats && combat.battleStats.zombiesKilled != null) ? combat.battleStats.zombiesKilled : ((combat && combat.zombiesKilled) || 0);
            window.metaMissionSystem.recordPvPOutcome({ isWin: isPlayerWinner, reason, overheals: this.overhealsPlayer || 0, score: playerScore, kills: pKills });
        }

        // Store finale transition state (2.8 seconds transition)
        this.state = 'finale';
        this.finaleTimer = 2.8;
        this.finaleTotal = 2.8;
        this.finaleIsWin = isPlayerWinner;
        this.finaleOutcomeKey = outcomeKey;
        this.finaleGold = goldReward;
        this.finaleXp = xpReward;
        this.finaleTrophies = trophyChange;

        // Disarm combat active state during finale to freeze attacks & spawns
        if (combat) combat.matchActive = false;

        const r = rhythm || (window.game ? window.game.rhythm : null);
        if (r) {
            r.pvpFinaleMode = isPlayerWinner ? 'victory' : 'defeat';
            r.pvpFinaleTimer = 2.8;
        }

        // Update confrontation banner at top of screen
        const banner = document.getElementById('pvp-confront-banner');
        if (banner) {
            banner.innerText = this.tr(isPlayerWinner ? 'pvpBannerWin' : 'pvpBannerLose', isPlayerWinner ? '🏆 VITÓRIA NO DUELO PVP! DOMÍNIO TOTAL NO PALCO! 🏆' : '☠️ DERROTA NO DUELO! O ADVERSÁRIO SUPEROU O RITMO! ☠️');
            banner.style.background = isPlayerWinner ? 'rgba(0, 45, 15, 0.95)' : 'rgba(45, 5, 10, 0.95)';
            banner.style.borderColor = isPlayerWinner ? '#00ff66' : '#ff2233';
            banner.style.color = isPlayerWinner ? '#55ff99' : '#ff5566';
            banner.style.boxShadow = isPlayerWinner ? '0 0 25px rgba(0, 255, 102, 0.7)' : '0 0 25px rgba(255, 34, 51, 0.7)';
        }

        if (combat && typeof combat.triggerShake === 'function') {
            combat.triggerShake(isPlayerWinner ? 10 : 12);
        }

        if (window.soundEngine) {
            if (isPlayerWinner && typeof window.soundEngine.playPowerChord === 'function') window.soundEngine.playPowerChord(0);
            else if (!isPlayerWinner && typeof window.soundEngine.playMiss === 'function') window.soundEngine.playMiss();
        }
    }

    showPvPResultsModal(isWin, outcomeKey, gold, xp, trophyDelta, combat, rhythm) {
        // Enforce total audio & combat stoppage in background
        if (rhythm) {
            rhythm.pvpFinaleMode = null;
            rhythm.stopCustomSong();
        }
        if (combat) {
            combat.matchActive = false;
            combat.isPaused = true;
        }
        if (window.game && typeof window.game.pauseBattle === 'function') {
            window.game.pauseBattle();
        }
        if (window.soundEngine && typeof window.soundEngine.stopSong === 'function') {
            window.soundEngine.stopSong();
        }

        const modal = document.getElementById('pvp-results-modal');
        if (!modal) return;

        const tr = (k, f) => this.tr(k, f);
        const dialog = document.getElementById('pvp-results-dialog');
        const header = document.getElementById('pvp-res-header');
        const titleEl = document.getElementById('pvp-res-title');
        const subEl = document.getElementById('pvp-res-sub');

        if (dialog) dialog.className = `pvp-results-dialog ${isWin ? 'win' : 'defeat'}`;
        if (header) header.className = `pvp-res-header ${isWin ? 'win' : 'lose'}`;
        if (titleEl) titleEl.innerText = isWin ? tr('pvpWinTitle', '🏆 VITÓRIA NO DUELO PVP!') : tr('pvpDefeatTitle', '☠️ DERROTA NO DUELO PVP!');
        if (subEl) subEl.innerText = tr(outcomeKey, tr('pvpEndFallback', 'Fim do Duelo!'));

        const pScore = (combat ? combat.score : 0).toLocaleString();
        const oScore = (this.opponent ? this.opponent.score : 0).toLocaleString();
        const pKills = (combat && combat.battleStats ? combat.battleStats.zombiesKilled : 0);
        const oKills = this.opponentZombiesKilled || 0;
        const rStats = (rhythm && rhythm.songStats) || {};
        const pAcc = `${Math.round(((rStats.hitNotes || 1) / Math.max(1, rStats.totalNotes || 1)) * 100)}%`;
        const oAcc = `${Math.round((this.opponent ? this.opponent.accuracy : 0.92) * 100)}%`;

        const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
        setVal('pvp-res-p-score', pScore); setVal('pvp-res-o-score', oScore);
        setVal('pvp-res-p-kills', `${pKills} 💀`); setVal('pvp-res-o-kills', `${oKills} 💀`);
        setVal('pvp-res-p-acc', pAcc); setVal('pvp-res-o-acc', oAcc);
        setVal('pvp-res-p-heals', `+${this.overhealsPlayer} 💚`); setVal('pvp-res-o-heals', `+${this.overhealsOpponent} 💚`);

        setVal('pvp-rew-gold', `+${gold} 🪙`);
        setVal('pvp-rew-xp', `+${xp} XP`);
        setVal('pvp-rew-trophies', `${trophyDelta >= 0 ? '+' : ''}${trophyDelta} 🏆`);

        if (window.soundEngine) {
            if (isWin) { if (typeof window.soundEngine.playPowerChord === 'function') window.soundEngine.playPowerChord(0); if (typeof window.soundEngine.playCrowdCheer === 'function') window.soundEngine.playCrowdCheer({ fadeIn: 0.35, fadeOut: 0.90, volume: 0.65 }); }
            else { if (typeof window.soundEngine.playMiss === 'function') window.soundEngine.playMiss(); if (typeof window.soundEngine.playCrowdBoo === 'function') window.soundEngine.playCrowdBoo({ fadeIn: 0.18, fadeOut: 0.55, volume: 0.65 }); }
        }

        modal.classList.add('open');
    }
}

window.PvPSystem = PvPSystem;
