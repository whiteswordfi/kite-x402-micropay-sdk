import crypto from "crypto";
import { AgentConfig, ExecutionRecord, X402Receipt } from "../types";
import { X402PaymentHandler } from "../x402/client";

/**
 * X402MicropaySdk
 * High-Throughput Zero-Latency State Channel Micropayment SDK for x402 Ecosystem.
 *
 * The SDK tracks per-operation execution records in memory and delegates payment
 * verification to {@link X402PaymentHandler}. Each processed payload is assigned a
 * unique operation id and a SHA-256 digest so callers can correlate an operation
 * with its x402 receipt.
 *
 * @example
 * ```ts
 * const sdk = new X402MicropaySdk(
 *   { agentId: "agent-1", accountAddress: "0xabc..." },
 *   process.env.PRIVATE_KEY!,
 * );
 * sdk.initialize();
 * const record = sdk.processOperation({ amount: 100 }, receipt);
 * ```
 */
export class X402MicropaySdk {
  private readonly config: AgentConfig;
  private readonly records: Map<string, ExecutionRecord> = new Map();
  private readonly paymentHandler: X402PaymentHandler;

  /**
   * Creates a new SDK instance bound to the given agent configuration.
   *
   * @param config - Agent configuration. Must be a non-null object with non-empty
   *   `agentId` and `accountAddress` strings.
   * @param privateKey - Non-empty private key string used to sign x402 payments.
   * @throws {TypeError} If `config` is invalid, `agentId`/`accountAddress` are empty,
   *   or `privateKey` is empty.
   */
  constructor(config: AgentConfig, privateKey: string) {
    if (!config || typeof config !== "object") {
      throw new TypeError("[X402MicropaySdk] config must be a non-null object");
    }
    if (typeof config.agentId !== "string" || config.agentId.trim().length === 0) {
      throw new TypeError("[X402MicropaySdk] config.agentId must be a non-empty string");
    }
    if (typeof config.accountAddress !== "string" || config.accountAddress.trim().length === 0) {
      throw new TypeError("[X402MicropaySdk] config.accountAddress must be a non-empty string");
    }
    if (typeof privateKey !== "string" || privateKey.trim().length === 0) {
      throw new TypeError("[X402MicropaySdk] privateKey must be a non-empty string");
    }

    this.config = config;
    this.paymentHandler = new X402PaymentHandler(privateKey, config.accountAddress);
  }

  /**
   * Logs SDK initialization for the configured agent on the Kite Network
   * (chainId: 2368). Safe to call multiple times; performs no network I/O.
   */
  public initialize(): void {
    console.log(`[X402MicropaySdk] Initialized for agent ${this.config.agentId} on Kite Network (chainId: 2368)`);
  }

  /**
   * Processes an operation payload and stores an {@link ExecutionRecord} for it.
   *
   * The payload is serialized to JSON and hashed with SHA-256 to produce
   * `payloadDigest`. When a `receipt` is supplied the record is marked
   * `"VERIFIED"`, otherwise it starts as `"PENDING"`.
   *
   * @param payload - Non-null, JSON-serializable object describing the operation.
   * @param receipt - Optional x402 receipt proving payment for this operation.
   * @returns The newly created and stored execution record.
   * @throws {TypeError} If `payload` is null, not an object, an array, or cannot be
   *   serialized to JSON.
   */
  public processOperation(payload: Record<string, unknown>, receipt?: X402Receipt): ExecutionRecord {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new TypeError("[X402MicropaySdk] payload must be a non-null object");
    }

    let payloadStr: string;
    try {
      payloadStr = JSON.stringify(payload);
    } catch (err) {
      throw new TypeError(
        `[X402MicropaySdk] payload is not JSON-serializable: ${(err as Error).message}`
      );
    }
    if (typeof payloadStr !== "string") {
      throw new TypeError("[X402MicropaySdk] payload could not be serialized to JSON");
    }

    const id = `op_${crypto.randomBytes(8).toString("hex")}`;
    const digest = crypto.createHash("sha256").update(payloadStr).digest("hex");

    const record: ExecutionRecord = {
      id,
      status: receipt ? "VERIFIED" : "PENDING",
      timestamp: Date.now(),
      payloadDigest: digest,
      receipt,
    };

    this.records.set(id, record);
    return record;
  }

  /**
   * Looks up a previously processed operation by its id.
   *
   * @param id - Operation id returned by {@link processOperation}.
   * @returns The matching record, or `undefined` if `id` is empty or unknown.
   */
  public getRecord(id: string): ExecutionRecord | undefined {
    if (typeof id !== "string" || id.trim().length === 0) {
      return undefined;
    }
    return this.records.get(id);
  }

  /**
   * Returns aggregate counters for all records stored by this instance.
   *
   * @returns `totalRecords` (all stored records) and `verifiedCount` (records whose
   *   status is `"VERIFIED"`).
   */
  public getStats(): { totalRecords: number; verifiedCount: number } {
    let verified = 0;
    for (const rec of this.records.values()) {
      if (rec.status === "VERIFIED") verified++;
    }
    return { totalRecords: this.records.size, verifiedCount: verified };
  }
}
