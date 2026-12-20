import { Request, Response } from 'express';
import mongoose from 'mongoose';
import path from 'path';
import Order from '../Models/Orders';
import User from '../Models/Users';
import Product from '../Models/Products';
import Restaurant from '../Models/Restaurant';
import Coupon from '../Models/Coupon';
import ComboDeal from '../Models/ComboDeal';
import GiftCard from '../Models/GiftCard';
import Discount from '../Models/Discount';
import OfferBanner from '../Models/OfferBanner';
import ProductReview from '../Models/ProductReview';
import DeliveryReview from '../Models/DeliveryReview';
import Inquiry from '../Models/Inquiry';
import Transaction from '../Models/Transaction';
import WithdrawalRequest from '../Models/WithdrawalRequest';
import FAQ from '../Models/FAQ';
import Favorites from '../Models/Favorites';
import Cart from '../Models/Cart_Items';
import Notification from '../Models/Notification';
import AdminNotification from '../Models/AdminNotification';
import SystemSettings from '../Models/SystemSettings';
import ChatHistory from '../Models/ChatHistory';
import { getPublicErrorMessage } from '../Utils/security';
import {
  BackupCollectionEntry,
  BackupStorageKind,
  createCompressedBackup,
  decryptBufferAesGcm,
  deleteSnapshotByName,
  enforceBackupRetention,
  getBackupEncryptionKey,
  getBackupScheduleConfig,
  isSafeBackupFilename,
  listAllSnapshots,
  openSnapshotStream,
  readEncryptedStreamToBuffer,
  restoreFromNdjsonGzipStream,
  startScheduledBackups,
} from '../Utils/cloudBackupService';

const EJSON = mongoose.mongo.BSON.EJSON;

const BACKUP_COLLECTIONS: BackupCollectionEntry[] = [
  { key: 'products', label: 'Products & Menu', group: 'Core Catalog', description: 'All menu dishes, prices, descriptions, ingredients & ratings', icon: 'pi pi-box', model: Product },
  { key: 'restaurants', label: 'Restaurants', group: 'Core Catalog', description: 'Partner restaurants, cuisines, ratings & delivery info', icon: 'pi pi-shop', model: Restaurant },
  { key: 'orders', label: 'Orders', group: 'Sales & Users', description: 'Complete customer order history, items, addresses & statuses', icon: 'pi pi-shopping-bag', model: Order },
  { key: 'users', label: 'Users & Accounts', group: 'Sales & Users', description: 'Customers, admins & delivery executives (includes password hashes)', icon: 'pi pi-users', model: User, sensitive: true },
  { key: 'transactions', label: 'Wallet Transactions', group: 'Sales & Users', description: 'Customer wallet credit and debit ledger entries', icon: 'pi pi-wallet', model: Transaction },
  { key: 'withdrawals', label: 'Withdrawal Requests', group: 'Sales & Users', description: 'Delivery executive payout requests and approvals', icon: 'pi pi-money-bill', model: WithdrawalRequest },
  { key: 'coupons', label: 'Coupons', group: 'Promotions & Offers', description: 'Promo coupon codes, discount rules & expiry dates', icon: 'pi pi-ticket', model: Coupon },
  { key: 'discounts', label: 'Catalog Discounts', group: 'Promotions & Offers', description: 'Product and category discount campaigns', icon: 'pi pi-percentage', model: Discount },
  { key: 'comboDeals', label: 'Combo Deals', group: 'Promotions & Offers', description: 'Bundled meal deals, pricing & usage limits', icon: 'pi pi-gift', model: ComboDeal },
  { key: 'giftCards', label: 'Gift Cards', group: 'Promotions & Offers', description: 'Prepaid gift card codes, values & balances', icon: 'pi pi-credit-card', model: GiftCard },
  { key: 'offerBanners', label: 'Offer Banners', group: 'Promotions & Offers', description: 'Homepage promotional banners and linked categories', icon: 'pi pi-image', model: OfferBanner },
  { key: 'productReviews', label: 'Product Reviews', group: 'Engagement & Support', description: 'Customer ratings and written reviews on dishes', icon: 'pi pi-star', model: ProductReview },
  { key: 'deliveryReviews', label: 'Delivery Reviews', group: 'Engagement & Support', description: 'Ratings, feedback & complaints on deliveries', icon: 'pi pi-truck', model: DeliveryReview },
  { key: 'inquiries', label: 'Enquiries', group: 'Engagement & Support', description: 'Custom order, catering & contact enquiries', icon: 'pi pi-envelope', model: Inquiry },
  { key: 'faqs', label: 'FAQs', group: 'Engagement & Support', description: 'Frequently asked questions and answers', icon: 'pi pi-question-circle', model: FAQ },
  { key: 'favorites', label: 'Favorites / Wishlists', group: 'Engagement & Support', description: 'Customer saved favorite menu items', icon: 'pi pi-heart', model: Favorites },
  { key: 'carts', label: 'Active Carts', group: 'Engagement & Support', description: 'Customer shopping cart contents', icon: 'pi pi-shopping-cart', model: Cart },
  { key: 'notifications', label: 'User Notifications', group: 'System & Logs', description: 'Customer push/in-app notification records', icon: 'pi pi-bell', model: Notification },
  { key: 'adminNotifications', label: 'Admin Notifications', group: 'System & Logs', description: 'Admin dashboard alert logs', icon: 'pi pi-inbox', model: AdminNotification },
  { key: 'chatHistory', label: 'Chat History', group: 'System & Logs', description: 'AI chatbot conversation histories', icon: 'pi pi-comments', model: ChatHistory },
  { key: 'systemSettings', label: 'System Settings', group: 'System & Logs', description: 'Store status, delivery fees & support contact config', icon: 'pi pi-cog', model: SystemSettings },
];

