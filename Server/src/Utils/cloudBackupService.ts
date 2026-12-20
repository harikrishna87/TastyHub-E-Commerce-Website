import mongoose from 'mongoose';
import zlib from 'zlib';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import readline from 'readline';
import { Readable } from 'stream';
import cron from 'node-cron';
import {
  deleteGoogleDriveFile,
  findGoogleDriveBackupByName,
  getDriveConnectionStatus,
  listGoogleDriveBackups,
  openGoogleDriveFileStream,
  uploadFileToGoogleDrive,
} from './googleDriveBackup';
import User from '../Models/Users';

const EJSON = mongoose.mongo.BSON.EJSON;

export const LOCAL_BACKUP_DIR = path.resolve(process.cwd(), 'backups');
export const SAFE_BACKUP_FILENAME_REGEX = /^tastyhub-backup-[a-zA-Z0-9._-]+\.(json|ndjson\.gz|ndjson\.gz\.enc)$/;
const RESTORE_BATCH_SIZE = 500;
const ENC_MAGIC = Buffer.from('THENC1', 'ascii');
const ENC_IV_LEN = 12;
const ENC_TAG_LEN = 16;

export const getBackupEncryptionKey = (): Buffer | null => {
  const raw = process.env.BACKUP_ENCRYPTION_KEY?.trim();
  if (!raw || raw.length < 16) return null;
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
};

export const encryptBufferAesGcm = (plain: Buffer, key: Buffer): Buffer => {
  const iv = crypto.randomBytes(ENC_IV_LEN);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([ENC_MAGIC, iv, encrypted, tag]);
};

export const decryptBufferAesGcm = (payload: Buffer, key: Buffer): Buffer => {
  const minLen = ENC_MAGIC.length + ENC_IV_LEN + ENC_TAG_LEN;
  if (payload.length < minLen || !payload.subarray(0, ENC_MAGIC.length).equals(ENC_MAGIC)) {
    throw new Error('Invalid encrypted backup header');
  }
  const ivStart = ENC_MAGIC.length;
  const iv = payload.subarray(ivStart, ivStart + ENC_IV_LEN);
  const tagStart = payload.length - ENC_TAG_LEN;
  const tag = payload.subarray(tagStart);
  const ciphertext = payload.subarray(ivStart + ENC_IV_LEN, tagStart);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
};

export const encryptFileAesGcm = (inputPath: string, outputPath: string, key: Buffer): Promise<void> => {
  return new Promise((resolve, reject) => {
    const iv = crypto.randomBytes(ENC_IV_LEN);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const input = fs.createReadStream(inputPath);
    const output = fs.createWriteStream(outputPath);

    output.write(ENC_MAGIC);
    output.write(iv);

    input.on('error', reject);
    cipher.on('error', reject);
    output.on('error', reject);

    input.pipe(cipher).pipe(output, { end: false });
    cipher.on('end', () => {
      try {
        output.write(cipher.getAuthTag());
        output.end();
      } catch (e) {
        reject(e);
      }
    });
    output.on('finish', resolve);
  });
};

export const readEncryptedStreamToBuffer = async (stream: Readable): Promise<Buffer> => {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
};

export type BackupStorageKind = 'gdrive' | 'local';

export interface BackupCollectionEntry {
  key: string;
  label: string;
  group: string;
  description: string;
  icon: string;
  model: mongoose.Model<any>;
  sensitive?: boolean;
}

export interface SnapshotSummary {
  filename: string;
  fileId?: string;
  storage: BackupStorageKind;
  format: 'ndjson-gz' | 'ndjson-gz-enc' | 'json';
  encrypted?: boolean;
  sizeBytes: number;
  createdAt: string;
  createdBy: string;
  note: string;
  totalDocuments: number;
  collectionCounts: Record<string, number>;
  dbName: string;
}

export interface RestoreCollectionResult {
  key: string;
  label: string;
  totalInBackup: number;
  inserted: number;
  skipped: number;
  deleted: number;
  error?: string;
}

export interface BackupScheduleConfig {
  autoEnabled: boolean;
  cronSchedule: string;
  timezone: string;
  retentionCount: number;
}

