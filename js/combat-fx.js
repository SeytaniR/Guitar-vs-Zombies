// Combat VFX & Particle System Engine (Explosions, Shockwaves, Damage Numbers, Auras & Atmosphere)
class CombatFX {
    constructor() {
        this.explosions = [];
        this.shockwaves = [];
        this.particles = [];
        this.floatingTexts = [];
        this.ambientEmbers = [];
        this.acidPuddles = [];
        this.multiKillBanners = [];
        this.shakePower = 0;
    }

    tr(k, f, p) { return (typeof i18n !== 'undefined') ? i18n.t(k, f, p) : f; }

    initEmbers(count = 25, width = 800, height = 600, theme = 'map_void') {
        this.ambientEmbers = [];
        const themeHues = {
            map_ruins: ['#ff2244', '#ff6600', '#ffaa00'],
            map_wasteland: ['#ffaa00', '#e08800', '#d4a373'],
            map_thermopylae: ['#e63946', '#d4a373', '#ff6b35', '#b08968'],
            map_coliseum: ['#ffd700', '#c1121f', '#f4a261', '#8338ec'],
            map_bikini_bottom: ['#00f0ff', '#39ff14', '#06d6a0', '#ffe600'],
            map_valhalla: ['#e0fbfc', '#98c1d9', '#ffffff', '#3d5a80'],
            map_stadium: ['#00ff88', '#ff0055', '#ffffaa', '#8899aa']
        };
        const hues = themeHues[theme] || ['#00ffcc', '#00aaff', '#39ff14'];
        const isSnow = (theme === 'map_valhalla'), isBubbles = (theme === 'map_bikini_bottom');
        for (let i = 0; i < count; i++) {
            this.ambientEmbers.push({
                x: Math.random() * width, y: Math.random() * height,
                vx: isSnow ? (-4 + Math.random() * 8) : (-10 - Math.random() * 15),
                vy: isBubbles ? (-12 - Math.random() * 15) : (8 + Math.random() * 14),
                size: isSnow ? (1.5 + Math.random() * 2.5) : (1 + Math.random() * 2),
                alpha: 0.2 + Math.random() * 0.5,
                hue: hues[Math.floor(Math.random() * hues.length)]
            });
        }
    }

    reset() {
        this.explosions = [];
        this.shockwaves = [];
        this.particles = [];
        this.floatingTexts = [];
        this.acidPuddles = [];
        this.multiKillBanners = [];
        this.shakePower = 0;
    }

    tr(k, f, p) { return (typeof i18n !== 'undefined') ? i18n.t(k, f, p) : f; }

    triggerShake(amount = 6) {
        this.shakePower = Math.max(this.shakePower, amount);
    }

    addFloatingText(text, x, y, color = '#ffff00', isCrit = false) {
        if (this.floatingTexts.length >= 16) this.floatingTexts.shift();
        this.floatingTexts.push({
            text: text,
            x: x + (Math.random() - 0.5) * 16,
            y: y - 14,
            vy: -50,
            alpha: 1.0,
            scale: isCrit ? 1.3 : 0.95,
            color: color
        });
    }

    spawnBurst(x, y, color = '#ffffff', count = 6, speed = 40, size = 2, life = 0.25) {
        for (let i = 0; i < count; i++) {
            this.particles.push({
                x, y,
                vx: (Math.random() - 0.5) * speed,
                vy: (Math.random() - 0.5) * speed,
                color, size, life, maxLife: life
            });
        }
    }

