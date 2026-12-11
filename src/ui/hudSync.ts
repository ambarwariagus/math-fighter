import { MAX_AMMO, MAX_FUEL } from '../game/constants';
import { DOUBLE_LASER_DURATION_SEC } from '../game/starRewards';
import type { HudSnapshot } from '../game/types';

export interface HudViewModel {
  pilotText: string;
  pilotTitle: string;
  scoreText: string;
  fuelPct: number;
  fuelText: string;
  fuelLow: boolean;
  ammoPct: number;
  ammoText: string;
  ammoLow: boolean;
  shieldText: string;
  shieldAriaLabel: string;
  sectorText: string;
  isBossActive: boolean;
  starPowerActive: boolean;
  starPowerIcon: string;
  starPowerBarPct: number;
  starPowerValText: string;
  starPowerAriaLabel: string;
}

export const FUEL_LOW_THRESHOLD_PCT = 22;
export const AMMO_LOW_THRESHOLD = 4;

export function buildHudViewModel(hud: HudSnapshot, pilotName: string): HudViewModel {
  const safeName = pilotName.trim() || 'Pilot';
  const fuelPct = Math.max(0, Math.min(100, Math.round((hud.fuel / MAX_FUEL) * 100)));
  const ammoPct = Math.max(0, Math.min(100, Math.round((hud.ammo / MAX_AMMO) * 100)));
  const fuelLow = fuelPct <= FUEL_LOW_THRESHOLD_PCT;
  const ammoLow = hud.ammo <= AMMO_LOW_THRESHOLD;

  const starPowerActive = hud.doubleLaserSec > 0;
  const starPowerBarPct = starPowerActive
    ? Math.max(0, Math.min(100, Math.round((hud.doubleLaserSec / DOUBLE_LASER_DURATION_SEC) * 100)))
    : Math.max(0, Math.min(100, hud.starPowerPct));

  return {
    pilotText: `✈️ ${safeName} · S${hud.sector}`,
    pilotTitle: `${safeName} — Sektor ${hud.sector}: ${hud.sectorName}`,
    scoreText: `⭐ ${hud.score.toLocaleString('id-ID')}`,
    fuelPct,
    fuelText: `${fuelPct}%`,
    fuelLow,
    ammoPct,
    ammoText: `${hud.ammo}/${MAX_AMMO}`,
    ammoLow,
    shieldText: '🛡️'.repeat(hud.shield) + '🤍'.repeat(Math.max(0, hud.maxShield - hud.shield)),
    shieldAriaLabel: `Perisai ${hud.shield} dari ${hud.maxShield}`,
    sectorText: hud.isBossActive ? '👾 Mini-Boss!' : `🎯 ${hud.sectorProgress}/${hud.sectorGoal}`,
    isBossActive: hud.isBossActive,
    starPowerActive,
    starPowerIcon: starPowerActive ? '⚡2x' : '🌟',
    starPowerBarPct,
    starPowerValText: starPowerActive ? `${hud.doubleLaserSec}d` : `${starPowerBarPct}%`,
    starPowerAriaLabel: starPowerActive
      ? `Laser Ganda aktif, sisa ${hud.doubleLaserSec} detik`
      : `Star Power ${starPowerBarPct} persen`,
  };
}

export interface HudDomRefs {
  pilotEl: HTMLElement;
  scoreEl: HTMLElement;
  fuelTextEl: HTMLElement;
  fuelBarEl: HTMLElement;
  fuelBtnEl: HTMLButtonElement;
  fuelTrackEl: HTMLElement;
  fuelWarnEl: HTMLElement;
  ammoTextEl: HTMLElement;
  ammoBarEl: HTMLElement;
  ammoBtnEl: HTMLButtonElement;
  ammoTrackEl: HTMLElement;
  ammoWarnEl: HTMLElement;
  shieldEl: HTMLElement;
  sectorProgressEl: HTMLElement;
  starPowerEl: HTMLElement;
  starPowerIconEl: HTMLElement;
  starPowerBarEl: HTMLElement;
  starPowerValEl: HTMLElement;
  timeEl: HTMLElement;
}

/**
 * Diff-based HUD synchronizer: updates each DOM node only when its underlying value actually changes,
 * keeping gameplay rendering smooth and accessibility metadata always in sync.
 */
export class HudDomSync {
  private prev: HudViewModel | null = null;
  private prevTimeText: string | null = null;
  private prevWindDown: boolean | null = null;

  constructor(private refs: HudDomRefs) {}

