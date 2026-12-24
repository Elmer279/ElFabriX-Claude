import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  FilePlus2,
  FileText,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { ClaudeAgent } from '../types';
import { DriveAuthError } from '../services/driveService';
import {
  appendGoogleDocContent,
  createGoogleDoc,
  getGoogleDoc,
  GoogleDocDetail,
  GoogleDocSummary,
  listGoogleDocs,
  replaceGoogleDocContent,
} from '../services/docsService';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmActionModal } from './ConfirmActionModal';

interface GoogleDocsViewProps {
  user: User | null;
  token: string | null;
  isCheckingAuth: boolean;
  needsAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  workspaceName: string;
  agents: ClaudeAgent[];
  onSignIn: () => void;
  onSignOut: () => void;
  onAuthExpired: () => void;
  onAnalyzeDoc: (title: string, content: string) => void;
  onToast: (message: string) => void;
}

export function GoogleDocsView({
  user,
  token,
  isCheckingAuth,
  needsAuth,
  isSigningIn,
  authNotice,
  workspaceName,
  agents,
  onSignIn,
  onSignOut,
  onAuthExpired,
  onAnalyzeDoc,
  onToast,
}: GoogleDocsViewProps) {
  const [docs, setDocs] = useState<GoogleDocSummary[]>([]);
  const [search, setSearch] = useState('');
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedSummary, setSelectedSummary] = useState<GoogleDocSummary | null>(null);
  const [activeDoc, setActiveDoc] = useState<GoogleDocDetail | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [appendText, setAppendText] = useState('');

  const [newDocOpen, setNewDocOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [creatingDoc, setCreatingDoc] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    destructive: boolean;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadDocs = useCallback(async () => {
    if (!token) return;
    setLoadingList(true);
    setError(null);
    try {
      const items = await listGoogleDocs(token, search);
      setDocs(items);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to load Google Docs.');
    } finally {
      setLoadingList(false);
    }
  }, [token, search, onAuthExpired]);

  useEffect(() => {
    if (token && !needsAuth) {
      void loadDocs();
    }
  }, [token, needsAuth, loadDocs]);

  const openDocument = async (summary: GoogleDocSummary) => {
    if (!token) return;
    setSelectedSummary(summary);
    setLoadingDoc(true);
    setError(null);
    setAppendText('');
    try {
      const detail = await getGoogleDoc(token, summary.id);
      setActiveDoc(detail);
      setDraftText(detail.text);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to open document.');
    } finally {
      setLoadingDoc(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="panel-obsidian rounded-2xl p-12 flex flex-col items-center justify-center gap-3 min-h-[380px]">
        <Loader2 className="w-6 h-6 animate-spin text-[#18f0ea]" />
        <p className="text-[13.5px] text-slate-400">Checking Google Docs connection...</p>
      </div>
    );
  }

  if (needsAuth || !token) {
    return (
      <div className="max-w-[680px] mx-auto pt-4 sm:pt-8">
        <section className="panel-briefing rounded-[24px] p-8 sm:p-10 text-center space-y-6">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#8576f5]/15 border border-[#8576f5]/35 flex items-center justify-center text-[#b4a9ff]">
            <FileText className="w-7 h-7" />
          </div>

          <div className="space-y-2.5 max-w-[46ch] mx-auto">
            <h1 className="font-display text-[26px] font-semibold text-white tracking-tight">
              Connect Google Docs
            </h1>
            <p className="text-[14px] text-slate-300 leading-relaxed">
              Sign in with Google to browse, create, read, and update Google Docs right inside ElFabriX - Claude, export live agent summaries, and analyze documents with Gemini.
            </p>
          </div>

          <div className="flex flex-col items-center gap-3 pt-1">
            <GoogleSignInButton onClick={onSignIn} loading={isSigningIn} />
            {authNotice && (
              <p role="alert" className="text-[12.5px] text-[#ffb199] max-w-[42ch]">
                {authNotice}
              </p>
            )}
          </div>
        </section>
      </div>
    );
  }

  const handleCreateDoc = async (includeAgentSummary: boolean) => {
    const title = newDocTitle.trim() || `${workspaceName} · Claude Report`;
    const initialBody = includeAgentSummary
      ? [
          `${workspaceName} — Claude Agent Snapshot`,
          `Generated: ${new Date().toLocaleString()}`,
          '',
          ...agents.map(
            (a) =>
              `• ${a.name} (${a.model}, ${a.status}): ${a.successRate}% success, ${a.errorRate}% error, ${a.tokensUsedK}k tokens, ${a.avgLatencyMs}ms avg latency`
          ),
        ].join('\n')
      : '';

    setCreatingDoc(true);
    setError(null);
    try {
      const created = await createGoogleDoc(token, title, initialBody);
      setNewDocTitle('');
      setNewDocOpen(false);
      setActiveDoc(created);
      setDraftText(created.text);
      setSelectedSummary({
        id: created.documentId,
        name: created.title,
        webViewLink: `https://docs.google.com/document/d/${created.documentId}/edit`,
      });
      onToast(`Created "${created.title}"`);
      void loadDocs();
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Unable to create document.');
    } finally {
      setCreatingDoc(false);
    }
  };

  const requestSaveChanges = () => {
    if (!activeDoc) return;
    setConfirmState({
      title: 'Update Google Doc?',
      description: `Overwrite the text body of "${activeDoc.title}" with your current edits?`,
      confirmLabel: 'Save changes',
      destructive: false,
      action: async () => {
        const updated = await replaceGoogleDocContent(
          token,
          activeDoc.documentId,
          draftText
        );
        setActiveDoc(updated);
        setDraftText(updated.text);
        onToast(`Saved changes to "${updated.title}"`);
      },
    });
  };

  const requestAppendNote = (e: FormEvent) => {
    e.preventDefault();
    if (!activeDoc || !appendText.trim()) return;
    const note = appendText.trim();
    setConfirmState({
      title: 'Append text to Google Doc?',
      description: `Append this note to the end of "${activeDoc.title}"?`,
      confirmLabel: 'Append text',
      destructive: false,
      action: async () => {
        const updated = await appendGoogleDocContent(
          token,
          activeDoc.documentId,
          note
        );
        setActiveDoc(updated);
        setDraftText(updated.text);
        setAppendText('');
        onToast(`Appended note to "${updated.title}"`);
      },
    });
  };

  const executeConfirmed = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch (err) {
      setConfirmState(null);
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setConfirmBusy(false);
    }
  };

  const isDirty = activeDoc !== null && draftText !== activeDoc.text;
  const wordCount = draftText.trim() ? draftText.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
            Google Docs
          </h1>
          <p className="text-[13px] text-slate-400 mt-1">
            Connected as <span className="text-slate-200">{user?.email || 'Google account'}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDocs()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.07] text-[12.5px] text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setNewDocOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold hover:bg-[#52fff9] cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New doc
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {/* Inline New Doc Creator */}
      {newDocOpen && (
        <div className="panel-obsidian rounded-xl p-4 flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={newDocTitle}
            onChange={(e) => setNewDocTitle(e.target.value)}
            placeholder={`Document title (default: ${workspaceName} · Claude Report)`}
            className="flex-1 min-w-[220px] h-9 px-3 rounded-lg bg-[#0a0d13] border border-white/[0.08] text-[13px] text-white focus:outline-none focus:border-[#18f0ea]/50"
            autoFocus
          />
          <button
            type="button"
            disabled={creatingDoc}
            onClick={() => void handleCreateDoc(false)}
            className="px-3.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-[12.5px] text-white cursor-pointer disabled:opacity-50"
          >
            {creatingDoc ? 'Creating...' : 'Create blank'}
          </button>
          <button
            type="button"
            disabled={creatingDoc}
            onClick={() => void handleCreateDoc(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Create with agent snapshot
          </button>
          <button
            type="button"
            onClick={() => setNewDocOpen(false)}
            className="px-3 py-1.5 rounded-lg text-[12.5px] text-slate-400 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#3f2018]/70 border border-[#ff7c52]/40 px-4 py-3 text-[13px] text-[#ffb199]"
        >
          {error}
        </div>
      )}

      {/* Split Workspace: Doc List + Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <div className="xl:col-span-4 panel-obsidian rounded-2xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Google Docs..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#0b0e14] border border-white/[0.06] text-[13px] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#18f0ea]/45"
            />
          </div>

          {loadingList ? (
            <div className="space-y-2 py-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 rounded-lg bg-white/[0.04] animate-pulse" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-slate-400">
              {search.trim()
                ? `No Google Docs match "${search}".`
                : 'No Google Docs found in your Drive.'}
            </div>
          ) : (
            <div className="space-y-1 max-h-[520px] overflow-y-auto pr-1">
              {docs.map((doc) => {
                const isSelected = selectedSummary?.id === doc.id;
                const modified = doc.modifiedTime
                  ? new Date(doc.modifiedTime).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })
                  : '';
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => void openDocument(doc)}
                    className={`w-full flex items-start gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#18f0ea]/10 border border-[#18f0ea]/35 text-white'
                        : 'border border-transparent hover:bg-white/[0.04] text-slate-300'
                    }`}
                  >
                    <FileText
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        isSelected ? 'text-[#18f0ea]' : 'text-slate-500'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium truncate">
                        {doc.name}
                      </div>
                      {modified && (
                        <div className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
                          Updated {modified}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Editor Pane */}
        <div className="xl:col-span-8 panel-obsidian rounded-2xl p-5 min-h-[460px] flex flex-col gap-4">
          {loadingDoc ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-[#18f0ea]" />
              <span className="text-[13px]">Loading document from Google Docs...</span>
            </div>
          ) : !activeDoc ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-12">
              <FileText className="w-8 h-8 text-slate-600" />
              <p className="text-[14px] text-slate-300">
                Select a Google Doc on the left to read or edit it.
              </p>
              <p className="text-[12.5px] text-slate-500">
                You can also create a new document populated with your live Claude agent snapshot.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/[0.06]">
                <div className="min-w-0">
                  <h2 className="font-display text-[18px] font-semibold text-white truncate">
                    {activeDoc.title}
                  </h2>
                  <p className="text-[11.5px] font-mono-tabular text-slate-500 mt-0.5">
                    {wordCount.toLocaleString()} words · {draftText.length.toLocaleString()} chars
                    {isDirty ? ' · Unsaved edits' : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAnalyzeDoc(activeDoc.title, draftText)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8576f5]/15 border border-[#8576f5]/40 text-[#d0c9ff] hover:bg-[#8576f5]/25 text-[12px] font-medium cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Analyze with Gemini
                  </button>
                  {selectedSummary?.webViewLink && (
                    <a
                      href={selectedSummary.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[12px] text-slate-200"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open in Docs
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={!isDirty}
                    onClick={requestSaveChanges}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#18f0ea] text-[#052325] text-[12px] font-semibold hover:bg-[#52fff9] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save changes
                  </button>
                </div>
              </div>

              <textarea
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                rows={14}
                placeholder="Document content..."
                className="flex-1 w-full rounded-xl bg-[#0a0d13] border border-white/[0.07] p-4 text-[13.5px] leading-relaxed text-slate-200 focus:outline-none focus:border-[#18f0ea]/50 resize-y min-h-[260px]"
              />

              {/* Quick Append Form */}
              <form
                onSubmit={requestAppendNote}
                className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]"
              >
                <input
                  type="text"
                  value={appendText}
                  onChange={(e) => setAppendText(e.target.value)}
                  placeholder="Quick append note to end of document..."
                  className="flex-1 min-w-[200px] h-9 px-3 rounded-lg bg-[#0a0d13] border border-white/[0.08] text-[13px] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#18f0ea]/45"
                />
                <button
                  type="submit"
                  disabled={!appendText.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-[12.5px] text-white disabled:opacity-40 cursor-pointer"
                >
                  Append note
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Explicit Confirmation Modal for Doc Writes */}
      <ConfirmActionModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirm'}
        destructive={confirmState?.destructive ?? false}
        busy={confirmBusy}
        onConfirm={() => void executeConfirmed()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
