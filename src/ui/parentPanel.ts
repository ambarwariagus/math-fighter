import { getPilotRankProgress } from '../game/starRewards';
import {
  getAccuracyPercentage,
  getLevelPhaseLabel,
  setDifficultyBounds,
} from '../math/adaptiveEngine';
import {
  ALL_MATH_TOPICS,
  GRADE_PRESETS,
  TOPIC_LABELS_ID,
  type GradePreset,
} from '../math/types';
import type { AppStorageData, PlayerProfile } from '../storage/profileStore';
import { SCREEN_TIME_RESEARCH_NOTES } from '../wellbeing/guidelines';
import {
  generateAdultChallenge,
  hashPin,
  isValidPinFormat,
  verifyAdultChallenge,
  verifyPin,
} from '../wellbeing/parentalGate';
import {
  ensureTodayUsage,
  evaluateScreenTime,
  formatHourMinute,
  formatTimeClock,
  grantBonusTime,
} from '../wellbeing/screenTimeManager';
import { activateDialogFocus } from './dialogFocus';
import { escapeHtml } from './escapeHtml';

export interface ParentGateCallbacks {
  onUnlocked: () => void;
  onCancel: () => void;
}

export function mountParentalGateModal(
  container: HTMLElement,
  parentPinHash: string | null,
  callbacks: ParentGateCallbacks
): () => void {
  const usesPin = Boolean(parentPinHash);
  let challenge = generateAdultChallenge();
  let releaseFocus: (() => void) | null = null;

  const render = (errorMsg = ''): void => {
    releaseFocus?.();
    container.className = 'overlay-screen';
    container.innerHTML = `
      <div class="card" role="dialog" aria-modal="true" aria-labelledby="parent-gate-title">
        <div class="quiz-badge preflight modal-badge-gap">🔒 Panel Orang Tua</div>
        <h2 id="parent-gate-title">${usesPin ? 'Masukkan PIN' : 'Verifikasi Orang Tua'}</h2>
        <p class="muted-note modal-copy-gap">
          ${
            usesPin
              ? 'Masukkan 4 digit PIN untuk membuka Panel Orang Tua.'
              : 'Jawab hitungan singkat berikut untuk membuka Panel Orang Tua.'
          }
        </p>

        ${
          !usesPin
            ? `<div class="parent-challenge-box">${challenge.prompt}</div>`
            : '<div class="quiz-spacer" aria-hidden="true"></div>'
        }

        <form id="parent-gate-form">
          <div class="form-group">
            <label class="sr-only" for="parent-gate-input">
              ${usesPin ? 'PIN 4 digit Orang Tua' : 'Jawaban verifikasi orang tua'}
            </label>
            <input
              id="parent-gate-input"
              class="text-input ${usesPin ? 'pin-input' : ''}"
              type="${usesPin ? 'password' : 'number'}"
              inputmode="numeric"
              maxlength="${usesPin ? '4' : '6'}"
              placeholder="${usesPin ? '••••' : 'Jawaban'}"
              autocomplete="off"
              required
            />
          </div>
          ${
            errorMsg
              ? `<div class="quiz-feedback hint modal-toast" role="alert">⚠️ ${escapeHtml(errorMsg)}</div>`
              : ''
          }
          <div class="inline-row">
            <button type="button" class="btn btn-outline" id="gate-cancel-btn">Batal</button>
            <button type="submit" class="btn btn-sky">Masuk</button>
          </div>
        </form>
      </div>
    `;

    const dialogEl = container.querySelector<HTMLElement>('[role="dialog"]')!;
    const inputEl = container.querySelector<HTMLInputElement>('#parent-gate-input');
    releaseFocus = activateDialogFocus(dialogEl, {
      initialFocus: inputEl,
      onEscape: callbacks.onCancel,
    });

    container.querySelector('#gate-cancel-btn')?.addEventListener('click', callbacks.onCancel);
    container.querySelector('#parent-gate-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = inputEl?.value ?? '';
      if (usesPin) {
        if (verifyPin(val, parentPinHash)) {
          callbacks.onUnlocked();
        } else {
          render('PIN salah. Silakan coba lagi.');
        }
      } else {
        if (verifyAdultChallenge(challenge, val)) {
          callbacks.onUnlocked();
        } else {
          challenge = generateAdultChallenge();
          render('Jawaban salah. Coba soal baru di atas.');
        }
      }
    });
  };

  render();

  return () => {
    releaseFocus?.();
    releaseFocus = null;
  };
}

