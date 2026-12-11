import { describe, expect, it, vi } from 'vitest';
import {
  isRunningStandalone,
  PwaInstallManager,
  type BeforeInstallPromptEvent,
} from '../src/pwa/installManager';

function createMockWindow(standalone = false) {
  const listeners = new Map<string, Set<(e: Event) => void>>();
  return {
    addEventListener(type: string, fn: (e: Event) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: (e: Event) => void) {
      listeners.get(type)?.delete(fn);
    },
    emit(type: string, event: Event) {
      for (const fn of listeners.get(type) ?? []) {
        fn(event);
      }
    },
    matchMedia: (query: string) => ({
      matches: standalone && query === '(display-mode: standalone)',
    }),
    navigator: { standalone: false },
  };
}

function createInstallEvent(outcome: 'accepted' | 'dismissed'): BeforeInstallPromptEvent {
  return {
    preventDefault: vi.fn(),
    prompt: vi.fn(async () => {}),
    userChoice: Promise.resolve({ outcome, platform: 'android' }),
  } as unknown as BeforeInstallPromptEvent;
}

describe('PWA Install Manager', () => {
  it('detects standalone mode from matchMedia or iOS navigator.standalone', () => {
    expect(isRunningStandalone(createMockWindow(false))).toBe(false);
    expect(isRunningStandalone(createMockWindow(true))).toBe(true);
    expect(
      isRunningStandalone({
        addEventListener: () => {},
        removeEventListener: () => {},
        navigator: { standalone: true },
      })
    ).toBe(true);
    expect(
      isRunningStandalone({
        addEventListener: () => {},
        removeEventListener: () => {},
        document: { referrer: 'android-app://com.google.android.apps.nexuslauncher' },
      })
    ).toBe(true);
  });

  it('captures beforeinstallprompt, notifies subscribers, and clears after accepted install', async () => {
    const mockWin = createMockWindow(false);
    const manager = new PwaInstallManager(mockWin);
    const states: boolean[] = [];
    manager.subscribe((canInstall) => states.push(canInstall));

    expect(manager.canInstall()).toBe(false);
    expect(await manager.promptInstall()).toBe('unavailable');

    const promptEv = createInstallEvent('accepted');
    mockWin.emit('beforeinstallprompt', promptEv);

    expect(promptEv.preventDefault).toHaveBeenCalledOnce();
    expect(manager.canInstall()).toBe(true);
    expect(states).toEqual([true]);

    const result = await manager.promptInstall();
    expect(result).toBe('accepted');
    expect(promptEv.prompt).toHaveBeenCalledOnce();
    expect(manager.canInstall()).toBe(false);
    expect(states).toEqual([true, false]);

    manager.destroy();
  });

  it('ignores beforeinstallprompt when already running standalone and clears on appinstalled', () => {
    const standaloneWin = createMockWindow(true);
    const standaloneMgr = new PwaInstallManager(standaloneWin);
    standaloneWin.emit('beforeinstallprompt', createInstallEvent('accepted'));
    expect(standaloneMgr.canInstall()).toBe(false);
    standaloneMgr.destroy();

    const browserWin = createMockWindow(false);
    const browserMgr = new PwaInstallManager(browserWin);
    browserWin.emit('beforeinstallprompt', createInstallEvent('dismissed'));
    expect(browserMgr.canInstall()).toBe(true);
    browserWin.emit('appinstalled', {} as Event);
    expect(browserMgr.canInstall()).toBe(false);
    browserMgr.destroy();
  });
});
