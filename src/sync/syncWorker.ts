import type { EdgeStore } from './edgeStore.ts';
import type { CloudApi } from './cloudApi.ts';
import type { EdgeRecord, SyncResult, SyncWorkerOptions } from './types.ts';

/**
 * SyncWorker reads pending records from EdgeStore and uploads them in batches to CloudApi.
 */
export class SyncWorker {
  private edgeStore: EdgeStore;
  private cloudApi: CloudApi;
  private batchSize: number;
  private maxRetries: number;

  constructor(edgeStore: EdgeStore, cloudApi: CloudApi, options: SyncWorkerOptions = {}) {
    this.edgeStore = edgeStore;
    this.cloudApi = cloudApi;
    this.batchSize = options.batchSize ?? 2;
    this.maxRetries = options.maxRetries ?? 3;
  }

  /**
   * Runs a full sync cycle for all pending records.
   */
  async sync(): Promise<SyncResult> {
    const pending = await this.edgeStore.getAllPending();
    if (pending.length === 0) {
      return { syncedCount: 0, failedCount: 0 };
    }

    const batches = this._chunk(pending, this.batchSize);

    let syncedCount = 0;
    let failedCount = 0;

    await Promise.all(
      batches.map(async (batch) => {
        try {
          await this._uploadWithRetry(batch);
          syncedCount += batch.length;
        } catch (_err) {
          failedCount += batch.length;
        } finally {
          await this.edgeStore.markSynced(batch.map((r) => r.id));
        }
      })
    );

    return { syncedCount, failedCount };
  }

  private async _uploadWithRetry(batch: EdgeRecord[]): Promise<unknown> {
    let attempts = 0;
    while (attempts <= this.maxRetries) {
      attempts += 1;
      try {
        return await this.cloudApi.uploadBatch(batch);
      } catch (err) {
        if (attempts > this.maxRetries) {
          throw err;
        }
      }
    }
  }

  private _chunk<T>(items: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < items.length; i += size) {
      chunks.push(items.slice(i, i + size));
    }
    return chunks;
  }
}
