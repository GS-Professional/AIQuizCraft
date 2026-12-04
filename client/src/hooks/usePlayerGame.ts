import type { PlayerView } from '@quizcraft/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket } from '../lib/socket';
import { storage } from '../lib/storage';

type Status = 'idle' | 'joining' | 'joined' | 'kicked' | 'closed';

/**
 * Player-side game state. Handles joining, automatic re-joining after network
 * drops / page refreshes (via a stored player id), and answer submission.
 *
 * @param resumePin a PIN to resume automatically if this browser already joined it
 */
export function usePlayerGame(resumePin: string | null) {
  const [pin, setPin] = useState<string | null>(() => (resumePin && storage.getPlayer(resumePin) ? resumePin : null));
  const [view, setView] = useState<PlayerView | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [status, setStatus] = useState<Status>(() => (pin ? 'joining' : 'idle'));
  const [connected, setConnected] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [closedReason, setClosedReason] = useState<string | null>(null);
  const [pendingAnswer, setPendingAnswer] = useState<number | null>(null);

  const pinRef = useRef(pin);
  const joinedRef = useRef(false);
  /** Incremented for every join attempt so late acks from stale attempts are ignored. */
  const joinSeq = useRef(0);

  const emitJoin = useCallback(
    (targetPin: string, nickname: string, playerId?: string) =>
      new Promise<boolean>((resolve) => {
        const socket = getSocket();
        if (!socket.connected) socket.connect();
        setStatus('joining');
        const seq = ++joinSeq.current;
        socket.timeout(8000).emit('player:join', { pin: targetPin, nickname, playerId }, (err, res) => {
          if (seq !== joinSeq.current) return resolve(false); // superseded by a newer attempt
          if (err || !res) {
            setError('Could not reach the game server');
            setStatus('idle');
            return resolve(false);
          }
          if (!res.ok) {
            setError(res.error);
            if (playerId) storage.clearPlayer(targetPin);
            joinedRef.current = false;
            setStatus('idle');
            return resolve(false);
          }
          storage.setPlayer(targetPin, { playerId: res.playerId, nickname });
          storage.setLastNickname(nickname);
          pinRef.current = targetPin;
          joinedRef.current = true;
          setPin(targetPin);
          setError(null);
          setStatus('joined');
          resolve(true);
        });
      }),
    [],
  );

  useEffect(() => {
    const socket = getSocket();
    const onState = (v: PlayerView) => {
      if (v.pin !== pinRef.current) return;
      setClockOffset(v.serverNow - Date.now());
      setView(v);
      if (v.phase !== 'question') setPendingAnswer(null);
    };
    const rejoin = () => {
      const p = pinRef.current;
      const saved = p ? storage.getPlayer(p) : null;
      if (p && saved) void emitJoin(p, saved.nickname, saved.playerId);
    };
    const onConnect = () => {
      setConnected(true);
      // Transparent reconnection: re-attach to the same player (same score).
      if (joinedRef.current) rejoin();
    };
    const onDisconnect = () => setConnected(false);
    const onKicked = () => {
      if (pinRef.current) storage.clearPlayer(pinRef.current);
      joinedRef.current = false;
      setStatus('kicked');
    };
    const onClosed = (reason: string) => {
      joinedRef.current = false;
      setClosedReason(reason);
      setStatus('closed');
    };

    socket.on('player:state', onState);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('player:kicked', onKicked);
    socket.on('game:closed', onClosed);

    // Page refreshed mid-game → resume automatically.
    if (pinRef.current && storage.getPlayer(pinRef.current)) {
      joinedRef.current = true;
      rejoin();
    }

    return () => {
      joinSeq.current++; // invalidate in-flight joins
      socket.off('player:state', onState);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('player:kicked', onKicked);
      socket.off('game:closed', onClosed);
      socket.disconnect();
    };
  }, [emitJoin]);

  const join = useCallback(
    (targetPin: string, nickname: string) => {
      pinRef.current = targetPin;
      return emitJoin(targetPin, nickname, storage.getPlayer(targetPin)?.playerId);
    },
    [emitJoin],
  );

  const answer = useCallback(
    (optionIndex: number) => {
      if (!view || view.phase !== 'question' || view.myAnswer !== null || pendingAnswer !== null) return;
      setPendingAnswer(optionIndex);
      getSocket().emit('player:answer', { questionIndex: view.questionIndex, optionIndex }, (res) => {
        if (!res.ok) {
          setPendingAnswer(null);
          setError(res.error);
        }
      });
    },
    [view, pendingAnswer],
  );

  const leave = useCallback(() => {
    if (pinRef.current) storage.clearPlayer(pinRef.current);
    if (joinedRef.current) getSocket().emit('player:leave');
    joinedRef.current = false;
    pinRef.current = null;
    setPin(null);
    setView(null);
    setError(null);
    setStatus('idle');
  }, []);

  return {
    pin,
    view,
    clockOffset,
    status,
    connected,
    error,
    setError,
    closedReason,
    selected: view?.myAnswer ?? pendingAnswer,
    join,
    answer,
    leave,
  };
}
