import React, { useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Dialog } from 'primereact/dialog';
import { Tag } from 'primereact/tag';
import { Button } from 'primereact/button';
import { Checkbox } from 'primereact/checkbox';
import { AuthContext } from '../../context/AuthContext';
import { AdminBackupSkeleton } from '../../Components/Skeletons/PageSkeletons';
import { formatDate } from '../../utils/dateFormatter';

interface CollectionStatus {
  key: string;
  label: string;
  group: string;
  description: string;
  icon: string;
  count: number;
  sensitive: boolean;
}

interface SnapshotInfo {
  filename: string;
  fileId?: string;
  storage?: 'gdrive' | 'local';
  format?: 'ndjson-gz' | 'json';
  sizeBytes: number;
  createdAt: string;
  createdBy: string;
  note: string;
  totalDocuments: number;
  collectionCounts: Record<string, number>;
  dbName: string;
}

interface StorageStatus {
  provider: 'gdrive' | 'local';
  folderId: string | null;
  folderName: string | null;
  authMode: 'oauth' | 'service-account' | null;
  cloudConfigured: boolean;
  cloudError: string | null;
}

interface ScheduleStatus {
  autoEnabled: boolean;
  cronSchedule: string;
  timezone: string;
  retentionCount: number;
}

interface RestoreResultItem {
  key: string;
  label: string;
  totalInBackup: number;
  inserted: number;
  skipped: number;
  deleted: number;
  error?: string;
}

interface UploadPreview {
  file: File;
  meta: {
    app?: string;
    dbName?: string;
    createdAt?: string;
    createdBy?: string;
    note?: string;
    totalDocuments?: number;
    collectionCounts?: Record<string, number>;
  };
  availableKeys: string[];
}

const formatBytes = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

const notify = (severity: 'success' | 'info' | 'warn' | 'error', summary: string, detail: string) => {
  if (typeof (window as any).showToast === 'function') {
    (window as any).showToast(severity, summary, detail);
  }
};

