import { create } from 'zustand';

export type RecordStatus = 'pending' | 'synced' | 'failed';

export interface SyncRecord {
  id: string;
  deviceId: string;
  timestamp: number;
  payload: Record<string, unknown>;
  status: RecordStatus;
  lastError?: string;
}

export interface RecordBuckets {
  pending: SyncRecord[];
  synced: SyncRecord[];
  failed: SyncRecord[];
}

export interface SyncStoreState {
  records: RecordBuckets;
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
  };
  config: {
    autoSync: boolean;
  };
  addMoreRecords: (count?: number) => void;
  toggleAutoSync: () => void;
  triggerSync: () => Promise<void>;
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const INVALID_RECORD_IDS = new Set(['rec-004']);
let nextRecordSeq = 1;
let activeInFlight = 0;

function createMockRecords(count: number): SyncRecord[] {
  return Array.from({ length: count }, () => {
    const seq = nextRecordSeq++;
    return {
      id: `rec-${String(seq).padStart(3, '0')}`,
      deviceId: 'edge-01',
      timestamp: Date.now(),
      payload: { seq, data: 'x'.repeat(40) },
      status: 'pending',
    };
  });
}

export const useSyncStore = create<SyncStoreState>((set, get) => ({
  records: {
    pending: createMockRecords(10),
    synced: [],
    failed: [],
  },
  syncStatus: {
    isSyncing: false,
    lastError: null,
    rateLimitMessage: null,
    lastRunSynced: 0,
    lastRunFailed: 0,
  },
  metrics: {
    totalRequests: 0,
    peakInFlight: 0,
    cloudStoredCount: 0,
  },
  config: {
    autoSync: false,
  },

  addMoreRecords: (count = 6) => {
    const incoming = createMockRecords(count);
    set((state) => ({
      records: {
        ...state.records,
        pending: [...state.records.pending, ...incoming],
      },
    }));
  },

  toggleAutoSync: () => {
    const current = get().config.autoSync;
    set((state) => ({
      config: { ...state.config, autoSync: !current },
    }));
  },

  triggerSync: async () => {
    const pendingSnapshot = get().records.pending;
    if (pendingSnapshot.length === 0) {
      return;
    }

    activeInFlight += 1;
    const peakInFlight = Math.max(get().metrics.peakInFlight, activeInFlight);

    set((state) => ({
      syncStatus: {
        ...state.syncStatus,
        isSyncing: true,
        lastError: null,
      },
      metrics: {
        ...state.metrics,
        totalRequests: state.metrics.totalRequests + 1,
        peakInFlight,
      },
    }));

    // Simulate network latency to Cloud API
    await delay(350);

    activeInFlight -= 1;

    const newlySynced: SyncRecord[] = [];
    const newlyFailed: SyncRecord[] = [];

    for (const rec of pendingSnapshot) {
      if (INVALID_RECORD_IDS.has(rec.id)) {
        newlyFailed.push({
          ...rec,
          status: 'failed',
          lastError: 'Validation failed: invalid payload',
        });
      } else {
        newlySynced.push({
          ...rec,
          status: 'synced',
        });
      }
    }

    const processedIds = new Set(pendingSnapshot.map((r) => r.id));

    set((state) => ({
      records: {
        pending: state.records.pending.filter((r) => !processedIds.has(r.id)),
        synced: [...state.records.synced, ...newlySynced],
        failed: [...state.records.failed, ...newlyFailed],
      },
      metrics: {
        ...state.metrics,
        cloudStoredCount: state.metrics.cloudStoredCount + newlySynced.length,
      },
      syncStatus: {
        ...state.syncStatus,
        isSyncing: false,
        lastRunSynced: newlySynced.length,
        lastRunFailed: newlyFailed.length,
      },
    }));
  },
}));
