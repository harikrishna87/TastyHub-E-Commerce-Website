import express, { Router } from 'express';
import multer from 'multer';
import {
  getBackupStatus,
  createServerSnapshot,
  downloadLiveBackup,
  downloadSnapshotFile,
  deleteSnapshotFile,
  restoreFromSnapshot,
  restoreFromUpload,
} from '../Controller/BackupController';
import { protect, authorizeRoles } from '../Middleware/AuthMiddleWare';

const router: Router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 30 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const isJsonExt = file.originalname.toLowerCase().endsWith('.json');
    const isJsonMime = file.mimetype === 'application/json' || file.mimetype === 'text/json';
    if (isJsonExt && isJsonMime) {
      cb(null, true);
    } else {
      cb(new Error('Only valid .json backup files are allowed'));
    }
  },
});

const adminOnly = [
  protect as express.RequestHandler,
  authorizeRoles('admin') as express.RequestHandler,
];

const handleBackupUpload: express.RequestHandler = (req, res, next) => {
  upload.single('backupFile')(req, res, (err: any) => {
    if (err) {
      res.status(400).json({ success: false, message: err.message || 'Invalid backup file upload' });
      return;
    }
    next();
  });
};

router.get('/status', ...adminOnly, getBackupStatus as express.RequestHandler);
router.post('/create', ...adminOnly, createServerSnapshot as express.RequestHandler);
router.get('/download', ...adminOnly, downloadLiveBackup as express.RequestHandler);
router.get('/snapshots/:filename/download', ...adminOnly, downloadSnapshotFile as express.RequestHandler);
router.delete('/snapshots/:filename', ...adminOnly, deleteSnapshotFile as express.RequestHandler);
router.post('/restore/snapshot', ...adminOnly, restoreFromSnapshot as express.RequestHandler);
router.post('/restore/upload', ...adminOnly, handleBackupUpload, restoreFromUpload as express.RequestHandler);

export default router;