  reset(): void {
    this.prev = null;
    this.prevTimeText = null;
    this.prevWindDown = null;
  }

  syncHud(hud: HudSnapshot, pilotName: string): number {
    const next = buildHudViewModel(hud, pilotName);
    const prev = this.prev;
    let mutations = 0;

    if (!prev || prev.pilotText !== next.pilotText) {
      this.refs.pilotEl.textContent = next.pilotText;
      mutations += 1;
    }
    if (!prev || prev.pilotTitle !== next.pilotTitle) {
      this.refs.pilotEl.title = next.pilotTitle;
      mutations += 1;
    }
    if (!prev || prev.scoreText !== next.scoreText) {
      this.refs.scoreEl.textContent = next.scoreText;
      mutations += 1;
    }

    if (!prev || prev.fuelText !== next.fuelText) {
      this.refs.fuelTextEl.textContent = next.fuelText;
      this.refs.fuelBarEl.style.width = `${next.fuelPct}%`;
      this.refs.fuelTrackEl.setAttribute('aria-valuenow', String(next.fuelPct));
      this.refs.fuelBtnEl.setAttribute(
        'aria-label',
        `Bahan bakar ${next.fuelPct} persen${next.fuelLow ? ', rendah, ketuk untuk isi' : ''}`
      );
      mutations += 1;
    }
    if (!prev || prev.fuelLow !== next.fuelLow) {
      this.refs.fuelBtnEl.classList.toggle('low', next.fuelLow);
      this.refs.fuelWarnEl.hidden = !next.fuelLow;
      mutations += 1;
    }

    if (!prev || prev.ammoText !== next.ammoText) {
      this.refs.ammoTextEl.textContent = next.ammoText;
      this.refs.ammoBarEl.style.width = `${next.ammoPct}%`;
      this.refs.ammoTrackEl.setAttribute('aria-valuenow', String(next.ammoPct));
      this.refs.ammoBtnEl.setAttribute(
        'aria-label',
        `Amunisi ${next.ammoText}${next.ammoLow ? ', rendah, ketuk untuk isi' : ''}`
      );
      mutations += 1;
    }
    if (!prev || prev.ammoLow !== next.ammoLow) {
      this.refs.ammoBtnEl.classList.toggle('low', next.ammoLow);
      this.refs.ammoWarnEl.hidden = !next.ammoLow;
      mutations += 1;
    }

    if (!prev || prev.shieldText !== next.shieldText) {
      this.refs.shieldEl.textContent = next.shieldText;
      this.refs.shieldEl.setAttribute('aria-label', next.shieldAriaLabel);
      mutations += 1;
    }

    if (!prev || prev.sectorText !== next.sectorText) {
      this.refs.sectorProgressEl.textContent = next.sectorText;
      mutations += 1;
    }
    if (!prev || prev.isBossActive !== next.isBossActive) {
      this.refs.sectorProgressEl.classList.toggle('boss-alert', next.isBossActive);
      mutations += 1;
    }

    if (!prev || prev.starPowerActive !== next.starPowerActive) {
      this.refs.starPowerEl.classList.toggle('active', next.starPowerActive);
      this.refs.starPowerIconEl.textContent = next.starPowerIcon;
      mutations += 1;
    }
    if (!prev || prev.starPowerBarPct !== next.starPowerBarPct) {
      this.refs.starPowerBarEl.style.width = `${next.starPowerBarPct}%`;
      mutations += 1;
    }
    if (!prev || prev.starPowerValText !== next.starPowerValText) {
      this.refs.starPowerValEl.textContent = next.starPowerValText;
      this.refs.starPowerEl.setAttribute('aria-label', next.starPowerAriaLabel);
      mutations += 1;
    }

    this.prev = next;
    return mutations;
  }

  syncTime(clockText: string, windDown: boolean): number {
    const formatted = `⏱️ ${clockText}`;
    let mutations = 0;
    if (this.prevTimeText !== formatted) {
      this.refs.timeEl.textContent = formatted;
      this.refs.timeEl.setAttribute(
        'aria-label',
        windDown ? `Sisa waktu bermain ${clockText}, hampir habis` : `Sisa waktu bermain ${clockText}`
      );
      this.prevTimeText = formatted;
      mutations += 1;
    }
    if (this.prevWindDown !== windDown) {
      this.refs.timeEl.classList.toggle('wind-down', windDown);
      this.prevWindDown = windDown;
      mutations += 1;
    }
    return mutations;
  }
}
