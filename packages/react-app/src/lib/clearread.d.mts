export interface ClearreadClient {
  setEnabled(enabled: boolean): void;
  read(text: string): Promise<boolean>;
  stop(): void;
  available(): Promise<boolean>;
  announce(text: string, options?: { sensitive?: boolean; deduplicate?: boolean }): Promise<boolean>;
  selection(text: string, options?: { sensitive?: boolean; deduplicate?: boolean }): void;
  dispose(): void;
}
export function createClearread(options: {
  app: string;
  endpoint?: string;
  enabled?: boolean;
  fallback?: (text: string) => void;
}): ClearreadClient;
