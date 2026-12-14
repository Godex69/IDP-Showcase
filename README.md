<div align="center">
  <img src="./docs/assets/idp-banner.svg" alt="IDP — Internal Developer Platform & Multi-Hour Agentic Workspace" width="100%" />
</div>

<p align="center">
  <strong>Next.js 16.2</strong> · <strong>React 19</strong> · <strong>Vercel AI SDK v7</strong> · <strong>TypeScript Strict</strong> · <strong>Redis</strong> · <strong>Mem0</strong> · <strong>Model Context Protocol (MCP)</strong>
</p>

<p align="center">
  <a href="https://godex69.github.io/IDP-Showcase/"><strong>Interactive Architecture Showcase (GitHub Pages)</strong></a> ·
  <a href="./architecture/01-multi-hour-agent-runtime.md">Agent Runtime</a> ·
  <a href="./architecture/02-mcp-plugin-gateway-security.md">MCP Security</a> ·
  <a href="./architecture/03-hierarchical-memory-and-codebase-graph.md">Memory &amp; AST Graph</a> ·
  <a href="./architecture/04-layered-architecture-and-verification.md">24-Route API &amp; Tests</a>
</p>

---

## Overview

**IDP (Internal Developer Platform / GPT Memory)** is a personal **Multi-Hour Agentic AI Workspace and Internal Developer Platform** architected by **Soumik Datta** ([@Godex69](https://github.com/Godex69)).

Most AI coding workspaces break down on long-horizon engineering tasks: browser reloads terminate live runs, arbitrary step caps abort deep investigations prematurely, unpruned reasoning traces cause quadratic token growth, and agents burn context re-reading the same files. **IDP** solves these challenges with a strictly layered TypeScript backend (`23,764` production LOC, `0` TS/ESLint errors, `48/48` tests passing) combining:

1. **Multi-Hour Detached Agent Runtime** — Socket-decoupled runs with Redis chunk replay + `15s` SSE heartbeats, a zero-hard-cap behavioral loop governor, prefix-stable `75% → ~35%` epoch context compaction (`85–95%` KV cache warmth), and a 2-tier anti-duplicate file-read cache with delta line-range rewrites.
2. **External MCP Plugin Gateway** — Connect **BridgeX** and third-party MCP servers over Streamable HTTP, SSE, or opt-in local STDIO with **AES-256-GCM** credential encryption at rest, SSRF guardrails, pooled sessions (`max 16`, in-flight eviction protection), and per-chat composer toggles.
3. **3-Tier Hierarchical Memory** — Parallel pre-flight hydration combining Mem0 cross-thread semantic recall, synchronous atomic turn buffering, and background episodic summarization (tracking decisions and bug fixes) streamed live via SSE.
4. **Embedded Codebase Memory Graph** — Per-thread workspace upload, static AST symbol indexing via `codebase-memory-mcp`, and an interactive **React Flow + Dagre** dependency graph drawer.
5. **Multi-Provider LLM Router & Rich Artifacts** — Unified Vercel AI SDK v7 routing across **OpenRouter**, **Kimi**, and **Experiential Labs** with PDF/image attachments and lazy-loaded renderers for **Mermaid**, **Draw.io**, **React Flow**, **Recharts**, **KaTeX**, **Three.js 3D**, and in-browser **Python**.

> **Showcase Repository Notice:** This public repository documents the system architecture, verified engineering benchmarks, sanitized UI captures, configuration templates, and interactive GitHub Pages explorer for IDP. Proprietary application source code resides in the private `IDP` repository.

---

## Workspace Interface

Sanitized captures of IDP running locally in **Dark** and **Light** themes with unified composer controls for **Model Routing**, **External MCP Plugins**, **Codebase Memory MCP**, **Draw.io Mode**, and **API Health Telemetry**:

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Dark Workspace</strong><br/><br/>
      <img src="./docs/assets/screenshots/workspace-dark.png" alt="IDP Workspace — Dark Mode" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Light Workspace</strong><br/><br/>
      <img src="./docs/assets/screenshots/workspace-light.png" alt="IDP Workspace — Light Mode" width="100%" />
    </td>
  </tr>
</table>

---

## System Topology

```mermaid
flowchart TB
    UI["React 19 + Assistant-UI Client<br/>Chat Stream · Model Chooser · MCP Connectors · Memory Dashboard · Codebase Graph Drawer"]
    API["Next.js 16 App Router API Layer (24 Routes)<br/>/api/chat · /api/chat/runs/* · /api/v1/mcp/connectors/* · /api/v1/codebase/* · /api/v1/memory/*"]

    subgraph Services["Server Services Layer (ESLint-Enforced Boundary)"]
        Pipe["Chat Pipeline & Prompt Composer"]
        Agent["Multi-Hour Agent Runtime<br/>Detached Orchestrator · Behavioral Governor · Epoch Compactor · 2-Tier Tool Cache"]
        McpSvc["External MCP Gateway<br/>Registry · Pooled Sessions (HTTP / SSE / STDIO) · AES-256-GCM Secrets"]
        MemSvc["3-Tier Memory Engine<br/>Mem0 Semantic Recall · Atomic Turn Buffer · Episodic Summarizer"]
        CbmSvc["Codebase Memory Engine<br/>Workspace Upload · AST Indexing · Graph & Tool Bridge"]
    end

    subgraph ProvidersRepos["Providers & Repositories Layer"]
        LLMs["Multi-Provider LLM Router<br/>OpenRouter · Kimi · Experiential Labs"]
        Redis["Redis Repositories<br/>Threads · Detached Run Logs · Memory Batches · Encrypted MCP Vault"]
        Mem0["Mem0 Vector Memory"]
        ExtMCP["External MCP Servers<br/>(BridgeX · Remote / Local Tools)"]
        CBM["codebase-memory-mcp<br/>Static AST Knowledge Graph"]
    end

    UI <-->|"HTTP + SSE Streams"| API
    API --> Services
    Pipe --> Agent
    Pipe --> McpSvc
    Pipe --> MemSvc
    Pipe --> CbmSvc
    Agent --> LLMs
    Agent --> Redis
    McpSvc --> Redis
    McpSvc <--> ExtMCP
    MemSvc --> Redis
    MemSvc <--> Mem0
    CbmSvc <--> CBM
```

---

## Multi-Hour Detached Agent Runtime

<div align="center">
  <img src="./docs/assets/agent-runtime-architecture.svg" alt="IDP Multi-Hour Detached Agent Runtime Architecture" width="100%" />
</div>

---

## Engineering Deep-Dives

| Case Study | Key Technical Highlights |
| :--- | :--- |
| **[01 — Multi-Hour Detached Agent Runtime](./architecture/01-multi-hour-agent-runtime.md)** | Redis chunk replay + `15s` SSE heartbeats, zero-hard-cap behavioral loop governor (exact-repeat / ping-pong / error-spiral / empty-loop), prefix-stable `75% → ~35%` epoch compactor, and 2-tier tool cache with `read_file_range` delta rewrites. |
| **[02 — External MCP Plugin Gateway & Security](./architecture/02-mcp-plugin-gateway-security.md)** | Streamable HTTP / SSE / opt-in STDIO transports, `AES-256-GCM` credentials at rest, strict public API redaction, SSRF cloud-metadata blocklist, 16-session pool with `inFlightCalls` immunity, and `32K` head/tail truncation. |
| **[03 — Hierarchical Memory & Codebase Graph](./architecture/03-hierarchical-memory-and-codebase-graph.md)** | Parallel pre-flight context hydration, Mem0 cached recall, synchronous atomic turn buffer (`pending: true`), background episodic summarizer, and `codebase-memory-mcp` AST graph drawer with auto re-indexing. |
| **[04 — Layered Architecture, API Surface & Verification](./architecture/04-layered-architecture-and-verification.md)** | ESLint `no-restricted-imports` boundary fences, verified codebase LOC distribution, full 24-route REST/SSE API catalog, and 15-suite / 48-test verification matrix. |

---

## Verified Engineering Metrics

| Metric | Verified Result |
| :--- | :--- |
| **Production Codebase** | `23,764` LOC across `110` TypeScript/TSX modules |
| **API Surface** | `24` Next.js App Router REST & SSE route handlers |
| **TypeScript Strict Check** | `0` errors (`npx tsc --noEmit`) |
| **ESLint Architectural Layer Fences** | `0` errors (`npm run lint`) |
| **Automated Test Suite** | `48 / 48` passing across `15` Vitest suites (`~420ms`) |
| **Production Turbopack Build** | `27` routes compiled cleanly (`npm run build`) |
| **MCP Security Coverage** | AES-256-GCM round-trip, secret redaction & SSRF blocking unit-tested |

---

## Sanitized Configuration Examples

* **[`examples/.env.example`](./examples/.env.example)** — Complete sanitized environment configuration template (Redis, OpenRouter/Kimi/XLabs, Mem0, `MCP_SECRET_KEY`, local MCP opt-ins, and `CBM_BIN_PATH`).
* **[`examples/mcp-connectors.example.json`](./examples/mcp-connectors.example.json)** — Sample `mcpServers` JSON import schema covering Streamable HTTP (BridgeX), SSE, and STDIO transports.
* **[`examples/eslint-layer-fences.mjs`](./examples/eslint-layer-fences.mjs)** — Build-time ESLint `no-restricted-imports` architectural boundary rules.

---

## Author & License

Designed and built by **Soumik Datta** ([@Godex69](https://github.com/Godex69)).  
Documentation, architecture diagrams, and showcase assets in this repository are licensed under the **[MIT License](./LICENSE)**.
