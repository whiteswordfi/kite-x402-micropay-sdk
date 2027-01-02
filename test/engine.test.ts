import assert from "assert";
import { X402MicropaySdk } from "../src/core/engine";
import { X402PaymentHandler } from "../src/x402/client";
import { X402PaymentRequirement } from "../src/types";

/**
 * Asserts that an operation returned by the engine has the expected status
 * and a well-formed operation id (prefixed with "op_").
 *
 * Fails the current test run with a descriptive message when either the
 * status does not match `expectedStatus` or the id does not follow the
 * engine's `op_` id convention.
 *
 * @param op - The operation record to validate.
 * @param expectedStatus - The status string the operation must have
 *   (e.g. `"PENDING"` or `"VERIFIED"`).
 * @param label - Human-readable label used in assertion failure messages.
 */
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

/**
 * Asserts that a freshly generated x402 receipt is attributed to the expected
 * payer and passes verification against the original payment requirement.
 *
 * Both checks must pass: the receipt's `payer` must equal `expectedPayer`,
 * and `handler.verifyReceipt(receipt, requirement)` must return `true`.
 *
 * @param handler - The x402 payment handler used to verify the receipt.
 * @param receipt - The receipt produced by `handler.generateReceipt`.
 * @param requirement - The payment requirement the receipt should satisfy.
 * @param expectedPayer - The account address expected to appear as the payer.
 */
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

/**
 * Runs the end-to-end test suite for the kite-x402-micropay-sdk.
 *
 * Flow:
 * 1. Initialize the SDK engine with a mock account configuration.
 * 2. Submit an unverified operation and assert it starts in PENDING state.
 * 3. Generate and verify an x402 receipt against a payment requirement.
 * 4. Submit a receipt-backed operation and assert it becomes VERIFIED.
 * 5. Check aggregate engine stats reflect both recorded operations
 *    (`totalRecords === 2`, `verifiedCount === 1`).
 * 6. Assert that a receipt for an already-expired requirement is rejected.
 */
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

  // Aggregate stats should reflect both the pending and verified operations.
  const stats = engine.getStats();
  assert.strictEqual(stats.totalRecords, 2);
  assert.strictEqual(stats.verifiedCount, 1);

  // Test 4: Expired requirement should not verify
  const expiredRequirement: X402PaymentRequirement = {
    ...requirement,
    nonce: "nonce-0001",
    expiry: Date.now() - 60000,
  };
  const expiredReceipt = handler.generateReceipt(expiredRequirement);
  assert.ok(
    !handler.verifyReceipt(expiredReceipt, expiredRequirement),
    "receipt: verification should fail for an expired payment requirement"
  );

  console.log("✅ All kite-x402-micropay-sdk test assertions passed successfully!");
}

runTests();
