import { COUNTDOWN_MS, LIMITS, NicknameSchema, type GameLookupResponse, type PlayerView } from '@quizcraft/shared';
import { Check, Flame, Hourglass, Loader2, LogOut, PartyPopper, WifiOff, X } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Confetti } from '../components/Confetti';
import { CountdownRing, Leaderboard, OptionTile } from '../components/game';
import { Logo } from '../components/Layout';
import { useToast } from '../components/Toast';
import { Button, cx } from '../components/ui';
import { useCountdown } from '../hooks/useCountdown';
import { usePlayerGame } from '../hooks/usePlayerGame';
import { api, ApiError } from '../lib/api';
import { formatNumber, ordinal } from '../lib/format';
import { storage } from '../lib/storage';

function Center({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-1 flex-col items-center justify-center px-6 text-center', className)}>{children}</div>
  );
}

// ───────────────────────────── join flow ─────────────────────────────

function JoinForm({ initialPin, onReady }: { initialPin: string; onReady: (game: GameLookupResponse) => void }) {
  const [pin, setPin] = useState(initialPin);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookup = async (value: string) => {
    setLoading(true);
    setError(null);
    try {
      onReady(await api.lookupGame(value));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not find that game');
    } finally {
      setLoading(false);
    }
  };

  // Arriving from a QR code / link: skip straight to the nickname step.
  useEffect(() => {
    if (/^\d{6}$/.test(initialPin)) void lookup(initialPin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPin]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (/^\d{6}$/.test(pin)) void lookup(pin);
    else setError('Game PIN must be 6 digits');
  };

  return (
    <form onSubmit={submit} className="w-full max-w-sm space-y-3">
      <input
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        placeholder="Game PIN"
        aria-label="Game PIN"
        autoFocus
        className="h-16 w-full rounded-2xl border-0 bg-white text-center text-3xl font-black tracking-[0.35em] text-slate-900 placeholder:tracking-normal placeholder:text-slate-400 focus:ring-4 focus:ring-pink-300 focus:outline-none"
      />
      <Button type="submit" size="xl" variant="white" className="w-full" loading={loading}>
        Enter
      </Button>
      {error && <p className="rounded-xl bg-rose-500/90 px-3 py-2 text-sm font-semibold">{error}</p>}
    </form>
  );
}

function NicknameForm({
  game,
  onJoin,
  error,
  joining,
  onBack,
}: {
  game: GameLookupResponse;
  onJoin: (nickname: string) => void;
  error: string | null;
  joining: boolean;
  onBack: () => void;
}) {
  const [nickname, setNickname] = useState(storage.getLastNickname());
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = NicknameSchema.safeParse(nickname);
    if (!parsed.success) return setLocalError(parsed.error.issues[0]?.message ?? 'Invalid nickname');
    setLocalError(null);
    onJoin(parsed.data);
  };

  return (
    <form onSubmit={submit} className="w-full max-w-sm space-y-3">
      <p className="text-sm font-semibold text-violet-200">Joining</p>
      <p className="-mt-2 text-xl font-extrabold">{game.quizTitle}</p>
      <input
        value={nickname}
        maxLength={LIMITS.nicknameMax}
        onChange={(e) => setNickname(e.target.value)}
        placeholder="Your nickname"
        aria-label="Nickname"
        autoFocus
        className="h-16 w-full rounded-2xl border-0 bg-white text-center text-2xl font-bold text-slate-900 placeholder:text-slate-400 focus:ring-4 focus:ring-pink-300 focus:outline-none"
      />
      <Button type="submit" size="xl" variant="white" className="w-full" loading={joining}>
        Let’s go!
      </Button>
      {(localError || error) && (
        <p className="rounded-xl bg-rose-500/90 px-3 py-2 text-sm font-semibold">{localError ?? error}</p>
      )}
      <button type="button" onClick={onBack} className="text-sm text-violet-200 underline-offset-2 hover:underline">
        Use a different PIN
      </button>
    </form>
  );
}

// ───────────────────────────── in-game screens ─────────────────────────────

