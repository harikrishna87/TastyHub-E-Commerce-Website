import fs from 'fs';
import { Readable } from 'stream';
import { JWT, OAuth2Client } from 'google-auth-library';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive'];

export interface DriveBackupFileMeta {
  id: string;
  name: string;
  sizeBytes: number;
  createdTime: string;
  description: string;
}

export interface DriveConnectionStatus {
  configured: boolean;
  authMode: 'oauth' | 'service-account' | null;
  folderId: string | null;
  folderName: string | null;
  error: string | null;
}

/**
 * Extracts a Google Drive folder ID from either a raw ID or a full Google Drive folder URL.
 */
export function extractDriveFolderId(rawValue?: string): string | null {
  const value = rawValue?.trim();
  if (!value) return null;

  // Matches https://drive.google.com/drive/folders/<ID> or /u/0/folders/<ID>
  const folderUrlMatch = value.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderUrlMatch?.[1]) {
    return folderUrlMatch[1];
  }

  // Matches ?id=<ID>
  const idParamMatch = value.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch?.[1]) {
    return idParamMatch[1];
  }

  // Raw folder ID
  if (/^[a-zA-Z0-9_-]{10,}$/.test(value)) {
    return value;
  }

  return null;
}

const getRawFolderConfig = (): string | undefined =>
  process.env.GOOGLE_DRIVE_FOLDER_ID || process.env.GOOGLE_DRIVE_FOLDER_LINK;

type AuthHolder =
  | { mode: 'oauth'; client: OAuth2Client }
  | { mode: 'service-account'; client: JWT };

function buildAuthHolder(): { holder: AuthHolder | null; error: string | null } {
  const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim();
  const clientId = (process.env.GOOGLE_DRIVE_CLIENT_ID || process.env.GOOGLE_LOGIN_CLIENT_ID)?.trim();
  const clientSecret = (process.env.GOOGLE_DRIVE_CLIENT_SECRET || process.env.GOOGLE_LOGIN_CLIENT_SECRET)?.trim();

  // Preferred for personal Gmail / Google One Drive (uses the user's own Drive storage quota)
  if (refreshToken && clientId && clientSecret) {
    const oauthClient = new OAuth2Client(clientId, clientSecret);
    oauthClient.setCredentials({ refresh_token: refreshToken });
    return { holder: { mode: 'oauth', client: oauthClient }, error: null };
  }

  // Fallback for Google Workspace Shared Drives
  const saEmail = process.env.GOOGLE_CLIENT_EMAIL?.trim();
  const saKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (saEmail && saKey) {
    const jwtClient = new JWT({
      email: saEmail,
      key: saKey,
      scopes: DRIVE_SCOPES,
    });
    return { holder: { mode: 'service-account', client: jwtClient }, error: null };
  }

  return {
    holder: null,
    error:
      'Set GOOGLE_DRIVE_REFRESH_TOKEN (for personal Drive) or service account credentials in Server/.env.',
  };
}

async function getAccessToken(): Promise<{
  token: string;
  authMode: 'oauth' | 'service-account';
  folderId: string;
}> {
  const folderId = extractDriveFolderId(getRawFolderConfig());
  if (!folderId) {
    throw new Error('Set GOOGLE_DRIVE_FOLDER_ID (folder ID or full Drive link) in Server/.env.');
  }

  const { holder, error } = buildAuthHolder();
  if (!holder) {
    throw new Error(error || 'Google Drive authentication is not configured.');
  }

  const tokenResp = await holder.client.getAccessToken();
  const token = typeof tokenResp === 'string' ? tokenResp : tokenResp?.token;
  if (!token) {
    throw new Error('Failed to obtain Google Drive access token.');
  }

  return { token, authMode: holder.mode, folderId };
}

let cachedStatus: DriveConnectionStatus | null = null;
let cachedAt = 0;
const STATUS_CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Verifies Google Drive authentication and confirms the target backup folder is reachable.
 */
export async function getDriveConnectionStatus(forceRefresh = false): Promise<DriveConnectionStatus> {
  const now = Date.now();
  if (!forceRefresh && cachedStatus && now - cachedAt < STATUS_CACHE_TTL_MS) {
    return cachedStatus;
  }

  const folderId = extractDriveFolderId(getRawFolderConfig());
  if (!folderId) {
    cachedStatus = {
      configured: false,
      authMode: null,
      folderId: null,
      folderName: null,
      error:
        'Set GOOGLE_DRIVE_FOLDER_ID (paste your Google Drive folder link or ID) in Server/.env to enable Drive backups.',
    };
    cachedAt = now;
    return cachedStatus;
  }

  const { holder, error: authErr } = buildAuthHolder();
  if (!holder) {
    cachedStatus = {
      configured: false,
      authMode: null,
      folderId,
      folderName: null,
      error: authErr,
    };
    cachedAt = now;
    return cachedStatus;
  }

  try {
    const tokenResp = await holder.client.getAccessToken();
    const token = typeof tokenResp === 'string' ? tokenResp : tokenResp?.token;
    if (!token) {
      throw new Error('Could not obtain a Google Drive access token.');
    }

    const res = await fetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(folderId)}?fields=id,name,mimeType,trashed&supportsAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      let message = `Google Drive folder check failed (HTTP ${res.status}).`;
      try {
        const parsed = JSON.parse(bodyText);
        if (parsed?.error?.message) message = parsed.error.message;
      } catch {
        // ignore parse failure
      }
      throw new Error(message);
    }

    const meta = (await res.json()) as { id: string; name: string; mimeType: string; trashed?: boolean };
    if (meta.trashed) {
      throw new Error(`Google Drive folder "${meta.name}" is in Trash.`);
    }
    if (meta.mimeType !== 'application/vnd.google-apps.folder') {
      throw new Error('GOOGLE_DRIVE_FOLDER_ID must point to a Google Drive folder, not a file.');
    }

    cachedStatus = {
      configured: true,
      authMode: holder.mode,
      folderId: meta.id,
      folderName: meta.name,
      error: null,
    };
  } catch (err: any) {
    cachedStatus = {
      configured: false,
      authMode: holder.mode,
      folderId,
      folderName: null,
      error:
        holder.mode === 'service-account'
          ? `${err?.message || 'Drive access failed.'} (Note: personal Gmail Drive requires GOOGLE_DRIVE_REFRESH_TOKEN; service accounts only have quota on Workspace Shared Drives.)`
          : err?.message || 'Could not connect to Google Drive.',
    };
  }

  cachedAt = now;
  return cachedStatus;
}

