import type { GameReport } from '@quizcraft/shared';

export const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const formatNumber = (n: number) => n.toLocaleString();

export const percent = (x: number) => `${Math.round(x * 100)}%`;

export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csvRow = (cells: Array<string | number>) => cells.map(csvCell).join(',');

/** Spreadsheet-friendly export: final standings + per-question analytics. */
export function reportToCsv(report: GameReport): string {
  const lines = [
    csvRow(['Quiz', report.quizTitle]),
    csvRow(['Played', formatDate(report.endedAt)]),
    csvRow(['Players', report.playerCount]),
    '',
    csvRow(['Rank', 'Nickname', 'Score', 'Correct answers', 'Accuracy']),
    ...report.leaderboard.map((p) =>
      csvRow([
        p.rank,
        p.nickname,
        p.score,
        p.correctCount,
        percent(p.correctCount / Math.max(report.questionsPlayed, 1)),
      ]),
    ),
    '',
    csvRow(['#', 'Question', 'Correct answer', 'Answered', 'Correct', 'Accuracy', 'Avg response (s)']),
    ...report.questions.map((q) =>
      csvRow([
        q.index + 1,
        q.text,
        q.options[q.correctIndex] ?? '',
        q.answeredCount,
        q.correctCount,
        percent(q.accuracy),
        (q.avgResponseMs / 1000).toFixed(1),
      ]),
    ),
  ];
  return lines.join('\n');
}

export function downloadText(filename: string, content: string, type = 'text/csv;charset=utf-8') {
  const blob = new Blob(['\ufeff', content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 50) || 'quiz';
