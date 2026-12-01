export type ElectronLoginProvider = 'steam' | 'animelib' | 'mangalib';

export interface ElectronNetFetchOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}

export interface ElectronNetFetchResponse {
  ok: boolean;
  status: number;
  statusText?: string;
  text: string;
}

export interface ElectronLoginResult {
  success: boolean;
  token?: string;
  cookies?: string;
  steamId?: string;
  error?: string;
}

export interface ElectronAPI {
  netFetch?: (
    url: string,
    options?: ElectronNetFetchOptions,
  ) => Promise<ElectronNetFetchResponse>;
  loginProvider?: (
    provider: ElectronLoginProvider,
  ) => Promise<ElectronLoginResult>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export function hasElectronNetBridge(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.electronAPI?.netFetch === 'function'
  );
}

export function hasElectronLoginBridge(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.electronAPI?.loginProvider === 'function'
  );
}
