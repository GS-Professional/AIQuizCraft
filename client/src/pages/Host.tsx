import type { HostView, RevealedQuestion } from '@quizcraft/shared';
import { COUNTDOWN_MS } from '@quizcraft/shared';
import {
  ArrowRight,
  Check,
  Copy,
  Expand,
  Library,
  Loader2,
  Play,
  RotateCcw,
  Square,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Confetti } from '../components/Confetti';
import { CountdownRing, Leaderboard, OPTION_STYLES, OptionTile, Podium, Shape } from '../components/game';
import { Logo } from '../components/Layout';
import { ReportView } from '../components/ReportView';
import { useToast } from '../components/Toast';
import { Button, Card, cx } from '../components/ui';
import { useCountdown } from '../hooks/useCountdown';
import { useHostGame } from '../hooks/useHostGame';
import { api, ApiError } from '../lib/api';
import { storage } from '../lib/storage';

const formatPin = (pin: string) => `${pin.slice(0, 3)} ${pin.slice(3)}`;

function nextLabel(view: HostView): string | null {
  switch (view.phase) {
    case 'lobby':
      return 'Start game';
    case 'countdown':
      return 'Skip';
    case 'question':
      return 'End question';
    case 'reveal':
      return view.questionIndex >= view.totalQuestions - 1 ? 'Final results' : 'Leaderboard';
    case 'leaderboard':
      return 'Next question';
    default:
      return null;
  }
}

function FullScreenMessage({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="game-bg grid min-h-full place-items-center p-6 text-center text-white">
      <div className="max-w-md">
        <h1 className="text-3xl font-black">{title}</h1>
        <div className="mt-3 text-violet-100">{children}</div>
        <Link
          to="/quizzes"
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-violet-900"
        >
          <Library className="size-4" /> Back to library
        </Link>
      </div>
    </div>
  );
}

// ───────────────────────────── phases ─────────────────────────────