const COLLECTION_MAP = new Map<string, BackupCollectionEntry>(
  BACKUP_COLLECTIONS.map((c) => [c.key, c])
);

export const initScheduledDatabaseBackups = (): void => {
  startScheduledBackups(BACKUP_COLLECTIONS);
};

const parseSelectedKeys = (raw: any): string[] => {
  if (!raw) return BACKUP_COLLECTIONS.map((c) => c.key);
  let arr: string[] = [];
  if (Array.isArray(raw)) {
    arr = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) arr = parsed;
      } catch {
        arr = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
      }
    } else {
      arr = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  const valid = arr.filter((k) => COLLECTION_MAP.has(k));
  return valid.length > 0 ? valid : BACKUP_COLLECTIONS.map((c) => c.key);
};

const buildBackupPayload = async (keys: string[], note: string, createdBy: string) => {
  const collectionsData: Record<string, any[]> = {};
  const counts: Record<string, number> = {};
  let totalDocuments = 0;

  for (const key of keys) {
    const entry = COLLECTION_MAP.get(key);
    if (!entry) continue;
    const docs = await entry.model.collection.find({}).toArray();
    collectionsData[key] = docs;
    counts[key] = docs.length;
    totalDocuments += docs.length;
  }

  return {
    meta: {
      app: 'TastyHub',
      version: '1.0',
      dbName: mongoose.connection.name || 'tastyhub',
      createdAt: new Date().toISOString(),
      createdBy,
      note: note || 'Manual full database backup',
      totalDocuments,
      collectionCounts: counts,
    },
    collections: collectionsData,
  };
};

interface RestoreCollectionResult {
  key: string;
  label: string;
  totalInBackup: number;
  inserted: number;
  skipped: number;
  deleted: number;
  error?: string;
}

