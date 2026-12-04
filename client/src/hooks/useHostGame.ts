import type { AckResponse, HostView } from '@quizcraft/shared';
import { useCallback, useEffect, useState } from 'react';
import { getSocket } from '../lib/socket';
import { storage } from '../lib/storage';

export function useHostGame(pin: string) {
  const [view, setView] = useState<HostView | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState<string | null>(null);

  useEffect(() => {
    const hostKey = storage.getHostKey(pin);
    if (!hostKey) {
      setError('This browser tab is not the host of this game.');
      return;
    }
    const socket = getSocket();

    const onConnect = () => {
      setConnected(true);
      // (Re-)authenticate on every connect so a dropped connection resumes seamlessly.
      socket.emit('host:join', { pin, hostKey }, (res) => {
        if (!res.ok) setError(res.error);
      });
    };
    const onDisconnect = () => setConnected(false);
    const onState = (v: HostView) => {
      setClockOffset(v.serverNow - Date.now());
      setView(v);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('host:state', onState);
    socket.on('game:closed', setClosed);
    if (socket.connected) onConnect();
    else socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('host:state', onState);
      socket.off('game:closed', setClosed);
      socket.disconnect();
    };
  }, [pin]);

  const emitAck = useCallback(
    (event: 'host:next' | 'host:end') =>
      new Promise<AckResponse>((resolve) =>
        getSocket()
          .timeout(5000)
          .emit(event, (err: Error | null, res: AckResponse) =>
            resolve(err ? { ok: false, error: 'Server did not respond' } : res),
          ),
      ),
    [],
  );

  const next = useCallback(() => emitAck('host:next'), [emitAck]);
  const end = useCallback(() => emitAck('host:end'), [emitAck]);
  const kick = useCallback(
    (playerId: string) => new Promise<AckResponse>((resolve) => getSocket().emit('host:kick', { playerId }, resolve)),
    [],
  );

  return { view, clockOffset, connected, error, closed, next, end, kick };
}