export interface ParentDashboardCallbacks {
  onUpdateProfile: (updated: PlayerProfile) => void;
  onDeleteProfile: (profileId: string) => void;
  onUpdatePinHash: (pinHash: string | null) => void;
  onClose: () => void;
}

type DashboardTab = 'report' | 'settings' | 'research';

export function mountParentDashboard(
  container: HTMLElement,
  store: AppStorageData,
  profile: PlayerProfile | null,
  callbacks: ParentDashboardCallbacks
): () => void {
  let activeTab: DashboardTab = profile ? 'report' : 'research';
  let currentProfile = profile;
  let currentPinHash = store.parentPinHash;
  let toastMessage = '';
  let toastKind: 'success' | 'error' = 'success';
  let confirmingDelete = false;
  let releaseFocus: (() => void) | null = null;

  const render = (focusTab?: DashboardTab): void => {
    releaseFocus?.();
    container.className = 'overlay-screen';
    const evalState = currentProfile
      ? evaluateScreenTime(currentProfile.dailyUsage, currentProfile.screenTimeConfig)
      : null;

    container.innerHTML = `
      <div class="card card-scrollable" role="dialog" aria-modal="true" aria-labelledby="parent-panel-title">
        <div class="quiz-header">
          <div>
            <div class="quiz-badge preflight">👨‍👩‍👧 Panel Orang Tua</div>
            <h2 id="parent-panel-title" class="panel-heading">${currentProfile ? `Pilot: ${escapeHtml(currentProfile.name)}` : 'Panduan Orang Tua'}</h2>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="parent-close-btn">Tutup</button>
        </div>

        <div class="tab-row" role="tablist" aria-label="Menu Panel Orang Tua">
          <button type="button" role="tab" id="tab-report" aria-selected="${activeTab === 'report'}" aria-controls="parent-tab-body" class="tab-btn ${activeTab === 'report' ? 'active' : ''}" data-tab="report" ${!currentProfile ? 'disabled' : ''}>📊 Laporan</button>
          <button type="button" role="tab" id="tab-settings" aria-selected="${activeTab === 'settings'}" aria-controls="parent-tab-body" class="tab-btn ${activeTab === 'settings' ? 'active' : ''}" data-tab="settings" ${!currentProfile ? 'disabled' : ''}>⚙️ Batas & Level</button>
          <button type="button" role="tab" id="tab-research" aria-selected="${activeTab === 'research'}" aria-controls="parent-tab-body" class="tab-btn ${activeTab === 'research' ? 'active' : ''}" data-tab="research">🩺 Riset WHO/IDAI</button>
        </div>

        ${
          toastMessage
            ? `<div class="quiz-feedback ${toastKind === 'error' ? 'hint' : 'success'} modal-toast" role="status" aria-live="polite">${toastKind === 'error' ? '⚠️' : '✅'} ${escapeHtml(toastMessage)}</div>`
            : ''
        }

        <div id="parent-tab-body" role="tabpanel" aria-labelledby="tab-${activeTab}">
          ${renderTabBody(activeTab, currentProfile, evalState, currentPinHash, confirmingDelete)}
        </div>
      </div>
    `;

    const dialogEl = container.querySelector<HTMLElement>('[role="dialog"]')!;
    const closeBtn = container.querySelector<HTMLButtonElement>('#parent-close-btn');
    const targetTabBtn = focusTab
      ? container.querySelector<HTMLButtonElement>(`[data-tab="${focusTab}"]`)
      : null;

    releaseFocus = activateDialogFocus(dialogEl, {
      initialFocus: targetTabBtn ?? dialogEl,
      onEscape: callbacks.onClose,
      restoreFocus: false,
    });

    closeBtn?.addEventListener('click', callbacks.onClose);

    const tabButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('.tab-btn'));
    tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.tab as DashboardTab;
        if (next && next !== activeTab) {
          activeTab = next;
          toastMessage = '';
          confirmingDelete = false;
          render(next);
        }
      });

      btn.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const enabledTabs = tabButtons.filter((b) => !b.disabled);
        const idx = enabledTabs.indexOf(btn);
        if (idx === -1) return;
        e.preventDefault();
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        const nextBtn = enabledTabs[(idx + dir + enabledTabs.length) % enabledTabs.length];
        const nextTab = nextBtn.dataset.tab as DashboardTab;
        if (nextTab) {
          activeTab = nextTab;
          toastMessage = '';
          confirmingDelete = false;
          render(nextTab);
        }
      });
    });

    if (activeTab === 'settings' && currentProfile) {
      bindSettingsHandlers(
        container,
        currentProfile,
        currentPinHash,
        (updated, msg) => {
          currentProfile = updated;
          toastMessage = msg;
          toastKind = 'success';
          confirmingDelete = false;
          callbacks.onUpdateProfile(updated);
          render();
          container.scrollTop = 0;
        },
        (nextHash, msg, isError) => {
          currentPinHash = nextHash;
          toastMessage = msg;
          toastKind = isError ? 'error' : 'success';
          if (!isError) {
            callbacks.onUpdatePinHash(nextHash);
          }
          render();
          container.scrollTop = 0;
        },
        () => {
          confirmingDelete = !confirmingDelete;
          render();
        },
        () => {
          if (currentProfile) {
            callbacks.onDeleteProfile(currentProfile.id);
          }
        }
      );
    }
  };

  render();

  return () => {
    releaseFocus?.();
    releaseFocus = null;
  };
}

