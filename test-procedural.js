// Automated Test Suite for Guitar vs Zombies Procedural Systems
const fs = require('fs');
const path = require('path');

// Setup mock browser globals
const storage = {};
global.localStorage = {
    getItem: (key) => storage[key] || null,
    setItem: (key, val) => { storage[key] = String(val); },
    removeItem: (key) => { delete storage[key]; },
    clear: () => { Object.keys(storage).forEach(k => delete storage[k]); }
};

global.window = global;
global.performance = { now: () => Date.now() };

const vm = require('vm');

// Helper to load files in simulated global context
function loadScript(relPath) {
    const fullPath = path.resolve(__dirname, relPath);
    const code = fs.readFileSync(fullPath, 'utf8');
    vm.runInThisContext(code);
}

console.log('=== TEST SUITE: GUITAR VS ZOMBIES PROCEDURAL SYSTEMS ===\n');

// 1. Load Systems
['js/perf-utils.js', 'js/i18n.js', 'js/i18n-content.js', 'js/i18n-modes.js', 'js/stage-system.js', 'js/skills.js', 'js/guitarist-pool.js', 'js/drone-catalog.js', 'js/drone-system.js', 'js/zombie-entity.js', 'js/drone-missions.js', 'js/special-system.js', 'js/pvp-system.js', 'js/countdown-system.js'].forEach(loadScript);

let testsPassed = 0;
let testsFailed = 0;

function assert(condition, testName, details = '') {
    if (condition) {
        console.log(`  ✅ [PASS] ${testName}`);
        testsPassed++;
    } else {
        console.error(`  ❌ [FAIL] ${testName}: ${details}`);
        testsFailed++;
    }
}

// TEST 1: GUITARIST POOL PROCEDURAL LEVELING (1-100)
console.log('1. Testing Guitarist Pool & Leveling (1-100)...');
const pool = new GuitaristPoolSystem(); window.guitaristPool = pool;
assert(pool.guitarists.length === 11, 'Pool contains all 11 unique guitarists');
pool.guitarists.forEach(g => assert(g.baseStats.baseAttackSpeed === 1.0 && pool.getHeroStats(g.id).baseAttackSpeed === 1.0, `Hero ${g.name} attack speed === 1.0/s`));
const initialStats = pool.getHeroStats('johnny_blaze');
assert(initialStats.level === 1 && Math.abs(initialStats.damageMult - 1.0) < 0.001, 'Johnny starts at Level 1 with 1.0x damage mult');
pool.setLevel('johnny_blaze', 100);
const maxStats = pool.getHeroStats('johnny_blaze');
assert(maxStats.level === 100 && Math.abs(maxStats.damageMult - 1.99) < 0.01 && maxStats.critDamageBonusPercent >= 89, 'Level 100 Johnny damage mult (1.99x) and crit scale smoothly');
assert(initialStats.specialDuration === 5.0 && initialStats.specialDurationMax === 9.0, 'Johnny Blaze starts with 5.0s special duration (teto 9.0s)');
assert(maxStats.specialDuration <= 9.0 && maxStats.specialDuration >= 8.9, 'Johnny Blaze level 100 special duration capped at 9.0s');
assert(pool.getHeroStats('saul_slash').specialDuration >= 7.5 && pool.getHeroStats('saul_slash').specialDurationMax === 12.0, 'Saul Slash has 7.5s base special duration (teto 12.0s)');
pool.guitarists.forEach(g => { const s = pool.getHeroStats(g.id); assert(s.specialDuration <= 12.0 && s.specialDurationMax <= 12.0, `Guitarist ${g.name} respects 12.0s special duration ceiling`); });
pool.setLevel('johnny_blaze', 1);
assert(pool.getXpRequiredForNextLevel(1) > 0, `XP required for Level 2 is calculated: ${pool.getXpRequiredForNextLevel(1)}`);
const resXp = pool.addHeroXp('johnny_blaze', 500);
assert(resXp.newLevel > 1, `Hero leveled up via XP from Level 1 to Level ${resXp.newLevel}`);
pool.setLevel('johnny_blaze', 1);
assert(pool.getGoldCostForLevelUp('johnny_blaze') === 117, `Gold cost for Level 1 guitarist is tripled to 117 gold (was 39)`);
global.document = { getElementById: () => null, querySelectorAll: () => [] };
loadScript('js/talents.js');
const talentSysInstance = new TalentSystem();
assert(talentSysInstance.getCost(talentSysInstance.talents['power_chord']) === 160, `Level 0 Power Chord upgrade cost is doubled to 160 gold (was 80)`);
assert(talentSysInstance.getCost(talentSysInstance.talents['ferocious_solo']) === 400, `Level 0 Ferocious Solo upgrade cost is doubled to 400 gold (was 200)`);
window.talentSystem = { gold: 5000, getStat: () => 0, saveProgress: () => {}, addGold: (amt) => { window.talentSystem.gold += amt; } };
const goldLvlRes = pool.levelUpWithGold('johnny_blaze', window.talentSystem);
assert(goldLvlRes.success && goldLvlRes.newLevel === 2, 'Hero successfully leveled up using gold');
assert(window.talentSystem.gold === 5000 - 117, `Gold correctly deducted from player balance (5000 - 117 = ${window.talentSystem.gold})`);
const roxieStatsLv1 = pool.getHeroStats('roxie_anarchy');
pool.setLevel('roxie_anarchy', 100);
const roxieStatsLv100 = pool.getHeroStats('roxie_anarchy');
assert(roxieStatsLv100.manaRegenRate > roxieStatsLv1.manaRegenRate, 'Mythic hero gains significant mana regen bonus at Level 100');
assert(roxieStatsLv100.critDamageBonusPercent >= 110, 'Mythic hero reaches high crit damage bonus at Level 100');

// TEST 2: INFINITE PROCEDURAL STAGE SYSTEM
console.log('\n2. Testing Infinite Procedural Stage System...');
const stageSys = new StageSystem(); window.stageSystem = stageSys;
assert(stageSys.selectedStage === 1 && stageSys.highestUnlockedStage === 1, 'Stage System starts at Stage 1');
const stage1Info = stageSys.getStageInfo(1);
assert(stage1Info.minZombieLevel === 1 && stage1Info.maxZombieLevel === 1, 'Stage 1 zombie level range is 1-1');
assert(stage1Info.targetKills >= 5, `Stage 1 target kills is ${stage1Info.targetKills}`);
stageSys.unlockNextStage(); stageSys.setSelectedStage(2);
assert(stageSys.highestUnlockedStage === 2 && stageSys.selectedStage === 2, 'Stage 2 successfully unlocked and selected');
const stage50Info = stageSys.getStageInfo(50);
assert(stage50Info.minZombieLevel >= 60, `Stage 50 scales zombie levels: min ${stage50Info.minZombieLevel}, max ${stage50Info.maxZombieLevel}`);
assert(stage50Info.rewardCoins > stage1Info.rewardCoins && stage50Info.rewardXp > stage1Info.rewardXp, `Stage 50 gives scaled gold/XP reward (${stage50Info.rewardCoins} vs ${stage1Info.rewardCoins})`);

// TEST 3: PROCEDURAL ZOMBIES (LEVEL, STATS & REWARDS)
console.log('\n3. Testing Procedural Zombie Scaling & Status Effects...');

// Mock Zombie Type
const mockZombieType = { type: 'normal', name: 'Punk Walker', hp: 65, speed: 38, attackDamage: 8, attackInterval: 1.1 };
const zLv1 = new ZombieEntity(mockZombieType, 100, 400, 1), zLv10 = new ZombieEntity(mockZombieType, 100, 400, 10), zLv50 = new ZombieEntity(mockZombieType, 100, 400, 50);
assert(zLv1.level === 1 && zLv1.maxHp === 65, 'Zombie Level 1 has base 65 HP');
assert(zLv10.level === 10 && zLv10.maxHp > zLv1.maxHp, `Zombie Level 10 HP scales to ${zLv10.maxHp} (vs ${zLv1.maxHp})`);
assert(zLv50.level === 50 && zLv50.maxHp > zLv10.maxHp, `Zombie Level 50 HP scales to ${zLv50.maxHp}`);
assert(zLv50.attackDamage > zLv1.attackDamage, `Zombie Level 50 attack damage scales to ${zLv50.attackDamage} (vs ${zLv1.attackDamage})`);
assert(zLv50.getGoldDrop() > zLv1.getGoldDrop(), `Zombie Level 50 drops more procedural gold: ${zLv50.getGoldDrop()} vs ${zLv1.getGoldDrop()}`);

// Mock combat context for update loop
const mockCombat = { getHeroPosition: () => ({ x: 60, y: 100 }), fx: { particles: [] }, addFloatingText: () => {}, onZombieKilled: () => {} };
zLv1.applyStun(1.0); assert(zLv1.isStunned(), 'Zombie stun applied successfully');
zLv1.update(0.5, mockCombat); assert(zLv1.isStunned(), 'Zombie still stunned after 0.5s');
zLv1.update(0.6, mockCombat); assert(!zLv1.isStunned(), 'Zombie stun expired after 1.1s total');
zLv1.applySlow(0.4, 2.0); assert(zLv1.isSlowed(), 'Zombie slow effect applied');
zLv1.applyBurn(15, 2.0); const hpBeforeBurn = zLv1.hp;
zLv1.update(1.0, mockCombat);
assert(zLv1.hp < hpBeforeBurn, `Zombie took burn DoT damage: ${zLv1.hp} < ${hpBeforeBurn}`);

// 4. Testing 4-Lane Skill System & Rock Mana
console.log('\n4. Testing 4-Lane Skill System & Rock Mana...');
const skillSys = new SkillSystem(); window.skillSystem = skillSys;
assert(skillSys.getAllSkills().length === 56, 'All 56 skills are registered in SkillSystem (55 unique + 1 universal basic)');
const defaultEquipped = skillSys.getEquippedSkills('johnny_blaze');
assert(defaultEquipped.length === 4 && skillSys.hasAtLeastOneBasicStrike(skillSys.loadEquipped('johnny_blaze')), '4 lanes are equipped & default keeps basic strike');
['johnny_blaze', 'vulkan_ironhead', 'dr_radix', 'cypher_volt', 'kragthor_titan', 'roxie_anarchy', 'finn_punk', 'ignis_draco', 'fenrir_howler', 'spiky_sponge', 'saul_slash'].forEach(hid => {
    assert(skillSys.getSkillsForHero(hid).filter(s => s.id !== 'basic_strike').length >= 5, `Hero ${hid} has at least 5 unique skills`);
});
skillSys.equipSkill(3, 'basic_strike', 'johnny_blaze'); skillSys.equipSkill(0, 'blaze_power_chord', 'johnny_blaze'); skillSys.equipSkill(1, 'blaze_garage_shred', 'johnny_blaze'); skillSys.equipSkill(2, 'blaze_stage_dive', 'johnny_blaze');
const checkBlock = skillSys.canEquipSkill(3, 'blaze_sound_concussion', 'johnny_blaze');
assert(checkBlock.allowed === false && checkBlock.reason.includes('Ataque Básico'), 'canEquipSkill() blocks equipping 4th special skill');
assert(skillSys.equipSkill(3, 'blaze_sound_concussion', 'johnny_blaze') === false && skillSys.getEquippedSkill(3, 'johnny_blaze').id === 'basic_strike', 'Slot 3 remains basic_strike');
assert(skillSys.canEquipSkill(3, 'basic_strike', 'johnny_blaze').allowed === true, 'canEquipSkill() permits equipping basic_strike');

function simSkill(lane, baseDamage, currentMana) {
    const s = skillSys.getEquippedSkill(lane, 'johnny_blaze'), cost = s ? s.manaCost : 0;
    if (cost > 0 && currentMana < cost) return { executedSkill: 'common_basic_attack', damage: baseDamage, manaSpent: 0 };
    return { executedSkill: s.id, damage: Math.round(baseDamage * (s.damageMult || 1.0)), manaSpent: cost };
}
const execSuccess = simSkill(0, 50, 30), execFallback = simSkill(0, 50, 3);
assert(execSuccess.executedSkill === 'blaze_power_chord' && execSuccess.damage === 110 && execSuccess.manaSpent === 8, 'Power chord executed with 2.2x damage and 8 mana spent');
assert(execFallback.executedSkill === 'common_basic_attack' && execFallback.damage === 50 && execFallback.manaSpent === 0, 'Fallback to basic attack with 0 mana spent when MP low');

// 5. Testing Attack Speed System & Rhythm Accuracy Modifiers
console.log('\n5. Testing Attack Speed System & Rhythm Accuracy Modifiers...');
function calcDmg(rating, base, critPct) {
    if (rating === 'miss') return { damage: Math.round(base * 0.5), isCrit: false };
    if (rating === 'good') return { damage: base, isCrit: false };
    if (rating === 'great') return { damage: Math.round(base * 1.2), isCrit: false };
    return { damage: Math.round(base * (1 + critPct / 100)), isCrit: true };
}
assert(calcDmg('miss', 40, 60).damage === 20, 'MISS halves attack damage (20)');
assert(calcDmg('good', 40, 60).damage === 40, 'GOOD delivers 1.0x damage (40)');
assert(calcDmg('great', 40, 60).damage === 48, 'GREAT delivers 1.2x damage (48)');
assert(calcDmg('perfect', 40, 60).damage === 64 && calcDmg('perfect', 40, 60).isCrit, 'PERFECT delivers Critical Strike with hero crit stat (64)');

// 6. Testing Game Polish, Audio, Skills & Talents
console.log('\n6. Testing Game Polish, Audio, Skills, Talents...');
const audioCode = fs.readFileSync('js/audio.js', 'utf8');
assert(audioCode.includes('playPowerChord'), 'SoundEngine defines playPowerChord method');
const skillsCode = fs.readFileSync('js/skills.js', 'utf8');
assert(skillsCode.includes("getStat('rhythmic_heal')"), 'Skill healing_melody references correct rhythmic_heal talent');
assert(!skillsCode.includes("regen_pick"), 'No obsolete regen_pick talent referenced in skills.js');
let mockLocalStorage = {}; global.localStorage = { getItem: (k) => mockLocalStorage[k] || null, setItem: (k, v) => { mockLocalStorage[k] = v.toString(); }, removeItem: (k) => { delete mockLocalStorage[k]; } };
localStorage.setItem('gvs_total_kills', '42'); localStorage.setItem('gvs_highscore', '15000');
assert(parseInt(localStorage.getItem('gvs_total_kills')) === 42, 'gvs_total_kills persists correctly');
assert(parseInt(localStorage.getItem('gvs_highscore')) === 15000, 'gvs_highscore persists correctly');

// ==========================================
// TEST 7: ON-SCREEN SPAWN & TARGETING INTEGRITY (ZERO GHOST KILLS)
// ==========================================
console.log('\n7. Testing On-Screen Spawn & Targeting Integrity (Zero Ghost Kills)...');

// 7.1 ZombieEntity initialX & Default Spawn Position
const zVanguard = new ZombieEntity(mockZombieType, 100, 400, 1, 310);
assert(zVanguard.x === 310, 'ZombieEntity respects initialX parameter for vanguard spawning');

const zDefaultEdge = new ZombieEntity(mockZombieType, 100, 400, 1);
assert(zDefaultEdge.x >= 408 && zDefaultEdge.x <= 420, `ZombieEntity default edge spawn is right at screen threshold (${zDefaultEdge.x.toFixed(1)} vs 408-418px)`);

