export type RecordStatus = 'pending' | 'synced' | 'failed';

export interface EdgeRecordInput {
  id: string;
  deviceId?: string;
  timestamp?: number;
  payload: Record<string, unknown>;
}

export interface EdgeRecord {
  id: string;
  deviceId: string;
  timestamp: number;
  payload: Record<string, unknown>;
  status: RecordStatus;
  lastError?: string;
}

export interface EdgeSnapshot {
  pending: EdgeRecord[];
  synced: EdgeRecord[];
  failed: EdgeRecord[];
}

export interface PageResult {
  records: EdgeRecord[];
  nextCursor: string | null;
}

export interface RateLimitConfig {
  maxRequestsPerWindow: number;
  windowMs: number;
  retryAfterMs: number;
}

export interface CloudApiOptions {
  latencyMs?: number;
  maxInFlight?: number;
  failOnceBatchNumbers?: number[];
  failAfterWriteRecordIds?: string[];
  invalidRecordIds?: string[];
  maxBatchSize?: number;
  maxBatchBytes?: number;
  rateLimit?: RateLimitConfig | null;
}

export interface UploadBatchOptions {
  idempotencyKey?: string;
}

export interface UploadBatchResult {
  acceptedIds: string[];
  duplicate: boolean;
}

export interface SyncWorkerOptions {
  batchSize?: number;
  maxRetries?: number;
  concurrency?: number;
  pageSize?: number;
  onStatusChange?: (event: { type: string; message?: string; retryAfterMs?: number }) => void;
}

export interface SyncResult {
  syncedCount: number;
  failedCount: number;
}
