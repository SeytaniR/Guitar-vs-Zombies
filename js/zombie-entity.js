// Polymorphic Zombie Entity Class (Encapsulates Behavior, Animations, States, and Rendering for All 8 Archetypes)
const ZOMBIE_META_MAP = {
    mutant: { sheet: 'mutantSheet', yOffset: 14, bar: '#39ff14', name: '#39ff14' },
    leaper: { sheet: 'leaperSheet', yOffset: 12, bar: '#ff9900', name: '#ff9900' },
    soldier: { sheet: 'soldierSheet', yOffset: 12, bar: '#ff4455', name: '#ff4455' },
    spore: { sheet: 'sporeSheet', yOffset: 12, bar: '#ffaa00', name: '#ffaa00' },
    bloater: { sheet: 'bloaterSheet', yOffset: 14, bar: '#ffcc00', name: '#ffcc00' },
    gladiator: { sheet: 'gladiatorSheet', yOffset: 13, bar: '#ff3333', name: '#ff5533' },
    hazmat: { sheet: 'hazmatSheet', yOffset: 12, bar: '#39ff14', name: '#39ff14' },
    clown: { sheet: 'clownSheet', yOffset: 12, bar: '#ff0077', name: '#ff0077' },
    builder: { sheet: 'builderSheet', yOffset: 12, bar: '#ffaa00', name: '#ffaa00' },
    scientist: { sheet: 'scientistSheet', yOffset: 12, bar: '#00ffcc', name: '#00ffcc' },
    firefighter: { sheet: 'firefighterSheet', yOffset: 13, bar: '#ff4400', name: '#ff5522' },
    sheriff: { sheet: 'sheriffSheet', yOffset: 12, bar: '#ffaa00', name: '#ffaa00' },
    politician: { sheet: 'politicianSheet', yOffset: 12, bar: '#00ff66', name: '#00ff66' },
    batman: { sheet: 'batmanSheet', yOffset: 12, bar: '#aa00ff', name: '#bb44ff' },
    kratos: { sheet: 'kratosSheet', yOffset: 14, bar: '#ff2200', name: '#ff3322' }
};

