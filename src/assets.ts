declare global {
  interface Window {
    openRSIAsset?: (path: string) => string
  }
}
// The download resolves local resources from its embedded media store.
export function asset(path: string) {
  return window.openRSIAsset?.(path) ?? path
}