const runRestoreEngine = async (
  payload: any,
  selectedKeys: string[],
  mode: 'merge' | 'replace',
  currentAdminId?: string
): Promise<{ results: RestoreCollectionResult[]; totalInserted: number; totalSkipped: number; totalDeleted: number }> => {
  if (!payload || typeof payload !== 'object' || !payload.collections || typeof payload.collections !== 'object') {
    throw new Error('Invalid backup file format: missing "collections" object.');
  }

  let savedAdminDoc: any = null;
  if (mode === 'replace' && selectedKeys.includes('users') && currentAdminId) {
    try {
      const adminObjectId = new mongoose.Types.ObjectId(currentAdminId);
      savedAdminDoc = await User.collection.findOne({ _id: adminObjectId });
    } catch {
      savedAdminDoc = null;
    }
  }

  const results: RestoreCollectionResult[] = [];
  let totalInserted = 0;
  let totalSkipped = 0;
  let totalDeleted = 0;

  for (const key of selectedKeys) {
    const entry = COLLECTION_MAP.get(key);
    if (!entry) continue;

    const rawDocs = payload.collections[key];
    if (!Array.isArray(rawDocs)) {
      continue;
    }

    const colResult: RestoreCollectionResult = {
      key,
      label: entry.label,
      totalInBackup: rawDocs.length,
      inserted: 0,
      skipped: 0,
      deleted: 0,
    };

    try {
      if (mode === 'replace') {
        const delRes = await entry.model.collection.deleteMany({});
        colResult.deleted = delRes.deletedCount || 0;
        totalDeleted += colResult.deleted;

        const docsToInsert = [...rawDocs];
        if (key === 'users' && savedAdminDoc) {
          const existsInBackup = docsToInsert.some(
            (d: any) => d?._id && String(d._id) === String(savedAdminDoc._id)
          );
          if (!existsInBackup) {
            docsToInsert.push(savedAdminDoc);
          }
        }

        if (docsToInsert.length > 0) {
          try {
            const insRes = await entry.model.collection.insertMany(docsToInsert, { ordered: false });
            colResult.inserted = insRes.insertedCount || docsToInsert.length;
          } catch (insErr: any) {
            if (typeof insErr?.result?.insertedCount === 'number') {
              colResult.inserted = insErr.result.insertedCount;
              colResult.skipped = docsToInsert.length - colResult.inserted;
            } else {
              throw insErr;
            }
          }
        }
      } else {

        if (rawDocs.length > 0) {
          const ops: any[] = [];
          const docsWithoutId: any[] = [];

          for (const doc of rawDocs) {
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
        }
      }
    } catch (err: any) {
      if (typeof err?.result?.upsertedCount === 'number' || typeof err?.result?.insertedCount === 'number') {
        const partialInserted = (err.result.upsertedCount || 0) + (err.result.insertedCount || 0);
        colResult.inserted += partialInserted;
        colResult.skipped = Math.max(0, colResult.totalInBackup - colResult.inserted);
      }
      colResult.error = err.message || 'Unknown restore error';
    }

    totalInserted += colResult.inserted;
    totalSkipped += colResult.skipped;
    results.push(colResult);
  }

  return { results, totalInserted, totalSkipped, totalDeleted };
};

export const getBackupStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const collectionsStatus = await Promise.all(
      BACKUP_COLLECTIONS.map(async (entry) => {
        let count = 0;
        try {
          count = await entry.model.collection.countDocuments();
        } catch {
          count = 0;
        }
        return {
          key: entry.key,
          label: entry.label,
          group: entry.group,
          description: entry.description,
          icon: entry.icon,
          count,
          sensitive: Boolean(entry.sensitive),
        };
      })
    );

    const totalDocuments = collectionsStatus.reduce((s, c) => s + c.count, 0);
    const { snapshots, storageProvider, folderId, folderName, authMode, cloudError } = await listAllSnapshots();
    const schedule = getBackupScheduleConfig();

    res.status(200).json({
      success: true,
      dbName: mongoose.connection.name || 'Unknown',
      dbConnected: mongoose.connection.readyState === 1,
      totalDocuments,
      totalCollections: BACKUP_COLLECTIONS.length,
      collections: collectionsStatus,
      snapshots,
      lastBackupAt: snapshots.length > 0 ? snapshots[0].createdAt : null,
      storage: {
        provider: storageProvider,
        folderId,
        folderName,
        authMode,
        cloudConfigured: storageProvider === 'gdrive',
        encryptionEnabled: Boolean(getBackupEncryptionKey()),
        cloudError,
      },
      schedule,
    });
  } catch (err: any) {
    console.error('Error getting backup status:', err);
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(err, 'Failed to retrieve database backup status'),
    });
  }
};

export const createServerSnapshot = async (req: Request, res: Response): Promise<void> => {
  try {
    const keys = parseSelectedKeys(req.body?.collections);
    const entries = keys
      .map((k) => COLLECTION_MAP.get(k))
      .filter((e): e is BackupCollectionEntry => Boolean(e));
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : 'Manual database snapshot';
    const createdBy = (req.user as any)?.email || (req.user as any)?.name || 'Admin';

    const snapshot = await createCompressedBackup(entries, note, createdBy);
    const { retentionCount } = getBackupScheduleConfig();
    const pruned = await enforceBackupRetention(snapshot.storage, retentionCount);
    const destinationLabel = snapshot.storage === 'gdrive' ? 'Google Drive' : 'local server disk';

    res.status(201).json({
      success: true,
      message: `Compressed snapshot saved to ${destinationLabel} (${snapshot.totalDocuments} docs across ${entries.length} collections)${pruned > 0 ? ` · Pruned ${pruned} old snapshot(s)` : ''}.`,
      snapshot,
    });
  } catch (err: any) {
    console.error('Error creating backup snapshot:', err);
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(err, 'Failed to create database snapshot'),
    });
  }
};

