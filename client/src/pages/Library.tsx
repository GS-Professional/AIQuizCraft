import type { QuizSummary } from '@quizcraft/shared';
import { Clock, Library, Pencil, Play, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { Badge, Button, Card, EmptyState, PageLoader } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { formatDate } from '../lib/format';
import { storage } from '../lib/storage';

export default function LibraryPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [quizzes, setQuizzes] = useState<QuizSummary[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api
      .listQuizzes()
      .then(setQuizzes)
      .catch((err) => {
        toast(err instanceof ApiError ? err.message : 'Could not load quizzes', 'error');
        setQuizzes([]);
      });
  }, [toast]);

  const host = async (id: string) => {
    setBusy(id);
    try {
      const { pin, hostKey } = await api.createGame(id);
      storage.setHostKey(pin, hostKey);
      navigate(`/host/${pin}`);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not start game', 'error');
      setBusy(null);
    }
  };

  const remove = async (q: QuizSummary) => {
    if (!confirm(`Delete “${q.title}”? This cannot be undone.`)) return;
    try {
      await api.deleteQuiz(q.id);
      setQuizzes((list) => list?.filter((x) => x.id !== q.id) ?? null);
      toast('Quiz deleted', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not delete', 'error');
    }
  };

  const createBlank = async () => {
    try {
      const quiz = await api.createQuiz({
        title: 'Untitled quiz',
        topic: '',
        description: '',
        difficulty: 'medium',
        questions: [
          {
            id: Math.random().toString(36).slice(2, 10),
            type: 'mcq',
            text: 'Your first question?',
            options: ['Option 1', 'Option 2', 'Option 3', 'Option 4'],
            correctIndex: 0,
            explanation: '',
            timeLimitSec: 20,
          },
        ],
      });
      navigate(`/quizzes/${quiz.id}`);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not create quiz', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Quiz library</h1>
          <p className="mt-1 text-slate-600">Review, edit and host your saved quizzes.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={createBlank} icon={<Plus className="size-4" />}>
            Blank quiz
          </Button>
          <Button onClick={() => navigate('/create')} icon={<Sparkles className="size-4" />}>
            Generate with AI
          </Button>
        </div>
      </div>

      {quizzes === null ? (
        <PageLoader />
      ) : quizzes.length === 0 ? (
        <EmptyState
          icon={<Library className="size-6" />}
          title="No quizzes yet"
          action={
            <Button onClick={() => navigate('/create')} icon={<Sparkles className="size-4" />}>
              Create your first quiz
            </Button>
          }
        >
          Generate a quiz from any topic in seconds, then host it live for your class.
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((q) => (
            <Card key={q.id} className="flex flex-col p-5 transition hover:shadow-md">
              <div className="flex items-center gap-1.5">
                {q.source === 'ai' && (
                  <Badge tone="violet">
                    <Sparkles className="size-3" /> AI
                  </Badge>
                )}
                {q.source === 'demo' && <Badge tone="amber">Demo</Badge>}
                {q.source === 'manual' && <Badge>Manual</Badge>}
                <Badge tone="blue" className="capitalize">
                  {q.difficulty}
                </Badge>
              </div>
              <Link to={`/quizzes/${q.id}`} className="mt-3 line-clamp-2 text-lg font-bold hover:text-violet-700">
                {q.title}
              </Link>
              {q.topic && <p className="mt-1 line-clamp-1 text-sm text-slate-500">{q.topic}</p>}
              <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="size-3.5" /> {q.questionCount} questions · {formatDate(q.updatedAt)}
              </p>
              <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
                <Button
                  size="sm"
                  onClick={() => host(q.id)}
                  loading={busy === q.id}
                  icon={<Play className="size-3.5" />}
                >
                  Host live
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate(`/quizzes/${q.id}`)}
                  icon={<Pencil className="size-3.5" />}
                >
                  Edit
                </Button>
                <button
                  onClick={() => remove(q)}
                  className="ml-auto rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Delete quiz"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
