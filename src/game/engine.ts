import type { SoundSynth } from '../audio/soundSynth';
import {
  BOSS_HOVER_Y,
  BULLET_RADIUS,
  BULLET_SPEED,
  FIRE_COOLDOWN_SEC,
  getFuelDrainRate,
  INVULNERABLE_DURATION_SEC,
  MAX_AMMO,
  MAX_FUEL,
  MAX_SHIELD,
  PLAYER_MAX_Y,
  PLAYER_MIN_Y,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_START_Y,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
} from './constants';
import { GameInputController } from './input';
import { getBossHpForSector, getSectorTheme, pickEnemyKindForSector } from './missionDirector';
import { GameRenderer } from './renderer';
import { advanceSkyPhase, sampleSkyPalette } from './skyTransition';
import {
  DOUBLE_LASER_DURATION_SEC,
  getStarPowerProgress,
  STAR_POWER_STEP_SCORE,
} from './starRewards';
import type {
  BackgroundLayerItem,
  Bullet,
  Enemy,
  FloatingText,
  GameConfig,
  HudSnapshot,
  Particle,
  PlayerShip,
  ResourceShortageKind,
  SectorTheme,
  StarPickup,
} from './types';

export interface GameEngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onResourceShortage: (kind: ResourceShortageKind) => void;
  onSectorCleared: (newSector: number, sectorName: string) => void;
  onActiveTick?: (deltaSec: number) => void;
}

export class MathFighterEngine {
  private renderer: GameRenderer;
  private input: GameInputController;
  private sound: SoundSynth;
  private callbacks: GameEngineCallbacks;