export const downloadLiveBackup = async (req: Request, res: Response): Promise<void> => {
  try {
    const keys = parseSelectedKeys(req.query?.collections);
    const note = typeof req.query?.note === 'string' ? req.query.note.trim().slice(0, 200) : 'Downloaded live backup';
    const createdBy = (req.user as any)?.email || (req.user as any)?.name || 'Admin';

    const payload = await buildBackupPayload(keys, note, createdBy);
    const serialized = EJSON.serialize(payload, { relaxed: false });
    const dateSlug = new Date().toISOString().slice(0, 10);
    const filename = `tastyhub-backup-${dateSlug}.json`;

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(JSON.stringify(serialized, null, 2));
  } catch (err: any) {
    console.error('Error downloading backup:', err);
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(err, 'Failed to export database backup'),
    });
  }
};

const parsePreferredStorage = (raw: unknown): BackupStorageKind | undefined => {
  if (raw === 'local') return 'local';
  if (raw === 'gdrive') return 'gdrive';
  return undefined;
};

export const downloadSnapshotFile = async (req: Request, res: Response): Promise<void> => {
  try {
    const { filename } = req.params;
    const preferredStorage = parsePreferredStorage(req.query?.storage);
    if (!isSafeBackupFilename(filename)) {
      res.status(400).json({ success: false, message: 'Invalid snapshot filename' });
      return;
    }

    const opened = await openSnapshotStream(filename, preferredStorage);
    if (!opened) {
      res.status(404).json({ success: false, message: 'Snapshot file not found' });
      return;
    }

    res.setHeader('Content-Type', opened.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${path.basename(filename)}"`);
    opened.stream.on('error', (streamErr) => {
      console.error('Error streaming snapshot download:', streamErr);
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: 'Failed to stream snapshot file' });
      } else {
        res.end();
      }
    });
    opened.stream.pipe(res);
  } catch (err: any) {
    console.error('Error downloading snapshot:', err);
    res.status(500).json({ success: false, message: getPublicErrorMessage(err, 'Failed to download snapshot') });
  }
};

export const deleteSnapshotFile = async (req: Request, res: Response): Promise<void> => {
  try {
    const { filename } = req.params;
    const preferredStorage = parsePreferredStorage(req.query?.storage);
    if (!isSafeBackupFilename(filename)) {
      res.status(400).json({ success: false, message: 'Invalid snapshot filename' });
      return;
    }

    const deletedFrom = await deleteSnapshotByName(filename, preferredStorage);
    if (!deletedFrom) {
      res.status(404).json({ success: false, message: 'Snapshot file not found' });
      return;
    }
    res.status(200).json({
      success: true,
      message: `Snapshot "${path.basename(filename)}" deleted from ${deletedFrom === 'gdrive' ? 'Google Drive' : 'local server disk'}.`,
    });
  } catch (err: any) {
    console.error('Error deleting snapshot:', err);
    res.status(500).json({ success: false, message: getPublicErrorMessage(err, 'Failed to delete snapshot') });
  }
};

const readStreamToUtf8 = async (stream: NodeJS.ReadableStream): Promise<string> => {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf-8');
};