class ZombieEntity {
    tr(k, f, p) { return (typeof i18n !== 'undefined' ? i18n.t(k, f, p) : f); }
    constructor(enemyDef, laneY, canvasWidth, level = 1, initialX = null) {
        this.level = Math.max(1, Math.round(level || 1));
        this.enemyId = (enemyDef && (enemyDef.id || enemyDef.type)) || 'normal';
        this.id = this.enemyId;
        this.type = (enemyDef && enemyDef.type) || 'normal';
        this.baseName = this.tr('zombie_' + this.enemyId, (enemyDef && enemyDef.name) || this.tr('zombieFallback', 'Zumbi'));
        this.name = `[${this.tr('levelShort', 'Nv.')}${this.level}] ${this.baseName}`;
        this.side = (enemyDef && enemyDef.side) || 'player';
        this.direction = (this.side === 'opponent') ? 1 : -1;
        this.badge = enemyDef.badge || '';
        this.tint = enemyDef.tint || null;
        this.scale = enemyDef.scale || 0.50;

        const baseSpeed = enemyDef.speed || 38;
        this.speed = baseSpeed + (Math.random() * 8 - 4);

        // Procedural HP Scaling
        const hpMult = Math.pow(1 + 0.09 * (this.level - 1), 1.04);
        const baseHp = enemyDef.hp || 104;
        const hp = Math.round(baseHp * hpMult);
        this.hp = hp;
        this.maxHp = hp;

        // Procedural Damage Scaling
        const dmgMult = 1 + 0.075 * (this.level - 1);
        const baseDmg = enemyDef.attackDamage || 7;
        this.attackDamage = Math.max(1, Math.round(baseDmg * dmgMult));

        this.isBoss = !!(enemyDef && enemyDef.isBoss);
        if (this.isBoss) {
            this.scale = (enemyDef.scale || 0.50) * 1.45;
            this.hp = Math.round(this.hp * 3.5);
            this.maxHp = this.hp;
            this.attackDamage = Math.round(this.attackDamage * 1.5);
            this.name = (typeof i18n !== 'undefined') ? i18n.t('bossNameFormat', `👑 [CHEFE] ${this.baseName} TITÃ`, { name: this.baseName }) : `👑 [CHEFE] ${this.baseName} TITÃ`;
        }
        this.isPvP = !!(enemyDef && enemyDef.isPvP);
        if (this.isPvP) {
            this.isBoss = false;
            this.speed = enemyDef.speed || Math.max(16, Math.min(22, baseSpeed * 0.48));
            this.hp = enemyDef.hp || Math.round(68 + Math.min(10, this.level) * 3.2);
            this.maxHp = this.hp;
            this.attackDamage = enemyDef.attackDamage || Math.max(3, Math.min(6, Math.round(3 + Math.min(10, this.level) * 0.22)));
            this.attackInterval = enemyDef.attackInterval || 1.6;
            this.attackCooldown = 1.2;
        } else {
            this.attackInterval = enemyDef.attackInterval || 1.1;
            this.attackCooldown = 0.3;
        }
        this.attackTimer = 0;
        this.isAttacking = false;
        this.attackSlot = Math.floor(Math.random() * 3); // Stagger stopping positions

        const laneOffset = (Math.random() - 0.5) * 18;
        this.x = (initialX !== null && initialX !== undefined) ? initialX : (canvasWidth + 8 + Math.random() * 10);
        this.y = laneY + laneOffset;

        this.frame = 0;
        this.walkTimer = Math.random() * 10;
        this.flashTime = 0;
        this.active = true;

        // Status Effects (Stun, Slow, Burn)
        this.stunTimer = 0;
        this.slowTimer = 0;
        this.slowFactor = 1.0;
        this.burnTimer = 0;
        this.burnDps = 14;
        this.burnTick = 0;

        // Archetype: Leaper
        this.jumpState = 'ground'; // 'ground', 'windup', 'leaping', 'landing'
        this.jumpTimer = 0;
        this.jumpDuration = 0.52;
        this.jumpStartX = 0;
        this.jumpTargetX = 0;
        this.jumpArcY = 0;
        this.hasJumped = false;

        // Archetype: Soldier
        this.armorBroken = false;
        this.isRushing = false;
        this.rushSpeed = this.speed * 1.9;

        // Archetype: Spore
        this.sporeTimer = Math.random() * 1.5;

        // Archetype: Bloater
        this.slamCooldown = 3.5 + Math.random() * 2;
        this.isSlamming = false;
        this.slamProgress = 0;

        // Archetype: Gladiator
        this.deflectChance = 0.35;

        // Archetype: Hazmat
        this.puddleDropTimer = 1.8 + Math.random() * 1.0;

        // Archetype: Clown
        this.clownTimer = Math.random() * 2.0;

        // Archetype: Builder
        this.headArmor = 0.25;

        // Archetype: Firefighter
        this.isBurnImmune = (this.type === 'firefighter');

        // Archetypes: Politician & Kratos
        this.rallyTimer = 2.5 + Math.random() * 2.0;
        this.rageTriggered = false;
    }

