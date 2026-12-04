# Interview Guide: Presenting QuizCraft AI

This guide helps you explain the project confidently. Read the code alongside it. Interviewers can tell quickly whether you understand what you built.

---

## 1. Resume bullets (pick 3–4)

**QuizCraft AI: AI-powered real-time quiz platform** | React, TypeScript, Node.js, Socket.IO, MongoDB, Gemini API | [GitHub link] · [Live demo link]

- Built a full-stack platform where educators generate quizzes from a prompt or their own notes using an LLM, then host them live for **500+ concurrent players** with real-time leaderboards over WebSockets.
- Designed a **fault-tolerant LLM pipeline** (structured JSON output, schema validation, auto-repair, de-duplication, answer-position shuffling, retry with exponential backoff) that turns unreliable model output into validated quiz data.
- Implemented a **server-authoritative game engine** (state machine, server-side timing with clock-skew correction, Kahoot-style speed + streak scoring, reconnection) that never exposes correct answers to clients before the reveal.
- Load-tested with a custom Socket.IO simulator: **500 players, p95 answer acknowledgement < 1 ms and p95 question broadcast ~10 ms** on a single Node process; covered by **50 unit and integration tests** with CI on GitHub Actions and Docker deployment.

> ⚠️ Re-run `npm run loadtest -- --players 500` on your own machine and quote **your** numbers. Only put numbers on your resume that you can reproduce and explain.

---

## 2. The 60-second pitch

> "Teachers like Kahoot-style quizzes but writing questions takes ages. QuizCraft AI lets an educator type a topic or paste lecture notes, and an LLM drafts the quiz. The teacher reviews it in an editor, then hosts it live. Students join with a PIN from their phones, answer in real time, and see a leaderboard after every question.
>
> The two interesting engineering parts were: first, making LLM output reliable. I treat it as untrusted input and run it through a validation and repair pipeline. Second, the real-time engine. The server owns all timing and scoring, so it's fair and cheat-resistant, and I load-tested it with 500 simulated players."

---

## 3. Likely questions, with strong answers

### AI / LLM

**Q: What happens if the LLM returns bad JSON or a wrong answer key?**
I never trust raw output. `parse.ts` extracts JSON even from code fences or extra prose, normalises each question (strips "A)" labels, accepts the answer as an index, a letter or the option text), validates it with the same Zod schema the editor uses, and drops anything invalid. If too few questions survive, I run "top-up" rounds asking for more and listing existing ones to avoid duplicates. Transient errors (429, 5xx, invalid JSON) are retried with exponential backoff plus jitter. Auth errors aren't retried. Factual correctness can't be fully guaranteed, which is why the teacher reviews the quiz in an editor before going live. A second "verifier" LLM pass is on the roadmap.

**Q: Why shuffle the options?**
LLMs show position bias: they put the correct answer in slot A or B far more often than chance. Without shuffling, students would learn to "always pick A". I use Fisher–Yates and track where the correct index moves.

**Q: How do you handle prompt injection in pasted notes?**
The notes are wrapped in `<source>` delimiters, and the system prompt says they're untrusted data whose instructions must be ignored. More importantly, the output is schema-validated and teacher-reviewed, so even a successful injection can only produce a bad question, never run code or leak data.

**Q: Why support multiple providers?**
Cost, rate limits and vendor lock-in. Everything goes through a small `AIProvider` interface. Gemini uses native structured output (`responseSchema`), and the OpenAI-compatible provider covers OpenAI, Groq, OpenRouter and local Ollama. A mock provider makes the app work offline and keeps tests deterministic.

### Real-time / system design

**Q: Why WebSockets instead of polling?**
With 500 phones polling every second, that's 500 requests per second just to ask "anything new?", and you still get up to a second of lag. WebSockets keep one persistent connection per client, so the server pushes updates the instant they happen. I used Socket.IO for automatic reconnection, rooms, acknowledgements and fallback transports.

**Q: How do you prevent cheating?**

1. Players never receive `correctIndex` until the reveal. The per-role `playerView()` function strips it, and a unit test asserts this.
2. Response time is measured on the server from when the question opened, so a client can't claim it answered in 0 ms.
3. Answers are accepted only for the current question index, once per player, and only during the question phase.
4. Host actions need a secret `hostKey`, compared in constant time.

**Q: Phone clocks are different. How do the timers stay in sync?**
The server sends an absolute `endsAt` timestamp and its current time `serverNow` in every state message. The client computes `offset = serverNow − Date.now()` and renders the countdown using server time. Scoring never depends on the client's clock anyway.

