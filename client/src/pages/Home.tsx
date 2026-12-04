import {
  ArrowRight,
  BarChart3,
  Bolt,
  ClipboardCheck,
  Pencil,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wand2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shape } from '../components/game';
import { Button, Card } from '../components/ui';

const features = [
  {
    icon: Wand2,
    title: 'Prompt → quiz in seconds',
    text: 'Describe a topic or paste your notes. The AI drafts questions with plausible distractors and explanations.',
  },
  {
    icon: ShieldCheck,
    title: 'Validated AI output',
    text: 'Every question is schema-validated, de-duplicated and shuffled to remove answer-position bias before it reaches students.',
  },
  {
    icon: Bolt,
    title: 'Real-time for hundreds',
    text: 'WebSocket rooms push state to every phone instantly. Server-side timers keep the game fair.',
  },
  {
    icon: Trophy,
    title: 'Speed + streak scoring',
    text: 'Faster correct answers earn more points, and answer streaks add bonus points to keep everyone engaged.',
  },
  {
    icon: QrCode,
    title: 'Join with a PIN or QR',
    text: 'Students join from any device — no app, no account. Refreshing the page puts them right back in the game.',
  },
  {
    icon: BarChart3,
    title: 'Analytics for teachers',
    text: 'See accuracy per question, the topics to revisit, and export results to CSV for your records.',
  },
];

const steps = [
  { icon: Sparkles, title: 'Prompt', text: '“Pointers in C++ for 2nd-year students, 10 questions, medium”' },
  { icon: Pencil, title: 'Review', text: 'Edit any question, fix the answer key, tweak timers.' },
  { icon: ClipboardCheck, title: 'Play live', text: 'Share the PIN, watch answers stream in, reveal the leaderboard.' },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [pin, setPin] = useState('');

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (/^\d{6}$/.test(pin)) navigate(`/play?pin=${pin}`);
  };

  return (
    <div>
      {/* Hero */}
      <section className="game-bg relative overflow-hidden text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-[1.3fr_1fr] md:py-24">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold ring-1 ring-white/20">
              <Sparkles className="size-3.5 text-pink-300" /> AI-generated · Real-time · Free to host
            </span>
            <h1 className="mt-5 text-4xl leading-tight font-black tracking-tight sm:text-5xl lg:text-6xl">
              Turn any topic into a{' '}
              <span className="bg-gradient-to-r from-pink-300 to-amber-200 bg-clip-text text-transparent">
                live classroom quiz
              </span>{' '}
              in seconds.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-violet-100/90">
              Type a prompt, review the AI-drafted questions, and host a real-time game where hundreds of students
              answer from their phones while a live leaderboard keeps the energy high.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="xl" variant="white" onClick={() => navigate('/create')} icon={<Wand2 className="size-5" />}>
                Create a quiz
              </Button>
              <Link
                to="/quizzes"
                className="inline-flex h-14 items-center gap-2 rounded-2xl px-6 text-lg font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/10"
              >
                My library <ArrowRight className="size-5" />
              </Link>
            </div>
          </div>

          <Card className="animate-fade-up p-6 text-slate-900 shadow-2xl [animation-delay:150ms] sm:p-8">
            <h2 className="text-xl font-extrabold">Joining a game?</h2>
            <p className="mt-1 text-sm text-slate-500">Enter the 6-digit PIN shown on your teacher’s screen.</p>
            <form onSubmit={join} className="mt-5 space-y-3">
              <input
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Game PIN"
                aria-label="Game PIN"
                className="h-14 w-full rounded-xl border-0 bg-slate-100 text-center text-2xl font-black tracking-[0.4em] ring-1 ring-slate-200 placeholder:tracking-normal placeholder:text-slate-400 focus:ring-2 focus:ring-violet-500 focus:outline-none"
              />
              <Button type="submit" size="lg" className="w-full" disabled={pin.length !== 6}>
                Enter
              </Button>
            </form>
            <div className="mt-6 grid grid-cols-4 gap-2" aria-hidden>
              {['bg-rose-500', 'bg-sky-500', 'bg-amber-500', 'bg-emerald-500'].map((bg, i) => (
                <div key={bg} className={`grid h-12 place-items-center rounded-xl ${bg}`}>
                  <Shape index={i} className="size-5" />
                </div>
              ))}
            </div>
          </Card>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-3xl font-black tracking-tight">How it works</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <Card key={title} className="relative p-6">
              <span className="absolute top-5 right-5 text-5xl font-black text-slate-100">{i + 1}</span>
              <div className="grid size-11 place-items-center rounded-xl bg-violet-600 text-white">
                <Icon className="size-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-slate-200/70 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-center text-3xl font-black tracking-tight">Built for real classrooms</h2>
          <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-4">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700">
                  <Icon className="size-5" />
                </div>
                <div>
                  <h3 className="font-bold">{title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-12 flex justify-center">
            <Button size="lg" onClick={() => navigate('/create')} icon={<RefreshCw className="size-4" />}>
              Try it now — no sign-up
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
