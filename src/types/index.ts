/**
 * Core Type Definitions for kite-x402-micropay-sdk
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

export interface X402PaymentRequirement {
  scheme: "x402";
  network: "kite-testnet" | "kite-mainnet";
  chainId: number; // 2368 for Kite Testnet
  payee: string;
  amount: bigint;
  tokenAddress: string;
  nonce: string;
  expiry: number;
}

export interface X402Receipt {
  receiptId: string;
  payer: string;
  payee: string;
  amount: bigint;
  signature: string;
  timestamp: number;
  blockNumber?: number;
}

export interface AgentConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

export interface ExecutionRecord {
  id: string;
  status: "PENDING" | "VERIFIED" | "FAILED";
  timestamp: number;
  payloadDigest: string;
  receipt?: X402Receipt;
}

const KITE_TESTNET_CHAIN_ID = 2368;
const KITE_MAINNET_CHAIN_ID = 2369;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFinitePositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/**
 * Runtime guard for X402PaymentRequirement.
 * Rejects malformed payees, non-positive amounts, mismatched chain IDs,
 * and already-expired requirements before they reach settlement logic.
 */
export function isValidX402PaymentRequirement(
  value: unknown,
  nowMs: number = Date.now()
): value is X402PaymentRequirement {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const req = value as Partial<X402PaymentRequirement>;

  if (req.scheme !== "x402") {
    return false;
  }

  if (req.network !== "kite-testnet" && req.network !== "kite-mainnet") {
    return false;
  }

  const expectedChainId =
    req.network === "kite-testnet"
      ? KITE_TESTNET_CHAIN_ID
      : KITE_MAINNET_CHAIN_ID;

  if (req.chainId !== expectedChainId) {
    return false;
  }

  if (!isNonEmptyString(req.payee) || !isNonEmptyString(req.tokenAddress)) {
    return false;
  }

  if (!isNonEmptyString(req.nonce)) {
    return false;
  }

  if (typeof req.amount !== "bigint" || req.amount <= 0n) {
    return false;
  }

  if (!isFinitePositiveNumber(req.expiry)) {
    return false;
  }

  if (req.expiry <= nowMs) {
    return false;
  }

  return true;
}

/**
 * Runtime guard for X402Receipt.
 * Ensures receipts carry non-empty identifiers, parties, signature,
 * and a strictly positive amount before they are recorded.
 */
export function isValidX402Receipt(value: unknown): value is X402Receipt {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const receipt = value as Partial<X402Receipt>;

  if (
    !isNonEmptyString(receipt.receiptId) ||
    !isNonEmptyString(receipt.payer) ||
    !isNonEmptyString(receipt.payee) ||
    !isNonEmptyString(receipt.signature)
  ) {
    return false;
  }

  if (typeof receipt.amount !== "bigint" || receipt.amount <= 0n) {
    return false;
  }

  if (!isFinitePositiveNumber(receipt.timestamp)) {
    return false;
  }

  if (
    receipt.blockNumber !== undefined &&
    (typeof receipt.blockNumber !== "number" ||
      !Number.isFinite(receipt.blockNumber) ||
      receipt.blockNumber < 0)
  ) {
    return false;
  }

  return true;
}

/**
 * Runtime guard for AgentConfig.
 * Guards against empty identifiers/endpoints and non-positive thresholds or timeouts.
 */
export function isValidAgentConfig(value: unknown): value is AgentConfig {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const config = value as Partial<AgentConfig>;

  if (
    !isNonEmptyString(config.agentId) ||
    !isNonEmptyString(config.accountAddress) ||
    !isNonEmptyString(config.rpcEndpoint)
  ) {
    return false;
  }

  if (
    typeof config.settlementThreshold !== "bigint" ||
    config.settlementThreshold <= 0n
  ) {
    return false;
  }

  if (!isFinitePositiveNumber(config.timeoutMs)) {
    return false;
  }

  return true;
}

// Edge-case assertion: a requirement expiring exactly at `nowMs` is already
// expired and must be rejected (boundary is exclusive).
{
  const boundaryNow = 1_700_000_000_000;
  const expiringRequirement: X402PaymentRequirement = {
    scheme: "x402",
    network: "kite-testnet",
    chainId: KITE_TESTNET_CHAIN_ID,
    payee: "0xpayee",
    amount: 1n,
    tokenAddress: "0xtoken",
    nonce: "nonce-1",
    expiry: boundaryNow,
  };

  if (isValidX402PaymentRequirement(expiringRequirement, boundaryNow)) {
    throw new Error(
      "isValidX402PaymentRequirement must reject requirements expiring at nowMs"
    );
  }
}