    update(dt, combat) {
        if (this.flashTime > 0) this.flashTime -= dt;

        // 1. Stun Handling (Paralyzed: cannot move or attack)
        if (this.stunTimer > 0) {
            this.stunTimer -= dt;
            if (Math.random() < 0.28) {
                combat.fx.particles.push({
                    x: this.x + (Math.random() - 0.5) * 16,
                    y: this.y - 28 + (Math.random() - 0.5) * 10,
                    vx: (Math.random() - 0.5) * 15,
                    vy: -Math.random() * 15 - 5,
                    color: '#ffcc00',
                    size: 2,
                    life: 0.25,
                    maxLife: 0.25
                });
            }
            return;
        }

        // 2. Slow Handling
        if (this.slowTimer > 0) {
            this.slowTimer -= dt;
        } else {
            this.slowFactor = 1.0;
        }
        const effectiveDt = dt * (this.slowFactor || 1.0);

        // 3. Burn Status Processing
        if (this.burnTimer > 0) {
            this.burnTimer -= dt;
            this.burnTick += dt;
            if (this.burnTick >= 0.5) {
                this.burnTick = 0;
                const burnTickDmg = Math.max(4, Math.round((this.burnDps || 14) * 0.5));
                this.hp -= burnTickDmg;
                this.flashTime = 0.08;
                if (combat && combat.battleStats) {
                    combat.battleStats.damageDealt += burnTickDmg;
                }
                if (combat && typeof combat.addFloatingText === 'function') {
                    combat.addFloatingText(`-${burnTickDmg} 🔥`, this.x, this.y - 30, '#ff4400', false);
                }

                if (combat && combat.fx && Array.isArray(combat.fx.particles)) {
                    combat.fx.particles.push({
                        x: this.x + (Math.random() - 0.5) * 16,
                        y: this.y - 15,
                        vx: (Math.random() - 0.5) * 20,
                        vy: -Math.random() * 30 - 10,
                        color: Math.random() > 0.5 ? '#ff4400' : '#ffaa00',
                        size: 2,
                        life: 0.3,
                        maxLife: 0.3
                    });
                }

                if (this.hp <= 0 && this.active) {
                    this.active = false;
                    combat.onZombieKilled(this, 100, this.tr('zBurnKill', "+QUEIMADURA! 🔥"), '#ff5500');
                    return;
                }
            }
        }

        if (this.side === 'opponent') {
            this.updateOpponentSideZombie(effectiveDt, combat);
            return;
        }

        const heroPos = combat.getHeroPosition();
        const attackDistance = heroPos.x + 28 + (this.attackSlot * 12);

        switch (this.type) {
            case 'leaper':
                this.updateLeaper(effectiveDt, combat, heroPos, attackDistance);
                break;
            case 'soldier':
                this.updateSoldier(effectiveDt, combat, attackDistance);
                break;
            case 'spore':
                this.updateSpore(effectiveDt, combat, attackDistance);
                break;
            case 'bloater':
                this.updateBloater(effectiveDt, combat, attackDistance);
                break;
            case 'gladiator':
                this.updateGladiator(effectiveDt, combat, attackDistance);
                break;
            case 'hazmat':
                this.updateHazmat(effectiveDt, combat, attackDistance);
                break;
            case 'clown':
                this.updateClown(effectiveDt, combat, attackDistance);
                break;
            case 'builder':
                this.updateBuilder(effectiveDt, combat, attackDistance);
                break;
            case 'scientist':
                this.updateScientist(effectiveDt, combat, attackDistance);
                break;
            case 'firefighter':
                this.updateFirefighter(effectiveDt, combat, attackDistance);
                break;
            case 'sheriff':
                this.updateSheriff(effectiveDt, combat, attackDistance);
                break;
            case 'politician':
                this.updatePolitician(effectiveDt, combat, attackDistance);
                break;
            case 'batman':
                this.updateBatman(effectiveDt, combat, attackDistance);
                break;
            case 'kratos':
                this.updateKratos(effectiveDt, combat, attackDistance);
                break;
            default:
                this.updateStandard(effectiveDt, combat, attackDistance);
                break;
        }
    }

