import type { SoundSynth } from '../audio/soundSynth';
import type { PlayerProfile } from '../storage/profileStore';
import { ensureTodayUsage, formatHourMinute } from '../wellbeing/screenTimeManager';
import { activateDialogFocus } from './dialogFocus';
import { escapeHtml } from './escapeHtml';

export function mountEyeBreakModal(
  container: HTMLElement,
  durationSeconds: number,
  sound: SoundSynth,
  onFinished: () => void
): () => void {
  const totalSeconds = Math.max(5, Math.round(durationSeconds));
  const halfPoint = Math.ceil(totalSeconds / 2);
  let remaining = totalSeconds;

  const introSpeech = `Waktunya istirahat mata ${totalSeconds} detik! Ayo lihat ke luar jendela yang jauh sambil berkedip pelan. Nanti ada bunyi tanda selesai ya!`;

  container.className = 'overlay-screen';
  container.innerHTML = `
    <div class="card center-text" role="dialog" aria-modal="true" aria-labelledby="eye-break-title">
      <div class="eye-head-row">
        <span class="quiz-badge ammo">👀 Jeda Mata 20-20-20</span>
        <button type="button" class="hint-speak-btn" id="eye-speak-btn" title="Bacakan panduan" aria-label="Bacakan panduan jeda mata">🔊</button>
      </div>
      <h2 id="eye-break-title">Istirahatkan Mata Pilot!</h2>

      <div class="eye-steps-grid" aria-label="3 langkah istirahat mata">
        <div class="eye-step-card">
          <span class="eye-step-emoji" aria-hidden="true">🪟</span>
          <strong>Lihat Jauh</strong>
          <small>Ke luar jendela</small>
        </div>
        <div class="eye-step-card">
          <span class="eye-step-emoji" aria-hidden="true">😌</span>
          <strong>Kedip Pelan</strong>
          <small>Lemaskan mata</small>
        </div>
        <div class="eye-step-card">
          <span class="eye-step-emoji" aria-hidden="true">🔔</span>
          <strong>Dengar Bunyi</strong>
          <small>Tanda selesai</small>
        </div>
      </div>

      <div class="eye-timer-ring" id="eye-timer-ring" style="--eye-progress: 0%;">
        <div class="eye-timer-circle" role="timer" aria-live="off">
          <strong id="eye-countdown">${remaining}</strong>
          <span>detik</span>
        </div>
      </div>

      <p class="eye-status-text" id="eye-status-text" role="status" aria-live="polite">
        Ayo lihat benda jauh, tidak perlu menatap layar ya!
      </p>

      <div class="eye-habit-strip">
        <span>📏 Jarak 1 lengan</span>
        <span aria-hidden="true">·</span>
        <span>💡 Ruangan terang</span>
      </div>

      <button type="button" class="btn btn-primary btn-block" id="eye-resume-btn" disabled>
        ⏳ Tunggu Bunyi Selesai...
      </button>
    </div>
  `;

  if (sound.isEnabled()) {
    sound.speakQuestion(introSpeech, true);
  }

  const dialogEl = container.querySelector<HTMLElement>('[role="dialog"]')!;
  const ringEl = container.querySelector<HTMLElement>('#eye-timer-ring');
  const countEl = container.querySelector<HTMLElement>('#eye-countdown');
  const statusEl = container.querySelector<HTMLElement>('#eye-status-text');
  const resumeBtn = container.querySelector<HTMLButtonElement>('#eye-resume-btn');

  container.querySelector('#eye-speak-btn')?.addEventListener('click', () => {
    sound.speakQuestion(introSpeech, true);
  });

  const releaseFocusTrap = activateDialogFocus(dialogEl, {
    initialFocus: dialogEl,
    restoreFocus: false,
  });

  const intervalId = window.setInterval(() => {
    remaining -= 1;
    const elapsedPct = Math.min(
      100,
      Math.round(((totalSeconds - Math.max(0, remaining)) / totalSeconds) * 100)
    );
    ringEl?.style.setProperty('--eye-progress', `${elapsedPct}%`);

    if (remaining <= 0) {
      window.clearInterval(intervalId);
      if (countEl) countEl.textContent = '✓';
      if (statusEl) statusEl.textContent = '✨ Hebat! Matamu sudah segar kembali!';
      sound.playCorrect();
      if (sound.isEnabled()) {
        sound.speakQuestion('Hebat! Matamu sudah segar, yuk lanjut terbang!', true);
      }
      if (resumeBtn) {
        resumeBtn.disabled = false;
        resumeBtn.textContent = '🚀 Lanjut Terbang!';
      }
    } else {
      if (countEl) countEl.textContent = String(remaining);
      if (statusEl && remaining === halfPoint) {
        statusEl.textContent = 'Bagus! Kedipkan matamu pelan-pelan ya...';
      }
    }
  }, 1000);

  resumeBtn?.addEventListener('click', () => {
    window.clearInterval(intervalId);
    sound.stopSpeech();
    onFinished();
  });

  return () => {
    window.clearInterval(intervalId);
    sound.stopSpeech();
    releaseFocusTrap();
  };
}

