import type { SoundSynth } from '../audio/soundSynth';
import { getLevelPhaseLabel } from '../math/adaptiveEngine';
import type { MathQuestion } from '../math/types';
import { activateDialogFocus } from './dialogFocus';
import { renderVisualAidSvg } from './visualAidSvg';

export type QuizPurpose = 'preflight_fuel' | 'preflight_ammo' | 'refuel' | 'rearm' | 'repair';

export interface QuizModalOptions {
  purpose: QuizPurpose;
  question: MathQuestion;
  skillLevel: number;
  sound: SoundSynth;
  onAttemptRecorded: (correct: boolean, responseTimeMs: number) => void;
  onCompleted: () => void;
  onLandSafely?: () => void;
}

const SUCCESS_AUTO_CLOSE_MS = 1600;
const SUCCESS_SKIP_GRACE_MS = 280;

const PURPOSE_META: Record<
  QuizPurpose,
  { badge: string; badgeClass: string; title: string; successText: string }
> = {
  preflight_fuel: {
    badge: '',
    badgeClass: 'preflight',
    title: 'Isi Bahan Bakar',
    successText: 'Benar! Bahan bakar penuh.',
  },
  preflight_ammo: {
    badge: '',
    badgeClass: 'preflight',
    title: 'Isi Amunisi',
    successText: 'Benar! Siap lepas landas!',
  },
  refuel: {
    badge: '⛽ Stasiun Bahan Bakar',
    badgeClass: 'fuel',
    title: 'Jawab Soal untuk Isi Bahan Bakar Penuh!',
    successText: 'Benar! Bahan bakar 100%.',
  },
  rearm: {
    badge: '⚡ Stasiun Amunisi',
    badgeClass: 'ammo',
    title: 'Jawab Soal untuk Isi Amunisi Penuh!',
    successText: 'Benar! Amunisi penuh.',
  },
  repair: {
    badge: '🛡️ Bengkel Perisai',
    badgeClass: 'shield',
    title: 'Perisai Pesawat Perlu Diperbaiki!',
    successText: 'Benar! Perisai pulih 100%.',
  },
};

function renderPreflightStepper(purpose: QuizPurpose): string {
  if (purpose !== 'preflight_fuel' && purpose !== 'preflight_ammo') {
    return '';
  }
  const step1Done = purpose === 'preflight_ammo';
  return `
    <ol class="preflight-stepper" aria-label="Tahap persiapan terbang">
      <li class="stepper-item ${step1Done ? 'done' : 'current'}" aria-current="${step1Done ? 'false' : 'step'}">
        <span class="stepper-dot" aria-hidden="true">${step1Done ? '✓' : '1'}</span>
        <span>Bahan Bakar</span>
      </li>
      <li class="stepper-line ${step1Done ? 'done' : ''}" aria-hidden="true"></li>
      <li class="stepper-item ${step1Done ? 'current' : ''}" aria-current="${step1Done ? 'step' : 'false'}">
        <span class="stepper-dot" aria-hidden="true">2</span>
        <span>Amunisi</span>
      </li>
      <li class="stepper-line" aria-hidden="true"></li>
      <li class="stepper-item">
        <span class="stepper-dot" aria-hidden="true">🚀</span>
        <span>Terbang</span>
      </li>
    </ol>
  `;
}