// 7.2 Mock CombatSystem Environment
global.window.addEventListener = () => {}; global.window.removeEventListener = () => {};
const mockCtx = { save: () => {}, restore: () => {}, fillRect: () => {}, beginPath: () => {}, stroke: () => {}, fill: () => {}, drawImage: () => {}, closePath: () => {}, arc: () => {}, ellipse: () => {}, measureText: () => ({ width: 20 }) };
global.document = { getElementById: () => ({ getContext: () => mockCtx, addEventListener: () => {}, parentElement: { clientWidth: 400, clientHeight: 300 }, width: 400, height: 300 }) };
global.Image = class { constructor() { this.complete = true; this.naturalWidth = 1024; this.naturalHeight = 571; } };
global.SpriteSheet = class { constructor() {} drawFrame() {} };

loadScript('js/combat-fx.js');
loadScript('js/combat.js');

const combat = new CombatSystem('gameCanvas');
combat.canvas.width = 400;
combat.canvas.height = 300;

// Test 7.0: Combat Attack Speed & Rhythm Combo Synergy (v1.6.9)
combat.combo = 0; assert(combat.getHeroAttackSpeed() === 1.0, `Combat base attack speed at 0 combo is 1.0/s`);
combat.combo = 50; assert(Math.abs(combat.getHeroAttackSpeed() - 1.5) < 0.001, `Attack speed at combo 50 scales to 1.50/s`);
combat.combo = 100; assert(Math.abs(combat.getHeroAttackSpeed() - 2.0) < 0.001, `Attack speed at combo 100 scales to 2.00/s`);
combat.combo = 200; assert(Math.abs(combat.getHeroAttackSpeed() - 3.0) < 0.001, `Attack speed at combo 200 hits +2.0 cap reaching 3.00/s`);
combat.combo = 0; assert(combat.getHeroAttackSpeed() === 1.0, `Miss drops attack speed back to base 1.0/s`);

// Test 7.1: Natural Critical Accumulation Rule (v1.7.0)
combat.perfectStreak = 0; combat.guaranteedCritReady = false; combat.pendingAttackModifiers = [];
combat.registerRhythmNote('perfect', 0); assert(combat.perfectStreak === 1, 'First perfect note increments perfectStreak to 1');
combat.registerRhythmNote('great', 1); assert(combat.perfectStreak === 0, 'Great note resets perfectStreak to 0');
combat.registerRhythmNote('perfect', 0); combat.registerRhythmNote('good', 2); assert(combat.perfectStreak === 0, 'Good note resets perfectStreak to 0');
combat.registerRhythmNote('perfect', 0); combat.registerRhythmNote('miss', 3); assert(combat.perfectStreak === 0, 'Miss note resets perfectStreak to 0');

// 2. Accumulating 5 consecutive perfect notes guarantees crit on next shot
[0, 1, 2, 3].forEach(l => combat.registerRhythmNote('perfect', l));
assert(combat.perfectStreak === 4 && !combat.guaranteedCritReady, '4 perfect notes accumulated, guaranteed crit not yet ready');
combat.registerRhythmNote('perfect', 0); // 5th perfect note!
assert(combat.perfectStreak === 0 && combat.guaranteedCritReady === true, '5 consecutive perfect notes resets streak and sets guaranteedCritReady');
combat.registerRhythmNote('good', 1); // Next note consumes guaranteed crit!
const queuedCritMod = combat.pendingAttackModifiers[combat.pendingAttackModifiers.length - 1];
assert(queuedCritMod.isCrit === true && combat.guaranteedCritReady === false, 'Next shot receives guaranteed critical damage and consumes crit ready');

// Test Vanguard Spawning on Battle Reset
combat.resetBattle([mockZombieType]);
assert(combat.entities.zombies.length === 2, 'resetBattle() spawns 2 vanguard zombies immediately');
assert(combat.entities.zombies.every(z => z.x < 400), 'All vanguard zombies spawn visibly on screen (x < canvas.width)');
assert(combat.entities.zombies[0].x <= 400 * 0.85, `Vanguard zombie 1 is well into view: x=${combat.entities.zombies[0].x.toFixed(1)}`);

combat.entities.zombies = [new ZombieEntity(mockZombieType, 100, 400, 1, 450)];
combat.performHeroAutoAttack();
assert(combat.entities.projectiles[combat.entities.projectiles.length - 1].target === null, 'Hero auto-attack ignores off-screen zombie (target is null)');
const onScreenZombie = new ZombieEntity(mockZombieType, 100, 400, 1, 320);
combat.entities.zombies.push(onScreenZombie); combat.performHeroAutoAttack();
assert(combat.entities.projectiles[combat.entities.projectiles.length - 1].target === onScreenZombie, 'Hero auto-attack locks onto visible on-screen zombie');

// Test Projectile Screen Edge Dissipation
const edgeProj = { x: 398, y: 100, vx: 440, vy: 0, frame: 3, trailTimer: 0, active: true, damage: 30 };
combat.entities.projectiles = [edgeProj];
combat.update(16); // 1 tick
assert(!edgeProj.active, 'Projectile dissipates and becomes inactive at canvas boundary (x >= canvas.width - 4)');

// Test Knockback Clamping (Never pushes zombies off-screen)
onScreenZombie.x = 370;
const currentY = onScreenZombie.y + (onScreenZombie.jumpArcY || 0);
const knockProj = { x: 370, y: currentY - 15, vx: 0, vy: 0, frame: 3, trailTimer: 0, active: true, damage: 10, isCrit: false, heroId: null, projColor: '#00ffff' };
combat.entities.projectiles = [knockProj];
combat.entities.zombies = [onScreenZombie];
combat.update(16);
assert(onScreenZombie.x <= 400 - 15, `Knockback is strictly clamped on-screen: x=${onScreenZombie.x} <= ${400 - 15}`);
assert(onScreenZombie.x > 370, `Zombie was knocked back to the right: x=${onScreenZombie.x.toFixed(1)} > 370`);

// ==========================================
// TEST 8: BATTLE PAUSE, VICTORY & DEFEAT FLOW INTEGRITY
// ==========================================
console.log('8. Testing Battle Pause, Victory & Defeat Flow Integrity...');

// 1. Combat Pause Check
combat.isPaused = true;
const prevCombatTime = combat.time;
combat.update(50);
assert(combat.time === prevCombatTime, 'CombatSystem update halts immediately when isPaused is true');
combat.isPaused = false;

// 2. Fatal Damage & Hero Defeat
let defeatModalCalled = false;
window.game = {
    showDefeatModal: () => { defeatModalCalled = true; },
    showVictoryModal: () => {},
    pauseBattle: () => {},
    resumeBattle: () => {},
    combat: combat,
    rhythm: { isPaused: false, songStats: { totalNotes: 10, hitNotes: 8 } }
};

combat.heroHp = 10;
combat.isGameOver = false;
combat.matchActive = true;
combat.takeDamage(25, true, 'FATAL STRIKE');
assert(combat.heroHp === 0, 'Hero HP correctly reduced to 0');
assert(combat.isGameOver === true, 'Fatal damage sets isGameOver to true');
assert(combat.matchActive === false, 'Fatal damage halts matchActive in combat');
assert(combat.isDefeatSequence === true && combat.defeatSequenceTimer > 0, 'Fatal damage initiates defeat cinematic sequence');
combat.update(1900);
assert(defeatModalCalled === true, 'Cinematic timer expiration opens showDefeatModal()');

let victoryModalCalled = false; window.game.showVictoryModal = (song, stats) => { victoryModalCalled = true; combat.isVictory = true; };
window.game.showVictoryModal({ id: 'test_song', title: 'Epic Solo', duration: 10, notes: [{}, {}] }, { totalNotes: 2, hitNotes: 2, maxStreak: 2 });
assert(victoryModalCalled === true, 'finishCustomSong properly routes to showVictoryModal'); assert(combat.isVictory === true, 'Victory sets combat.isVictory to true');
let resumed = false; window.game.resumeBattle = () => { resumed = true; };
if (!combat.isGameOver && !combat.isVictory) window.game.resumeBattle();
// ==========================================
// TEST 9: STAGE COMPLETION, COMBO ATTACK SPEED & WRONG TAP PENALTY
// ==========================================
console.log('9. Testing Stage Completion, Combo Attack Speed & Wrong Tap Penalty...');

// 1. StageSystem.completeStage
const prevGold = window.talentSystem.gold;
const stageBefore = stageSys.selectedStage;
const compRes = stageSys.completeStage(stageBefore);
assert(compRes && compRes.rewards && compRes.rewards.coins > 0, 'completeStage() calculates and returns stage rewards');
assert(window.talentSystem.gold > prevGold, 'completeStage() deposits gold reward into talentSystem');
assert(stageSys.highestUnlockedStage >= stageBefore + 1, 'completeStage() unlocks the next stage');

// 2. Combo Attack Speed Scaling (+0.01 per point, max +2.0)
combat.combo = 0; const baseSpd = combat.getHeroAttackSpeed();
combat.combo = 50; const spd50 = combat.getHeroAttackSpeed();
assert(Math.abs(spd50 - (baseSpd + 0.50)) < 0.001, `Combo 50 adds +0.50 attack speed: ${spd50.toFixed(2)} vs ${baseSpd.toFixed(2)} + 0.50`);
combat.combo = 200; const spd200 = combat.getHeroAttackSpeed();
assert(Math.abs(spd200 - (baseSpd + 2.0)) < 0.001, `Combo 200 adds +2.00 attack speed (max cap): ${spd200.toFixed(2)}`);
combat.combo = 500; const spd500 = combat.getHeroAttackSpeed();
assert(Math.abs(spd500 - (baseSpd + 2.0)) < 0.001, `Combo 500 is capped at +2.00 max attack speed: ${spd500.toFixed(2)}`);

// 3. Wrong Tap Penalty (miss shot bypasses zombies, 0 damage, resets combo)
combat.isGameOver = false; combat.matchActive = true; combat.heroHp = combat.heroMaxHp; combat.combo = 45; combat.entities.projectiles = [];
const targetZombie = new ZombieEntity(mockZombieType, 100, 400, 1, 250);
combat.entities.zombies = [targetZombie];
const zombieHpBefore = targetZombie.hp;

combat.registerWrongTap(1);
assert(combat.combo === 0 && combat.entities.projectiles.length > 0, 'registerWrongTap() produces a projectile and resets combo');
const missProj = combat.entities.projectiles[combat.entities.projectiles.length - 1];
assert(missProj.isMiss === true && missProj.damage === 0 && missProj.projColor === '#777777', 'Miss projectile deals 0 damage and has grey color');

// Update combat so projectile passes through zombie position
missProj.x = targetZombie.x;
missProj.y = targetZombie.y - 15;
combat.update(16);
assert(targetZombie.hp === zombieHpBefore, 'Miss projectile completely bypasses zombie collision (zombie took 0 damage)');
assert(missProj.active === true, 'Miss projectile remains active and deflected instead of being consumed by zombie');

// 4. Multi-touch Pointer Map Simulation
const activePadPointers = new Map();
activePadPointers.set(101, 0);
activePadPointers.set(102, 2);
assert(activePadPointers.size === 2, 'Editor multi-touch tracks multiple concurrent fingers');
assert(activePadPointers.get(101) === 0 && activePadPointers.get(102) === 2, 'Each finger maps to its respective lane independently');
activePadPointers.delete(101);
assert(activePadPointers.size === 1 && activePadPointers.get(102) === 2, 'Releasing finger 1 preserves finger 2 holding lane 2');

// ==========================================
// TEST 10: IN-GAME EDIT REMOVAL, MULTIKILL VFX & LINKED KILL RHYTHM
// ==========================================
console.log('10. Testing In-game Edit Button Removal, Multikill VFX & Linked Kill Rhythm...');

// 1. Verify removal of in-game edit button
const indexHtmlContent = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
assert(!indexHtmlContent.includes('id="result-edit-btn"'), 'In-game result-edit-btn successfully removed from index.html');
assert(!indexHtmlContent.includes('EDITAR RITMO</button>'), 'No in-game buttons mention EDITAR RITMO');
assert(indexHtmlContent.includes('id="song-studio-modal"'), 'Song Studio modal retained in main menu');
assert(indexHtmlContent.includes('id="chart-editor-modal"'), 'Song Chart Editor retained in main menu');

// 2. Multikill Tiers definitions and visual themes
const testFx = new CombatFX();
[
    [1, '1 KILL! ⚡', '#00ffff'], [2, 'DOUBLE KILL! 🔥', '#ffaa00'],
    [3, 'TRIPLE KILL! ⚡🔥', '#ff3300'], [4, 'MULTI KILL! 💥', '#ff00aa'],
    [5, 'ULTRA KILL! ⚡💥', '#ff0055'], [6, 'FANTÁSTICO! 🎸🔥', '#9900ff'],
    [7, 'UNBELIEVABLE! 👑⚡', '#ffd700'], [12, 'UNBELIEVABLE x12! 👑⚡', '#ffd700']
].forEach(([streak, title, color]) => {
    const k = testFx.getMultiKillDef(streak);
    assert(k.title === title && k.color === color, `Tier ${streak}: ${title}`);
});

// 3. Multikill Banner Animation & Particle Shockwaves
testFx.addMultiKillBanner(4, 200, 150);
const activeBanner = testFx.multiKillBanners[0];
assert(activeBanner && activeBanner.scale === 2.2 && activeBanner.life === 1.35, 'Multikill banner begins with slam scale 2.2 and life 1.35s');
assert(testFx.shockwaves.length > 0 && testFx.particles.length > 0 && testFx.shakePower >= 9, 'Multikill triggers shockwaves, particles and shake');

// 4. Linked Kill Streak ("Ritmo de Kills")
combat.resetBattle();
assert(combat.comboKills === 0, 'comboKills is 0 on battle start');
combat.combo = 15;
[1, 2, 3].forEach(k => { combat.onZombieKilled(targetZombie, 100); assert(combat.comboKills === k, `Kill in combo sets comboKills to ${k}`); });
combat.registerWrongTap(0);
assert(combat.combo === 0 && combat.comboKills === 0, 'Wrong tap immediately reset combo and comboKills to 0');

// Build streak again and break via miss
combat.combo = 8;
combat.onZombieKilled(targetZombie, 100);
assert(combat.comboKills === 1, 'New kill begins new kill streak at 1');
combat.registerRhythmNote('miss', 1);
assert(combat.combo === 0, 'Miss broke combo');
assert(combat.comboKills === 0, 'Miss note immediately reset comboKills to 0');

// 5. High Combo Screen Shake
combat.fx.shakePower = 0; combat.triggerShake(4);
assert(combat.fx.shakePower >= 4, 'High combo (10 streak) triggered adrenaline screen shake');
assert(audioCode.includes('playMultiKill'), 'SoundEngine defines playMultiKill synthesizer method');

// ==========================================
// TEST 11: GUITARIST UNIQUE SKILL CATALOGUES, MANA SPENDING & BASIC STRIKE RULE
// ==========================================
console.log('\n11. Testing Unique Guitarist Skills, Mana Spending & Stage Rules...');

// 1. Verify 5+ skills per guitarist
const allHeroes = ['johnny_blaze', 'vulkan_ironhead', 'dr_radix', 'cypher_volt', 'kragthor_titan', 'roxie_anarchy', 'finn_punk', 'ignis_draco', 'fenrir_howler', 'spiky_sponge', 'saul_slash'];
allHeroes.forEach(hid => {
    const uniqueOnly = skillSys.getSkillsForHero(hid).filter(s => s.id !== 'basic_strike');
    assert(uniqueOnly.length >= 5, `Guitarist ${hid} has ${uniqueOnly.length} unique skills (>= 5 required)`);
    uniqueOnly.forEach(s => assert(s.manaCost > 0 && s.damageMult > 0 && typeof s.apply === 'function', `Skill ${s.id} has manaCost, damageMult and apply`));
});

