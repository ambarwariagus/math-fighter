import { SoundSynth } from '../audio/soundSynth';
import {
  INITIAL_AMMO_REWARD,
  INITIAL_FUEL_REWARD,
  MAX_AMMO,
  MAX_FUEL,
  REARM_REWARD,
  REFUEL_REWARD,
} from '../game/constants';
import { MathFighterEngine } from '../game/engine';
import {
  DOUBLE_LASER_DURATION_SEC,
  getPilotRankProgress,
  isShipUnlocked,
  SHIP_UNLOCK_RULES,
} from '../game/starRewards';
import type { HudSnapshot, ResourceShortageKind } from '../game/types';
import { getLevelPhaseLabel, nextAdaptiveQuestion, recordAnswer } from '../math/adaptiveEngine';
import { GRADE_PRESETS, type GradePreset } from '../math/types';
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
  tickUsage,
} from '../wellbeing/screenTimeManager';
import { escapeHtml } from './escapeHtml';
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
  private engine!: MathFighterEngine;

  private shellEl!: HTMLElement;
  private canvasEl!: HTMLCanvasElement;
  private hudLayerEl!: HTMLElement;
  private overlayEl!: HTMLElement;

  // HUD dynamic refs
  private hudPilotEl!: HTMLElement;
  private hudScoreEl!: HTMLElement;
  private hudTimeEl!: HTMLElement;
  private hudFuelTextEl!: HTMLElement;
  private hudFuelBarEl!: HTMLElement;
  private hudFuelBtnEl!: HTMLButtonElement;
  private hudAmmoTextEl!: HTMLElement;
  private hudAmmoBarEl!: HTMLElement;
  private hudAmmoBtnEl!: HTMLButtonElement;
  private hudShieldEl!: HTMLElement;
  private hudSectorProgressEl!: HTMLElement;
  private hudStarPowerEl!: HTMLElement;
  private hudStarPowerIconEl!: HTMLElement;
  private hudStarPowerBarEl!: HTMLElement;
  private hudStarPowerValEl!: HTMLElement;
  private hudMuteBtnEl!: HTMLButtonElement;
  private hudFirePadBtnEl!: HTMLButtonElement;

  private currentView: AppView = 'welcome';
  private returnViewAfterParent: AppView = 'welcome';
  private activeOverlayCleanup: (() => void) | null = null;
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
              <div class="hud-pill" id="hud-pilot">✈️ Pilot · Sektor 1</div>
              <div class="hud-pill" id="hud-score">⭐ 0</div>
              <div class="hud-actions">
                <button type="button" class="icon-btn" id="hud-mute-btn" title="Suara" aria-label="Suara">🔊</button>
                <button type="button" class="icon-btn" id="hud-pause-btn" title="Jeda" aria-label="Jeda">⏸️</button>
              </div>
            </div>

            <div class="resource-grid">
              <button type="button" class="resource-btn" id="hud-fuel-btn" title="Klik untuk isi bahan bakar lewat soal">
                <div class="resource-label">
                  <span>⛽ Bahan Bakar</span>
                  <span id="hud-fuel-text">0%</span>
                </div>
                <div class="meter-track">
                  <div class="meter-fill fuel" id="hud-fuel-bar" style="width:0%"></div>
                </div>
              </button>

              <button type="button" class="resource-btn" id="hud-ammo-btn" title="Klik untuk isi amunisi lewat soal">
                <div class="resource-label">
                  <span>⚡ Amunisi</span>
                  <span id="hud-ammo-text">0</span>
                </div>
                <div class="meter-track">
                  <div class="meter-fill ammo" id="hud-ammo-bar" style="width:0%"></div>
                </div>
              </button>
            </div>

            <div class="hud-subbar">
              <div class="shield-row" id="hud-shield" aria-label="Perisai">🛡️🛡️🛡️</div>
              <div class="hud-pill" id="hud-sector-progress" style="font-size:0.76rem;padding:4px 10px;">🎯 0/8</div>
              <div class="hud-pill" id="hud-time" style="font-size:0.76rem;padding:4px 10px;">⏱️ 25:00</div>
            </div>
          </div>

          <div class="hud-bottom">
            <div class="star-power-pill" id="hud-star-power" aria-label="Star Power">
              <span id="hud-sp-icon">🌟</span>
              <div class="sp-mini-track">
                <div class="sp-mini-fill" id="hud-sp-bar" style="width:0%"></div>
              </div>
              <span id="hud-sp-val">0%</span>
            </div>
            <div class="hud-controls-right">
              <button type="button" class="fire-pad-btn" id="hud-fire-btn">🚀<br/>Tembak</button>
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

    this.hudPilotEl = this.root.querySelector('#hud-pilot')!;
    this.hudScoreEl = this.root.querySelector('#hud-score')!;
    this.hudTimeEl = this.root.querySelector('#hud-time')!;
    this.hudFuelTextEl = this.root.querySelector('#hud-fuel-text')!;
    this.hudFuelBarEl = this.root.querySelector('#hud-fuel-bar')!;
    this.hudFuelBtnEl = this.root.querySelector('#hud-fuel-btn')!;
    this.hudAmmoTextEl = this.root.querySelector('#hud-ammo-text')!;
    this.hudAmmoBarEl = this.root.querySelector('#hud-ammo-bar')!;
    this.hudAmmoBtnEl = this.root.querySelector('#hud-ammo-btn')!;
    this.hudShieldEl = this.root.querySelector('#hud-shield')!;
    this.hudSectorProgressEl = this.root.querySelector('#hud-sector-progress')!;
    this.hudStarPowerEl = this.root.querySelector('#hud-star-power')!;
    this.hudStarPowerIconEl = this.root.querySelector('#hud-sp-icon')!;
    this.hudStarPowerBarEl = this.root.querySelector('#hud-sp-bar')!;
    this.hudStarPowerValEl = this.root.querySelector('#hud-sp-val')!;
    this.hudMuteBtnEl = this.root.querySelector('#hud-mute-btn')!;
    this.hudFirePadBtnEl = this.root.querySelector('#hud-fire-btn')!;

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
    let firePointerId: number | null = null;
    const releaseFire = (e: PointerEvent): void => {
      if (firePointerId !== e.pointerId) return;
      firePointerId = null;
      this.engine.setExternalFireHeld(false);
    };
    this.hudFirePadBtnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (firePointerId !== null) return;
      firePointerId = e.pointerId;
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
    window.addEventListener('resize', () => this.engine.handleResize());

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' && this.currentView === 'playing') {
        this.openPauseMenu();
      }
    });

    window.addEventListener('keydown', (e) => {
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.currentView === 'playing') {
        e.preventDefault();
        this.openPauseMenu();
      }
    });
  }

  private clearOverlay(): void {
    if (this.activeOverlayCleanup) {
      this.activeOverlayCleanup();
      this.activeOverlayCleanup = null;
    }
    this.overlayEl.scrollTop = 0;
    this.overlayEl.className = 'overlay-screen hidden';
    this.overlayEl.innerHTML = '';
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
  }

  private syncGradeTypography(grade: GradePreset): void {
    this.shellEl.dataset.grade = grade;
  }

  private renderWelcome(): void {
    this.clearOverlay();
    this.engine.pause();
    this.currentView = 'welcome';
    this.hudLayerEl.classList.add('hidden');

    const profiles = this.store.profiles;
    const active = this.activeProfile;
    const showCreateForm = this.creatingNewProfile || profiles.length === 0;
    this.syncGradeTypography(showCreateForm || !active ? this.draftGrade : active.gradePreset);

    this.overlayEl.className = 'overlay-screen welcome-bg';
    this.overlayEl.innerHTML = `
      <div class="hero-badge">✈️ Game Edukasi Matematika TK – SD</div>
      <h1 class="hero-title">Math Fighter</h1>
      <p class="hero-subtitle">Jawab soal untuk isi bahan bakar & amunisi, lalu jelajahi angkasa!</p>

      <div class="card card-scrollable">
        ${
          !showCreateForm && active
            ? this.renderExistingProfilesCard(profiles, active)
            : this.renderCreateProfileCard(profiles.length > 0)
        }

        <div style="margin-top:12px;display:flex;justify-content:center;">
          <button type="button" class="btn btn-outline btn-block" id="welcome-parent-btn" style="min-height:42px;font-size:0.88rem;">
            👨‍👩‍👧 Panel & Panduan Orang Tua
          </button>
        </div>
      </div>
    `;

    this.overlayEl.querySelector('#welcome-parent-btn')?.addEventListener('click', () => {
      this.openParentGate('welcome');
    });

    if (!showCreateForm && active) {
      this.bindExistingProfilesEvents(active);
    } else {
      this.bindCreateProfileEvents();
    }
  }

  private renderExistingProfilesCard(profiles: PlayerProfile[], active: PlayerProfile): string {
    const evalState = evaluateScreenTime(active.dailyUsage, active.screenTimeConfig);
    const rank = getPilotRankProgress(active.totalStars, active.highestSector);
    const allShips = Object.keys(SHIP_COLORS) as ShipColorKey[];

    return `
      <div class="form-group">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span class="form-label" style="margin:0;">Pilih Pilot</span>
          <button type="button" class="btn btn-outline" id="add-pilot-btn" style="min-height:38px;padding:6px 12px;font-size:0.88rem;">+ Pilot Baru</button>
        </div>

        <div class="profile-list">
          ${profiles
            .map((p) => {
              const color = SHIP_COLORS[p.avatarColor];
              const pRank = getPilotRankProgress(p.totalStars, p.highestSector);
              const isSelected = p.id === active.id;
              return `
                <div class="profile-item ${isSelected ? 'active' : ''}">
                  <div class="profile-meta" data-select-profile="${p.id}">
                    <div class="profile-dot" style="background:linear-gradient(135deg,${color.primary},${color.secondary});">✈️</div>
                    <div>
                      <div class="profile-name">${escapeHtml(p.name)} · ${pRank.current.icon} ${pRank.current.title}</div>
                      <div class="profile-sub">${GRADE_PRESETS[p.gradePreset].shortLabel} · ⭐ ${p.totalStars.toLocaleString('id-ID')} · Sektor ${p.highestSector}</div>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="rank-card">
        <div class="rank-card-head">
          <span>${rank.current.icon} <strong>${rank.current.title}</strong></span>
          <span>⭐ ${active.totalStars.toLocaleString('id-ID')} · S${active.highestSector}</span>
        </div>
        <div class="topic-bar" style="margin:6px 0;">
          <div class="topic-bar-fill" style="width:${rank.progressPct}%"></div>
        </div>
        <div class="muted-note" style="font-size:0.84rem;">
          ${
            rank.next
              ? `Syarat ${rank.next.icon} <strong>${rank.next.title}</strong>: ⭐ ${active.totalStars.toLocaleString('id-ID')}/${rank.next.minStars.toLocaleString('id-ID')} · Sektor ${active.highestSector}/${rank.next.minSector}`
              : '🎉 Pangkat tertinggi tercapai! Kamu Legenda Angkasa!'
          }
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Hanggar Pesawat</label>
        <div class="hangar-grid">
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

      ${
        active.gradePreset === 'tk'
          ? `<div class="co-view-banner">
              👨‍👩‍👧 <strong>Pendampingan Orang Tua (WHO & IDAI):</strong> Untuk usia TK (4–6 tahun), yuk bermain dan membaca soal bersama Ayah atau Bunda!
            </div>`
          : ''
      }

      <div class="guideline-box" style="margin-bottom:12px;">
        <h4>⏱️ Waktu Sehat Hari Ini (${escapeHtml(active.name)})</h4>
        <p>
          Sisa kuota bermain: <strong>${formatTimeClock(evalState.remainingSeconds)}</strong> ·
          Jeda mata 20-20-20 setiap <strong>${active.screenTimeConfig.eyeBreakIntervalMinutes} menit</strong>.
        </p>
      </div>

      <button type="button" class="btn btn-primary btn-block" id="start-mission-btn">
        🚀 Mulai Misi Terbang (${escapeHtml(active.name)})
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
      this.renderWelcome();
    });

    this.overlayEl.querySelector('#start-mission-btn')?.addEventListener('click', () => {
      this.beginMissionForProfile(active);
    });
  }

  private renderCreateProfileCard(hasExisting: boolean): string {
    return `
      <form id="create-pilot-form">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h2 style="font-size:1.25rem;">Daftar Pilot Baru</h2>
          ${
            hasExisting
              ? `<button type="button" class="btn btn-outline" id="cancel-create-btn" style="min-height:34px;padding:4px 10px;font-size:0.78rem;">← Kembali</button>`
              : ''
          }
        </div>

        <div class="form-group">
          <label class="form-label" for="pilot-name-input">Siapa nama pilotnya?</label>
          <input
            id="pilot-name-input"
            class="text-input"
            type="text"
            maxlength="24"
            placeholder="Contoh: Bintang, Aisyah, Raka..."
            value="${escapeHtml(this.draftName)}"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label">Pilih Jenjang Belajar (Soal terkunci sesuai jenjang)</label>
          <div class="grade-grid">
            ${(Object.keys(GRADE_PRESETS) as GradePreset[])
              .map((key) => {
                const g = GRADE_PRESETS[key];
                return `
                  <button type="button" class="grade-option ${this.draftGrade === key ? 'selected' : ''}" data-grade="${key}">
                    <strong>${g.shortLabel}</strong>
                    <span>${g.ageRange}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
          <p class="muted-note" style="margin:8px 0 0;">
            📚 Materi ${GRADE_PRESETS[this.draftGrade].shortLabel}: ${GRADE_PRESETS[this.draftGrade].curriculumSummary}
          </p>
        </div>

        ${
          this.draftGrade === 'tk'
            ? `<div class="co-view-banner">
                👨‍👩‍👧 <strong>Saran WHO & IDAI:</strong> Untuk usia TK (4–6 tahun), bermain sambil didampingi Ayah/Bunda membuat belajar jauh lebih seru & aman.
              </div>`
            : ''
        }

        <div class="guideline-box" style="margin-bottom:12px;">
          <h4>✈️ Pesawat Awal: Matahari</h4>
          <p>
            Semua pilot memulai dengan pesawat <strong>Matahari</strong>. Kumpulkan minimal <strong>5.000 ⭐</strong> dan jelajahi sektor lebih tinggi untuk membuka 6 pesawat lainnya di Hanggar!
          </p>
        </div>

        <button type="submit" class="btn btn-primary btn-block">
          🚀 Siapkan Pesawat & Mulai!
        </button>
      </form>
    `;
  }

  private bindCreateProfileEvents(): void {
    const nameInput = this.overlayEl.querySelector<HTMLInputElement>('#pilot-name-input');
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
    this.hudLayerEl.classList.remove('hidden');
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

    this.clearOverlay();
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
        this.clearOverlay();
        if (purpose === 'preflight_fuel') {
          // Fill initial fuel visually then ask Ammo quiz before launch
          this.engine.refillFuel(INITIAL_FUEL_REWARD);
          this.openQuizModal('preflight_ammo');
          return;
        }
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
    this.hudTimeEl.textContent = `⏱️ ${formatTimeClock(evaluation.remainingSeconds)}`;
    this.hudTimeEl.classList.toggle('wind-down', evaluation.status === 'WIND_DOWN');
  }

  private updateHudDom(hud: HudSnapshot): void {
    const profile = this.activeProfile;
    const name = profile?.name ?? 'Pilot';
    this.hudPilotEl.textContent = `✈️ ${name} · S${hud.sector}`;
    this.hudScoreEl.textContent = `⭐ ${hud.score}`;

    const fuelPct = Math.max(0, Math.min(100, Math.round((hud.fuel / MAX_FUEL) * 100)));
    this.hudFuelTextEl.textContent = `${fuelPct}%`;
    this.hudFuelBarEl.style.width = `${fuelPct}%`;
    this.hudFuelBtnEl.classList.toggle('low', fuelPct <= 22);

    const ammoPct = Math.max(0, Math.min(100, Math.round((hud.ammo / MAX_AMMO) * 100)));
    this.hudAmmoTextEl.textContent = `${hud.ammo}/${MAX_AMMO}`;
    this.hudAmmoBarEl.style.width = `${ammoPct}%`;
    this.hudAmmoBtnEl.classList.toggle('low', hud.ammo <= 4);

    this.hudShieldEl.textContent =
      '🛡️'.repeat(hud.shield) + '🤍'.repeat(Math.max(0, hud.maxShield - hud.shield));
    this.hudSectorProgressEl.textContent = hud.isBossActive
      ? '👾 Mini-Boss!'
      : `🎯 ${hud.sectorProgress}/${hud.sectorGoal}`;

    if (hud.doubleLaserSec > 0) {
      const remainPct = Math.max(
        0,
        Math.min(100, Math.round((hud.doubleLaserSec / DOUBLE_LASER_DURATION_SEC) * 100))
      );
      this.hudStarPowerEl.classList.add('active');
      this.hudStarPowerIconEl.textContent = '⚡2x';
      this.hudStarPowerBarEl.style.width = `${remainPct}%`;
      this.hudStarPowerValEl.textContent = `⏱ ${hud.doubleLaserSec}d`;
    } else {
      this.hudStarPowerEl.classList.remove('active');
      this.hudStarPowerIconEl.textContent = '🌟';
      this.hudStarPowerBarEl.style.width = `${hud.starPowerPct}%`;
      this.hudStarPowerValEl.textContent = `${hud.starPowerPct}%`;
    }
  }

  private openPauseMenu(): void {
    this.clearOverlay();
    this.engine.pause();
    this.saveCurrentRunHighs();
    this.currentView = 'paused';
    const profile = this.activeProfile;
    const hud = this.engine.getHudSnapshot();

    this.overlayEl.className = 'overlay-screen';
    this.overlayEl.innerHTML = `
      <div class="card center-text" role="dialog" aria-modal="true">
        <h2>⏸️ Pesawat Dijeda</h2>
        <p class="muted-note" style="margin-top:6px;">
          Sektor ${hud.sector}: <strong>${escapeHtml(hud.sectorName)}</strong> · Skor ⭐ ${hud.score}
          ${profile ? `<br/>${getLevelPhaseLabel(profile.adaptiveState.skillLevel)}` : ''}
        </p>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:16px;">
          <button type="button" class="btn btn-primary btn-block" id="pause-resume-btn">▶️ Lanjut Terbang</button>
          <button type="button" class="btn btn-sky btn-block" id="pause-parent-btn">👨‍👩‍👧 Panel Orang Tua</button>
          <button type="button" class="btn btn-outline btn-block" id="pause-home-btn">🏠 Kembali ke Hanggar</button>
        </div>
      </div>
    `;

    this.overlayEl.querySelector('#pause-resume-btn')?.addEventListener('click', () => {
      this.clearOverlay();
      this.currentView = 'playing';
      this.engine.resume();
    });

    this.overlayEl.querySelector('#pause-parent-btn')?.addEventListener('click', () => {
      this.openParentGate('paused');
    });

    this.overlayEl.querySelector('#pause-home-btn')?.addEventListener('click', () => {
      this.renderWelcome();
    });
  }

  private openEyeBreak(profile: PlayerProfile, onAfterBreak?: () => void): void {
    this.clearOverlay();
    this.currentView = 'eyebreak';
    this.activeOverlayCleanup = mountEyeBreakModal(
      this.overlayEl,
      profile.screenTimeConfig.eyeBreakDurationSeconds,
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
        this.engine.resume();
      }
    );
  }

  private openDailyLimitLock(profile: PlayerProfile): void {
    this.clearOverlay();
    this.currentView = 'daily_limit';
    mountDailyLimitModal(
      this.overlayEl,
      profile,
      () => this.openParentGate('daily_limit'),
      () => this.renderWelcome()
    );
  }

  private openBedtimeLock(profile: PlayerProfile): void {
    this.clearOverlay();
    this.currentView = 'bedtime';
    mountBedtimeModal(
      this.overlayEl,
      profile,
      () => this.openParentGate('bedtime'),
      () => this.renderWelcome()
    );
  }

  private openParentGate(returnTo: AppView): void {
    this.clearOverlay();
    this.returnViewAfterParent = returnTo;
    this.currentView = 'parent_gate';
    mountParentalGateModal(this.overlayEl, this.store.parentPinHash, {
      onUnlocked: () => this.openParentDashboard(),
      onCancel: () => this.returnFromParent(),
    });
  }

  private openParentDashboard(): void {
    this.clearOverlay();
    this.currentView = 'parent_dashboard';
    mountParentDashboard(this.overlayEl, this.store, this.activeProfile, {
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
