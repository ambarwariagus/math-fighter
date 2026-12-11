import { SHIP_COLORS } from '../storage/profileStore';
import { VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from './constants';
import type { SkyVisualState } from './skyTransition';
import type {
  BackgroundLayerItem,
  Bullet,
  Enemy,
  EnemyBullet,
  FloatingText,
  Particle,
  PlayerShip,
  StarPickup,
} from './types';

export interface RenderState {
  sky: SkyVisualState;
  stars: BackgroundLayerItem[];
  clouds: BackgroundLayerItem[];
  player: PlayerShip;
  bullets: Bullet[];
  enemyBullets: EnemyBullet[];
  enemies: Enemy[];
  pickups: StarPickup[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  timeSec: number;
  shakeIntensity: number;
  preflightMode: boolean;
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export class GameRenderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is not available.');
    }
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(VIRTUAL_WIDTH * this.dpr);
    this.canvas.height = Math.round(VIRTUAL_HEIGHT * this.dpr);
  }

  render(state: RenderState): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    if (state.shakeIntensity > 0) {
      const sx = Math.sin(state.timeSec * 55) * state.shakeIntensity;
      const sy = Math.cos(state.timeSec * 47) * state.shakeIntensity * 0.7;
      ctx.translate(sx, sy);
    }

    // 1. Smooth 3-stop sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_HEIGHT);
    skyGrad.addColorStop(0, state.sky.skyTop);
    skyGrad.addColorStop(0.55, state.sky.skyMid);
    skyGrad.addColorStop(1, state.sky.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

    // 1b. Soft horizon glow (warm sunset / aurora wash)
    if (state.sky.horizonGlowAlpha > 0.02) {
      const glow = ctx.createRadialGradient(
        VIRTUAL_WIDTH * 0.5,
        VIRTUAL_HEIGHT * 0.88,
        24,
        VIRTUAL_WIDTH * 0.5,
        VIRTUAL_HEIGHT * 0.88,
        VIRTUAL_WIDTH * 0.95
      );
      glow.addColorStop(0, state.sky.horizonGlowColor);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    }

    // 1c. Smoothly setting Sun (Morning -> Afternoon -> Dusk)
    if (state.sky.sunAlpha > 0.02) {
      this.drawSun(ctx, VIRTUAL_WIDTH * 0.78, state.sky.sunY, state.sky.sunAlpha);
    }

    // 1d. Smoothly rising Crescent Moon (Dusk -> Starry Night -> Space)
    if (state.sky.moonAlpha > 0.02) {
      this.drawCrescentMoon(ctx, VIRTUAL_WIDTH * 0.22, state.sky.moonY, state.sky.moonAlpha);
    }

    // 2. Twinkling stars (fade in seamlessly as dusk deepens)
    if (state.sky.starAlpha > 0.02) {
      for (const s of state.stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(state.timeSec * 3 + s.x);
        ctx.fillStyle = `rgba(255, 255, 235, ${s.alpha * state.sky.starAlpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Soft parallax clouds (tinted smoothly by time of day)
    ctx.fillStyle = state.sky.cloudColor;
    for (const c of state.clouds) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.size, 0, Math.PI * 2);
      ctx.arc(c.x + c.size * 0.72, c.y + c.size * 0.14, c.size * 0.75, 0, Math.PI * 2);
      ctx.arc(c.x - c.size * 0.68, c.y + c.size * 0.16, c.size * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Pickups
    for (const p of state.pickups) {
      this.drawPickup(ctx, p, state.timeSec);
    }

    // 5. Bullets (player lasers + enemy energy orbs)
    for (const b of state.bullets) {
      this.drawBullet(ctx, b);
    }
    for (const eb of state.enemyBullets) {
      this.drawEnemyBullet(ctx, eb);
    }

    // 6. Enemies
    for (const e of state.enemies) {
      this.drawEnemy(ctx, e, state.timeSec);
    }

    // 7. Player ship
    this.drawPlayerShip(ctx, state.player, state.timeSec, state.preflightMode);

    // 8. Particles
    for (const pt of state.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.shape === 'star') {
        drawFivePointStar(ctx, pt.x, pt.y, pt.size, pt.size * 0.46);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 9. Floating score / reward texts
    for (const ft of state.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 18px Lexend, Andika, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawSun(ctx: CanvasRenderingContext2D, x: number, y: number, alpha: number): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    const halo = ctx.createRadialGradient(x, y, 16, x, y, 76);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    halo.addColorStop(0.5, 'rgba(253, 186, 116, 0.28)');
    halo.addColorStop(1, 'rgba(253, 186, 116, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 76, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawCrescentMoon(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    alpha: number
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;

    const halo = ctx.createRadialGradient(x, y, 12, x, y, 58);
    halo.addColorStop(0, 'rgba(254, 249, 195, 0.42)');
    halo.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 58, 0, Math.PI * 2);
    ctx.fill();

    // Draw crisp crescent using path arcs (cleanly works over any gradient sky)
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0.25 * Math.PI, 1.75 * Math.PI, false);
    ctx.quadraticCurveTo(x - 4, y, x + 22 * Math.cos(0.25 * Math.PI), y + 22 * Math.sin(0.25 * Math.PI));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawBullet(ctx: CanvasRenderingContext2D, b: Bullet): void {
    ctx.save();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.radius * 1.5, b.radius * 2.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.radius * 0.85, b.radius * 1.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y - 2, b.radius * 0.42, b.radius * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawEnemyBullet(ctx: CanvasRenderingContext2D, eb: EnemyBullet): void {
    const pulseR = eb.radius * (1.28 + 0.16 * Math.sin(eb.pulse));
    ctx.save();
    // Outer warning glow (distinct magenta-rose orb vs player yellow/blue laser)
    ctx.fillStyle = 'rgba(244, 63, 94, 0.36)';
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, pulseR * 1.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = eb.color;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, eb.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eb.x - 1.5, eb.y - 1.5, eb.radius * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPickup(ctx: CanvasRenderingContext2D, p: StarPickup, timeSec: number): void {
    ctx.save();
    const scale = 1 + 0.1 * Math.sin(timeSec * 6 + p.pulse);
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    if (p.kind === 'star') {
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 2;
      drawFivePointStar(ctx, 0, 0, p.radius, p.radius * 0.48);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'fuel_drop') {
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 14px Lexend, Andika, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⛽', 0, 1);
    } else if (p.kind === 'ammo_drop') {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 14px Lexend, Andika, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', 0, 1);
    } else if (p.kind === 'shield_drop') {
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 14px Lexend, Andika, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛡️', 0, 1);
    } else {
      ctx.fillStyle = '#8b5cf6';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 14px Lexend, Andika, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🧲', 0, 1);
    }

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, timeSec: number): void {
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;

    if (e.kind === 'asteroid') {
      ctx.rotate(timeSec * 0.7 + e.wobblePhase);
      ctx.fillStyle = flash ? '#ffffff' : `hsl(${e.hue}, 38%, 55%)`;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const sides = 8;
      for (let i = 0; i < sides; i += 1) {
        const ang = (Math.PI * 2 * i) / sides;
        const jitter = i % 2 === 0 ? 1 : 0.84;
        const rx = Math.cos(ang) * e.radius * jitter;
        const ry = Math.sin(ang) * e.radius * jitter;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cute craters (plus glowing fracture lines on Splitter asteroids)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.arc(-e.radius * 0.25, -e.radius * 0.15, e.radius * 0.2, 0, Math.PI * 2);
      ctx.arc(e.radius * 0.28, e.radius * 0.22, e.radius * 0.14, 0, Math.PI * 2);
      ctx.fill();
      if (e.behavior === 'splitter') {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-e.radius * 0.55, -e.radius * 0.2);
        ctx.lineTo(0, 2);
        ctx.lineTo(e.radius * 0.52, -e.radius * 0.18);
        ctx.moveTo(0, 2);
        ctx.lineTo(-e.radius * 0.12, e.radius * 0.55);
        ctx.stroke();
      }
    } else if (e.kind === 'drone') {
      // Friendly round mechanical drone with eyes (Seeker: amber ring, Armored 2-HP: cyan shield ring)
      if (e.behavior === 'seeker') {
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.maxHp > 1) {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = flash ? '#ffffff' : `hsl(${e.hue}, 82%, 58%)`;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Propeller wings
      const propW = 10 + Math.abs(Math.sin(timeSec * 16 + e.id)) * 10;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-propW, -e.radius - 4);
      ctx.lineTo(propW, -e.radius - 4);
      ctx.stroke();

      // Cute eyes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-e.radius * 0.32, -2, 3.6, 0, Math.PI * 2);
      ctx.arc(e.radius * 0.32, -2, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-e.radius * 0.32 - 1, -3, 1.3, 0, Math.PI * 2);
      ctx.arc(e.radius * 0.32 - 1, -3, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'ufo') {
      // Dome
      ctx.fillStyle = flash ? '#ffffff' : '#bae6fd';
      ctx.beginPath();
      ctx.arc(0, -4, e.radius * 0.56, Math.PI, 0);
      ctx.fill();

      // Saucer body
      ctx.fillStyle = flash ? '#ffffff' : `hsl(${e.hue}, 85%, 60%)`;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, e.radius * 1.12, e.radius * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Blinking lights
      for (let i = -1; i <= 1; i += 1) {
        const blink = Math.sin(timeSec * 8 + i * 1.5) > 0;
        ctx.fillStyle = blink ? '#fde047' : '#ffffff';
        ctx.beginPath();
        ctx.arc(i * e.radius * 0.5, 3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Boss: Mega Rainbow Cruiser
      ctx.fillStyle = flash ? '#ffffff' : '#f43f5e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 6, e.radius * 1.2, e.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#ffffff' : '#fde047';
      ctx.beginPath();
      ctx.arc(0, -6, e.radius * 0.62, Math.PI, 0);
      ctx.fill();
      ctx.stroke();

      // Friendly boss face visor (amber glow in Phase 2 when HP <= 50%)
      const isPhase2 = e.hp <= Math.ceil(e.maxHp / 2);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-22, -16, 44, 14, 7);
      ctx.fill();
      ctx.fillStyle = isPhase2 ? '#fb923c' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(-10, -9, 3.5, 0, Math.PI * 2);
      ctx.arc(10, -9, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Telegraphed shot charge glow (0.55–0.7s warning before Boss or UFO fires!)
    if (e.chargeTimer > 0) {
      const chargePulse = 0.55 + 0.45 * Math.sin(timeSec * 28);
      const gunY = e.kind === 'boss' ? 28 : 18;
      ctx.fillStyle = `rgba(254, 240, 138, ${chargePulse * 0.65})`;
      ctx.beginPath();
      ctx.arc(0, gunY, e.kind === 'boss' ? 14 : 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(0, gunY, e.kind === 'boss' ? 7 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // HP Bar for multi-HP enemies & Boss
    if (e.maxHp > 1) {
      const barW = e.kind === 'boss' ? 88 : 38;
      const barH = e.kind === 'boss' ? 8 : 5;
      const bx = e.x - barW / 2;
      const by = e.kind === 'boss' ? e.y - 48 : e.y - e.radius - 13;
      const ratio = Math.max(0, e.hp / e.maxHp);

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, barH, 4);
      ctx.fill();

      ctx.fillStyle = e.kind === 'boss' ? '#facc15' : '#4ade80';
      ctx.beginPath();
      ctx.roundRect(bx, by, barW * ratio, barH, 4);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawPlayerShip(
    ctx: CanvasRenderingContext2D,
    player: PlayerShip,
    timeSec: number,
    preflightMode: boolean
  ): void {
    const palette = SHIP_COLORS[player.colorKey];
    const blinkHide =
      player.invulnerableTimer > 0 && Math.floor(player.invulnerableTimer * 14) % 2 === 0;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Subtle banking tilt when steering left/right
    const tilt = Math.max(-0.18, Math.min(0.18, player.vx / 1400));
    ctx.rotate(tilt);

    if (blinkHide) {
      ctx.globalAlpha = 0.55;
    }

    // Engine flame (only bright when fuel > 0 and not preflight)
    if (!preflightMode && player.fuel > 0) {
      const flameLen = (player.fuel < 20 ? 11 : 20) + Math.sin(timeSec * 36) * 5;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-9, 20);
      ctx.lineTo(0, 20 + flameLen);
      ctx.lineTo(9, 20);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-4.5, 20);
      ctx.lineTo(0, 20 + flameLen * 0.62);
      ctx.lineTo(4.5, 20);
      ctx.closePath();
      ctx.fill();
    }

    // Main wings
    ctx.fillStyle = palette.wing;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(31, 14);
    ctx.lineTo(27, 21);
    ctx.lineTo(8, 15);
    ctx.lineTo(-8, 15);
    ctx.lineTo(-27, 21);
    ctx.lineTo(-31, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tail fins
    ctx.fillStyle = palette.secondary;
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(-14, 24);
    ctx.lineTo(-3, 22);
    ctx.lineTo(3, 22);
    ctx.lineTo(14, 24);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fuselage body
    const bodyGrad = ctx.createLinearGradient(0, -30, 0, 22);
    if (palette.special === 'rainbow') {
      bodyGrad.addColorStop(0, '#f472b6');
      bodyGrad.addColorStop(0.35, '#facc15');
      bodyGrad.addColorStop(0.68, '#4ade80');
      bodyGrad.addColorStop(1, '#38bdf8');
    } else {
      bodyGrad.addColorStop(0, palette.primary);
      bodyGrad.addColorStop(1, palette.secondary);
    }
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.quadraticCurveTo(13, -12, 11, 18);
    ctx.lineTo(0, 23);
    ctx.lineTo(-11, 18);
    ctx.quadraticCurveTo(-13, -12, 0, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Special decals for star-unlocked planes
    if (palette.special === 'galaxy' || palette.special === 'gold') {
      ctx.fillStyle = '#fef08a';
      drawFivePointStar(ctx, -18, 12, 4.5, 2.2);
      ctx.fill();
      drawFivePointStar(ctx, 18, 12, 4.5, 2.2);
      ctx.fill();
    }

    // Cockpit window
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -7, 6.2, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cockpit shine
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-2, -10, 1.8, 3.6, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Golden aura when Star Power (Double Laser) is active
    if (player.doubleLaserTimer > 0) {
      const auraPulse = 0.55 + 0.35 * Math.sin(timeSec * 12);
      ctx.strokeStyle = `rgba(250, 204, 21, ${auraPulse})`;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Star Magnet purple aura ring while magnet pickup is active
    if (player.magnetTimer > 0) {
      const magPulse = 0.45 + 0.35 * Math.sin(timeSec * 10);
      ctx.strokeStyle = `rgba(192, 132, 252, ${magPulse})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Protective bubble glow when invulnerable
    if (player.invulnerableTimer > 0) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Low fuel / low ammo floating hint near ship (auto-sized pill clamped inside viewport)
    if (!preflightMode && (player.fuel <= 20 || player.ammo <= 4)) {
      const pulse = 0.65 + 0.35 * Math.sin(timeSec * 10);
      const isFuelLow = player.fuel <= 20;
      const label = isFuelLow ? '⛽ Bahan Bakar Menipis!' : '⚡ Amunisi Menipis!';
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.font = '700 13px Lexend, Andika, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const padX = 12;
      const pillW = Math.ceil(ctx.measureText(label).width + padX * 2);
      const pillH = 26;
      const pillCenterX = Math.max(
        pillW / 2 + 8,
        Math.min(VIRTUAL_WIDTH - pillW / 2 - 8, player.x)
      );
      const pillY = Math.min(VIRTUAL_HEIGHT - pillH - 12, player.y + 32);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.strokeStyle = isFuelLow ? 'rgba(253, 186, 116, 0.55)' : 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pillCenterX - pillW / 2, pillY, pillW, pillH, pillH / 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isFuelLow ? '#fdba74' : '#7dd3fc';
      ctx.fillText(label, pillCenterX, pillY + pillH / 2 + 0.5);
      ctx.restore();
    }
  }
}
