import { getPilotRankProgress } from '../game/starRewards';
import {
  applyGradePresetBounds,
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
  evaluateScreenTime,
  formatHourMinute,
  formatTimeClock,
  grantBonusTime,
} from '../wellbeing/screenTimeManager';
import { escapeHtml } from './escapeHtml';

export interface ParentGateCallbacks {
  onUnlocked: () => void;
  onCancel: () => void;
}

export function mountParentalGateModal(
  container: HTMLElement,
  parentPinHash: string | null,
  callbacks: ParentGateCallbacks
): void {
  const usesPin = Boolean(parentPinHash);
  let challenge = generateAdultChallenge();

  const render = (errorMsg = ''): void => {
    container.className = 'overlay-screen';
    container.innerHTML = `
      <div class="card" role="dialog" aria-modal="true">
        <div class="quiz-badge preflight" style="margin-bottom:8px;">🔒 Gerbang Orang Tua</div>
        <h2>Verifikasi Orang Tua / Guru</h2>
        <p class="muted-note" style="margin-top:6px;">
          ${
            usesPin
              ? 'Masukkan PIN 4 digit Orang Tua yang telah diatur sebelumnya.'
              : 'Selesaikan hitungan singkat berikut untuk membuka pengaturan batas waktu & laporan belajar:'
          }
        </p>

        ${
          !usesPin
            ? `<div style="font-family:var(--font-display);font-size:1.55rem;font-weight:700;font-variant-numeric:tabular-nums;text-align:center;background:#f0f9ff;padding:12px;border-radius:14px;margin:12px 0;color:#0369a1;">
                ${challenge.prompt}
              </div>`
            : '<div style="height:10px"></div>'
        }

        <form id="parent-gate-form">
          <div class="form-group">
            <input
              id="parent-gate-input"
              class="text-input"
              type="${usesPin ? 'password' : 'number'}"
              inputmode="numeric"
              maxlength="${usesPin ? '4' : '6'}"
              placeholder="${usesPin ? 'Masukkan 4 digit PIN' : 'Ketik hasil hitungan...'}"
              autocomplete="off"
              required
            />
          </div>
          ${
            errorMsg
              ? `<div class="quiz-feedback hint" style="margin-bottom:10px;">⚠️ ${escapeHtml(errorMsg)}</div>`
              : ''
          }
          <div class="inline-row">
            <button type="button" class="btn btn-outline" id="gate-cancel-btn">Batal</button>
            <button type="submit" class="btn btn-sky">Buka Panel</button>
          </div>
        </form>
      </div>
    `;

    const inputEl = container.querySelector<HTMLInputElement>('#parent-gate-input');
    inputEl?.focus();

    container.querySelector('#gate-cancel-btn')?.addEventListener('click', callbacks.onCancel);
    container.querySelector('#parent-gate-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = inputEl?.value ?? '';
      if (usesPin) {
        if (verifyPin(val, parentPinHash)) {
          callbacks.onUnlocked();
        } else {
          render('PIN tidak cocok. Silakan coba lagi.');
        }
      } else {
        if (verifyAdultChallenge(challenge, val)) {
          callbacks.onUnlocked();
        } else {
          challenge = generateAdultChallenge();
          render('Jawaban belum tepat. Coba soal baru di atas ya.');
        }
      }
    });
  };

  render();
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
): void {
  let activeTab: DashboardTab = profile ? 'report' : 'research';
  let currentProfile = profile;
  let currentPinHash = store.parentPinHash;
  let toastMessage = '';
  let toastKind: 'success' | 'error' = 'success';
  let confirmingDelete = false;

  const render = (): void => {
    container.className = 'overlay-screen';
    const evalState = currentProfile
      ? evaluateScreenTime(currentProfile.dailyUsage, currentProfile.screenTimeConfig)
      : null;

    container.innerHTML = `
      <div class="card card-scrollable" role="dialog" aria-modal="true">
        <div class="quiz-header">
          <div>
            <div class="quiz-badge preflight">👨‍👩‍👧 Panel Orang Tua</div>
            <h2 style="margin-top:4px;">${currentProfile ? `Pilot: ${escapeHtml(currentProfile.name)}` : 'Panduan Orang Tua'}</h2>
          </div>
          <button type="button" class="btn btn-outline" id="parent-close-btn" style="min-height:40px;padding:6px 12px;">Tutup</button>
        </div>

        <div class="tab-row">
          <button type="button" class="tab-btn ${activeTab === 'report' ? 'active' : ''}" data-tab="report" ${!currentProfile ? 'disabled' : ''}>📊 Laporan</button>
          <button type="button" class="tab-btn ${activeTab === 'settings' ? 'active' : ''}" data-tab="settings" ${!currentProfile ? 'disabled' : ''}>⚙️ Batas & Level</button>
          <button type="button" class="tab-btn ${activeTab === 'research' ? 'active' : ''}" data-tab="research">🩺 Riset WHO/IDAI</button>
        </div>

        ${
          toastMessage
            ? `<div class="quiz-feedback ${toastKind === 'error' ? 'hint' : 'success'}" style="margin-bottom:10px;">${toastKind === 'error' ? '⚠️' : '✅'} ${escapeHtml(toastMessage)}</div>`
            : ''
        }

        <div id="parent-tab-body">
          ${renderTabBody(activeTab, currentProfile, evalState, currentPinHash, confirmingDelete)}
        </div>
      </div>
    `;

    container.querySelector('#parent-close-btn')?.addEventListener('click', callbacks.onClose);

    container.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.tab as DashboardTab;
        if (next) {
          activeTab = next;
          toastMessage = '';
          confirmingDelete = false;
          render();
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
      <p class="muted-note" style="margin-bottom:10px;">
        Math Fighter dirancang mengikuti rekomendasi kesehatan anak dari WHO, IDAI (Ikatan Dokter Anak Indonesia), AAP, dan pedoman kesehatan mata 20-20-20:
      </p>
      ${SCREEN_TIME_RESEARCH_NOTES.map(
        (note) => `
        <div class="guideline-box">
          <h4>${escapeHtml(note.org)}</h4>
          <strong style="font-size:0.84rem;color:#0f172a;">${escapeHtml(note.title)}</strong>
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
    const remainingText = evalState ? formatTimeClock(evalState.remainingSeconds) : '00:00';
    const usedMins = Math.round(profile.dailyUsage.usedSeconds / 60);

    const topicRows = ALL_MATH_TOPICS.map((topic) => {
      const stat = profile.adaptiveState.topicStats[topic] ?? { attempts: 0, correct: 0 };
      if (stat.attempts === 0) return '';
      const pct = Math.round((stat.correct / stat.attempts) * 100);
      return `
        <div class="topic-row">
          <div class="topic-row-head">
            <span>${TOPIC_LABELS_ID[topic]}</span>
            <span>${stat.correct}/${stat.attempts} (${pct}%)</span>
          </div>
          <div class="topic-bar">
            <div class="topic-bar-fill" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="guideline-box">
        <h4>Tingkat Kemampuan & Pangkat Pilot</h4>
        <strong style="font-size:1rem;color:#0f172a;">${getLevelPhaseLabel(profile.adaptiveState.skillLevel)} · ${rank.current.icon} ${rank.current.title} (⭐ ${profile.totalStars.toLocaleString('id-ID')})</strong>
        <p>Rentang aktif: Level ${profile.adaptiveState.minLevel} – ${profile.adaptiveState.maxLevel} · Sisa waktu hari ini: <strong>${remainingText}</strong> (terpakai ${usedMins} menit)</p>
      </div>

      <div class="stat-grid">
        <div class="stat-box">
          <strong>${profile.totalSolved}</strong>
          <span>Total Soal</span>
        </div>
        <div class="stat-box">
          <strong>${overallAcc}%</strong>
          <span>Akurasi Total</span>
        </div>
        <div class="stat-box">
          <strong>Sektor ${profile.highestSector}</strong>
          <span>Rekor Misi</span>
        </div>
      </div>

      <h3 style="font-size:0.96rem;margin:10px 0 8px;">Penguasaan per Materi</h3>
      ${
        topicRows ||
        '<p class="muted-note">Belum ada soal yang diselesaikan. Mulai terbang untuk melihat analisis penguasaan topik anak.</p>'
      }
    `;
  }

  // Settings tab
  const cfg = profile.screenTimeConfig;
  const bedtimeStartVal = formatHourMinute(cfg.bedtimeStartHour, cfg.bedtimeStartMinute);
  const bedtimeEndVal = formatHourMinute(cfg.bedtimeEndHour, cfg.bedtimeEndMinute);

  return `
    <form id="parent-settings-form">
      <div class="form-group">
        <label class="form-label" for="cfg-daily-limit">Batas Waktu Harian (menit)</label>
        <input id="cfg-daily-limit" class="text-input" type="number" min="5" max="120" value="${cfg.dailyLimitMinutes}" />
      </div>

      <div class="form-group">
        <label class="form-label" for="cfg-eye-break">Interval Jeda Mata 20-20-20 (menit)</label>
        <input id="cfg-eye-break" class="text-input" type="number" min="5" max="40" value="${cfg.eyeBreakIntervalMinutes}" />
      </div>

      <div class="form-group">
        <label class="form-label">
          <input id="cfg-bedtime-enabled" type="checkbox" ${cfg.bedtimeEnabled ? 'checked' : ''} />
          Aktifkan Kunci Jam Malam (Bedtime Guard)
        </label>
        <div class="inline-row" style="margin-top:6px;">
          <div>
            <span class="muted-note">Mulai Tidur</span>
            <input id="cfg-bed-start" class="text-input" type="time" value="${bedtimeStartVal}" />
          </div>
          <div>
            <span class="muted-note">Bangun Pagi</span>
            <input id="cfg-bed-end" class="text-input" type="time" value="${bedtimeEndVal}" />
          </div>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="cfg-grade-preset">Jenjang Belajar Anak</label>
        <select id="cfg-grade-preset" class="select-input">
          ${(Object.keys(GRADE_PRESETS) as GradePreset[])
            .map((key) => {
              const g = GRADE_PRESETS[key];
              return `<option value="${key}" ${profile.gradePreset === key ? 'selected' : ''}>${g.label} (Lv ${g.recommendedMin}–${g.recommendedMax})</option>`;
            })
            .join('')}
        </select>
        <span class="muted-note">Mengubah jenjang otomatis menyesuaikan rentang level & materi soal.</span>
      </div>

      <div class="form-group">
        <label class="form-label">Rentang Kesulitan Soal Aktif (TK: 1–2 · SD 1–2: 3–5 · SD 3–4: 6–8 · SD 5–6: 9–12)</label>
        <div class="inline-row">
          <div>
            <span class="muted-note">Level Min</span>
            <input id="cfg-min-lvl" class="text-input" type="number" min="1" max="12" value="${profile.adaptiveState.minLevel}" />
          </div>
          <div>
            <span class="muted-note">Level Maks</span>
            <input id="cfg-max-lvl" class="text-input" type="number" min="1" max="12" value="${profile.adaptiveState.maxLevel}" />
          </div>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">
          <input id="cfg-voice-read" type="checkbox" ${profile.voiceReadEnabled ? 'checked' : ''} />
          Bacakan Soal Otomatis (Suara Bahasa Indonesia — cocok untuk TK)
        </label>
      </div>

      <button type="submit" class="btn btn-primary btn-block">💾 Simpan Pengaturan</button>
    </form>

    <hr style="border:none;border-top:1.5px solid #e2e8f0;margin:14px 0;" />

    <div class="form-group">
      <label class="form-label">Tambahan Waktu Khusus Hari Ini</label>
      <div class="inline-row">
        <button type="button" class="btn btn-amber" id="bonus-10-btn">+10 Menit</button>
        <button type="button" class="btn btn-sky" id="bonus-15-btn">+15 Menit</button>
      </div>
    </div>

    <div class="form-group">
      <label class="form-label" for="cfg-pin-input">PIN Orang Tua 4 Digit (${parentPinHash ? 'Sudah Aktif' : 'Belum Diatur — pakai soal dewasa'})</label>
      <div class="inline-row">
        <input id="cfg-pin-input" class="text-input" type="password" inputmode="numeric" maxlength="4" placeholder="4 digit angka baru" />
        <button type="button" class="btn btn-outline" id="save-pin-btn" style="flex:0.65;">Simpan PIN</button>
      </div>
    </div>

    <div class="danger-zone">
      <div class="form-label" style="color:#9f1239;margin-bottom:4px;">Kelola Profil Pilot</div>
      <p class="muted-note" style="margin:0 0 8px;">
        Penghapusan profil hanya bisa dilakukan dari Panel Orang Tua agar anak tidak sengaja menghapus progres belajar.
      </p>
      ${
        confirmingDelete
          ? `<div class="inline-row">
              <button type="button" class="btn btn-outline" id="cancel-delete-profile-btn">Batal</button>
              <button type="button" class="btn btn-danger-soft" id="confirm-delete-profile-btn">Ya, Hapus ${escapeHtml(profile.name)}</button>
            </div>`
          : `<button type="button" class="btn btn-danger-soft btn-block" id="request-delete-profile-btn">🗑️ Hapus Profil ${escapeHtml(profile.name)}</button>`
      }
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

    const gradeChanged = selectedGrade !== profile.gradePreset;
    const nextAdaptive = gradeChanged
      ? applyGradePresetBounds(profile.adaptiveState, selectedGrade)
      : setDifficultyBounds(profile.adaptiveState, minLvl, maxLvl);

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
    onProfileSaved(updated, 'Pengaturan waktu & kesulitan berhasil disimpan.');
  });

  container.querySelector('#bonus-10-btn')?.addEventListener('click', () => {
    const updated: PlayerProfile = {
      ...profile,
      dailyUsage: grantBonusTime(profile.dailyUsage, 10),
    };
    onProfileSaved(updated, 'Berhasil menambah +10 menit waktu bermain hari ini.');
  });

  container.querySelector('#bonus-15-btn')?.addEventListener('click', () => {
    const updated: PlayerProfile = {
      ...profile,
      dailyUsage: grantBonusTime(profile.dailyUsage, 15),
    };
    onProfileSaved(updated, 'Berhasil menambah +15 menit waktu bermain hari ini.');
  });

  container.querySelector('#save-pin-btn')?.addEventListener('click', () => {
    const pinVal = container.querySelector<HTMLInputElement>('#cfg-pin-input')?.value ?? '';
    if (!isValidPinFormat(pinVal)) {
      onPinSaved(_pinHash, 'PIN harus berupa tepat 4 digit angka (contoh: 1234).', true);
      return;
    }
    onPinSaved(hashPin(pinVal), 'PIN Orang Tua 4 digit berhasil disimpan!', false);
  });

  container.querySelector('#request-delete-profile-btn')?.addEventListener('click', onToggleConfirmDelete);
  container.querySelector('#cancel-delete-profile-btn')?.addEventListener('click', onToggleConfirmDelete);
  container.querySelector('#confirm-delete-profile-btn')?.addEventListener('click', onConfirmedDelete);
}
