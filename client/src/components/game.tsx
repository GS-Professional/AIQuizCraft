import type { LeaderboardEntry } from '@quizcraft/shared';
import { ArrowDown, ArrowUp, Check, Flame, Minus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatNumber } from '../lib/format';
import { cx } from './ui';

/** Kahoot-style colour + shape per option, so colour-blind players can use shapes. */
export const OPTION_STYLES = [
  { bg: 'bg-rose-500', hover: 'hover:bg-rose-600', ring: 'ring-rose-300', bar: 'bg-rose-500', shape: 'triangle' },
  { bg: 'bg-sky-500', hover: 'hover:bg-sky-600', ring: 'ring-sky-300', bar: 'bg-sky-500', shape: 'diamond' },
  { bg: 'bg-amber-500', hover: 'hover:bg-amber-600', ring: 'ring-amber-300', bar: 'bg-amber-500', shape: 'circle' },
  {
    bg: 'bg-emerald-500',
    hover: 'hover:bg-emerald-600',
    ring: 'ring-emerald-300',
    bar: 'bg-emerald-500',
    shape: 'square',
  },
] as const;

export function Shape({ index, className }: { index: number; className?: string }) {
  const shape = OPTION_STYLES[index]?.shape ?? 'circle';
  return (
    <svg viewBox="0 0 24 24" className={cx('fill-white', className)} aria-hidden>
      {shape === 'triangle' && <path d="M12 3 22 20H2z" />}
      {shape === 'diamond' && <path d="M12 2 22 12 12 22 2 12z" />}
      {shape === 'circle' && <circle cx="12" cy="12" r="10" />}
      {shape === 'square' && <rect x="3" y="3" width="18" height="18" rx="2" />}
    </svg>
  );
}

interface OptionTileProps {
  index: number;
  text?: string;
  onClick?: () => void;
  disabled?: boolean;
  state?: 'default' | 'selected' | 'dimmed' | 'correct' | 'wrong';
  size?: 'md' | 'lg';
  children?: ReactNode;
  className?: string;
}

export function OptionTile({
  index,
  text,
  onClick,
  disabled,
  state = 'default',
  size = 'md',
  children,
  className,
}: OptionTileProps) {
  const style = OPTION_STYLES[index] ?? OPTION_STYLES[0];
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      className={cx(
        'relative flex w-full items-center gap-4 rounded-2xl px-5 text-left font-bold text-white shadow-lg shadow-black/20 transition-all',
        style.bg,
        onClick && !disabled && cx(style.hover, 'active:scale-[0.97]'),
        size === 'lg' ? 'min-h-24 py-5 text-xl sm:text-2xl' : 'min-h-16 py-4 text-lg',
        state === 'selected' && cx('ring-4 ring-white scale-[1.02]'),
        state === 'dimmed' && 'opacity-30',
        state === 'wrong' && 'opacity-40',
        state === 'correct' && 'ring-4 ring-white',
        className,
      )}
    >
      <Shape index={index} className={size === 'lg' ? 'size-9 shrink-0' : 'size-7 shrink-0'} />
      {text && <span className="flex-1 break-words">{text}</span>}
      {children}
      {state === 'correct' && <Check className="size-8 shrink-0 rounded-full bg-white/25 p-1" strokeWidth={3} />}
      {state === 'wrong' && <X className="size-7 shrink-0" strokeWidth={3} />}
    </Tag>
  );
}

/** Circular countdown that drains as time runs out. */
export function CountdownRing({
  remainingMs,
  totalMs,
  size = 96,
}: {
  remainingMs: number;
  totalMs: number;
  size?: number;
}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const progress = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const secs = Math.ceil(remainingMs / 1000);
  const urgent = totalMs > 5000 && secs <= 5 && remainingMs > 0;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={r} className="fill-white/10 stroke-white/15" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className={cx(
            'transition-[stroke-dashoffset] duration-100 ease-linear',
            urgent ? 'stroke-rose-400' : 'stroke-white',
          )}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
        />
      </svg>
      <span
        className={cx('relative font-black tabular-nums text-white', urgent && 'animate-pulse')}
        style={{ fontSize: size * 0.36 }}
      >
        {secs}
      </span>
    </div>
  );
}

