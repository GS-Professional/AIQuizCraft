import type { GameReport } from '@quizcraft/shared';
import { AlertTriangle, Download, Target, Timer, Trophy, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { downloadText, formatNumber, percent, reportToCsv, seconds, slugify } from '../lib/format';
import { OPTION_STYLES, Shape } from './game';
import { Button, Card, cx } from './ui';

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <div className="grid size-10 place-items-center rounded-xl bg-violet-100 text-violet-600">{icon}</div>
      <div>
        <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</div>
        <div className="text-xl font-extrabold text-slate-900">{value}</div>
      </div>
    </Card>
  );
}

const accuracyTone = (a: number) => (a >= 0.7 ? 'bg-emerald-500' : a >= 0.4 ? 'bg-amber-500' : 'bg-rose-500');

/** Post-game analytics for educators: what the class knows and what needs re-teaching. */
export function ReportView({ report }: { report: GameReport }) {
  const avgAccuracy = report.questions.length
    ? report.questions.reduce((s, q) => s + q.accuracy, 0) / report.questions.length
    : 0;
  const answered = report.questions.filter((q) => q.answeredCount > 0);
  const avgResponse = answered.length ? answered.reduce((s, q) => s + q.avgResponseMs, 0) / answered.length : 0;
  const needsReview = [...report.questions]
    .filter((q) => q.accuracy < 0.5)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 3);

  return (
    <div className="space-y-6 text-slate-900">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={<Users className="size-5" />} label="Players" value={formatNumber(report.playerCount)} />
        <Stat icon={<Target className="size-5" />} label="Avg accuracy" value={percent(avgAccuracy)} />
        <Stat icon={<Timer className="size-5" />} label="Avg response" value={seconds(avgResponse)} />
        <Stat icon={<Trophy className="size-5" />} label="Winner" value={report.leaderboard[0]?.nickname ?? '—'} />
      </div>

      {needsReview.length > 0 && (
        <Card className="border-l-4 border-amber-400 p-5">
          <h3 className="flex items-center gap-2 font-bold">
            <AlertTriangle className="size-5 text-amber-500" /> Topics to revisit
          </h3>
          <p className="mt-1 text-sm text-slate-500">Less than half of the class got these right.</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {needsReview.map((q) => (
              <li key={q.index} className="flex gap-2">
                <span className="font-bold text-rose-600 tabular-nums">{percent(q.accuracy)}</span>
                <span className="text-slate-700">
                  Q{q.index + 1}. {q.text} <span className="text-slate-400">→ {q.options[q.correctIndex]}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-3">
          <h3 className="mb-4 font-bold">Question breakdown</h3>
          <div className="space-y-5">
            {report.questions.map((q) => {
              const total = Math.max(1, q.answeredCount);
              return (
                <div key={q.index}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold">
                      <span className="text-slate-400">Q{q.index + 1}.</span> {q.text}
                    </p>
                    <span className="shrink-0 text-sm font-bold tabular-nums">{percent(q.accuracy)}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cx('h-full rounded-full', accuracyTone(q.accuracy))}
                      style={{ width: percent(q.accuracy) }}
                    />
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-4">
                    {q.options.map((o, i) => (
                      <div
                        key={i}
                        className={cx(
                          'flex items-center gap-1.5 rounded-lg px-2 py-1',
                          i === q.correctIndex
                            ? 'bg-emerald-50 font-semibold text-emerald-800 ring-1 ring-emerald-200'
                            : 'bg-slate-50 text-slate-600',
                        )}
                        title={o}
                      >
                        <span className={cx('grid size-4 shrink-0 place-items-center rounded', OPTION_STYLES[i]?.bg)}>
                          <Shape index={i} className="size-2.5" />
                        </span>
                        <span className="truncate">{o}</span>
                        <span className="ml-auto tabular-nums">
                          {Math.round(((q.distribution[i] ?? 0) / total) * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {report.questions.length === 0 && <p className="text-sm text-slate-500">No questions were played.</p>}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-bold">Final standings</h3>
            <Button
              size="sm"
              variant="secondary"
              icon={<Download className="size-4" />}
              onClick={() => downloadText(`${slugify(report.quizTitle)}-results.csv`, reportToCsv(report))}
            >
              CSV
            </Button>
          </div>
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white text-left text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Player</th>
                  <th className="py-2 pr-2 text-right">Correct</th>
                  <th className="py-2 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.leaderboard.map((p) => (
                  <tr key={p.nickname}>
                    <td className="py-2 pr-2 font-bold text-slate-400">{p.rank}</td>
                    <td className="max-w-32 truncate py-2 pr-2 font-semibold">{p.nickname}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">
                      {p.correctCount}/{report.questionsPlayed}
                    </td>
                    <td className="py-2 text-right font-bold tabular-nums">{formatNumber(p.score)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {report.leaderboard.length === 0 && <p className="py-4 text-sm text-slate-500">No players.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