function renderTabBody(
  tab: DashboardTab,
  profile: PlayerProfile | null,
  evalState: ReturnType<typeof evaluateScreenTime> | null,
  parentPinHash: string | null,
  confirmingDelete: boolean
): string {
  if (tab === 'research' || !profile) {
    return `
      <p class="muted-note modal-copy-bottom">
        Math Fighter dirancang mengikuti rekomendasi kesehatan anak dari WHO, IDAI (Ikatan Dokter Anak Indonesia), AAP, dan pedoman kesehatan mata 20-20-20:
      </p>
      ${SCREEN_TIME_RESEARCH_NOTES.map(
        (note) => `
        <div class="guideline-box">
          <h4>${escapeHtml(note.org)}</h4>
          <strong class="guideline-subtitle">${escapeHtml(note.title)}</strong>
          <p>${escapeHtml(note.summary)}</p>
        </div>
      `
      ).join('')}
      <p class="muted-note">
        Tips tambahan: pastikan pencahayaan ruangan terang, jarak layar 30–40 cm, dan ajak anak berdiskusi saat menemukan soal yang sulit.
      </p>
    `;
  }

  if (tab === 'report') {
    const overallAcc = getAccuracyPercentage(profile.adaptiveState);
    const rank = getPilotRankProgress(profile.totalStars, profile.highestSector);
    const todayUsage = ensureTodayUsage(profile.dailyUsage);
    const limitSec = evalState
      ? evalState.totalAllowedSeconds
      : Math.max(60, profile.screenTimeConfig.dailyLimitMinutes * 60) + todayUsage.bonusSeconds;
    const remainingSec = evalState
      ? evalState.remainingSeconds
      : Math.max(0, Math.round(limitSec - todayUsage.usedSeconds));
    const usedSec = Math.max(0, limitSec - remainingSec);
    const usedText = formatTimeClock(usedSec);
    const remainingText = formatTimeClock(remainingSec);
    const usagePct = Math.min(100, Math.round((usedSec / Math.max(1, limitSec)) * 100));
    const todayAcc =
      todayUsage.solvedToday > 0
        ? Math.round((todayUsage.correctToday / todayUsage.solvedToday) * 100)
        : 0;

    const topicRows = ALL_MATH_TOPICS.map((topic) => {
      const stat = profile.adaptiveState.topicStats[topic] ?? { attempts: 0, correct: 0 };
      if (stat.attempts === 0) return '';
      const pct = Math.round((stat.correct / stat.attempts) * 100);
      const tone = pct >= 80 ? 'strong' : pct >= 55 ? 'mid' : 'needs-work';
      return `
        <div class="topic-row">
          <div class="topic-row-head">
            <span>${TOPIC_LABELS_ID[topic]}</span>
            <span class="topic-score">${stat.correct}/${stat.attempts} · ${pct}%</span>
          </div>
          <div class="topic-bar" role="progressbar" aria-label="${TOPIC_LABELS_ID[topic]}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
            <div class="topic-bar-fill ${tone}" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="report-hero">
        <div class="report-hero-top">
          <span class="report-level-title">${getLevelPhaseLabel(profile.adaptiveState.skillLevel)}</span>
          <span class="report-level-chip">Lv ${profile.adaptiveState.minLevel}–${profile.adaptiveState.maxLevel}</span>
        </div>
        <div class="report-hero-rank">
          <span>${rank.current.icon} ${rank.current.title}</span>
          <span class="report-star-badge">⭐ ${profile.totalStars.toLocaleString('id-ID')}</span>
        </div>
      </div>

      <div class="report-today-card">
        <div class="report-today-head">
          <span>⏱️ Waktu Terbang Hari Ini</span>
          <span class="report-today-nums">Terpakai <strong>${usedText}</strong> · Sisa <strong>${remainingText}</strong></span>
        </div>
        <div class="topic-bar report-usage-bar" role="progressbar" aria-label="Penggunaan waktu bermain hari ini" aria-valuenow="${usagePct}" aria-valuemin="0" aria-valuemax="100">
          <div class="topic-bar-fill ${usagePct >= 85 ? 'needs-work' : ''}" style="width:${usagePct}%"></div>
        </div>
        <div class="report-today-foot">
          <span>Hari ini: <strong>${todayUsage.solvedToday} soal</strong>${todayUsage.solvedToday > 0 ? ` (${todayAcc}% benar)` : ''}</span>
          <span>${todayUsage.sessionsToday} sesi</span>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-box">
          <strong>${profile.totalSolved}</strong>
          <span>Total Soal</span>
        </div>
        <div class="stat-box">
          <strong>${overallAcc}%</strong>
          <span>Akurasi</span>
        </div>
        <div class="stat-box">
          <strong>S${profile.highestSector}</strong>
          <span>Rekor Misi</span>
        </div>
      </div>

      <h3 class="section-subheading">Penguasaan per Materi</h3>
      <div class="topic-list-card">
        ${
          topicRows ||
          '<p class="muted-note">Belum ada soal yang diselesaikan. Mulai terbang untuk melihat analisis penguasaan topik anak.</p>'
        }
      </div>
    `;
  }

  // Settings tab
  const cfg = profile.screenTimeConfig;
  const bedtimeStartVal = formatHourMinute(cfg.bedtimeStartHour, cfg.bedtimeStartMinute);
  const bedtimeEndVal = formatHourMinute(cfg.bedtimeEndHour, cfg.bedtimeEndMinute);

  return `
    <form id="parent-settings-form" class="settings-stack">
      <section class="settings-card">
        <h3 class="settings-card-title">⏱️ Waktu Bermain & Jam Malam</h3>
        <div class="field-grid-2">
          <div>
            <label class="sub-field-label" for="cfg-daily-limit">Batas Harian (mnt)</label>
            <input id="cfg-daily-limit" class="text-input" type="number" min="5" max="120" value="${cfg.dailyLimitMinutes}" />
          </div>
          <div>
            <label class="sub-field-label" for="cfg-eye-break">Jeda Mata (mnt)</label>
            <input id="cfg-eye-break" class="text-input" type="number" min="5" max="40" value="${cfg.eyeBreakIntervalMinutes}" />
          </div>
        </div>

        <div class="settings-subblock">
          <label class="checkbox-row" for="cfg-bedtime-enabled">
            <input id="cfg-bedtime-enabled" type="checkbox" ${cfg.bedtimeEnabled ? 'checked' : ''} />
            <span>Kunci Jam Malam</span>
          </label>
          <div class="field-grid-2 field-subgrid">
            <div>
              <label class="sub-field-label" for="cfg-bed-start">Mulai Tidur</label>
              <input id="cfg-bed-start" class="text-input" type="time" value="${bedtimeStartVal}" />
            </div>
            <div>
              <label class="sub-field-label" for="cfg-bed-end">Bangun Pagi</label>
              <input id="cfg-bed-end" class="text-input" type="time" value="${bedtimeEndVal}" />
            </div>
          </div>
        </div>
      </section>

      <section class="settings-card">
        <h3 class="settings-card-title">📚 Jenjang & Level Soal</h3>
        <div class="settings-field">
          <label class="sub-field-label" for="cfg-grade-preset">Jenjang Belajar</label>
          <select id="cfg-grade-preset" class="select-input">
            ${(Object.keys(GRADE_PRESETS) as GradePreset[])
              .map((key) => {
                const g = GRADE_PRESETS[key];
                return `<option value="${key}" ${profile.gradePreset === key ? 'selected' : ''}>${g.label} (Lv ${g.recommendedMin}–${g.recommendedMax})</option>`;
              })
              .join('')}
          </select>
        </div>

        <div class="field-grid-2 settings-subblock">
          <div>
            <label class="sub-field-label" for="cfg-min-lvl">Level Min (1–12)</label>
            <input id="cfg-min-lvl" class="text-input" type="number" min="1" max="12" value="${profile.adaptiveState.minLevel}" />
          </div>
          <div>
            <label class="sub-field-label" for="cfg-max-lvl">Level Maks (1–12)</label>
            <input id="cfg-max-lvl" class="text-input" type="number" min="1" max="12" value="${profile.adaptiveState.maxLevel}" />
          </div>
        </div>

        <div class="settings-subblock">
          <label class="checkbox-row" for="cfg-voice-read">
            <input id="cfg-voice-read" type="checkbox" ${profile.voiceReadEnabled ? 'checked' : ''} />
            <span>Bacakan soal otomatis (Suara Indonesia)</span>
          </label>
        </div>
      </section>

      <button type="submit" class="btn btn-primary btn-block">💾 Simpan Pengaturan</button>
    </form>

    <div class="settings-stack settings-secondary">
      <section class="settings-card">
        <h3 class="settings-card-title">⚡ Tambah Waktu Hari Ini</h3>
        <div class="inline-row">
          <button type="button" class="btn btn-amber" id="bonus-10-btn">+10 Menit</button>
          <button type="button" class="btn btn-sky" id="bonus-15-btn">+15 Menit</button>
        </div>
      </section>

      <section class="settings-card">
        <div class="settings-card-head">
          <h3 class="settings-card-title">🔒 PIN Orang Tua</h3>
          <span class="settings-status-chip ${parentPinHash ? 'active' : ''}">${parentPinHash ? 'Aktif' : 'Belum diatur'}</span>
        </div>
        <div class="inline-row">
          <input id="cfg-pin-input" class="text-input" type="password" inputmode="numeric" maxlength="4" placeholder="4 digit PIN baru" aria-label="PIN Orang Tua 4 digit" />
          <button type="button" class="btn btn-outline pin-save-btn" id="save-pin-btn">Simpan PIN</button>
        </div>
      </section>

      <section class="danger-zone">
        <div class="form-label danger-title">Kelola Profil Pilot</div>
        <p class="muted-note danger-copy">
          Menghapus profil akan menghapus seluruh progres belajar pilot ini.
        </p>
        ${
          confirmingDelete
            ? `<div class="inline-row">
                <button type="button" class="btn btn-outline" id="cancel-delete-profile-btn">Batal</button>
                <button type="button" class="btn btn-danger-soft" id="confirm-delete-profile-btn">Ya, Hapus ${escapeHtml(profile.name)}</button>
              </div>`
            : `<button type="button" class="btn btn-danger-soft btn-block" id="request-delete-profile-btn">🗑️ Hapus Profil ${escapeHtml(profile.name)}</button>`
        }
      </section>
    </div>
  `;
}

function parseTimeString(value: string, fallbackH: number, fallbackM: number): [number, number] {
  const parts = value.split(':');
  if (parts.length !== 2) return [fallbackH, fallbackM];
  const h = Number.parseInt(parts[0], 10);
  const m = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return [fallbackH, fallbackM];
  return [Math.max(0, Math.min(23, h)), Math.max(0, Math.min(59, m))];
}

function bindSettingsHandlers(
  container: HTMLElement,
  profile: PlayerProfile,
  _pinHash: string | null,
  onProfileSaved: (updated: PlayerProfile, msg: string) => void,
  onPinSaved: (nextHash: string | null, msg: string, isError: boolean) => void,
  onToggleConfirmDelete: () => void,
  onConfirmedDelete: () => void
): void {
  const gradeSelect = container.querySelector<HTMLSelectElement>('#cfg-grade-preset');
  const minLvlInput = container.querySelector<HTMLInputElement>('#cfg-min-lvl');
  const maxLvlInput = container.querySelector<HTMLInputElement>('#cfg-max-lvl');
  gradeSelect?.addEventListener('change', () => {
    const selected = gradeSelect.value as GradePreset;
    const preset = GRADE_PRESETS[selected];
    if (!preset) return;
    if (minLvlInput) minLvlInput.value = String(preset.recommendedMin);
    if (maxLvlInput) maxLvlInput.value = String(preset.recommendedMax);
  });

  const form = container.querySelector<HTMLFormElement>('#parent-settings-form');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const dailyLimit = Math.max(
      5,
      Math.min(120, Number.parseInt(container.querySelector<HTMLInputElement>('#cfg-daily-limit')?.value ?? '30', 10) || 30)
    );
    const eyeInterval = Math.max(
      5,
      Math.min(40, Number.parseInt(container.querySelector<HTMLInputElement>('#cfg-eye-break')?.value ?? '20', 10) || 20)
    );
    const bedtimeEnabled = Boolean(
      container.querySelector<HTMLInputElement>('#cfg-bedtime-enabled')?.checked
    );
    const [bedStartH, bedStartM] = parseTimeString(
      container.querySelector<HTMLInputElement>('#cfg-bed-start')?.value ?? '20:00',
      profile.screenTimeConfig.bedtimeStartHour,
      profile.screenTimeConfig.bedtimeStartMinute
    );
    const [bedEndH, bedEndM] = parseTimeString(
      container.querySelector<HTMLInputElement>('#cfg-bed-end')?.value ?? '06:00',
      profile.screenTimeConfig.bedtimeEndHour,
      profile.screenTimeConfig.bedtimeEndMinute
    );
    const selectedGrade = (container.querySelector<HTMLSelectElement>('#cfg-grade-preset')?.value ??
      profile.gradePreset) as GradePreset;
    const minLvl = Number.parseInt(
      container.querySelector<HTMLInputElement>('#cfg-min-lvl')?.value ?? '1',
      10
    ) || 1;
    const maxLvl = Number.parseInt(
      container.querySelector<HTMLInputElement>('#cfg-max-lvl')?.value ?? '12',
      10
    ) || 12;
    const voiceReadEnabled = Boolean(
      container.querySelector<HTMLInputElement>('#cfg-voice-read')?.checked
    );

    const nextAdaptive = setDifficultyBounds(profile.adaptiveState, minLvl, maxLvl);

    const updated: PlayerProfile = {
      ...profile,
      gradePreset: selectedGrade,
      voiceReadEnabled,
      adaptiveState: nextAdaptive,
      screenTimeConfig: {
        ...profile.screenTimeConfig,
        dailyLimitMinutes: dailyLimit,
        eyeBreakIntervalMinutes: eyeInterval,
        bedtimeEnabled,
        bedtimeStartHour: bedStartH,
        bedtimeStartMinute: bedStartM,
        bedtimeEndHour: bedEndH,
        bedtimeEndMinute: bedEndM,
      },
    };
    onProfileSaved(updated, 'Pengaturan berhasil disimpan.');
  });

  container.querySelector('#bonus-10-btn')?.addEventListener('click', () => {
    const updated: PlayerProfile = {
      ...profile,
      dailyUsage: grantBonusTime(profile.dailyUsage, 10),
    };
    onProfileSaved(updated, 'Waktu bermain +10 menit ditambahkan.');
  });

  container.querySelector('#bonus-15-btn')?.addEventListener('click', () => {
    const updated: PlayerProfile = {
      ...profile,
      dailyUsage: grantBonusTime(profile.dailyUsage, 15),
    };
    onProfileSaved(updated, 'Waktu bermain +15 menit ditambahkan.');
  });

  container.querySelector('#save-pin-btn')?.addEventListener('click', () => {
    const pinVal = container.querySelector<HTMLInputElement>('#cfg-pin-input')?.value ?? '';
    if (!isValidPinFormat(pinVal)) {
      onPinSaved(_pinHash, 'PIN harus 4 digit angka.', true);
      return;
    }
    onPinSaved(hashPin(pinVal), 'PIN berhasil disimpan.', false);
  });

  container.querySelector('#request-delete-profile-btn')?.addEventListener('click', onToggleConfirmDelete);
  container.querySelector('#cancel-delete-profile-btn')?.addEventListener('click', onToggleConfirmDelete);
  container.querySelector('#confirm-delete-profile-btn')?.addEventListener('click', onConfirmedDelete);
}
