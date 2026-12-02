import type { EdgeRecord, EdgeRecordInput, EdgeSnapshot, PageResult } from './types.ts';

/**
 * Simulated local storage on an Edge device.
 */
export class EdgeStore {
  private _records: Map<string, EdgeRecord>;

  /** Operational metrics useful for debugging and testing */
  public metrics: {
    getAllPendingCalls: number;
    getPendingPageCalls: number;
    peakRecordsLoadedAtOnce: number;
  };

  constructor(initialRecords: EdgeRecordInput[] = []) {
    this._records = new Map();
    this.addRecords(initialRecords);

    this.metrics = {
      getAllPendingCalls: 0,
      getPendingPageCalls: 0,
      peakRecordsLoadedAtOnce: 0,
    };
  }

  /**
   * Adds new pending records to the local edge store.
   */
  addRecords(records: EdgeRecordInput[]): void {
    for (const rec of records) {
      this._records.set(rec.id, {
        deviceId: 'edge-01',
        timestamp: Date.now(),
        ...rec,
        status: 'pending',
      });
    }
  }

  /**
   * Loads ALL pending records into memory at once.
   * Convenient for small datasets, risky for large edge backlogs.
   */
  async getAllPending(): Promise<EdgeRecord[]> {
    this.metrics.getAllPendingCalls += 1;
    const pending: EdgeRecord[] = [];
    for (const rec of this._records.values()) {
      if (rec.status === 'pending') {
        pending.push({ ...rec });
      }
    }
    this.metrics.peakRecordsLoadedAtOnce = Math.max(
      this.metrics.peakRecordsLoadedAtOnce,
      pending.length
    );
    return pending;
  }

  /**
   * Loads pending records in pages to bound memory usage.
   */
  async getPendingPage(
    options: { cursor?: string | null; limit?: number } = {}
  ): Promise<PageResult> {
    const { cursor = null, limit = 50 } = options;
    this.metrics.getPendingPageCalls += 1;

    const allPending: EdgeRecord[] = [];
    for (const rec of this._records.values()) {
      if (rec.status === 'pending') {
        allPending.push(rec);
      }
    }

    let startIndex = 0;
    if (cursor !== null) {
      const idx = allPending.findIndex((r) => r.id === cursor);
      startIndex = idx === -1 ? allPending.length : idx + 1;
    }

    const slice = allPending.slice(startIndex, startIndex + limit).map((r) => ({ ...r }));
    const hasMore = startIndex + limit < allPending.length;
    const nextCursor = hasMore && slice.length > 0 ? slice[slice.length - 1].id : null;

    this.metrics.peakRecordsLoadedAtOnce = Math.max(
      this.metrics.peakRecordsLoadedAtOnce,
      slice.length
    );

    return { records: slice, nextCursor };
  }

  /**
   * Marks the given record IDs as successfully synced.
   */
  async markSynced(ids: string[]): Promise<void> {
    for (const id of ids) {
      const rec = this._records.get(id);
      if (rec) {
        rec.status = 'synced';
        delete rec.lastError;
      }
    }
  }

  /**
   * Marks the given record IDs as permanently failed (dead-lettered).
   */
  async markFailed(ids: string[], reason: string): Promise<void> {
    for (const id of ids) {
      const rec = this._records.get(id);
      if (rec) {
        rec.status = 'failed';
        rec.lastError = reason;
      }
    }
  }

  /**
   * Returns a snapshot of all records by status (for assertions/inspection).
   */
  getSnapshot(): EdgeSnapshot {
    const pending: EdgeRecord[] = [];
    const synced: EdgeRecord[] = [];
    const failed: EdgeRecord[] = [];
    for (const rec of this._records.values()) {
      if (rec.status === 'pending') pending.push({ ...rec });
      else if (rec.status === 'synced') synced.push({ ...rec });
      else if (rec.status === 'failed') failed.push({ ...rec });
    }
    return { pending, synced, failed };
  }
}
