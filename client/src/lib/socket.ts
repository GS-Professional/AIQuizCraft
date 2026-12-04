import type { ClientToServerEvents, ServerToClientEvents } from '@quizcraft/shared';
import { io, type Socket } from 'socket.io-client';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: GameSocket | null = null;

/**
 * One shared, lazily-connected socket. It connects to the same origin the page was
 * served from (Vite proxies /socket.io in development), so no URLs are hard-coded.
 */
export function getSocket(): GameSocket {
  socket ??= io({
    autoConnect: false,
    transports: ['websocket', 'polling'],
    reconnectionDelay: 500,
    reconnectionDelayMax: 3000,
  });
  return socket;
}
