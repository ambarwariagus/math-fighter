import type { PlayerProfile } from '../storage/profileStore';
import { formatHourMinute } from '../wellbeing/screenTimeManager';
import { escapeHtml } from './escapeHtml';

export function mountEyeBreakModal(
  container: HTMLElement,
  durationSeconds: number,
  onFinished: () => void
): () => void {
  let remaining = Math.max(5, Math.round(durationSeconds));

  container.className = 'overlay-screen';
  container.innerHTML = `
    <div class="card center-text" role="dialog" aria-modal="true">
      <div class="quiz-badge ammo" style="margin-bottom:8px;">👀 Aturan Mata 20-20-20</div>
      <h2>Istirahatkan Matamu Sebentar!</h2>
      <p class="muted-note" style="margin-top:8px;">
        Ayo lihat benda yang jauh (sekitar 6 meter, misalnya ke luar jendela) sambil berkedip pelan selama 20 detik agar matamu tetap sehat dan segar!
      </p>
      <div class="eye-timer-circle">
        <strong id="eye-countdown">${remaining}</strong>
        <span>detik lagi</span>
      </div>
      <div class="habit-tips">
        <div class="habit-tip-card">
          <strong>📏 Jarak Aman</strong><br/>
          Jaga jarak mata 30–40 cm (sepanjang lengan) dari layar.
        </div>
        <div class="habit-tip-card">
          <strong>💡 Ruangan Terang</strong><br/>
          Pastikan lampu ruangan menyala cukup terang ya!
        </div>
      </div>
      <button type="button" class="btn btn-primary btn-block" id="eye-resume-btn" disabled>
        ⏳ Tunggu Sebentar Ya...
      </button>
    </div>
  `;

  const countEl = container.querySelector<HTMLElement>('#eye-countdown');
  const resumeBtn = container.querySelector<HTMLButtonElement>('#eye-resume-btn');

  const intervalId = window.setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      window.clearInterval(intervalId);
      if (countEl) countEl.textContent = '0';
      if (resumeBtn) {
        resumeBtn.disabled = false;
        resumeBtn.textContent = '🚀 Mata Sudah Segar! Lanjut Terbang';
      }
    } else if (countEl) {
      countEl.textContent = String(remaining);
    }
  }, 1000);

  resumeBtn?.addEventListener('click', () => {
    window.clearInterval(intervalId);
    onFinished();
  });

  return () => {
    window.clearInterval(intervalId);
  };
}

export function mountDailyLimitModal(
  container: HTMLElement,
  profile: PlayerProfile,
  onOpenParentGate: () => void,
  onBackToHome: () => void
): void {
  const accuracy =
    profile.dailyUsage.solvedToday > 0
      ? Math.round((profile.dailyUsage.correctToday / profile.dailyUsage.solvedToday) * 100)
      : 0;

  container.className = 'overlay-screen';
  container.innerHTML = `
    <div class="card center-text" role="dialog" aria-modal="true">
      <div style="font-size:2.8rem;margin-bottom:6px;">🏆</div>
      <h2>Misi Hari Ini Selesai, ${escapeHtml(profile.name)}!</h2>
      <p class="muted-note" style="margin-top:6px;">
        Hebat sekali! Waktu bermain sehat hari ini sudah cukup agar mata dan tubuhmu tetap bugar. Ayo istirahat, minum air, atau bermain di luar ya!
      </p>

      <div class="stat-grid">
        <div class="stat-box">
          <strong>${profile.dailyUsage.correctToday}</strong>
          <span>Soal Benar</span>
        </div>
        <div class="stat-box">
          <strong>${accuracy}%</strong>
          <span>Akurasi</span>
        </div>
        <div class="stat-box">
          <strong>Sektor ${profile.dailyUsage.bestSectorToday}</strong>
          <span>Rekor Hari Ini</span>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
        <button type="button" class="btn btn-sky btn-block" id="limit-parent-btn">
          🔒 Panel Orang Tua (Atur / Tambah Waktu)
        </button>
        <button type="button" class="btn btn-outline btn-block" id="limit-home-btn">
          🏠 Kembali ke Hanggar
        </button>
      </div>
    </div>
  `;

  container.querySelector('#limit-parent-btn')?.addEventListener('click', onOpenParentGate);
  container.querySelector('#limit-home-btn')?.addEventListener('click', onBackToHome);
}

export function mountBedtimeModal(
  container: HTMLElement,
  profile: PlayerProfile,
  onOpenParentGate: () => void,
  onBackToHome: () => void
): void {
  const cfg = profile.screenTimeConfig;
  const startLabel = formatHourMinute(cfg.bedtimeStartHour, cfg.bedtimeStartMinute);
  const endLabel = formatHourMinute(cfg.bedtimeEndHour, cfg.bedtimeEndMinute);

  container.className = 'overlay-screen';
  container.innerHTML = `
    <div class="card center-text" role="dialog" aria-modal="true">
      <div style="font-size:3rem;margin-bottom:6px;">🌙✈️</div>
      <h2>Pesawat Sedang Tidur di Hanggar</h2>
      <p class="muted-note" style="margin-top:8px;">
        Sekarang sudah masuk jam istirahat malam (<strong>${startLabel} – ${endLabel}</strong>).
        Sesuai saran dokter anak (IDAI & AAP), hindari layar minimal 1 jam sebelum tidur agar tidurmu nyenyak dan besok makin pintar!
      </p>

      <div style="display:flex;flex-direction:column;gap:8px;margin-top:16px;">
        <button type="button" class="btn btn-sky btn-block" id="bedtime-parent-btn">
          🔒 Pengaturan Orang Tua
        </button>
        <button type="button" class="btn btn-outline btn-block" id="bedtime-home-btn">
          🏠 Kembali ke Pilihan Pilot
        </button>
      </div>
    </div>
  `;

  container.querySelector('#bedtime-parent-btn')?.addEventListener('click', onOpenParentGate);
  container.querySelector('#bedtime-home-btn')?.addEventListener('click', onBackToHome);
}
