import {
  GenerateQuizRequestSchema,
  LIMITS,
  type Difficulty,
  type GenerateQuizRequestInput,
  type QuestionType,
} from '@quizcraft/shared';
import { ChevronDown, FileText, Info, Sparkles, Wand2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { Badge, Button, Card, cx, Field, inputClass } from '../components/ui';
import { useAIStatus } from '../hooks/useAIStatus';
import { api, ApiError } from '../lib/api';

const EXAMPLES = [
  'Pointers in C++',
  'Photosynthesis for class 8',
  'React hooks',
  'Indian freedom struggle',
  'Operating system scheduling',
  'Python data structures',
];

const DIFFICULTIES: Array<{ value: Difficulty; label: string }> = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
  { value: 'mixed', label: 'Mixed' },
];

const LANGUAGES = [
  'English',
  'Hindi',
  'Kannada',
  'Tamil',
  'Telugu',
  'Marathi',
  'Bengali',
  'Spanish',
  'French',
  'German',
];
const TIMERS = [10, 15, 20, 30, 45, 60];

const LOADING_STEPS = [
  'Understanding your topic…',
  'Drafting questions…',
  'Writing plausible distractors…',
  'Validating answer keys…',
  'Shuffling options to remove bias…',
  'Almost there…',
];

export default function CreatePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const ai = useAIStatus();

  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('');
  const [numQuestions, setNumQuestions] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [types, setTypes] = useState<QuestionType[]>(['mcq']);
  const [timeLimitSec, setTimeLimitSec] = useState(20);
  const [language, setLanguage] = useState('English');
  const [showSource, setShowSource] = useState(false);
  const [sourceText, setSourceText] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!loading) return;
    setStep(0);
    const id = setInterval(() => setStep((s) => Math.min(s + 1, LOADING_STEPS.length - 1)), 1800);
    return () => clearInterval(id);
  }, [loading]);

  const toggleType = (t: QuestionType) =>
    setTypes((prev) => (prev.includes(t) ? (prev.length > 1 ? prev.filter((x) => x !== t) : prev) : [...prev, t]));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: GenerateQuizRequestInput = {
      topic,
      audience: audience || undefined,
      numQuestions,
      difficulty,
      questionTypes: types,
      timeLimitSec,
      language,
      sourceText: showSource && sourceText.trim() ? sourceText : undefined,
    };
    // Same Zod schema the server uses → instant, consistent feedback.
    const parsed = GenerateQuizRequestSchema.safeParse(body);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const { quiz, warnings } = await api.generateQuiz(body);
      toast(`Generated ${quiz.questions.length} questions`, 'success');
      navigate(`/quizzes/${quiz.id}`, { state: { warnings } });
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Generation failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-3xl font-black tracking-tight">
          <Sparkles className="size-7 text-violet-600" /> Create a quiz with AI
        </h1>
        <p className="mt-2 text-slate-600">
          Describe what you want to test. You’ll be able to review and edit every question before going live.
        </p>
        {ai?.demoMode && (
          <div className="mt-4 flex gap-2.5 rounded-xl bg-amber-50 p-3.5 text-sm text-amber-900 ring-1 ring-amber-200">
            <Info className="mt-0.5 size-4 shrink-0" />
            <p>
              <b>Demo mode:</b> no AI API key is configured on the server, so questions come from a built-in sample bank
              (JavaScript, Python, DSA, CS basics). Add a free{' '}
              <code className="rounded bg-amber-100 px-1">GEMINI_API_KEY</code> to generate quizzes on any topic.
            </p>
          </div>
        )}
        {ai && !ai.demoMode && (
          <Badge tone="violet" className="mt-3">
            Powered by {ai.provider} · {ai.model}
          </Badge>
        )}
      </div>

      <Card className="relative overflow-hidden">
        <form onSubmit={submit} className="space-y-6 p-6 sm:p-8">
          <Field
            label="Topic or prompt"
            htmlFor="topic"
            error={errors.topic}
            hint={`${topic.length}/${LIMITS.topicMax}`}
          >
            <textarea
              id="topic"
              rows={2}
              value={topic}
              maxLength={LIMITS.topicMax}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Pointers and memory management in C++"
              className={cx(inputClass, 'resize-none text-base')}
              autoFocus
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setTopic(ex)}
                  className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-violet-100 hover:text-violet-800"
                >
                  {ex}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Audience" htmlFor="audience" hint="optional" error={errors.audience}>
              <input
                id="audience"
                value={audience}
                maxLength={LIMITS.audienceMax}
                onChange={(e) => setAudience(e.target.value)}
                placeholder="e.g. 2nd-year B.Tech students"
                className={inputClass}
              />
            </Field>
            <Field label="Language" htmlFor="language">
              <select
                id="language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className={inputClass}
              >
                {LANGUAGES.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </Field>
          </div>

          <Field
            label="Number of questions"
            hint={<b className="text-base text-violet-700">{numQuestions}</b>}
            error={errors.numQuestions}
          >
            <input
              type="range"
              min={LIMITS.minQuestions}
              max={LIMITS.maxQuestionsGenerate}
              value={numQuestions}
              onChange={(e) => setNumQuestions(Number(e.target.value))}
              className="w-full"
              aria-label="Number of questions"
            />
          </Field>

          <Field label="Difficulty">
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setDifficulty(d.value)}
                  className={cx(
                    'rounded-lg py-2 text-sm font-semibold transition',
                    difficulty === d.value
                      ? 'bg-white text-violet-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Question types" error={errors.questionTypes}>
              <div className="flex gap-2">
                {(
                  [
                    ['mcq', 'Multiple choice'],
                    ['true_false', 'True / False'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => toggleType(value)}
                    aria-pressed={types.includes(value)}
                    className={cx(
                      'flex-1 rounded-xl px-3 py-2.5 text-sm font-semibold ring-1 transition',
                      types.includes(value)
                        ? 'bg-violet-50 text-violet-700 ring-violet-300'
                        : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Time per question" htmlFor="timer">
              <select
                id="timer"
                value={timeLimitSec}
                onChange={(e) => setTimeLimitSec(Number(e.target.value))}
                className={inputClass}
              >
                {TIMERS.map((t) => (
                  <option key={t} value={t}>
                    {t} seconds
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="rounded-xl ring-1 ring-slate-200">
            <button
              type="button"
              onClick={() => setShowSource((s) => !s)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold"
              aria-expanded={showSource}
            >
              <span className="flex items-center gap-2">
                <FileText className="size-4 text-violet-600" /> Generate from my notes
                <Badge>optional</Badge>
              </span>
              <ChevronDown className={cx('size-4 transition', showSource && 'rotate-180')} />
            </button>
            {showSource && (
              <div className="space-y-1.5 border-t border-slate-200 p-4">
                <textarea
                  rows={7}
                  value={sourceText}
                  maxLength={LIMITS.sourceTextMax}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Paste lecture notes, a textbook section or an article. Questions will be based only on this content."
                  className={cx(inputClass, 'font-mono text-xs')}
                />
                <p className="text-right text-xs text-slate-500">
                  {sourceText.length.toLocaleString()} / {LIMITS.sourceTextMax.toLocaleString()} characters
                </p>
                {errors.sourceText && <p className="text-xs font-medium text-rose-600">{errors.sourceText}</p>}
              </div>
            )}
          </div>

          <Button type="submit" size="xl" className="w-full" loading={loading} icon={<Wand2 className="size-5" />}>
            {loading ? 'Generating…' : `Generate ${numQuestions} questions`}
          </Button>
        </form>

        {loading && (
          <div className="absolute inset-0 grid place-items-center bg-white/85 backdrop-blur-sm">
            <div className="text-center">
              <div className="mx-auto grid size-16 animate-pulse-soft place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-pink-500 text-white shadow-lg">
                <Sparkles className="size-8" />
              </div>
              <p key={step} className="mt-5 animate-fade-up text-lg font-bold text-slate-800">
                {LOADING_STEPS[step]}
              </p>
              <p className="mt-1 text-sm text-slate-500">This usually takes 5–15 seconds.</p>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