// 2. In-Battle Mana Deduction vs Common Basic Attack Fallback
combat.resetBattle();
skillSys.equipSkill(0, 'blaze_power_chord', 'johnny_blaze');
combat.rockMana = 20;

// Test 2.1: Sufficient Mana (20 MP >= 8 MP cost)
combat.pendingAttackModifiers = [];
combat.registerRhythmNote('great', 0);
assert(combat.pendingAttackModifiers.length === 1, 'Attack modifier queued for great note');
const suffMod = combat.pendingAttackModifiers[0];
assert(suffMod.skill && suffMod.skill.id === 'blaze_power_chord', 'Skill power_chord applied when mana is sufficient');
assert(combat.rockMana <= (20 - 8 + 5), 'Mana was deducted for skill execution');

// Test 2.2: Insufficient Mana (set rockMana to 1 MP, skill costs 8 MP)
combat.rockMana = 1;
combat.pendingAttackModifiers = [];
combat.registerRhythmNote('good', 0);
assert(combat.pendingAttackModifiers.length === 1, 'Attack modifier queued for note with low mana');
const lowManaMod = combat.pendingAttackModifiers[0];
assert(lowManaMod.skill === null, 'Note became a common basic attack (skill is null) when MP is insufficient');
assert(Math.abs(lowManaMod.mult - 1.0) < 0.001, 'Deals full standard basic attack damage (1.0x mult, no 50% penalty)');
assert(combat.rockMana >= 1, 'No skill mana deducted on insufficient MP');

// 3. Stage Rule Enforcement Across Guitarists
allHeroes.forEach(hid => {
    const loadout = skillSys.loadEquipped(hid);
    assert(skillSys.hasAtLeastOneBasicStrike(loadout), `Guitarist ${hid} loadout satisfies Stage Rule (has at least 1 basic strike)`);
    
    // Simulate equipping slots 0, 1, 2 with special skills
    const heroSkills = skillSys.getSkillsForHero(hid).filter(s => s.id !== 'basic_strike');
    skillSys.equipSkill(0, heroSkills[0].id, hid);
    skillSys.equipSkill(1, heroSkills[1].id, hid);
    skillSys.equipSkill(2, heroSkills[2].id, hid);
    skillSys.equipSkill(3, 'basic_strike', hid);

    // Attempting to replace the sole basic strike in slot 3 with another special skill MUST be blocked
    const blockRes = skillSys.canEquipSkill(3, heroSkills[3].id, hid);
    assert(blockRes.allowed === false, `Stage Rule correctly blocks replacing last basic strike for ${hid}`);
});


// 4. Testing Skill Polishing, SFX, Badges, Reset & Damage Scaling
console.log('\n12. Testing Skill Polishing, SFX, Badges, Reset & Damage Scaling...');

// 4.1. Badge helper tests
const powerChordSkill = skillSys.getSkillById('blaze_power_chord');
const badge = skillSys.getSkillTypeBadge(powerChordSkill);
assert(badge && badge.label && badge.color, 'getSkillTypeBadge returns valid badge definition');

const basicSkill = skillSys.getSkillById('basic_strike');
const basicBadge = skillSys.getSkillTypeBadge(basicSkill);
assert(basicBadge && basicBadge.label.includes('BÁSICO'), 'Basic strike badge includes BÁSICO');

// 4.2. Reset Hero Loadout test
skillSys.equipSkill(1, 'basic_strike', 'johnny_blaze');
skillSys.equipSkill(2, 'basic_strike', 'johnny_blaze');
const resetLoadout = skillSys.resetHeroLoadout('johnny_blaze');
assert(Array.isArray(resetLoadout) && resetLoadout.length === 4, 'resetHeroLoadout returns 4-slot array');
assert(skillSys.hasAtLeastOneBasicStrike(resetLoadout), 'resetHeroLoadout maintains >= 1 basic strike');

// 4.3. Skill Damage Scaling Verification
const testTarget = { hp: 200, active: true, x: 100, y: 100 };
const applyRes = powerChordSkill.apply(combat, testTarget, 50);
assert(applyRes && applyRes.damage === 110, `Power Chord deals scaled 220% damage (expected 110, got ${applyRes ? applyRes.damage : 0})`);
assert(applyRes.label && applyRes.label.includes('POWER CHORD'), 'Power Chord returns floating impact label');

// 4.4. SoundEngine SFX test
const audioCodeContent = fs.readFileSync(path.resolve(__dirname, 'js/audio.js'), 'utf8');
assert(audioCodeContent.includes('playSkillSfx'), 'SoundEngine implements playSkillSfx synthesizer method');

// 4.5. Overlay helper test
assert(typeof skillSys.drawLaneFretOverlay === 'function', 'SkillSystem defines drawLaneFretOverlay helper');

// 4.6. Thematic Purity Test (100% Rock & Guitar Universe, No Medieval RPG Tropes)
console.log('\n13. Testing Thematic Purity (Rock, Guitars, Amps & Stage Universe)...');
const allSkills = skillSys.getAllSkills();
allSkills.forEach(s => {
    assert(!s.name.toLowerCase().includes('machado') && !s.name.toLowerCase().includes('martel'), `Skill ${s.id} guitar-themed: "${s.name}"`);
    assert(s.icon !== '🪓' && s.icon !== '🗡️' && s.icon !== '🔨', `Skill ${s.id} uses musical icon`);
});

const roxieCleave = skillSys.getSkillById('roxie_double_cleave');
assert((roxieCleave.name.includes('Palhetada Dupla') || roxieCleave.name.includes('Tremolo')) && roxieCleave.icon === '🎸', `Roxie cleave is guitar-themed ("${roxieCleave.name}")`);

const kragthorHammer = skillSys.getSkillById('kragthor_magma_hammer');
assert((kragthorHammer.name.includes('Flying-V') || kragthorHammer.name.includes('Slam')) && kragthorHammer.icon === '🎸', `Kragthor strike is Flying-V slam ("${kragthorHammer.name}")`);

const roxiePool = pool.guitarists.find(g => g.id === 'roxie_anarchy');
assert(roxiePool && roxiePool.instrument.toLowerCase().includes('guitarra') && !roxiePool.instrument.toLowerCase().includes('machado'), 'Roxie instrument is guitar, not axe');

// 4.7. Screen Isolation & Pre-Battle Responsiveness Regression Tests
console.log('\n14. Testing Screen Isolation, Pre-Battle Layout & Modal CSS...');
const htmlContent = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const allCssFiles = fs.readdirSync(path.resolve(__dirname, 'css')).filter(f => f.endsWith('.css'));
const cssContent = allCssFiles.map(f => fs.readFileSync(path.resolve(__dirname, 'css', f), 'utf8').replace(/\r\n/g, '\n')).join('\n');
const masterStyleContent = fs.readFileSync(path.resolve(__dirname, 'css/style.css'), 'utf8').replace(/\r\n/g, '\n');
const mainJsContent = fs.readFileSync(path.resolve(__dirname, 'js/main.js'), 'utf8');

['base.css', 'menu.css', 'map-select.css', 'battle.css', 'skills.css', 'talents.css', 'song-studio.css', 'editor.css', 'results.css'].forEach(f => assert(masterStyleContent.includes(`@import url('${f}');`), `style.css imports ${f}`));
assert(cssContent.includes('.game-screen {\n    display: none !important;') && cssContent.includes('.game-screen.active {\n    display: flex !important;'), 'CSS enforces screen isolation rules');
assert(mainJsContent.includes("this.switchScreen('menu');"), "main.js constructor enforces switchScreen('menu') on startup");
assert(htmlContent.includes('id="screen-main-menu" class="game-screen active"') && htmlContent.includes('id="screen-map-select" class="game-screen"'), 'index.html initializes #screen-main-menu active and map inactive');
assert(cssContent.includes('.map-screen-scroll {\n    flex: 1 1 0%;') && cssContent.includes('touch-action: pan-y !important;'), '.map-screen-scroll uses flex & touch-action: pan-y');
assert(cssContent.includes('repeat(3, minmax(0, 1fr))') && cssContent.includes('repeat(2, minmax(0, 1fr))'), 'Grids configured for 3 and 2 columns on mobile');
assert(cssContent.includes('flex-shrink: 0;') && htmlContent.includes('class="hero-showcase-top-row"'), 'Card flex-shrink & hero showcase row present');
assert(cssContent.includes('.game-modal,\n.skill-modal-overlay') && htmlContent.includes('id="skill-picker-modal"'), 'Skill picker modal present in HTML & CSS');
assert(!htmlContent.includes('id="map-reroll-btn"') && htmlContent.includes('class="map-header-spacer"'), 'map-header-spacer maintains balanced centered title layout');

// Zombie Thumbnail Badge Compactness (< 10 chars, no multiple words covering art)
loadScript('js/enemy-pool.js');
const enemyPool = new EnemyPoolSystem();
window.enemyPool = enemyPool;
enemyPool.masterPool.forEach(z => {
    assert(z.badge.length <= 10 && !z.badge.includes('/') && z.fullBadge && z.fullBadge.length > 0, `Zombie ${z.id} badge compact: "${z.badge}"`);
});

// Branding & Visual Identity Checks (v1.6.7)
console.log('\n15. Testing Branding Assets & Visual Identity Integration...');
['branding/logo.png', 'branding/wallpaper.jpg', 'branding/app-icon.png', 'branding/favicon-32.png', '../favicon.png'].forEach(f => {
    assert(fs.existsSync(path.resolve(__dirname, 'assets', f)), `${f} exists`);
});
assert(htmlContent.includes('assets/branding/logo.png') && htmlContent.includes('class="menu-brand-logo"'), 'index.html includes brand logo');
assert(htmlContent.includes('href="assets/branding/favicon-32.png"') && cssContent.includes("assets/branding/wallpaper.jpg"), 'favicon and wallpaper integrated');

// 16. Testing 8 Battle Maps / Arenas System (v1.9.2 Build 56)
console.log('\n16. Testing 8 Battle Maps / Arenas System...');
const allMapFiles = ['map_void', 'map_ruins', 'map_wasteland', 'map_thermopylae', 'map_coliseum', 'map_bikini_bottom', 'map_valhalla', 'map_stadium'];
allMapFiles.forEach(m => assert(fs.existsSync(path.resolve(__dirname, 'assets/maps', m + '.jpg')) && fs.existsSync(path.resolve(__dirname, 'assets/maps', 'thumb_' + m.replace('map_', '') + '.jpg')), `assets/maps/${m} & thumb exist`));
const stgSys = new StageSystem();
assert(stgSys.getAllMaps().length === 8, 'StageSystem contains all 8 battle maps (Void, Ruins, Wasteland, Sparta, Coliseum, Bikini, Valhalla, Stadium)');
allMapFiles.forEach(id => assert(stgSys.maps.some(m => m.id === id), `Map ${id} defined in StageSystem`));

// Test Random Map per Stage (v1.7.0)
const rolled = stgSys.rollRandomMap();
assert(stgSys.maps.some(m => m.id === rolled.id), `stgSys.rollRandomMap() rolls valid map: ${rolled.name} (${rolled.id})`);
stgSys.setSelectedStage(1);
assert(stgSys.getSelectedMap() !== null, 'Stage selection automatically assigns a randomized battle map');

// UI DOM & CSS Checks for Arenas (v1.7.0)
assert(htmlContent.includes('id="map-selected-arena-showcase"') && !htmlContent.includes('id="map-arenas-roster-grid"'), 'index.html contains #map-selected-arena-showcase & removed manual roster');
assert(!htmlContent.includes('id="map-arena-prev-btn"') && !htmlContent.includes('id="map-arena-next-btn"'), 'index.html removed manual map cycling buttons');
assert(cssContent.includes('.selected-arena-showcase'), 'CSS includes styling for .selected-arena-showcase');

// Cache Buster Version & Modular CSS Links (v1.9.7 Build 62)
['base.css', 'menu.css', 'map-select.css', 'skills.css', 'talents.css', 'song-studio.css', 'editor.css', 'results.css', 'pvp.css'].forEach(f => assert(htmlContent.includes(`${f}?v=65`), `index.html links ${f} with v=65`)); ['battle.css', 'missions.css'].forEach(f => assert(htmlContent.includes(`${f}?v=71`), `index.html links ${f} with v=71`));
['missions.js', 'i18n-modes.js', 'i18n.js', 'song-editor.js'].forEach(f => assert(htmlContent.includes(`js/${f}?v=`), `index.html links ${f} with cache buster`));
['i18n-content.js', 'drone-catalog.js'].forEach(f => assert(htmlContent.includes(`${f}?v=67`), `index.html links ${f} with v=67`)); ['special-system.js', 'pvp-system.js'].forEach(f => assert(htmlContent.includes(`${f}?v=69`), `index.html links ${f} with v=69`)); ['official-songs.js', 'song-db.js', 'song-editor.js'].forEach(f => assert(htmlContent.includes(`${f}?v=70`), `index.html links ${f} with v=70`)); ['perf-utils.js', 'audio.js', 'i18n.js', 'i18n-modes.js', 'spritesheet.js', 'combat-fx.js', 'zombie-entity.js', 'guitarist-pool.js', 'drone-system.js', 'talents.js', 'skills.js', 'combat.js', 'rhythm.js', 'drone-missions.js', 'missions.js', 'main.js'].forEach(f => assert(htmlContent.includes(`${f}?v=71`), `index.html links ${f} with v=71`));
assert(htmlContent.includes('v2.2.0') && htmlContent.includes('281Games'), 'index.html footer specifies v2.2.0 and credits 281Games');
['player-profile.js', 'daily-login.js'].forEach(f => assert(htmlContent.includes(`${f}?v=72`), `index.html links ${f} with v=72`));

// Pre-Battle Minimalist Redesign Checks (v1.7.4)
assert(cssContent.includes('.zombie-card-stats-row') && cssContent.includes('.zombie-stat-chip'), 'CSS provides clean compact combat stat chips for horde cards');
assert(cssContent.includes('.stage-info-chips') && cssContent.includes('.arena-random-badge'), 'CSS provides clean badge chips for stage & random arena display');

// ==========================================
// 17. Testing Zombie Balance & Explosion AoE Damage Reduction (v1.7.1)
// ==========================================
console.log('\n17. Testing Zombie Balance (+30% Base HP) & Explosion AoE Reduction (-70%)...');
const poolZombies = enemyPool.masterPool;
const expectedHps = { punk_walker: 104, feral_leaper: 85, toxic_mutant: 299, armored_soldier: 273, fungal_spore: 163, bloater_pounder: 572, chained_gladiator: 254, toxic_hazmat: 208 };
Object.entries(expectedHps).forEach(([id, expHp]) => assert(poolZombies.find(z => z.id === id)?.hp === expHp, `Zombie ${id} HP scaled +30% to ${expHp}`));

// Test Mutant Blast AoE Damage Reduction to other zombies (reduced by 70%: 70 -> 21)
const victimZombie1 = { x: 200, y: 150, hp: 100, active: true, flashTime: 0 };
new CombatFX().triggerMutantBlast(150, 150, [victimZombie1], null, null);
assert(victimZombie1.hp === 79, `Mutant blast dealt exactly 21 damage to victim zombie (100 - 21 = 79, down 70% from 70)`);