  private config: GameConfig;
  private theme: SectorTheme;
  private player: PlayerShip;
  private bullets: Bullet[] = [];
  private enemies: Enemy[] = [];
  private pickups: StarPickup[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private stars: BackgroundLayerItem[] = [];
  private clouds: BackgroundLayerItem[] = [];

  private nextEntityId = 1;
  private score = 0;
  private nextStarPowerScore = STAR_POWER_STEP_SCORE;
  private combo = 0;
  private sector = 1;
  private sectorDefeated = 0;
  private bossSpawned = false;
  private spawnTimer = 0.8;
  private ammoDepletionDelay = -1;
  private timeSec = 0;
  private currentSkyPhase = 0;
  private hudEmitTimer = 0;

  private running = false;
  private paused = true;
  private preflightMode = true;
  private rafId: number | null = null;
  private lastTimestamp = 0;

  constructor(
    canvas: HTMLCanvasElement,
    sound: SoundSynth,
    initialConfig: GameConfig,
    callbacks: GameEngineCallbacks
  ) {
    this.renderer = new GameRenderer(canvas);
    this.input = new GameInputController(canvas);
    this.sound = sound;
    this.callbacks = callbacks;
    this.config = { ...initialConfig };
    this.theme = getSectorTheme(1, this.config.gradePreset);
    this.player = this.createInitialPlayer();
    this.initBackground();
    this.renderFrame();
  }

  private createInitialPlayer(): PlayerShip {
    return {
      x: VIRTUAL_WIDTH / 2,
      y: PLAYER_START_Y,
      vx: 0,
      vy: 0,
      radius: PLAYER_RADIUS,
      colorKey: this.config.colorKey,
      fuel: 0,
      ammo: 0,
      shield: MAX_SHIELD,
      maxShield: MAX_SHIELD,
      fireCooldown: 0,
      invulnerableTimer: 0,
      doubleLaserTimer: 0,
      thrusterPhase: 0,
    };
  }

  private initBackground(): void {
    this.stars = Array.from({ length: 42 }, () => ({
      x: Math.random() * VIRTUAL_WIDTH,
      y: Math.random() * VIRTUAL_HEIGHT,
      size: 1 + Math.random() * 2.2,
      speed: 18 + Math.random() * 35,
      alpha: 0.4 + Math.random() * 0.6,
    }));

    this.clouds = Array.from({ length: 8 }, (_, idx) => ({
      x: Math.random() * VIRTUAL_WIDTH,
      y: (idx / 8) * VIRTUAL_HEIGHT,
      size: 26 + Math.random() * 28,
      speed: 26 + Math.random() * 28,
      alpha: 0.35,
    }));
  }

  setConfig(config: Partial<GameConfig>): void {
    this.config = { ...this.config, ...config };
    this.player.colorKey = this.config.colorKey;
    this.theme = getSectorTheme(this.sector, this.config.gradePreset);
  }

  setExternalFireHeld(held: boolean): void {
    this.input.setExternalFireHeld(held);
  }

  handleResize(): void {
    this.renderer.resize();
    this.renderFrame();
  }

  resetForNewMission(config: GameConfig): void {
    this.config = { ...config };
    this.sector = 1;
    this.sectorDefeated = 0;
    this.bossSpawned = false;
    this.score = 0;
    this.nextStarPowerScore = STAR_POWER_STEP_SCORE;
    this.combo = 0;
    this.spawnTimer = 0.7;
    this.ammoDepletionDelay = -1;
    this.currentSkyPhase = 0;
    this.theme = getSectorTheme(1, this.config.gradePreset);
    this.player = this.createInitialPlayer();
    this.bullets = [];
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
    this.floatingTexts = [];
    this.preflightMode = true;
    this.paused = true;
    this.input.setActive(false);
    this.emitHud();
    this.startLoop();
  }

  applyPreflightSupplies(fuel: number, ammo: number): void {
    this.player.fuel = Math.min(MAX_FUEL, Math.max(0, fuel));
    this.player.ammo = Math.min(MAX_AMMO, Math.max(0, ammo));
    this.player.shield = MAX_SHIELD;
    this.player.invulnerableTimer = 1.0;
    this.preflightMode = false;
    this.paused = false;
    this.input.setActive(true);
    this.ammoDepletionDelay = -1;
    this.spawnBurst(this.player.x, this.player.y + 20, '#fde047', 16, 'star');
    this.addFloatingText(this.player.x, this.player.y - 36, 'Lepas Landas!', '#fef08a');
    this.sound.playTakeOff();
    this.emitHud();
  }

  refillFuel(amount: number): void {
    this.player.fuel = Math.min(MAX_FUEL, this.player.fuel + amount);
    this.player.invulnerableTimer = Math.max(this.player.invulnerableTimer, INVULNERABLE_DURATION_SEC);
    this.spawnBurst(this.player.x, this.player.y, '#fb923c', 14, 'star');
    this.addFloatingText(this.player.x, this.player.y - 34, '⛽ Bahan Bakar Penuh!', '#fdba74');
    this.emitHud();
  }

  refillAmmo(amount: number): void {
    this.player.ammo = Math.min(MAX_AMMO, this.player.ammo + amount);
    this.ammoDepletionDelay = -1;
    this.player.invulnerableTimer = Math.max(this.player.invulnerableTimer, INVULNERABLE_DURATION_SEC);
    this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 14, 'star');
    this.addFloatingText(this.player.x, this.player.y - 34, '⚡ Amunisi Penuh!', '#7dd3fc');
    this.emitHud();
  }

  repairShield(): void {
    this.player.shield = MAX_SHIELD;
    this.player.invulnerableTimer = INVULNERABLE_DURATION_SEC * 1.4;
    // Gently push nearby enemies away so resuming feels fair
    for (const e of this.enemies) {
      if (e.y > VIRTUAL_HEIGHT * 0.55) {
        e.y = Math.min(e.y, VIRTUAL_HEIGHT * 0.42);
      }
    }
    this.spawnBurst(this.player.x, this.player.y, '#4ade80', 18, 'star');
    this.addFloatingText(this.player.x, this.player.y - 36, '🛡️ Perisai Pulih!', '#86efac');
    this.emitHud();
  }

  pause(): void {
    this.paused = true;
    this.input.setActive(false);
  }

  resume(): void {
    if (this.preflightMode) return;
    this.paused = false;
    this.input.setActive(true);
    this.lastTimestamp = performance.now();
    this.startLoop();
  }

  isPaused(): boolean {
    return this.paused;
  }