export function mountMathModal(container: HTMLElement, opts: QuizModalOptions): () => void {
  const meta = PURPOSE_META[opts.purpose];
  const openedAt = performance.now();
  let firstAttemptRecorded = false;
  let solved = false;
  let solvedAt = 0;
  let completed = false;
  let closeTimer: number | null = null;

  const completeOnce = (): void => {
    if (completed) return;
    completed = true;
    if (closeTimer !== null) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }
    opts.onCompleted();
  };

  const isPreflight = opts.purpose === 'preflight_fuel' || opts.purpose === 'preflight_ammo';
  const isLongPrompt = opts.question.prompt.length > 34;
  const isSentencePrompt =
    !isLongPrompt && opts.question.prompt.length > 14 && /[a-zA-Z]/.test(opts.question.prompt);
  const promptSizeClass = isLongPrompt ? 'long-text' : isSentencePrompt ? 'sentence-text' : '';
  const colsClass = opts.question.choices.length === 3 ? 'cols-3' : '';

  container.className = 'overlay-screen';
  container.innerHTML = `
    <div class="card card-scrollable" role="dialog" aria-modal="true" aria-labelledby="quiz-title">
      ${renderPreflightStepper(opts.purpose)}
      ${
        isPreflight
          ? `<div class="quiz-header">
              <h2 id="quiz-title" class="quiz-subtitle quiz-subtitle-inline">${meta.title}</h2>
              <span class="quiz-level-tag">${getLevelPhaseLabel(opts.skillLevel)}</span>
            </div>`
          : `<div class="quiz-header quiz-header-stacked">
              <span class="quiz-badge ${meta.badgeClass}">${meta.badge}</span>
              <span class="quiz-level-tag">${getLevelPhaseLabel(opts.skillLevel)}</span>
            </div>
            <h2 id="quiz-title" class="quiz-subtitle">${meta.title}</h2>`
      }
      ${
        opts.question.isSpacedReview
          ? '<div class="review-row"><span class="review-pill">🌟 Latihan Ulang Pintar</span></div>'
          : ''
      }

      ${
        opts.question.visualAid
          ? `<div class="quiz-visual">${renderVisualAidSvg(opts.question.visualAid)}</div>`
          : ''
      }

      <div class="quiz-prompt-row ${opts.question.subPrompt ? 'has-subprompt' : ''}">
        <div class="quiz-prompt ${promptSizeClass}">${opts.question.prompt}</div>
        <button type="button" class="speak-btn" id="quiz-speak-btn" title="Bacakan soal" aria-label="Bacakan soal">🔊</button>
      </div>
      ${
        opts.question.subPrompt
          ? `<p class="quiz-subprompt">${opts.question.subPrompt}</p>`
          : ''
      }

      <div class="choices-grid ${colsClass}" id="quiz-choices" role="group" aria-label="Pilihan jawaban">
        ${opts.question.choices
          .map(
            (choice, idx) => `
          <button type="button" class="choice-btn" data-choice="${encodeURIComponent(choice)}" data-index="${idx}">
            <span class="key-hint" aria-hidden="true">${idx + 1}</span>
            <span class="choice-text">${choice}</span>
            <span class="choice-state-icon" aria-hidden="true"></span>
          </button>
        `
          )
          .join('')}
      </div>

      <div id="quiz-feedback-slot" role="status" aria-live="polite" aria-atomic="true"></div>

      ${
        opts.onLandSafely
          ? `<div class="modal-footer-action">
              <button type="button" class="btn btn-outline btn-block" id="quiz-land-btn">
                ${
                  opts.purpose.startsWith('preflight')
                    ? '🏠 Kembali ke Hanggar'
                    : '🛬 Mendarat & Simpan Skor'
                }
              </button>
            </div>`
          : ''
      }
    </div>
  `;

  // Auto-read aloud if voice enabled for this profile (e.g., TK)
  opts.sound.speakQuestion(opts.question.speechText, false);

  const dialogEl = container.querySelector<HTMLElement>('[role="dialog"]')!;
  const speakBtn = container.querySelector<HTMLButtonElement>('#quiz-speak-btn');
  speakBtn?.addEventListener('click', () => {
    opts.sound.speakQuestion(opts.question.speechText, true);
  });

  const landBtn = container.querySelector<HTMLButtonElement>('#quiz-land-btn');
  landBtn?.addEventListener('click', () => {
    opts.sound.stopSpeech();
    opts.onLandSafely?.();
  });

  const feedbackSlot = container.querySelector<HTMLElement>('#quiz-feedback-slot');
  const choiceButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('.choice-btn'));

  const releaseFocusTrap = activateDialogFocus(dialogEl, {
    initialFocus: dialogEl,
    restoreFocus: false,
  });

  const handleSelect = (btn: HTMLButtonElement): void => {
    if (solved || btn.disabled) return;
    const chosen = decodeURIComponent(btn.dataset.choice ?? '');
    const isCorrect = chosen === opts.question.correctAnswer;
    const elapsedMs = Math.round(performance.now() - openedAt);
    const stateIcon = btn.querySelector<HTMLElement>('.choice-state-icon');

    if (!firstAttemptRecorded) {
      firstAttemptRecorded = true;
      opts.onAttemptRecorded(isCorrect, elapsedMs);
    }

    if (isCorrect) {
      solved = true;
      solvedAt = performance.now();
      btn.classList.add('correct');
      if (stateIcon) stateIcon.textContent = '✓';
      choiceButtons.forEach((b) => {
        b.disabled = true;
      });
      if (landBtn) landBtn.disabled = true;
      opts.sound.stopSpeech();
      opts.sound.playCorrect();
      if (feedbackSlot) {
        feedbackSlot.innerHTML = `
          <div class="quiz-feedback success" id="quiz-success-banner" style="--auto-close-ms: ${SUCCESS_AUTO_CLOSE_MS}ms;">
            <span>🌟 ${meta.successText}</span>
            <div class="feedback-timer-bar" aria-hidden="true"></div>
          </div>
        `;
        feedbackSlot.querySelector('#quiz-success-banner')?.addEventListener('click', () => {
          if (performance.now() - solvedAt >= SUCCESS_SKIP_GRACE_MS) {
            completeOnce();
          }
        });
      }
      closeTimer = window.setTimeout(completeOnce, SUCCESS_AUTO_CLOSE_MS);
    } else {
      btn.classList.add('wrong');
      if (stateIcon) stateIcon.textContent = '✕';
      btn.disabled = true;
      opts.sound.playWrong();
      // Move keyboard focus to the next available choice so keyboard users aren't stranded on a disabled button
      const nextEnabled = choiceButtons.find((b) => !b.disabled);
      nextEnabled?.focus({ preventScroll: true });
      // Automatically read hint aloud when voice assistance is enabled (e.g. TK early readers)
      opts.sound.speakQuestion(`Coba lagi ya. ${opts.question.hint}`, false);
      if (feedbackSlot) {
        feedbackSlot.innerHTML = `
          <div class="quiz-feedback hint">
            <div><strong>💡 Coba lagi!</strong> ${opts.question.hint}</div>
            <button type="button" class="hint-speak-btn" id="quiz-hint-speak-btn" title="Bacakan petunjuk" aria-label="Bacakan petunjuk">🔊</button>
          </div>
        `;
        feedbackSlot.querySelector('#quiz-hint-speak-btn')?.addEventListener('click', () => {
          opts.sound.speakQuestion(opts.question.hint, true);
        });
      }
    }
  };

  choiceButtons.forEach((btn) => {
    btn.addEventListener('click', () => handleSelect(btn));
  });

  const onKeyDown = (e: KeyboardEvent): void => {
    if (solved) {
      if (
        (e.key === 'Enter' || e.key === ' ') &&
        performance.now() - solvedAt >= SUCCESS_SKIP_GRACE_MS
      ) {
        e.preventDefault();
        completeOnce();
      }
      return;
    }
    const digit = Number.parseInt(e.key, 10);
    if (digit >= 1 && digit <= choiceButtons.length) {
      e.preventDefault();
      handleSelect(choiceButtons[digit - 1]);
      return;
    }

    // Arrow-key navigation between enabled choices for keyboard/controller comfort
    if (
      e.key === 'ArrowRight' ||
      e.key === 'ArrowDown' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowUp'
    ) {
      const enabled = choiceButtons.filter((b) => !b.disabled);
      if (enabled.length === 0) return;
      const currentIdx = enabled.indexOf(document.activeElement as HTMLButtonElement);
      if (currentIdx === -1) {
        if (document.activeElement !== dialogEl && !dialogEl.contains(document.activeElement)) {
          return;
        }
        e.preventDefault();
        const startIdx = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? enabled.length - 1 : 0;
        enabled[startIdx].focus();
        return;
      }
      e.preventDefault();
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
      const nextIdx = (currentIdx + step + enabled.length) % enabled.length;
      enabled[nextIdx].focus();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    releaseFocusTrap();
    if (closeTimer !== null) window.clearTimeout(closeTimer);
    opts.sound.stopSpeech();
  };
}
