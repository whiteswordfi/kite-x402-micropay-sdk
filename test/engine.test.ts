import assert from "assert";
import { X402MicropaySdk } from "../src/core/engine";
import { X402PaymentHandler } from "../src/x402/client";
import { X402PaymentRequirement } from "../src/types";

function assertOperationStatus(
  op: { status: string; id: string },
  expectedStatus: string,
  label: string
): void {
  assert.strictEqual(
    op.status,
    expectedStatus,
    `${label}: expected status ${expectedStatus} but got ${op.status}`
  );
  assert.ok(op.id.startsWith("op_"), `${label}: expected op id to start with "op_"`);
}

function assertReceiptValid(
  handler: X402PaymentHandler,
  receipt: ReturnType<X402PaymentHandler["generateReceipt"]>,
  requirement: X402PaymentRequirement,
  expectedPayer: string
): void {
  assert.strictEqual(
    receipt.payer,
    expectedPayer,
    "receipt: payer should match the configured account address"
  );
  assert.ok(
    handler.verifyReceipt(receipt, requirement),
    "receipt: verification should succeed for a freshly generated receipt"
  );
}

function runTests() {
  console.log("Running test suite for kite-x402-micropay-sdk...");

  const config = {
    agentId: "test-agent-001",
    accountAddress: "0x1111111111111111111111111111111111111111",
    rpcEndpoint: "https://rpc-testnet.gokite.ai",
    settlementThreshold: 1000000n,
    timeoutMs: 5000,
  };

  const engine = new X402MicropaySdk(config, "mock-private-key-12345");
  engine.initialize();

  // Test 1: Operation processing
  const op = engine.processOperation({ action: "test_inference", query: "kite-protocol" });
  assertOperationStatus(op, "PENDING", "pending operation");

  // Test 2: x402 receipt generation & verification
  const handler = new X402PaymentHandler("test-key", config.accountAddress);
  const requirement: X402PaymentRequirement = {
    scheme: "x402",
    network: "kite-testnet",
    chainId: 2368,
    payee: "0x2222222222222222222222222222222222222222",
    amount: 500000n,
    tokenAddress: "0x0000000000000000000000000000000000000000",
    nonce: "nonce-9988",
    expiry: Date.now() + 60000,
  };

  const receipt = handler.generateReceipt(requirement);
  assertReceiptValid(handler, receipt, requirement, config.accountAddress);

  // Test 3: Verified operation processing
  const verifiedOp = engine.processOperation({ action: "paid_execution" }, receipt);
  assertOperationStatus(verifiedOp, "VERIFIED", "verified operation");

  const stats = engine.getStats();
  assert.strictEqual(stats.totalRecords, 2);
  assert.strictEqual(stats.verifiedCount, 1);

  console.log("✅ All kite-x402-micropay-sdk test assertions passed successfully!");
}

runTests();