  getHudSnapshot(): HudSnapshot {
    const starProg = getStarPowerProgress(this.score);
    return {
      score: this.score,
      sector: this.sector,
      sectorName: this.theme.name,
      sectorProgress: Math.min(this.sectorDefeated, this.theme.enemiesToClear),
      sectorGoal: this.theme.enemiesToClear,
      fuel: Math.round(this.player.fuel),
      ammo: this.player.ammo,
      shield: this.player.shield,
      maxShield: this.player.maxShield,
      combo: this.combo,
      isBossActive: this.enemies.some((e) => e.kind === 'boss'),
      doubleLaserSec: Math.ceil(this.player.doubleLaserTimer),
      starPowerPct: starProg.progressPct,
    };
  }

  private startLoop(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    const tick = (ts: number): void => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0, (ts - this.lastTimestamp) / 1000));
      this.lastTimestamp = ts;
      this.timeSec += dt;

      this.updateBackground(dt, this.paused ? 0.25 : 1);

      // Smoothly interpolate day-to-night sky across sector progression
      const progressRatio = Math.min(
        1,
        this.sectorDefeated / Math.max(1, this.theme.enemiesToClear)
      );
      const targetSkyPhase = this.sector - 1 + progressRatio * 0.85;
      this.currentSkyPhase = advanceSkyPhase(this.currentSkyPhase, targetSkyPhase, dt);

      if (!this.paused && !this.preflightMode) {
        this.updateGameplay(dt);
        if (!this.paused) {
          this.callbacks.onActiveTick?.(dt);
        }
      } else {
        this.updateEffects(dt);
      }

      this.renderFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private updateBackground(dt: number, speedScale: number): void {
    for (const s of this.stars) {
      s.y += s.speed * speedScale * dt;
      if (s.y > VIRTUAL_HEIGHT + 6) {
        s.y = -6;
        s.x = Math.random() * VIRTUAL_WIDTH;
      }
    }
    for (const c of this.clouds) {
      c.y += c.speed * speedScale * dt;
      if (c.y > VIRTUAL_HEIGHT + c.size * 2) {
        c.y = -c.size * 2;
        c.x = Math.random() * VIRTUAL_WIDTH;
      }
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateGameplay(dt: number): void {
    const snap = this.input.getSnapshot();

    // 1. Move player (Hybrid: Relative Drag + Tap-to-Glide + Keyboard)
    const prevX = this.player.x;
    const prevY = this.player.y;
    if (snap.dragDeltaX !== 0 || snap.dragDeltaY !== 0) {
      this.player.x += snap.dragDeltaX;
      this.player.y += snap.dragDeltaY;
    } else if (snap.moveX !== 0 || snap.moveY !== 0) {
      this.player.x += snap.moveX * PLAYER_SPEED * dt;
      this.player.y += snap.moveY * PLAYER_SPEED * dt;
    } else if (snap.tapTarget) {
      const dx = snap.tapTarget.x - this.player.x;
      const dy = snap.tapTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      const step = PLAYER_SPEED * 1.2 * dt;
      if (dist <= Math.max(6, step)) {
        this.player.x = snap.tapTarget.x;
        this.player.y = snap.tapTarget.y;
        this.input.clearTapTarget();
      } else {
        this.player.x += (dx / dist) * step;
        this.player.y += (dy / dist) * step;
      }
    }

    this.player.x = Math.max(30, Math.min(VIRTUAL_WIDTH - 30, this.player.x));
    this.player.y = Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, this.player.y));
    this.player.vx = dt > 0 ? (this.player.x - prevX) / dt : 0;
    this.player.vy = dt > 0 ? (this.player.y - prevY) / dt : 0;

    if (this.player.invulnerableTimer > 0) {
      this.player.invulnerableTimer = Math.max(0, this.player.invulnerableTimer - dt);
    }
    if (this.player.doubleLaserTimer > 0) {
      this.player.doubleLaserTimer = Math.max(0, this.player.doubleLaserTimer - dt);
    }
    if (this.player.fireCooldown > 0) {
      this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);
    }

    // 2. Research-aligned fuel consumption scaled by grade preset
    const isMoving = Math.hypot(this.player.vx, this.player.vy) > 25;
    const drain = getFuelDrainRate(this.config.gradePreset, isMoving);
    this.player.fuel = Math.max(0, this.player.fuel - drain * dt);

    if (this.player.fuel <= 0) {
      this.pause();
      this.emitHud();
      this.callbacks.onResourceShortage('fuel');
      return;
    }

    // 3. Firing logic (manual fire via Space or TEMBAK button)
    if (snap.fireHeld && this.player.fireCooldown <= 0) {
      if (this.player.ammo > 0) {
        this.spawnBullet();
        this.player.ammo -= 1;
        this.player.fireCooldown = FIRE_COOLDOWN_SEC;
        this.sound.playLaser();
        if (this.player.ammo === 0) {
          this.ammoDepletionDelay = 0.22;
        }
      } else {
        this.pause();
        this.emitHud();
        this.callbacks.onResourceShortage('ammo');
        return;
      }
    }

    if (this.ammoDepletionDelay >= 0) {
      this.ammoDepletionDelay -= dt;
      if (this.ammoDepletionDelay <= 0 && this.player.ammo <= 0) {
        this.ammoDepletionDelay = -1;
        this.pause();
        this.emitHud();
        this.callbacks.onResourceShortage('ammo');
        return;
      }
    }

    // 4. Spawn enemies / boss
    this.updateSpawner(dt);

    // 5. Update bullets
    for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
      const b = this.bullets[i];
      b.y += b.vy * dt;
      if (b.y < -20) {
        this.bullets.splice(i, 1);
      }
    }

    // 6. Update enemies & collisions
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (e.kind === 'boss') {
        if (e.y < BOSS_HOVER_Y) {
          e.y += 115 * dt;
        } else {
          e.x += e.vx * dt;
          if (e.x < 78) {
            e.x = 78;
            e.vx = Math.abs(e.vx);
          } else if (e.x > VIRTUAL_WIDTH - 78) {
            e.x = VIRTUAL_WIDTH - 78;
            e.vx = -Math.abs(e.vx);
          }
        }
      } else {
        e.y += e.vy * dt;
        e.x += Math.sin(this.timeSec * 2.5 + e.wobblePhase) * e.wobbleAmp * dt;
        e.x = Math.max(e.radius + 10, Math.min(VIRTUAL_WIDTH - e.radius - 10, e.x));
      }

      // Remove non-boss enemies that flew past bottom
      if (e.kind !== 'boss' && e.y > VIRTUAL_HEIGHT + e.radius + 30) {
        this.enemies.splice(i, 1);
        continue;
      }

      // Bullet vs Enemy collision
      let destroyed = false;
      for (let j = this.bullets.length - 1; j >= 0; j -= 1) {
        const b = this.bullets[j];
        const dist = Math.hypot(b.x - e.x, b.y - e.y);
        if (dist <= b.radius + e.radius) {
          this.bullets.splice(j, 1);
          e.hp -= 1;
          e.hitFlash = 0.09;
          this.spawnBurst(b.x, b.y, '#fef08a', 5, 'circle');
          if (e.hp <= 0) {
            this.handleEnemyDestroyed(e, i);
            destroyed = true;
            break;
          }
        }
      }
      if (destroyed) continue;

      // Enemy vs Player collision
      const playerDist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if (playerDist < this.player.radius + e.radius * 0.85) {
        if (this.player.invulnerableTimer <= 0) {
          this.player.shield = Math.max(0, this.player.shield - 1);
          this.player.invulnerableTimer = INVULNERABLE_DURATION_SEC;
          this.combo = 0;
          this.sound.playShieldHit();
          this.spawnBurst(this.player.x, this.player.y, '#fca5a5', 14, 'circle');
          this.addFloatingText(this.player.x, this.player.y - 30, 'Perisai -1', '#fca5a5');

          if (e.kind !== 'boss') {
            this.enemies.splice(i, 1);
          }

          if (this.player.shield <= 0) {
            this.pause();
            this.emitHud();
            this.callbacks.onResourceShortage('shield');
            return;
          }
        }
      }
    }

    // 7. Update pickups
    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const p = this.pickups[i];
      p.y += p.vy * dt;
      if (p.y > VIRTUAL_HEIGHT + 30) {
        this.pickups.splice(i, 1);
        continue;
      }
      const d = Math.hypot(this.player.x - p.x, this.player.y - p.y);
      if (d < this.player.radius + p.radius + 8) {
        this.collectPickup(p);
        this.pickups.splice(i, 1);
      }
    }

    // 8. Effects & HUD emit
    this.updateEffects(dt);
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private spawnBullet(): void {
    if (this.player.doubleLaserTimer > 0) {
      this.bullets.push(
        {
          id: this.nextEntityId++,
          x: this.player.x - 13,
          y: this.player.y - 22,
          vy: -BULLET_SPEED,
          radius: BULLET_RADIUS,
          color: '#38bdf8',
        },
        {
          id: this.nextEntityId++,
          x: this.player.x + 13,
          y: this.player.y - 22,
          vy: -BULLET_SPEED,
          radius: BULLET_RADIUS,
          color: '#fde047',
        }
      );
      return;
    }

    this.bullets.push({
      id: this.nextEntityId++,
      x: this.player.x,
      y: this.player.y - 28,
      vy: -BULLET_SPEED,
      radius: BULLET_RADIUS,
      color: '#fde047',
    });
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score >= this.nextStarPowerScore) {
      while (this.score >= this.nextStarPowerScore) {
        this.nextStarPowerScore += STAR_POWER_STEP_SCORE;
      }
      this.triggerStarPower();
    }
  }

  private triggerStarPower(): void {
    this.player.doubleLaserTimer = Math.max(
      this.player.doubleLaserTimer,
      DOUBLE_LASER_DURATION_SEC
    );
    let restoredShield = false;
    if (this.player.shield < this.player.maxShield) {
      this.player.shield += 1;
      restoredShield = true;
    }
    this.sound.playStarPower();
    this.spawnBurst(this.player.x, this.player.y, '#fde047', 20, 'star');
    this.addFloatingText(
      this.player.x,
      this.player.y - 44,
      restoredShield ? '🌟 Star Power! Perisai +1 & Laser Kembar!' : '🌟 Star Power! Laser Kembar!',
      '#fef08a'
    );
  }

  private updateSpawner(dt: number): void {
    const bossActive = this.enemies.some((e) => e.kind === 'boss');
    if (bossActive) return;

    // If quota reached and sector has boss, spawn boss once!
    if (this.sectorDefeated >= this.theme.enemiesToClear) {
      if (this.theme.hasBoss && !this.bossSpawned) {
        this.spawnBoss();
        return;
      }
      if (!this.theme.hasBoss) {
        this.advanceSector();
        return;
      }
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 6) {
      this.spawnRegularEnemy();
      this.spawnTimer = this.theme.spawnIntervalSec * (0.85 + Math.random() * 0.35);
    }
  }

  private spawnRegularEnemy(): void {
    const kind = pickEnemyKindForSector(this.sector);
    const speedMult = this.theme.speedMultiplier;
    const radius = kind === 'asteroid' ? 23 : kind === 'drone' ? 21 : 24;
    const hp = kind === 'ufo' && this.sector >= 3 ? 2 : 1;
    const baseSpeed = kind === 'asteroid' ? 92 : kind === 'drone' ? 112 : 102;
    const x = 44 + Math.random() * (VIRTUAL_WIDTH - 88);

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      x,
      y: -radius - 10,
      vx: 0,
      vy: baseSpeed * speedMult * (0.9 + Math.random() * 0.22),
      radius,
      hp,
      maxHp: hp,
      scoreValue: kind === 'ufo' ? 30 : kind === 'drone' ? 20 : 15,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleAmp: kind === 'asteroid' ? 14 : kind === 'drone' ? 42 : 70,
      hue: kind === 'asteroid' ? 28 + Math.random() * 20 : Math.floor(Math.random() * 360),
      hitFlash: 0,
    });
  }

  private spawnBoss(): void {
    this.bossSpawned = true;
    const hp = getBossHpForSector(this.sector, this.config.gradePreset);
    this.enemies.push({
      id: this.nextEntityId++,
      kind: 'boss',
      x: VIRTUAL_WIDTH / 2,
      y: -60,
      vx: 95 * this.theme.speedMultiplier,
      vy: 0,
      radius: 44,
      hp,
      maxHp: hp,
      scoreValue: 150,
      wobblePhase: 0,
      wobbleAmp: 0,
      hue: 350,
      hitFlash: 0,
    });
    this.addFloatingText(VIRTUAL_WIDTH / 2, BOSS_HOVER_Y + 75, '✨ Mini-Boss Muncul! ✨', '#fde047');
  }

  private handleEnemyDestroyed(enemy: Enemy, index: number): void {
    this.enemies.splice(index, 1);
    this.combo += 1;
    const comboBonus = Math.min(25, Math.floor(this.combo / 3) * 5);
    const gained = enemy.scoreValue + comboBonus;
    this.addScore(gained);
    this.sound.playPop();

    const burstColor = enemy.kind === 'boss' ? '#fde047' : `hsl(${enemy.hue}, 88%, 68%)`;
    this.spawnBurst(enemy.x, enemy.y, burstColor, enemy.kind === 'boss' ? 28 : 12, 'star');
    this.addFloatingText(enemy.x, enemy.y, `+${gained}`, '#fef08a');

    // Chance to drop bonus star or mini supply
    if (enemy.kind === 'boss' || Math.random() < 0.32) {
      const roll = Math.random();
      const kind: StarPickup['kind'] =
        roll < 0.65 ? 'star' : roll < 0.83 ? 'fuel_drop' : 'ammo_drop';
      this.pickups.push({
        id: this.nextEntityId++,
        x: enemy.x,
        y: enemy.y,
        vy: 105,
        radius: 14,
        kind,
        pulse: Math.random() * Math.PI * 2,
      });
    }

    if (enemy.kind === 'boss') {
      this.advanceSector();
    } else {
      this.sectorDefeated += 1;
      if (this.sectorDefeated >= this.theme.enemiesToClear && !this.theme.hasBoss) {
        this.advanceSector();
      }
    }
    this.emitHud();
  }

  private advanceSector(): void {
    this.sector += 1;
    this.sectorDefeated = 0;
    this.bossSpawned = false;
    this.theme = getSectorTheme(this.sector, this.config.gradePreset);
    this.addScore(50);
    this.sound.playSectorClear();
    this.addFloatingText(
      VIRTUAL_WIDTH / 2,
      VIRTUAL_HEIGHT * 0.38,
      `Sektor ${this.sector}: ${this.theme.name}!`,
      '#fde047'
    );
    this.callbacks.onSectorCleared(this.sector, this.theme.name);
  }

  private collectPickup(p: StarPickup): void {
    this.sound.playCorrect();
    if (p.kind === 'star') {
      this.addScore(35);
      this.addFloatingText(p.x, p.y, '⭐ +35', '#fde047');
    } else if (p.kind === 'fuel_drop') {
      this.player.fuel = Math.min(MAX_FUEL, this.player.fuel + 10);
      this.addFloatingText(p.x, p.y, '⛽ +10%', '#fdba74');
    } else {
      this.player.ammo = Math.min(MAX_AMMO, this.player.ammo + 4);
      this.addFloatingText(p.x, p.y, '⚡ +4', '#7dd3fc');
    }
    this.spawnBurst(p.x, p.y, '#ffffff', 8, 'star');
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    shape: 'circle' | 'star'
  ): void {
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 65 + Math.random() * 145;
      const maxLife = 0.35 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: maxLife,
        maxLife,
        size: 3 + Math.random() * 4.5,
        color: i % 3 === 0 ? '#ffffff' : color,
        shape,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x: Math.max(90, Math.min(VIRTUAL_WIDTH - 90, x)),
      y,
      vy: -42,
      life: 1.15,
      maxLife: 1.15,
      text,
      color,
    });
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate(this.getHudSnapshot());
  }

  private renderFrame(): void {
    this.renderer.render({
      sky: sampleSkyPalette(this.currentSkyPhase),
      stars: this.stars,
      clouds: this.clouds,
      player: this.player,
      bullets: this.bullets,
      enemies: this.enemies,
      pickups: this.pickups,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      timeSec: this.timeSec,
      preflightMode: this.preflightMode,
    });
  }

  destroy(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.input.destroy();
  }
}
