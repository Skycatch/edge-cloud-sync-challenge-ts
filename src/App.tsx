import { useEffect } from 'react';

interface RecordItem {
  id: string;
  status: 'pending' | 'synced' | 'failed';
  lastError?: string;
}

function SyncToolbar() {
  // TODO: Connect to useSyncStore
  const isSyncing = false;
  const autoSync = false;
  const triggerSync = () => {};
  const addMoreRecords = (_count: number) => {};
  const toggleAutoSync = () => {};

  useEffect(() => {
    // TODO: Wire Auto-Sync interval (every 2s) when autoSync is enabled
  }, [autoSync]);

  return (
    <div className="toolbar">
      <button onClick={() => triggerSync()}>
        {isSyncing ? 'Syncing...' : 'Sync Now'}
      </button>
      <button className="secondary" onClick={() => addMoreRecords(6)}>
        + Add 6 Records
      </button>
      <label className="toggle">
        <input
          type="checkbox"
          checked={autoSync}
          onChange={() => toggleAutoSync()}
        />
        Auto-Sync (every 2s)
      </label>
    </div>
  );
}

function PeakInFlightCard() {
  // TODO: Connect to useSyncStore (peakInFlight metric)
  const peakInFlight = 0;

  return (
    <div className="card">
      <div className="card-label">Peak In-Flight (max 1)</div>
      <div className="card-value">{peakInFlight}</div>
    </div>
  );
}

function MetricsGrid() {
  // TODO: Connect to useSyncStore (record counts & cloudStoredCount metric)
  const pendingCount = 0;
  const syncedCount = 0;
  const failedCount = 0;
  const cloudStoredCount = 0;

  return (
    <div className="grid">
      <div className="card">
        <div className="card-label">Pending (Edge)</div>
        <div className="card-value">{pendingCount}</div>
      </div>
      <div className="card">
        <div className="card-label">Synced (Edge)</div>
        <div className="card-value">{syncedCount}</div>
      </div>
      <div className="card">
        <div className="card-label">Failed (Edge)</div>
        <div className="card-value">{failedCount}</div>
      </div>
      <div className="card">
        <div className="card-label">Cloud Stored</div>
        <div className="card-value">{cloudStoredCount}</div>
      </div>
      <PeakInFlightCard />
    </div>
  );
}

function StatusBanner() {
  // TODO: Connect to useSyncStore (rateLimitMessage & lastError)
  const rateLimitMessage: string | null = null;
  const lastError: string | null = null;

  if (!rateLimitMessage && !lastError) {
    return null;
  }

  return <div className="banner">{rateLimitMessage ?? lastError}</div>;
}

function RecordTable() {
  // TODO: Connect to useSyncStore (pending, failed, synced records)
  const records: { pending: RecordItem[]; failed: RecordItem[]; synced: RecordItem[] } = {
    pending: [],
    failed: [],
    synced: [],
  };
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
