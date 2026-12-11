export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

interface InstallWindowLike {
  addEventListener(type: string, listener: (event: Event) => void): void;
  removeEventListener(type: string, listener: (event: Event) => void): void;
  matchMedia?: (query: string) => { matches: boolean };
  navigator?: { standalone?: boolean };
  document?: { referrer?: string };
}

const STANDALONE_QUERIES = [
  '(display-mode: standalone)',
  '(display-mode: fullscreen)',
  '(display-mode: minimal-ui)',
  '(display-mode: window-controls-overlay)',
] as const;

export function isRunningStandalone(win?: InstallWindowLike | null): boolean {
  const target = win ?? (typeof window !== 'undefined' ? (window as unknown as InstallWindowLike) : null);
  if (!target) return false;
  if (target.navigator?.standalone === true) return true;
  if (target.document?.referrer?.startsWith('android-app://')) return true;
  try {
    return STANDALONE_QUERIES.some((q) => Boolean(target.matchMedia?.(q).matches));
  } catch {
    return false;
  }
}

export class PwaInstallManager {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private listeners = new Set<(canInstall: boolean) => void>();
  private win: InstallWindowLike | null;
  private boundBeforeInstall: (event: Event) => void;
  private boundInstalled: () => void;

  constructor(win?: InstallWindowLike | null) {
    this.win =
      win !== undefined
        ? win
        : typeof window !== 'undefined'
          ? (window as unknown as InstallWindowLike)
          : null;

    this.boundBeforeInstall = (event: Event): void => {
      if (isRunningStandalone(this.win)) return;
      event.preventDefault();
      this.deferredPrompt = event as BeforeInstallPromptEvent;
      this.notify();
    };

    this.boundInstalled = (): void => {
      this.deferredPrompt = null;
      this.notify();
    };

    if (this.win) {
      this.win.addEventListener('beforeinstallprompt', this.boundBeforeInstall);
      this.win.addEventListener('appinstalled', this.boundInstalled);
    }
  }

  canInstall(): boolean {
    return this.deferredPrompt !== null && !isRunningStandalone(this.win);
  }

  subscribe(listener: (canInstall: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async promptInstall(): Promise<InstallOutcome> {
    if (!this.deferredPrompt || isRunningStandalone(this.win)) {
      return 'unavailable';
    }
    const promptEvent = this.deferredPrompt;
    this.deferredPrompt = null;
    this.notify();

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      return choice.outcome;
    } catch {
      return 'dismissed';
    }
  }

  destroy(): void {
    if (this.win) {
      this.win.removeEventListener('beforeinstallprompt', this.boundBeforeInstall);
      this.win.removeEventListener('appinstalled', this.boundInstalled);
    }
    this.listeners.clear();
    this.deferredPrompt = null;
  }

  private notify(): void {
    const available = this.canInstall();
    for (const listener of this.listeners) {
      listener(available);
    }
  }
}