/**
 * Streams a compressed local temp file into Google Drive via resumable upload.
 * Keeps memory usage low and reliably handles large backups.
 */
export async function uploadFileToGoogleDrive(
  localFilePath: string,
  filename: string,
  contentType: string,
  descriptionJson: string
): Promise<DriveBackupFileMeta> {
  const { token, authMode, folderId } = await getAccessToken();
  const stat = fs.statSync(localFilePath);

  const initRes = await fetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,size,createdTime,description`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': contentType,
        'X-Upload-Content-Length': String(stat.size),
      },
      body: JSON.stringify({
        name: filename,
        parents: [folderId],
        description: descriptionJson,
      }),
    }
  );

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    const quotaHint =
      authMode === 'service-account' && errText.includes('storageQuotaExceeded')
        ? ' Personal Gmail Drive does not grant quota to service accounts — configure GOOGLE_DRIVE_REFRESH_TOKEN in Server/.env or use a Workspace Shared Drive.'
        : '';
    throw new Error(`Failed to initiate Google Drive upload (HTTP ${initRes.status}): ${errText}${quotaHint}`);
  }

  const uploadUrl = initRes.headers.get('location');
  if (!uploadUrl) {
    throw new Error('Google Drive did not return a resumable upload URL.');
  }

  const nodeStream = fs.createReadStream(localFilePath);
  const webBody = Readable.toWeb(nodeStream) as ReadableStream;

  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(stat.size),
    },
    body: webBody,
    // Required by Node.js undici when streaming a request body
    duplex: 'half',
  } as RequestInit);

  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => '');
    const quotaHint =
      authMode === 'service-account' && errText.includes('storageQuotaExceeded')
        ? ' Personal Gmail Drive does not grant quota to service accounts — configure GOOGLE_DRIVE_REFRESH_TOKEN in Server/.env.'
        : '';
    throw new Error(`Google Drive upload failed (HTTP ${putRes.status}): ${errText}${quotaHint}`);
  }

  const uploaded = (await putRes.json()) as {
    id: string;
    name: string;
    size?: string;
    createdTime?: string;
    description?: string;
  };

  return {
    id: uploaded.id,
    name: uploaded.name,
    sizeBytes: Number(uploaded.size) || stat.size,
    createdTime: uploaded.createdTime || new Date().toISOString(),
    description: uploaded.description || descriptionJson,
  };
}

/**
 * Lists backup files inside the configured Google Drive folder (metadata only — no file downloads).
 */
export async function listGoogleDriveBackups(): Promise<DriveBackupFileMeta[]> {
  const { token, folderId } = await getAccessToken();
  const query = `'${folderId.replace(/'/g, "\\'")}' in parents and trashed = false`;
  const params = new URLSearchParams({
    q: query,
    fields: 'files(id,name,size,createdTime,description)',
    orderBy: 'createdTime desc',
    pageSize: '100',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Failed to list Google Drive backups (HTTP ${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    files?: Array<{ id: string; name: string; size?: string; createdTime?: string; description?: string }>;
  };

  return (data.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    sizeBytes: Number(f.size) || 0,
    createdTime: f.createdTime || new Date().toISOString(),
    description: f.description || '',
  }));
}

/**
 * Finds a single backup file inside the configured Google Drive folder by exact filename.
 */
export async function findGoogleDriveBackupByName(filename: string): Promise<DriveBackupFileMeta | null> {
  const { token, folderId } = await getAccessToken();
  const escapedName = filename.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const query = `'${folderId.replace(/'/g, "\\'")}' in parents and name = '${escapedName}' and trashed = false`;
  const params = new URLSearchParams({
    q: query,
    fields: 'files(id,name,size,createdTime,description)',
    pageSize: '5',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as {
    files?: Array<{ id: string; name: string; size?: string; createdTime?: string; description?: string }>;
  };
  const match = data.files?.[0];
  if (!match) return null;

  return {
    id: match.id,
    name: match.name,
    sizeBytes: Number(match.size) || 0,
    createdTime: match.createdTime || new Date().toISOString(),
    description: match.description || '',
  };
}

/**
 * Streams a backup file directly from Google Drive (no full-file buffering in memory).
 */
export async function openGoogleDriveFileStream(fileId: string): Promise<Readable> {
  const { token } = await getAccessToken();
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Failed to stream Google Drive backup (HTTP ${res.status}): ${errText}`);
  }

  return Readable.fromWeb(res.body as any);
}

/**
 * Permanently deletes a backup file from Google Drive.
 */
export async function deleteGoogleDriveFile(fileId: string): Promise<void> {
  const { token } = await getAccessToken();
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!res.ok && res.status !== 204 && res.status !== 404) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Failed to delete Google Drive backup (HTTP ${res.status}): ${errText}`);
  }
}