    updateOpponentSideZombie(dt, combat) {
        const cw = (combat && combat.canvas && combat.canvas.width) || 800;
        const oppPos = (combat && combat.pvpSystem && typeof combat.pvpSystem.getOpponentPosition === 'function')
            ? combat.pvpSystem.getOpponentPosition(combat)
            : { x: Math.round(cw * 0.89), y: this.y };
        const attackDistance = oppPos.x - 30 - (this.attackSlot * 12);

        if (this.x < attackDistance) {
            this.x += this.speed * dt;
            this.walkTimer += dt * 6.5;
            this.frame = Math.floor(this.walkTimer) % 8;
            this.isAttacking = false;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackCooldown -= dt;
            if (this.attackCooldown <= 0) {
                this.attackCooldown = this.attackInterval || 1.6;
                this.frame = 8 + (Math.floor(this.walkTimer) % 4);
                if (combat && combat.pvpSystem) {
                    combat.pvpSystem.damageOpponent(this.attackDamage, false, `-${this.attackDamage} HP`, '#ff3344', combat);
                }
            }
        }
    }

    updateLeaper(dt, combat, heroPos, attackDistance) {
        if (this.jumpState === 'ground') {
            const distToHero = this.x - heroPos.x;
            const minJump = this.isPvP ? 45 : 105;
            const maxJump = this.isPvP ? 85 : 165;
            if (distToHero > minJump && distToHero < maxJump && !this.hasJumped) {
                this.jumpState = 'windup';
                this.jumpTimer = 0.22;
                this.frame = 5; // Deep crouch windup
            } else if (this.x > attackDistance) {
                this.x -= this.speed * dt;
                this.walkTimer += dt * 13;
                this.isAttacking = false;
                this.frame = Math.floor(this.walkTimer) % 4; // Gallop
            } else {
                this.x = attackDistance;
                this.isAttacking = true;
            }
        } else if (this.jumpState === 'windup') {
            this.frame = 5;
            this.jumpTimer -= dt;
            if (this.jumpTimer <= 0) {
                this.jumpState = 'leaping';
                this.jumpTimer = 0;
                this.jumpStartX = this.x;
                this.jumpTargetX = attackDistance;

                for (let i = 0; i < 6; i++) {
                    combat.fx.particles.push({
                        x: this.x, y: this.y + 2,
                        vx: (Math.random() - 0.5) * 40 + 20, vy: -Math.random() * 25,
                        color: '#aaaaaa', size: 2, life: 0.3, maxLife: 0.3
                    });
                }
            }
        } else if (this.jumpState === 'leaping') {
            this.jumpTimer += dt;
            const progress = Math.min(1.0, this.jumpTimer / this.jumpDuration);
            this.x = this.jumpStartX + (this.jumpTargetX - this.jumpStartX) * progress;
            this.jumpArcY = -Math.sin(progress * Math.PI) * 58;
            this.frame = progress < 0.35 ? 6 : 7;

            if (progress >= 1.0) {
                this.jumpState = 'landing';
                this.jumpTimer = 0.12;
                this.jumpArcY = 0;
                this.x = this.jumpTargetX;
                this.hasJumped = true;
                this.frame = 10;
                combat.triggerShake(4);

                for (let i = 0; i < 8; i++) {
                    combat.fx.particles.push({
                        x: this.x, y: this.y + 2,
                        vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 25,
                        color: '#888888', size: 2, life: 0.35, maxLife: 0.35
                    });
                }
            }
        } else if (this.jumpState === 'landing') {
            this.frame = 10;
            this.jumpTimer -= dt;
            if (this.jumpTimer <= 0) {
                this.jumpState = 'ground';
                this.isAttacking = true;
            }
        }

        if (this.isAttacking) {
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 7.5) % 2);

            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, false, this.tr('zAtkSlash', `-${this.attackDamage} SLASH!`, { dmg: this.attackDamage }), '#ff9900');
            }
        }
    }

    updateSoldier(dt, combat, attackDistance) {
        if (!this.armorBroken && this.hp < this.maxHp * 0.5 && !this.isRushing) {
            this.isRushing = true;
            this.speed = this.rushSpeed;
            combat.addFloatingText(this.tr('zAtkCharge', "⚡ CARGA TÁTICA!"), this.x, this.y - 35, '#ff3344', true);
            combat.triggerShake(3);
        }

        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.isAttacking = false;
            if (this.isRushing) {
                this.walkTimer += dt * 12;
                this.frame = 8 + (Math.floor(this.walkTimer) % 4);
            } else {
                this.walkTimer += dt * 6.5;
                this.frame = Math.floor(this.walkTimer) % 4;
            }
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 4 + (Math.floor(this.attackTimer * 6) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, false, this.tr('zAtkButtstroke', `-${this.attackDamage} CORONHADA!`, { dmg: this.attackDamage }), '#ff3344');
            }
        }
    }

    updateSpore(dt, combat, attackDistance) {
        this.sporeTimer += dt;
        if (this.sporeTimer > 1.3) {
            this.sporeTimer = 0;
            combat.fx.particles.push({
                x: this.x + (Math.random() - 0.5) * 20,
                y: this.y - 15 + (Math.random() - 0.5) * 15,
                vx: -15 - Math.random() * 15,
                vy: -Math.random() * 20 - 5,
                color: Math.random() > 0.5 ? '#ffaa00' : '#39ff14',
                size: 2, life: 0.6, maxLife: 0.6
            });
            combat.entities.zombies.forEach(other => {
                if (other.active && other !== this && Math.abs(other.x - this.x) < 85 && other.hp < other.maxHp) {
                    other.hp = Math.min(other.maxHp, other.hp + 12);
                    combat.addFloatingText("+12 HP 🍄", other.x, other.y - 25, '#39ff14', false);
                }
            });
        }

        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * 6.0;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 4;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 6) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, false, this.tr('zAtkSpores', `-${this.attackDamage} ESPOROS!`, { dmg: this.attackDamage }), '#ffaa00');
            }
        }
    }

    updateBloater(dt, combat, attackDistance) {
        if (!this.isAttacking && this.x > attackDistance + 35) {
            this.slamCooldown -= dt;
            if (this.slamCooldown <= 0 && !this.isSlamming) {
                this.isSlamming = true;
                this.slamProgress = 0;
                this.slamCooldown = 5.0;
            }
        }

        if (this.isSlamming) {
            this.slamProgress += dt;
            if (this.slamProgress < 0.4) {
                this.frame = 4 + Math.floor(this.slamProgress * 7.5);
            } else if (this.slamProgress < 0.8) {
                this.frame = 8 + Math.floor((this.slamProgress - 0.4) * 7.5);
            } else {
                combat.fx.triggerBloaterGroundPound(this, combat.entities.projectiles, combat.getHeroPosition(), (dmg, isHvy, lbl, col) => {
                    combat.takeDamage(dmg, isHvy, lbl, col);
                });
                this.isSlamming = false;
            }
        } else if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * 5.0;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 4;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 5.5) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.triggerShake(5);
                combat.takeDamage(this.attackDamage, true, this.tr('zAtkSmash', `-${this.attackDamage} ESMAGAR!`, { dmg: this.attackDamage }), '#ffaa00');
            }
        }
    }

    updateGladiator(dt, combat, attackDistance) {
        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * 7.0;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 4;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 6.5) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.triggerShake(4);
                combat.takeDamage(this.attackDamage, true, this.tr('zAtkSteelPunch', `-${this.attackDamage} SOCO DE AÇO!`, { dmg: this.attackDamage }), '#ff3333');
            }
        }
    }

    updateHazmat(dt, combat, attackDistance) {
        this.puddleDropTimer -= dt;
        if (this.puddleDropTimer <= 0 && this.x > attackDistance + 25) {
            this.puddleDropTimer = 2.4;
            combat.fx.acidPuddles.push({
                x: this.x + 8,
                y: this.y + 4,
                width: 38,
                life: 6.0,
                maxLife: 6.0,
                bubbleTimer: 0
            });
        }

        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * 6.2;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 4;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 6.0) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, false, this.tr('zAtkRadiation', `-${this.attackDamage} RADIAÇÃO!`, { dmg: this.attackDamage }), '#39ff14');
            }
        }
    }

    updateStandard(dt, combat, attackDistance) {
        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * (this.speed / 36) * 7.5;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 8;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;

            const animSpeed = this.type === 'mutant' ? 5 : 6.5;
            this.frame = 8 + (Math.floor(this.attackTimer * animSpeed) % 4);

            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                if (this.type === 'mutant') {
                    combat.fx.shockwaves.push({
                        x: this.x - 8, y: this.y + 2,
                        radius: 3, maxRadius: 28,
                        color: '#39ff14', lineWidth: 3, alpha: 1.0
                    });
                    combat.takeDamage(this.attackDamage, true, this.tr('zAtkCrush', `-${this.attackDamage} CRUSH!`, { dmg: this.attackDamage }), '#ff3300');
                } else {
                    combat.takeDamage(this.attackDamage, false, `-${this.attackDamage} HP`, '#ff2222');
                }
            }
        }
    }

    updateClown(dt, combat, attackDistance) {
        if (this.x > attackDistance) {
            this.clownTimer = (this.clownTimer || 0) + dt;
            let sprintBonus = 1.0;
            if (this.clownTimer >= 2.2) {
                this.clownTimer = 0;
                sprintBonus = 1.8;
                combat.fx.spawnBurst(this.x, this.y - 12, '#ff0055', 3, 25, 1.4, 0.2);
            }
            this.x -= this.speed * dt * sprintBonus;
            this.walkTimer += dt * (this.speed / 36) * 8.5;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 8;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 7.5) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, false, this.tr('zAtkLacerate', `-${this.attackDamage} LACERAÇÃO! 🤡`, { dmg: this.attackDamage }), '#ff0077');
                combat.fx.spawnBurst(this.x - 10, this.y - 14, '#ff0055', 4, 35, 1.8, 0.25);
            }
        }
    }

    updateBuilder(dt, combat, attackDistance) {
        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * (this.speed / 32) * 6.0;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 8;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 5.2) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, true, this.tr('zAtkDemolish', `-${this.attackDamage} DEMOLIÇÃO! 🔨`, { dmg: this.attackDamage }), '#ffaa00');
                combat.triggerShake(4);
            }
        }
    }

    updateScientist(dt, combat, attackDistance) {
        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * (this.speed / 36) * 7.0;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 8;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 6.5) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, false, this.tr('zAtkVirus', `-${this.attackDamage} VÍRUS! 🧪`, { dmg: this.attackDamage }), '#00ffcc');
                combat.fx.spawnBurst(this.x - 8, this.y - 16, '#00ffcc', 5, 30, 1.6, 0.25);
            }
        }
    }

    updateFirefighter(dt, combat, attackDistance) {
        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * (this.speed / 26) * 5.8;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 8;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 5.0) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, true, this.tr('zAtkImpact', `-${this.attackDamage} IMPACTO! 🧯`, { dmg: this.attackDamage }), '#ff4400');
                combat.triggerShake(5);
            }
        }
    }

    updateSheriff(dt, combat, attackDistance) {
        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * (this.speed / 36) * 7.2;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 8;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 6.5) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, true, this.tr('zAtkAxe', `-${this.attackDamage} MACHADADA! 🪓`, { dmg: this.attackDamage }), '#ff3300');
                combat.fx.spawnBurst(this.x - 8, this.y - 14, '#bb0000', 4, 30, 1.8, 0.25);
            }
        }
    }

    updatePolitician(dt, combat, attackDistance) {
        if (this.x > attackDistance) {
            this.rallyTimer -= dt;
            if (this.rallyTimer <= 0) {
                this.rallyTimer = 3.6;
                combat.fx.spawnBurst(this.x, this.y - 20, '#00ff66', 3, 20, 1.4, 0.25);
                combat.addFloatingText(this.tr('zAtkSpeech', "DISCURSO! 📜"), this.x, this.y - 36, '#00ff66', false);
            }
            this.x -= this.speed * dt;
            this.walkTimer += dt * (this.speed / 32) * 6.8;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 8;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 6.0) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, false, this.tr('zAtkRally', `-${this.attackDamage} COMÍCIO! 📜`, { dmg: this.attackDamage }), '#00ff66');
                combat.fx.spawnBurst(this.x - 8, this.y - 14, '#ffdd00', 3, 25, 1.5, 0.2);
            }
        }
    }

    updateBatman(dt, combat, attackDistance) {
        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * (this.speed / 45) * 8.0;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 8;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 7.5) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, true, this.tr('zAtkBat', `-${this.attackDamage} MORCEGO! 🦇`, { dmg: this.attackDamage }), '#aa00ff');
                combat.fx.spawnBurst(this.x - 10, this.y - 16, '#aa00ff', 5, 35, 1.8, 0.25);
            }
        }
    }

    updateKratos(dt, combat, attackDistance) {
        if (this.hp <= this.maxHp * 0.40) {
            if (!this.rageTriggered) {
                this.rageTriggered = true;
                this.speed *= 1.4;
                combat.addFloatingText(this.tr('zAtkSpartanRage', "FÚRIA ESPARTANA! 🔥"), this.x, this.y - 42, '#ff2200', true);
                combat.triggerShake(6);
            }
            if (Math.random() < 0.25) combat.fx.spawnBurst(this.x, this.y - 16, '#ff2200', 2, 20, 1.3, 0.2);
        }

        if (this.x > attackDistance) {
            this.x -= this.speed * dt;
            this.walkTimer += dt * (this.speed / 28) * 6.5;
            this.isAttacking = false;
            this.frame = Math.floor(this.walkTimer) % 8;
        } else {
            this.x = attackDistance;
            this.isAttacking = true;
            this.attackTimer += dt;
            this.attackCooldown -= dt;
            this.frame = 8 + (Math.floor(this.attackTimer * 5.5) % 4);
            if (this.attackCooldown <= 0 && !combat.isGameOver) {
                this.attackCooldown = this.attackInterval;
                combat.takeDamage(this.attackDamage, true, this.tr('zAtkChaosBlades', `-${this.attackDamage} LÂMINAS DO CAOS! ⚔️`, { dmg: this.attackDamage }), '#ff2200');
                combat.triggerShake(5);
            }
        }
    }

    draw(ctx, assets) {
        const currentY = this.y + (this.jumpArcY || 0);

        // Ground Shadow
        const airHeight = Math.abs(this.jumpArcY || 0);
        const shadowFade = Math.max(0.12, 0.45 - (airHeight / 110));
        const shadowMult = (this.type === 'mutant' || this.type === 'bloater' ? 1.3 : (this.scale / 0.5)) * Math.max(0.55, 1 - (airHeight / 95));

        const shadowSprite = (typeof window !== 'undefined' && window.PerfUtils && typeof window.PerfUtils.getShadowSprite === 'function')
            ? window.PerfUtils.getShadowSprite() : null;
        if (shadowSprite) {
            const prevA = ctx.globalAlpha;
            ctx.globalAlpha = prevA * Math.min(1, shadowFade * 1.9);
            ctx.drawImage(shadowSprite, this.x - 19 * shadowMult, this.y - 4.5 * shadowMult, 38 * shadowMult, 12 * shadowMult);
            ctx.globalAlpha = prevA;
        } else {
            ctx.fillStyle = `rgba(0, 0, 0, ${shadowFade})`;
            ctx.beginPath();
            ctx.ellipse(this.x, this.y + 2, 16 * shadowMult, 5 * shadowMult, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        // Select sprite sheet & offset via O(1) metadata map
        const meta = ZOMBIE_META_MAP[this.type];
        const sheet = (meta && assets && assets[meta.sheet]) ? assets[meta.sheet] : assets.zombieSheet;
        const yOffset = meta ? meta.yOffset : 12;

        // Draw Sprite
        sheet.drawFrame(
            ctx,
            this.frame,
            this.x,
            currentY - yOffset,
            this.scale,
            this.side === 'opponent' ? false : true, // Face right towards opponent, or left towards hero
            this.flashTime > 0
        );

        // Health bar & Badge/Name Tag
        if (this.isBoss && this.x <= ctx.canvas.width - 5) {
            ctx.beginPath();
            ctx.ellipse(this.x, currentY + 4, 30, 9, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 68, 0, 0.4)';
            ctx.fill();
        }

        const isSpecial = this.type !== 'normal' || this.isBoss;
        if (this.x <= ctx.canvas.width - 5 && (this.hp < this.maxHp || isSpecial)) {
            const isHeavy = this.type === 'mutant' || this.type === 'bloater' || this.type === 'kratos';
            const bw = this.isBoss ? 48 : (isHeavy ? 34 : (24 * (this.scale / 0.5)));
            const bh = this.isBoss ? 5 : (isHeavy ? 4 : 3.5);
            const bx = this.x - bw / 2;
            const by = currentY - (this.isBoss ? 60 : (isHeavy ? 52 : (42 * (this.scale / 0.5))));

            ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
            if (this.isBoss) {
                ctx.strokeStyle = '#ffd700';
                ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
            }

            ctx.fillStyle = (meta && meta.bar) ? meta.bar : '#00ff66';
            ctx.fillRect(bx, by, Math.max(0, bw * (this.hp / this.maxHp)), bh);

            const zName = this.name || this.tr('zombieFallback', "ZUMBI").toUpperCase();
            const zCol = (meta && meta.name) ? meta.name : '#ffffff';
            const pu = typeof window !== 'undefined' ? window.PerfUtils : null;
            const badge = pu && pu.getTextBadge(`zname_${zName}_${zCol}`, zName, "bold 8px 'Segoe UI', sans-serif", zCol);
            if (badge) {
                ctx.drawImage(badge.canvas, Math.round(this.x - badge.halfW), Math.round(by - 4 - badge.halfH));
            } else {
                ctx.font = "bold 8px 'Segoe UI', sans-serif";
                ctx.fillStyle = zCol;
                ctx.textAlign = 'center';
                ctx.fillText(zName, this.x, by - 2);
            }
        }
    }

    applyStun(durationSec) {
        this.stunTimer = Math.max(this.stunTimer, durationSec);
    }

    applySlow(factor, durationSec) {
        this.slowFactor = factor;
        this.slowTimer = Math.max(this.slowTimer, durationSec);
    }

    applyBurn(dps, durationSec) {
        if (this.isBurnImmune || this.type === 'firefighter') return;
        this.burnDps = dps;
        this.burnTimer = Math.max(this.burnTimer, durationSec);
    }

    isStunned() {
        return this.stunTimer > 0;
    }

    isSlowed() {
        return this.slowTimer > 0;
    }

    getGoldDrop(heroGoldMult = 1.0, talentBonus = 0) {
        const baseMap = {
            kratos: 18,
            bloater: 16,
            mutant: 14,
            batman: 12,
            firefighter: 12,
            builder: 11,
            soldier: 10,
            politician: 10,
            gladiator: 9,
            sheriff: 9,
            hazmat: 8,
            scientist: 7,
            spore: 7,
            clown: 6,
            runner: 5,
            normal: 4
        };
        const baseGold = baseMap[this.type] || 5;
        const levelMult = 1 + 0.075 * (this.level - 1);
        const bossMult = this.isBoss ? 3.0 : 1.0;
        const earned = Math.round((baseGold * levelMult * bossMult + talentBonus) * heroGoldMult);
        return Math.max(1, earned);
    }
}

window.ZombieEntity = ZombieEntity;