export const getBackupScheduleConfig = (): BackupScheduleConfig => {
  const autoEnabled = process.env.BACKUP_AUTO_ENABLED !== 'false';
  const rawCron = process.env.BACKUP_CRON_SCHEDULE?.trim() || '0 2 * * *';
  const cronSchedule = cron.validate(rawCron) ? rawCron : '0 2 * * *';
  const parsedRetention = Number(process.env.BACKUP_RETENTION_COUNT);
  const retentionCount =
    Number.isFinite(parsedRetention) && parsedRetention >= 1 && parsedRetention <= 100
      ? Math.floor(parsedRetention)
      : 14;

  return {
    autoEnabled,
    cronSchedule,
    timezone: 'Asia/Kolkata',
    retentionCount,
  };
};

export const ensureLocalBackupDir = (): void => {
  if (!fs.existsSync(LOCAL_BACKUP_DIR)) {
    fs.mkdirSync(LOCAL_BACKUP_DIR, { recursive: true });
  }
};

export const resolveSafeLocalPath = (filename: string): string | null => {
  const base = path.basename(filename);
  if (!SAFE_BACKUP_FILENAME_REGEX.test(base)) return null;
  const fullPath = path.resolve(LOCAL_BACKUP_DIR, base);
  if (!fullPath.startsWith(LOCAL_BACKUP_DIR + path.sep)) return null;
  return fullPath;
};

export const isSafeBackupFilename = (filename: string): boolean =>
  SAFE_BACKUP_FILENAME_REGEX.test(path.basename(filename)) && path.basename(filename) === filename;