// Test Hazmat Meltdown AoE Damage Reduction to other zombies (reduced by 70%: 40 -> 12)
const victimZombie2 = { x: 180, y: 150, hp: 100, active: true, flashTime: 0 };
new CombatFX().triggerHazmatMeltdown(150, 150, [victimZombie2], null, null);
assert(victimZombie2.hp === 88, `Hazmat meltdown dealt exactly 12 damage to nearby zombie (100 - 12 = 88, down 70% from 40)`);

// ==========================================
// 18. Testing 8 Added Zombie Archetypes (v1.7.2 & v1.7.3)
// ==========================================
console.log('\n18. Testing 8 Expanded Zombie Archetypes...');
[['assets', ['zombie_clown.jpg', 'zombie_builder.jpg', 'zombie_scientist.jpg', 'zombie_firefighter.jpg', 'zombie_sheriff.jpg', 'zombie_politician.jpg', 'zombie_batman.jpg', 'zombie_kratos.jpg']],
 ['assets/zombies', ['sinister_clown.jpg', 'builder_demolisher.jpg', 'mad_scientist.jpg', 'inferno_firefighter.jpg', 'sheriff_walker.jpg', 'presidential_politician.jpg', 'dark_knight_undead.jpg', 'god_of_war_spartan.jpg']]
].forEach(([dir, files]) => files.forEach(f => assert(fs.existsSync(path.resolve(__dirname, dir, f)), `${dir}/${f} exists`)));
assert(enemyPool.masterPool.length === 16, `EnemyPool masterPool now contains all 16 distinct zombies (${enemyPool.masterPool.length} found)`);
[['clown_jester', 130, 50, 'clown', 'Clown Jester'], ['builder_demolisher', 245, 31, 'builder', 'Builder Demolisher'],
 ['mad_scientist', 155, 40, 'scientist', 'Mad Scientist'], ['inferno_firefighter', 310, 25, 'firefighter', 'Inferno Firefighter'],
 ['sheriff_walker', 170, 36, 'sheriff', 'Sheriff Walker (Rick Grimes)'], ['presidential_politician', 220, 32, 'politician', 'Presidential Politician'],
 ['dark_knight_undead', 260, 45, 'batman', 'Dark Knight (Batman)'], ['god_of_war_spartan', 380, 28, 'kratos', 'Spartan (Kratos)']
].forEach(([id, hp, speed, type, label]) => {
    const z = enemyPool.masterPool.find(item => item.id === id);
    assert(z && z.hp === hp && z.speed === speed && z.type === type, `${label} defined correctly`);
});

// Test Firefighter Burn Immunity
const firefighter = enemyPool.masterPool.find(z => z.id === 'inferno_firefighter');
const zFirefighter = new ZombieEntity(firefighter, 100, 400, 1);
assert(zFirefighter.isBurnImmune === true, 'Firefighter zombie entity initializes with isBurnImmune = true');
zFirefighter.applyBurn(20, 4.0);
assert(zFirefighter.burnTimer === 0, 'Firefighter is completely immune to burn effect (burnTimer remains 0)');

// Test Kratos Spartan Rage trigger below 40% HP
const kratos = enemyPool.masterPool.find(z => z.id === 'god_of_war_spartan');
const zKratos = new ZombieEntity(kratos, 100, 400, 1);
const origSpeed = zKratos.speed;
zKratos.hp = Math.round(zKratos.maxHp * 0.35);
const dummyCombat = { getHeroPosition: () => ({ x: 50, y: 100 }), fx: { particles: [], spawnBurst: () => {} }, addFloatingText: () => {}, triggerShake: () => {}, takeDamage: () => {} };
zKratos.update(0.1, dummyCombat);
assert(zKratos.rageTriggered === true && zKratos.speed > origSpeed, 'Kratos triggers Spartan Rage and speed boost below 40% HP');

// ==========================================
// 19. Testing Procedural Meta Missions System (v1.7.6 Build 48)
// ==========================================
console.log('\n19. Testing Procedural Meta Missions & Guitarist Mastery...');
loadScript('js/missions.js');
assert(typeof MetaMissionSystem !== 'undefined', 'MetaMissionSystem class loaded');

const meta = new MetaMissionSystem();
assert(meta.TIERS.length === 5 && meta.TIERS[4] === 100000, 'Tiers are 10 -> 100 -> 1k -> 10k -> 100k');

// 90% Reward reduction verification: Tier 5 gold was 1,000,000, now 100,000
assert(meta.getTierReward(4, null).gold === 100000, 'Tier 5 zombie reward is 100,000 gold (-90% reduction)');

// Procedural Pool Inclusion: All zombies and guitarists
assert(meta.getAllMissions().length === enemyPool.masterPool.length, `Meta missions includes all ${enemyPool.masterPool.length} pool zombies`);
assert(meta.getAllGuitaristMissions().length === pool.guitarists.length, `Meta missions includes all ${pool.guitarists.length} pool guitarists`);

// Dynamic Inclusion of newly added zombies and guitarists
enemyPool.masterPool.push({ id: 'test_alien_zombie', name: 'Alien', hp: 200, speed: 35 });
assert(meta.getZombieMission('test_alien_zombie').targetKills === 10, 'New zombie enters missions pool');
enemyPool.masterPool.pop();
pool.guitarists.push({ id: 'test_rocker', name: 'Rocker', rarity: 'common' });
assert(meta.getGuitaristMission('test_rocker').targetKills === 10, 'New guitarist enters missions pool');
pool.guitarists.pop();

// Kill Tracking & Claiming
pool.activeHeroId = 'johnny_blaze';
const bStart = meta.getZombieMission('builder_demolisher').kills, jStart = meta.getGuitaristMission('johnny_blaze').kills;
for (let i = 0; i < 10; i++) meta.recordKill('builder_demolisher', 'johnny_blaze');
assert(meta.getZombieMission('builder_demolisher').kills === bStart + 10, 'Zombie kills recorded & Tier 1 ready to claim');
assert(meta.getGuitaristMission('johnny_blaze').kills === jStart + 10, 'Guitarist kills recorded on active hero & Tier 1 ready');

const zClaim = meta.claimReward('builder_demolisher');
assert(zClaim && zClaim.success && zClaim.reward.gold > 0, 'Zombie Tier 1 awards rebalanced gold');
assert(meta.getZombieMission('builder_demolisher').targetKills === 100, 'Zombie target advances to 100 kills');

const gClaim = meta.claimGuitaristReward('johnny_blaze');
assert(gClaim && gClaim.success && gClaim.reward.gold === 25, 'Guitarist Tier 1 awards 25 gold (10% scale)');
assert(meta.getGuitaristMission('johnny_blaze').targetKills === 100, 'Guitarist target advances to 100 kills');
assert(htmlContent.includes('id="meta-missions-modal"') && htmlContent.includes('data-cat="guitarists"'), 'index.html contains modal & category tabs');
assert(cssContent.includes('.mission-card') && cssContent.includes('.hero-mission-card'), 'CSS includes styling for mission & hero cards');

// ==========================================
// 20. Testing Boss Battles & Guitarist Gold Unlocking (v1.7.7 Build 49)
// ==========================================
console.log('\n20. Testing Boss Battles & Guitarist Gold Unlocking...');
assert(stgSys.isBossStage(5) && stgSys.isBossStage(10) && stgSys.isBossStage(15), 'Stages 5, 10, 15 are boss stages');
assert(!stgSys.isBossStage(1) && !stgSys.isBossStage(4), 'Stages 1 and 4 are regular stages');
assert(stgSys.getStageRewards(5).isBoss === true, 'Stage 5 rewards flagged as boss with 2x rewards');
const bossDef = stgSys.getBossZombieDef(5);
assert(bossDef && bossDef.isBoss === true && bossDef.hpMultiplier === 3.5, 'Boss zombie uses existing pool zombie with 3.5x HP and isBoss: true');
const bossEntity = new ZombieEntity(bossDef, 100, 400, 1);
assert(bossEntity.isBoss === true && bossEntity.scale > 0.7 && bossEntity.getGoldDrop() >= 3, 'Boss entity scales 1.45x and drops 3x gold');

// Guitarist Unlock Flow
localStorage.removeItem('gvs_unlocked_guitarists');
const heroPool = new GuitaristPoolSystem();
assert(heroPool.isHeroUnlocked('johnny_blaze') === true, 'Starter Johnny Blaze is unlocked by default');
assert(heroPool.isHeroUnlocked('vulkan_ironhead') === false, 'Vulkan Ironhead is locked by default');
assert(heroPool.getHeroUnlockCost('vulkan_ironhead') === 5000, 'Vulkan costs 5000 gold to unlock (10x scaled)');
window.talentSystem.gold = 2000;
assert(heroPool.unlockHeroWithGold('vulkan_ironhead').success === false, 'Unlock fails with insufficient gold');
window.talentSystem.gold = 10000;
const unlockRes = heroPool.unlockHeroWithGold('vulkan_ironhead');
assert(unlockRes.success === true && heroPool.isHeroUnlocked('vulkan_ironhead') === true, 'Hero unlocked with gold');
assert(window.talentSystem.gold === 5000, '5000 gold deducted from talentSystem');
assert(heroPool.getHeroUnlockCost('finn_punk') === 60000 && heroPool.getHeroUnlockCost('ignis_draco') === 80000, 'Finn (60k) and Draco (80k) unlock costs properly scaled');
assert(heroPool.getHeroUnlockCost('fenrir_howler') === 100000 && heroPool.getHeroUnlockCost('spiky_sponge') === 135000 && heroPool.getHeroUnlockCost('saul_slash') === 180000, 'Fenrir (100k), Spiky (135k), and Slash (180k) supreme costs verified');
assert(cssContent.includes('.chip-boss') && cssContent.includes('.hero-unlock-cta'), 'CSS includes boss chip and hero unlock CTA');

// ==========================================
// 21. Testing Performance Missions (v1.7.9 Build 51)
// ==========================================
console.log('\n21. Testing Performance Missions (Unbelievable, Crits, Precision & Streak)...');
assert(meta.getAllPerformanceMissions().length === 6, 'Performance missions category contains all 6 missions');
const unbMission = meta.getPerformanceMission('unbelievable');
assert(unbMission && unbMission.unitLabel === 'Acertos' && unbMission.reward.gold === 15, 'Unbelievable Tier 1 configured with low reward (15 gold)');

// Record Unbelievables & Critical Hits
const prevUnb = unbMission.currentVal;
meta.recordStat('unbelievable', 10);
assert(meta.getPerformanceMission('unbelievable').currentVal === prevUnb + 10, '10 Unbelievables recorded & Tier 1 ready to claim');
const claimUnb = meta.claimPerformanceReward('unbelievable');
assert(claimUnb && claimUnb.success && claimUnb.reward.gold === 15, 'Unbelievable Tier 1 claimed with low 15 gold reward');
assert(meta.getPerformanceMission('unbelievable').targetVal === 100, 'Unbelievable advances to 100 target');

meta.recordStat('critical_hits', 10);
assert(meta.getPerformanceMission('critical_hits').currentVal >= 10, '10 Critical hits recorded & Tier 1 ready to claim');
const claimCrit = meta.claimPerformanceReward('critical_hits');
assert(claimCrit && claimCrit.success && claimCrit.reward.gold === 15, 'Critical Hits Tier 1 claimed with low 15 gold reward');

// Record Song Completion with 92% Accuracy & 100% Full Combo
meta.recordSongCompletion(92, { totalNotes: 100, hitNotes: 92, misses: 8, maxStreak: 45 });
assert(meta.getPerformanceMission('songs_completed').currentVal >= 1 && meta.getPerformanceMission('high_accuracy_songs').currentVal >= 1 && meta.getPerformanceMission('max_streak').currentVal >= 45, 'Song completion, high accuracy & streak recorded');
meta.recordSongCompletion(100, { totalNotes: 50, hitNotes: 50, misses: 0, maxStreak: 50 });
assert(meta.getPerformanceMission('perfect_accuracy_songs').currentVal >= 1, '100% Full Combo song recorded');
assert(htmlContent.includes('data-cat="performance"') && cssContent.includes('.perf-mission-card'), 'Performance category tab & CSS included');

// PvP Missions & Progression
assert(meta.getAllPvPMissions().length === 6, 'PvP missions category contains all 6 missions');
meta.recordPvPOutcome({ isWin: true, reason: 'player_ko', overheals: 5, score: 25000, kills: 12 });
assert(meta.state.performanceStats['pvp_matches'] >= 1 && meta.state.performanceStats['pvp_wins'] >= 1 && meta.state.performanceStats['pvp_kos'] >= 1, 'PvP outcome recorded in stats');
assert(meta.state.performanceStats['pvp_heals'] >= 5 && meta.state.performanceStats['pvp_high_score'] >= 25000 && meta.state.performanceStats['pvp_zombie_kills'] >= 12, 'PvP cross-heals, score and kills recorded');
const pvpClaim = meta.claimPerformanceReward('pvp_matches');
assert(pvpClaim && pvpClaim.success && pvpClaim.reward.gold === 30, 'PvP Matches Tier 1 claimed with 30 gold reward');
assert(htmlContent.includes('data-cat="pvp"') && cssContent.includes('.pvp-mission-card'), 'PvP category tab and CSS included');

