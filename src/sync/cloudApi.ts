import type {
  CloudApiOptions,
  EdgeRecord,
  RateLimitConfig,
  UploadBatchOptions,
  UploadBatchResult,
} from './types.ts';

export class CloudApiError extends Error {
  public status: number;
  public retryAfterMs?: number;
  public invalidIds?: string[];

  constructor(
    message: string,
    status: number,
    details: { retryAfterMs?: number; invalidIds?: string[] } = {}
  ) {
    super(message);
    this.name = 'CloudApiError';
    this.status = status;
    if (details.retryAfterMs !== undefined) {
      this.retryAfterMs = details.retryAfterMs;
    }
    if (details.invalidIds !== undefined) {
      this.invalidIds = details.invalidIds;
    }
  }
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const utf8ByteLength = (str: string): number => new TextEncoder().encode(str).length;

/**
 * Simulated remote Cloud API that accepts record uploads in batches.
 */
export class CloudApi {
  public latencyMs: number;
  public maxInFlight: number;
  public failOnceBatchNumbers: Set<number>;
  public failAfterWriteRecordIds: Set<string>;
  public invalidRecordIds: Set<string>;
  public maxBatchSize: number;
  public maxBatchBytes: number;
  public rateLimit: RateLimitConfig | null;

  private _inFlight: number;
  private _requestTimestamps: number[];
  private _idempotencyCache: Map<string, string[]>;

  /** Stored records in the cloud (duplicates appear if uploaded twice without an idempotencyKey) */
  public storedRecords: EdgeRecord[];

  /** Metrics for tests and observability */
  public metrics: {
    totalRequests: number;
    peakInFlight: number;
    statusCounts: Record<number, number>;
    deduplicatedRequests: number;
  };

  constructor(options: CloudApiOptions = {}) {
    this.latencyMs = options.latencyMs ?? 15;
    this.maxInFlight = options.maxInFlight ?? 3;
    this.failOnceBatchNumbers = new Set(options.failOnceBatchNumbers ?? []);
    this.failAfterWriteRecordIds = new Set(options.failAfterWriteRecordIds ?? []);
    this.invalidRecordIds = new Set(options.invalidRecordIds ?? []);
    this.maxBatchSize = options.maxBatchSize ?? Infinity;
    this.maxBatchBytes = options.maxBatchBytes ?? Infinity;
    this.rateLimit = options.rateLimit ?? null;

    this._inFlight = 0;
    this._requestTimestamps = [];
    this._idempotencyCache = new Map();
    this.storedRecords = [];

    this.metrics = {
      totalRequests: 0,
      peakInFlight: 0,
      statusCounts: {},
      deduplicatedRequests: 0,
    };
  }

  private _recordStatus(status: number): void {
    this.metrics.statusCounts[status] = (this.metrics.statusCounts[status] ?? 0) + 1;
  }

  /**
   * Uploads a batch of records to the cloud.
   */
  async uploadBatch(
    records: EdgeRecord[],
    options: UploadBatchOptions = {}
  ): Promise<UploadBatchResult> {
    this.metrics.totalRequests += 1;
    const reqNumber = this.metrics.totalRequests;

    this._inFlight += 1;
    this.metrics.peakInFlight = Math.max(this.metrics.peakInFlight, this._inFlight);

    try {
      // 1. Concurrency / overload protection
      if (this._inFlight > this.maxInFlight) {
        this._recordStatus(503);
        throw new CloudApiError(
          `Service overloaded: ${this._inFlight} concurrent requests (max ${this.maxInFlight})`,
          503
        );
      }

      // 2. Rate limiting (when enabled)
      if (this.rateLimit) {
        const now = Date.now();
        const cutoff = now - this.rateLimit.windowMs;
        this._requestTimestamps = this._requestTimestamps.filter((ts) => ts > cutoff);
        if (this._requestTimestamps.length >= this.rateLimit.maxRequestsPerWindow) {
          this._recordStatus(429);
          throw new CloudApiError('Rate limit exceeded', 429, {
            retryAfterMs: this.rateLimit.retryAfterMs,
          });
        }
        this._requestTimestamps.push(now);
      }

      // 3. Batch size / payload byte limits (when enabled)
      if (records.length > this.maxBatchSize) {
        this._recordStatus(413);
        throw new CloudApiError(
          `Batch has ${records.length} records, exceeding maxBatchSize (${this.maxBatchSize})`,
          413
        );
      }

      const payloadBytes = utf8ByteLength(JSON.stringify(records));
      if (payloadBytes > this.maxBatchBytes) {
        this._recordStatus(413);
        throw new CloudApiError(
          `Batch payload is ${payloadBytes} bytes, exceeding maxBatchBytes (${this.maxBatchBytes})`,
          413
        );
      }

      // Simulate network round-trip
      await delay(this.latencyMs);

      // 4. Permanent validation error (400 Bad Request)
      const invalidIds = records
        .filter((r) => this.invalidRecordIds.has(r.id))
        .map((r) => r.id);
      if (invalidIds.length > 0) {
        this._recordStatus(400);
        throw new CloudApiError(`Validation failed for records: ${invalidIds.join(', ')}`, 400, {
          invalidIds,
        });
      }

      // 5. Simulated transient 503 failure on specific request numbers
      if (this.failOnceBatchNumbers.has(reqNumber)) {
        this.failOnceBatchNumbers.delete(reqNumber);
        this._recordStatus(503);
        throw new CloudApiError('Transient upstream failure', 503);
      }

      // 6. Idempotency check
      const { idempotencyKey } = options;
      if (idempotencyKey && this._idempotencyCache.has(idempotencyKey)) {
        this.metrics.deduplicatedRequests += 1;
        this._recordStatus(200);
        return {
          acceptedIds: this._idempotencyCache.get(idempotencyKey)!,
          duplicate: true,
        };
      }

      // 7. Persist records
      const acceptedIds = records.map((r) => r.id);
      for (const rec of records) {
        this.storedRecords.push({ ...rec });
      }
      if (idempotencyKey) {
        this._idempotencyCache.set(idempotencyKey, acceptedIds);
      }

      // 8. Simulated connection drop AFTER server persisted the write (502)
      const triggerFailAfterWrite = records.find((r) => this.failAfterWriteRecordIds.has(r.id));
      if (triggerFailAfterWrite) {
        this.failAfterWriteRecordIds.delete(triggerFailAfterWrite.id);
        this._recordStatus(502);
        throw new CloudApiError('Gateway timeout after write', 502);
      }

      this._recordStatus(200);
      return { acceptedIds, duplicate: false };
    } finally {
      this._inFlight -= 1;
    }
  }
}
