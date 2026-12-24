import { DriveAuthError } from './driveService';

export interface SpreadsheetSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SheetTabMeta {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  tabs: SheetTabMeta[];
}

async function sheetsFetch<T>(
  url: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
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
      `Google Sheets request failed (${res.status})`;
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

function escapeSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

export async function listSpreadsheets(
  token: string,
  search = '',
  pageSize = 35
): Promise<SpreadsheetSummary[]> {
  const clauses = [
    `mimeType = 'application/vnd.google-apps.spreadsheet'`,
    'trashed = false',
  ];
  const trimmed = search.trim();
  if (trimmed) {
    const escaped = trimmed.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }
  const q = encodeURIComponent(clauses.join(' and '));
  const fields = encodeURIComponent('files(id,name,modifiedTime,webViewLink)');
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=${pageSize}&orderBy=modifiedTime desc&fields=${fields}`;
  const data = await sheetsFetch<{ files?: SpreadsheetSummary[] }>(url, token);
  return data.files ?? [];
}

export async function getSpreadsheetMeta(
  token: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  interface RawSpreadsheet {
    spreadsheetId: string;
    properties?: { title?: string };
    spreadsheetUrl?: string;
    sheets?: {
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }[];
  }

  const fields = encodeURIComponent(
    'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties)'
  );
  const raw = await sheetsFetch<RawSpreadsheet>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=${fields}`,
    token
  );

  return {
    spreadsheetId: raw.spreadsheetId,
    title: raw.properties?.title ?? 'Untitled spreadsheet',
    spreadsheetUrl: raw.spreadsheetUrl,
    tabs: (raw.sheets ?? []).map((s, i) => ({
      sheetId: s.properties?.sheetId ?? i,
      title: s.properties?.title ?? `Tab ${i + 1}`,
      rowCount: s.properties?.gridProperties?.rowCount ?? 100,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function getSheetValues(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  a1Bounds = 'A1:N80'
): Promise<string[][]> {
  const range = encodeURIComponent(`${escapeSheetTitle(sheetTitle)}!${a1Bounds}`);
  const data = await sheetsFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    token
  );
  return data.values ?? [];
}

export async function updateSheetValues(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  values: string[][]
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetTitle(sheetTitle)}!A1`);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values }),
    }
  );
}

export async function appendSheetRow(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  row: string[]
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetTitle(sheetTitle)}!A1`);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [row] }),
    }
  );
}

export async function createSpreadsheet(
  token: string,
  title: string,
  sheetTitle: string,
  rows: string[][] = []
): Promise<SpreadsheetMeta> {
  const created = await sheetsFetch<{ spreadsheetId: string }>(
    'https://sheets.googleapis.com/v4/spreadsheets',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        properties: { title },
        sheets: [{ properties: { title: sheetTitle } }],
      }),
    }
  );

  if (rows.length > 0) {
    await updateSheetValues(token, created.spreadsheetId, sheetTitle, rows);
  }

  return getSpreadsheetMeta(token, created.spreadsheetId);
}
