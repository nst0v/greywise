export interface VirusScanner {
  scan(data: Uint8Array): Promise<'clean' | 'infected' | 'unavailable'>;
}
// shortcut: the built-in hook performs no antivirus scan; inject the hosting scanner before enabling automatic approval.
export const virusScanner: VirusScanner = { scan: async () => 'unavailable' };