const safeParseDriveDescription = (raw: string): Partial<SnapshotSummary> => {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

/**
 * Streams selected MongoDB collections as newline-delimited Extended JSON compressed with gzip.
 * Keeps Node memory usage flat even as collections grow large.
 */
async function streamCollectionsToGzipDestination(
  entries: BackupCollectionEntry[],
  note: string,
  createdBy: string,
  destination: NodeJS.WritableStream
): Promise<{ totalDocuments: number; collectionCounts: Record<string, number>; createdAt: string; dbName: string }> {
  const gzip = zlib.createGzip({ level: zlib.constants.Z_DEFAULT_COMPRESSION });
  const dbName = mongoose.connection.name || 'tastyhub';
  const createdAt = new Date().toISOString();
  const collectionCounts: Record<string, number> = {};
  let totalDocuments = 0;

  const done = new Promise<void>((resolve, reject) => {
    gzip.on('error', reject);
    destination.on('error', reject);
    destination.on('finish', resolve);
  });

  gzip.pipe(destination);

  const writeLine = async (line: string): Promise<void> => {
    if (!gzip.write(line)) {
      await new Promise<void>((resolve) => gzip.once('drain', resolve));
    }
  };

  try {
    for (const entry of entries) {
      let count = 0;
      const cursor = entry.model.collection.find({});
      try {
        for await (const doc of cursor) {
          const serializedDoc = EJSON.serialize(doc, { relaxed: false });
          await writeLine(`${JSON.stringify({ c: entry.key, d: serializedDoc })}\n`);
          count += 1;
          totalDocuments += 1;
        }
      } finally {
        await cursor.close().catch(() => {});
      }
      collectionCounts[entry.key] = count;
    }

    const meta = {
      app: 'TastyHub',
      version: '2.0',
      format: 'ndjson-gz',
      dbName,
      createdAt,
      createdBy,
      note,
      totalDocuments,
      collectionCounts,
    };
    await writeLine(`${JSON.stringify({ __meta__: meta })}\n`);
    gzip.end();
    await done;

    return { totalDocuments, collectionCounts, createdAt, dbName };
  } catch (err) {
    gzip.destroy(err as Error);
    throw err;
  }
}

/**
 * Reads only the trailing metadata line from a local `.ndjson.gz` snapshot without holding all docs in memory.
 */
async function readLocalNdjsonMeta(fullPath: string): Promise<Partial<SnapshotSummary> | null> {
  return new Promise((resolve) => {
    const fileStream = fs.createReadStream(fullPath);
    const gunzip = zlib.createGunzip();
    const rl = readline.createInterface({ input: gunzip, crlfDelay: Infinity });
    let meta: any = null;

    fileStream.on('error', () => {
      rl.close();
      resolve(null);
    });
    gunzip.on('error', () => {
      rl.close();
      resolve(null);
    });
    rl.on('line', (line) => {
      if (line.includes('"__meta__"')) {
        try {
          const parsed = JSON.parse(line);
          if (parsed?.__meta__) meta = parsed.__meta__;
        } catch {
          // ignore malformed line
        }
      }
    });
    rl.on('close', () => {
      if (!meta) return resolve(null);
      resolve({
        createdAt: meta.createdAt,
        createdBy: meta.createdBy,
        note: meta.note,
        totalDocuments: meta.totalDocuments || 0,
        collectionCounts: meta.collectionCounts || {},
        dbName: meta.dbName || 'Unknown',
      });
    });

    fileStream.pipe(gunzip);
  });
}

/**
 * Creates a streaming gzip backup directly in the configured Google Drive folder,
 * otherwise falls back safely to `Server/backups/`.
 */
export async function createCompressedBackup(
  entries: BackupCollectionEntry[],
  note: string,
  createdBy: string,
  prefixTag = ''
): Promise<SnapshotSummary> {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const encKey = getBackupEncryptionKey();
  const baseFilename = `tastyhub-backup-${prefixTag}${stamp}.ndjson.gz`;
  const filename = encKey ? `${baseFilename}.enc` : baseFilename;
  const format: SnapshotSummary['format'] = encKey ? 'ndjson-gz-enc' : 'ndjson-gz';

  const driveStatus = await getDriveConnectionStatus();
  if (driveStatus.configured) {
    const tmpGzPath = path.join(os.tmpdir(), `${baseFilename}-${Date.now()}`);
    const tmpUploadPath = encKey ? `${tmpGzPath}.enc` : tmpGzPath;
    const tmpWriteStream = fs.createWriteStream(tmpGzPath);

    try {
      const stats = await streamCollectionsToGzipDestination(entries, note, createdBy, tmpWriteStream);
      if (encKey) {
        await encryptFileAesGcm(tmpGzPath, tmpUploadPath, encKey);
      }
      const descriptionJson = JSON.stringify({
        app: 'TastyHub',
        format,
        encrypted: Boolean(encKey),
        createdBy,
        note: note.slice(0, 200),
        createdAt: stats.createdAt,
        dbName: stats.dbName,
        totalDocuments: stats.totalDocuments,
        collectionCounts: stats.collectionCounts,
      });

      const uploaded = await uploadFileToGoogleDrive(
        tmpUploadPath,
        filename,
        encKey ? 'application/octet-stream' : 'application/gzip',
        descriptionJson
      );

      return {
        filename: uploaded.name,
        fileId: uploaded.id,
        storage: 'gdrive',
        format,
        encrypted: Boolean(encKey),
        sizeBytes: uploaded.sizeBytes,
        createdAt: stats.createdAt,
        createdBy,
        note,
        totalDocuments: stats.totalDocuments,
        collectionCounts: stats.collectionCounts,
        dbName: stats.dbName,
      };
    } finally {
      for (const p of [tmpGzPath, tmpUploadPath]) {
        if (fs.existsSync(p)) {
          try {
            fs.unlinkSync(p);
          } catch {
            // ignore temp cleanup failure
          }
        }
      }
    }
  }

  // Fallback: write compressed (and encrypted when BACKUP_ENCRYPTION_KEY is set) snapshot to local disk
  ensureLocalBackupDir();
  const fullPath = path.join(LOCAL_BACKUP_DIR, filename);
  const tmpLocalGz = encKey ? path.join(os.tmpdir(), `${baseFilename}-${Date.now()}`) : fullPath;
  const writeStream = fs.createWriteStream(tmpLocalGz);

  try {
    const stats = await streamCollectionsToGzipDestination(entries, note, createdBy, writeStream);
    if (encKey) {
      await encryptFileAesGcm(tmpLocalGz, fullPath, encKey);
      if (fs.existsSync(tmpLocalGz)) fs.unlinkSync(tmpLocalGz);
    }
    const fileStat = fs.statSync(fullPath);

    return {
      filename,
      storage: 'local',
      format,
      encrypted: Boolean(encKey),
      sizeBytes: fileStat.size,
      createdAt: stats.createdAt,
      createdBy,
      note,
      totalDocuments: stats.totalDocuments,
      collectionCounts: stats.collectionCounts,
      dbName: stats.dbName,
    };
  } catch (err) {
    for (const p of [tmpLocalGz, fullPath]) {
      if (fs.existsSync(p)) {
        try { fs.unlinkSync(p); } catch { /* ignore */ }
      }
    }
    throw err;
  }
}

/**
 * Lists snapshots from Google Drive (metadata only, zero body downloads)
 * plus any local snapshots inside `Server/backups/`.
 */
export async function listAllSnapshots(): Promise<{
  snapshots: SnapshotSummary[];
  storageProvider: BackupStorageKind;
  folderId: string | null;
  folderName: string | null;
  authMode: 'oauth' | 'service-account' | null;
  cloudError: string | null;
}> {
  const driveStatus = await getDriveConnectionStatus();
  const snapshots: SnapshotSummary[] = [];

  if (driveStatus.configured) {
    try {
      const files = await listGoogleDriveBackups();
      for (const file of files) {
        if (!isSafeBackupFilename(file.name)) continue;
        const meta = safeParseDriveDescription(file.description);
        snapshots.push({
          filename: file.name,
          fileId: file.id,
          storage: 'gdrive',
          format: file.name.endsWith('.ndjson.gz.enc')
            ? 'ndjson-gz-enc'
            : file.name.endsWith('.ndjson.gz')
            ? 'ndjson-gz'
            : 'json',
          encrypted: file.name.endsWith('.enc'),
          sizeBytes: file.sizeBytes,
          createdAt: String(meta.createdAt || file.createdTime || new Date().toISOString()),
          createdBy: String(meta.createdBy || 'Admin'),
          note: String(meta.note || 'Google Drive snapshot'),
          totalDocuments: Number(meta.totalDocuments) || 0,
          collectionCounts: (meta.collectionCounts as Record<string, number>) || {},
          dbName: String(meta.dbName || 'Unknown'),
        });
      }
    } catch (err) {
      console.error('Error listing Google Drive backup snapshots:', err);
    }
  }

  // Also show any existing local snapshots so legacy files remain visible & restorable
  ensureLocalBackupDir();
  const localFiles = fs.readdirSync(LOCAL_BACKUP_DIR).filter((f) => SAFE_BACKUP_FILENAME_REGEX.test(f));
  for (const filename of localFiles) {
    try {
      const fullPath = path.join(LOCAL_BACKUP_DIR, filename);
      const stat = fs.statSync(fullPath);
      if (filename.endsWith('.ndjson.gz.enc')) {
        snapshots.push({
          filename,
          storage: 'local',
          format: 'ndjson-gz-enc',
          encrypted: true,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
          createdBy: 'Admin',
          note: 'AES-256-GCM encrypted snapshot',
          totalDocuments: 0,
          collectionCounts: {},
          dbName: 'Encrypted',
        });
      } else if (filename.endsWith('.ndjson.gz')) {
        const meta = await readLocalNdjsonMeta(fullPath);
        snapshots.push({
          filename,
          storage: 'local',
          format: 'ndjson-gz',
          sizeBytes: stat.size,
          createdAt: meta?.createdAt || stat.mtime.toISOString(),
          createdBy: meta?.createdBy || 'Admin',
          note: meta?.note || 'Compressed local snapshot',
          totalDocuments: meta?.totalDocuments || 0,
          collectionCounts: meta?.collectionCounts || {},
          dbName: meta?.dbName || 'Unknown',
        });
      } else {
        const raw = fs.readFileSync(fullPath, 'utf-8');
        const parsed = JSON.parse(raw);
        snapshots.push({
          filename,
          storage: 'local',
          format: 'json',
          sizeBytes: stat.size,
          createdAt: parsed?.meta?.createdAt || stat.mtime.toISOString(),
          createdBy: parsed?.meta?.createdBy || 'Admin',
          note: parsed?.meta?.note || 'Database snapshot',
          totalDocuments: parsed?.meta?.totalDocuments || 0,
          collectionCounts: parsed?.meta?.collectionCounts || {},
          dbName: parsed?.meta?.dbName || 'Unknown',
        });
      }
    } catch {
      // skip unreadable file
    }
  }

  snapshots.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    snapshots,
    storageProvider: driveStatus.configured ? 'gdrive' : 'local',
    folderId: driveStatus.folderId,
    folderName: driveStatus.folderName,
    authMode: driveStatus.authMode,
    cloudError: driveStatus.error,
  };
}

