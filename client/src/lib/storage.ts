/**
 * Small typed wrappers around Web Storage.
 * - Host keys live in sessionStorage (scoped to the tab that created the game).
 * - Player sessions live in localStorage so a refresh / phone lock reconnects you
 *   to the same player (same score) instead of creating a new one.
 */
const hostKeyName = (pin: string) => `qc:host:${pin}`;
const playerKeyName = (pin: string) => `qc:player:${pin}`;

export interface StoredPlayer {
  playerId: string;
  nickname: string;
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export const storage = {
  setHostKey: (pin: string, key: string) => safe(() => sessionStorage.setItem(hostKeyName(pin), key), undefined),
  getHostKey: (pin: string) => safe(() => sessionStorage.getItem(hostKeyName(pin)), null),

  setPlayer: (pin: string, p: StoredPlayer) =>
    safe(() => localStorage.setItem(playerKeyName(pin), JSON.stringify(p)), undefined),
  getPlayer: (pin: string): StoredPlayer | null =>
    safe(() => {
      const raw = localStorage.getItem(playerKeyName(pin));
      return raw ? (JSON.parse(raw) as StoredPlayer) : null;
    }, null),
  clearPlayer: (pin: string) => safe(() => localStorage.removeItem(playerKeyName(pin)), undefined),

  getLastNickname: () => safe(() => localStorage.getItem('qc:nickname') ?? '', ''),
  setLastNickname: (n: string) => safe(() => localStorage.setItem('qc:nickname', n), undefined),
};