export const restoreFromSnapshot = async (req: Request, res: Response): Promise<void> => {
  try {
    const { filename, mode, storage } = req.body || {};
    if (!filename || typeof filename !== 'string' || !isSafeBackupFilename(filename)) {
      res.status(400).json({ success: false, message: 'Valid snapshot filename is required' });
      return;
    }

    const preferredStorage = parsePreferredStorage(storage);
    const opened = await openSnapshotStream(filename, preferredStorage);
    if (!opened) {
      res.status(404).json({ success: false, message: 'Snapshot file not found' });
      return;
    }

    const restoreMode: 'merge' | 'replace' = mode === 'replace' ? 'replace' : 'merge';
    const currentAdminId = (req.user as any)?._id ? String((req.user as any)._id) : undefined;
    let summary: { results: RestoreCollectionResult[]; totalInserted: number; totalSkipped: number; totalDeleted: number };

    if (filename.endsWith('.ndjson.gz.enc')) {
      const encKey = getBackupEncryptionKey();
      if (!encKey) {
        res.status(400).json({ success: false, message: 'BACKUP_ENCRYPTION_KEY is required to restore an encrypted snapshot.' });
        return;
      }
      const encryptedBuf = await readEncryptedStreamToBuffer(opened.stream);
      const decryptedGz = decryptBufferAesGcm(encryptedBuf, encKey);
      const { Readable } = await import('stream');
      const selectedKeys = parseSelectedKeys(req.body?.collections);
      summary = await restoreFromNdjsonGzipStream(
        Readable.from(decryptedGz),
        COLLECTION_MAP,
        selectedKeys,
        restoreMode,
        currentAdminId
      );
    } else if (filename.endsWith('.ndjson.gz')) {
      const selectedKeys = parseSelectedKeys(req.body?.collections);
      summary = await restoreFromNdjsonGzipStream(
        opened.stream,
        COLLECTION_MAP,
        selectedKeys,
        restoreMode,
        currentAdminId
      );
    } else {
      const raw = await readStreamToUtf8(opened.stream);
      const payload = EJSON.deserialize(JSON.parse(raw), { relaxed: false });
      const availableKeys = Object.keys(payload?.collections || {}).filter((k) => COLLECTION_MAP.has(k));
      const selectedKeys = req.body?.collections
        ? parseSelectedKeys(req.body.collections).filter((k) => availableKeys.includes(k))
        : availableKeys;
      summary = await runRestoreEngine(payload, selectedKeys, restoreMode, currentAdminId);
    }

    const sourceLabel = opened.storage === 'gdrive' ? 'Google Drive' : 'local server disk';
    res.status(200).json({
      success: true,
      mode: restoreMode,
      storage: opened.storage,
      message: `Restore from ${sourceLabel} complete! Inserted ${summary.totalInserted} documents (${summary.totalSkipped} skipped${restoreMode === 'replace' ? `, ${summary.totalDeleted} replaced` : ''}).`,
      summary,
    });
  } catch (err: any) {
    console.error('Error restoring from snapshot:', err);
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(err, 'Failed to restore database from snapshot'),
    });
  }
};

export const restoreFromUpload = async (req: Request, res: Response): Promise<void> => {
  try {
    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file) {
      res.status(400).json({ success: false, message: 'Please upload a valid .json backup file' });
      return;
    }

    let parsedJson: any;
    try {
      parsedJson = JSON.parse(file.buffer.toString('utf-8'));
    } catch {
      res.status(400).json({ success: false, message: 'Uploaded file is not valid JSON' });
      return;
    }

    const payload = EJSON.deserialize(parsedJson, { relaxed: false });
    if (!payload || typeof payload !== 'object' || !payload.collections || typeof payload.collections !== 'object') {
      res.status(400).json({ success: false, message: 'Invalid TastyHub backup file: missing "collections" section' });
      return;
    }

    const restoreMode: 'merge' | 'replace' = req.body?.mode === 'replace' ? 'replace' : 'merge';
    const availableKeys = Object.keys(payload.collections).filter((k) => COLLECTION_MAP.has(k));
    if (availableKeys.length === 0) {
      res.status(400).json({ success: false, message: 'No recognized TastyHub collections found in backup file' });
      return;
    }

    const selectedKeys = req.body?.collections
      ? parseSelectedKeys(req.body.collections).filter((k) => availableKeys.includes(k))
      : availableKeys;

    const currentAdminId = (req.user as any)?._id ? String((req.user as any)._id) : undefined;
    const summary = await runRestoreEngine(payload, selectedKeys, restoreMode, currentAdminId);

    res.status(200).json({
      success: true,
      mode: restoreMode,
      message: `Uploaded backup restored! Inserted ${summary.totalInserted} documents (${summary.totalSkipped} skipped${restoreMode === 'replace' ? `, ${summary.totalDeleted} replaced` : ''}).`,
      summary,
    });
  } catch (err: any) {
    console.error('Error restoring from uploaded backup:', err);
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(err, 'Failed to restore database from uploaded file'),
    });
  }
};