function AnswerScreen({
  view,
  remaining,
  selected,
  onAnswer,
}: {
  view: PlayerView;
  remaining: number;
  selected: number | null;
  onAnswer: (i: number) => void;
}) {
  const q = view.question!;
  const locked = selected !== null;
  return (
    <div className="flex flex-1 flex-col gap-3 p-3 sm:p-5">
      <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3 ring-1 ring-white/10">
        <CountdownRing remainingMs={remaining} totalMs={q.timeLimitSec * 1000} size={56} />
        <p className="flex-1 text-base leading-snug font-bold sm:text-lg">{q.text}</p>
      </div>
      {locked ? (
        <Center>
          <div className="grid size-20 animate-pop place-items-center rounded-full bg-white/15">
            <Hourglass className="size-10 animate-pulse" />
          </div>
          <p className="mt-5 text-2xl font-black">Answer locked in!</p>
          <p className="mt-1 text-violet-200">Waiting for everyone else…</p>
          <div className="mt-6 w-full max-w-xs">
            <OptionTile index={selected} text={q.options[selected]} state="selected" />
          </div>
        </Center>
      ) : (
        <div
          className={cx(
            'grid flex-1 gap-3',
            q.options.length > 2 ? 'grid-cols-2 grid-rows-2' : 'grid-cols-1 grid-rows-2 sm:grid-cols-2 sm:grid-rows-1',
          )}
        >
          {q.options.map((o, i) => (
            <OptionTile key={i} index={i} size="lg" onClick={() => onAnswer(i)} className="h-full min-h-28">
              <span className="line-clamp-4 flex-1 text-base sm:text-xl">{o}</span>
            </OptionTile>
          ))}
        </div>
      )}
    </div>
  );
}

function ResultScreen({ view }: { view: PlayerView }) {
  const r = view.lastResult;
  const q = view.question;
  if (!r) return null;
  const correctText = q && 'correctIndex' in q ? q.options[q.correctIndex] : undefined;
  return (
    <Center className="gap-2">
      <div
        className={cx(
          'grid size-24 animate-pop place-items-center rounded-full',
          r.correct ? 'bg-white text-emerald-600' : 'bg-white/20',
        )}
      >
        {r.correct ? (
          <Check className="size-14" strokeWidth={3.5} />
        ) : r.answered ? (
          <X className="size-14" strokeWidth={3.5} />
        ) : (
          <Hourglass className="size-12" />
        )}
      </div>
      <h2 className="mt-4 text-4xl font-black">{r.correct ? 'Correct!' : r.answered ? 'Incorrect' : "Time's up!"}</h2>
      {r.correct ? (
        <p className="animate-fade-up rounded-full bg-white/20 px-5 py-1.5 text-2xl font-black">
          +{formatNumber(r.points)}
        </p>
      ) : (
        correctText && (
          <p className="max-w-sm text-lg">
            Correct answer: <b>{correctText}</b>
          </p>
        )
      )}
      {view.me.streak >= 2 && (
        <p className="mt-2 flex items-center gap-1.5 rounded-full bg-orange-500 px-4 py-1 font-bold">
          <Flame className="size-4" /> {view.me.streak} answer streak
        </p>
      )}
      {q && 'explanation' in q && q.explanation && (
        <p className="mt-4 max-w-md text-sm text-white/80">{q.explanation}</p>
      )}
      <p className="mt-6 text-lg font-semibold">
        You’re in <b>{ordinal(view.me.rank)}</b> place
      </p>
      {view.gapToNext && (
        <p className="text-sm text-white/80">
          {formatNumber(view.gapToNext.points)} pts behind {view.gapToNext.nickname}
        </p>
      )}
    </Center>
  );
}

function StandingsScreen({ view, final }: { view: PlayerView; final?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-6">
      {final && view.me.rank <= 3 && view.me.rank > 0 && <Confetti />}
      <div className="rounded-3xl bg-white p-6 text-center text-violet-900 shadow-xl">
        <p className="text-sm font-bold tracking-widest text-violet-400 uppercase">
          {final ? 'Final position' : 'Your position'}
        </p>
        <p className="text-6xl font-black">{ordinal(view.me.rank)}</p>
        <p className="mt-1 text-slate-500">
          of {view.playerCount} · {formatNumber(view.me.score)} pts
        </p>
        {final && (
          <p className="mt-2 text-sm font-semibold text-slate-600">
            {view.me.correctCount} of {view.questionsPlayed} correct
          </p>
        )}
        {!final && view.gapToNext && (
          <p className="mt-2 text-sm font-semibold text-slate-600">
            {formatNumber(view.gapToNext.points)} pts behind <b>{view.gapToNext.nickname}</b>
          </p>
        )}
      </div>
      <Leaderboard entries={view.leaderboard} highlightId={view.me.id} compact />
      {final && (
        <Button variant="white" size="lg" onClick={() => navigate('/play')} icon={<PartyPopper className="size-5" />}>
          Join another game
        </Button>
      )}
    </div>
  );
}

// ───────────────────────────── page ─────────────────────────────

