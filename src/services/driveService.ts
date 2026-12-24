export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  createdTime?: string;
  starred?: boolean;
  trashed?: boolean;
  webViewLink?: string;
  iconLink?: string;
  owners?: { displayName?: string; emailAddress?: string }[];
  parents?: string[];
}

export interface DriveQuotaInfo {
  user?: {
    displayName?: string;
    emailAddress?: string;
    photoLink?: string;
  };
  storageQuota?: {
    limit?: string;
    usage?: string;
    usageInDrive?: string;
    usageInDriveTrash?: string;
  };
}

export interface DriveActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  targetName: string;
  actor: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function driveFetch<T>(url: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const msg =
      (errBody as { error?: { message?: string } })?.error?.message ||
      `Google Drive request failed (${res.status})`;
    throw new Error(msg);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

export async function listDriveFiles(params: {
  token: string;
  search?: string;
  filter?: 'all' | 'folders' | 'docs' | 'sheets' | 'starred' | 'trash';
  folderId?: string | null;
  pageSize?: number;
}): Promise<DriveFileItem[]> {
  const { token, search = '', filter = 'all', folderId = null, pageSize = 40 } = params;

  const clauses: string[] = [];

  if (filter === 'trash') {
    clauses.push('trashed = true');
  } else {
    clauses.push('trashed = false');
  }

  if (folderId && filter !== 'trash' && filter !== 'starred') {
    clauses.push(`'${folderId.replace(/'/g, "\\'")}' in parents`);
  }

  if (filter === 'folders') {
    clauses.push(`mimeType = '${DRIVE_FOLDER_MIME}'`);
  } else if (filter === 'docs') {
    clauses.push(
      `(mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/pdf' or mimeType = 'text/plain' or mimeType = 'text/markdown')`
    );
  } else if (filter === 'sheets') {
    clauses.push(
      `(mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'text/csv')`
    );
  } else if (filter === 'starred') {
    clauses.push('starred = true');
  }

  const trimmed = search.trim();
  if (trimmed) {
    const escaped = trimmed.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }

  const q = encodeURIComponent(clauses.join(' and '));
  const fields = encodeURIComponent(
    'files(id,name,mimeType,size,modifiedTime,createdTime,starred,trashed,webViewLink,iconLink,owners(displayName,emailAddress),parents)'
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=${pageSize}&orderBy=folder,modifiedTime desc&fields=${fields}`;

  const data = await driveFetch<{ files?: DriveFileItem[] }>(url, token);
  return data.files ?? [];
}

export async function getDriveAbout(token: string): Promise<DriveQuotaInfo> {
  const fields = encodeURIComponent('user(displayName,emailAddress,photoLink),storageQuota');
  return driveFetch<DriveQuotaInfo>(
    `https://www.googleapis.com/drive/v3/about?fields=${fields}`,
    token
  );
}

export async function createDriveFolder(
  token: string,
  name: string,
  parentId?: string | null
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name,
    mimeType: DRIVE_FOLDER_MIME,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }
  return driveFetch<DriveFileItem>('https://www.googleapis.com/drive/v3/files', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metadata),
  });
}

export async function uploadDriveFile(
  token: string,
  file: File,
  parentId?: string | null
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: file.name,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const formData = new FormData();
  formData.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  formData.append('file', file);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    }
  );
  if (res.status === 401) throw new DriveAuthError();
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      (errBody as { error?: { message?: string } })?.error?.message ||
        `Upload failed (${res.status})`
    );
  }
  return res.json() as Promise<DriveFileItem>;
}

export async function renameDriveFile(
  token: string,
  fileId: string,
  newName: string
): Promise<DriveFileItem> {
  return driveFetch<DriveFileItem>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    token,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName }),
    }
  );
}

export async function trashDriveFile(
  token: string,
  fileId: string,
  trashed = true
): Promise<DriveFileItem> {
  return driveFetch<DriveFileItem>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    token,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed }),
    }
  );
}

export async function permanentlyDeleteDriveFile(
  token: string,
  fileId: string
): Promise<void> {
  await driveFetch<void>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    token,
    { method: 'DELETE' }
  );
}

export async function readDriveFileText(
  token: string,
  file: DriveFileItem
): Promise<string> {
  let url: string;
  if (file.mimeType === 'application/vnd.google-apps.document') {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`;
  } else if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`;
  } else if (file.mimeType === 'application/vnd.google-apps.presentation') {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`;
  } else {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;
  }

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new DriveAuthError();
  if (!res.ok) {
    throw new Error(`Unable to read "${file.name}" (${res.status})`);
  }
  const text = await res.text();
  return text.slice(0, 12000);
}

export async function queryDriveActivity(
  token: string,
  pageSize = 6
): Promise<DriveActivityEntry[]> {
  interface RawActivity {
    timestamp?: string;
    primaryActionDetail?: Record<string, unknown>;
    targets?: { driveItem?: { title?: string } }[];
    actors?: { user?: { knownUser?: { isCurrentUser?: boolean; personName?: string } } }[];
  }
  const data = await driveFetch<{ activities?: RawActivity[] }>(
    'https://driveactivity.googleapis.com/v2/activity:query',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageSize }),
    }
  );

  return (data.activities ?? []).map((act, idx) => {
    const detail = act.primaryActionDetail ?? {};
    const actionKey = Object.keys(detail)[0] ?? 'updated';
    const targetName = act.targets?.[0]?.driveItem?.title ?? 'Drive item';
    const knownUser = act.actors?.[0]?.user?.knownUser;
    const actor = knownUser?.isCurrentUser ? 'You' : knownUser?.personName ? 'Collaborator' : 'Member';
    return {
      id: `act-${idx}-${act.timestamp ?? ''}`,
      timestamp: act.timestamp ?? '',
      action: actionKey.charAt(0).toUpperCase() + actionKey.slice(1),
      targetName,
      actor,
    };
  });
}

export function formatBytes(bytesStr?: string): string {
  const bytes = Number(bytesStr);
  if (!bytes || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
