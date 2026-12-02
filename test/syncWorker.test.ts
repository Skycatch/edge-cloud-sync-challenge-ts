import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EdgeStore } from '../src/sync/edgeStore.ts';
import { CloudApi } from '../src/sync/cloudApi.ts';
import { SyncWorker } from '../src/sync/syncWorker.ts';
import type { EdgeRecordInput } from '../src/sync/types.ts';

function makeRecords(count: number, payloadSize = 20): EdgeRecordInput[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `rec-${String(i + 1).padStart(3, '0')}`,
    payload: {
      seq: i + 1,
      data: 'x'.repeat(payloadSize),
    },
  }));
}

describe('SyncWorker', () => {
  it('syncs a small set of pending records successfully', async () => {
    const store = new EdgeStore(makeRecords(3));
    const api = new CloudApi({ latencyMs: 5, maxInFlight: 3 });
    const worker = new SyncWorker(store, api, { batchSize: 2 });

    const result = await worker.sync();

    assert.equal(result.syncedCount, 3);
    assert.equal(result.failedCount, 0);
    assert.equal(api.storedRecords.length, 3);
    assert.equal(store.getSnapshot().synced.length, 3);
    assert.equal(store.getSnapshot().pending.length, 0);
  });

  it('does nothing when there are no pending records', async () => {
    const store = new EdgeStore([]);
    const api = new CloudApi({ latencyMs: 5 });
    const worker = new SyncWorker(store, api);

    const result = await worker.sync();

    assert.deepEqual(result, { syncedCount: 0, failedCount: 0 });
    assert.equal(api.metrics.totalRequests, 0);
  });

  it('uploads many batches without exceeding CloudApi concurrency limits', async () => {
    const store = new EdgeStore(makeRecords(12));
    const api = new CloudApi({ latencyMs: 15, maxInFlight: 3 });
    const worker = new SyncWorker(store, api, { batchSize: 2 });

    const result = await worker.sync();

    assert.equal(result.syncedCount, 12);
    assert.equal(result.failedCount, 0);
    assert.equal(api.storedRecords.length, 12);
    assert.ok(
      api.metrics.peakInFlight <= 3,
      `Expected peakInFlight <= 3, got ${api.metrics.peakInFlight}`
    );
    assert.equal(api.metrics.statusCounts[503] ?? 0, 0);
  });

  it('retries transient failures without creating duplicate records in the cloud', async () => {
    const store = new EdgeStore(makeRecords(4));
    const api = new CloudApi({
      latencyMs: 5,
      maxInFlight: 2,
      failAfterWriteRecordIds: ['rec-001'],
    });
    const worker = new SyncWorker(store, api, { batchSize: 2, maxRetries: 2 });

    const result = await worker.sync();

    assert.equal(result.syncedCount, 4);
    assert.equal(result.failedCount, 0);
    assert.equal(
      api.storedRecords.length,
      4,
      `Expected 4 stored records (no duplicates), got ${api.storedRecords.length}`
    );
  });

  it('does not retry 400 validation errors and does not mark failed records as synced', async () => {
    const store = new EdgeStore(makeRecords(4));
    const api = new CloudApi({
      latencyMs: 5,
      maxInFlight: 2,
      invalidRecordIds: ['rec-002'],
    });
    const worker = new SyncWorker(store, api, { batchSize: 2, maxRetries: 3 });

    const result = await worker.sync();

    // Batch 1 (rec-001, rec-002) hits a 400 validation error; Batch 2 (rec-003, rec-004) succeeds.
    // Valid records should be synced; invalid/failed records must NOT be marked synced.
    const snapshot = store.getSnapshot();
    assert.equal(
      api.metrics.statusCounts[400] ?? 0,
      1,
      `Expected 400 error not to be retried (1 attempt), got ${api.metrics.statusCounts[400]}`
    );
    assert.ok(
      !snapshot.synced.some((r) => r.id === 'rec-002'),
      'Invalid record rec-002 must not be marked as synced'
    );
    assert.ok(
      snapshot.synced.some((r) => r.id === 'rec-003') &&
        snapshot.synced.some((r) => r.id === 'rec-004'),
      'Valid records rec-003 and rec-004 should be marked as synced'
    );
    assert.ok(result.failedCount >= 1, 'Expected failedCount >= 1');
  });
});
