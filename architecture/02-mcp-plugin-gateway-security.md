# 02 — External MCP Plugin Gateway & Security Architecture

IDP integrates a full **Model Context Protocol (MCP)** client gateway (`server/services/mcp/`, `server/providers/mcp/`, `server/repositories/redis/mcp-plugins.repo.ts`) allowing developers to connect external tool ecosystems—including **BridgeX**—with ChatGPT/Claude-style per-thread composer toggles and defense-in-depth credential protection.

---

## 1. Multi-Transport Connectivity

| Transport | Use Case | Production Policy |
| :--- | :--- | :--- |
| **Streamable HTTP** | Modern remote MCP servers & BridgeX endpoints | Enabled by default over HTTPS; loopback requires `ALLOW_LOCAL_MCP_HTTP=1` |
| **Server-Sent Events (SSE)** | Legacy/streaming remote MCP servers | Enabled with automatic transport negotiation & timeout guards |
| **Local STDIO** | Local CLI/sandbox MCP servers | Opt-in in production via `ALLOW_LOCAL_STDIO_MCP=1` |

Connectors can be configured individually in the UI or bulk-imported via standard `mcpServers` JSON configurations (validated and parsed with graceful error handling).

---

## 2. Encrypted Credentials at Rest (`AES-256-GCM`)

External connector secrets (Bearer tokens, custom HTTP headers, and STDIO environment variables) are never persisted in plaintext:

1. **Key Derivation:** Derives a `256`-bit key via `SHA-256` from `MCP_SECRET_KEY`.
2. **Authenticated Encryption:** Encrypts serialized secret payloads with `AES-256-GCM` using a fresh `12`-byte cryptographically random IV per write, storing `iv.authTag.ciphertext` in Redis (`user:{userId}:mcp:connectors`).
3. **Strict Public Projection Redaction:** Every public API projection strips `encryptedSecrets` completely—verified by unit tests (`mcp-tools.service.test.ts`) guaranteeing ciphertext and plaintext credentials never reach browser responses.

---

## 3. SSRF & Network Guardrails (`external-mcp.provider.ts`)

Before establishing any outbound MCP connection, the gateway validates target URLs against strict SSRF rules:

* Rejects non-HTTP(S) schemes (`file://`, `gopher://`, `ftp://`, etc.).
* Permanently blocks cloud metadata and link-local ranges (`169.254.0.0/16`, `metadata.google.internal`, `fe80::`).
* Blocks loopback targets (`127.0.0.1`, `localhost`, `::1`) in production unless `ALLOW_LOCAL_MCP_HTTP=1` is explicitly enabled.

---

## 4. Pooled Session Lifecycle & Fault Isolation (`mcp-pool.service.ts`)

Long multi-hour agent runs require rock-solid MCP session stability:

* **Bounded Pool (`MAX_POOLED_SESSIONS = 16`):** Reuses authenticated sessions keyed by `(userId, connectorId)` with config-fingerprint invalidation whenever settings or credentials change.
* **Idle Reaper (`30m` TTL, `60s` sweep) + In-Flight Protection:** Tracks active `inFlightCalls` per session so neither LRU eviction nor the idle reaper ever terminates a session mid-tool execution.
* **Transport vs. Application Error Separation:** Differentiates transport-level disconnects (`isTransportLevelMcpError`) from normal application/tool errors—preventing healthy MCP connections from being torn down when a tool simply returns a validation or file-not-found error.
* **Head/Tail Output Truncation (`32,000` chars):** Oversized tool outputs are deterministically truncated keeping `72%` head and the remaining tail with an explicit omitted-character marker so massive command outputs never blow out the LLM context window.
* **OpenAI / OpenRouter Safe Tool Naming:** Sanitizes arbitrary connector + tool names into `< 64`-char identifiers with deterministic hash suffixes to prevent cross-connector collisions, supports per-tool `disabledTools` toggles, and computes order-independent schema hashes to detect upstream tool mutations.
