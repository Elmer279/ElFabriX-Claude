import { DriveAuthError } from './driveService';

export interface GmailHeader {
  name: string;
  value: string;
}

export interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  snippet: string;
  labelIds: string[];
  from: string;
  to: string;
  subject: string;
  date: string;
  unread: boolean;
  starred: boolean;
}

export interface GmailMessageDetail extends GmailMessageSummary {
  bodyText: string;
}

async function gmailFetch<T>(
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
      `Gmail request failed (${res.status})`;
    throw new Error(msg);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

function getHeader(headers: GmailHeader[] = [], name: string): string {
  const target = name.toLowerCase();
  return headers.find((h) => h.name.toLowerCase() === target)?.value ?? '';
}

function decodeBase64Url(encoded?: string): string {
  if (!encoded) return '';
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function stripHtmlToPlainText(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  return (doc.body?.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

function extractBodyText(payload?: GmailPart): string {
  if (!payload) return '';

  // Direct text/plain body
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  // Recursive multipart search preferring text/plain
  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      const nested = extractBodyText(part);
      if (nested) return nested;
    }
  }

  // Fallback to sanitized plain text from text/html
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlToPlainText(decodeBase64Url(payload.body.data));
  }

  return decodeBase64Url(payload.body?.data);
}

interface RawGmailMessage {
  id: string;
  threadId: string;
  snippet?: string;
  labelIds?: string[];
  payload?: GmailPart & { headers?: GmailHeader[] };
}

function mapSummary(raw: RawGmailMessage): GmailMessageSummary {
  const headers = raw.payload?.headers ?? [];
  const labelIds = raw.labelIds ?? [];
  return {
    id: raw.id,
    threadId: raw.threadId,
    snippet: raw.snippet ?? '',
    labelIds,
    from: getHeader(headers, 'From') || 'Unknown sender',
    to: getHeader(headers, 'To'),
    subject: getHeader(headers, 'Subject') || '(No subject)',
    date: getHeader(headers, 'Date'),
    unread: labelIds.includes('UNREAD'),
    starred: labelIds.includes('STARRED'),
  };
}

export async function listGmailMessages(params: {
  token: string;
  labelId?: 'INBOX' | 'STARRED' | 'SENT' | 'DRAFT' | 'TRASH';
  query?: string;
  maxResults?: number;
}): Promise<GmailMessageSummary[]> {
  const { token, labelId = 'INBOX', query = '', maxResults = 20 } = params;
  const searchParams = new URLSearchParams();
  searchParams.set('maxResults', String(maxResults));
  searchParams.set('labelIds', labelId);
  if (query.trim()) {
    searchParams.set('q', query.trim());
  }

  const list = await gmailFetch<{ messages?: { id: string; threadId: string }[] }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${searchParams.toString()}`,
    token
  );
  const refs = list.messages ?? [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.map((ref) =>
      gmailFetch<RawGmailMessage>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`,
        token
      )
    )
  );
  return details.map(mapSummary);
}

export async function getGmailMessage(
  token: string,
  messageId: string
): Promise<GmailMessageDetail> {
  const raw = await gmailFetch<RawGmailMessage>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}?format=full`,
    token
  );
  const summary = mapSummary(raw);
  const extracted = extractBodyText(raw.payload);
  return {
    ...summary,
    bodyText: extracted || summary.snippet || '(No readable text content)',
  };
}

export async function sendGmailMessage(
  token: string,
  params: { to: string; subject: string; body: string }
): Promise<{ id: string }> {
  const safeTo = params.to.replace(/[\r\n]/g, '').trim();
  const safeSubject = params.subject.replace(/[\r\n]/g, '').trim();
  const rawMime = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body,
  ].join('\r\n');

  return gmailFetch<{ id: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw: encodeBase64Url(rawMime) }),
    }
  );
}

export async function modifyGmailLabels(
  token: string,
  messageId: string,
  body: { addLabelIds?: string[]; removeLabelIds?: string[] }
): Promise<void> {
  await gmailFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/modify`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
}

export async function trashGmailMessage(
  token: string,
  messageId: string
): Promise<void> {
  await gmailFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/trash`,
    token,
    { method: 'POST' }
  );
}

export async function deleteGmailMessagePermanently(
  token: string,
  messageId: string
): Promise<void> {
  await gmailFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}`,
    token,
    { method: 'DELETE' }
  );
}
