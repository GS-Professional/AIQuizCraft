import {
  AnswerPayloadSchema,
  HostJoinPayloadSchema,
  KickPayloadSchema,
  PlayerJoinPayloadSchema,
  type Ack,
  type ClientToServerEvents,
  type GameReport,
  type ServerToClientEvents,
} from '@quizcraft/shared';
import type { Server, Socket } from 'socket.io';
import { ZodError } from 'zod';
import type { ReportRepository } from '../db/repositories';
import type { GameManager } from '../game/GameManager';
import type { ChangeScope, GameSession } from '../game/GameSession';
import { GameError } from '../utils/errors';
import type { Logger } from '../utils/logger';

interface SocketData {
  role?: 'host' | 'player';
  pin?: string;
  playerId?: string;
}

export type IOServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type IOSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

const hostRoom = (pin: string) => `host:${pin}`;
const HOST_THROTTLE_MS = 150;

/**
 * Wires Socket.IO to the game engine.
 * - Every client → server event is validated with Zod and answered with an ack.
 * - Server → client updates are per-role "views" (host vs. player), so players never
 *   receive data they shouldn't see (e.g. the correct answer before the reveal).
 * - High-frequency host updates (answer counters, lobby joins) are throttled.
 */
export function registerSocketHandlers(io: IOServer, manager: GameManager, reports: ReportRepository, logger: Logger) {
  const broadcasters = new WeakMap<GameSession, (scope: ChangeScope) => void>();

  function createBroadcaster(session: GameSession) {
    let hostTimer: NodeJS.Timeout | null = null;

    const flushHost = () => {
      if (hostTimer) clearTimeout(hostTimer);
      hostTimer = null;
      io.to(hostRoom(session.pin)).emit('host:state', session.hostView());
    };

    const sendToPlayer = (playerId: string) => {
      const player = session.players.get(playerId);
      if (!player?.socketId) return;
      const view = session.playerView(playerId);
      if (view) io.to(player.socketId).emit('player:state', view);
    };

    return (scope: ChangeScope) => {
      if (scope.type === 'all') {
        flushHost(); // phase changes are urgent
        for (const p of session.players.values()) if (p.connected) sendToPlayer(p.id);
      } else if (scope.type === 'player') {
        sendToPlayer(scope.playerId);
      } else if (!hostTimer) {
        hostTimer = setTimeout(flushHost, HOST_THROTTLE_MS);
      }
    };
  }

  manager.on('created', (session) => {
    const broadcast = createBroadcaster(session);
    broadcasters.set(session, broadcast);
    session.on('change', broadcast);
    session.on('finished', (report: GameReport) => {
      reports
        .save(report)
        .then(() => logger.info({ pin: session.pin, reportId: report.id }, 'Game report saved'))
        .catch((err) => logger.error({ err }, 'Failed to save game report'));
    });
  });

  manager.on('closed', (session, reason) => {
    io.to(hostRoom(session.pin)).emit('game:closed', reason);
    for (const p of session.players.values()) {
      if (p.socketId) io.to(p.socketId).emit('game:closed', reason);
    }
  });

  /** Run a handler and translate errors into a uniform ack response. */
  function handle(ack: Ack | undefined, fn: () => void, socket: IOSocket) {
    const reply: Ack = typeof ack === 'function' ? ack : () => {};
    try {
      fn();
      reply({ ok: true });
    } catch (err) {
      if (err instanceof ZodError) {
        reply({ ok: false, error: err.issues[0]?.message ?? 'Invalid request' });
      } else if (err instanceof GameError) {
        reply({ ok: false, error: err.message });
      } else {
        logger.error({ err, socket: socket.id }, 'Socket handler error');
        reply({ ok: false, error: 'Something went wrong' });
      }
    }
  }

  function requireHostSession(socket: IOSocket): GameSession {
    const { role, pin } = socket.data;
    const session = role === 'host' && pin ? manager.get(pin) : undefined;
    if (!session) throw new GameError('You are not hosting a game');
    return session;
  }

  io.on('connection', (socket: IOSocket) => {
    // ─── host ───
    socket.on('host:join', (payload, ack) =>
      handle(
        ack,
        () => {
          const { pin, hostKey } = HostJoinPayloadSchema.parse(payload);
          const session = manager.get(pin);
          if (!session || !session.verifyHostKey(hostKey)) throw new GameError('Game not found or invalid host key');
          socket.data = { role: 'host', pin };
          void socket.join(hostRoom(pin));
          session.hostConnected = true;
          socket.emit('host:state', session.hostView());
        },
        socket,
      ),
    );

    socket.on('host:next', (ack) => handle(ack, () => requireHostSession(socket).next(), socket));

    socket.on('host:end', (ack) => handle(ack, () => requireHostSession(socket).end(), socket));

    socket.on('host:kick', (payload, ack) =>
      handle(
        ack,
        () => {
          const session = requireHostSession(socket);
          const { playerId } = KickPayloadSchema.parse(payload);
          const socketId = session.players.get(playerId)?.socketId;
          if (!session.removePlayer(playerId, true)) throw new GameError('Player not found');
          if (socketId) io.to(socketId).emit('player:kicked');
        },
        socket,
      ),
    );

    // ─── player ───
    socket.on('player:join', (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const { pin, nickname, playerId } = PlayerJoinPayloadSchema.parse(payload);
        const session = manager.get(pin);
        if (!session) throw new GameError('No game found with that PIN');

        const { player } = session.addPlayer(nickname, playerId);
        // If this player was connected from another tab/device, the newest connection wins.
        if (player.socketId && player.socketId !== socket.id) {
          io.sockets.sockets.get(player.socketId)?.disconnect(true);
        }
        socket.data = { role: 'player', pin, playerId: player.id };
        session.setConnection(player.id, true, socket.id);
        reply({ ok: true, playerId: player.id });
        const view = session.playerView(player.id);
        if (view) socket.emit('player:state', view);
      } catch (err) {
        const message =
          err instanceof ZodError
            ? (err.issues[0]?.message ?? 'Invalid request')
            : err instanceof GameError
              ? err.message
              : 'Something went wrong';
        if (!(err instanceof ZodError || err instanceof GameError)) logger.error({ err }, 'player:join failed');
        reply({ ok: false, error: message });
      }
    });

    socket.on('player:answer', (payload, ack) =>
      handle(
        ack,
        () => {
          const { role, pin, playerId } = socket.data;
          const session = role === 'player' && pin ? manager.get(pin) : undefined;
          if (!session || !playerId) throw new GameError('You are not in a game');
          session.submitAnswer(playerId, AnswerPayloadSchema.parse(payload));
        },
        socket,
      ),
    );

    socket.on('player:leave', () => {
      const { role, pin, playerId } = socket.data;
      if (role !== 'player' || !pin || !playerId) return;
      manager.get(pin)?.removePlayer(playerId, false);
      socket.data = {};
    });

    socket.on('disconnect', () => {
      const { role, pin, playerId } = socket.data;
      if (!pin) return;
      const session = manager.get(pin);
      if (!session) return;
      if (role === 'player' && playerId && session.players.get(playerId)?.socketId === socket.id) {
        session.setConnection(playerId, false);
      } else if (role === 'host') {
        void io
          .in(hostRoom(pin))
          .fetchSockets()
          .then((sockets) => {
            session.hostConnected = sockets.length > 0;
          });
      }
    });
  });

  return { broadcasters };
}
