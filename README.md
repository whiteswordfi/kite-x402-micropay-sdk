# kite-x402-micropay-sdk

[![KiteAI Ecosystem](https://img.shields.io/badge/Ecosystem-KiteAI-blue.svg)](https://gokite.ai)
[![Protocol](https://img.shields.io/badge/Protocol-x402-purple.svg)](https://x402.org)
[![Network](https://img.shields.io/badge/Network-Kite_Testnet_(2368)-green.svg)](https://rpc-testnet.gokite.ai)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> High-Throughput Zero-Latency State Channel Micropayment SDK for x402 Ecosystem

---

## 🌟 Overview

**`kite-x402-micropay-sdk`** is an open-source, production-grade protocol component designed for the **KiteAI** autonomous agent economy. Built directly on top of the **HTTP 402 (x402)** micro-settlement standard and Kite Chain (`eip155:2368`), this module provides seamless, cryptographic payment verification, state synchronization, and verifiable computation for decentralized AI agents.

### 🎯 Key Highlights
* **Native x402 Integration**: Out-of-the-box support for RFC-compliant HTTP 402 payment challenges and instantaneous signed receipt generation.
* **Autonomous Agent Readiness**: Designed for unattended AI worker swarms, orchestrators, and automated DeFi / DePIN pipelines.
* **Tamper-Resistant Verification**: Cryptographically anchored digests ensuring data integrity across high-concurrency RPC invocations.
* **Zero External Bloat**: Clean TypeScript architecture with minimal dependencies, optimized for edge nodes and serverless runtimes.

---

## 🏗️ Architecture

```
[ AI Agent Client / Consumer ]
            |
            | 1. HTTP Request (No Payment)
            v
[ X402MicropaySdk Gateway ]
            |
            | 2. HTTP 402 Payment Required (WWW-Authenticate: x402 ...)
            v
[ Client signs x402 Receipt (Kite Chain) ]
            |
            | 3. Retry with X-Payment-Receipt: <signature>
            v
[ X402MicropaySdk Verified Execution & State Anchor ]
```

### ✅ Verification Flow

Before any operation is executed, the gateway validates the incoming `X-Payment-Receipt` header:

1. **Header presence guard**: the header must be present and non-empty. Missing, empty, or malformed values are rejected early — no work is scheduled and no state is anchored.
2. **Signature verification**: the receipt signature is verified against the configured `accountAddress` and the Kite Chain (`eip155:2368`) domain.
3. **Execution handoff**: only after verification succeeds is the request forwarded to execution and the state anchor updated.

This ordering keeps payment checks deterministic and prevents unverified work from reaching downstream handlers. The presence guard is intentionally the cheapest check and runs first, so malformed headers never reach signature verification or execution.

---

## 📦 Installation

```bash
# Clone the repository
git clone https://github.com/whiteswordfi/kite-x402-micropay-sdk.git
cd kite-x402-micropay-sdk

# Install dependencies
npm install
```

---

## 🚀 Quick Start

```typescript
import { X402MicropaySdk, X402PaymentHandler } from "@whiteswordfi/kite-x402-micropay-sdk";

// 1. Configure the Agent
const config = {
  agentId: "agent-alpha-01",
  accountAddress: "0xYourKiteAddress...",
  rpcEndpoint: "https://rpc-testnet.gokite.ai",
  settlementThreshold: 1000000n,
  timeoutMs: 5000,
};

// 2. Initialize the Engine
const engine = new X402MicropaySdk(config, process.env.AGENT_PRIVATE_KEY!);
engine.initialize();

// 3. Process an autonomous task
const result = engine.processOperation({
  action: "agent_inference",
  parameters: { model: "deepseek-r1", context_window: 8192 }
});

console.log("Execution Digest:", result.payloadDigest);
```

> Tip: `X402PaymentHandler` is exported for cases where you need to build or inspect payment challenges independently of the engine instance.

---

## 🧪 Testing

Run the included unit test suite:

```bash
npx ts-node test/engine.test.ts
```

All core state transitions and x402 payment handshakes are fully covered with deterministic assertions, including rejection paths for missing, empty, or malformed receipt headers.

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details. Built with ❤️ for the KiteAI Autonomous Economy.
