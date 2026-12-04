import { LIMITS, QuizInputSchema, type Question, type Quiz, type QuizInput } from '@quizcraft/shared';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Info,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { OPTION_STYLES, Shape } from '../components/game';
import { useToast } from '../components/Toast';
import { Badge, Button, Card, cx, EmptyState, inputClass, PageLoader } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { storage } from '../lib/storage';

const TIMERS = [5, 10, 15, 20, 30, 45, 60, 90, 120];
const uid = () => Math.random().toString(36).slice(2, 10);

const blankQuestion = (timeLimitSec = 20): Question => ({
  id: uid(),
  type: 'mcq',
  text: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  explanation: '',
  timeLimitSec,
});

const toInput = (q: Quiz): QuizInput => ({
  title: q.title,
  topic: q.topic,
  description: q.description,
  difficulty: q.difficulty,
  questions: q.questions,
});

function QuestionEditor({
  q,
  index,
  total,
  error,
  onChange,
  onMove,
  onDuplicate,
  onDelete,
}: {
  q: Question;
  index: number;
  total: number;
  error?: string;
  onChange: (q: Question) => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const setType = (type: Question['type']) => {
    if (type === q.type) return;
    onChange(
      type === 'true_false'
        ? { ...q, type, options: ['True', 'False'], correctIndex: Math.min(q.correctIndex, 1) }
        : { ...q, type, options: ['', '', '', ''], correctIndex: 0 },
    );
  };
  const setOption = (i: number, value: string) =>
    onChange({ ...q, options: q.options.map((o, j) => (j === i ? value : o)) });
  const removeOption = (i: number) =>
    onChange({
      ...q,
      options: q.options.filter((_, j) => j !== i),
      correctIndex: q.correctIndex === i ? 0 : q.correctIndex > i ? q.correctIndex - 1 : q.correctIndex,
    });

  return (
    <Card className={cx('overflow-hidden', error && 'ring-2 ring-rose-300')}>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
        <span className="grid size-7 place-items-center rounded-lg bg-violet-600 text-sm font-bold text-white">
          {index + 1}
        </span>
        <select
          value={q.type}
          onChange={(e) => setType(e.target.value as Question['type'])}
          className="rounded-lg border-0 bg-white py-1 pr-7 pl-2 text-xs font-semibold ring-1 ring-slate-200"
          aria-label="Question type"
        >
          <option value="mcq">Multiple choice</option>
          <option value="true_false">True / False</option>
        </select>
        <select
          value={q.timeLimitSec}
          onChange={(e) => onChange({ ...q, timeLimitSec: Number(e.target.value) })}
          className="rounded-lg border-0 bg-white py-1 pr-7 pl-2 text-xs font-semibold ring-1 ring-slate-200"
          aria-label="Time limit"
        >
          {TIMERS.map((t) => (
            <option key={t} value={t}>
              {t}s
            </option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-0.5">
          <IconBtn label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
            <ArrowUp className="size-4" />
          </IconBtn>
          <IconBtn label="Move down" disabled={index === total - 1} onClick={() => onMove(1)}>
            <ArrowDown className="size-4" />
          </IconBtn>
          <IconBtn label="Duplicate" onClick={onDuplicate}>
            <Copy className="size-4" />
          </IconBtn>
          <IconBtn label="Delete" disabled={total === 1} onClick={onDelete} danger>
            <Trash2 className="size-4" />
          </IconBtn>
        </div>
      </div>

      <div className="space-y-4 p-4">
        <textarea
          value={q.text}
          maxLength={LIMITS.questionMax}
          onChange={(e) => onChange({ ...q, text: e.target.value })}
          placeholder="Type your question…"
          rows={2}
          className={cx(inputClass, 'resize-none text-base font-semibold')}
          aria-label={`Question ${index + 1} text`}
        />

        <div className="grid gap-2 sm:grid-cols-2">
          {q.options.map((opt, i) => {
            const correct = q.correctIndex === i;
            return (
              <div
                key={i}
                className={cx(
                  'flex items-center gap-2 rounded-xl p-1.5 pr-2 ring-1 transition',
                  correct ? 'bg-emerald-50 ring-emerald-300' : 'bg-white ring-slate-200',
                )}
              >
                <span className={cx('grid size-8 shrink-0 place-items-center rounded-lg', OPTION_STYLES[i]?.bg)}>
                  <Shape index={i} className="size-4" />
                </span>
                <input
                  value={opt}
                  maxLength={LIMITS.optionMax}
                  readOnly={q.type === 'true_false'}
                  onChange={(e) => setOption(i, e.target.value)}
                  placeholder={`Option ${i + 1}`}
                  className="min-w-0 flex-1 border-0 bg-transparent px-1 py-1.5 text-sm focus:outline-none"
                  aria-label={`Option ${i + 1}`}
                />
                {q.type === 'mcq' && q.options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeOption(i)}
                    className="text-slate-300 hover:text-rose-500"
                    aria-label="Remove option"
                  >
                    <X className="size-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChange({ ...q, correctIndex: i })}
                  aria-label={correct ? 'Correct answer' : 'Mark as correct'}
                  title={correct ? 'Correct answer' : 'Mark as correct'}
                  className={cx(
                    'grid size-7 shrink-0 place-items-center rounded-full ring-2 transition',
                    correct
                      ? 'bg-emerald-500 text-white ring-emerald-500'
                      : 'text-transparent ring-slate-300 hover:text-slate-300',
                  )}
                >
                  <Check className="size-4" strokeWidth={3} />
                </button>
              </div>
            );
          })}
          {q.type === 'mcq' && q.options.length < 4 && (
            <button
              type="button"
              onClick={() => onChange({ ...q, options: [...q.options, ''] })}
              className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-200 py-2.5 text-sm font-semibold text-slate-500 hover:border-violet-300 hover:text-violet-600"
            >
              <Plus className="size-4" /> Add option
            </button>
          )}
        </div>

        <input
          value={q.explanation}
          maxLength={LIMITS.explanationMax}
          onChange={(e) => onChange({ ...q, explanation: e.target.value })}
          placeholder="Explanation shown after the answer is revealed (optional)"
          className={cx(inputClass, 'text-xs')}
          aria-label="Explanation"
        />
        {error && (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
            <AlertTriangle className="size-3.5" /> {error}
          </p>
        )}
      </div>
    </Card>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  disabled,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={cx(
        'grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-white disabled:opacity-30',
        danger ? 'hover:text-rose-600' : 'hover:text-slate-900',
      )}
    >
      {children}
    </button>
  );
}

export default function EditorPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const warnings = (location.state as { warnings?: string[] } | null)?.warnings ?? [];

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [draft, setDraft] = useState<QuizInput | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    api
      .getQuiz(id)
      .then((q) => {
        setQuiz(q);
        setDraft(toInput(q));
      })
      .catch(() => setNotFound(true));
  }, [id]);

  const dirty = useMemo(
    () => !!quiz && !!draft && JSON.stringify(toInput(quiz)) !== JSON.stringify(draft),
    [quiz, draft],
  );

  // Warn before losing unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const validation = useMemo(() => (draft ? QuizInputSchema.safeParse(draft) : null), [draft]);
  const errors = useMemo(() => {
    const map: { title?: string; questions: Record<number, string> } = { questions: {} };
    if (validation && !validation.success) {
      for (const issue of validation.error.issues) {
        if (issue.path[0] === 'questions' && typeof issue.path[1] === 'number')
          map.questions[issue.path[1]] ??= issue.message;
        else if (issue.path[0] === 'title') map.title ??= issue.message;
      }
    }
    return map;
  }, [validation]);

  if (notFound)
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <EmptyState
          icon={<AlertTriangle />}
          title="Quiz not found"
          action={
            <Link to="/quizzes" className="font-semibold text-violet-600">
              Back to library
            </Link>
          }
        >
          It may have been deleted, or the server was restarted while using in-memory storage.
        </EmptyState>
      </div>
    );
  if (!quiz || !draft) return <PageLoader />;

  const update = (patch: Partial<QuizInput>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const setQuestions = (fn: (qs: Question[]) => Question[]) =>
    setDraft((d) => (d ? { ...d, questions: fn(d.questions) } : d));

  const save = async (): Promise<boolean> => {
    setShowErrors(true);
    if (!validation?.success) {
      toast('Please fix the highlighted issues first', 'error');
      return false;
    }
    setSaving(true);
    try {
      const saved = await api.updateQuiz(id, validation.data);
      setQuiz(saved);
      setDraft(toInput(saved));
      return true;
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not save', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const hostLive = async () => {
    if (dirty && !(await save())) return;
    setLaunching(true);
    try {
      const { pin, hostKey } = await api.createGame(id);
      storage.setHostKey(pin, hostKey);
      navigate(`/host/${pin}`);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not start the game', 'error');
      setLaunching(false);
    }
  };

  const setAllTimers = (t: number) => setQuestions((qs) => qs.map((q) => ({ ...q, timeLimitSec: t })));
  const totalSec = draft.questions.reduce((s, q) => s + q.timeLimitSec, 0);

  return (
    <div className="mx-auto max-w-4xl px-4 pt-8 pb-32 sm:px-6">
      <div className="mb-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {quiz.source === 'ai' && (
            <Badge tone="violet">
              <Sparkles className="size-3" /> AI generated · {quiz.model?.split(':')[1]}
            </Badge>
          )}
          {quiz.source === 'demo' && <Badge tone="amber">Demo question bank</Badge>}
          {quiz.source === 'manual' && <Badge>Manual</Badge>}
          <Badge tone="blue" className="capitalize">
            {draft.difficulty}
          </Badge>
          <span className="text-slate-500">
            {draft.questions.length} questions · ~{Math.ceil((totalSec + draft.questions.length * 8) / 60)} min to play
          </span>
        </div>
        <input
          value={draft.title}
          maxLength={LIMITS.titleMax}
          onChange={(e) => update({ title: e.target.value })}
          className={cx(
            'w-full rounded-xl border-0 bg-transparent px-2 py-1 -mx-2 text-3xl font-black tracking-tight focus:bg-white focus:ring-2 focus:ring-violet-500 focus:outline-none',
            showErrors && errors.title && 'ring-2 ring-rose-300',
          )}
          aria-label="Quiz title"
          placeholder="Quiz title"
        />
        {quiz.topic && <p className="text-sm text-slate-500">Topic: {quiz.topic}</p>}
      </div>

      {warnings.length > 0 && (
        <div className="mb-6 space-y-1 rounded-xl bg-sky-50 p-4 text-sm text-sky-900 ring-1 ring-sky-200">
          {warnings.map((w) => (
            <p key={w} className="flex gap-2">
              <Info className="mt-0.5 size-4 shrink-0" /> {w}
            </p>
          ))}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200">
        <p className="text-sm text-slate-600">
          <b>Review before you play.</b> AI can make mistakes — check each answer key (green tick).
        </p>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          Set all timers
          <select
            onChange={(e) => e.target.value && setAllTimers(Number(e.target.value))}
            value=""
            className="rounded-lg border-0 py-1 pr-7 pl-2 text-sm ring-1 ring-slate-300"
          >
            <option value="">—</option>
            {TIMERS.map((t) => (
              <option key={t} value={t}>
                {t}s
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="space-y-4">
        {draft.questions.map((q, i) => (
          <QuestionEditor
            key={q.id}
            q={q}
            index={i}
            total={draft.questions.length}
            error={showErrors ? errors.questions[i] : undefined}
            onChange={(nq) => setQuestions((qs) => qs.map((x, j) => (j === i ? nq : x)))}
            onMove={(dir) =>
              setQuestions((qs) => {
                const next = [...qs];
                const [item] = next.splice(i, 1);
                next.splice(i + dir, 0, item!);
                return next;
              })
            }
            onDuplicate={() => setQuestions((qs) => [...qs.slice(0, i + 1), { ...q, id: uid() }, ...qs.slice(i + 1)])}
            onDelete={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
          />
        ))}
      </div>

      {draft.questions.length < LIMITS.maxQuestionsQuiz && (
        <button
          type="button"
          onClick={() => setQuestions((qs) => [...qs, blankQuestion(qs.at(-1)?.timeLimitSec)])}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-5 font-semibold text-slate-500 transition hover:border-violet-400 hover:bg-violet-50/50 hover:text-violet-700"
        >
          <Plus className="size-5" /> Add question
        </button>
      )}

      {/* Sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <span className="text-sm text-slate-500">
            {saving ? (
              'Saving…'
            ) : dirty ? (
              <span className="font-semibold text-amber-600">Unsaved changes</span>
            ) : (
              'All changes saved'
            )}
          </span>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() => void save().then((ok) => ok && toast('Quiz saved', 'success'))}
              disabled={!dirty}
              loading={saving}
              icon={<Save className="size-4" />}
            >
              Save
            </Button>
            <Button onClick={hostLive} loading={launching} icon={<Play className="size-4" />}>
              Host live
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
