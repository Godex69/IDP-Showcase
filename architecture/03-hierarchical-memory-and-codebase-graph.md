# 03 — 3-Tier Hierarchical Memory & Embedded Codebase Graph

IDP combines long-term semantic memory, thread-scoped episodic memory, and static AST codebase intelligence so every prompt starts with high-signal context and minimal latency.

---

## 1. Pre-Flight Parallel Context Hydration

Inside `server/services/chat/chat-pipeline.service.ts`, context assembly executes in parallel before the first model token is requested:

```mermaid
flowchart LR
    Req["Incoming User Turn"] --> P1["Mem0 Semantic Recall<br/>(Cross-Thread + LRU Cache)"]
    Req --> P2["Redis Thread Memory<br/>(Episodes · Pending Buffer · Decisions · Bug Fixes)"]
    Req --> P3["Codebase Memory MCP<br/>(AST Toolset + Auto Re-Index)"]
    Req --> P4["External MCP Pool<br/>(Active Connectors)"]
    P1 --> Compose["Prompt Composer"]
    P2 --> Compose
    P3 --> Compose
    P4 --> Compose
    Compose --> Runtime["Multi-Hour Detached Agent Runtime"]
```

---

## 2. 3-Tier Hierarchical Memory (`server/services/memory/`)

| Tier | Backing Store | Mechanism & Guarantees |
| :--- | :--- | :--- |
| **Tier 1 — Semantic Long-Term Recall** | Mem0 (`mem0.provider.ts`) | Cross-thread vector recall (`MEM0_CROSS_THREAD`) fronted by an eviction-bounded in-process cache (`recall.service.ts`) to keep repeat queries sub-millisecond. |
| **Tier 2 — Synchronous Atomic Turn Buffer** | Redis (`thread-memory.repo.ts`) | Immediately persists each completed turn synchronously with `pending: true` (`bufferThreadTurn`) so rapid follow-up turns never miss just-finished context while waiting for background LLM summarization. |
| **Tier 3 — Background Episodic Summarizer** | Redis + Worker LLM (`summarizer.service.ts`) | Asynchronously enriches pending turns in place into structured **episodes**, **coding decisions**, and **bug fixes**, enforcing token-budget eviction (`buildThreadHistoryBlock`) that drops oldest entries first while keeping the highest part numbers. |

Real-time memory state updates stream to the `ThreadMemoryDashboard` UI over `GET /api/v1/memory/thread/[threadId]/events` (SSE), and users can inspect, manually summarize, or delete individual memory episodes on demand.

---

## 3. Embedded Codebase Memory Graph (`server/services/codebase/`)

IDP embeds **`codebase-memory-mcp`** per conversation thread so developers can upload a project workspace and reason over its exact AST call graph:

* **Per-Thread Workspace Isolation (`workspaces.repo.ts`):** Manages uploaded project snapshots per thread with explicit reset (`POST /api/v1/codebase/[threadId]/reset`).
* **AST Indexing & Auto Re-Index (`index.service.ts`, `tools.service.ts`):** Indexes symbols, files, routes, imports, and call edges via `codebase-memory-mcp`. If an idle session is reaped while workspace files remain on disk, `getLlmTools` triggers a non-blocking, throttled background auto re-index automatically.
* **Interactive Graph Drawer (`components/codebase-mcp-graph.tsx`):** Renders cached AST snapshots (`graph.service.ts`) in a React Flow + Dagre layout drawer with zoom/pan controls and live SSE indexing progress (`/api/v1/codebase/[threadId]/events`).