    getMultiKillDef(count) {
        const tr = (k, f) => (typeof i18n !== 'undefined' ? i18n.t(k, f) : f);
        if (count <= 1) return { title: '1 KILL! ⚡', color: '#00ffff', sub: tr('mk1Sub', 'PRIMEIRA VÍTIMA! 🔥'), shake: 3 };
        if (count === 2) return { title: 'DOUBLE KILL! 🔥', color: '#ffaa00', sub: tr('mk2Sub', 'RITMO ACELERANDO! ⚡'), shake: 5 };
        if (count === 3) return { title: 'TRIPLE KILL! ⚡🔥', color: '#ff3300', sub: tr('mk3Sub', 'TRIPLA CHACINA! 💥'), shake: 7 };
        if (count === 4) return { title: 'MULTI KILL! 💥', color: '#ff00aa', sub: tr('mk4Sub', 'MASSACRE NO PALCO! 🎸'), shake: 9 };
        if (count === 5) return { title: 'ULTRA KILL! ⚡💥', color: '#ff0055', sub: tr('mk5Sub', 'ADRENALINA MÁXIMA! ⚡'), shake: 12 };
        if (count === 6) return { title: this.tr('fxFantasticTitle', 'FANTÁSTICO! 🎸🔥'), color: '#9900ff', sub: tr('mk6Sub', 'DEUS DO ROCK AND ROLL! 🤘'), shake: 14 };
        return {
            title: count === 7 ? 'UNBELIEVABLE! 👑⚡' : `UNBELIEVABLE x${count}! 👑⚡`,
            color: '#ffd700',
            sub: tr('mk7Sub', 'LENDÁRIO & IMBATÍVEL! 👑'),
            shake: 16
        };
    }

    addMultiKillBanner(killCount, x, y) {
        const def = this.getMultiKillDef(killCount);
        this.triggerShake(def.shake);

        if (window.soundEngine && typeof window.soundEngine.playMultiKill === 'function') {
            window.soundEngine.playMultiKill(killCount);
        }

        const shockRadius = 40 + Math.min(65, killCount * 8);
        this.shockwaves.push({
            x: x, y: y,
            radius: 8, maxRadius: shockRadius,
            color: def.color, lineWidth: Math.min(7, 3 + killCount), alpha: 1.0
        });

        if (killCount >= 4) {
            this.shockwaves.push({
                x: x, y: y,
                radius: 4, maxRadius: shockRadius * 1.4,
                color: '#ffffff', lineWidth: 2, alpha: 0.9
            });
        }

        const particleCount = Math.min(22, 6 + killCount * 2);
        for (let i = 0; i < particleCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const spd = 40 + Math.random() * (70 + killCount * 12);
            this.particles.push({
                x: x + (Math.random() - 0.5) * 40,
                y: y + (Math.random() - 0.5) * 20,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd,
                color: Math.random() > 0.4 ? def.color : '#ffffff',
                size: 2.0 + Math.random() * 2.5,
                life: 0.45, maxLife: 0.45
            });
        }

        this.multiKillBanners = [{
            count: killCount,
            title: def.title,
            sub: def.sub,
            color: def.color,
            x: x,
            y: y,
            scale: 2.2,
            targetScale: 1.0,
            alpha: 1.0,
            life: 1.35,
            maxLife: 1.35,
            age: 0
        }];
    }

