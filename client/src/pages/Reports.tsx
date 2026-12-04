import type { GameReport, ReportSummary } from '@quizcraft/shared';
import { ArrowLeft, BarChart3, ChevronRight, Trophy, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ReportView } from '../components/ReportView';
import { Card, EmptyState, PageLoader } from '../components/ui';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';

export function ReportsPage() {
  const [reports, setReports] = useState<ReportSummary[] | null>(null);
  useEffect(() => {
    api
      .listReports()
      .then(setReports)
      .catch(() => setReports([]));
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-black tracking-tight">Game reports</h1>
      <p className="mt-1 mb-8 text-slate-600">Results and analytics from every game you’ve hosted.</p>
      {reports === null ? (
        <PageLoader />
      ) : reports.length === 0 ? (
        <EmptyState icon={<BarChart3 className="size-6" />} title="No games played yet">
          When a live game finishes, its results and per-question analytics will appear here.
        </EmptyState>
      ) : (
        <Card className="divide-y divide-slate-100">
          {reports.map((r) => (
            <Link
              key={r.id}
              to={`/reports/${r.id}`}
              className="flex items-center gap-4 p-4 transition hover:bg-slate-50"
            >
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-600">
                <BarChart3 className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{r.quizTitle}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                  <span>{formatDate(r.endedAt)}</span>
                  <span className="flex items-center gap-1">
                    <Users className="size-3.5" /> {r.playerCount}
                  </span>
                  <span>{r.questionsPlayed} questions</span>
                  {r.winner && (
                    <span className="flex items-center gap-1 text-amber-600">
                      <Trophy className="size-3.5" /> {r.winner}
                    </span>
                  )}
                </p>
              </div>
              <ChevronRight className="size-5 text-slate-400" />
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}

export function ReportDetailPage() {
  const { id = '' } = useParams();
  const [report, setReport] = useState<GameReport | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    api
      .getReport(id)
      .then(setReport)
      .catch(() => setMissing(true));
  }, [id]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link
        to="/reports"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-violet-600 hover:underline"
      >
        <ArrowLeft className="size-4" /> All reports
      </Link>
      {missing ? (
        <EmptyState icon={<BarChart3 className="size-6" />} title="Report not found" />
      ) : !report ? (
        <PageLoader />
      ) : (
        <>
          <h1 className="text-3xl font-black tracking-tight">{report.quizTitle}</h1>
          <p className="mt-1 mb-8 text-slate-600">
            Played {formatDate(report.endedAt)} · {report.questionsPlayed} of {report.totalQuestions} questions
          </p>
          <ReportView report={report} />
        </>
      )}
    </div>
  );
}