export function mountDailyLimitModal(
  container: HTMLElement,
  profile: PlayerProfile,
  onOpenParentGate: () => void,
  onBackToHome: () => void
): () => void {
  const today = ensureTodayUsage(profile.dailyUsage);
  const accuracy =
    today.solvedToday > 0
      ? Math.round((today.correctToday / today.solvedToday) * 100)
      : 0;

  container.className = 'overlay-screen';
  container.innerHTML = `
    <div class="card center-text" role="dialog" aria-modal="true" aria-labelledby="daily-limit-title">
      <div class="modal-hero-emoji" aria-hidden="true">🏆</div>
      <h2 id="daily-limit-title">Misi Hari Ini Selesai, ${escapeHtml(profile.name)}!</h2>
      <p class="muted-note modal-copy-gap">
        Hebat sekali! Waktu bermain sehat hari ini sudah cukup agar mata dan tubuhmu tetap bugar. Ayo istirahat, minum air, atau bermain di luar ya!
      </p>

      <div class="stat-grid">
        <div class="stat-box">
          <strong>${today.correctToday}</strong>
          <span>Soal Benar</span>
        </div>
        <div class="stat-box">
          <strong>${accuracy}%</strong>
          <span>Akurasi</span>
        </div>
        <div class="stat-box">
          <strong>S${today.bestSectorToday}</strong>
          <span>Rekor Hari Ini</span>
        </div>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn btn-sky btn-block" id="limit-parent-btn">
          🔒 Panel Orang Tua
        </button>
        <button type="button" class="btn btn-outline btn-block" id="limit-home-btn">
          🏠 Kembali ke Hanggar
        </button>
      </div>
    </div>
  `;

  const dialogEl = container.querySelector<HTMLElement>('[role="dialog"]')!;
  const homeBtn = container.querySelector<HTMLButtonElement>('#limit-home-btn');
  container.querySelector('#limit-parent-btn')?.addEventListener('click', onOpenParentGate);
  homeBtn?.addEventListener('click', onBackToHome);

  return activateDialogFocus(dialogEl, { initialFocus: dialogEl, restoreFocus: false });
}

export function mountBedtimeModal(
  container: HTMLElement,
  profile: PlayerProfile,
  onOpenParentGate: () => void,
  onBackToHome: () => void
): () => void {
  const cfg = profile.screenTimeConfig;
  const startLabel = formatHourMinute(cfg.bedtimeStartHour, cfg.bedtimeStartMinute);
  const endLabel = formatHourMinute(cfg.bedtimeEndHour, cfg.bedtimeEndMinute);

  container.className = 'overlay-screen';
  container.innerHTML = `
    <div class="card center-text" role="dialog" aria-modal="true" aria-labelledby="bedtime-title">
      <div class="modal-hero-emoji" aria-hidden="true">🌙✈️</div>
      <h2 id="bedtime-title">Pesawat Sedang Tidur di Hanggar</h2>
      <p class="muted-note modal-copy-gap">
        Sekarang sudah masuk jam istirahat malam (<strong>${startLabel} – ${endLabel}</strong>).
        Sesuai saran dokter anak (IDAI & AAP), hindari layar minimal 1 jam sebelum tidur agar tidurmu nyenyak dan besok makin pintar!
      </p>

      <div class="modal-actions">
        <button type="button" class="btn btn-sky btn-block" id="bedtime-parent-btn">
          🔒 Panel Orang Tua
        </button>
        <button type="button" class="btn btn-outline btn-block" id="bedtime-home-btn">
          🏠 Kembali ke Hanggar
        </button>
      </div>
    </div>
  `;

  const dialogEl = container.querySelector<HTMLElement>('[role="dialog"]')!;
  const homeBtn = container.querySelector<HTMLButtonElement>('#bedtime-home-btn');
  container.querySelector('#bedtime-parent-btn')?.addEventListener('click', onOpenParentGate);
  homeBtn?.addEventListener('click', onBackToHome);

  return activateDialogFocus(dialogEl, { initialFocus: dialogEl, restoreFocus: false });
}