function LobbyScreen({ view, onKick }: { view: HostView; onKick: (id: string) => void }) {
  const toast = useToast();
  const joinUrl = `${window.location.origin}/play?pin=${view.pin}`;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6">
      <Card className="flex flex-col items-center gap-6 p-6 text-slate-900 sm:flex-row sm:justify-between sm:p-8">
        <div className="text-center sm:text-left">
          <p className="text-lg font-semibold text-slate-500">
            Join at <span className="font-black text-slate-900">{window.location.host}/play</span>
          </p>
          <p className="mt-2 text-sm font-bold tracking-widest text-slate-400 uppercase">Game PIN</p>
          <button
            onClick={() => navigator.clipboard?.writeText(joinUrl).then(() => toast('Join link copied', 'success'))}
            className="group flex items-center gap-3 text-6xl font-black tracking-wider tabular-nums sm:text-7xl"
            title="Copy join link"
          >
            {formatPin(view.pin)}
            <Copy className="size-6 text-slate-300 transition group-hover:text-violet-600" />
          </button>
        </div>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
          <QRCodeSVG value={joinUrl} size={150} level="M" marginSize={0} />
        </div>
      </Card>

      <div>
        <div className="mb-4 flex items-center gap-2 text-xl font-bold">
          <Users className="size-6" /> {view.playerCount} {view.playerCount === 1 ? 'player' : 'players'}
        </div>
        {view.players.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-white/20 py-16 text-center text-lg text-violet-200">
            <Loader2 className="mx-auto mb-3 size-8 animate-spin opacity-60" />
            Waiting for players to join…
          </div>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {view.players.map((p) => (
              <span
                key={p.id}
                className={cx(
                  'group flex animate-pop items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-lg font-bold ring-1 ring-white/15 backdrop-blur',
                  !p.connected && 'opacity-40',
                )}
              >
                {p.nickname}
                <button
                  onClick={() => onKick(p.id)}
                  className="hidden rounded-md p-0.5 text-white/60 group-hover:block hover:bg-rose-500 hover:text-white"
                  title={`Remove ${p.nickname}`}
                  aria-label={`Remove ${p.nickname}`}
                >
                  <X className="size-4" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CountdownScreen({ view, remaining }: { view: HostView; remaining: number }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-center gap-10 px-6 text-center">
      <p className="text-xl font-bold tracking-widest text-violet-200 uppercase">
        Question {view.questionIndex + 1} of {view.totalQuestions}
      </p>
      <h2 className="animate-fade-up text-4xl leading-tight font-black sm:text-5xl">{view.question?.text}</h2>
      <CountdownRing remainingMs={remaining} totalMs={COUNTDOWN_MS} size={140} />
    </div>
  );
}

function QuestionScreen({ view, remaining }: { view: HostView; remaining: number }) {
  const q = view.question!;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
      <Card className="px-6 py-8 text-center text-3xl leading-snug font-extrabold text-slate-900 sm:text-4xl">
        {q.text}
      </Card>
      <div className="flex items-center justify-between px-2">
        <CountdownRing remainingMs={remaining} totalMs={q.timeLimitSec * 1000} size={110} />
        <div className="text-center">
          <div className="text-6xl font-black tabular-nums">{view.answeredCount}</div>
          <div className="text-sm font-semibold text-violet-200">of {view.connectedCount} answered</div>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {q.options.map((o, i) => (
          <OptionTile key={i} index={i} text={o} size="lg" />
        ))}
      </div>
    </div>
  );
}

function RevealScreen({ view }: { view: HostView }) {
  const q = view.question as RevealedQuestion;
  const dist = view.distribution ?? [];
  const max = Math.max(1, ...dist);
  const total = dist.reduce((a, b) => a + b, 0);
  const correctCount = dist[q.correctIndex] ?? 0;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
      <Card className="px-6 py-6 text-center text-2xl font-extrabold text-slate-900 sm:text-3xl">{q.text}</Card>

      <div className="flex h-56 items-end justify-center gap-4 sm:gap-8">
        {q.options.map((_, i) => {
          const count = dist[i] ?? 0;
          const correct = i === q.correctIndex;
          return (
            <div key={i} className={cx('flex w-20 flex-col items-center gap-2 sm:w-28', !correct && 'opacity-50')}>
              <span className="flex items-center gap-1 text-2xl font-black tabular-nums">
                {correct && <Check className="size-6 text-emerald-300" strokeWidth={3} />}
                {count}
              </span>
              <div
                className={cx('w-full rounded-t-xl transition-all duration-700', OPTION_STYLES[i]?.bar)}
                style={{ height: `${Math.max(6, (count / max) * 150)}px` }}
              />
              <span className={cx('grid h-10 w-full place-items-center rounded-lg', OPTION_STYLES[i]?.bg)}>
                <Shape index={i} className="size-5" />
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-center font-semibold text-violet-100">
        {total === 0
          ? 'Nobody answered this one!'
          : `${correctCount} of ${total} got it right (${Math.round((correctCount / total) * 100)}%)`}
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        {q.options.map((o, i) => (
          <OptionTile key={i} index={i} text={o} state={i === q.correctIndex ? 'correct' : 'wrong'} />
        ))}
      </div>
      {q.explanation && (
        <div className="rounded-2xl bg-white/10 px-5 py-4 text-center text-lg ring-1 ring-white/15">
          <span className="font-bold text-emerald-300">Why: </span>
          {q.explanation}
        </div>
      )}
    </div>
  );
}

function LeaderboardScreen({ view }: { view: HostView }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h2 className="mb-6 text-center text-4xl font-black">Leaderboard</h2>
      <Leaderboard entries={view.leaderboard} showMovement={view.questionIndex > 0} />
      {view.playerCount > view.leaderboard.length && (
        <p className="mt-4 text-center text-sm text-violet-200">
          + {view.playerCount - view.leaderboard.length} more players
        </p>
      )}
    </div>
  );
}

function FinishedScreen({ view }: { view: HostView }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [restarting, setRestarting] = useState(false);
  const report = view.report;
  if (!report) return null;

  const hostAgain = async () => {
    setRestarting(true);
    try {
      const { pin, hostKey } = await api.createGame(report.quizId);
      storage.setHostKey(pin, hostKey);
      navigate(`/host/${pin}`);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not start a new game', 'error');
    } finally {
      setRestarting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      {report.leaderboard.length > 0 && <Confetti />}
      <h2 className="mb-10 text-center text-4xl font-black">🏆 Final results</h2>
      {report.leaderboard.length > 0 ? (
        <Podium entries={report.leaderboard.slice(0, 3)} />
      ) : (
        <p className="text-center text-violet-200">No players took part.</p>
      )}
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Button
          variant="white"
          size="lg"
          onClick={hostAgain}
          loading={restarting}
          icon={<RotateCcw className="size-4" />}
        >
          Play again
        </Button>
        <Link
          to="/quizzes"
          className="inline-flex h-12 items-center gap-2 rounded-xl px-6 font-semibold ring-1 ring-white/30 hover:bg-white/10"
        >
          <Library className="size-4" /> Library
        </Link>
      </div>
      <div className="mt-12 rounded-3xl bg-slate-100 p-4 sm:p-6">
        <ReportView report={report} />
      </div>
    </div>
  );
}

// ───────────────────────────── page ─────────────────────────────

export default function HostPage() {
  const { pin = '' } = useParams();
  const toast = useToast();
  const { view, clockOffset, connected, error, closed, next, end, kick } = useHostGame(pin);
  const remaining = useCountdown(view?.endsAt ?? null, clockOffset);
  const [busy, setBusy] = useState(false);

  const advance = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    const res = await next();
    setBusy(false);
    if (!res.ok) toast(res.error, 'error');
  }, [busy, next, toast]);

  // Presenter shortcuts: Space / Enter / → advance the game.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, button, select')) return;
      if ([' ', 'Enter', 'ArrowRight'].includes(e.key) && view && view.phase !== 'finished') {
        e.preventDefault();
        if (view.phase === 'lobby' && view.playerCount === 0) return;
        void advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [advance, view]);

  const endGame = async () => {
    if (!confirm('End the game now and show final results?')) return;
    const res = await end();
    if (!res.ok) toast(res.error, 'error');
  };

  const onKick = async (playerId: string) => {
    const res = await kick(playerId);
    if (!res.ok) toast(res.error, 'error');
  };

  if (error)
    return (
      <FullScreenMessage title="Can’t host this game">
        <p>{error}</p>
        <p className="mt-2 text-sm text-violet-200">
          Games can only be controlled from the browser tab that created them.
        </p>
      </FullScreenMessage>
    );
  if (closed) return <FullScreenMessage title="Game closed">{closed}</FullScreenMessage>;
  if (!view)
    return (
      <div className="game-bg grid min-h-full place-items-center text-white">
        <Loader2 className="size-10 animate-spin" />
      </div>
    );

  const label = nextLabel(view);
  const started = view.phase !== 'lobby' && view.phase !== 'finished';

  return (
    <div className="game-bg flex min-h-full flex-col text-white">
      <header className="flex items-center gap-3 px-4 py-3 sm:px-6">
        <Logo light />
        <span className="hidden truncate font-semibold text-violet-100 md:block">· {view.quizTitle}</span>
        <div className="ml-auto flex items-center gap-2">
          {!connected && (
            <span className="flex items-center gap-1.5 rounded-lg bg-rose-500/90 px-2.5 py-1 text-xs font-bold">
              <WifiOff className="size-3.5" /> Reconnecting…
            </span>
          )}
          {started && (
            <span className="rounded-lg bg-white/15 px-2.5 py-1 text-sm font-bold tabular-nums">
              {view.questionIndex + 1}/{view.totalQuestions}
            </span>
          )}
          {view.phase !== 'lobby' && (
            <span className="flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-sm font-bold">
              <Users className="size-4" /> {view.playerCount}
            </span>
          )}
          {view.phase !== 'lobby' && (
            <span className="hidden rounded-lg bg-white/15 px-2.5 py-1 text-sm font-bold tracking-wider sm:block">
              PIN {formatPin(view.pin)}
            </span>
          )}
          <button
            onClick={() =>
              (document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
              ).catch(() => {})
            }
            className="rounded-lg p-2 text-white/80 hover:bg-white/10"
            title="Toggle full screen"
            aria-label="Toggle full screen"
          >
            <Expand className="size-4" />
          </button>
          {started && (
            <button
              onClick={endGame}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white/80 hover:bg-rose-500/80"
            >
              <Square className="size-3.5" /> End
            </button>
          )}
        </div>
      </header>

      <main className={cx('flex flex-1 pb-28', view.phase === 'countdown' && 'items-center')}>
        {view.phase === 'lobby' && <LobbyScreen view={view} onKick={onKick} />}
        {view.phase === 'countdown' && <CountdownScreen view={view} remaining={remaining} />}
        {view.phase === 'question' && <QuestionScreen view={view} remaining={remaining} />}
        {view.phase === 'reveal' && <RevealScreen view={view} />}
        {view.phase === 'leaderboard' && <LeaderboardScreen view={view} />}
        {view.phase === 'finished' && <FinishedScreen view={view} />}
      </main>

      {label && (
        <div className="fixed right-4 bottom-4 z-30 sm:right-6 sm:bottom-6">
          <Button
            title="Shortcut: Space, Enter or →"
            size="xl"
            variant={view.phase === 'question' || view.phase === 'countdown' ? 'secondary' : 'white'}
            onClick={advance}
            loading={busy}
            disabled={view.phase === 'lobby' && view.playerCount === 0}
            icon={view.phase === 'lobby' ? <Play className="size-5" /> : undefined}
          >
            {label}
            {view.phase !== 'lobby' && <ArrowRight className="size-5" />}
          </Button>
        </div>
      )}
    </div>
  );
}