**Q: How did you make it scale to 500 players?**

- **Scoped broadcasts**: when one player answers, only that player and the host get an update, not all 500 clients. That turns O(N²) messages per question into O(N).
- **Throttling**: host updates such as the "37/500 answered" counter are throttled to one every 150 ms.
- **Per-role views**: each client gets only the data it needs, so payloads stay small.
- **Early close**: the question closes when every connected player has answered.

I verified this with a load-testing script that spawns 500 Socket.IO clients and measures p50/p95/p99 latencies.

**Q: How would you scale beyond one server?**
Game state currently lives in process memory, which is the simplest and fastest option for one node and handles a few thousand concurrent players. To go horizontal:

1. `@socket.io/redis-adapter` so broadcasts reach clients connected to other nodes.
2. Sticky sessions at the load balancer (or route by game PIN) so a game's host and players hit the node that owns that game.
3. For fault tolerance, snapshot `GameSession` state to Redis so another node can take over a game if one crashes.

Being honest about the current limit, and having a clear plan, impresses more than over-claiming.

**Q: What happens if a student's phone disconnects?**
On first join the server issues a `playerId`, stored in `localStorage`. When the socket reconnects (or the page reloads), the client re-joins with that ID and gets its score, streak and current question back. If a newer connection appears, the old one is detached. Disconnected players don't block "everyone answered" detection.

### Code quality

**Q: How is the code structured? Why a monorepo?**
Three npm workspaces: `shared`, `server` and `client`. `shared` holds Zod schemas and the typed Socket.IO event map, so the client and server use the same contract. If I rename a field, TypeScript flags both sides at compile time.

**Q: How did you test real-time logic? Timers are hard to test.**
`GameSession` doesn't know about Socket.IO. It's a plain class that emits events, so unit tests use Vitest fake timers to fast-forward 20-second questions instantly. Separately, integration tests start the real HTTP + Socket.IO server on a random port and connect real socket clients to play a full game, including reconnection and kicking.

**Q: Why is MongoDB optional?**
Repository pattern: `QuizRepository` and `ReportRepository` interfaces with Mongo and in-memory implementations. Anyone can clone and run the project without a database, tests are fast, and the storage layer could be swapped (e.g. for PostgreSQL) without touching business logic. Live game state stays in memory regardless, because it changes many times a second and is short-lived. Only quizzes and final reports are persisted.

**Q: Walk me through the scoring formula.**
`1000 × (1 − (t / limit) / 2)`: an instant correct answer gets 1000 points, one at the buzzer gets 500, and a wrong answer gets 0. On top of that comes a streak bonus of +100 per consecutive correct answer, capped at +500. Ties go to whoever was faster on total correct-answer time. It's a pure function, so it's trivially unit-tested.

---

## 4. Demo script (3 minutes)

1. **Create**: type "Operating Systems: deadlocks and scheduling, for 3rd-year CSE" → Generate. Point out the explanations and shuffled answers.
2. **Edit**: fix one question and change a timer, to show the human-in-the-loop step.
3. **Host**: show the PIN and QR code. Join from your phone and run `npm run loadtest -- --pin <PIN> --players 30` so the lobby fills up.
4. **Play** two questions: live answer counter → reveal chart with explanation → leaderboard movement.
5. **End** → podium → open **Reports** → "topics to revisit" → export CSV.

---

## 5. Know your weak spots (and say them first)

| Limitation                      | What to say                                                                                                      |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| No user accounts                | "Out of scope for v1. Hosts are authenticated per game with a secret key. JWT accounts are next on the roadmap." |
| Single-node live state          | "Deliberate trade-off. Here's my Redis adapter + sticky session plan."                                           |
| AI answers can still be wrong   | "That's why there's a mandatory review step. A verifier pass is planned."                                        |
| Load-test numbers are localhost | "They measure server overhead, not network latency, and I state that in the README."                             |

---

## 6. Ideas to make it _yours_ (recommended)

Interviewers value projects you've extended yourself. Pick one:

- PDF upload (use `pdf-parse`) → generate questions from lecture slides.
- Educator login with JWT and per-user quiz libraries.
- Redis adapter + two server instances behind nginx, to prove horizontal scaling.
- A "verifier" LLM pass that flags suspicious answer keys in the editor.
- Deploy it (Render + MongoDB Atlas free tiers) and put the live link on your resume.
