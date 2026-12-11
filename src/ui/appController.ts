import { SoundSynth } from '../audio/soundSynth';
import {
  INITIAL_AMMO_REWARD,
  INITIAL_FUEL_REWARD,
  MAX_AMMO,
  REARM_REWARD,
  REFUEL_REWARD,
  VIRTUAL_HEIGHT,
} from '../game/constants';
import { MathFighterEngine } from '../game/engine';
import {
  getPilotRankProgress,
  isShipUnlocked,
  SHIP_UNLOCK_RULES,
} from '../game/starRewards';
import type { HudSnapshot, ResourceShortageKind } from '../game/types';
import { getLevelPhaseLabel, nextAdaptiveQuestion, recordAnswer } from '../math/adaptiveEngine';
import { GRADE_PRESETS, type GradePreset } from '../math/types';
import { PwaInstallManager } from '../pwa/installManager';
import {
  createPlayerProfile,
  getActiveProfile,
  loadStore,
  removeProfile,
  saveStore,
  SHIP_COLORS,
  upsertProfile,
  type AppStorageData,
  type PlayerProfile,
  type ShipColorKey,
} from '../storage/profileStore';
import {
  completeEyeBreak,
  ensureTodayUsage,
  evaluateScreenTime,
  formatTimeClock,
  getLocalDateKey,
  tickUsage,
} from '../wellbeing/screenTimeManager';
import { activateDialogFocus } from './dialogFocus';
import { escapeHtml } from './escapeHtml';
import { HudDomSync } from './hudSync';
import { mountMathModal, type QuizPurpose } from './mathModal';
import { mountParentalGateModal, mountParentDashboard } from './parentPanel';
import {
  mountBedtimeModal,
  mountDailyLimitModal,
  mountEyeBreakModal,
} from './wellbeingModals';

type AppView =
  | 'welcome'
  | 'preflight'
  | 'playing'
  | 'quiz'
  | 'paused'
  | 'eyebreak'
  | 'daily_limit'
  | 'bedtime'
  | 'parent_gate'
  | 'parent_dashboard';

export class MathFighterApp {
  private root: HTMLElement;
  private store: AppStorageData;
  private sound = new SoundSynth();
  private installManager = new PwaInstallManager();
  private engine!: MathFighterEngine;

  private shellEl!: HTMLElement;
  private canvasEl!: HTMLCanvasElement;
  private hudLayerEl!: HTMLElement;
  private overlayEl!: HTMLElement;

  // HUD dynamic refs
  private hudSync!: HudDomSync;
  private hudFuelBtnEl!: HTMLButtonElement;
  private hudAmmoBtnEl!: HTMLButtonElement;
  private hudMuteBtnEl!: HTMLButtonElement;
  private hudFirePadBtnEl!: HTMLButtonElement;

  private currentView: AppView = 'welcome';
  private returnViewAfterParent: AppView = 'welcome';
  private activeOverlayCleanup: (() => void) | null = null;
  private firePointerId: number | null = null;
  private persistAccumulatorSec = 0;
  private creditedRunScore = 0;

  // Welcome form state
  private draftName = '';
  private draftGrade: GradePreset = 'tk';
  private creatingNewProfile = false;

  constructor(root: HTMLElement) {
    this.root = root;
    this.store = loadStore();
    this.creatingNewProfile = this.store.profiles.length === 0;
    this.buildShellDom();
    this.initEngine();
    this.bindGlobalListeners();
    this.installManager.subscribe((canInstall) => {
      const btn = this.overlayEl.querySelector<HTMLButtonElement>('#welcome-install-btn');
      if (btn) {
        btn.hidden = !canInstall;
        btn.classList.toggle('hidden', !canInstall);
      }
    });
    this.renderWelcome();
  }

  private get activeProfile(): PlayerProfile | null {
    return getActiveProfile(this.store);
  }