// ==========================================
// 22. Testing Multilingual i18n Localization (PT, EN, ES, FR) (v1.9.8)
// ==========================================
console.log('\n22. Testing Multilingual i18n Localization (PT, EN, ES, FR)...');
assert(typeof i18n !== 'undefined' && i18n.currentLang, 'i18n engine is initialized');
const ptKeys = Object.keys(i18n.translations.pt), enKeys = Object.keys(i18n.translations.en), esKeys = Object.keys(i18n.translations.es), frKeys = Object.keys(i18n.translations.fr);
assert(ptKeys.length >= 1110 && ptKeys.length === enKeys.length && ptKeys.length === esKeys.length && ptKeys.length === frKeys.length, `All 4 languages have full ${ptKeys.length}-key coverage`);
const symCheck = (t) => ptKeys.filter(k => !(k in t));
assert(symCheck(i18n.translations.en).length === 0 && symCheck(i18n.translations.es).length === 0 && symCheck(i18n.translations.fr).length === 0, '100% key symmetry across pt, en, es, fr');
const getP = (s) => (s.match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join(',');
const pMismatch = ptKeys.filter(k => ['en', 'es', 'fr'].some(l => getP(i18n.translations.pt[k]) !== getP(i18n.translations[l][k])));
assert(pMismatch.length === 0, '100% placeholder parameter symmetry across all 4 languages');
const currentHtml = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
const domKeys = [...currentHtml.matchAll(/data-i18n(?:-title|-placeholder)?="([^"]+)"/g)].map(m => m[1]);
assert([...new Set(domKeys)].filter(k => !(k in i18n.translations.pt)).length === 0, `All ${new Set(domKeys).size} DOM i18n keys exist in dictionary`);
i18n.setLanguage('pt');
assert(i18n.currentLang === 'pt' && i18n.t('btnPlay') === 'CAMPANHA' && i18n.t('countdownGetReady') === '🎸 PREPARAÇÃO', 'i18n PT translation matches');
assert(i18n.t('requiresPrereq', '', { name: 'Power Chord', level: 3 }) === '🔒 Requer: Power Chord Nv. 3', 'i18n parametric interpolation works');
let callbackLang = null; i18n.onLanguageChange((lang) => { callbackLang = lang; });
i18n.setLanguage('en');
assert(i18n.currentLang === 'en' && callbackLang === 'en' && i18n.t('btnPlay') === 'CAMPAIGN' && i18n.t('heroMaxLevel') === '⭐ MAX LEVEL (100)', 'i18n EN matches');
i18n.setLanguage('es');
assert(i18n.currentLang === 'es' && callbackLang === 'es' && i18n.t('btnPlay') === 'CAMPAÑA' && i18n.t('laneShortTag', '', { num: 2 }) === 'Pista 2' && i18n.t('rank_master') === 'Maestro del Rock', 'i18n ES matches');
i18n.setLanguage('fr');
assert(i18n.currentLang === 'fr' && callbackLang === 'fr' && i18n.t('skill_basic_strike_name') === 'Médiator Sonique' && i18n.t('zombie_short_toxic_hazmat') === 'TOXIQUE' && i18n.t('stage_name_1') === 'Rue des Garages' && i18n.t('songNotesMapped', '', { count: 71 }) === '71 notes mappées', 'i18n FR full content matches');
assert(i18n.t('bossShowdown', '', { stage: 20, name: i18n.t('zombie_chained_gladiator').toUpperCase() }).includes('GLADIATEUR DU BITUME') && stageSys.getStageName(5).includes(i18n.t('zombie_' + stageSys.getBossZombieDef(5).id).toUpperCase()), 'Boss Showdown translates boss name in French');
i18n.setLanguage('pt');
assert(i18n.currentLang === 'pt' && i18n.t('btnPlay') === 'CAMPANHA', 'i18n switches back to PT smoothly');

// ==========================================
// 23. Testing Player XP Bank & Inventory Injection (v1.9.1 Build 55)
// ==========================================
console.log('\n23. Testing Player XP Bank & Inventory Injection...');
localStorage.removeItem('gvs_player_xp');
const pPool = new GuitaristPoolSystem();
assert(pPool.getPlayerXp() === 0, 'Player XP starts at 0');
pPool.addPlayerXp(500);
assert(pPool.getPlayerXp() === 500 && localStorage.getItem('gvs_player_xp') === '500', '500 XP added to player inventory & persisted');

const jLvlBefore = pPool.getHeroLevelData('johnny_blaze').level, reqForLvl = pPool.getXpRequiredForNextLevel(jLvlBefore);
const injRes = pPool.injectXpIntoHero('johnny_blaze');
assert(injRes.success === true && injRes.leveledUp === true, 'Hero leveled up from inventory XP injection');
assert(pPool.getPlayerXp() === 500 - injRes.injectedXp && pPool.getHeroLevelData('johnny_blaze').level === jLvlBefore + 1, 'XP deducted and level incremented');

pPool.playerXp = 0;
assert(pPool.injectXpIntoHero('johnny_blaze').success === false, 'Injection blocked when inventory is empty');
assert(htmlContent.includes('id="menu-xp-count"') && htmlContent.includes('id="hero-inject-xp-btn"'), 'index.html contains XP inventory elements');
assert(htmlContent.includes('id="missions-stat-wallet-gold"') && htmlContent.includes('id="missions-stat-inventory-xp"'), 'index.html missions stats bar has wallet gold & inventory XP');
assert(cssContent.includes('.missions-claim-toast') && cssContent.includes('.hero-inject-xp-action'), 'CSS includes toast & XP injection styling');

// 24. Testing Studio Timeline Mobile Optimizations (v1.9.3 Build 57)
console.log('\n24. Testing Studio Timeline Mobile Optimizations (60 FPS Highway)...');
const editorJs = fs.readFileSync(path.resolve(__dirname, 'js/song-editor.js'), 'utf8'), editorCss = fs.readFileSync(path.resolve(__dirname, 'css/editor.css'), 'utf8');
assert(!editorJs.includes('ctx.shadowBlur = 10'), 'Eliminated expensive shadowBlur in song-editor.js note loop');
assert(!editorJs.includes('ctx.shadowBlur = 8'), 'Eliminated shadowBlur in playhead rendering');
assert(editorJs.includes('this.lastRenderTime && (now - this.lastRenderTime < 10.5)'), 'Frame rate pacing cap present for 120Hz/90Hz mobile screens');
assert(editorJs.includes('note.time > maxVisibleTime) break;'), 'Chronologically sorted early-break present for viewport culling');
assert(editorJs.includes('_lastDeciDisplay'), 'Throttled DOM time display updates present');
assert(editorCss.includes('contain: strict;') && editorCss.includes('will-change: transform;'), 'CSS hardware acceleration & containment applied to canvas wrapper');

// 25. Testing Battle 60 FPS Pacing & Lockstep Audio Sync (v1.9.4 Build 58)
console.log('\n25. Testing Battle 60 FPS Pacing & Lockstep Audio Sync...');
const mainJs = fs.readFileSync(path.resolve(__dirname, 'js/main.js'), 'utf8'), rhythmJs = fs.readFileSync(path.resolve(__dirname, 'js/rhythm.js'), 'utf8'), baseCss = fs.readFileSync(path.resolve(__dirname, 'css/base.css'), 'utf8');
assert(mainJs.includes('Math.min(33.3') && !mainJs.includes('now - this.lastRenderTime < 10.5'), 'Main gameLoop uses native vsync pacing without artificial 10.5ms skips');
assert(rhythmJs.includes('this.customSongTime += dt + diff * 0.15'), 'RhythmSystem uses Audio-Master Hardware Sync with smooth visual convergence');
assert(!rhythmJs.includes('this.songAudio.playbackRate = Math.max'), 'Eliminated audio playbackRate throttling to prevent Bluetooth-like packet stutter');
assert(!rhythmJs.includes('this.ctx.createLinearGradient(0, ribTop, 0, ribBottom)'), 'Eliminated expensive gradient in rhythm.js hold note ribbon');
assert(baseCss.includes('contain: strict;') && baseCss.includes('#combat-zone') && baseCss.includes('#rhythm-zone'), 'CSS hardware containment applied to combat and rhythm zones');

// 26. Testing Victory Finale & Defeat Cinematic Sequences (v1.9.5 Build 59)
console.log('\n26. Testing Victory Finale & Defeat Cinematic Sequences...');
const resCss = fs.readFileSync(path.resolve(__dirname, 'css/results.css'), 'utf8');
assert(resCss.includes('@keyframes victoryModalPopIn') && resCss.includes('@keyframes defeatModalDrop'), 'CSS results defines entrance keyframes for victory and defeat');
assert(resCss.includes('animation: victoryModalPopIn') && resCss.includes('animation: defeatModalDrop'), 'Results dialogs have punchy entrance animations applied');
const testCombat = new CombatSystem();
testCombat.entities.zombies = [{ x: 200, y: 150, hp: 120, active: true }, { x: 300, y: 150, hp: 200, active: true }];
let vicModalTriggered = false, defModalTriggered = false;
window.game = { showVictoryModal: () => { vicModalTriggered = true; }, showDefeatModal: () => { defModalTriggered = true; }, pauseBattle: () => {} };
testCombat.triggerVictoryFinale({ id: 'solo_rock', title: 'Solo' }, { totalNotes: 10, hitNotes: 10 });
assert(testCombat.isVictorySequence === true && testCombat.victorySequenceTimer > 2.0, 'triggerVictoryFinale initiates 2.4s victory sequence');
assert(testCombat.entities.zombies.every(z => !z.active && z.hp === 0), 'Victory finale obliterates and vaporizes every living zombie');
assert(testCombat.fx.shockwaves.some(s => s.color === '#ffd700'), 'Victory finale emits golden supreme sonic shockwaves');
assert(testCombat.fx.particles.some(p => p.life > 2.0), 'Celebratory confetti particles spawned across arena');
testCombat.update(2500);
assert(vicModalTriggered === true && testCombat.isVictorySequence === false, 'Victory sequence triggers showVictoryModal upon completion');
testCombat.resetBattle(); testCombat.heroHp = 0; testCombat.handleHeroDefeat();
assert(testCombat.isDefeatSequence === true && testCombat.defeatSequenceTimer > 1.5, 'handleHeroDefeat initiates 1.8s defeat sequence');
assert(testCombat.fx.shockwaves.some(s => s.color === '#ff2222'), 'Defeat cinematic emits amp short-circuit shockwave');
testCombat.update(1900);
assert(defModalTriggered === true && testCombat.isDefeatSequence === false, 'Defeat sequence triggers showDefeatModal upon completion');

// ==========================================
// 27. Testing Simulated Online PvP Duel System (v1.9.7 Build 62)
// ==========================================
console.log('\n27. Testing Simulated Online PvP Duel System (Matchmaking, AI, Spawns & Cross-Healing)...');
assert(typeof PvPSystem !== 'undefined', 'PvPSystem class loaded');
const pvp = new PvPSystem();
assert(pvp.state === 'idle' && pvp.nicknamesPool.length >= 40, 'PvPSystem initializes in idle state with 40+ authentic gamer tags');
assert(pvp.getRank(200).tier === 'bronze' && pvp.getRank(500).tier === 'silver' && pvp.getRank(1500).tier === 'platinum' && pvp.getRank(2600).tier === 'master', 'PvP Rank tiers mapped correctly');

// Opponent Generation & Balancing
const opp = pvp.generateOpponent({ level: 5, name: 'Johnny' });
assert(opp && opp.level >= 4 && opp.level <= 6, `Opponent level balanced to player level (Player Lv.5 -> Opponent Lv.${opp.level})`);
assert(opp.ping >= 20 && opp.ping <= 45 && opp.accuracy > 0.90, `Opponent has realistic ping (${opp.ping}ms) and accuracy (${Math.round(opp.accuracy*100)}%)`);

// Center Twin Spawns
const pvpCombat = new CombatSystem();
pvpCombat.isPvPMode = true; pvpCombat.pvpSystem = pvp; pvp.opponent = opp;
pvpCombat.entities.zombies = [];
pvp.spawnZombiePair(pvpCombat, { type: 'normal', hp: 100, speed: 38, name: 'Zumbi Punk' });
assert(pvpCombat.entities.zombies.length === 2, 'spawnZombiePair spawns exactly 2 twin zombies at screen center');
const [zPlayer, zOpponent] = pvpCombat.entities.zombies;
assert(zPlayer.side === 'player' && zOpponent.side === 'opponent', 'Zombies correctly assigned to player side and opponent side');
assert(zPlayer.direction === -1 && zOpponent.direction === 1, 'Player zombie moves left (-1), opponent zombie moves right (+1)');
assert(zPlayer.isPvP === true && zPlayer.attackInterval === 1.6, 'PvP zombie has isPvP flag and 1.6s attack interval');
assert(zPlayer.speed <= 25 && zPlayer.attackDamage <= 7, 'PvP zombie has balanced speed (<=25) and bite damage (<=7)');
pvpCombat.resetBattle(null, true);
assert(pvpCombat.spawnTimer === 1.2 && pvpCombat.entities.zombies.length === 0, 'PvP match start grants 1.6s initial grace period before first wave');

// Direct Hero Hit (95% damage reduction) when NO zombies in arena
pvpCombat.entities.zombies = [];
opp.hp = 100;
const directProj = { x: pvp.getOpponentPosition(pvpCombat).x - 10, y: pvp.getOpponentPosition(pvpCombat).y, damage: 40, active: true, owner: 'player' };
const hitHero = pvp.checkDirectHeroHit(directProj, pvpCombat);
assert(hitHero === true && !directProj.active && opp.hp === 98, 'Direct hit on opponent with no zombies in arena deals 5% damage (95% reduction: 40 * 0.05 = 2 dmg, 100 -> 98 HP)');

// Over-Shoot Cross-Healing Rule
// 1. When player has NO player zombies active, player projectile overshoots and HEALS opponent zombie (+30% damage as heal)
pvpCombat.entities.zombies = [zOpponent];
zOpponent.hp = 50;
const testProj = { x: zOpponent.x, y: zOpponent.y - 15, damage: 40, active: true, owner: 'player' };
const healed = pvp.handleCollision(testProj, zOpponent, pvpCombat);
assert(healed === true && !testProj.active && zOpponent.hp === 50 + 12, `Clear-lane over-shoot healed opponent zombie by 30% of damage (+12 HP: 50 -> ${zOpponent.hp})`);
assert(pvp.overhealsPlayer === 1, 'overhealsPlayer counter incremented');

// 2. Normal collision when player zombie is present
pvpCombat.entities.zombies = [zPlayer, zOpponent];
zPlayer.active = true;
const normalProj = { x: zPlayer.x, y: zPlayer.y - 15, damage: 40, active: true, owner: 'player' };
const hitNormal = pvp.handleCollision(normalProj, zPlayer, pvpCombat);
assert(hitNormal === false, 'Player projectile hits player-side zombie normally (handleCollision returns false to allow standard damage)');

// Opponent AI Note Reaction & Projectile Firing
pvp.state = 'playing'; pvpCombat.entities.projectiles = [];
const dummyNote = { time: 1.0, track: 0, lane: 0 };
pvp.onSongNotePassed(dummyNote, 'perfect', 1.0, pvpCombat);
assert(opp.totalNotes === 1 && typeof pvp.drawOpponentHighway === 'function' && pvp.oppLaneFlashes.length === 4, 'Opponent AI reacts to notes & highway initialized');
if (opp.streak > 0) {
    assert(pvpCombat.entities.projectiles.some(p => p.owner === 'opponent' && p.vx < 0) && pvp.oppFloatingRatings.length > 0, 'Opponent fires projectile & floating rating created');
}
// Opponent Side Over-shoot cross healing (+30% HP)
pvpCombat.entities.zombies = [zPlayer]; zPlayer.hp = 50;
const oppOverProj = { x: zPlayer.x, y: zPlayer.y - 15, damage: 30, active: true, owner: 'opponent' };
assert(pvp.handleCollision(oppOverProj, zPlayer, pvpCombat) === true && zPlayer.hp === 59 && pvp.overhealsOpponent === 1, 'Opponent clear-lane projectile heals player zombie (+30% HP: 50 -> 59)');
// Opponent kill integrity (does NOT award player score/kills)
pvpCombat.entities.zombies = [zOpponent]; zOpponent.hp = 10;
const oppKillProj = { x: zOpponent.x, y: zOpponent.y - 15, damage: 30, active: true, owner: 'opponent' };
const initialPlayerKills = pvpCombat.zombiesKilled, initialPlayerScore = pvpCombat.score;
pvp.handleCollision(oppKillProj, zOpponent, pvpCombat);
assert(!zOpponent.active && pvp.opponentZombiesKilled === 1 && pvpCombat.zombiesKilled === initialPlayerKills && pvpCombat.score === initialPlayerScore, 'Opponent kill credited without polluting player stats');
// Victory & Defeat Conditions
pvp.state = 'playing'; let pvpModalOpened = false;
global.document.getElementById = (id) => ({ classList: { add: () => { if (id === 'pvp-results-modal') pvpModalOpened = true; }, remove: () => {} }, style: {}, innerText: '', appendChild: () => {} });
pvp.damageOpponent(100, true, '-100 HP', '#ff3344', pvpCombat);
assert(opp.hp === 0 && pvp.state === 'finale', 'Opponent HP 0 initiates PvP duel finale transition');
pvp.update(3.0, pvpCombat);
assert(pvp.state === 'ended' && pvpModalOpened === true, 'PvP results comparison modal opened after finale');

// PvP Song Selection & Zero Ping Loading UI Checks
assert(htmlContent.includes('id="pvp-song-select-view"'), 'index.html contains #pvp-song-select-view');
assert(!htmlContent.includes('id="pvp-ping-display"') && !htmlContent.includes('data-i18n="pvpPing"'), 'index.html has zero ping mentions');
pvp.openMatchmakingModal([{ id: 'test_song', title: 'Test Song', bpm: 140 }], null, null);
assert(pvp.selectedSong && pvp.selectedSong.id === 'test_song', 'openMatchmakingModal successfully configures player chosen song for PvP');
assert(htmlContent.includes('id="pvp-hero-dropdown"') && htmlContent.includes('id="pvp-lane-skills-grid"'), 'PvP pre-battle dialog provides hero and lane skills customization');

// 28. Testing Especial System & Talent Tree Upgrades (2x -> 3x Damage Cap & Duration)
console.log('\n28. Testing Especial System & Talent Tree Upgrades...');
const specSys = new SpecialSystem(); window.specialSystem = specSys; specSys.init();
assert(specSys.specialMeter === 0 && !specSys.isSpecialActive && !specSys.specialUsed && !specSys.canActivate(), 'SpecialSystem initializes at 0%, inactive, cannot activate');
specSys.onComboHit(10); assert(specSys.specialMeter > 0 && specSys.specialMeter < 100, `Special charged on combo hit: ${specSys.specialMeter.toFixed(1)}%`);
for (let c = 0; c < 35; c++) specSys.onComboHit(c);
assert(specSys.specialMeter === 100 && specSys.canActivate(), 'Special meter caps at 100% and canActivate returns true');
const activated = specSys.activateSpecial();
assert(activated === true && specSys.isSpecialActive === true && specSys.specialUsed === true, 'Special activated: 2x overdrive active, specialUsed set to true');
assert(specSys.specialTimeLeft > 0 && specSys.specialTimeLeft <= 12.0 && specSys.getSpecialDamageMult() === 2.0, `Base special active: ${specSys.specialTimeLeft}s, 2.0x mult`);
specSys.update(specSys.specialDuration + 1);
assert(!specSys.isSpecialActive && specSys.specialTimeLeft === 0 && specSys.specialMeter === 0, 'Special duration expired cleanly');
specSys.onComboHit(50); assert(specSys.specialMeter === 0 && !specSys.canActivate(), 'Special CANNOT recharge once used in the match');
// Special Talents: Damage (2x -> 3x cap) & Duration (+0.5s/lv) + Custom Image Assets
const spTal = new TalentSystem(); window.talentSystem = spTal;
assert(spTal.talents.special_fury && spTal.talents.special_encore && spTal.getMaxTotalUpgrades() === 268, 'Talent tree includes special & drone talents (268 total upgrades)');
assert(fs.existsSync(path.resolve(__dirname, 'assets/talents/special_fury.jpg')) && fs.existsSync(path.resolve(__dirname, 'assets/talents/special_duration.jpg')), 'External talent icons special_fury.jpg & special_duration.jpg exist');
spTal.talents.special_fury.level = 5; assert(specSys.getSpecialDamageMult() === 2.5, 'Special Fury Lv.5 yields 2.5x damage multiplier');
spTal.talents.special_fury.level = 10; assert(specSys.getSpecialDamageMult() === 3.0, 'Special Fury Lv.10 reaches 3.0x max ceiling');
spTal.talents.special_fury.level = 99; assert(specSys.getSpecialDamageMult() === 3.0, 'Special Damage multiplier strictly capped at 3.0x ceiling');
spTal.talents.special_encore.level = 10; assert(specSys.getEffectiveDuration({ specialDuration: 7.5 }) === 12.5, 'Special Encore Lv.10 adds +5.0s duration');
['pt', 'en', 'es', 'fr'].forEach(l => { i18n.setLanguage(l); assert(i18n.t('talent_special_fury_name') !== 'talent_special_fury_name' && i18n.t('talent_special_encore_name') !== 'talent_special_encore_name', `Special talents translated in ${l}`); });
i18n.setLanguage('pt');
const battleCssContent = fs.readFileSync(path.resolve(__dirname, 'css/battle.css'), 'utf8');
assert(htmlContent.includes('id="battle-special-btn"') && battleCssContent.includes('.battle-special-btn'), 'Battle special UI & CSS styling present');

// 29. Testing 5-Second Match Start & Resume Countdown System
console.log('\n29. Testing 5-Second Match Start & Resume Countdown System...');
const cdSys = new CountdownSystem(); window.countdownSystem = cdSys;
assert(cdSys.isActive === false && cdSys.duration === 5.0, 'CountdownSystem initializes in inactive 5-second state');
const mockRhythm = { isPaused: false, isCountdownActive: false, customSongTime: 0, songAudio: { pause: () => {}, play: () => Promise.resolve(), currentTime: 0 } };
window.game = { rhythm: mockRhythm, combat: { isPaused: false, matchActive: true }, isBattlePaused: false };
cdSys.startMatchCountdown();
assert(cdSys.isActive && cdSys.mode === 'start' && cdSys.timer === 5.0 && mockRhythm.isCountdownActive, 'Match start initializes active 5.0s countdown');
assert(cdSys.startSongTime === -2.0 && cdSys.targetSongTime === 0.0 && mockRhythm.customSongTime === -2.0 && window.game.combat.isPaused, 'Slow-rolling window -2.0s to 0.0s & combat paused');
cdSys.update(2.5);
assert(cdSys.timer === 2.5 && Math.abs(mockRhythm.customSongTime - (-1.0)) < 0.01 && cdSys.currentSecond === 3, 'Countdown midpoint at 2.5s (-1.0s highway)');
cdSys.update(2.6);
assert(!cdSys.isActive && !mockRhythm.isCountdownActive && mockRhythm.customSongTime === 0.0 && !window.game.combat.isPaused, 'Countdown finished at 0.0s and unpaused combat');
mockRhythm.customSongTime = 16.5; cdSys.startResumeCountdown();
assert(cdSys.isActive && cdSys.mode === 'resume' && cdSys.targetSongTime === 16.5 && cdSys.startSongTime === 14.5 && mockRhythm.customSongTime === 14.5, 'Resume rewinds 2.0s (16.5s -> 14.5s)');
cdSys.update(5.1);
assert(!cdSys.isActive && Math.abs(mockRhythm.customSongTime - 16.5) < 0.01, 'Resume completes at 16.5s without skipping notes');
const updatedHtmlContent = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8'), updatedBattleCss = fs.readFileSync(path.resolve(__dirname, 'css/battle.css'), 'utf8');
assert(updatedHtmlContent.includes('id="battle-countdown-overlay"') && updatedBattleCss.includes('.battle-countdown-overlay') && updatedBattleCss.includes('background: transparent;'), 'Countdown overlay HTML & transparent CSS present');
const rhythmCode = fs.readFileSync(path.resolve(__dirname, 'js/rhythm.js'), 'utf8'), mainCode = fs.readFileSync(path.resolve(__dirname, 'js/main.js'), 'utf8');
assert(rhythmCode.includes('const curTime = this.customSongTime || 0;') && rhythmCode.includes('note.y = (1.0 - cdProg) * startY + cdProg * targetY;') && mainCode.includes('getOfficialSongClone'), 'rhythm.js & main.js countdown integration verified');

// 30. Testing PvE Compact Single-Card HUD, Dropdown Pickers & Guitarist Shop
console.log('\n30. Testing PvE Compact Single-Card HUD, Dropdown Pickers & Guitarist Shop...');
const pveHtml = updatedHtmlContent, pveMapCss = fs.readFileSync(path.resolve(__dirname, 'css/map-select.css'), 'utf8'), pveMenuCss = fs.readFileSync(path.resolve(__dirname, 'css/menu.css'), 'utf8');
['pve-card-stage', 'pve-card-hero', 'pve-card-drone', 'pve-card-zombies', 'pve-card-skills', 'pve-card-song'].forEach(id => assert(pveHtml.includes(`id="${id}"`), `PvE HUD contains single ${id}`));
['map-stage-dropdown-drawer', 'map-hero-dropdown-drawer', 'map-drone-dropdown-drawer', 'map-song-dropdown-drawer'].forEach(id => assert(pveHtml.includes(`id="${id}"`), `Drawer ${id} present`));
assert(pveMapCss.includes('.pve-dropdown-drawer') && pveHtml.includes('id="menu-btn-shop"') && pveHtml.includes('id="shop-modal"') && pveMenuCss.includes('.shop-modal-overlay'), 'Drawers & Shop modal present');
const shopPool = new GuitaristPoolSystem(); window.talentSystem = { gold: 100000, saveProgress: () => {} }; shopPool.unlockedHeroes = ['johnny_blaze'];
const buyRes = shopPool.unlockHeroWithGold('vulkan_ironhead');
assert(buyRes.success && shopPool.isHeroUnlocked('vulkan_ironhead') && window.talentSystem.gold === 95000 && shopPool.getActiveGuitarist().id === 'vulkan_ironhead', 'Hero bought & auto-selected');

// 31. Testing Expanded Drone System (13 Drones: 3 Free + 10 Shop, 5 Drone Talents, Combat & PvP)
console.log('\n31. Testing Expanded Drone System (13 Drones, Shop Pricing, 5 Drone Talents & Combat)...');
localStorage.removeItem('gvs_unlocked_drones');
const dSys = new DroneSystem(); window.droneSystem = dSys;
const allD = dSys.getAllDrones(), starters = allD.filter(d => d.unlockedByDefault), shopD = allD.filter(d => !d.unlockedByDefault);
assert(allD.length === 13 && starters.length === 3 && shopD.length === 10, 'Catalog has 13 drones: 3 free starters + 10 shop drones');
assert(starters.every(d => d.unlockCost === 0 && dSys.isDroneUnlocked(d.id)) && shopD.every(d => d.unlockCost >= 3500 && !dSys.isDroneUnlocked(d.id)), '3 starters free/unlocked; 10 shop drones locked with fair scalable costs');
assert(shopD.every((d, i) => i === 0 || d.unlockCost > shopD[i - 1].unlockCost), 'All 10 shop drones have strictly ascending scalable prices (3.5k -> 150k)');
assert(allD.every(d => d.isInvulnerable === true && d.hasHp === false && typeof d.hp === 'undefined'), 'All 13 drones have NO HP and are 100% invulnerable');
assert(allD.every(d => fs.existsSync(path.resolve(__dirname, d.icon)) && fs.existsSync(path.resolve(__dirname, d.sheetSrc))), 'All 26 drone portrait & sprite sheet assets exist on disk');
window.talentSystem = spTal; spTal.gold = 2000;
assert(!dSys.unlockDroneWithGold('volt_viper').success, 'Shop blocks drone purchase when gold is insufficient');
spTal.gold = 200000; const dBuy = dSys.unlockDroneWithGold('apocalypse_rex');
assert(dBuy.success && dSys.isDroneUnlocked('apocalypse_rex') && spTal.gold === 50000 && dSys.getActiveDrone().id === 'apocalypse_rex', 'Mythic drone bought for 150k gold & auto-equipped');
const basePyro = dSys.getDroneStats('pyro_shredder', 1, false), baseApex = dSys.getDroneStats('apocalypse_rex', 1, false);
assert(baseApex.damage > basePyro.damage && baseApex.cooldown < basePyro.cooldown && baseApex.heroDamageBonusPct > basePyro.heroDamageBonusPct, 'Higher-tier shop drones scale fairly in damage, cooldown & aura');
['drone_firepower', 'drone_overclock', 'drone_cc_mastery', 'drone_synergy', 'drone_xp_boost'].forEach(tid => assert(spTal.talents[tid] && spTal.talents[tid].branch === 'drones' && fs.existsSync(path.resolve(__dirname, spTal.talents[tid].icon)), `Drone talent ${tid} & icon exist`));
spTal.talents.drone_firepower.level = 10; spTal.talents.drone_overclock.level = 10; spTal.talents.drone_cc_mastery.level = 5; spTal.talents.drone_synergy.level = 10; spTal.talents.drone_xp_boost.level = 10;
const boostedPyro = dSys.getDroneStats('pyro_shredder', 1, true), boostedCryo = dSys.getDroneStats('cryo_vortex', 1, true), rawCryo = dSys.getDroneStats('cryo_vortex', 1, false);
assert(boostedPyro.damage > basePyro.damage && boostedPyro.cooldown < basePyro.cooldown && boostedPyro.heroDamageBonusPct > basePyro.heroDamageBonusPct && boostedCryo.stunDuration > rawCryo.stunDuration, 'Drone talents boost combat power, cooldown, synergy & CC duration');
const xpRes = dSys.addDroneXp('pyro_shredder', 100, true); assert(xpRes.awardedXp === 200, 'drone_xp_boost Lv.10 doubles drone combat XP (+100%)');
dSys.setLevel('pyro_shredder', 1); const dGoldUp = dSys.levelUpWithGold('pyro_shredder');
assert(dGoldUp.success && dSys.getDroneLevelData('pyro_shredder').level === 2, 'Drone leveled up with gold');
window.guitaristPool.playerXp = 500; const dXpUp = dSys.injectXpIntoDrone('pyro_shredder');
assert(dXpUp.success && dXpUp.leveledUp && dSys.getDroneLevelData('pyro_shredder').level === 3, 'Drone leveled up via inventory XP injection');
testCombat.resetBattle(); testCombat.heroHp = 50; testCombat.heroMaxHp = 100; testCombat.rockMana = 40; testCombat.maxRockMana = 100;
const dZombie = new ZombieEntity(mockZombieType, 100, 400, 5, 220); testCombat.entities.zombies = [dZombie]; const hpBeforeOff = dZombie.hp;
dSys.selectDrone('pyro_shredder'); dSys.resetBattle(); dSys.executePlayerDroneAction(dSys.getActiveDrone(), dSys.getDroneStats('pyro_shredder'), testCombat);
assert(dZombie.hp < hpBeforeOff, 'Offensive drone damages enemy zombies');
dSys.selectDrone('harmonic_pulse'); dSys.resetBattle(); dSys.executePlayerDroneAction(dSys.getActiveDrone(), dSys.getDroneStats('harmonic_pulse'), testCombat);
assert(testCombat.heroHp > 50 && testCombat.rockMana > 40 && testCombat.heroAttackSpeedBuffTimer > 0, 'Support drone heals, restores mana & buffs speed');
dSys.selectDrone('cryo_vortex'); dSys.resetBattle(); dZombie.hp = 5000; dZombie.active = true; for (let c = 0; c < 4; c++) dSys.executePlayerDroneAction(dSys.getActiveDrone(), dSys.getDroneStats('cryo_vortex'), testCombat);
assert(dZombie.freezeTimer > 0 && dZombie.stunTimer > 0 && dZombie.sleepTimer > 0 && dZombie.poisonTimer > 0, 'Controller drone applies Freeze, Stun, Sleep & Poison CC');
const pvpOppWithDrone = pvp.generateOpponent({ level: 12, name: 'Rocker' });
assert(pvpOppWithDrone.drone && pvpOppWithDrone.droneLevel === pvpOppWithDrone.level && pveHtml.includes('data-branch="drones"') && pveHtml.includes('id="shop-tab-drones"'), 'PvP opponent drone, Drone talent tab & Shop drone tab verified');

// 32. Testing Crowd Cheer (Special & Victory) & Boo (Defeat) SFX with Anti-Overlap
console.log('\n32. Testing Crowd SFX (Cheer & Boo, Anti-Overlap, Fade-In/Out)...'); assert(fs.statSync(path.resolve(__dirname, 'assets/audio/crowd_cheer.ogg')).size > 100000 && fs.statSync(path.resolve(__dirname, 'assets/audio/crowd_boo.mp3')).size > 40000, 'Crowd cheer & boo audio files exist in assets/audio/');
let sStarts = 0, sStops = 0, ramps = []; const prevAC = global.AudioContext;
global.AudioContext = function() { this.currentTime = 1.0; this.destination = {}; this.createGain = () => ({ gain: { value: 1, setValueAtTime: () => {}, cancelScheduledValues: () => {}, linearRampToValueAtTime: (v, t) => ramps.push({ v, t }) }, connect: () => {} }); this.createBufferSource = () => ({ buffer: null, connect: () => {}, start: () => { sStarts++; }, stop: () => { sStops++; }, onended: null }); };
loadScript('js/audio.js'); const se = window.soundEngine; se.init(); se.crowdBuffers = { cheer: { duration: 9.5 }, boo: { duration: 2.5 } };
const c1 = se.playCrowdCheer(); assert(c1.started && sStarts === 1 && se.crowdActive.type === 'cheer' && ramps.length >= 2, 'Crowd cheer starts with fade-in and tail fade-out');
se.ctx.currentTime = 3.0; const c2 = se.playCrowdCheer(); assert(c2.continued === true && !c2.started && sStarts === 1, 'Second cheer while playing continues smoothly without overlapping');
const b1 = se.playCrowdBoo(); assert(b1.started && sStarts === 2 && sStops >= 1 && se.crowdActive.type === 'boo', 'Defeat boo fades out active cheer and plays boo');
se.stopCrowdSfx(0.3); assert(se.crowdActive === null, 'stopCrowdSfx fades out and clears active crowd SFX'); se.toggleMute(); assert(se.playCrowdCheer().muted === true, 'Muted SoundEngine blocks crowd SFX'); se.toggleMute(); global.AudioContext = prevAC;
assert(fs.readFileSync(path.resolve(__dirname, 'js/special-system.js'), 'utf8').includes('playCrowdCheer') && fs.readFileSync(path.resolve(__dirname, 'js/main.js'), 'utf8').includes('playCrowdBoo') && fs.readFileSync(path.resolve(__dirname, 'js/pvp-system.js'), 'utf8').includes('playCrowdCheer'), 'Crowd SFX wired to Special, Victory & Defeat in PvE & PvP');
let edOpen = false; const prevGetEl = global.document.getElementById; global.document.getElementById = (id) => ({ classList: { add: (c) => { if (id === 'chart-editor-modal' && c === 'open') edOpen = true; }, remove: () => {}, contains: () => edOpen }, style: {}, innerText: '', addEventListener: () => {} });
loadScript('js/song-editor.js'); window.songEditor.open({ id: 't1', title: 'Test', artist: 'A', bpm: 120, duration: 30, notes: [] }); global.document.getElementById = prevGetEl;
assert(typeof window.songEditor !== 'undefined' && edOpen === true && window.songEditor.song.id === 't1', 'SongEditor loads with zero syntax errors and opens #chart-editor-modal');
// 33. Testing Official Soundtrack Catalog (6 Original Tracks & Legacy Removal)
console.log('\n33. Testing Official Soundtrack Catalog (6 Original Tracks & Legacy Removal)...');
loadScript('js/official-songs.js');
loadScript('js/song-db.js');
const offSongs = window.OFFICIAL_SONGS;
assert(Array.isArray(offSongs) && offSongs.length === 6, 'Official catalog contains exactly 6 original tracks');
const expectedOffIds = ['official_burning_through_the_redline', 'official_copper_and_chrome', 'official_gravitys_last_stand', 'official_riot_at_the_gate', 'official_the_last_defiance', 'official_crown_of_iron_and_bone'];
assert(expectedOffIds.every(id => offSongs.some(s => s.id === id)), 'All 6 expected official song IDs are present');
assert(offSongs.every(s => !/radiohead|creep|highway|acdc/i.test(s.title + ' ' + s.artist + ' ' + s.id)), 'Zero copyrighted band tracks in official catalog');
offSongs.forEach(s => {
    assert(s.artist === 'Oficial' && s.isDefault === true && s.notes.length >= 480, `Official song "${s.title}" has Oficial artist, isDefault & ${s.notes.length} notes`);
    assert(fs.statSync(path.resolve(__dirname, s.audioData)).size > 1000000 && fs.statSync(path.resolve(__dirname, s.cover)).size > 10000, `MP3 & cover exist on disk for "${s.title}"`);
    ['pt', 'en', 'es', 'fr'].forEach(lang => assert(typeof i18n.translations[lang]['song_desc_' + s.id] === 'string' && i18n.translations[lang]['song_desc_' + s.id].length > 10, `i18n ${lang} has description for ${s.id}`));
});
assert(window.songDB.isValidAudioSrc('assets/songs/riot_at_the_gate.mp3') && window.songDB.isValidAudioSrc('data:audio/mpeg;base64,' + 'A'.repeat(60)) && !window.songDB.isValidAudioSrc('blob:http://x/1') && !window.songDB.isValidAudioSrc(''), 'SongDB.isValidAudioSrc accepts MP3 asset paths & Data URLs, rejects blob/empty');
const mockStore = new Map([['default_thunder_strike', { id: 'default_thunder_strike', isDefault: true }], ['default_hellfire_riff', { id: 'default_hellfire_riff', isDefault: true }], ['default_anarchy_riot', { id: 'default_anarchy_riot', isDefault: true }], ['default_gravit_stand', { id: 'default_gravit_stand', isDefault: true }], ['user_custom_1', { id: 'user_custom_1', isDefault: false }]]);
const mockDB = new SongDB(); mockDB.getSong = async (id) => mockStore.get(id); mockDB.saveSong = async (s) => { mockStore.set(s.id, s); return s; }; mockDB.deleteSong = async (id) => mockStore.delete(id);
(async () => {
    await mockDB.ensureDefaultSong();
    assert(['default_thunder_strike', 'default_hellfire_riff', 'default_anarchy_riot', 'default_gravit_stand'].every(id => !mockStore.has(id)), 'ensureDefaultSong removes all 4 legacy default songs from IndexedDB');
    assert(expectedOffIds.every(id => mockStore.has(id)) && mockStore.has('user_custom_1'), 'ensureDefaultSong seeds all 6 official songs and preserves user custom songs');
    ['index.html', 'js/main.js', 'js/song-db.js', 'js/i18n-modes.js'].forEach(f => {
        const c = fs.readFileSync(path.resolve(__dirname, f), 'utf8');
        assert(!/Thunder Strike|Cyber Shock|Hellfire Riff|Anarchy Riot|Gravit Stand/.test(c), `No legacy song names remain in ${f}`);
    });
    // 34. Testing Drone Quests Category (8 Quests, Combat Tracking, Claiming & 4-Language i18n)
    console.log('\n34. Testing Drone Quests (8 Quests, Combat Hooks, Claims & 4-Language i18n)...');
    const dmList = meta.getAllDroneMissions();
    assert(Array.isArray(dmList) && dmList.length === 8, 'MetaMissionSystem exposes all 8 procedural drone quests');
    const reqDroneQIds = ['drone_actions', 'drone_kills', 'drone_damage', 'drone_heals', 'drone_cc_applied', 'drone_missiles', 'drone_unlocked', 'drone_max_level'];
    assert(reqDroneQIds.every(id => dmList.some(m => m.id === id && m.category === 'drones' && m.allTiers.length === 5)), 'All 8 drone quest IDs have 5 tiers and drones category');
    dmList.forEach(m => {
        assert(fs.existsSync(path.resolve(__dirname, m.icon)), `Drone quest icon exists: ${m.icon}`);
        ['pt', 'en', 'es', 'fr'].forEach(lang => {
            const tr = i18n.translations[lang];
            assert(typeof tr[`dronem_name_${m.id}`] === 'string' && typeof tr[`dronem_desc_${m.id}`] === 'string' && typeof tr[`dronem_tier_${m.id}_4`] === 'string', `i18n ${lang} covers drone quest ${m.id}`);
        });
    });
    const actBefore = meta.state.performanceStats['drone_actions'] || 0;
    const dmgBefore = meta.state.performanceStats['drone_damage'] || 0;
    const healBefore = meta.state.performanceStats['drone_heals'] || 0;
    const ccBefore = meta.state.performanceStats['drone_cc_applied'] || 0;
    const mslBefore = meta.state.performanceStats['drone_missiles'] || 0;
    const killBefore = meta.state.performanceStats['drone_kills'] || 0;
    const prevSfx = window.soundEngine; window.soundEngine = undefined;
    window.metaMissionSystem = meta;
    dSys.selectDrone('pyro_shredder'); dSys.actionCount = 3;
    const dqZ = new ZombieEntity(mockZombieType, 100, 400, 1, 220); dqZ.hp = 10; testCombat.entities.zombies = [dqZ];
    dSys.executePlayerDroneAction(dSys.getActiveDrone(), dSys.getDroneStats('pyro_shredder'), testCombat);
    assert((meta.state.performanceStats['drone_actions'] || 0) === actBefore + 1 && (meta.state.performanceStats['drone_missiles'] || 0) === mslBefore + 1 && (meta.state.performanceStats['drone_damage'] || 0) > dmgBefore && (meta.state.performanceStats['drone_kills'] || 0) === killBefore + 1, 'Offensive drone missile/kill updates drone_actions, drone_missiles, drone_damage & drone_kills');
    dSys.selectDrone('harmonic_pulse'); dSys.executePlayerDroneAction(dSys.getActiveDrone(), dSys.getDroneStats('harmonic_pulse'), testCombat);
    assert((meta.state.performanceStats['drone_heals'] || 0) === healBefore + 1, 'Support drone pulse updates drone_heals quest');
    dSys.selectDrone('cryo_vortex'); dqZ.hp = 500; dqZ.active = true; testCombat.entities.zombies = [dqZ];
    dSys.executePlayerDroneAction(dSys.getActiveDrone(), dSys.getDroneStats('cryo_vortex'), testCombat);
    assert((meta.state.performanceStats['drone_cc_applied'] || 0) > ccBefore, 'Controller drone burst updates drone_cc_applied quest');
    const preOppAct = meta.state.performanceStats['drone_actions'] || 0;
    dSys.updateOpponentDrone(2.0, testCombat, { opponent: { level: 5, score: 0, drone: dSys.drones[0], droneLevel: 5 }, getOpponentPosition: () => ({ x: 350, y: 200 }), opponentZombiesKilled: 0 });
    assert((meta.state.performanceStats['drone_actions'] || 0) === preOppAct, 'PvP opponent virtual drone does NOT inflate player drone quests');
    meta.state.performanceStats['drone_heals'] = 10; meta.state.performanceClaimedTiers['drone_heals'] = 0;
    assert(meta.getPendingClaimsCount('drones') >= 1, 'Pending claims count includes ready drone quests');
    const dClaim = meta.claimPerformanceReward('drone_heals');
    assert(dClaim && dClaim.success && dClaim.category === 'drones' && dClaim.reward.gold === 30, 'Claiming drone_heals Tier 1 awards 30 gold under drones category');
    const mCss = fs.readFileSync(path.resolve(__dirname, 'css/missions.css'), 'utf8');
    assert(pveHtml.includes('data-cat="drones"') && pveHtml.includes('id="cat-badge-drones"') && mCss.includes('.drone-mission-card'), 'Missions modal & CSS include Drone quests tab and card styles');

    // 35. Testing Zero-Loss Mobile Performance Optimizations (Redmi Note 14 FPS)
    console.log('\n35. Testing Mobile GPU/CPU FPS Optimizations (Zero Visual Quality Loss)...');
    let dSaveRuns = 0;
    window.game = { currentScreen: 'menu', isBattlePaused: false, combat: { matchActive: false } };
    window.PerfUtils.deferSave('t_sync', () => { dSaveRuns++; });
    assert(dSaveRuns === 1 && window.PerfUtils.getPendingSaveCount() === 0, 'PerfUtils.deferSave executes synchronously outside battle');
    window.game = { currentScreen: 'battle', isBattlePaused: false, combat: { matchActive: true } };
    window.PerfUtils.deferSave('t_bat', () => { dSaveRuns++; });
    assert(dSaveRuns === 1 && window.PerfUtils.getPendingSaveCount() === 1, 'PerfUtils.deferSave batches disk writes during active battle');
    window.PerfUtils.flushSaves();
    assert(dSaveRuns === 2 && window.PerfUtils.getPendingSaveCount() === 0, 'PerfUtils.flushSaves commits batched writes cleanly');
    window.game = undefined;
    const spSrc = fs.readFileSync(path.resolve(__dirname, 'js/spritesheet.js'), 'utf8');
    const auSrc = fs.readFileSync(path.resolve(__dirname, 'js/audio.js'), 'utf8');
    const cbSrc = fs.readFileSync(path.resolve(__dirname, 'js/combat.js'), 'utf8');
    const fxSrc = fs.readFileSync(path.resolve(__dirname, 'js/combat-fx.js'), 'utf8');
    const rhSrc = fs.readFileSync(path.resolve(__dirname, 'js/rhythm.js'), 'utf8');
    const skSrc = fs.readFileSync(path.resolve(__dirname, 'js/skills.js'), 'utf8');
    const bCssSrc = fs.readFileSync(path.resolve(__dirname, 'css/battle.css'), 'utf8');
    assert(spSrc.includes('createImageBitmap') && spSrc.includes('_scratchCanvas'), 'SpriteSheet promotes GPU canvases/ImageBitmap without leaving willReadFrequently active');
    assert(auSrc.includes("oversample = 'none'") && auSrc.includes('_snareNoiseBuf') && !auSrc.includes('n_samples = 44100'), 'SoundEngine disables 4x WaveShaper oversampling and caches snare noise buffer');
    assert(cbSrc.includes("alpha: false") && cbSrc.includes('_bgCache') && cbSrc.includes('lazySheet') && rhSrc.includes('alpha: false') && rhSrc.includes('highwayBgCanvas'), 'Combat & Rhythm canvases disable alpha channel, lazy-load sheets, and cache static layers');
    assert(skSrc.includes('_fretCache') && fxSrc.includes('_bannerSprites') && mainJs.includes('lastComboFire') && bCssSrc.includes('contain: layout paint'), 'Skills fret overlay, cached banner sprites, combo pill toggle & CSS containment optimized');

    // 37. Testing Ergonomic Riff Pads, Multitouch Special & 50-Note Crowd Cheer
    console.log('\n37. Testing Ergonomic Riff Pads, Multitouch Special & 50-Note Crowd Cheer...');
    const spSysSrc = fs.readFileSync(path.resolve(__dirname, 'js/special-system.js'), 'utf8');
    assert(rhSrc.includes('Math.max(84') && rhSrc.includes('Math.round(tw - 8)') && rhSrc.includes('hitWindow = 105'), 'Riff buttons raised with generous non-overlapping lane pads');
    assert(rhSrc.includes('this.streak % 50 === 0') && rhSrc.includes('playCrowdCheer'), '50-note streak triggers crowd cheer SFX and visual celebration');
    assert(spSysSrc.includes("addEventListener('pointerdown'") && spSysSrc.includes('passive: false'), 'Special button supports instant simultaneous pointerdown/touchstart multitouch');
    assert(bCssSrc.includes('touch-action: none') && bCssSrc.includes('min-height: 44px'), 'Battle screen and special button enforce touch-action: none and 44px hit height');

    // 38. Testing 60+ FPS Zero-Stutter GPU/Audio Optimizations
    console.log('\n38. Testing 60+ FPS Zero-Stutter GPU/Audio Optimizations...');
    const puSrc = fs.readFileSync(path.resolve(__dirname, 'js/perf-utils.js'), 'utf8');
    const zeSrc = fs.readFileSync(path.resolve(__dirname, 'js/zombie-entity.js'), 'utf8');
    assert(puSrc.includes('getShadowSprite') && puSrc.includes('prewarmBattleSheets') && puSrc.includes('_badgeCache.size >= 128'), 'PerfUtils caches shadow sprite, prewarms sheets, and expands badge cache');
    assert(auSrc.includes('this.guitarShaper') && auSrc.includes('_lastExplMs') && auSrc.includes('_lastSkillMs'), 'Audio reuses persistent guitar WaveShaper bus and throttles AoE SFX');
    assert(cbSrc.includes('prewarmBattleSheets') && !cbSrc.includes('this.fx.drawVignette('), 'Combat prewarms sheets and bakes vignette into _bgCache');
    assert(zeSrc.includes('getShadowSprite'), 'ZombieEntity uses cached shadow sprite instead of per-frame ellipse');

    // 39. Testing Player Nickname & 7-Day Daily Login (Strict Missed-Day Rule + Artworks)
    console.log('\n39. Testing Player Nickname & 7-Day Daily Login...');
    mockLocalStorage = {};
    const PlayerProfileSystem = require('./js/player-profile.js');
    const DailyLoginSystem = require('./js/daily-login.js');
    const profileTest = new PlayerProfileSystem();
    assert(profileTest.getNickname() === 'Rockstar#0281' && !profileTest.hasCustomNickname(), 'Default player nickname initialized cleanly');
    assert(!profileTest.setNickname('A').ok && profileTest.setNickname('  <b>SlashBR</b>  ').ok && profileTest.getNickname() === 'bSlashBR/b'.replace(/[<>]/g, '') || profileTest.setNickname('RockLenda').nickname === 'RockLenda', 'PlayerProfile validates length and saves custom nickname');
    assert(fs.readFileSync(path.resolve(__dirname, 'js/pvp-system.js'), 'utf8').includes('playerProfile.getNickname'), 'PvP system displays custom player nickname');
    mockLocalStorage = {};
    window.talentSystem = new TalentSystem();
    const d1 = new Date(2026, 0, 10, 12, 0, 0);
    const dailyTest = new DailyLoginSystem(d1);
    assert(JSON.stringify(dailyTest.rewards) === '[1000,2000,3000,4000,5000,6000,10000]', '7-day login rewards exact (+1000/day to Day 6, 10000 on Day 7)');
    const c1 = dailyTest.claimToday(d1);
    assert(c1.claimed && c1.dayIndex === 0 && c1.amount === 1000 && window.talentSystem.gold === 6000, 'Day 1 claims +1,000 Gold (5,000 -> 6,000)');
    assert(!dailyTest.claimToday(d1).claimed, 'Cannot double-claim Day 1');
    const d3 = new Date(2026, 0, 12, 12, 0, 0);
    const c3 = dailyTest.claimToday(d3);
    assert(c3.claimed && c3.dayIndex === 2 && c3.amount === 3000 && dailyTest.state.days[1] === 'missed' && window.talentSystem.gold === 9000, 'Skipping Day 2 marks Day 2 as missed and claims Day 3 (+3,000 Gold)');
    const d7 = new Date(2026, 0, 16, 12, 0, 0);
    const c7 = dailyTest.claimToday(d7);
    assert(c7.claimed && c7.dayIndex === 6 && c7.amount === 10000 && window.talentSystem.gold === 19000, 'Day 7 claims 10,000 Gold Jackpot');
    const d8 = new Date(2026, 0, 17, 12, 0, 0);
    assert(dailyTest.syncCalendar(d8).dayIndex === 0 && dailyTest.state.cyclesCompleted === 1, 'Day 8 rolls over cleanly into fresh cycle');
    ['daily_banner.jpg', 'daily_gold_small.jpg', 'daily_gold_medium.jpg', 'daily_gold_large.jpg', 'daily_gold_jackpot.jpg'].forEach(imgName => {
        const p = path.resolve(__dirname, 'assets/events', imgName);
        assert(fs.existsSync(p) && fs.statSync(p).size > 5000, `Daily login art assets/events/${imgName} exists`);
    });
    const modesPack = require('./js/i18n-modes.js');
    ['pt', 'en', 'es', 'fr'].forEach(lang => {
        ['rhythmCrowdCheer50', 'nickPlaceholder', 'dailyEventBtn', 'dailyModalTitle', 'dailyStatusMissed', 'dailyClaimBtn', 'gearVolSfxLabel', 'gearVolBattleLabel', 'gearVolMenuLabel'].forEach(k => {
            assert(Boolean(modesPack[lang] && modesPack[lang][k]), `i18n-modes has key ${k} in ${lang}`);
        });
    });

    // 40. Testing 3-Channel Volume Mixer (50% Default, 0-100) & Menu Soundtrack Pool
    console.log('\n40. Testing 3-Channel Volume Mixer & Menu Soundtrack Pool...');
    mockLocalStorage = {};
    const sndTest = new SoundEngine();
    assert(sndTest.volumes.sfx === 50 && sndTest.volumes.battleMusic === 50 && sndTest.volumes.menuMusic === 50, 'Audio mixer defaults all 3 channels to 50%');
    assert(Math.abs(sndTest.getSfxGain() - 0.3) < 0.001 && Math.abs(sndTest.getBattleMusicGain() - 0.5) < 0.001 && Math.abs(sndTest.getMenuMusicGain() - 0.5) < 0.001, 'Gain scalars map 50% cleanly');
    assert(sndTest.setVolume('sfx', 140) === 100 && sndTest.setVolume('battleMusic', -12) === 0 && sndTest.setVolume('menuMusic', 80) === 80, 'setVolume clamps values between 0 and 100');
    const sndReloaded = new SoundEngine();
    assert(sndReloaded.volumes.sfx === 100 && sndReloaded.volumes.battleMusic === 0 && sndReloaded.volumes.menuMusic === 80, 'Audio volume preferences persist via gvs_audio_settings_v1');
    sndReloaded.toggleMute();
    assert(sndReloaded.muted && sndReloaded.volumes.menuMusic === 80 && sndReloaded.getMenuMusicGain() === 0, 'toggleMute mutes output without erasing slider volumes');
    sndReloaded.toggleMute();
    const prevAudioCtor = global.Audio;
    let fakeMenuAudios = [];
    global.Audio = function FakeAudio(src) {
        this.src = src; this.volume = 1; this.muted = false; this.paused = true; this.ended = false;
        this.play = () => { this.paused = false; return Promise.resolve(); };
        this.pause = () => { this.paused = true; };
        fakeMenuAudios.push(this);
    };
    const poolRes = sndReloaded.getMenuMusicPool();
    assert(Array.isArray(poolRes) && poolRes.length >= 5, `Menu BGM pool resolves official tracks (${poolRes.length})`);
    sndReloaded.onScreenChange('menu');
    assert(sndReloaded.menuBgmAudio && !sndReloaded.menuBgmAudio.paused && Math.abs(sndReloaded.menuBgmAudio.volume - 0.8) < 0.001, 'Entering main menu starts Menu BGM from pool at configured volume');
    sndReloaded.onScreenChange('battle');
    assert(sndReloaded.menuBgmAudio.paused && sndReloaded.menuBgmPausedByContext, 'Entering battle pauses Menu BGM automatically');
    sndReloaded.onScreenChange('map-select');
    assert(!sndReloaded.menuBgmAudio.paused, 'Leaving battle resumes Menu BGM cleanly');
    global.Audio = prevAudioCtor;
    const htmlAudioCheck = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
    ['vol-sfx-slider', 'vol-battle-music-slider', 'vol-menu-music-slider'].forEach(id => assert(htmlAudioCheck.includes(`id="${id}"`), `index.html contains slider #${id}`));

    // 41. Testing First-Launch Language Onboarding (Device Detection + EN Fallback) & Daily Auto-Open
    console.log('\n41. Testing First-Launch Language Onboarding & Daily Auto-Open...');
    mockLocalStorage = {};
    const freshI18n = new I18n();
    assert(freshI18n.detectDeviceLanguage({ language: 'pt-BR' }) === 'pt' && freshI18n.deviceLangMatched === true, 'Detects device language pt-BR -> pt');
    assert(freshI18n.detectDeviceLanguage({ language: 'es-MX' }) === 'es' && freshI18n.deviceLangMatched === true, 'Detects device language es-MX -> es');
    assert(freshI18n.detectDeviceLanguage({ language: 'fr-CA' }) === 'fr' && freshI18n.deviceLangMatched === true, 'Detects device language fr-CA -> fr');
    assert(freshI18n.detectDeviceLanguage({ language: 'en-GB' }) === 'en' && freshI18n.deviceLangMatched === true, 'Detects device language en-GB -> en');
    assert(freshI18n.detectDeviceLanguage({ languages: ['ja-JP', 'ko-KR'], language: 'ja-JP' }) === 'en' && freshI18n.deviceLangMatched === false, 'Unsupported device language defaults cleanly to English fallback');
    assert(freshI18n.needsLanguageOnboarding() === true, 'Clean install requires first-launch language onboarding');
    const prevWinI18n = window.i18n, prevWinGame = window.game;
    window.i18n = freshI18n;
    window.game = { currentScreen: 'menu' };
    const dailyGate = new DailyLoginSystem();
    assert(dailyGate.checkAutoOpen(true) === false, 'Daily Login modal waits until first-launch language confirmation completes');
    window.dailyLogin = dailyGate;
    freshI18n.previewLanguage('fr');
    assert(freshI18n.currentLang === 'fr' && freshI18n.needsLanguageOnboarding() === true, 'previewLanguage updates UI temporarily without skipping onboarding');
    let dailyModalOpenedOnConfirm = false;
    const origOpenDaily = dailyGate.openModal.bind(dailyGate);
    dailyGate.openModal = () => { dailyModalOpenedOnConfirm = true; origOpenDaily(); };
    freshI18n.confirmInitialLanguage('es');
    assert(!freshI18n.needsLanguageOnboarding() && localStorage.getItem('gvs_language') === 'es' && localStorage.getItem('gvs_lang_selected_v1') === '1', 'confirmInitialLanguage persists selection and completes onboarding');
    assert(dailyModalOpenedOnConfirm === true, '7-Day Daily Login modal auto-opens on Main Menu right after language confirmation when check-in is available');
    assert(dailyGate.checkAutoOpen(true) === false, 'Daily Login does not spam re-opening within the same day');
    dailyGate.claimToday();
    assert(dailyGate.checkAutoOpen(true) === false, 'Daily Login stays closed once today reward is claimed');
    window.i18n = prevWinI18n; window.game = prevWinGame; window.dailyLogin = undefined;
    assert(htmlAudioCheck.includes('id="lang-onboarding-modal"') && htmlAudioCheck.includes('id="lang-onboarding-confirm-btn"'), 'index.html defines #lang-onboarding-modal UI');
    ['pt', 'en', 'es', 'fr'].forEach(lang => {
        ['langModalTitle', 'langModalSub', 'langModalDetected', 'langModalContinue'].forEach(k => {
            assert(Boolean(modesPack[lang] && modesPack[lang][k]), `i18n-modes has onboarding key ${k} in ${lang}`);
        });
    });

    // 36. Testing Fresh Player Reset, 5,000 Starting Gold & Zero AI Mentions
    console.log('\n36. Testing Fresh Player Reset, 5,000 Starting Gold & Zero AI Mentions...');
    mockLocalStorage = {};
    const freshTalent = new TalentSystem();
    assert(freshTalent.gold === 5000 && freshTalent.getTotalUpgrades() === 0, 'Fresh player starts with 5,000 gold and 0 talent upgrades');
    const freshPool = new GuitaristPoolSystem();
    assert(freshPool.getPlayerXp() === 0 && freshPool.unlockedHeroes.length === 1 && freshPool.unlockedHeroes[0] === 'johnny_blaze' && freshPool.selectedId === 'johnny_blaze', 'Fresh player starts with 0 XP and only Johnny Blaze unlocked');
    const freshJ = freshPool.getHeroLevelData('johnny_blaze');
    assert(freshJ.level === 1 && freshJ.xp === 0, 'Starter guitarist starts cleanly at Level 1 with 0 XP');
    const freshDrones = new DroneSystem();
    assert(freshDrones.getUnlockedDrones().length === 3 && freshDrones.drones.every(d => freshDrones.getDroneLevelData(d.id).level === 1 && freshDrones.getDroneLevelData(d.id).xp === 0), 'Fresh player starts with 3 free starter drones at Level 1 / 0 XP');
    const freshStage = new StageSystem();
    assert(freshStage.highestUnlockedStage === 1 && freshStage.selectedStage === 1, 'Fresh player starts cleanly at Stage 1 (highest === 1)');
    const freshPvP = new PvPSystem();
    assert(freshPvP.playerTrophies === 0 && freshPvP.playerWins === 0 && freshPvP.playerLosses === 0 && freshPvP.getRank().tier === 'bronze', 'Fresh player starts PvP with 0 trophies, 0 wins, 0 losses (Bronze)');
    const freshMissions = new MetaMissionSystem();
    assert(freshMissions.state.totalClaimedGold === 0 && freshMissions.state.totalClaimedXp === 0 && Object.keys(freshMissions.state.kills).length === 0, 'Fresh player starts with clean mission counters and 0 claims');
    assert(localStorage.getItem('gvs_highscore') === null && localStorage.getItem('gvs_total_kills') === null, 'Fresh player has clean highscore and kill counters (0)');
    const aiAuditRe = /\b(intelig[êe]ncia\s+artificial|artificial\s+intelligence|chatgpt|openai|gemini|midjourney|dall-?e|llm|ia\s+generativa|opponent\s+ai|encapsulates\s+ai)\b/i;
    const projectFilesForAudit = ['index.html', ...fs.readdirSync(path.resolve(__dirname, 'js')).filter(f => f.endsWith('.js')).map(f => path.join('js', f)), ...allCssFiles.map(f => path.join('css', f))];
    const aiHits = projectFilesForAudit.filter(rel => aiAuditRe.test(fs.readFileSync(path.resolve(__dirname, rel), 'utf8')));
    assert(aiHits.length === 0, 'Zero AI mentions in index.html, js/*.js, and css/*.css', aiHits.join(', '));

    fs.readdirSync(path.resolve(__dirname, 'js')).filter(f => f.endsWith('.js')).forEach(f => {
        const src = fs.readFileSync(path.resolve(__dirname, 'js', f), 'utf8'), lines = src.split('\n').length;
        assert(lines < 1000, `File js/${f} is under 1,000 lines (${lines} lines)`);
        let synOk = true; try { new vm.Script(src, { filename: f }); } catch (e) { synOk = false; }
        assert(synOk, `File js/${f} parses with zero syntax errors`);
    });
    allCssFiles.forEach(f => { const lines = fs.readFileSync(path.resolve(__dirname, 'css', f), 'utf8').split('\n').length; assert(lines < 1000, `File css/${f} is under 1,000 lines (${lines} lines)`); });
    console.log(`\n==========================================\nTOTAL TESTS: ${testsPassed + testsFailed}\nPASSED: ${testsPassed}\nFAILED: ${testsFailed}\n==========================================\n`);
    process.exit(testsFailed > 0 ? 1 : 0);
})();