const DatabaseBackup: React.FC = () => {
  const auth = useContext(AuthContext);
  const backendUrl = import.meta.env.VITE_BACKEND_URL;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [creatingSnapshot, setCreatingSnapshot] = useState<boolean>(false);
  const [downloadingLive, setDownloadingLive] = useState<boolean>(false);
  const [restoring, setRestoring] = useState<boolean>(false);

  const [dbName, setDbName] = useState<string>('');
  const [dbConnected, setDbConnected] = useState<boolean>(false);
  const [totalDocuments, setTotalDocuments] = useState<number>(0);
  const [collections, setCollections] = useState<CollectionStatus[]>([]);
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatus | null>(null);
  const [scheduleStatus, setScheduleStatus] = useState<ScheduleStatus | null>(null);

  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [snapshotNote, setSnapshotNote] = useState<string>('');

  const [uploadPreview, setUploadPreview] = useState<UploadPreview | null>(null);
  const [uploadMode, setUploadMode] = useState<'merge' | 'replace'>('merge');
  const [uploadSelectedKeys, setUploadSelectedKeys] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [restoreDialogVisible, setRestoreDialogVisible] = useState<boolean>(false);
  const [restoreSource, setRestoreSource] = useState<'snapshot' | 'upload'>('snapshot');
  const [targetSnapshot, setTargetSnapshot] = useState<SnapshotInfo | null>(null);
  const [snapshotRestoreMode, setSnapshotRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [snapshotRestoreKeys, setSnapshotRestoreKeys] = useState<string[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<SnapshotInfo | null>(null);

  const [reportVisible, setReportVisible] = useState<boolean>(false);
  const [reportMessage, setReportMessage] = useState<string>('');
  const [reportMode, setReportMode] = useState<'merge' | 'replace'>('merge');
  const [reportResults, setReportResults] = useState<RestoreResultItem[]>([]);
  const [reportTotals, setReportTotals] = useState<{ inserted: number; skipped: number; deleted: number }>({
    inserted: 0,
    skipped: 0,
    deleted: 0,
  });

  const authConfig = useMemo(() => ({
    headers: { Authorization: `Bearer ${auth?.token}` },
    withCredentials: true,
  }), [auth?.token]);

  const fetchStatus = useCallback(async (silent = false) => {
    if (!auth?.token) {
      setLoading(false);
      return;
    }
    try {
      if (!silent) setLoading(true);
      const res = await axios.get(`${backendUrl}/api/admin/backup/status`, authConfig);
      if (res.data.success) {
        const cols: CollectionStatus[] = res.data.collections || [];
        setDbName(res.data.dbName || 'Unknown');
        setDbConnected(Boolean(res.data.dbConnected));
        setTotalDocuments(res.data.totalDocuments || 0);
        setCollections(cols);
        setSnapshots(res.data.snapshots || []);
        setLastBackupAt(res.data.lastBackupAt || null);
        setStorageStatus(res.data.storage || null);
        setScheduleStatus(res.data.schedule || null);
        setSelectedKeys((prev) => (prev.length === 0 ? cols.map((c) => c.key) : prev));
      }
    } catch (err: any) {
      notify('error', 'Backup Status Error', err?.response?.data?.message || 'Could not load database backup status.');
    } finally {
      setLoading(false);
    }
  }, [auth?.token, backendUrl, authConfig]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const groupedCollections = useMemo(() => {
    const groups: Record<string, CollectionStatus[]> = {};
    for (const col of collections) {
      if (!groups[col.group]) groups[col.group] = [];
      groups[col.group].push(col);
    }
    return groups;
  }, [collections]);

  const selectedDocCount = useMemo(() => {
    const set = new Set(selectedKeys);
    return collections.filter((c) => set.has(c.key)).reduce((s, c) => s + c.count, 0);
  }, [collections, selectedKeys]);

  const toggleCollection = (key: string) => {
    setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleCreateSnapshot = async () => {
    if (selectedKeys.length === 0) {
      notify('warn', 'No Collections Selected', 'Please select at least one collection to back up.');
      return;
    }
    try {
      setCreatingSnapshot(true);
      const res = await axios.post(
        `${backendUrl}/api/admin/backup/create`,
        {
          collections: selectedKeys,
          note: snapshotNote.trim() || `Full backup (${selectedKeys.length} collections)`,
        },
        authConfig
      );
      if (res.data.success) {
        notify('success', 'Snapshot Saved', res.data.message || 'Database snapshot saved successfully!');
        setSnapshotNote('');
        await fetchStatus(true);
      }
    } catch (err: any) {
      notify('error', 'Backup Failed', err?.response?.data?.message || 'Failed to create server snapshot.');
    } finally {
      setCreatingSnapshot(false);
    }
  };

  const handleDownloadLiveBackup = async () => {
    if (selectedKeys.length === 0) {
      notify('warn', 'No Collections Selected', 'Please select at least one collection to download.');
      return;
    }
    try {
      setDownloadingLive(true);
      const params = new URLSearchParams();
      params.set('collections', selectedKeys.join(','));
      if (snapshotNote.trim()) params.set('note', snapshotNote.trim());

      const res = await axios.get(`${backendUrl}/api/admin/backup/download?${params.toString()}`, {
        ...authConfig,
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `tastyhub-backup-${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      notify('success', 'Download Complete', 'Live database backup downloaded safely.');
    } catch (err: any) {
      notify('error', 'Download Failed', err?.response?.data?.message || 'Could not download backup file.');
    } finally {
      setDownloadingLive(false);
    }
  };

  const handleDownloadSnapshot = async (snap: SnapshotInfo) => {
    try {
      const storageQuery = snap.storage ? `?storage=${encodeURIComponent(snap.storage)}` : '';
      const res = await axios.get(
        `${backendUrl}/api/admin/backup/snapshots/${encodeURIComponent(snap.filename)}/download${storageQuery}`,
        { ...authConfig, responseType: 'blob' }
      );
      const mimeType = snap.filename.endsWith('.gz') ? 'application/gzip' : 'application/json';
      const url = window.URL.createObjectURL(new Blob([res.data], { type: mimeType }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', snap.filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      notify('success', 'Snapshot Downloaded', `Downloaded ${snap.filename}`);
    } catch (err: any) {
      notify('error', 'Download Failed', err?.response?.data?.message || 'Could not download snapshot.');
    }
  };

  const handleDeleteSnapshot = async () => {
    if (!deleteTarget) return;
    try {
      const storageQuery = deleteTarget.storage ? `?storage=${encodeURIComponent(deleteTarget.storage)}` : '';
      const res = await axios.delete(
        `${backendUrl}/api/admin/backup/snapshots/${encodeURIComponent(deleteTarget.filename)}${storageQuery}`,
        authConfig
      );
      if (res.data.success) {
        notify('success', 'Snapshot Deleted', res.data.message || 'Snapshot removed.');
        setDeleteTarget(null);
        await fetchStatus(true);
      }
    } catch (err: any) {
      notify('error', 'Delete Failed', err?.response?.data?.message || 'Could not delete snapshot.');
    }
  };

  const processUploadFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.json')) {
      notify('warn', 'Invalid File', 'Please select a TastyHub .json backup file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = String(e.target?.result || '');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || !parsed.collections || typeof parsed.collections !== 'object') {
          notify('error', 'Invalid Backup File', 'File does not contain a valid "collections" backup object.');
          return;
        }
        const availableKeys = Object.keys(parsed.collections);
        const counts: Record<string, number> = {};
        let computedTotal = 0;
        for (const k of availableKeys) {
          const c = Array.isArray(parsed.collections[k]) ? parsed.collections[k].length : 0;
          counts[k] = c;
          computedTotal += c;
        }
        setUploadPreview({
          file,
          meta: {
            app: parsed.meta?.app || 'TastyHub',
            dbName: parsed.meta?.dbName || 'Unknown',
            createdAt: parsed.meta?.createdAt,
            createdBy: parsed.meta?.createdBy || 'Unknown',
            note: parsed.meta?.note || 'Uploaded JSON backup',
            totalDocuments: parsed.meta?.totalDocuments ?? computedTotal,
            collectionCounts: parsed.meta?.collectionCounts || counts,
          },
          availableKeys,
        });
        setUploadSelectedKeys(availableKeys);
        notify('info', 'Backup Ready', `Loaded ${availableKeys.length} collections (${computedTotal} docs).`);
      } catch {
        notify('error', 'Parse Error', 'Could not parse JSON file. Please verify the backup file.');
      }
    };
    reader.readAsText(file);
  };

  const openSnapshotRestoreDialog = (snap: SnapshotInfo) => {
    setRestoreSource('snapshot');
    setTargetSnapshot(snap);
    setSnapshotRestoreMode('merge');
    setSnapshotRestoreKeys(Object.keys(snap.collectionCounts || {}));
    setRestoreDialogVisible(true);
  };

  const openUploadRestoreConfirm = () => {
    if (!uploadPreview) return;
    if (uploadSelectedKeys.length === 0) {
      notify('warn', 'No Collections Selected', 'Select at least one collection to restore.');
      return;
    }
    setRestoreSource('upload');
    setSnapshotRestoreMode(uploadMode);
    setRestoreDialogVisible(true);
  };

  const executeRestore = async () => {
    try {
      setRestoring(true);
      let res: any;

      if (restoreSource === 'snapshot' && targetSnapshot) {
        if (snapshotRestoreKeys.length === 0) {
          notify('warn', 'No Collections', 'Please select at least one collection to restore.');
          setRestoring(false);
          return;
        }
        res = await axios.post(
          `${backendUrl}/api/admin/backup/restore/snapshot`,
          {
            filename: targetSnapshot.filename,
            storage: targetSnapshot.storage,
            mode: snapshotRestoreMode,
            collections: snapshotRestoreKeys,
          },
          authConfig
        );
      } else if (restoreSource === 'upload' && uploadPreview) {
        const formData = new FormData();
        formData.append('backupFile', uploadPreview.file);
        formData.append('mode', uploadMode);
        formData.append('collections', JSON.stringify(uploadSelectedKeys));
        res = await axios.post(`${backendUrl}/api/admin/backup/restore/upload`, formData, {
          headers: {
            Authorization: `Bearer ${auth?.token}`,
            'Content-Type': 'multipart/form-data',
          },
          withCredentials: true,
        });
      }

      if (res?.data?.success) {
        const summary = res.data.summary;
        setRestoreDialogVisible(false);
        setReportMessage(res.data.message);
        setReportMode(res.data.mode || 'merge');
        setReportResults(summary?.results || []);
        setReportTotals({
          inserted: summary?.totalInserted || 0,
          skipped: summary?.totalSkipped || 0,
          deleted: summary?.totalDeleted || 0,
        });
        setReportVisible(true);
        if (restoreSource === 'upload') {
          setUploadPreview(null);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
        notify('success', 'Data Restored', res.data.message);
        await fetchStatus(true);
      }
    } catch (err: any) {
      notify('error', 'Restore Failed', err?.response?.data?.message || 'Database restore encountered an error.');
    } finally {
      setRestoring(false);
    }
  };

  if (loading) {
    return <AdminBackupSkeleton />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      <style>{`
        @keyframes pulse-green {
          0% { transform: scale(0.92); box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7); }
          70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(34, 197, 94, 0); }
          100% { transform: scale(0.92); box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); }
        }
        @keyframes pulse-red {
          0% { transform: scale(0.92); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
          70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
          100% { transform: scale(0.92); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }
        .status-dot-green {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background-color: #22c55e;
          animation: pulse-green 1.8s infinite;
        }
        .status-dot-red {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background-color: #ef4444;
          animation: pulse-red 1.8s infinite;
        }
        .stat-card-hover {
          transition: transform 0.25s ease, box-shadow 0.25s ease;
        }
        .stat-card-hover:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.04);
        }
        .backup-card {
          background-color: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          padding: 1.5rem;
        }
        .col-check-card {
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 0.7rem 0.85rem;
          display: flex;
          align-items: flex-start;
          gap: 0.65rem;
          cursor: pointer;
          transition: all 0.18s ease;
          background: #f8fafc;
        }
        .col-check-card:hover {
          border-color: #22c55e;
          background: #f0fdf4;
        }
        .col-check-card.selected {
          border-color: #15803d;
          background: #f0fdf4;
        }
        .dropzone {
          border: 2px dashed #cbd5e1;
          border-radius: 14px;
          padding: 1.85rem 1.25rem;
          text-align: center;
          cursor: pointer;
          transition: all 0.2s ease;
          background: #f8fafc;
        }
        .dropzone:hover, .dropzone.dragging {
          border-color: #15803d;
          background: #f0fdf4;
        }
        .mode-btn {
          flex: 1;
          width: 100%;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 0.7rem 0.85rem;
          cursor: pointer;
          text-align: left;
          background: #ffffff;
          transition: all 0.15s ease;
          flex-direction: column;
          align-items: flex-start !important;
          justify-content: flex-start !important;
        }
        .mode-btn.active-merge {
          border-color: #15803d;
          background: #f0fdf4;
        }
        .mode-btn.active-replace {
          border-color: #ef4444;
          background: #fef2f2;
        }
        .backup-main-split {
          display: grid;
          grid-template-columns: minmax(0, 1.55fr) minmax(320px, 1fr);
          gap: 1.5rem;
          align-items: start;
        }
        @media (max-width: 1024px) {
          .backup-main-split {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <section style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Database Backup & Restore</h2>
          <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
            Create snapshots, download portable JSON backups, and restore lost records in one click
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#f1f5f9', padding: '0.4rem 0.75rem', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '0.76rem', fontWeight: 600, color: '#475569' }}>
            <span className={dbConnected ? 'status-dot-green' : 'status-dot-red'} />
            <span>{dbConnected ? dbName : 'Disconnected'}</span>
          </div>
          {storageStatus && (
            <div
              title={
                storageStatus.cloudConfigured
                  ? `Google Drive folder: ${storageStatus.folderName || storageStatus.folderId}`
                  : (storageStatus.cloudError || 'Saving compressed snapshots on local server disk')
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                backgroundColor: storageStatus.cloudConfigured ? '#f0fdf4' : '#fffbeb',
                padding: '0.4rem 0.75rem',
                borderRadius: '10px',
                border: `1px solid ${storageStatus.cloudConfigured ? '#bbf7d0' : '#fde68a'}`,
                fontSize: '0.76rem',
                fontWeight: 600,
                color: storageStatus.cloudConfigured ? '#15803d' : '#b45309',
              }}
            >
              <i className={storageStatus.cloudConfigured ? 'pi pi-google' : 'pi pi-server'} style={{ fontSize: '0.82rem' }} />
              <span>
                {storageStatus.cloudConfigured
                  ? `Google Drive${storageStatus.folderName ? ` · ${storageStatus.folderName}` : ''}`
                  : 'Local Fallback (Setup Drive)'}
              </span>
            </div>
          )}
          <Button
            label={creatingSnapshot ? 'Saving...' : 'Save Snapshot'}
            icon={creatingSnapshot ? 'pi pi-spin pi-spinner' : 'pi pi-save'}
            severity="success"
            onClick={handleCreateSnapshot}
            disabled={creatingSnapshot || !dbConnected || selectedKeys.length === 0}
            style={{ borderRadius: '10px', padding: '0.48rem 0.9rem', fontSize: '0.8rem', fontWeight: 600 }}
          />
          <Button
            label={downloadingLive ? 'Exporting...' : 'Download JSON'}
            icon={downloadingLive ? 'pi pi-spin pi-spinner' : 'pi pi-download'}
            severity="success"
            outlined
            onClick={handleDownloadLiveBackup}
            disabled={downloadingLive || !dbConnected || selectedKeys.length === 0}
            style={{ borderRadius: '10px', padding: '0.48rem 0.9rem', fontSize: '0.8rem', fontWeight: 600 }}
          />
        </div>
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        <div className="stat-card-hover" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Live Documents</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', margin: '0.3rem 0' }}>{totalDocuments.toLocaleString('en-IN')}</div>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Across {collections.length} collections</span>
        </div>

        <div className="stat-card-hover" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Selected For Backup</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#15803d', margin: '0.3rem 0' }}>{selectedKeys.length} / {collections.length}</div>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{selectedDocCount.toLocaleString('en-IN')} documents included</span>
        </div>

        <div className="stat-card-hover" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Saved Snapshots</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', margin: '0.3rem 0' }}>{snapshots.length}</div>
          <span style={{ fontSize: '0.75rem', color: '#22c55e', fontWeight: 600 }}>Ready for instant restore</span>
        </div>

        <div className="stat-card-hover" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Last Backup</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: '0.5rem 0 0.35rem 0' }}>
            {lastBackupAt ? formatDate(lastBackupAt) : 'None yet'}
          </div>
          <span style={{ fontSize: '0.75rem', color: lastBackupAt ? '#22c55e' : '#ef4444', fontWeight: 600 }}>
            {lastBackupAt ? 'Recovery point active' : 'Create your first backup'}
          </span>
        </div>
      </section>

      <section className="backup-main-split">
        <div className="backup-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.85rem', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#1f2937' }}>
                <i className="pi pi-database" style={{ color: '#15803d', marginRight: '0.45rem' }} />
                Select Collections to Back Up
              </h3>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Choose specific modules or keep all selected for a full backup snapshot.
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.35rem', backgroundColor: '#f1f5f9', padding: '0.25rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <button
                onClick={() => setSelectedKeys(collections.map((c) => c.key))}
                style={{ border: 'none', background: '#15803d', color: '#ffffff', padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}
              >
                Select All
              </button>
              <button
                onClick={() => setSelectedKeys([])}
                style={{ border: 'none', background: 'transparent', color: '#64748b', padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}
              >
                Clear
              </button>
              <button
                onClick={() => fetchStatus(true)}
                title="Refresh counts"
                style={{ border: 'none', background: 'transparent', color: '#475569', padding: '0.25rem 0.45rem', borderRadius: '6px', fontSize: '0.72rem', cursor: 'pointer' }}
              >
                <i className="pi pi-refresh" />
              </button>
            </div>
          </div>

          <div style={{ marginBottom: '1.1rem' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
              Optional Snapshot Note / Label
            </label>
            <input
              type="text"
              value={snapshotNote}
              onChange={(e) => setSnapshotNote(e.target.value)}
              placeholder="e.g., Before menu update, Weekly backup..."
              style={{
                width: '100%',
                padding: '0.58rem 0.85rem',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                fontSize: '0.84rem',
                outline: 'none',
                boxSizing: 'border-box',
                backgroundColor: '#f8fafc',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            {Object.entries(groupedCollections).map(([groupName, groupCols]) => (
              <div key={groupName}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.5rem' }}>
                  {groupName}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: '0.6rem' }}>
                  {groupCols.map((col) => {
                    const checked = selectedKeys.includes(col.key);
                    return (
                      <div
                        key={col.key}
                        className={`col-check-card ${checked ? 'selected' : ''}`}
                        onClick={() => toggleCollection(col.key)}
                      >
                        <Checkbox checked={checked} onChange={() => {}} style={{ marginTop: '2px', pointerEvents: 'none' }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.82rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <i className={col.icon} style={{ color: checked ? '#15803d' : '#94a3b8', fontSize: '0.82rem' }} />
                              {col.label}
                            </span>
                            <span style={{
                              background: col.count > 0 ? '#dcfce7' : '#fee2e2',
                              color: col.count > 0 ? '#15803d' : '#b91c1c',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '0.1rem 0.45rem',
                              borderRadius: '6px',
                            }}>
                              {col.count}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.71rem', color: '#64748b', marginTop: '0.2rem', lineHeight: 1.35 }}>
                            {col.description}
                          </div>
                          {col.sensitive && (
                            <div style={{ fontSize: '0.66rem', color: '#f97316', fontWeight: 600, marginTop: '0.22rem' }}>
                              <i className="pi pi-shield" style={{ fontSize: '0.65rem', marginRight: '3px' }} />
                              Includes encrypted password hashes
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="backup-card">
            <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '0.85rem', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#1f2937' }}>
                <i className="pi pi-upload" style={{ color: '#15803d', marginRight: '0.45rem' }} />
                Restore from Backup File
              </h3>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Upload a TastyHub <code>.json</code> backup file to restore missing or wiped data.
              </span>
            </div>

            <div
              className={`dropzone ${isDragging ? 'dragging' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) processUploadFile(f);
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) processUploadFile(f);
                }}
              />
              <i className="pi pi-cloud-upload" style={{ fontSize: '2.2rem', color: '#15803d', marginBottom: '0.5rem', display: 'block' }} />
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>
                {uploadPreview ? uploadPreview.file.name : 'Click or drag & drop .json backup file'}
              </div>
              <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.2rem' }}>
                {uploadPreview
                  ? `${formatBytes(uploadPreview.file.size)} · Ready to restore`
                  : 'Supports EJSON TastyHub backups up to 30 MB'}
              </div>
            </div>

            {uploadPreview && (
              <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.8rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.3rem' }}>
                    <span style={{ color: '#64748b' }}>Backup Date</span>
                    <span style={{ fontWeight: 600, color: '#334155' }}>
                      {uploadPreview.meta.createdAt ? formatDate(uploadPreview.meta.createdAt) : 'Unknown'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.3rem' }}>
                    <span style={{ color: '#64748b' }}>Total Records</span>
                    <span style={{ fontWeight: 700, color: '#15803d' }}>
                      {(uploadPreview.meta.totalDocuments || 0).toLocaleString('en-IN')} documents
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                    <span style={{ color: '#64748b' }}>Source DB</span>
                    <span style={{ fontWeight: 600, color: '#334155' }}>{uploadPreview.meta.dbName}</span>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Restore Mode</div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className={`mode-btn ${uploadMode === 'merge' ? 'active-merge' : ''}`}
                      onClick={() => setUploadMode('merge')}
                    >
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#15803d' }}>Safe Merge</span>
                      <span style={{ fontSize: '0.68rem', color: '#64748b' }}>Only insert missing docs</span>
                    </button>
                    <button
                      type="button"
                      className={`mode-btn ${uploadMode === 'replace' ? 'active-replace' : ''}`}
                      onClick={() => setUploadMode('replace')}
                    >
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#ef4444' }}>Full Replace</span>
                      <span style={{ fontSize: '0.68rem', color: '#64748b' }}>Wipe & restore exact copy</span>
                    </button>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>
                      Collections in File ({uploadSelectedKeys.length}/{uploadPreview.availableKeys.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setUploadSelectedKeys(
                        uploadSelectedKeys.length === uploadPreview.availableKeys.length ? [] : [...uploadPreview.availableKeys]
                      )}
                      style={{ border: 'none', background: 'none', color: '#15803d', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      {uploadSelectedKeys.length === uploadPreview.availableKeys.length ? 'Uncheck All' : 'Check All'}
                    </button>
                  </div>
                  <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.3rem', paddingRight: '4px' }}>
                    {uploadPreview.availableKeys.map((key) => {
                      const count = uploadPreview.meta.collectionCounts?.[key] ?? 0;
                      const label = collections.find((c) => c.key === key)?.label || key;
                      const checked = uploadSelectedKeys.includes(key);
                      return (
                        <div
                          key={key}
                          onClick={() =>
                            setUploadSelectedKeys((prev) =>
                              prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
                            )
                          }
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '0.4rem 0.6rem',
                            borderRadius: '8px',
                            border: `1px solid ${checked ? '#bbf7d0' : '#f1f5f9'}`,
                            background: checked ? '#f0fdf4' : '#ffffff',
                            cursor: 'pointer',
                            fontSize: '0.78rem',
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600, color: '#0f172a' }}>
                            <Checkbox checked={checked} onChange={() => {}} style={{ pointerEvents: 'none' }} />
                            {label}
                          </span>
                          <span style={{ fontWeight: 700, color: '#15803d' }}>{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <Button
                    label="Restore Uploaded Data"
                    icon="pi pi-history"
                    severity={uploadMode === 'replace' ? 'danger' : 'success'}
                    onClick={openUploadRestoreConfirm}
                    style={{ flex: 1, borderRadius: '10px', fontSize: '0.82rem', fontWeight: 600 }}
                  />
                  <Button
                    icon="pi pi-times"
                    severity="secondary"
                    outlined
                    onClick={() => {
                      setUploadPreview(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    style={{ borderRadius: '10px' }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="backup-card" style={{ padding: '1.2rem 1.35rem' }}>
            <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#1f2937', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
              <i className="pi pi-shield" style={{ color: '#15803d' }} />
              Recovery Notes
            </div>
            <ul style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.77rem', color: '#64748b', lineHeight: 1.65 }}>
              <li>Cloud snapshots are streamed &amp; gzip-compressed directly into your private Google Drive folder.</li>
              <li>Automated backups run daily via cron and prune older copies beyond your retention limit.</li>
              <li>Use <strong>Safe Merge</strong> to recover missing records without overwriting newer live orders.</li>
              <li>Your active admin account is automatically preserved during Full Replace on Users.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="backup-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.85rem', marginBottom: '1rem' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#1f2937' }}>
              <i className={storageStatus?.cloudConfigured ? 'pi pi-google' : 'pi pi-server'} style={{ color: '#15803d', marginRight: '0.45rem' }} />
              {storageStatus?.cloudConfigured ? 'Google Drive & Server Snapshots' : 'Saved Compressed Snapshots'}
            </h3>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
              {storageStatus?.cloudConfigured
                ? `Private gzip backups in Google Drive (${storageStatus.folderName || storageStatus.folderId}) · Restore directly without downloading`
                : 'Compressed .ndjson.gz snapshots · Set GOOGLE_DRIVE_FOLDER_ID & GOOGLE_DRIVE_REFRESH_TOKEN to store in Google Drive'}
              {scheduleStatus?.autoEnabled && ` · Auto cron: ${scheduleStatus.cronSchedule} (${scheduleStatus.timezone}, keeps last ${scheduleStatus.retentionCount})`}
            </span>
          </div>
          <Button
            label="Create Snapshot"
            icon="pi pi-plus"
            severity="success"
            onClick={handleCreateSnapshot}
            loading={creatingSnapshot}
            style={{ borderRadius: '10px', fontSize: '0.78rem', padding: '0.45rem 0.9rem' }}
          />
        </div>

        <DataTable
          value={snapshots}
          paginator
          rows={6}
          responsiveLayout="scroll"
          className="p-datatable-sm"
          emptyMessage={
            <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b' }}>
              <i className="pi pi-inbox" style={{ fontSize: '2.2rem', color: '#cbd5e1', display: 'block', marginBottom: '0.5rem' }} />
              <div style={{ fontWeight: 600, color: '#334155', marginBottom: '0.15rem' }}>No server snapshots yet</div>
              <div style={{ fontSize: '0.78rem' }}>Click Save Snapshot above to create your first restore point.</div>
            </div>
          }
          style={{ fontSize: '0.84rem' }}
        >
          <Column
            header="Snapshot"
            body={(s: SnapshotInfo) => (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.82rem' }}>{s.note}</span>
                  <Tag
                    value={s.storage === 'gdrive' ? 'Drive · GZIP' : s.format === 'ndjson-gz' ? 'Local · GZIP' : 'Local JSON'}
                    severity={s.storage === 'gdrive' ? 'info' : 'warning'}
                    style={{ fontSize: '0.62rem', borderRadius: '6px', padding: '0.1rem 0.4rem' }}
                  />
                </div>
                <code style={{ fontSize: '0.7rem', color: '#64748b' }}>{s.filename}</code>
              </div>
            )}
          />
          <Column
            header="Created"
            body={(s: SnapshotInfo) => (
              <div>
                <div style={{ fontWeight: 600, color: '#334155', fontSize: '0.8rem' }}>{formatDate(s.createdAt)}</div>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>by {s.createdBy}</div>
              </div>
            )}
          />
          <Column
            header="Records"
            body={(s: SnapshotInfo) => (
              <Tag
                value={`${(s.totalDocuments || 0).toLocaleString('en-IN')} docs`}
                severity="success"
                style={{ fontSize: '0.72rem', borderRadius: '6px' }}
              />
            )}
          />
          <Column
            header="Collections"
            body={(s: SnapshotInfo) => (
              <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8rem' }}>
                {Object.keys(s.collectionCounts || {}).length}
              </span>
            )}
          />
          <Column
            header="Size"
            body={(s: SnapshotInfo) => (
              <span style={{ fontWeight: 600, color: '#334155', fontSize: '0.8rem' }}>{formatBytes(s.sizeBytes)}</span>
            )}
          />
          <Column
            header="Actions"
            body={(s: SnapshotInfo) => (
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <Button
                  label="Restore"
                  icon="pi pi-history"
                  severity="success"
                  onClick={() => openSnapshotRestoreDialog(s)}
                  style={{ borderRadius: '8px', fontSize: '0.74rem', padding: '0.35rem 0.65rem' }}
                />
                <Button
                  icon="pi pi-download"
                  severity="info"
                  outlined
                  tooltip={s.filename.endsWith('.gz') ? 'Download .ndjson.gz' : 'Download JSON'}
                  onClick={() => handleDownloadSnapshot(s)}
                  style={{ borderRadius: '8px', padding: '0.35rem 0.55rem' }}
                />
                <Button
                  icon="pi pi-trash"
                  severity="danger"
                  outlined
                  tooltip="Delete Snapshot"
                  onClick={() => setDeleteTarget(s)}
                  style={{ borderRadius: '8px', padding: '0.35rem 0.55rem' }}
                />
              </div>
            )}
          />
        </DataTable>
      </section>

      <Dialog
        visible={restoreDialogVisible}
        onHide={() => !restoring && setRestoreDialogVisible(false)}
        header={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: '#0f172a' }}>
            <i className="pi pi-history" style={{ color: snapshotRestoreMode === 'replace' ? '#ef4444' : '#15803d' }} />
            <span>Confirm Database Restore</span>
          </div>
        }
        style={{ width: '560px', maxWidth: '95vw' }}
        modal
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {restoreSource === 'snapshot' && targetSnapshot && (
            <>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.85rem' }}>
                <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.88rem' }}>{targetSnapshot.note}</div>
                <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.2rem' }}>
                  Created {formatDate(targetSnapshot.createdAt)} · {targetSnapshot.totalDocuments} documents · {formatBytes(targetSnapshot.sizeBytes)}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Restore Strategy</div>
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button
                    type="button"
                    className={`mode-btn ${snapshotRestoreMode === 'merge' ? 'active-merge' : ''}`}
                    onClick={() => setSnapshotRestoreMode('merge')}
                  >
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#15803d' }}>Safe Merge</span>
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Restores missing records only</span>
                  </button>
                  <button
                    type="button"
                    className={`mode-btn ${snapshotRestoreMode === 'replace' ? 'active-replace' : ''}`}
                    onClick={() => setSnapshotRestoreMode('replace')}
                  >
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#ef4444' }}>Full Replace</span>
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Clears & restores exact backup</span>
                  </button>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569' }}>
                    Collections to Restore ({snapshotRestoreKeys.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const all = Object.keys(targetSnapshot.collectionCounts || {});
                      setSnapshotRestoreKeys(snapshotRestoreKeys.length === all.length ? [] : all);
                    }}
                    style={{ border: 'none', background: 'none', color: '#15803d', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Toggle All
                  </button>
                </div>
                <div style={{ maxHeight: '190px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  {Object.entries(targetSnapshot.collectionCounts || {}).map(([key, count]) => {
                    const checked = snapshotRestoreKeys.includes(key);
                    const label = collections.find((c) => c.key === key)?.label || key;
                    return (
                      <div
                        key={key}
                        onClick={() =>
                          setSnapshotRestoreKeys((prev) =>
                            prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
                          )
                        }
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.45rem 0.65rem',
                          borderRadius: '8px',
                          border: `1px solid ${checked ? '#bbf7d0' : '#f1f5f9'}`,
                          background: checked ? '#f0fdf4' : '#ffffff',
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                          <Checkbox checked={checked} onChange={() => {}} style={{ pointerEvents: 'none' }} />
                          {label}
                        </span>
                        <span style={{ fontWeight: 700, color: '#15803d' }}>{count} docs</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {restoreSource === 'upload' && uploadPreview && (
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.9rem' }}>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>File: {uploadPreview.file.name}</div>
              <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.25rem' }}>
                Restoring <strong>{uploadSelectedKeys.length}</strong> collection(s) using{' '}
                <strong style={{ color: uploadMode === 'replace' ? '#ef4444' : '#15803d' }}>
                  {uploadMode === 'replace' ? 'Full Replace' : 'Safe Merge'}
                </strong>{' '}
                mode.
              </div>
            </div>
          )}

          {snapshotRestoreMode === 'replace' && (
            <div style={{ background: '#fee2e2', border: '1px solid #fecaca', borderRadius: '10px', padding: '0.75rem', fontSize: '0.78rem', color: '#b91c1c' }}>
              <i className="pi pi-exclamation-triangle" style={{ marginRight: '0.4rem' }} />
              <strong>Warning:</strong> Full Replace deletes all current documents in the selected collections before inserting the backup data.
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', paddingTop: '0.5rem', borderTop: '1px solid #f1f5f9' }}>
            <Button
              label="Cancel"
              severity="secondary"
              outlined
              disabled={restoring}
              onClick={() => setRestoreDialogVisible(false)}
              style={{ borderRadius: '8px', fontSize: '0.82rem' }}
            />
            <Button
              label={restoring ? 'Restoring...' : snapshotRestoreMode === 'replace' ? 'Confirm Replace' : 'Restore Missing Data'}
              icon={restoring ? 'pi pi-spin pi-spinner' : 'pi pi-check'}
              severity={snapshotRestoreMode === 'replace' ? 'danger' : 'success'}
              disabled={restoring}
              onClick={executeRestore}
              style={{ borderRadius: '8px', fontSize: '0.82rem', fontWeight: 600 }}
            />
          </div>
        </div>
      </Dialog>

      <Dialog
        visible={Boolean(deleteTarget)}
        onHide={() => setDeleteTarget(null)}
        header="Delete Backup Snapshot"
        style={{ width: '420px', maxWidth: '95vw' }}
        modal
      >
        <div style={{ fontSize: '0.86rem', color: '#334155', marginBottom: '1rem' }}>
          Are you sure you want to permanently delete snapshot{' '}
          <strong>{deleteTarget?.note}</strong>?
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
          <Button label="Cancel" severity="secondary" outlined onClick={() => setDeleteTarget(null)} style={{ borderRadius: '8px' }} />
          <Button label="Delete" icon="pi pi-trash" severity="danger" onClick={handleDeleteSnapshot} style={{ borderRadius: '8px' }} />
        </div>
      </Dialog>

      <Dialog
        visible={reportVisible}
        onHide={() => setReportVisible(false)}
        header={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#15803d', fontWeight: 700 }}>
            <i className="pi pi-check-circle" />
            <span>Restore Completed</span>
          </div>
        }
        style={{ width: '640px', maxWidth: '95vw' }}
        modal
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '0.85rem', fontSize: '0.84rem', color: '#15803d' }}>
            {reportMessage}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
            <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '0.75rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700 }}>INSERTED</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#15803d' }}>{reportTotals.inserted}</div>
            </div>
            <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '0.75rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700 }}>SKIPPED</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#475569' }}>{reportTotals.skipped}</div>
            </div>
            <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '0.75rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700 }}>{reportMode === 'replace' ? 'REPLACED' : 'DELETED'}</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: reportTotals.deleted > 0 ? '#ef4444' : '#64748b' }}>{reportTotals.deleted}</div>
            </div>
          </div>

          <DataTable value={reportResults} className="p-datatable-sm" scrollable scrollHeight="260px" style={{ fontSize: '0.8rem' }}>
            <Column field="label" header="Collection" />
            <Column field="totalInBackup" header="Backup" />
            <Column field="inserted" header="Inserted" body={(r: RestoreResultItem) => <span style={{ fontWeight: 700, color: '#15803d' }}>{r.inserted}</span>} />
            <Column field="skipped" header="Skipped" />
            <Column
              header="Status"
              body={(r: RestoreResultItem) =>
                r.error ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    <Tag severity="danger" value="Partial / Error" />
                    <span style={{ fontSize: '0.68rem', color: '#ef4444' }}>{r.error}</span>
                  </div>
                ) : (
                  <Tag severity="success" value="OK" />
                )
              }
            />
          </DataTable>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button label="Done" icon="pi pi-check" severity="success" onClick={() => setReportVisible(false)} style={{ borderRadius: '8px' }} />
          </div>
        </div>
      </Dialog>
    </div>
  );
};

export default DatabaseBackup;
