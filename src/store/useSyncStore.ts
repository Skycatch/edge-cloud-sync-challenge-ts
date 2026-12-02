import { create } from 'zustand';
import { EdgeStore } from '../sync/edgeStore.ts';
import { CloudApi } from '../sync/cloudApi.ts';
import { SyncWorker } from '../sync/syncWorker.ts';
import type { EdgeRecordInput, EdgeSnapshot } from '../sync/types.ts';

let nextRecordSeq = 1;

function createDemoRecords(count: number): EdgeRecordInput[] {
  return Array.from({ length: count }, () => {
    const seq = nextRecordSeq++;
    return {
      id: `rec-${String(seq).padStart(3, '0')}`,
      payload: { seq, data: 'x'.repeat(40) },
    };
  });
}

const edgeStore = new EdgeStore(createDemoRecords(10));
const cloudApi = new CloudApi({
  latencyMs: 120,
  maxInFlight: 3,
  failAfterWriteRecordIds: ['rec-001'],
  invalidRecordIds: ['rec-004'],
});
const syncWorker = new SyncWorker(edgeStore, cloudApi, { batchSize: 2, maxRetries: 3 });

export interface SyncStoreState {
  records: EdgeSnapshot;
  syncStatus: {
    isSyncing: boolean;
    lastError: string | null;
    rateLimitMessage: string | null;
    lastRunSynced: number;
    lastRunFailed: number;
  };
  metrics: {
    totalRequests: number;
    peakInFlight: number;
    cloudStoredCount: number;
    deduplicatedRequests: number;
  };
  config: {
    autoSync: boolean;
  };
  addMoreRecords: (count?: number) => void;
  toggleAutoSync: () => void;
  triggerSync: () => Promise<void>;
}

function readMetrics(): SyncStoreState['metrics'] {
  return {
    totalRequests: cloudApi.metrics.totalRequests,
    peakInFlight: cloudApi.metrics.peakInFlight,
    cloudStoredCount: cloudApi.storedRecords.length,
    deduplicatedRequests: cloudApi.metrics.deduplicatedRequests,
  };
}

export const useSyncStore = create<SyncStoreState>((set, get) => ({
  records: edgeStore.getSnapshot(),
  syncStatus: {
    isSyncing: false,
    lastError: null,
    rateLimitMessage: null,
    lastRunSynced: 0,
    lastRunFailed: 0,
  },
  metrics: readMetrics(),
  config: {
    autoSync: false,
  },

  addMoreRecords: (count = 6) => {
    edgeStore.addRecords(createDemoRecords(count));
    set({ records: edgeStore.getSnapshot() });
  },

  toggleAutoSync: () => {
    const current = get().config.autoSync;
    set((state) => ({
      config: { ...state.config, autoSync: !current },
    }));
  },

  triggerSync: async () => {
    set((state) => ({
      syncStatus: {
        ...state.syncStatus,
        isSyncing: true,
        lastError: null,
      },
    }));

    const result = await syncWorker.sync();

    set((state) => ({
      records: edgeStore.getSnapshot(),
      metrics: readMetrics(),
      syncStatus: {
        ...state.syncStatus,
        isSyncing: false,
        lastRunSynced: result.syncedCount,
        lastRunFailed: result.failedCount,
      },
    }));
  },
}));
