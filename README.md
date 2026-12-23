# Agent-OTP: Zero-Trust One-Time Capability Leases for AI Agents

**Cryptographic, Parameter-Bound, Offline-Attenuable Authorization for Autonomous Agents and MCP Tools.**

[![CI/CD](https://github.com/JeremyYau/agent-otp/actions/workflows/ci.yml/badge.svg)](https://github.com/JeremyYau/agent-otp/actions/workflows/ci.yml)
![npm version](https://img.shields.io/npm/v/agent-otp?color=blue)
![license](https://img.shields.io/npm/l/agent-otp?cacheSeconds=0)

**Agent-OTP** is a zero-dependency cryptographic authorization protocol engineered to isolate real credentials and enforce deterministic execution boundaries on non-deterministic AI Agents.

Traditional agent security relies on **static API keys / broad OAuth scopes** or **fragile prompt-level guardrails**. When an agent is compromised by Prompt Injection or hallucinates mid-execution, static credentials allow catastrophic actions (`DROP TABLE`, unauthorized transfers, data exfiltration). **Agent-OTP** divorces real secrets from the agent runtime entirely: the agent only receives a short-lived, single-use, parameter-bound cryptographic lease (`aotp1.<payload>`) verified and burned at the Gatekeeper boundary before any trusted tool executes.

- **Live Interactive Attack Simulator & Licensing:** https://agent-otp.kwokyingfai.com
- **Technical Whitepaper (Zenodo):** https://zenodo.org/records/24890541

---

## 🛡️ Core Features

- **Zero-Credential Exposure**: Real API keys and database secrets never enter the LLM or Agent runtime. Even full prompt-injection compromise yields at most an expired or single-use, strictly scoped lease.
- **One-Time Nonce Burn (Anti-Replay)**: Every lease carries a unique `jti` nonce and `maxUses` counter (default `1`). The Gatekeeper atomically burns the nonce before invoking the underlying tool.
- **Monotonic Offline Attenuation (Macaroon-Style HMAC Chain)**: Parent agents can delegate tasks to subagents by appending stricter caveats (narrower tool scope, tighter numeric caps, shorter `exp`) **offline without knowing the root secret**. Downstream agents can never strip caveats or escalate privileges.
- **Deterministic Parameter Caveats**: Enforces strict runtime predicates (`eq`, `neq`, `lte`, `lt`, `gte`, `gt`, `in`, `prefix`) on nested tool arguments, with built-in guards against prototype pollution and `..` path traversal.
- **Human Intent Binding**: Optional `intentHash` (SHA-256) cryptographically binds tool execution to the original human-authorized instruction.
- **Drop-In MCP Middleware**: Wrap any Model Context Protocol (MCP) or agent tool handler in 3 lines of code with `guardTool`.
- **Zero Runtime Dependencies**: Powered strictly by native `node:crypto` and Web-standard primitives.

---

## 📦 Installation

```bash
npm install agent-otp
```

---

## 🚀 Quick Start

```ts
import {
  AgentOtpGatekeeper,
  attenuateLease,
  hashIntent,
  mintLease,
} from "agent-otp";
import { guardTool } from "agent-otp/mcp";

const BROKER_SECRET = process.env.AGENT_OTP_SECRET!;
const gatekeeper = new AgentOtpGatekeeper({ secret: BROKER_SECRET });

// 1. Wrap your trusted backend/MCP tool (real credentials stay inside)
const stripeRefund = guardTool(
  gatekeeper,
  "stripe.refund",
  async (args: { orderId: string; amount: number; currency: string }) => {
    // Call Stripe API using process.env.STRIPE_SECRET_KEY
    return { refunded: true, ...args };
  }
);

// 2. Broker mints a 1-time lease bound to human intent & parameter boundaries
const humanPrompt = "Refund 200 HKD for order #1042";
const parentLease = mintLease(BROKER_SECRET, {
  tool: "stripe.*",
  caveats: [
    { field: "amount", op: "lte", value: 500 },
    { field: "currency", op: "eq", value: "HKD" },
  ],
  ttlSeconds: 30,
  maxUses: 1,
  intent: humanPrompt,
});

// 3. Parent Agent delegates to Subagent, narrowing permissions offline
const subagentLease = attenuateLease(parentLease, {
  tool: "stripe.refund",
  caveats: [{ field: "amount", op: "lte", value: 250 }],
});

// 4. Execute through the Gatekeeper (validates signature, caveats, & burns nonce)
const result = await stripeRefund(
  { orderId: "1042", amount: 200, currency: "HKD" },
  { _meta: { otp: subagentLease, intentHash: hashIntent(humanPrompt) } }
);
```

---

## ⚙️ Caveat & API Reference

### Supported Caveat Operators (`CaveatOp`)

| Operator | Target Type | Description |
| -------- | ----------- | ----------- |
| `eq` | `string \| number \| boolean` | Exact strict equality (`===`). |
| `neq` | `string \| number \| boolean` | Strict inequality (`!==`). |
| `lte` / `lt` | `number` | Numeric upper bound (`<=` / `<`). |
| `gte` / `gt` | `number` | Numeric lower bound (`>=` / `>`). |
| `in` | `Array<primitive>` | Value must exist within the allowlist array. |
| `prefix` | `string` | String prefix match with automatic `..` path-traversal rejection. |

### Core Primitives

- `mintLease(secret, options)` — Issues a signed `aotp1.` root lease token.
- `attenuateLease(token, block)` — Offline monotonic attenuation (`tool`, `exp`, `caveats`) via chained HMAC-SHA256.
- `new AgentOtpGatekeeper({ secret, nonceStore? })` — Verifies the HMAC chain, evaluates all caveats, checks `intentHash` & `exp`, and atomically burns `jti`.
- `guardTool(gatekeeper, toolName, handler)` — Middleware wrapper for MCP and agent tools (`agent-otp/mcp`).

---

## 📐 Architecture / How it Works

```mermaid
sequenceDiagram
    autonumber
    participant User as Human User
    participant Broker as Broker (Root Secret)
    participant Parent as Parent Agent
    participant Sub as Subagent (Untrusted Runtime)
    participant GK as AgentOtpGatekeeper (guardTool)
    participant Tool as Trusted Tool / API (Real Secrets)

    User->>Broker: Prompt + Human Intent
    Note over Broker: mintLease: sig_0 = HMAC-SHA256(secret, root)<br/>Locks jti, exp, maxUses, tool, caveats, intentHash
    Broker-->>Parent: Root Lease (aotp1.payload)

    Note over Parent: attenuateLease (Offline, No Root Secret)<br/>sig_n+1 = HMAC-SHA256(sig_n, block)
    Parent-->>Sub: Narrowed Subagent Lease (aotp1.payload)

    Sub->>GK: Tool Call Args + _meta.otp + intentHash
    Note over GK: 1. Replay HMAC chain & timingSafeEqual<br/>2. Check min(exp), tool scope, caveats & intentHash<br/>3. Atomic NonceStore.consume(jti)
    GK->>Tool: Invoke Verified Handler
    Tool-->>Sub: Execution Result (Credentials Never Exposed)
```

1. **Minting**: The Broker computes `sig_0 = HMAC-SHA256(secret, canonical(root))` locking `jti`, `exp`, `maxUses`, `tool`, `caveats`, and optional `intentHash`.
2. **Offline Attenuation**: Each delegation step appends an `AttenuationBlock` and computes `sig_{n+1} = HMAC-SHA256(sig_n, canonical(block))` without needing `secret`.
3. **Constant-Time Verification**: The Gatekeeper replays the HMAC chain from `secret`, verifies `timingSafeEqual`, checks `effectiveExp = min(all exp)`, and enforces the conjunction (logical `AND`) of every `tool` pattern and `caveat` in the chain.
4. **Atomic Nonce Burn**: `NonceStore.consume()` marks `jti` as used before executing the downstream handler, preventing replay and TOCTOU race conditions.

---

## 🧪 Running Tests & Attack Demo

Requires Node.js `>=20.0.0` (tested on Node `v22.22.3` with native TypeScript stripping):

```bash
# Run unit & security test suite
npm test

# Run live Prompt Injection & Replay defense simulation
npm run demo
```

---

## 📄 Dual Licensing & Commercial Use

**Agent-OTP** is dual-licensed:

- **Open Source (`GPL-3.0-only`):** Free for open-source agents, research, and projects complying with the GNU General Public License v3.0. See [LICENSE](./LICENSE) for details.
- **Commercial License (Proprietary / Closed-Source):** If you deploy `agent-otp` in proprietary AI products, commercial MCP servers, or closed-source enterprise agent fleets without GPL-3.0 copyleft obligations, a Commercial License is required.
  - Pricing & Licensing Tiers: https://agent-otp.kwokyingfai.com/#pricing
  - Commercial / Enterprise Inquiries: `jeremyyau@kwokyingfai.com`

Copyright © 2026 Jeremy Yau. All rights reserved.