function RankChange({ entry }: { entry: LeaderboardEntry }) {
  if (entry.prevRank === 0) return <span className="text-xs font-bold text-sky-300">NEW</span>;
  const diff = entry.prevRank - entry.rank;
  if (diff > 0)
    return (
      <span className="flex items-center text-xs font-bold text-emerald-300">
        <ArrowUp className="size-3.5" />
        {diff}
      </span>
    );
  if (diff < 0)
    return (
      <span className="flex items-center text-xs font-bold text-rose-300">
        <ArrowDown className="size-3.5" />
        {-diff}
      </span>
    );
  return <Minus className="size-3.5 text-white/40" />;
}

export function Leaderboard({
  entries,
  highlightId,
  compact = false,
  showMovement = true,
}: {
  entries: LeaderboardEntry[];
  highlightId?: string;
  compact?: boolean;
  /** Rank arrows are meaningless after the first question, so the host hides them then. */
  showMovement?: boolean;
}) {
  return (
    <ol className="space-y-2">
      {entries.map((e, i) => (
        <li
          key={e.id}
          style={{ animationDelay: `${i * 60}ms` }}
          className={cx(
            'flex animate-fade-up items-center gap-3 rounded-xl px-4',
            compact ? 'py-2' : 'py-3',
            e.id === highlightId ? 'bg-white text-violet-900 shadow-lg' : 'bg-white/10 text-white ring-1 ring-white/10',
          )}
        >
          <span
            className={cx(
              'grid size-8 shrink-0 place-items-center rounded-lg text-sm font-black',
              e.rank === 1
                ? 'bg-amber-400 text-amber-950'
                : e.rank === 2
                  ? 'bg-slate-200 text-slate-800'
                  : e.rank === 3
                    ? 'bg-orange-300 text-orange-950'
                    : e.id === highlightId
                      ? 'bg-violet-100 text-violet-900'
                      : 'bg-white/15',
            )}
          >
            {e.rank}
          </span>
          <span className={cx('flex-1 truncate font-bold', compact ? 'text-base' : 'text-lg')}>{e.nickname}</span>
          {e.streak >= 2 && (
            <span className="flex items-center gap-0.5 text-sm font-bold text-orange-400">
              <Flame className="size-4" />
              {e.streak}
            </span>
          )}
          {!compact && e.lastPoints > 0 && (
            <span className="text-sm font-semibold text-emerald-300">+{formatNumber(e.lastPoints)}</span>
          )}
          <span className="w-20 text-right font-black tabular-nums">{formatNumber(e.score)}</span>
          {!compact && <span className="w-8">{showMovement && <RankChange entry={e} />}</span>}
        </li>
      ))}
    </ol>
  );
}

export function Podium({ entries }: { entries: Array<{ nickname: string; score: number; rank: number }> }) {
  const order = [entries[1], entries[0], entries[2]];
  const heights = ['h-28', 'h-40', 'h-20'];
  const colors = ['bg-slate-200 text-slate-800', 'bg-amber-400 text-amber-950', 'bg-orange-300 text-orange-950'];
  const medals = ['🥈', '🥇', '🥉'];
  return (
    <div className="mx-auto flex max-w-2xl items-end justify-center gap-3 sm:gap-5">
      {order.map((e, i) =>
        e ? (
          <div
            key={e.nickname}
            className="flex w-1/3 max-w-48 animate-fade-up flex-col items-center"
            style={{ animationDelay: `${[400, 900, 0][i]}ms` }}
          >
            <span className="text-4xl">{medals[i]}</span>
            <span className="mt-1 max-w-full truncate text-lg font-extrabold text-white sm:text-xl">{e.nickname}</span>
            <span className="mb-2 text-sm font-semibold text-white/70 tabular-nums">{formatNumber(e.score)} pts</span>
            <div
              className={cx(
                'grid w-full place-items-center rounded-t-2xl text-4xl font-black shadow-xl',
                heights[i],
                colors[i],
              )}
            >
              {e.rank}
            </div>
          </div>
        ) : (
          <div key={i} className="w-1/3 max-w-48" />
        ),
      )}
    </div>
  );
}