/**
 * Deletes old snapshots beyond `retentionCount` so Drive/disk usage stays bounded.
 */
export async function enforceBackupRetention(
  storage: BackupStorageKind,
  retentionCount: number
): Promise<number> {
  let deleted = 0;

  if (storage === 'gdrive') {
    const driveStatus = await getDriveConnectionStatus();
    if (!driveStatus.configured) return 0;
    const files = await listGoogleDriveBackups();
    const backupFiles = files
      .filter((f) => isSafeBackupFilename(f.name))
      .sort((a, b) => {
        const ma = safeParseDriveDescription(a.description);
        const mb = safeParseDriveDescription(b.description);
        const ta = new Date(String(ma.createdAt || a.createdTime || 0)).getTime();
        const tb = new Date(String(mb.createdAt || b.createdTime || 0)).getTime();
        return tb - ta;
      });

    const stale = backupFiles.slice(retentionCount);
    for (const file of stale) {
      try {
        await deleteGoogleDriveFile(file.id);
        deleted += 1;
      } catch (err) {
        console.error('Failed to prune old Google Drive backup:', file.name, err);
      }
    }
    return deleted;
  }

  ensureLocalBackupDir();
  const localFiles = fs
    .readdirSync(LOCAL_BACKUP_DIR)
    .filter((f) => SAFE_BACKUP_FILENAME_REGEX.test(f))
    .map((f) => ({ name: f, mtime: fs.statSync(path.join(LOCAL_BACKUP_DIR, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);

  const stale = localFiles.slice(retentionCount);
  for (const item of stale) {
    try {
      fs.unlinkSync(path.join(LOCAL_BACKUP_DIR, item.name));
      deleted += 1;
    } catch {
      // ignore
    }
  }
  return deleted;
}

/**
 * Opens a readable stream for a snapshot stored in Google Drive or local disk.
 */
export async function openSnapshotStream(
  filename: string,
  preferredStorage?: BackupStorageKind
): Promise<{ stream: Readable; storage: BackupStorageKind; contentType: string } | null> {
  if (!isSafeBackupFilename(filename)) return null;

  const tryDrive = async () => {
    const driveStatus = await getDriveConnectionStatus();
    if (!driveStatus.configured) return null;
    const match = await findGoogleDriveBackupByName(filename);
    if (!match) return null;
    return {
      stream: await openGoogleDriveFileStream(match.id),
      storage: 'gdrive' as const,
      contentType: filename.endsWith('.enc')
        ? 'application/octet-stream'
        : filename.endsWith('.ndjson.gz')
        ? 'application/gzip'
        : 'application/json; charset=utf-8',
    };
  };

  const tryLocal = async () => {
    const fullPath = resolveSafeLocalPath(filename);
    if (!fullPath || !fs.existsSync(fullPath)) return null;
    return {
      stream: fs.createReadStream(fullPath),
      storage: 'local' as const,
      contentType: filename.endsWith('.enc')
        ? 'application/octet-stream'
        : filename.endsWith('.ndjson.gz')
        ? 'application/gzip'
        : 'application/json; charset=utf-8',
    };
  };

  if (preferredStorage === 'local') {
    return (await tryLocal()) || (await tryDrive());
  }
  return (await tryDrive()) || (await tryLocal());
}

/**
 * Deletes a snapshot from Google Drive or local disk.
 */
export async function deleteSnapshotByName(
  filename: string,
  preferredStorage?: BackupStorageKind
): Promise<BackupStorageKind | null> {
  if (!isSafeBackupFilename(filename)) return null;

  const tryDeleteDrive = async (): Promise<boolean> => {
    const driveStatus = await getDriveConnectionStatus();
    if (!driveStatus.configured) return false;
    const match = await findGoogleDriveBackupByName(filename);
    if (!match) return false;
    await deleteGoogleDriveFile(match.id);
    return true;
  };

  const tryDeleteLocal = async (): Promise<boolean> => {
    const fullPath = resolveSafeLocalPath(filename);
    if (!fullPath || !fs.existsSync(fullPath)) return false;
    fs.unlinkSync(fullPath);
    return true;
  };

  if (preferredStorage === 'local') {
    if (await tryDeleteLocal()) return 'local';
    if (await tryDeleteDrive()) return 'gdrive';
    return null;
  }

  if (await tryDeleteDrive()) return 'gdrive';
  if (await tryDeleteLocal()) return 'local';
  return null;
}

/**
 * Flushes a batch of documents for a single collection during streaming restore.
 */
async function flushRestoreBatch(
  entry: BackupCollectionEntry,
  docs: any[],
  mode: 'merge' | 'replace',
  colResult: RestoreCollectionResult
): Promise<void> {
  if (!docs.length) return;

  try {
    if (mode === 'replace') {
      try {
        const insRes = await entry.model.collection.insertMany(docs, { ordered: false });
        colResult.inserted += insRes.insertedCount || docs.length;
      } catch (insErr: any) {
        if (typeof insErr?.result?.insertedCount === 'number') {
          colResult.inserted += insErr.result.insertedCount;
          colResult.skipped += docs.length - insErr.result.insertedCount;
        } else {
          throw insErr;
        }
      }
      return;
    }

    const ops: any[] = [];
    const docsWithoutId: any[] = [];
    for (const doc of docs) {
      if (!doc || typeof doc !== 'object') continue;
      if (doc._id !== undefined && doc._id !== null) {
        const { _id, ...rest } = doc;
        ops.push({
          updateOne: {
            filter: { _id },
            update: { $setOnInsert: rest },
            upsert: true,
          },
        });
      } else {
        docsWithoutId.push(doc);
      }
    }

    if (ops.length > 0) {
      const bulkRes = await entry.model.collection.bulkWrite(ops, { ordered: false });
      const upserted = bulkRes.upsertedCount || 0;
      colResult.inserted += upserted;
      colResult.skipped += ops.length - upserted;
    }
    if (docsWithoutId.length > 0) {
      const insRes = await entry.model.collection.insertMany(docsWithoutId, { ordered: false });
      colResult.inserted += insRes.insertedCount || docsWithoutId.length;
    }
  } catch (err: any) {
    if (typeof err?.result?.upsertedCount === 'number' || typeof err?.result?.insertedCount === 'number') {
      const partial = (err.result.upsertedCount || 0) + (err.result.insertedCount || 0);
      colResult.inserted += partial;
      colResult.skipped += Math.max(0, docs.length - partial);
    }
    colResult.error = err?.message || 'Partial batch restore error';
  }
}

/**
 * Restores selected collections directly from a gzip-compressed NDJSON stream
 * (Firebase Cloud Storage or local disk) without loading the entire backup into RAM.
 */
export async function restoreFromNdjsonGzipStream(
  gzipInputStream: Readable,
  collectionMap: Map<string, BackupCollectionEntry>,
  selectedKeys: string[],
  mode: 'merge' | 'replace',
  currentAdminId?: string
): Promise<{
  results: RestoreCollectionResult[];
  totalInserted: number;
  totalSkipped: number;
  totalDeleted: number;
}> {
  const selectedSet = new Set(selectedKeys);
  const resultMap = new Map<string, RestoreCollectionResult>();
  const batchMap = new Map<string, any[]>();
  const clearedSet = new Set<string>();

  let savedAdminDoc: any = null;
  let adminRestoredInStream = false;
  if (mode === 'replace' && selectedSet.has('users') && currentAdminId) {
    try {
      savedAdminDoc = await User.collection.findOne({ _id: new mongoose.Types.ObjectId(currentAdminId) });
    } catch {
      savedAdminDoc = null;
    }
  }

  for (const key of selectedKeys) {
    const entry = collectionMap.get(key);
    if (!entry) continue;
    resultMap.set(key, {
      key,
      label: entry.label,
      totalInBackup: 0,
      inserted: 0,
      skipped: 0,
      deleted: 0,
    });
    batchMap.set(key, []);

    if (mode === 'replace' && !clearedSet.has(key)) {
      clearedSet.add(key);
      const delRes = await entry.model.collection.deleteMany({});
      resultMap.get(key)!.deleted = delRes.deletedCount || 0;
    }
  }

  const gunzip = zlib.createGunzip();
  gzipInputStream.pipe(gunzip);
  const rl = readline.createInterface({ input: gunzip, crlfDelay: Infinity });

  try {
    for await (const line of rl) {
      if (!line || !line.trim()) continue;
      let parsed: any;
      try {
        parsed = JSON.parse(line);
      } catch {
        continue;
      }
      if (!parsed || parsed.__meta__) continue;

      const key = parsed.c;
      if (!key || !selectedSet.has(key)) continue;
      const entry = collectionMap.get(key);
      const colResult = resultMap.get(key);
      const batch = batchMap.get(key);
      if (!entry || !colResult || !batch) continue;

      const doc = EJSON.deserialize(parsed.d, { relaxed: false });
      if (!doc || typeof doc !== 'object') continue;

      if (key === 'users' && savedAdminDoc && doc._id && String(doc._id) === String(savedAdminDoc._id)) {
        adminRestoredInStream = true;
      }

      colResult.totalInBackup += 1;
      batch.push(doc);

      if (batch.length >= RESTORE_BATCH_SIZE) {
        await flushRestoreBatch(entry, batch.splice(0, batch.length), mode, colResult);
      }
    }

    // Flush remaining documents across every selected collection
    for (const key of selectedKeys) {
      const entry = collectionMap.get(key);
      const colResult = resultMap.get(key);
      const batch = batchMap.get(key);
      if (!entry || !colResult || !batch) continue;

      if (key === 'users' && mode === 'replace' && savedAdminDoc && !adminRestoredInStream) {
        batch.push(savedAdminDoc);
      }
      if (batch.length > 0) {
        await flushRestoreBatch(entry, batch.splice(0, batch.length), mode, colResult);
      }
    }
  } finally {
    rl.close();
  }

  const results = Array.from(resultMap.values());
  const totalInserted = results.reduce((s, r) => s + r.inserted, 0);
  const totalSkipped = results.reduce((s, r) => s + r.skipped, 0);
  const totalDeleted = results.reduce((s, r) => s + r.deleted, 0);

  return { results, totalInserted, totalSkipped, totalDeleted };
}

let scheduledTask: ReturnType<typeof cron.schedule> | null = null;
let scheduledBackupInProgress = false;

/**
 * Starts the daily automated backup cron job (MongoDB Atlas -> gzip stream -> Google Drive).
 * Automatically prunes old snapshots according to `BACKUP_RETENTION_COUNT`.
 */
export function startScheduledBackups(collections: BackupCollectionEntry[]): void {
  const cfg = getBackupScheduleConfig();
  if (!cfg.autoEnabled) {
    console.log('ℹ️ Automated database backups disabled via BACKUP_AUTO_ENABLED=false');
    return;
  }
  if (scheduledTask) return;

  scheduledTask = cron.schedule(
    cfg.cronSchedule,
    async () => {
      if (scheduledBackupInProgress) {
        console.log('⏳ Skipping scheduled backup because a previous backup is still running.');
        return;
      }
      if (mongoose.connection.readyState !== 1) {
        console.warn('⚠️ Skipping scheduled backup because MongoDB is not connected.');
        return;
      }

      scheduledBackupInProgress = true;
      try {
        console.log(`🗄️ Starting scheduled database backup (${cfg.cronSchedule} ${cfg.timezone})...`);
        const snapshot = await createCompressedBackup(
          collections,
          `Scheduled auto-backup (${collections.length} collections)`,
          'system-cron',
          'auto-'
        );
        const pruned = await enforceBackupRetention(snapshot.storage, cfg.retentionCount);
        console.log(
          `✅ Scheduled backup saved to ${snapshot.storage === 'gdrive' ? 'Google Drive' : 'local disk'}: ${snapshot.filename} (${snapshot.totalDocuments} docs, ${(snapshot.sizeBytes / 1024).toFixed(1)} KB)${pruned > 0 ? ` · Pruned ${pruned} old backup(s)` : ''}`
        );
      } catch (err) {
        console.error('❌ Scheduled database backup failed:', err);
      } finally {
        scheduledBackupInProgress = false;
      }
    },
    { timezone: cfg.timezone }
  );

  console.log(
    `🗓️ Automated database backup scheduled (${cfg.cronSchedule} ${cfg.timezone}, retention: last ${cfg.retentionCount} snapshots)`
  );
}