  private buildShellDom(): void {
    this.root.innerHTML = `
      <div class="app-shell" id="app-shell" data-grade="tk">
        <canvas class="game-canvas" id="game-canvas" aria-label="Arena Permainan Math Fighter"></canvas>

        <div class="hud-layer hidden" id="hud-layer">
          <div class="hud-top">
            <div class="hud-row">
              <div class="hud-pill hud-pill--pilot" id="hud-pilot">✈️ Pilot · S1</div>
              <div class="hud-pill hud-pill--score" id="hud-score">⭐ 0</div>
              <div class="hud-actions">
                <button type="button" class="icon-btn" id="hud-mute-btn" title="Suara" aria-label="Matikan suara" aria-pressed="true">🔊</button>
                <button type="button" class="icon-btn" id="hud-pause-btn" title="Jeda (P / Esc)" aria-label="Jeda permainan">⏸️</button>
              </div>
            </div>

            <div class="resource-grid">
              <button type="button" class="resource-btn" id="hud-fuel-btn" title="Ketuk untuk isi bahan bakar lewat soal" aria-label="Bahan bakar 0 persen">
                <div class="resource-label">
                  <span class="resource-name">
                    <span aria-hidden="true">⛽</span>
                    <span class="resource-title">Bahan Bakar</span>
                  </span>
                  <span class="resource-value" id="hud-fuel-text">0%</span>
                </div>
                <div class="meter-track" id="hud-fuel-track" role="progressbar" aria-label="Level bahan bakar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                  <div class="meter-fill fuel" id="hud-fuel-bar" style="width:0%"></div>
                </div>
              </button>

              <button type="button" class="resource-btn" id="hud-ammo-btn" title="Ketuk untuk isi amunisi lewat soal" aria-label="Amunisi 0">
                <div class="resource-label">
                  <span class="resource-name">
                    <span aria-hidden="true">⚡</span>
                    <span class="resource-title">Amunisi</span>
                  </span>
                  <span class="resource-value" id="hud-ammo-text">0</span>
                </div>
                <div class="meter-track" id="hud-ammo-track" role="progressbar" aria-label="Level amunisi" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                  <div class="meter-fill ammo" id="hud-ammo-bar" style="width:0%"></div>
                </div>
              </button>
            </div>

            <div class="hud-subbar">
              <div class="shield-row" id="hud-shield" role="img" aria-label="Perisai 3 dari 3">🛡️🛡️🛡️</div>
              <div class="hud-pill hud-pill--compact" id="hud-sector-progress">🎯 0/8</div>
              <div class="hud-pill hud-pill--compact" id="hud-time">⏱️ 25:00</div>
            </div>
          </div>

          <div class="hud-bottom">
            <div class="hud-bottom-left">
              <div class="star-power-pill" id="hud-star-power" role="status" aria-label="Star Power 0 persen">
                <span id="hud-sp-icon" aria-hidden="true">🌟</span>
                <div class="sp-mini-track" aria-hidden="true">
                  <div class="sp-mini-fill" id="hud-sp-bar" style="width:0%"></div>
                </div>
                <span id="hud-sp-val">0%</span>
              </div>
              <div class="hud-keys-hint" aria-hidden="true">WASD / Panah · Spasi · P</div>
            </div>
            <div class="hud-controls-right">
              <button type="button" class="fire-pad-btn" id="hud-fire-btn" aria-label="Tembak roket">🚀<br/>Tembak</button>
            </div>
          </div>
        </div>

        <div class="overlay-screen hidden" id="overlay-root"></div>
      </div>
    `;

    this.shellEl = this.root.querySelector<HTMLElement>('#app-shell')!;
    this.canvasEl = this.root.querySelector<HTMLCanvasElement>('#game-canvas')!;
    this.hudLayerEl = this.root.querySelector<HTMLElement>('#hud-layer')!;
    this.overlayEl = this.root.querySelector<HTMLElement>('#overlay-root')!;

    this.hudFuelBtnEl = this.root.querySelector('#hud-fuel-btn')!;
    this.hudAmmoBtnEl = this.root.querySelector('#hud-ammo-btn')!;
    this.hudMuteBtnEl = this.root.querySelector('#hud-mute-btn')!;
    this.hudFirePadBtnEl = this.root.querySelector('#hud-fire-btn')!;

    this.hudSync = new HudDomSync({
      pilotEl: this.root.querySelector('#hud-pilot')!,
      scoreEl: this.root.querySelector('#hud-score')!,
      timeEl: this.root.querySelector('#hud-time')!,
      fuelTextEl: this.root.querySelector('#hud-fuel-text')!,
      fuelBarEl: this.root.querySelector('#hud-fuel-bar')!,
      fuelBtnEl: this.hudFuelBtnEl,
      fuelTrackEl: this.root.querySelector('#hud-fuel-track')!,
      ammoTextEl: this.root.querySelector('#hud-ammo-text')!,
      ammoBarEl: this.root.querySelector('#hud-ammo-bar')!,
      ammoBtnEl: this.hudAmmoBtnEl,
      ammoTrackEl: this.root.querySelector('#hud-ammo-track')!,
      shieldEl: this.root.querySelector('#hud-shield')!,
      sectorProgressEl: this.root.querySelector('#hud-sector-progress')!,
      starPowerEl: this.root.querySelector('#hud-star-power')!,
      starPowerIconEl: this.root.querySelector('#hud-sp-icon')!,
      starPowerBarEl: this.root.querySelector('#hud-sp-bar')!,
      starPowerValEl: this.root.querySelector('#hud-sp-val')!,
    });

    // Bind HUD interactive controls
    this.root.querySelector('#hud-pause-btn')?.addEventListener('click', () => {
      if (this.currentView === 'playing') {
        this.openPauseMenu();
      }
    });

    this.hudMuteBtnEl.addEventListener('click', () => {
      const profile = this.activeProfile;
      if (!profile) return;
      const updated: PlayerProfile = { ...profile, soundEnabled: !profile.soundEnabled };
      this.saveProfile(updated);
      this.syncAudioSettings(updated);
    });

    // Proactive refuel / rearm by tapping resource bars
    this.hudFuelBtnEl.addEventListener('click', () => {
      if (this.currentView === 'playing' && this.engine.getHudSnapshot().fuel < 95) {
        this.engine.pause();
        this.openQuizModal('refuel');
      }
    });

    this.hudAmmoBtnEl.addEventListener('click', () => {
      if (this.currentView === 'playing' && this.engine.getHudSnapshot().ammo < MAX_AMMO) {
        this.engine.pause();
        this.openQuizModal('rearm');
      }
    });

    // Virtual fire button with pointer capture for reliable mobile multi-touch
    const releaseFire = (e: PointerEvent): void => {
      if (this.firePointerId !== e.pointerId) return;
      this.resetFirePad();
    };
    this.hudFirePadBtnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.firePointerId !== null) return;
      this.firePointerId = e.pointerId;
      this.engine.setExternalFireHeld(true);
      try {
        this.hudFirePadBtnEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    });
    this.hudFirePadBtnEl.addEventListener('pointerup', releaseFire);
    this.hudFirePadBtnEl.addEventListener('pointercancel', releaseFire);
    this.hudFirePadBtnEl.addEventListener('lostpointercapture', releaseFire);
  }

  private resetFirePad(): void {
    this.firePointerId = null;
    this.engine.setExternalFireHeld(false);
  }

  private initEngine(): void {
    const initial = this.activeProfile;
    this.engine = new MathFighterEngine(
      this.canvasEl,
      this.sound,
      {
        gradePreset: initial?.gradePreset ?? 'tk',
        colorKey: initial?.avatarColor ?? 'sunny',
      },
      {
        onHudUpdate: (hud) => this.updateHudDom(hud),
        onResourceShortage: (kind) => this.handleResourceShortage(kind),
        onSectorCleared: (newSector) => this.handleSectorCleared(newSector),
        onActiveTick: (dt) => this.handleActiveScreenTick(dt),
      }
    );
  }

  private bindGlobalListeners(): void {
    window.addEventListener('resize', () => {
      this.engine.handleResize();
      this.syncHudSafeTop();
    });
    window.addEventListener('blur', () => this.resetFirePad());
    window.addEventListener('pagehide', () => {
      if (this.currentView === 'playing' || this.currentView === 'quiz') {
        this.saveCurrentRunHighs();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') {
        if (this.currentView === 'playing') {
          this.openPauseMenu();
        }
        return;
      }
      // If tab stayed open overnight on Welcome / Daily Limit, refresh UI for the new day's quota
      const active = this.activeProfile;
      if (active && active.dailyUsage.dateKey !== getLocalDateKey()) {
        this.saveProfile({ ...active, dailyUsage: ensureTodayUsage(active.dailyUsage) });
        if (this.currentView === 'welcome' || this.currentView === 'daily_limit') {
          this.renderWelcome();
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.currentView === 'playing') {
        e.preventDefault();
        this.openPauseMenu();
      }
    });
  }

  private setHudInteractive(interactive: boolean): void {
    if (!interactive) {
      this.resetFirePad();
    }
    this.hudLayerEl.inert = !interactive;
    this.hudLayerEl.setAttribute('aria-hidden', String(!interactive));
  }

  private clearOverlay(restoreHud = true): void {
    if (this.activeOverlayCleanup) {
      this.activeOverlayCleanup();
      this.activeOverlayCleanup = null;
    }
    this.overlayEl.scrollTop = 0;
    this.overlayEl.className = 'overlay-screen hidden';
    this.overlayEl.innerHTML = '';
    if (restoreHud) {
      this.setHudInteractive(true);
    }
  }

  private saveProfile(profile: PlayerProfile): void {
    this.store = upsertProfile(this.store, {
      ...profile,
      lastPlayedAt: Date.now(),
    });
    saveStore(this.store);
  }

  private syncAudioSettings(profile: PlayerProfile): void {
    this.sound.setEnabled(profile.soundEnabled);
    this.sound.setVoiceEnabled(profile.voiceReadEnabled);
    this.hudMuteBtnEl.textContent = profile.soundEnabled ? '🔊' : '🔇';
    this.hudMuteBtnEl.setAttribute('aria-pressed', String(profile.soundEnabled));
    this.hudMuteBtnEl.setAttribute(
      'aria-label',
      profile.soundEnabled ? 'Matikan suara' : 'Aktifkan suara'
    );
  }

  private syncGradeTypography(grade: GradePreset): void {
    this.shellEl.dataset.grade = grade;
  }

  private renderWelcome(focusNameInput = false): void {
    this.clearOverlay(false);
    this.engine.pause();
    this.currentView = 'welcome';
    this.hudLayerEl.classList.add('hidden');
    this.setHudInteractive(false);

    const profiles = this.store.profiles;
    const active = this.activeProfile;
    const showCreateForm = this.creatingNewProfile || profiles.length === 0;
    this.syncGradeTypography(showCreateForm || !active ? this.draftGrade : active.gradePreset);

    this.overlayEl.className = 'overlay-screen welcome-bg';
    this.overlayEl.innerHTML = `
      <header class="hero-header">
        <h1 class="hero-title">✈️ Math Fighter</h1>
        <div class="hero-badge">Petualangan Matematika TK – SD</div>
      </header>

      <div class="card card-scrollable">
        ${
          !showCreateForm && active
            ? this.renderExistingProfilesCard(profiles, active)
            : this.renderCreateProfileCard(profiles.length > 0)
        }

        <div class="welcome-parent-wrap">
          <button
            type="button"
            class="btn btn-sky btn-block btn-sm ${this.installManager.canInstall() ? '' : 'hidden'}"
            id="welcome-install-btn"
            ${this.installManager.canInstall() ? '' : 'hidden'}
          >
            📲 Pasang Aplikasi
          </button>
          <button type="button" class="btn btn-outline btn-block btn-sm" id="welcome-parent-btn">
            👨‍👩‍👧 Panel Orang Tua
          </button>
        </div>
      </div>
    `;

    this.overlayEl.querySelector('#welcome-install-btn')?.addEventListener('click', () => {
      void this.installManager.promptInstall();
    });

    this.overlayEl.querySelector('#welcome-parent-btn')?.addEventListener('click', () => {
      this.openParentGate('welcome');
    });

    if (!showCreateForm && active) {
      this.bindExistingProfilesEvents(active);
    } else {
      this.bindCreateProfileEvents(focusNameInput);
    }
  }

  private renderExistingProfilesCard(profiles: PlayerProfile[], active: PlayerProfile): string {
    const evalState = evaluateScreenTime(active.dailyUsage, active.screenTimeConfig);
    const rank = getPilotRankProgress(active.totalStars, active.highestSector);
    const allShips = Object.keys(SHIP_COLORS) as ShipColorKey[];

    return `
      <div class="form-group">
        <div class="section-header-row">
          <span class="form-label section-header-label">Pilot</span>
          <button type="button" class="btn btn-outline btn-sm" id="add-pilot-btn">+ Pilot Baru</button>
        </div>

        <div class="profile-list" role="group" aria-label="Daftar profil pilot">
          ${profiles
            .map((p) => {
              const color = SHIP_COLORS[p.avatarColor];
              const pRank = getPilotRankProgress(p.totalStars, p.highestSector);
              const isSelected = p.id === active.id;
              return `
                <button
                  type="button"
                  class="profile-select-btn ${isSelected ? 'active' : ''}"
                  data-select-profile="${p.id}"
                  aria-pressed="${isSelected}"
                >
                  <div class="profile-dot" style="background:linear-gradient(135deg,${color.primary},${color.secondary});" aria-hidden="true">✈️</div>
                  <div class="profile-info">
                    <div class="profile-name">
                      <span class="profile-name-text">${escapeHtml(p.name)}</span>
                      <span class="profile-grade-tag">${GRADE_PRESETS[p.gradePreset].shortLabel}</span>
                    </div>
                    <div class="profile-sub">${pRank.current.icon} ${pRank.current.title}</div>
                    <div class="profile-meta">⭐ ${p.totalStars.toLocaleString('id-ID')} · Sektor ${p.highestSector}</div>
                  </div>
                  ${isSelected ? '<span class="profile-check" aria-hidden="true">✓</span>' : ''}
                </button>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="pilot-status-strip">
        <div class="pilot-status-row">
          <span>
            ${
              rank.next
                ? `${rank.next.icon} Target: ⭐ ${active.totalStars.toLocaleString('id-ID')}/${rank.next.minStars.toLocaleString('id-ID')} · S${active.highestSector}/${rank.next.minSector}`
                : `${rank.current.icon} ${rank.current.title} · Pangkat Maks!`
            }
          </span>
          <span class="status-time-chip" title="Sisa waktu bermain sehat hari ini">⏱️ ${formatTimeClock(evalState.remainingSeconds)}</span>
        </div>
        <div class="topic-bar rank-bar" role="progressbar" aria-label="Progres pangkat pilot" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${rank.progressPct}">
          <div class="topic-bar-fill" style="width:${rank.progressPct}%"></div>
        </div>
      </div>

      <div class="form-group">
        <div class="form-label">Hanggar Pesawat</div>
        <div class="hangar-grid" role="group" aria-label="Pilih warna pesawat">
          ${allShips
            .map((key) => {
              const c = SHIP_COLORS[key];
              const rule = SHIP_UNLOCK_RULES[key];
              const unlocked = isShipUnlocked(key, active.totalStars, active.highestSector);
              const selected = active.avatarColor === key;
              const bgStyle =
                c.special === 'rainbow'
                  ? 'linear-gradient(135deg,#f472b6,#facc15,#4ade80,#38bdf8)'
                  : `linear-gradient(135deg,${c.primary},${c.secondary})`;
              return `
                <button
                  type="button"
                  class="hangar-chip ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}"
                  data-equip-ship="${key}"
                  data-color="${key}"
                  aria-pressed="${selected}"
                  ${unlocked ? '' : 'disabled'}
                  style="background:${bgStyle};"
                  title="${unlocked ? `Pilih pesawat ${c.label}` : `Terkunci: butuh ${rule.minStars.toLocaleString('id-ID')} ⭐ & Sektor ${rule.minSector}`}"
                >
                  <span>${unlocked ? (selected ? '✓ ' : '') : '🔒 '}${c.label}</span>
                  ${!unlocked ? `<small>${(rule.minStars / 1000).toLocaleString('id-ID')}rb ⭐ · S${rule.minSector}</small>` : ''}
                </button>
              `;
            })
            .join('')}
        </div>
      </div>

      <button type="button" class="btn btn-primary btn-block" id="start-mission-btn">
        🚀 Mulai Terbang (${escapeHtml(active.name)})
      </button>
    `;
  }

  private bindExistingProfilesEvents(active: PlayerProfile): void {
    this.overlayEl.querySelectorAll<HTMLElement>('[data-select-profile]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.selectProfile;
        if (!id) return;
        this.store = { ...this.store, activeProfileId: id };
        saveStore(this.store);
        this.renderWelcome();
      });
    });

    this.overlayEl.querySelectorAll<HTMLButtonElement>('[data-equip-ship]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.equipShip as ShipColorKey | undefined;
        if (!key || !isShipUnlocked(key, active.totalStars, active.highestSector)) return;
        this.saveProfile({ ...active, avatarColor: key });
        this.renderWelcome();
      });
    });

    this.overlayEl.querySelector('#add-pilot-btn')?.addEventListener('click', () => {
      this.creatingNewProfile = true;
      this.draftName = '';
      this.renderWelcome(true);
    });

    this.overlayEl.querySelector('#start-mission-btn')?.addEventListener('click', () => {
      this.beginMissionForProfile(active);
    });
  }

  private renderCreateProfileCard(hasExisting: boolean): string {
    return `
      <form id="create-pilot-form">
        <div class="section-header-row">
          <h2 class="create-heading">Pilot Baru</h2>
          ${
            hasExisting
              ? `<button type="button" class="btn btn-outline btn-sm" id="cancel-create-btn"><svg class="btn-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M12.5 5L7.5 10L12.5 15" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Kembali</span></button>`
              : ''
          }
        </div>

        <div class="form-group">
          <label class="form-label" for="pilot-name-input">Nama Pilot</label>
          <input
            id="pilot-name-input"
            class="text-input"
            type="text"
            maxlength="24"
            placeholder="Contoh: Bintang"
            value="${escapeHtml(this.draftName)}"
            required
          />
        </div>

        <div class="form-group">
          <div class="form-label">Jenjang Belajar</div>
          <div class="grade-grid" role="group" aria-label="Pilih jenjang belajar">
            ${(Object.keys(GRADE_PRESETS) as GradePreset[])
              .map((key) => {
                const g = GRADE_PRESETS[key];
                const isSelected = this.draftGrade === key;
                return `
                  <button type="button" class="grade-option ${isSelected ? 'selected' : ''}" data-grade="${key}" aria-pressed="${isSelected}">
                    <strong>${g.shortLabel}</strong>
                    <span>${g.ageRange}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>

        <button type="submit" class="btn btn-primary btn-block">
          🚀 Mulai Terbang!
        </button>
      </form>
    `;
  }

  private bindCreateProfileEvents(focusNameInput = false): void {
    const nameInput = this.overlayEl.querySelector<HTMLInputElement>('#pilot-name-input');
    if (focusNameInput) {
      nameInput?.focus({ preventScroll: true });
    }
    nameInput?.addEventListener('input', () => {
      this.draftName = nameInput.value;
    });

    this.overlayEl.querySelector('#cancel-create-btn')?.addEventListener('click', () => {
      this.creatingNewProfile = false;
      this.renderWelcome();
    });

    this.overlayEl.querySelectorAll<HTMLButtonElement>('[data-grade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.draftGrade = btn.dataset.grade as GradePreset;
        this.renderWelcome();
      });
    });

    this.overlayEl.querySelector('#create-pilot-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const enteredName = (nameInput?.value ?? this.draftName).trim();
      if (!enteredName) {
        nameInput?.focus();
        return;
      }
      const created = createPlayerProfile(enteredName, this.draftGrade, 'sunny');
      this.creatingNewProfile = false;
      this.draftName = '';
      this.saveProfile(created);
      this.beginMissionForProfile(created);
    });
  }

  private beginMissionForProfile(profile: PlayerProfile): void {
    const refreshed: PlayerProfile = {
      ...profile,
      dailyUsage: ensureTodayUsage(profile.dailyUsage),
    };
    this.saveProfile(refreshed);
    this.syncGradeTypography(refreshed.gradePreset);
    this.syncAudioSettings(refreshed);

    const evaluation = evaluateScreenTime(refreshed.dailyUsage, refreshed.screenTimeConfig);
    if (evaluation.status === 'BEDTIME_LOCKED') {
      this.openBedtimeLock(refreshed);
      return;
    }
    if (evaluation.status === 'DAILY_LIMIT_REACHED') {
      this.openDailyLimitLock(refreshed);
      return;
    }
    if (evaluation.status === 'EYE_BREAK_DUE') {
      this.openEyeBreak(refreshed, () => this.beginMissionForProfile(this.activeProfile ?? refreshed));
      return;
    }

    // Increment session counter & prepare plane on runway (fuel = 0, ammo = 0)
    const withSession: PlayerProfile = {
      ...refreshed,
      dailyUsage: {
        ...refreshed.dailyUsage,
        sessionsToday: refreshed.dailyUsage.sessionsToday + 1,
      },
    };
    this.saveProfile(withSession);

    this.creditedRunScore = 0;
    this.hudSync.reset();
    this.hudLayerEl.classList.remove('hidden');
    this.syncHudSafeTop();
    window.requestAnimationFrame(() => this.syncHudSafeTop());
    this.engine.resetForNewMission({
      gradePreset: withSession.gradePreset,
      colorKey: withSession.avatarColor,
    });
    this.updateTimeBadge(withSession);

    // Mandatory Pre-Flight Check: Step 1 (Fuel), then Step 2 (Ammo) before plane flies!
    this.currentView = 'preflight';
    this.openQuizModal('preflight_fuel');
  }

  private openQuizModal(purpose: QuizPurpose): void {
    const profile = this.activeProfile;
    if (!profile) return;

    this.clearOverlay(false);
    this.setHudInteractive(false);
    this.currentView = purpose.startsWith('preflight') ? 'preflight' : 'quiz';
    const question = nextAdaptiveQuestion(profile.adaptiveState);

    this.activeOverlayCleanup = mountMathModal(this.overlayEl, {
      purpose,
      question,
      skillLevel: profile.adaptiveState.skillLevel,
      sound: this.sound,
      onAttemptRecorded: (correct, responseTimeMs) => {
        const latest = this.activeProfile;
        if (!latest) return;
        const nextAdaptive = recordAnswer(latest.adaptiveState, question, correct, responseTimeMs);
        const updated: PlayerProfile = {
          ...latest,
          adaptiveState: nextAdaptive,
          totalSolved: latest.totalSolved + 1,
          totalCorrect: latest.totalCorrect + (correct ? 1 : 0),
          dailyUsage: {
            ...ensureTodayUsage(latest.dailyUsage),
            solvedToday: latest.dailyUsage.solvedToday + 1,
            correctToday: latest.dailyUsage.correctToday + (correct ? 1 : 0),
          },
        };
        this.saveProfile(updated);
      },
      onCompleted: () => {
        if (purpose === 'preflight_fuel') {
          this.clearOverlay(false);
          // Fill initial fuel visually then ask Ammo quiz before launch
          this.engine.refillFuel(INITIAL_FUEL_REWARD);
          this.openQuizModal('preflight_ammo');
          return;
        }
        this.clearOverlay(true);
        if (purpose === 'preflight_ammo') {
          this.engine.applyPreflightSupplies(INITIAL_FUEL_REWARD, INITIAL_AMMO_REWARD);
          this.currentView = 'playing';
          return;
        }
        if (purpose === 'refuel') {
          this.engine.refillFuel(REFUEL_REWARD);
        } else if (purpose === 'rearm') {
          this.engine.refillAmmo(REARM_REWARD);
        } else if (purpose === 'repair') {
          this.engine.repairShield();
        }
        this.currentView = 'playing';
        this.engine.grantSafeResume();
        this.engine.resume();
      },
      onLandSafely: () => {
        if (!purpose.startsWith('preflight')) {
          this.saveCurrentRunHighs();
        }
        this.renderWelcome();
      },
    });
  }

  private handleResourceShortage(kind: ResourceShortageKind): void {
    if (this.currentView !== 'playing') return;
    this.saveCurrentRunHighs();
    if (kind === 'fuel') {
      this.openQuizModal('refuel');
    } else if (kind === 'ammo') {
      this.openQuizModal('rearm');
    } else {
      this.openQuizModal('repair');
    }
  }

  private handleSectorCleared(newSector: number): void {
    this.saveCurrentRunHighs(newSector);
  }

  private saveCurrentRunHighs(sectorOverride?: number): void {
    const profile = this.activeProfile;
    if (!profile) return;
    const hud = this.engine.getHudSnapshot();
    const scoreDelta = Math.max(0, hud.score - this.creditedRunScore);
    this.creditedRunScore = Math.max(this.creditedRunScore, hud.score);
    const bestSector = Math.max(hud.sector, sectorOverride ?? hud.sector);

    const updated: PlayerProfile = {
      ...profile,
      highScore: Math.max(profile.highScore, hud.score),
      totalStars: profile.totalStars + scoreDelta,
      highestSector: Math.max(profile.highestSector, bestSector),
      dailyUsage: {
        ...ensureTodayUsage(profile.dailyUsage),
        bestSectorToday: Math.max(profile.dailyUsage.bestSectorToday, bestSector),
      },
    };
    this.saveProfile(updated);
  }

  private handleActiveScreenTick(dt: number): void {
    if (document.visibilityState !== 'visible') return;
    const profile = this.activeProfile;
    if (!profile) return;

    const nextUsage = tickUsage(profile.dailyUsage, dt);
    const updated: PlayerProfile = {
      ...profile,
      dailyUsage: nextUsage,
    };
    // Update in-memory store immediately; flush to localStorage every 3s to reduce disk writes
    this.store = upsertProfile(this.store, updated);
    this.persistAccumulatorSec += dt;
    if (this.persistAccumulatorSec >= 3) {
      this.persistAccumulatorSec = 0;
      saveStore(this.store);
    }

    const evaluation = evaluateScreenTime(updated.dailyUsage, updated.screenTimeConfig);
    this.updateTimeBadge(updated);

    if (evaluation.status === 'BEDTIME_LOCKED') {
      this.saveCurrentRunHighs();
      this.engine.pause();
      this.openBedtimeLock(updated);
    } else if (evaluation.status === 'DAILY_LIMIT_REACHED') {
      this.saveCurrentRunHighs();
      this.engine.pause();
      this.openDailyLimitLock(updated);
    } else if (evaluation.status === 'EYE_BREAK_DUE') {
      saveStore(this.store);
      this.engine.pause();
      this.openEyeBreak(updated);
    }
  }

  private updateTimeBadge(profile: PlayerProfile): void {
    const evaluation = evaluateScreenTime(profile.dailyUsage, profile.screenTimeConfig);
    this.hudSync.syncTime(formatTimeClock(evaluation.remainingSeconds), evaluation.status === 'WIND_DOWN');
  }

  private syncHudSafeTop(): void {
    const hudTopEl = this.hudLayerEl.querySelector<HTMLElement>('.hud-top');
    if (!hudTopEl || this.hudLayerEl.classList.contains('hidden')) return;
    const canvasRect = this.canvasEl.getBoundingClientRect();
    const hudRect = hudTopEl.getBoundingClientRect();
    if (canvasRect.height <= 0 || hudRect.height <= 0) return;
    const hudBottomVirtual =
      ((hudRect.bottom - canvasRect.top) / canvasRect.height) * VIRTUAL_HEIGHT;
    this.engine.setHudSafeTopY(hudBottomVirtual);
  }

  private updateHudDom(hud: HudSnapshot): void {
    const profile = this.activeProfile;
    const name = profile?.name ?? 'Pilot';
    this.hudSync.syncHud(hud, name);
  }

  private openPauseMenu(): void {
    this.clearOverlay(false);
    this.setHudInteractive(false);
    this.engine.pause();
    this.saveCurrentRunHighs();
    this.currentView = 'paused';
    const profile = this.activeProfile;
    const hud = this.engine.getHudSnapshot();

    this.overlayEl.className = 'overlay-screen';
    this.overlayEl.innerHTML = `
      <div class="card center-text" role="dialog" aria-modal="true" aria-labelledby="pause-title">
        <h2 id="pause-title">⏸️ Pesawat Dijeda</h2>
        <p class="muted-note modal-copy-gap">
          Sektor ${hud.sector}: <strong>${escapeHtml(hud.sectorName)}</strong> · Skor ⭐ ${hud.score.toLocaleString('id-ID')}
          ${profile ? `<br/>${getLevelPhaseLabel(profile.adaptiveState.skillLevel)}` : ''}
        </p>
        <div class="pause-controls-tip">
          <span>🎮 Gerak: Seret jari / WASD / Panah</span>
          <span>🚀 Tembak: Tombol Tembak / Spasi · Jawab cepat: 1–4</span>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary btn-block" id="pause-resume-btn">▶️ Lanjut Terbang</button>
          <button type="button" class="btn btn-sky btn-block" id="pause-parent-btn">👨‍👩‍👧 Panel Orang Tua</button>
          <button type="button" class="btn btn-outline btn-block" id="pause-home-btn">🏠 Kembali ke Hanggar</button>
        </div>
      </div>
    `;

    const resumeGame = (): void => {
      this.clearOverlay();
      this.currentView = 'playing';
      this.engine.resume();
    };

    const dialogEl = this.overlayEl.querySelector<HTMLElement>('[role="dialog"]')!;
    const resumeBtn = this.overlayEl.querySelector<HTMLButtonElement>('#pause-resume-btn');
    resumeBtn?.addEventListener('click', resumeGame);

    this.overlayEl.querySelector('#pause-parent-btn')?.addEventListener('click', () => {
      this.openParentGate('paused');
    });

    this.overlayEl.querySelector('#pause-home-btn')?.addEventListener('click', () => {
      this.renderWelcome();
    });

    this.activeOverlayCleanup = activateDialogFocus(dialogEl, {
      initialFocus: dialogEl,
      onEscape: resumeGame,
      restoreFocus: false,
    });
  }

  private openEyeBreak(profile: PlayerProfile, onAfterBreak?: () => void): void {
    this.clearOverlay(false);
    this.setHudInteractive(false);
    this.currentView = 'eyebreak';
    this.activeOverlayCleanup = mountEyeBreakModal(
      this.overlayEl,
      profile.screenTimeConfig.eyeBreakDurationSeconds,
      this.sound,
      () => {
        const latest = this.activeProfile;
        if (latest) {
          this.saveProfile({
            ...latest,
            dailyUsage: completeEyeBreak(latest.dailyUsage),
          });
        }
        this.clearOverlay();
        if (onAfterBreak) {
          onAfterBreak();
          return;
        }
        this.currentView = 'playing';
        this.engine.grantSafeResume();
        this.engine.resume();
      }
    );
  }

  private openDailyLimitLock(profile: PlayerProfile): void {
    this.clearOverlay(false);
    this.setHudInteractive(false);
    this.currentView = 'daily_limit';
    this.activeOverlayCleanup = mountDailyLimitModal(
      this.overlayEl,
      profile,
      () => this.openParentGate('daily_limit'),
      () => this.renderWelcome()
    );
  }

  private openBedtimeLock(profile: PlayerProfile): void {
    this.clearOverlay(false);
    this.setHudInteractive(false);
    this.currentView = 'bedtime';
    this.activeOverlayCleanup = mountBedtimeModal(
      this.overlayEl,
      profile,
      () => this.openParentGate('bedtime'),
      () => this.renderWelcome()
    );
  }

  private openParentGate(returnTo: AppView): void {
    this.clearOverlay(false);
    this.setHudInteractive(false);
    this.returnViewAfterParent = returnTo;
    this.currentView = 'parent_gate';
    this.activeOverlayCleanup = mountParentalGateModal(this.overlayEl, this.store.parentPinHash, {
      onUnlocked: () => this.openParentDashboard(),
      onCancel: () => this.returnFromParent(),
    });
  }

  private openParentDashboard(): void {
    this.clearOverlay(false);
    this.setHudInteractive(false);
    this.currentView = 'parent_dashboard';
    this.activeOverlayCleanup = mountParentDashboard(this.overlayEl, this.store, this.activeProfile, {
      onUpdateProfile: (updated) => {
        this.saveProfile(updated);
        this.syncGradeTypography(updated.gradePreset);
        this.engine.setConfig({ gradePreset: updated.gradePreset });
        this.syncAudioSettings(updated);
        this.updateTimeBadge(updated);
      },
      onDeleteProfile: (profileId) => {
        this.store = removeProfile(this.store, profileId);
        saveStore(this.store);
        this.creatingNewProfile = this.store.profiles.length === 0;
        this.renderWelcome();
      },
      onUpdatePinHash: (nextHash) => {
        this.store = { ...this.store, parentPinHash: nextHash };
        saveStore(this.store);
      },
      onClose: () => this.returnFromParent(),
    });
  }

  private returnFromParent(): void {
    const profile = this.activeProfile;
    if (this.returnViewAfterParent === 'paused') {
      this.openPauseMenu();
      return;
    }
    if (
      (this.returnViewAfterParent === 'daily_limit' || this.returnViewAfterParent === 'bedtime') &&
      profile
    ) {
      const evaluation = evaluateScreenTime(profile.dailyUsage, profile.screenTimeConfig);
      if (evaluation.status === 'BEDTIME_LOCKED') {
        this.openBedtimeLock(profile);
        return;
      }
      if (evaluation.status === 'DAILY_LIMIT_REACHED') {
        this.openDailyLimitLock(profile);
        return;
      }
      // Parent granted extra time or disabled bedtime — allow resuming cleanly!
      this.renderWelcome();
      return;
    }
    this.renderWelcome();
  }
}
