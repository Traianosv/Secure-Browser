/// <reference types="vite/client" />

// ─── Electron WebView element type augmentation ──────────────────────────────
// The <webview> tag is an Electron-specific element not in standard HTML.
// We declare it here so TypeScript + React JSX understand it.

interface WebViewHTMLAttributes extends React.HTMLAttributes<HTMLElement> {
  src?: string;
  preload?: string;
  partition?: string;
  allowpopups?: string;
  webpreferences?: string;
  useragent?: string;
  httpreferrer?: string;
  disablewebsecurity?: string;
  nodeintegration?: string;
  nodeintegrationinsubframes?: string;
}

declare namespace JSX {
  interface IntrinsicElements {
    webview: React.DetailedHTMLProps<WebViewHTMLAttributes, HTMLElement>;
  }
}

// ─── Electron Webview DOM methods & events ───────────────────────────────────
// Subset of the Electron.WebviewTag interface, used via refs.
interface ElectronWebviewElement extends HTMLElement {
  src: string;
  loadURL(url: string): Promise<void>;
  goBack(): void;
  goForward(): void;
  reload(): void;
  stop(): void;
  canGoBack(): boolean;
  canGoForward(): boolean;
  getURL(): string;
  getTitle(): string;
  isLoading(): boolean;
  openDevTools(): void;
  addEventListener(event: string, listener: (...args: any[]) => void): void;
  removeEventListener(event: string, listener: (...args: any[]) => void): void;
}
