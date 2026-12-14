# 04 — Strict Layered Architecture, API Surface & Verification

IDP enforces clean backend boundaries at **lint/build time** rather than relying on code-review discipline alone.

---

## 1. ESLint-Enforced Dependency Fences (`eslint.config.mjs`)

```mermaid
flowchart LR
    UI["components/<br/>10,198 LOC · React 19 + Zustand"]
    API["app/api/<br/>1,489 LOC · 24 Route Handlers"]
    SVC["server/services/<br/>Agent · Chat · MCP · Memory · Codebase · Models · Metrics"]
    PROV["server/providers/<br/>805 LOC · OpenRouter · Kimi · XLabs · Mem0 · MCP"]
    REPO["server/repositories/<br/>1,086 LOC · Redis · Workspace FS"]

    UI -->|"fetch / SSE"| API
    API --> SVC
    SVC --> PROV
    SVC --> REPO
```

| Layer | Enforced ESLint Rule (`no-restricted-imports`) |
| :--- | :--- |
| **`components/**`** | Cannot import `@/server/**`, `@/app/api/**`, `ioredis`, `mem0ai`, `@openrouter/ai-sdk-provider`, or `@ai-sdk/openai`. |
| **`app/api/**`** | Cannot import `ioredis`, `mem0ai`, or LLM SDKs directly—every handler must delegate to `server/services/`. |
| **`server/services/**` & `server/providers/**`** | Cannot import `@/app/**` (zero coupling to Next.js App Router internals). |
| **`server/repositories/**`** | Sole layer allowed to talk to Redis or workspace FS; cannot import `@/app/**` or `@/components/**`. |

See [`examples/eslint-layer-fences.mjs`](../examples/eslint-layer-fences.mjs) for the exact rule configuration.

---

## 2. Verified Codebase Scale

Measured directly across production TypeScript/TSX modules (excluding `node_modules`, `.next`, and test files):

| Module Area | Files | Production LOC | Responsibility |
| :--- | :---: | :---: | :--- |
| `components/` | 34 | 10,198 | React 19 UI, Zustand stores, MCP/CBM drawers, artifact renderers (Mermaid, Draw.io, React Flow, Recharts, KaTeX, Three.js, Python runner) |
| `server/services/` | 24 | 7,988 | Agent runtime (`1,539`), Chat pipeline (`1,724`), Memory (`1,455`), MCP gateway (`888`), Codebase (`855`), Attachments/Models/Metrics (`1,527`) |
| `app/` (Pages + 24 API Routes) | 30 | 3,185 | App Router pages (`/`, `/api-health`) and `24` REST/SSE API handlers (`1,489` LOC) |
| `server/repositories/` | 7 | 1,086 | Redis persistence (`threads`, `agent-runs`, `thread-memory`, `mcp-plugins`) & workspace FS |
| `server/providers/` | 7 | 805 | OpenRouter, Kimi, Experiential Labs, Mem0, External MCP & CBM clients |
| `lib/` | 8 | 615 | Client-safe isomorphic utilities, shared MCP & CBM types, memory preferences |
| **Total Production Code** | **110** | **23,764** | **Strict TypeScript (`0` errors) · ESLint (`0` errors)** |
| Automated Tests (`*.test.ts`) | 15 | 1,387 | **48 / 48 passing** in `~420ms` via Vitest |
| Verification Scripts (`scripts/`) | 5 | 1,382 | Live E2E pipeline, turn-buffer, CBM, sync & model-label verification scripts |

---

## 3. Complete 24-Route API Surface

| Domain | Method & Route | Purpose |
| :--- | :--- | :--- |
| **Chat & Detached Runs** | `GET / POST /api/chat` | Load thread history; start a detached multi-hour agent run |
| | `DELETE /api/chat/message` | Delete a specific message pair from Redis thread history |
| | `POST /api/chat/attachments` | Extract & validate PDF/image/file attachments |
| | `GET /api/chat/runs` | List active/recent detached runs for a thread |
| | `GET /api/chat/runs/[runId]` | Inspect run metadata and status |
| | `GET /api/chat/runs/[runId]/stream` | Reconnect to SSE stream with Redis chunk replay + `15s` heartbeats |
| | `POST /api/chat/runs/[runId]/cancel` | Abort an in-flight detached agent run cleanly |
| **Platform & Telemetry** | `GET / POST / PATCH / DELETE /api/threads` | Full CRUD lifecycle for conversation threads |
| | `GET /api/models` | Aggregated multi-provider model catalog (OpenRouter, Kimi, Experiential Labs) |
| | `GET / DELETE /api/health` | Live health probes (Redis, LLMs, Mem0), latency & token/cost telemetry |
| **External MCP Gateway** | `GET / POST /api/v1/mcp/connectors` | List sanitized connectors; create or import `mcpServers` JSON |
| | `GET / PATCH / DELETE /api/v1/mcp/connectors/[id]` | Inspect, update, or remove a connector & close its pooled session |
| | `POST /api/v1/mcp/connectors/[id]/test` | Test live connectivity, discover tools, and compute schema hash |
| **3-Tier Thread Memory** | `GET / DELETE /api/v1/memory/thread/[threadId]` | Fetch or clear structured thread memory (episodes, pending buffer, decisions, bug fixes) |
| | `GET /api/v1/memory/thread/[threadId]/events` | SSE stream for live memory pipeline status updates |
| | `POST /api/v1/memory/thread/[threadId]/summarize` | Trigger explicit episodic summarization on the latest turn |
| | `DELETE /api/v1/memory/thread/[threadId]/summary/[summaryId]` | Remove a specific episode summary |
| **Codebase Memory Graph** | `GET /api/v1/codebase/[threadId]` | Inspect thread workspace indexing status |
| | `POST /api/v1/codebase/[threadId]/upload` | Upload workspace files for per-thread AST indexing |
| | `POST /api/v1/codebase/[threadId]/index` | Trigger `codebase-memory-mcp` AST indexing |
| | `GET /api/v1/codebase/[threadId]/graph` | Return cached symbol/edge graph snapshot for React Flow + Dagre |
| | `POST /api/v1/codebase/[threadId]/tool` | Invoke a codebase-memory-mcp graph tool directly |
| | `POST /api/v1/codebase/[threadId]/reset` | Reset thread workspace and evict graph cache |
| | `GET /api/v1/codebase/[threadId]/events` | SSE stream for AST indexing and sync progress |

---

## 4. Verification & Test Suite Matrix

All `15` Vitest suites (`48` tests) run deterministically in `< 500ms`:

* **Agent Runtime (4 suites):** `run-orchestrator.service.test.ts`, `run-governor.service.test.ts`, `context-compactor.service.test.ts`, `tool-cache.service.test.ts`
* **External MCP Security & Tooling (1 suite, 10 tests):** `mcp-tools.service.test.ts` (AES-256-GCM round-trip, public redaction, SSRF metadata blocking, 64-char tool naming, deterministic schema hashing, `mcpServers` JSON import)
* **Memory & Redis Persistence (6 suites):** `recall.service.test.ts`, `recall.service.cache.test.ts`, `thread-memory.service.test.ts`, `last-turn.test.ts`, `threads.repo.test.ts`, `threads.repo.delete.test.ts`
* **Codebase Graph & Attachments (4 suites):** `graph.service.cache.test.ts`, `tools.service.test.ts`, `codebase-mcp-graph.test.ts`, `attachments.service.test.ts`
