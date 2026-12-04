<div align="center">

<img src="client/public/favicon.svg" width="72" alt="QuizCraft AI logo" />

# QuizCraft AI

### Turn any topic into a live, real-time classroom quiz — in seconds.

An educator types a prompt → an LLM drafts the quiz → the educator reviews it → hundreds of students join from their phones with a PIN and compete on a **live leaderboard**.

![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-8-47A248?logo=mongodb&logoColor=white)
![Gemini](https://img.shields.io/badge/LLM-Gemini%20%7C%20OpenAI--compatible-8E75B2?logo=googlegemini&logoColor=white)
![Tests](https://img.shields.io/badge/tests-50%20passing-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)

[Demo](#-demo) · [Features](#-features) · [Architecture](#-architecture) · [Quick start](#-quick-start) · [How it works](#-how-it-works) · [Performance](#-performance) · [API](#-api-reference) · [Deployment](#-deployment)

<br/>

<img src="docs/screenshots/demo.gif" alt="QuizCraft AI walkthrough: generate a quiz with AI, host it live, students answer on phones, live leaderboard and podium" width="900" />

<sub>Real screenshots from a live game: 28 players (1 human + 27 simulated students) on the production build.</sub>

</div>

---

## 📌 Overview

Teachers, trainers and online instructors want quick, engaging knowledge checks, but writing good multiple-choice questions takes time. Tools like Kahoot and Mentimeter make the live part fun, but you still write every question yourself.

**QuizCraft AI does both:**

1. **Generate**: describe a topic (or paste your notes) and get a validated quiz with plausible distractors and explanations.
2. **Review**: edit any question, fix the answer key, reorder, tweak timers.
3. **Play live**: share a 6-digit PIN or QR code; students answer from any device, with speed-based scoring, answer streaks, a live answer distribution and a leaderboard after every question.
4. **Analyse**: per-question accuracy, "topics to revisit" and CSV export after the game.

> **Runs with zero setup.** With no API key the server switches to **demo mode** (a built-in question bank), and with no database it uses **in-memory storage**. Clone, `npm install`, `npm run dev`, and you're playing.

---

## 🎬 Demo

<p align="center">
  <img src="docs/screenshots/hero.png" alt="Host screen on the projector and a student's phone during a live question" width="900" />
</p>

### 1. Create: prompt → AI-generated quiz → review

| Describe the quiz                                                             | Review & edit before going live                                                                          |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/02-create.png" alt="Create a quiz with AI form" /> | <img src="docs/screenshots/03-editor.png" alt="Quiz editor with answer keys, timers and explanations" /> |

### 2. Join: students use a PIN or QR code, with no app or account

| Host lobby (projector)                                                                                         | Student joins                                                                             | Student waiting                                                                       |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/04-host-lobby.png" alt="Host lobby with game PIN, QR code and 28 joined players" /> | <img src="docs/screenshots/05-player-join.png" alt="Phone: enter nickname" width="260" /> | <img src="docs/screenshots/06-player-lobby.png" alt="Phone: you're in" width="260" /> |

### 3. Play: live questions, instant feedback and a leaderboard after every round

| Host: live question & answer counter                                                                                | Student: answer pad                                                                                                |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| <img src="docs/screenshots/08-host-question.png" alt="Host question screen with countdown and 27 of 28 answered" /> | <img src="docs/screenshots/09-player-question.png" alt="Phone answer pad with colour + shape tiles" width="260" /> |

| Host: answer distribution + explanation                                                                              | Student: instant result                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/11-host-reveal.png" alt="Reveal screen with bar chart, correct answer and explanation" /> | <img src="docs/screenshots/10-player-correct.png" alt="Phone: Correct! +743, 8th place, 136 pts behind Kabir" width="260" /> |

| Host: leaderboard with streaks & rank movement                                                                            | Student: personal rank                                                                             |
| ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/12-host-leaderboard.png" alt="Leaderboard with streak flame, points gained and rank arrows" /> | <img src="docs/screenshots/13-player-rank.png" alt="Phone: your position 1st of 28" width="260" /> |

### 4. Results: podium, analytics and saved reports

| Final podium + class stats                                                                                    | Student: final position                                                                                        |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/14-host-podium.png" alt="Final results podium with stats and topics to revisit" /> | <img src="docs/screenshots/15-player-final.png" alt="Phone: final position 1st, 3 of 3 correct" width="260" /> |

| Quiz library                                                     | Game report (120-player load-test game)                                                                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/16-library.png" alt="Quiz library" /> | <img src="docs/screenshots/17-report.png" alt="Report with per-question breakdown and final standings with CSV export" /> |

> Screenshots were taken in **demo mode** (no API key), which is why quizzes show a "Demo" badge. With a `GEMINI_API_KEY` the same flow generates questions on any topic.

---

## ✨ Features

### For educators (hosts)

- 🪄 **Prompt → quiz**: topic, audience, difficulty (easy / medium / hard / mixed), 1–25 questions, MCQ and/or True/False, 10 languages.
- 📄 **Generate from your notes**: paste up to 12k characters of source material, and questions are grounded **only** in that text.
- ✏️ **Full quiz editor**: edit text, options and the correct answer, plus explanations, per-question timers, reorder, duplicate and delete, with live validation.
- 📺 **Projector-friendly host screen**: big PIN and QR code, live lobby, countdown, answer counter, animated answer distribution, leaderboard with rank movement, and a podium with confetti.
- ⌨️ **Presenter shortcuts**: <kbd>Space</kbd> / <kbd>Enter</kbd> / <kbd>→</kbd> advance the game, plus full-screen mode.
- 🚫 **Moderation**: remove (and ban) a player from the lobby.
- 📊 **Reports**: average accuracy, average response time, hardest questions ("topics to revisit"), per-option breakdown, final standings, **CSV export**.

### For students (players)

- 📱 **No app, no account**: join with PIN or QR code, pick a nickname.
- 🎨 **Kahoot-style answer pads**: colour **and** shape per option (colour-blind friendly).
- 🔄 **Seamless reconnection**: refresh the page or lose signal and you're back in the game with the same score.
- 🔥 **Instant feedback**: correct/incorrect, points earned, streak, current rank and "X points behind <name>".

### Engineering highlights

- 🧠 **Robust LLM pipeline**: structured JSON output, schema validation, automatic repair, de-duplication, **answer-position de-biasing**, retry with exponential backoff and "top-up" rounds for rejected questions.
- 🔌 **Provider-agnostic AI**: Google Gemini, any OpenAI-compatible API (OpenAI, Groq, OpenRouter, Ollama…), or the offline demo bank.
- ⏱️ **Server-authoritative game engine**: timers, scoring and answer timing all happen on the server, and clients correct for clock skew.
- 🛡️ **Anti-cheat by design**: the correct answer is never sent to players before the reveal.
- 📡 **Efficient fan-out**: per-role views, scoped broadcasts and throttled host updates.
- 🔒 **Typed end to end**: one shared package with Zod schemas and a typed Socket.IO event contract, used by both client and server.
- ✅ **50 automated tests** (unit + integration with real sockets), a load-test script, CI, Docker.

---

## 🧰 Tech stack

| Layer        | Technology                                                                                                                               |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Socket.IO client, `qrcode.react`, `lucide-react`                              |
| **Backend**  | Node.js 22, Express 5, Socket.IO 4, Zod, Pino logging, Helmet, express-rate-limit                                                        |
| **AI**       | Google Gemini (structured output via `responseSchema`) · OpenAI-compatible Chat Completions (`json_object` mode) · offline demo provider |
| **Database** | MongoDB + Mongoose (optional; falls back to in-memory repositories)                                                                      |
| **Shared**   | `@quizcraft/shared`: Zod schemas, inferred types, typed socket events                                                                    |
| **Testing**  | Vitest, Supertest, socket.io-client (integration), custom load tester                                                                    |
| **DevOps**   | npm workspaces monorepo, multi-stage Dockerfile, Docker Compose (app + Mongo), GitHub Actions CI                                         |

---

## 🏗 Architecture

```mermaid
flowchart LR
  subgraph Clients
    H["🖥️ Host screen<br/>(React)"]
    P["📱 Player phones<br/>(React)"]
  end

  subgraph Server["Node.js server"]
    REST["Express REST API<br/>/api/quizzes · /api/games · /api/reports"]
    WS["Socket.IO gateway<br/>(Zod-validated events)"]
    GM["GameManager<br/>PIN → GameSession"]
    GS["GameSession<br/>state machine · timers · scoring"]
    AI["AI pipeline<br/>prompt → parse → validate → shuffle"]
    REPO["Repositories<br/>(Mongo | Memory)"]
  end

  LLM[("Gemini / OpenAI-compatible LLM")]
  DB[("MongoDB")]

  H -- "HTTP: generate / edit / start game" --> REST
  H <-- "WebSocket: host:* events + host:state" --> WS
  P <-- "WebSocket: player:* events + player:state" --> WS
  REST --> AI --> LLM
  REST --> REPO
  WS --> GM --> GS
  GS -- "finished → report" --> REPO
  REPO --> DB
```

**Key design decisions**

| Decision                                  | Why                                                                                                                                                                  |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Monorepo with a `shared` package**      | One Zod schema validates the generate form on the client _and_ the API on the server, and socket events are typed on both ends, so the two sides can't drift apart.  |
| **`GameSession` is transport-agnostic**   | The state machine is a plain `EventEmitter` with no Socket.IO inside, so it's unit-tested with fake timers in milliseconds. The socket layer only translates events. |
| **Per-role "views" instead of raw state** | `hostView()` and `playerView(id)` decide exactly what each client may see. Players never receive `correctIndex` during a question.                                   |
| **Repository pattern**                    | Mongo in production, in-memory for dev/tests/demos, behind the same interface.                                                                                       |
| **Single deployable**                     | In production Express serves the built React app, so there's one service, one port and no CORS headaches.                                                            |

---

## 🚀 Quick start

### Prerequisites

- **Node.js ≥ 20.19** (22 recommended): `node -v`
- _(optional)_ a free **Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)
- _(optional)_ **MongoDB** (local or a free [Atlas](https://www.mongodb.com/atlas) cluster)

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/quizcraft-ai.git
cd quizcraft-ai
npm install
```

### 2. Configure (optional)

```bash
cp .env.example .env
# then set GEMINI_API_KEY=...   (and MONGODB_URI=... if you want persistence)
```

### 3. Run

```bash
npm run dev
```

- App: **http://localhost:5173** (Vite dev server, which proxies `/api` and `/socket.io` to the backend)
- API: http://localhost:4000/api/health

### 4. Play a game on one computer

1. Open **http://localhost:5173/create**, type a topic, click **Generate**.
2. Review the quiz → **Host live**.
3. Open the join link (or scan the QR code with your phone on the same Wi-Fi via `http://<your-LAN-IP>:5173/play`) in another window and join.
4. Want a crowd? Add bots to your game:
   ```bash
   npm run loadtest -- --pin <PIN> --players 25
   ```

---

## ⚙️ Configuration

All variables are optional. See [`.env.example`](.env.example).

| Variable                                              | Default                    | Description                                                  |
| ----------------------------------------------------- | -------------------------- | ------------------------------------------------------------ |
| `PORT` / `HOST`                                       | `4000` / `0.0.0.0`         | Server bind address                                          |
| `MONGODB_URI`                                         | _(empty)_                  | MongoDB connection string. Empty means in-memory storage.    |
| `AI_PROVIDER`                                         | `auto`                     | `auto` · `gemini` · `openai` · `mock`                        |
| `GEMINI_API_KEY` / `GEMINI_MODEL`                     | — / `gemini-2.5-flash`     | Google Gemini                                                |
| `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL` | — / OpenAI / `gpt-4o-mini` | Any OpenAI-compatible API (Groq, OpenRouter, Ollama…)        |
| `AI_TIMEOUT_MS`                                       | `45000`                    | Per-request LLM timeout                                      |
| `MAX_PLAYERS_PER_GAME`                                | `500`                      | Capacity per game                                            |
| `GENERATE_RATE_LIMIT_PER_MIN`                         | `10`                       | Quiz generations per IP per minute                           |
| `CORS_ORIGIN`                                         | _(empty)_                  | Only needed if the client is hosted on a different origin    |
| `LOG_LEVEL`                                           | `info`                     | Pino log level                                               |
| `VITE_REPO_URL`                                       | —                          | _(client build-time)_ link for the "Source on GitHub" footer |

<details>
<summary><b>Using Groq / OpenRouter / Ollama instead of Gemini</b></summary>

```env
# Groq (fast, generous free tier)
OPENAI_API_KEY=gsk_...
OPENAI_BASE_URL=https://api.groq.com/openai/v1
OPENAI_MODEL=llama-3.3-70b-versatile

# Ollama (fully local, no key)
OPENAI_API_KEY=ollama
OPENAI_BASE_URL=http://localhost:11434/v1
OPENAI_MODEL=llama3.1
```

</details>

---

## 🔍 How it works

### 1. AI quiz generation pipeline

LLM output is treated as **untrusted input**. Nothing reaches a live game without passing validation.

```mermaid
flowchart LR
  A[Generate request<br/>Zod-validated] --> B[Prompt builder<br/>rules · difficulty guide ·<br/>source text in delimiters]
  B --> C[LLM call<br/>structured JSON · timeout]
  C -->|429 / 5xx / bad JSON| R[Retry with<br/>exponential backoff + jitter] --> C
  C --> D[Extract JSON<br/>strip fences / prose]
  D --> E[Normalise each question<br/>labels · T/F canonicalisation ·<br/>answer by index, letter or text]
  E --> F[Validate + de-dupe<br/>shared Zod schema]
  F --> G[Shuffle options<br/>remove position bias]
  G --> H{Enough<br/>questions?}
  H -- no --> B2[Top-up round<br/>"don't repeat these…"] --> C
  H -- yes --> I[(Saved draft → editor)]
```

| Problem with raw LLM output                            | How it's handled (`server/src/ai/parse.ts`)                                                   |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| JSON wrapped in ` ```json ` fences or chatty text      | `extractJson` strips fences and falls back to the outermost `{…}` / `[…]`                     |
| Options prefixed with `A)`, `(b)`, `3.`                | `stripOptionLabel`                                                                            |
| Answer given as index, `"B"`, or the option text       | `resolveCorrectIndex` handles all three; out-of-range answers are **rejected**, never guessed |
| True/False as `yes/no`, `t/f`, booleans                | Canonicalised to `["True", "False"]`                                                          |
| Duplicate options or questions                         | Case-insensitive de-dupe; fingerprint-based question de-dupe across rounds                    |
| **Correct answer is usually option A** (position bias) | Fisher–Yates shuffle, with the answer index tracked                                           |
| Too few valid questions                                | Up to 2 extra "top-up" rounds (3 in total) that list existing questions to avoid              |
| Prompt injection inside pasted notes                   | Notes wrapped in `<source>` tags and explicitly marked as untrusted data                      |
| Wrong type, overlong text                              | Rejected with a reason (logged), and the UI shows a warning                                   |

### 2. Real-time game engine

```mermaid
stateDiagram-v2
  [*] --> lobby
  lobby --> countdown: host starts (≥1 player)
  countdown --> question: after 3 s (reading time)
  question --> reveal: timer ends OR everyone answered OR host skips
  reveal --> leaderboard: host next
  leaderboard --> countdown: host next
  reveal --> finished: after last question
  question --> finished: host ends game
  finished --> [*]: report saved · session swept after 30 min
```

- **Server-authoritative time.** The server sets `endsAt` and measures each answer's `responseMs` itself. Every state message carries `serverNow`, and clients compute `offset = serverNow − Date.now()` so countdowns match on every device even when phone clocks are off.
- **Early close.** As soon as every _connected_ player has answered (or the last one disconnects), the question closes, so nobody waits for an absent player.
- **Scoped broadcasting.** State changes carry a scope (`all` / `host` / one `player`). An answer only updates the host's counter (throttled to ≤ 1 message per 150 ms) and the answering player's own screen, never all 500 phones.
- **Reconnection.** Players get a `playerId` stored in `localStorage`, and re-joining with it re-attaches to the same score. The newest connection wins, and stale acks are ignored client-side.
- **Host authentication.** Creating a game returns a random `hostKey` (kept in that tab's `sessionStorage`), compared with `crypto.timingSafeEqual`.

```mermaid
sequenceDiagram
  participant H as Host
  participant S as Server (GameSession)
  participant P as Players (×N)
  H->>S: host:next
  S-->>H: host:state (countdown, question text)
  S-->>P: player:state (countdown — no question yet)
  Note over S: 3 s timer
  S-->>P: player:state (question + options, NO answer)
  P->>S: player:answer {questionIndex, optionIndex}
  S-->>P: ack + own view (answer locked)
  S-->>H: host:state (answeredCount) — throttled
  Note over S: all answered / time up
  S-->>H: host:state (reveal: distribution, correct answer)
  S-->>P: player:state (correct?, points, rank, gap to next)
```

### 3. Scoring

```
points = correct ? round(1000 × (1 − (responseTime / timeLimit) / 2)) + streakBonus : 0
streakBonus = min((streak − 1) × 100, 500)
```

- An instant correct answer earns **1000**, and one at the buzzer earns **500**.
- Consecutive correct answers add **+100** each (capped at +500), and a wrong or missing answer resets the streak.
- **Ties** are broken by total response time on correct answers (faster wins), then by join order.

---

## 📈 Performance

The repo includes a load tester (`server/scripts/loadtest.ts`) that creates a quiz, has a scripted host drive the game, and simulates N players answering with human-like delays.

```bash
npm run build && npm start            # production build
npm run loadtest -- --players 500 --questions 5
```

Sample run: **500 concurrent players, 5 questions, 2,500 answers**, single Node.js process (production build), load generator on the same machine:

| Metric                                           | p50    | p95     | p99     |
| ------------------------------------------------ | ------ | ------- | ------- |
| Join (ack round-trip)                            | 5.8 ms | 13.3 ms | 17.6 ms |
| Answer submission (ack round-trip)               | 0.6 ms | 0.9 ms  | 1.7 ms  |
| Question fan-out (server emit → all 500 clients) | 2.0 ms | 10.0 ms | 11.0 ms |

All 500 players joined in **0.73 s**. These are localhost numbers, so they measure server overhead, not network latency. Run the script on your own hardware to get comparable figures.

---

## 🧪 Testing

```bash
npm test            # 50 tests: unit + integration
npm run typecheck   # strict TypeScript across all workspaces
```

| Suite                 | What it covers                                                                                                                           |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `scoring.test.ts`     | Speed scoring, clamping, streak cap, tie-breaking                                                                                        |
| `parse.test.ts`       | JSON extraction, label stripping, answer resolution, T/F canonicalisation, rejection rules, de-dupe, shuffle                             |
| `generator.test.ts`   | Retries on 429 / bad JSON, no retry on 401, top-up rounds, partial results, demo provider end-to-end                                     |
| `gameSession.test.ts` | Full game flow with fake timers, early close, late/duplicate answers, bans, reconnection, no answer leakage                              |
| `integration.test.ts` | Real HTTP + WebSocket server: REST CRUD and validation, host auth, two players playing a full game, reconnection, kick, persisted report |

---

## 📁 Project structure

```
quizcraft-ai/
├── shared/                     # @quizcraft/shared — used by client AND server
│   └── src/
│       ├── schemas.ts          # Zod schemas + inferred types (Quiz, Question, requests…)
│       └── game.ts             # Game phases, host/player views, typed Socket.IO events
├── server/
│   ├── src/
│   │   ├── ai/                 # LLM pipeline
│   │   │   ├── providers/      # gemini.ts · openai.ts (compatible) · mock.ts (demo bank)
│   │   │   ├── prompt.ts       # system + user prompt builder
│   │   │   ├── parse.ts        # extract → normalise → validate → de-dupe → shuffle
│   │   │   └── generator.ts    # retries, backoff, top-up rounds
│   │   ├── game/
│   │   │   ├── GameSession.ts  # state machine, timers, scoring, views, reports
│   │   │   ├── GameManager.ts  # PIN registry + stale-session sweeper
│   │   │   └── scoring.ts
│   │   ├── socket/index.ts     # Socket.IO gateway: validation, acks, scoped broadcast
│   │   ├── routes/             # REST: quizzes, games, reports
│   │   ├── db/                 # repository interfaces + Mongo + in-memory
│   │   ├── middleware/         # central error handler
│   │   ├── config/env.ts       # Zod-validated environment
│   │   ├── app.ts              # composes Express + Socket.IO (testable, no listen)
│   │   └── index.ts            # bootstrap + graceful shutdown
│   ├── test/                   # Vitest unit + integration tests
│   └── scripts/loadtest.ts     # load tester / demo bots
├── client/
│   └── src/
│       ├── pages/              # Home, Create, Editor, Library, Host, Play, Reports
│       ├── components/         # UI kit, game widgets, ReportView, Confetti, Toast
│       ├── hooks/              # useHostGame, usePlayerGame, useCountdown, useAIStatus
│       └── lib/                # api client, socket singleton, storage, CSV export
├── docs/
│   ├── INTERVIEW_GUIDE.md      # how to present this project in interviews
│   └── screenshots/            # README images + demo.gif
├── Dockerfile · docker-compose.yml · .github/workflows/ci.yml
└── .env.example
```

---

## 📚 API reference

### REST

| Method                   | Endpoint                            | Description                                                   |
| ------------------------ | ----------------------------------- | ------------------------------------------------------------- |
| `GET`                    | `/api/health`                       | Status, uptime, active games, storage type                    |
| `GET`                    | `/api/ai/status`                    | Active AI provider/model and whether demo mode is on          |
| `POST`                   | `/api/quizzes/generate`             | Generate a quiz with AI and save it as a draft (rate-limited) |
| `GET`                    | `/api/quizzes`                      | List quizzes (summaries)                                      |
| `POST`                   | `/api/quizzes`                      | Create a quiz manually                                        |
| `GET` / `PUT` / `DELETE` | `/api/quizzes/:id`                  | Read / replace / delete a quiz                                |
| `POST`                   | `/api/games`                        | Start a live game `{ quizId }` → `{ pin, hostKey }`           |
| `GET`                    | `/api/games/:pin`                   | Look up a game before joining                                 |
| `GET`                    | `/api/reports` · `/api/reports/:id` | Past game reports                                             |

<details>
<summary>Example: generate a quiz</summary>

```bash
curl -X POST http://localhost:4000/api/quizzes/generate \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "Pointers in C++",
    "audience": "2nd-year B.Tech students",
    "numQuestions": 10,
    "difficulty": "medium",
    "questionTypes": ["mcq", "true_false"],
    "timeLimitSec": 20,
    "language": "English"
  }'
```

Errors use one format: `{ "error": "message", "details"?: [{ "path", "message" }] }` with `400` (validation), `404`, `429` (rate limit) or `502` (AI provider failure).
</details>

### WebSocket events (Socket.IO)

Every client → server event is Zod-validated and answered with an ack `{ ok: true } | { ok: false, error }`.

| Direction       | Event                           | Payload                                                                    |
| --------------- | ------------------------------- | -------------------------------------------------------------------------- |
| host → server   | `host:join`                     | `{ pin, hostKey }`                                                         |
| host → server   | `host:next`                     | Advance: start, skip countdown, close question, leaderboard, next, finish  |
| host → server   | `host:kick`                     | `{ playerId }`                                                             |
| host → server   | `host:end`                      | End the game early                                                         |
| player → server | `player:join`                   | `{ pin, nickname, playerId? }` → ack `{ playerId }`                        |
| player → server | `player:answer`                 | `{ questionIndex, optionIndex }`                                           |
| player → server | `player:leave`                  | —                                                                          |
| server → host   | `host:state`                    | `HostView` (lobby roster, answer count, distribution, leaderboard, report) |
| server → player | `player:state`                  | `PlayerView` (own score/rank, question without answer, last result)        |
| server → client | `player:kicked` · `game:closed` | — · `reason`                                                               |

Full types: [`shared/src/game.ts`](shared/src/game.ts).

---

## ☁️ Deployment

### Docker (app + MongoDB)

```bash
GEMINI_API_KEY=your_key docker compose up --build
# → http://localhost:4000
```

### Render / Railway / Fly.io (single service)

| Setting       | Value                                                                            |
| ------------- | -------------------------------------------------------------------------------- |
| Build command | `npm ci && npm run build`                                                        |
| Start command | `npm start`                                                                      |
| Environment   | `NODE_ENV=production`, `GEMINI_API_KEY`, `MONGODB_URI` (MongoDB Atlas free tier) |
| Health check  | `/api/health`                                                                    |

WebSockets work out of the box on all three. The Express server serves the built React app, so a single service is enough.

---

## 🔐 Security notes

- Every input (REST bodies, socket payloads, env vars, LLM output) goes through **Zod** validation.
- The correct answer stays server-side until the reveal, and answer timing is measured by the server.
- Host actions require a secret `hostKey` (timing-safe comparison), and players can be kicked and banned.
- `helmet` with a strict Content-Security-Policy, JSON body limit (100 kB), socket payload limit (64 kB), and a rate limit on the expensive AI endpoint.
- Nicknames are length- and charset-restricted, and React escapes all rendered text.
- Pasted notes are delimited and flagged to the model as untrusted (prompt-injection mitigation).

---

## 🗺 Roadmap

- [ ] **Horizontal scaling**: move `GameSession` state to Redis and use `@socket.io/redis-adapter` with sticky sessions so games can span multiple nodes.
- [ ] **Educator accounts**: JWT/OAuth login, private quiz libraries, sharing.
- [ ] **PDF / slide upload**: extract text and generate questions from lecture material.
- [ ] **More question types**: multi-select, ordering, type-the-answer, image questions.
- [ ] **Team mode** and **self-paced homework mode**.
- [ ] **AI answer verification pass**: a second LLM call that double-checks each answer key.
- [ ] PWA and sound effects for players.

---

## 🙏 Acknowledgements

Project idea from _"6 Resume Projects That Will Actually Get You Hired in 2026"_ (AI Quiz Builder), inspired by Kahoot and Mentimeter.

## 📄 License

[MIT](LICENSE)