export default function PlayPage() {
  const params = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const initialPin = params.pin ?? search.get('pin') ?? '';

  const [game, setGame] = useState<GameLookupResponse | null>(null);
  const { view, clockOffset, status, connected, error, setError, closedReason, selected, join, answer, leave } =
    usePlayerGame(/^\d{6}$/.test(initialPin) ? initialPin : null);
  const remaining = useCountdown(view?.endsAt ?? null, clockOffset);

  // Surface in-game errors (e.g. "Time's up!") as toasts.
  useEffect(() => {
    if (error && status === 'joined') {
      toast(error, 'error');
      setError(null);
    }
  }, [error, status, toast, setError]);

  const reset = () => {
    leave();
    setGame(null);
    navigate('/play', { replace: true });
  };

  const shell = (content: ReactNode, tone?: 'correct' | 'wrong' | 'neutral') => (
    <div
      className={cx(
        'flex min-h-full flex-col text-white transition-colors duration-500',
        tone === 'correct'
          ? 'bg-emerald-600'
          : tone === 'wrong'
            ? 'bg-rose-600'
            : tone === 'neutral'
              ? 'bg-slate-700'
              : 'game-bg',
      )}
    >
      {content}
    </div>
  );

  if (status === 'kicked')
    return shell(
      <Center>
        <h1 className="text-3xl font-black">You were removed</h1>
        <p className="mt-2 text-violet-200">The host removed you from this game.</p>
        <Button className="mt-6" variant="white" onClick={reset}>
          Join another game
        </Button>
      </Center>,
    );

  if (status === 'closed')
    return shell(
      <Center>
        <h1 className="text-3xl font-black">Game over</h1>
        <p className="mt-2 text-violet-200">{closedReason}</p>
        <Button className="mt-6" variant="white" onClick={reset}>
          Join another game
        </Button>
      </Center>,
    );

  // ── Not in a game yet: PIN → nickname ──
  if (status !== 'joined' || !view) {
    const reconnecting = status === 'joining' && !game;
    return shell(
      <>
        <header className="flex justify-center p-5">
          <Logo light />
        </header>
        <Center className="pb-20">
          {reconnecting ? (
            <>
              <Loader2 className="size-10 animate-spin" />
              <p className="mt-4 font-semibold">Reconnecting to your game…</p>
            </>
          ) : game ? (
            <NicknameForm
              game={game}
              joining={status === 'joining'}
              error={error}
              onJoin={(n) => void join(game.pin, n)}
              onBack={() => {
                setGame(null);
                setError(null);
              }}
            />
          ) : (
            <JoinForm initialPin={initialPin} onReady={setGame} />
          )}
          <Link to="/" className="mt-10 text-sm text-violet-200 hover:underline">
            Host your own quiz →
          </Link>
        </Center>
      </>,
    );
  }

  // ── In game ──
  const tone =
    view.phase === 'reveal' && view.lastResult
      ? view.lastResult.correct
        ? 'correct'
        : view.lastResult.answered
          ? 'wrong'
          : 'neutral'
      : undefined;

  return shell(
    <>
      <header className="flex items-center gap-3 bg-black/15 px-4 py-2.5">
        <span className="truncate font-bold">{view.me.nickname}</span>
        {!connected && (
          <span className="flex items-center gap-1 rounded-md bg-rose-500 px-2 py-0.5 text-xs font-bold">
            <WifiOff className="size-3" /> Offline
          </span>
        )}
        <span className="ml-auto rounded-lg bg-white/15 px-3 py-1 font-black tabular-nums">
          {formatNumber(view.me.score)}
        </span>
        {view.phase !== 'finished' && (
          <button
            onClick={() => confirm('Leave this game? Your score will be lost.') && reset()}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10"
            aria-label="Leave game"
            title="Leave game"
          >
            <LogOut className="size-4" />
          </button>
        )}
      </header>

      {view.phase === 'lobby' && (
        <Center>
          <div className="grid size-20 animate-pop place-items-center rounded-full bg-white text-violet-700">
            <Check className="size-12" strokeWidth={3} />
          </div>
          <h1 className="mt-6 text-4xl font-black">You’re in!</h1>
          <p className="mt-2 text-lg text-violet-100">See your nickname on screen?</p>
          <p className="mt-8 animate-pulse-soft rounded-2xl bg-white/10 px-6 py-3 text-2xl font-black ring-1 ring-white/20">
            {view.me.nickname}
          </p>
          <p className="mt-8 text-sm text-violet-200">Waiting for the host to start “{view.quizTitle}”…</p>
        </Center>
      )}

      {view.phase === 'countdown' && (
        <Center className="gap-6">
          <p className="text-lg font-bold tracking-widest text-violet-200 uppercase">
            Question {view.questionIndex + 1} of {view.totalQuestions}
          </p>
          <CountdownRing remainingMs={remaining} totalMs={COUNTDOWN_MS} size={130} />
          <p className="text-3xl font-black">Get ready!</p>
        </Center>
      )}

      {view.phase === 'question' && view.question && (
        <AnswerScreen view={view} remaining={remaining} selected={selected} onAnswer={answer} />
      )}
      {view.phase === 'reveal' && <ResultScreen view={view} />}
      {view.phase === 'leaderboard' && <StandingsScreen view={view} />}
      {view.phase === 'finished' && <StandingsScreen view={view} final />}
    </>,
    tone,
  );
}
