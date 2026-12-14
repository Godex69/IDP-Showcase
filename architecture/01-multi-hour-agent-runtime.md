# 01 — Multi-Hour Detached Agent Runtime

Most browser-coupled AI workspaces collapse on long engineering tasks: a tab reload kills the HTTP stream, arbitrary step caps (`stepCountIs(8)` or `stepCountIs(25)`) abort deep investigations prematurely, unpruned `<think>` traces cause quadratic token blowups, and agents burn thousands of tokens re-reading the same source files.

IDP solves all four failure modes with four cooperating services under `server/services/agent/` (`1,539` production LOC, backed by `4` dedicated Vitest suites).

![Multi-Hour Detached Agent Runtime](../docs/assets/agent-runtime-architecture.svg)

---

## 1. Detached Run Orchestrator (`run-orchestrator.service.ts`)

Instead of tying LLM execution to the incoming Next.js HTTP response lifecycle, IDP decouples the agent run from the browser socket:

1. **Server-Owned Lifecycle:** `POST /api/chat` spawns a background run managed by a server-side `AbortController`. Browser disconnects, laptop sleep, or page reloads only detach the active SSE reader—never the agent run.
2. **Redis Chunk Replay Log (`agent-runs.repo.ts`):** Every emitted `UIMessageChunk` is fanned out to live subscribers and appended to Redis. Reconnecting via `GET /api/chat/runs/[runId]/stream` replays missed chunks cleanly and seamlessly attaches to live output.
3. **15-Second SSE Heartbeats:** Emits `: hb` comments every `15s` so reverse proxies, NAT gateways, and browser fetch streams never drop silent long-thinking turns.
4. **Explicit Cancellation:** `POST /api/chat/runs/[runId]/cancel` signals the run's `AbortController` and marks the run state cleanly in Redis.

---

## 2. Zero-Hard-Cap Behavioral Loop Governor (`run-governor.service.ts`)

Hard step ceilings punish productive deep-codebase refactoring while still wasting steps on broken loops. `AgentRunGovernor` replaces fixed step caps with deterministic behavioral loop detection:

| Failure Mode | Trigger Threshold | Autonomous Intervention |
| :--- | :--- | :--- |
| **Exact Repeat Loop** | `3` consecutive identical `(toolName, argsHash)` calls | Injects corrective steering message and temporarily removes the stuck tool from `activeTools` for `1` step so the model pivots or synthesizes. |
| **Ping-Pong Cycle** | Repeating `A → B → A → B` tool oscillation | Injects steering guidance and temporarily blocks both oscillating tools for `1` step. |
| **Error Spiral (Warn)** | `5` consecutive all-error steps | Injects structured recovery guidance summarizing the last error hint. |
| **Error Spiral (Halt)** | `8` consecutive all-error steps | Clean `stopWhen` halt with diagnostic reason `error_spiral`. |
| **Empty / Zero-Progress Loop** | `3` consecutive steps with empty text and zero tool calls | Clean `stopWhen` halt with diagnostic reason `empty_loop`. |

Because `shouldStop()` never inspects raw step count, productive multi-hour runs can execute `50`, `200`, or `1,000+` tool steps uninterrupted.

---

## 3. Prefix-Stable Epoch Context Compactor (`context-compactor.service.ts`)

Rolling sliding-window truncation destroys upstream provider prompt/KV caching on every single step. IDP uses **Prefix-Stable Epoch Compaction**:

* **Zero Prefix Mutations Below 75% HWM:** While prompt tokens remain below `75%` of `contextTokens`, IDP never alters earlier messages—keeping provider KV caches `85–95%` warm across multi-step runs.
* **Historical Reasoning Trimming (`serializeOnlyLatestReasoning`):** Strips completed `<think>` / reasoning parts from earlier assistant turns while preserving active reasoning on the latest assistant message, eliminating `O(N²)` reasoning-token blowups.
* **Single-Shot Epoch Compaction (`75% → ~35%`):** When context crosses the high-water mark, IDP performs a single clean epoch jump down to `~35%`, preserving the original user goal and at least `6` recent verbatim messages without ever splitting a tool-call / tool-result pair. Evicted middle steps are condensed into a structured **Working Memory Checkpoint** via a fast worker model (with a deterministic extractive fallback if the worker is unavailable).

---

## 4. 2-Tier Tool Result Cache & Anti-Duplicate File-Read Engine (`tool-cache.service.ts`)

Designed as a strict leaf module with zero imports from `chat-pipeline` or `mcp-session`, the tool cache eliminates redundant file reads and MCP round-trips:

* **Tier 1 — Per-Run Context Ledger:**
  * Records read-only tool calls and `read_file_range` intervals `[start, end]` tagged with the current `compactionEpoch`.
  * **Exact / Sub-Range Hit (Current Epoch):** Skips the upstream MCP call and returns a compact `~35`-token pointer referencing the step where the content is already in context.
  * **Partial Overlap Rewrite:** On partially overlapping `read_file_range` requests, rewrites upstream arguments to fetch **only the missing delta lines** and merges the tracked interval.
  * **Evicted Epoch Hit:** Serves cached content in `0ms` without calling upstream MCP and re-stamps it into the active epoch.
* **Tier 2 — Cross-Turn Thread LRU Cache:**
  * Bounded global LRU (`500` entries / `25 MB` max) keyed by `(threadId, workspaceRevision, toolKey)`.
  * File-write tools invalidate exact file + search/graph keys; broad side-effect tools increment `workspaceRevision` in `O(1)` and reclaim stale thread entries immediately.
