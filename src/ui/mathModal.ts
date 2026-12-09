import type { SoundSynth } from '../audio/soundSynth';
import { getLevelPhaseLabel } from '../math/adaptiveEngine';
import type { MathQuestion } from '../math/types';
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

const PURPOSE_META: Record<
  QuizPurpose,
  { badge: string; badgeClass: string; title: string; successText: string }
> = {
  preflight_fuel: {
    badge: '🚀 Pra-Terbang 1/2 · Bahan Bakar',
    badgeClass: 'preflight',
    title: 'Isi Tangki Bahan Bakar Awal',
    successText: 'Mantap! Tangki bahan bakar penuh! Sekarang isi amunisi ya!',
  },
  preflight_ammo: {
    badge: '🚀 Pra-Terbang 2/2 · Amunisi',
    badgeClass: 'preflight',
    title: 'Isi Amunisi Roket Awal',
    successText: 'Siap meluncur! Mesin menyala, selamat terbang!',
  },
  refuel: {
    badge: '⛽ Stasiun Bahan Bakar',
    badgeClass: 'fuel',
    title: 'Bahan Bakar Habis — Jawab untuk Isi Penuh!',
    successText: 'Keren! Bahan bakar terisi 100%, lanjut terbang!',
  },
  rearm: {
    badge: '⚡ Stasiun Amunisi',
    badgeClass: 'ammo',
    title: 'Amunisi Habis — Jawab untuk Isi Penuh!',
    successText: 'Hebat! Amunisi roket penuh 100%, ayo lanjut!',
  },
  repair: {
    badge: '🛡️ Bengkel Perisai',
    badgeClass: 'shield',
    title: 'Perisai Pesawat Perlu Diperbaiki!',
    successText: 'Perisai kembali pulih 100%! Hati-hati ya!',
  },
};

export function mountMathModal(container: HTMLElement, opts: QuizModalOptions): () => void {
  const meta = PURPOSE_META[opts.purpose];
  const openedAt = performance.now();
  let firstAttemptRecorded = false;
  let solved = false;
  let closeTimer: number | null = null;

  const isLongPrompt = opts.question.prompt.length > 34;
  const colsClass = opts.question.choices.length === 3 ? 'cols-3' : '';

  container.className = 'overlay-screen';
  container.innerHTML = `
    <div class="card card-scrollable" role="dialog" aria-modal="true" aria-labelledby="quiz-title">
      <div class="quiz-header">
        <span class="quiz-badge ${meta.badgeClass}">${meta.badge}</span>
        <span class="quiz-level-tag">${getLevelPhaseLabel(opts.skillLevel)}</span>
      </div>
      <div id="quiz-title" class="muted-note">${meta.title}</div>
      ${
        opts.question.isSpacedReview
          ? '<div style="margin-top:6px;"><span class="review-pill">🌟 Latihan Ulang Pintar</span></div>'
          : ''
      }

      ${
        opts.question.visualAid
          ? `<div class="quiz-visual">${renderVisualAidSvg(opts.question.visualAid)}</div>`
          : ''
      }

      <div class="quiz-prompt-row">
        <div class="quiz-prompt ${isLongPrompt ? 'long-text' : ''}">${opts.question.prompt}</div>
        <button type="button" class="speak-btn" id="quiz-speak-btn" title="Bacakan soal" aria-label="Bacakan soal">🔊</button>
      </div>
      ${
        opts.question.subPrompt
          ? `<p class="quiz-subprompt">${opts.question.subPrompt}</p>`
          : '<div style="height:6px"></div>'
      }

      <div class="choices-grid ${colsClass}" id="quiz-choices">
        ${opts.question.choices
          .map(
            (choice, idx) => `
          <button type="button" class="choice-btn" data-choice="${encodeURIComponent(choice)}" data-index="${idx}">
            <span class="key-hint">${idx + 1}</span>
            ${choice}
          </button>
        `
          )
          .join('')}
      </div>

      <div id="quiz-feedback-slot"></div>

      ${
        opts.onLandSafely
          ? `<div style="margin-top:12px;">
              <button type="button" class="btn btn-outline btn-block" id="quiz-land-btn">
                ${
                  opts.purpose.startsWith('preflight')
                    ? '← Kembali ke Hanggar'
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

  const handleSelect = (btn: HTMLButtonElement): void => {
    if (solved || btn.disabled) return;
    const chosen = decodeURIComponent(btn.dataset.choice ?? '');
    const isCorrect = chosen === opts.question.correctAnswer;
    const elapsedMs = Math.round(performance.now() - openedAt);

    if (!firstAttemptRecorded) {
      firstAttemptRecorded = true;
      opts.onAttemptRecorded(isCorrect, elapsedMs);
    }

    if (isCorrect) {
      solved = true;
      btn.classList.add('correct');
      choiceButtons.forEach((b) => {
        b.disabled = true;
      });
      if (landBtn) landBtn.disabled = true;
      opts.sound.stopSpeech();
      opts.sound.playCorrect();
      if (feedbackSlot) {
        feedbackSlot.innerHTML = `<div class="quiz-feedback success">🌟 ${meta.successText}</div>`;
      }
      closeTimer = window.setTimeout(() => {
        opts.onCompleted();
      }, 620);
    } else {
      btn.classList.add('wrong');
      btn.disabled = true;
      opts.sound.playWrong();
      // Automatically read hint aloud when voice assistance is enabled (e.g. TK early readers)
      opts.sound.speakQuestion(`Hampir tepat! Coba lagi ya. ${opts.question.hint}`, false);
      if (feedbackSlot) {
        feedbackSlot.innerHTML = `
          <div class="quiz-feedback hint">
            <div>💡 Hampir tepat! Coba lagi ya. <strong>Petunjuk:</strong> ${opts.question.hint}</div>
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
    if (solved) return;
    const digit = Number.parseInt(e.key, 10);
    if (digit >= 1 && digit <= choiceButtons.length) {
      e.preventDefault();
      handleSelect(choiceButtons[digit - 1]);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    if (closeTimer !== null) window.clearTimeout(closeTimer);
    opts.sound.stopSpeech();
  };
}