    createExplosion(x, y, isCrit = false, soundEngine = null) {
        this.triggerShake(isCrit ? 8 : 4);

        // Animated explosion (frames 8 to 11 of fxSheet)
        this.explosions.push({
            x: x,
            y: y,
            frame: 8,
            maxFrame: 11.9,
            scale: isCrit ? 0.38 : 0.28,
            active: true
        });

        // Radial Shockwave
        this.shockwaves.push({
            x: x,
            y: y,
            radius: 4,
            maxRadius: isCrit ? 36 : 24,
            color: isCrit ? '#ff0055' : '#00f0ff',
            lineWidth: 3,
            alpha: 1.0
        });

        // Particle Burst
        const particleCount = isCrit ? 16 : 10;
        for (let i = 0; i < particleCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 40 + Math.random() * 110;
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 20,
                color: isCrit 
                    ? (Math.random() > 0.5 ? '#ff00ff' : '#ffff00')
                    : (Math.random() > 0.5 ? '#00ffff' : '#ff0099'),
                size: 1.5 + Math.random() * 2,
                life: 0.45,
                maxLife: 0.45
            });
        }

        if (soundEngine) {
            soundEngine.playHit();
            if (isCrit) soundEngine.playExplosion();
        }
    }

    triggerMutantBlast(x, y, zombies, soundEngine, onKilledCallback) {
        this.triggerShake(14);

        // Huge Radioactive Shockwave across the road
        this.shockwaves.push({
            x: x,
            y: y,
            radius: 8,
            maxRadius: 180,
            color: '#39ff14',
            lineWidth: 6,
            alpha: 1.0
        });

        // Massive radioactive particle burst
        for (let i = 0; i < 35; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 60 + Math.random() * 200;
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 25,
                color: Math.random() > 0.4 ? '#39ff14' : '#00ffff',
                size: 2.5 + Math.random() * 3,
                life: 0.65,
                maxLife: 0.65
            });
        }

        // Damage and knock back all other zombies on the street (reduced by 70%: 70 -> 21)
        zombies.forEach(other => {
            if (other.active) {
                other.hp -= 21;
                other.x += 24;
                other.flashTime = 0.2;
                this.addFloatingText("-21 ☢️", other.x, other.y - 35, '#39ff14', true);

                if (other.hp <= 0) {
                    other.active = false;
                    if (onKilledCallback) onKilledCallback(other, 200);
                }
            }
        });

        this.addFloatingText(this.tr('fxMutantOverload', "☢️ SOBRECARGA MUTANTE! ☢️"), x, y - 55, '#39ff14', true);
        if (soundEngine) soundEngine.playExplosion();
    }

    triggerSporeBurst(x, y, heroPos, onHeroDamage) {
        this.shockwaves.push({
            x: x, y: y,
            radius: 8, maxRadius: 90,
            color: '#ff9900', lineWidth: 4, alpha: 1.0
        });

        for (let i = 0; i < 24; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 40 + Math.random() * 120;
            this.particles.push({
                x: x, y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 15,
                color: Math.random() > 0.4 ? '#ff9900' : '#ffff66',
                size: 2.2 + Math.random() * 2,
                life: 0.5, maxLife: 0.5
            });
        }

        if (heroPos && Math.abs(heroPos.x - x) < 130 && onHeroDamage) {
            onHeroDamage(12, false, this.tr('fxSporePoison', "-{dmg} VENENO! 🍄", { dmg: 12 }), '#ff9900');
        }
    }

    triggerHazmatMeltdown(x, y, zombies, soundEngine, onKilledCallback) {
        this.triggerShake(7);
        this.shockwaves.push({
            x: x, y: y,
            radius: 10, maxRadius: 130,
            color: '#39ff14', lineWidth: 5, alpha: 1.0
        });

        for (let i = 0; i < 28; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 50 + Math.random() * 160;
            this.particles.push({
                x: x, y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 20,
                color: '#39ff14',
                size: 2.5 + Math.random() * 2,
                life: 0.55, maxLife: 0.55
            });
        }

        // Spawn lingering acid puddle
        this.acidPuddles.push({
            x: x, y: y + 4,
            width: 46, life: 6.5, maxLife: 6.5, bubbleTimer: 0
        });

        zombies.forEach(other => {
            if (other.active && Math.abs(other.x - x) < 110) {
                other.hp -= 12;
                other.flashTime = 0.2;
                this.addFloatingText("-12 🧪", other.x, other.y - 30, '#39ff14', false);
                if (other.hp <= 0) {
                    other.active = false;
                    if (onKilledCallback) onKilledCallback(other, 150);
                }
            }
        });

        if (soundEngine) soundEngine.playExplosion();
    }

    triggerBloaterGroundPound(z, projectiles, heroPos, onHeroDamage) {
        this.triggerShake(10);
        this.shockwaves.push({
            x: z.x - 12, y: z.y + 4,
            radius: 10, maxRadius: 85,
            color: '#ffcc00', lineWidth: 5, alpha: 1.0
        });

        // Dust & asphalt chunks
        for (let i = 0; i < 18; i++) {
            this.particles.push({
                x: z.x - 12 + (Math.random() - 0.5) * 30,
                y: z.y + 2,
                vx: (Math.random() - 0.5) * 80,
                vy: -Math.random() * 45 - 15,
                color: Math.random() > 0.4 ? '#ffcc00' : '#666666',
                size: 2 + Math.random() * 2.5,
                life: 0.45, maxLife: 0.45
            });
        }

        // Destroys nearby player projectiles in mid-air
        let deflected = 0;
        projectiles.forEach(p => {
            if (p.active && Math.abs(p.x - z.x) < 90) {
                p.active = false;
                deflected++;
                this.createExplosion(p.x, p.y, false);
            }
        });
        if (deflected > 0) {
            this.addFloatingText(this.tr('fxBloaterBlocked', `💥 ANULOU ${deflected} NOTAS!`, { count: deflected }), z.x, z.y - 45, '#ffcc00', true);
        }

        // If hero is within earthquake range
        if (heroPos && Math.abs(heroPos.x - z.x) < 170 && onHeroDamage) {
            onHeroDamage(14, true, this.tr('fxBloaterQuake', "-{dmg} SISMO! 💥", { dmg: 14 }), '#ffaa00');
        }
    }

    update(dt, canvasWidth, canvasHeight) {
        // Decay shake power
        if (this.shakePower > 0) {
            this.shakePower *= Math.pow(0.05, dt);
            if (this.shakePower < 0.2) this.shakePower = 0;
        }

        // Update Explosions
        this.explosions.forEach(ex => {
            ex.frame += 16 * dt;
            if (ex.frame > ex.maxFrame) ex.active = false;
        });

        // Update Shockwaves
        this.shockwaves.forEach(sw => {
            sw.radius += (sw.maxRadius - sw.radius) * (14 * dt);
            sw.alpha -= 2.8 * dt;
        });

        // Update Particles
        this.particles.forEach(pt => {
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vy += 60 * dt;
            pt.life -= dt;
        });

        // Update Floating Text
        this.floatingTexts.forEach(ft => {
            ft.y += ft.vy * dt;
            ft.alpha -= 1.5 * dt;
        });

        // Update Ambient Embers
        this.ambientEmbers.forEach(em => {
            em.x += em.vx * dt;
            em.y += em.vy * dt;
            if (em.x < -20) em.x = canvasWidth + 20;
            else if (em.x > canvasWidth + 20) em.x = -20;
            if (em.y > canvasHeight + 10) em.y = -10;
            else if (em.y < -10) em.y = canvasHeight + 10;
        });

        // Update Acid Puddles
        this.acidPuddles.forEach(puddle => {
            puddle.life -= dt;
            puddle.bubbleTimer += dt;
            if (puddle.bubbleTimer > 0.18) {
                puddle.bubbleTimer = 0;
                this.particles.push({
                    x: puddle.x + (Math.random() - 0.5) * puddle.width,
                    y: puddle.y,
                    vx: (Math.random() - 0.5) * 8,
                    vy: -Math.random() * 20 - 5,
                    color: '#39ff14',
                    size: 1.5 + Math.random() * 1.5,
                    life: 0.35,
                    maxLife: 0.35
                });
            }
        });

        // Update MultiKill Banners
        this.multiKillBanners.forEach(b => {
            b.age += dt;
            b.scale += (b.targetScale - b.scale) * Math.min(1.0, 18 * dt);
            b.life -= dt;
            b.alpha = Math.min(1.0, b.life / 0.35);
        });

        // Clean dead entities (in-place fast backward loops - zero array allocations)
        for (let i = this.explosions.length - 1; i >= 0; i--) {
            if (!this.explosions[i].active) { this.explosions[i] = this.explosions[this.explosions.length - 1]; this.explosions.pop(); }
        }
        for (let i = this.shockwaves.length - 1; i >= 0; i--) {
            if (this.shockwaves[i].alpha <= 0) { this.shockwaves[i] = this.shockwaves[this.shockwaves.length - 1]; this.shockwaves.pop(); }
        }
        if (this.shockwaves.length > 16) this.shockwaves.splice(0, this.shockwaves.length - 16);
        for (let i = this.particles.length - 1; i >= 0; i--) {
            if (this.particles[i].life <= 0) { this.particles[i] = this.particles[this.particles.length - 1]; this.particles.pop(); }
        }
        if (this.particles.length > 120) this.particles.length = 120;
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            if (this.floatingTexts[i].alpha <= 0) { this.floatingTexts[i] = this.floatingTexts[this.floatingTexts.length - 1]; this.floatingTexts.pop(); }
        }
        for (let i = this.acidPuddles.length - 1; i >= 0; i--) {
            if (this.acidPuddles[i].life <= 0) { this.acidPuddles[i] = this.acidPuddles[this.acidPuddles.length - 1]; this.acidPuddles.pop(); }
        }
        for (let i = this.multiKillBanners.length - 1; i >= 0; i--) {
            if (this.multiKillBanners[i].life <= 0) { this.multiKillBanners[i] = this.multiKillBanners[this.multiKillBanners.length - 1]; this.multiKillBanners.pop(); }
        }
    }

    drawAcidPuddles(ctx) {
        this.acidPuddles.forEach(puddle => {
            const alpha = Math.min(0.85, puddle.life / (puddle.maxLife || 6.0));
            ctx.save();
            ctx.fillStyle = `rgba(57, 255, 20, ${alpha * 0.42})`;
            ctx.beginPath();
            ctx.ellipse(puddle.x, puddle.y, puddle.width / 2, 6, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = `rgba(180, 255, 100, ${alpha * 0.7})`;
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.restore();
        });
    }

    drawEffects(ctx, fxSheet) {
        // Explosions
        if (this.explosions.length > 0 && fxSheet) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < this.explosions.length; i++) {
                const ex = this.explosions[i];
                fxSheet.drawFrame(ctx, ex.frame, ex.x, ex.y, ex.scale, false);
            }
            ctx.restore();
        }

        // Shockwaves (Zero per-item save/restore)
        if (this.shockwaves.length > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < this.shockwaves.length; i++) {
                const sw = this.shockwaves[i];
                ctx.strokeStyle = sw.color;
                ctx.lineWidth = sw.lineWidth;
                ctx.globalAlpha = Math.max(0, sw.alpha);
                ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.restore();
        }

        // Particles (Fast GPU rect batch)
        if (this.particles.length > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < this.particles.length; i++) {
                const pt = this.particles[i];
                ctx.fillStyle = pt.color;
                ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
                ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
            }
            ctx.restore();
        }

        // Floating Text (Pre-rendered PerfUtils badge sprites avoid per-frame strokeText)
        if (this.floatingTexts.length > 0) {
            const pu = (typeof window !== 'undefined') ? window.PerfUtils : null;
            ctx.save();
            ctx.textAlign = 'center';
            for (let i = 0; i < this.floatingTexts.length; i++) {
                const ft = this.floatingTexts[i];
                const a = Math.max(0, ft.alpha);
                if (a <= 0.02) continue;
                const px = Math.round(14 * ft.scale);
                const font = `bold ${px}px 'Impact', sans-serif`;
                const badge = (pu && pu.getTextBadge) ? pu.getTextBadge(`ft|${px}|${ft.color}|${ft.text}`, ft.text, font, ft.color, '#000000', 3) : null;
                ctx.globalAlpha = a;
                if (badge) {
                    ctx.drawImage(badge.canvas, Math.round(ft.x - badge.halfW), Math.round(ft.y - badge.halfH));
                } else {
                    ctx.strokeStyle = '#000000'; ctx.lineWidth = 3; ctx.font = font;
                    ctx.strokeText(ft.text, ft.x, ft.y);
                    ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y);
                }
            }
            ctx.restore();
        }

        // MultiKill Radical Adrenaline Banners
        this.drawMultiKillBanners(ctx);
    }

    drawMultiKillBanners(ctx) {
        if (!this.multiKillBanners || this.multiKillBanners.length === 0) return;
        if (!this._bannerSprites) this._bannerSprites = {};
        const canCache = (typeof document !== 'undefined' && typeof document.createElement === 'function');
        for (let i = 0; i < this.multiKillBanners.length; i++) {
            const b = this.multiKillBanners[i];
            if (b.alpha <= 0) continue;
            ctx.save();
            ctx.globalAlpha = Math.max(0, b.alpha);
            const currentScale = b.scale * (1.0 + Math.sin(b.age * 12) * 0.04);
            ctx.translate(b.x, b.y);
            ctx.scale(currentScale, currentScale);
            if (canCache) {
                const key = `${b.color}|${b.title}|${b.sub}`;
                let sprite = this._bannerSprites[key];
                if (!sprite) {
                    sprite = document.createElement('canvas');
                    sprite.width = 300; sprite.height = 90;
                    const oc = sprite.getContext('2d');
                    if (oc) {
                        oc.translate(150, 45);
                        oc.transform(1, 0, -0.12, 1, 0, 0);
                        const fg = oc.createRadialGradient(0, 0, 10, 0, 0, 110);
                        fg.addColorStop(0, b.color + '44'); fg.addColorStop(1, 'rgba(0,0,0,0)');
                        oc.fillStyle = fg; oc.fillRect(-110, -35, 220, 70);
                        oc.font = "900 italic 28px 'Impact', 'Arial Black', sans-serif";
                        oc.textAlign = 'center'; oc.textBaseline = 'middle';
                        oc.lineWidth = 6; oc.strokeStyle = '#000000'; oc.strokeText(b.title, 0, -6);
                        oc.fillStyle = b.color; oc.fillText(b.title, 0, -6);
                        oc.lineWidth = 1.8; oc.strokeStyle = '#ffffff'; oc.strokeText(b.title, 0, -6);
                        oc.font = "bold italic 11px 'Segoe UI', 'Impact', sans-serif";
                        oc.lineWidth = 3.5; oc.strokeStyle = '#000000'; oc.strokeText(b.sub, 0, 18);
                        oc.fillStyle = '#ffffff'; oc.fillText(b.sub, 0, 18);
                    }
                    this._bannerSprites[key] = sprite;
                }
                ctx.drawImage(sprite, -150, -45);
            }
            ctx.restore();
        }
    }

    drawAmbientEmbers(ctx) {
        ctx.save();
        for (let i = 0; i < this.ambientEmbers.length; i++) {
            const em = this.ambientEmbers[i];
            ctx.fillStyle = em.hue;
            ctx.globalAlpha = em.alpha;
            ctx.fillRect(em.x, em.y, em.size, em.size);
        }
        ctx.restore();
    }

    drawVignette(ctx, cw, ch) {
        if (cw <= 10 || ch <= 10) return;
        if (!this.vignetteGrad || this._vigW !== cw || this._vigH !== ch) {
            this._vigW = cw; this._vigH = ch;
            const r0 = Math.max(1, cw * 0.4), r1 = Math.max(2, cw * 0.9);
            this.vignetteGrad = ctx.createRadialGradient(cw / 2, ch / 2, r0, cw / 2, ch / 2, r1);
            this.vignetteGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
            this.vignetteGrad.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
        }
        ctx.fillStyle = this.vignetteGrad;
        ctx.fillRect(0, 0, cw, ch);
    }

    drawElectricAura(ctx, x, y) {
        ctx.save();
        ctx.strokeStyle = Math.random() > 0.5 ? '#00ffff' : '#ff00ff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let curX = x;
        let curY = y;
        for (let i = 0; i < 4; i++) {
            curX += (Math.random() - 0.5) * 12;
            curY += (Math.random() - 0.5) * 12;
            ctx.lineTo(curX, curY);
        }
        ctx.stroke();
        ctx.restore();
    }

    drawShockBarrier(ctx, x, y, time) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const pulse = Math.sin(time / 120) * 3;
        const radius = 28 + pulse;

        // Fast GPU dual-stroke halo
        ctx.beginPath();
        ctx.arc(x, y, radius, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
        ctx.lineWidth = 7;
        ctx.stroke();

        ctx.strokeStyle = '#00a2ff';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, Math.max(10, radius - 6), -Math.PI * 0.35, Math.PI * 0.35);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
    }

    drawImmunityAura(ctx, x, y, time) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const pulse = (Math.sin(time / 90) + 1) * 0.5;
        ctx.beginPath();
        ctx.arc(x, y, 32 + pulse * 6, 0, Math.PI * 2);

        // Fast GPU dual-stroke aura
        ctx.strokeStyle = `rgba(255, 204, 0, ${0.2 + pulse * 0.25})`;
        ctx.lineWidth = 7;
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 204, 0, ${0.6 + pulse * 0.4})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
    }

    drawAmpAndShadow(ctx, heroX, heroY, time) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(heroX, heroY + 2, 16, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        const ampX = heroX - 28;
        const ampY = heroY - 26;
        const ampW = 16;
        const ampH = 26;

        ctx.fillStyle = '#151515';
        ctx.fillRect(ampX, ampY, ampW, ampH);
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ampX, ampY, ampW, ampH);

        const pulse = Math.sin(time / 80) * 1.0;
        ctx.fillStyle = '#282828';
        ctx.beginPath();
        ctx.arc(ampX + ampW / 2, ampY + 8, 4 + pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(ampX + ampW / 2, ampY + 18, 4 + pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff0033';
        ctx.beginPath();
        ctx.arc(ampX + 3, ampY + 3, 1.2, 0, Math.PI * 2);
        ctx.fill();
    }

    drawGameOverOverlay(ctx, cw, ch) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 0, 5, 0.75)';
        ctx.fillRect(0, 0, cw, ch);

        ctx.font = "bold 24px 'Impact', sans-serif";
        ctx.fillStyle = '#ff2222';
        ctx.textAlign = 'center';
        ctx.fillText(this.tr('fxRockOverTitle', "ROCK OVER! ☠️"), cw / 2, ch / 2 - 15);

        ctx.font = "bold 13px 'Segoe UI', sans-serif";
        ctx.fillStyle = '#ffffff';
        ctx.fillText(this.tr('fxRockOverSub', "TOQUE PARA REVIVER E CONTINUAR"), cw / 2, ch / 2 + 15);

        ctx.restore();
    }

    triggerVictory(heroPos, zombies, onKilledCb, canvasWidth = 800, canvasHeight = 600) {
        if (window.soundEngine) {
            if (typeof window.soundEngine.playPowerChord === 'function') window.soundEngine.playPowerChord(0);
            if (typeof window.soundEngine.playExplosion === 'function') window.soundEngine.playExplosion();
        }
        this.triggerShake(16);
        this.shockwaves.push(
            { x: heroPos.x, y: heroPos.y - 15, radius: 10, maxRadius: 520, color: '#ffd700', lineWidth: 8, alpha: 1.0 },
            { x: heroPos.x, y: heroPos.y - 15, radius: 6, maxRadius: 380, color: '#00ffff', lineWidth: 5, alpha: 1.0 },
            { x: heroPos.x, y: heroPos.y - 15, radius: 2, maxRadius: 240, color: '#ffffff', lineWidth: 3, alpha: 1.0 }
        );

        if (Array.isArray(zombies)) {
            for (const z of zombies) {
                if (z.active) {
                    z.hp = 0;
                    z.active = false;
                    const zy = z.y + (z.jumpArcY || 0);
                    this.spawnBurst(z.x, zy - 15, '#ffd700', 16, 120, 3.5, 0.65);
                    this.spawnBurst(z.x, zy - 15, '#ff3344', 12, 100, 3.0, 0.55);
                    this.explosions.push({ x: z.x, y: zy - 15, frame: 0, maxFrames: 8, scale: 0.35, timer: 0 });
                    this.addFloatingText(this.tr('fxVaporized', '💥 VAPORIZADO!'), z.x, zy - 32, '#ffd700', true);
                    if (typeof onKilledCb === 'function') onKilledCb(z);
                }
            }
        }

        const confettiHues = ['#ffd700', '#00ffff', '#ff007f', '#ffffff', '#39ff14', '#ffaa00'];
        for (let i = 0; i < 45; i++) {
            this.particles.push({
                x: Math.random() * canvasWidth,
                y: -10 - Math.random() * 80,
                vx: -25 + Math.random() * 50,
                vy: 60 + Math.random() * 90,
                color: confettiHues[i % confettiHues.length],
                size: 2.5 + Math.random() * 3,
                life: 2.6,
                maxLife: 2.6
            });
        }
        this.addFloatingText(this.tr('fxSupremeVictory', '👑 VITÓRIA SUPREMA! 🎸'), heroPos.x + 40, heroPos.y - 50, '#ffd700', true);
    }

    triggerDefeat(heroPos) {
        if (window.soundEngine) {
            if (typeof window.soundEngine.playSkillSfx === 'function') window.soundEngine.playSkillSfx('emp');
            if (typeof window.soundEngine.playMiss === 'function') window.soundEngine.playMiss();
        }
        this.triggerShake(18);
        const ampX = heroPos.x - 20, ampY = heroPos.y - 18;
        this.spawnBurst(ampX, ampY, '#ff2222', 24, 120, 3.5, 0.75);
        this.spawnBurst(ampX, ampY, '#ffaa00', 18, 90, 2.5, 0.65);
        this.spawnBurst(ampX, ampY, '#ffffff', 12, 140, 2.0, 0.45);
        this.shockwaves.push(
            { x: ampX, y: ampY, radius: 5, maxRadius: 85, color: '#ff2222', lineWidth: 4, alpha: 1.0 },
            { x: ampX, y: ampY, radius: 2, maxRadius: 55, color: '#ffaa00', lineWidth: 2.5, alpha: 0.9 }
        );
        this.addFloatingText(this.tr('fxAmpDestroyed', "☠️ AMPLIFICADOR QUEBRADO! ☠️"), heroPos.x + 10, heroPos.y - 45, '#ff2222', true);
    }

    drawVictoryFinaleOverlay(ctx, cw, ch, timer, total = 2.4) {
        const progress = Math.max(0, Math.min(1, 1.0 - (timer / total)));
        ctx.save();
        const pulse = Math.sin(progress * Math.PI * 4);
        ctx.fillStyle = `rgba(255, 215, 0, ${0.08 + pulse * 0.05})`;
        ctx.beginPath();
        ctx.moveTo(cw * 0.5, 0); ctx.lineTo(cw * 0.1, ch); ctx.lineTo(cw * 0.9, ch);
        ctx.closePath();
        ctx.fill();

        const bannerW = Math.min(cw * 0.88, 380), bannerH = 50, bannerX = (cw - bannerW) / 2, bannerY = 16;
        ctx.fillStyle = 'rgba(10, 10, 20, 0.85)';
        ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
        ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2.5;
        ctx.strokeRect(bannerX, bannerY, bannerW, bannerH);

        const tr = (k, f) => (typeof i18n !== 'undefined' ? i18n.t(k, f) : f);
        ctx.textAlign = 'center';
        ctx.font = "bold 16px 'Impact', sans-serif";
        ctx.fillStyle = '#ffd700';
        ctx.fillText(tr('victoryBannerTitle', '👑 SHOW CONCLUÍDO! 🎸'), cw / 2, bannerY + 22);

        ctx.font = "bold 10px 'Segoe UI', sans-serif";
        ctx.fillStyle = '#00ffff';
        ctx.fillText(tr('victoryBannerSub', '⚡ HORDA OBLITERADA • OVAÇÃO DA PLATÉIA! ⚡'), cw / 2, bannerY + 40);
        ctx.restore();
    }

    drawDefeatCinematicOverlay(ctx, cw, ch, timer, total = 1.8) {
        const progress = Math.max(0, Math.min(1, 1.0 - (timer / total)));
        ctx.save();

        const grad = ctx.createRadialGradient(cw / 2, ch / 2, ch * 0.2, cw / 2, ch / 2, cw * 0.75);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        grad.addColorStop(1, `rgba(160, 0, 20, ${0.45 + progress * 0.35})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, cw, ch);

        if (Math.random() < 0.4) {
            ctx.fillStyle = 'rgba(255, 50, 50, 0.25)';
            ctx.fillRect(0, Math.random() * ch, cw, 2 + Math.random() * 4);
        }

        const bannerW = Math.min(cw * 0.88, 380), bannerH = 50, bannerX = (cw - bannerW) / 2, bannerY = 16;
        ctx.fillStyle = 'rgba(15, 0, 5, 0.88)';
        ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
        ctx.strokeStyle = '#ff2222'; ctx.lineWidth = 2.5;
        ctx.strokeRect(bannerX, bannerY, bannerW, bannerH);

        const tr = (k, f) => (typeof i18n !== 'undefined' ? i18n.t(k, f) : f);
        ctx.textAlign = 'center';
        ctx.font = "bold 15px 'Impact', sans-serif";
        ctx.fillStyle = '#ff2222';
        ctx.fillText(tr('defeatBannerTitle', '⚡ AMPLIFICADOR DESTRUÍDO! ⚡'), cw / 2, bannerY + 22);

        ctx.font = "bold 10px 'Segoe UI', sans-serif";
        ctx.fillStyle = '#ffaaaa';
        ctx.fillText(tr('defeatBannerSub', '☠️ SILÊNCIO NO PALCO • A HORDA AVANÇOU ☠️'), cw / 2, bannerY + 40);
        ctx.restore();
    }
}

window.CombatFX = CombatFX;
