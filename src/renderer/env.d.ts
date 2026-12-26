/// <reference types="vite/client" />
import type { PanelPayload, StateSnapshot, Theme, UiCommand } from '@shared/types';

declare global {
  interface Window {
    starfield?: {
      action: <T = unknown>(name: string, payload?: Record<string, unknown>) => Promise<T>;
      chromeHeight: (h: number, side?: number) => void;
      ready: () => void;
      onState: (fn: (state: StateSnapshot) => void) => () => void;
      onCommand: (fn: (cmd: UiCommand) => void) => () => void;
      onTheme: (fn: (theme: Theme) => void) => () => void;
      onDialogShown: (fn: () => void) => () => void;
      platform: string;
    };
    starfieldPanel?: {
      onItems: (fn: (payload: PanelPayload) => void) => () => void;
      onClear: (fn: () => void) => () => void;
      pick: (index: number) => void;
      close: () => void;
      rendered: (height: number, seq?: number) => void;
    };
    starfieldPage?: {
      onTheme: (fn: (theme: Theme) => void) => () => void;
      onLinkUrl: (fn: (url: string) => void) => () => void;
    };
  }
}

export {};
