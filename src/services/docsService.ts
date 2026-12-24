import { DriveAuthError } from './driveService';

export interface GoogleDocSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
  owners?: { displayName?: string; emailAddress?: string }[];
}

export interface GoogleDocDetail {
  documentId: string;
  title: string;
  revisionId?: string;
  text: string;
  endIndex: number;
}

interface DocsParagraphElement {
  textRun?: { content?: string };
}

interface DocsStructuralElement {
  startIndex?: number;
  endIndex?: number;
  paragraph?: {
    elements?: DocsParagraphElement[];
  };
  table?: {
    tableRows?: {
      tableCells?: {
        content?: DocsStructuralElement[];
      }[];
    }[];
  };
}

interface RawGoogleDocument {
  documentId: string;
  title: string;
  revisionId?: string;
  body?: {
    content?: DocsStructuralElement[];
  };
}

async function docsFetch<T>(url: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    throw new DriveAuthError('Your Google session expired. Please sign in again.');
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const msg =
      (errBody as { error?: { message?: string } })?.error?.message ||
      `Google Docs request failed (${res.status})`;
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

function extractElementsText(elements: DocsStructuralElement[] = []): string {
  const chunks: string[] = [];
  for (const el of elements) {
    if (el.paragraph?.elements) {
      for (const pe of el.paragraph.elements) {
        if (pe.textRun?.content) {
          chunks.push(pe.textRun.content);
        }
      }
    } else if (el.table?.tableRows) {
      for (const row of el.table.tableRows) {
        const cellTexts = (row.tableCells ?? []).map((cell) =>
          extractElementsText(cell.content).trim()
        );
        chunks.push(`${cellTexts.join(' | ')}\n`);
      }
    }
  }
  return chunks.join('');
}

export async function listGoogleDocs(
  token: string,
  search = '',
  pageSize = 35
): Promise<GoogleDocSummary[]> {
  const clauses = [
    `mimeType = 'application/vnd.google-apps.document'`,
    'trashed = false',
  ];
  const trimmed = search.trim();
  if (trimmed) {
    const escaped = trimmed.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }
  const q = encodeURIComponent(clauses.join(' and '));
  const fields = encodeURIComponent('files(id,name,modifiedTime,webViewLink,owners(displayName,emailAddress))');
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=${pageSize}&orderBy=modifiedTime desc&fields=${fields}`;
  const data = await docsFetch<{ files?: GoogleDocSummary[] }>(url, token);
  return data.files ?? [];
}

export async function getGoogleDoc(
  token: string,
  documentId: string
): Promise<GoogleDocDetail> {
  const raw = await docsFetch<RawGoogleDocument>(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    token
  );
  const content = raw.body?.content ?? [];
  const lastEl = content[content.length - 1];
  const endIndex = lastEl?.endIndex ?? 1;
  // Strip single trailing document newline for clean editing
  const extracted = extractElementsText(content);
  const text = extracted.endsWith('\n') ? extracted.slice(0, -1) : extracted;
  return {
    documentId: raw.documentId,
    title: raw.title,
    revisionId: raw.revisionId,
    text,
    endIndex,
  };
}

export async function createGoogleDoc(
  token: string,
  title: string,
  initialText = ''
): Promise<GoogleDocDetail> {
  const created = await docsFetch<RawGoogleDocument>(
    'https://docs.googleapis.com/v1/documents',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    }
  );

  if (initialText.trim()) {
    await docsFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: initialText,
              },
            },
          ],
        }),
      }
    );
  }

  return getGoogleDoc(token, created.documentId);
}

export async function replaceGoogleDocContent(
  token: string,
  documentId: string,
  newText: string
): Promise<GoogleDocDetail> {
  const latest = await getGoogleDoc(token, documentId);
  const requests: Record<string, unknown>[] = [];

  if (latest.endIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: latest.endIndex - 1,
        },
      },
    });
  }

  if (newText.length > 0) {
    requests.push({
      insertText: {
        location: { index: 1 },
        text: newText,
      },
    });
  }

  if (requests.length > 0) {
    await docsFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests }),
      }
    );
  }

  return getGoogleDoc(token, documentId);
}

export async function appendGoogleDocContent(
  token: string,
  documentId: string,
  textToAppend: string
): Promise<GoogleDocDetail> {
  const latest = await getGoogleDoc(token, documentId);
  const insertIndex = Math.max(1, latest.endIndex - 1);
  const prefix = latest.text.length > 0 && !latest.text.endsWith('\n') ? '\n\n' : '';

  await docsFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: insertIndex },
              text: `${prefix}${textToAppend}`,
            },
          },
        ],
      }),
    }
  );

  return getGoogleDoc(token, documentId);
}
