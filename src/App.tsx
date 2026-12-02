import { useEffect } from 'react';
import { useSyncStore } from './store/useSyncStore.ts';

function SyncToolbar() {
  const store = useSyncStore();

  useEffect(() => {
    if (store.config.autoSync) {
      setInterval(() => {
        store.triggerSync();
      }, 2000);
    }
  }, [store.config.autoSync]);

  return (
    <div className="toolbar">
      <button onClick={() => store.triggerSync()}>
        {store.syncStatus.isSyncing ? 'Syncing...' : 'Sync Now'}
      </button>
      <button className="secondary" onClick={() => store.addMoreRecords(6)}>
        + Add 6 Records
      </button>
      <label className="toggle">
        <input
          type="checkbox"
          checked={store.config.autoSync}
          onChange={() => store.toggleAutoSync()}
        />
        Auto-Sync (every 2s)
      </label>
    </div>
  );
}

function PeakInFlightCard() {
  const metrics = useSyncStore((state) => state.metrics);

  return (
    <div className="card">
      <div className="card-label">Peak In-Flight (max 3)</div>
      <div className="card-value">{metrics.peakInFlight}</div>
    </div>
  );
}

function MetricsGrid() {
  const records = useSyncStore((state) => state.records);
  const metrics = useSyncStore((state) => state.metrics);

  return (
    <div className="grid">
      <div className="card">
        <div className="card-label">Pending (Edge)</div>
        <div className="card-value">{records.pending.length}</div>
      </div>
      <div className="card">
        <div className="card-label">Synced (Edge)</div>
        <div className="card-value">{records.synced.length}</div>
      </div>
      <div className="card">
        <div className="card-label">Failed (Edge)</div>
        <div className="card-value">{records.failed.length}</div>
      </div>
      <div className="card">
        <div className="card-label">Cloud Stored</div>
        <div className="card-value">{metrics.cloudStoredCount}</div>
      </div>
      <PeakInFlightCard />
    </div>
  );
}

function StatusBanner() {
  const syncStatus = useSyncStore((state) => state.syncStatus);

  if (!syncStatus.rateLimitMessage && !syncStatus.lastError) {
    return null;
  }

  return (
    <div className="banner">
      {syncStatus.rateLimitMessage ?? syncStatus.lastError}
    </div>
  );
}

function RecordTable() {
  const records = useSyncStore((state) => state.records);
  const all = [...records.pending, ...records.failed, ...records.synced].sort((a, b) =>
    a.id.localeCompare(b.id)
  );

  return (
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Status</th>
          <th>Last Error</th>
        </tr>
      </thead>
      <tbody>
        {all.map((rec) => (
          <tr key={rec.id}>
            <td>{rec.id}</td>
            <td>
              <span className={`badge ${rec.status}`}>{rec.status}</span>
            </td>
            <td>{rec.lastError ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function App() {
  return (
    <div className="app">
      <header>
        <h1>Edge-to-Cloud Sync Monitor</h1>
      </header>
      <SyncToolbar />
      <StatusBanner />
      <MetricsGrid />
      <RecordTable />
    </div>
  );
}
