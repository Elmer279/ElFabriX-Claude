import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  FilePlus2,
  FileSpreadsheet,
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
  appendSheetRow,
  createSpreadsheet,
  getSheetValues,
  getSpreadsheetMeta,
  listSpreadsheets,
  SpreadsheetMeta,
  SpreadsheetSummary,
  updateSheetValues,
} from '../services/sheetsService';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmActionModal } from './ConfirmActionModal';

interface GoogleSheetsViewProps {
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
  onAnalyzeSheet: (title: string, content: string) => void;
  onToast: (message: string) => void;
}

function normalizeRows(raw: string[][]): string[][] {
  if (raw.length === 0) return [];
  const maxCols = Math.max(1, ...raw.map((r) => r.length));
  return raw.map((r) => [...r, ...Array(maxCols - r.length).fill('')]);
}

function colLetter(index: number): string {
  let num = index;
  let result = '';
  while (num >= 0) {
    result = String.fromCharCode((num % 26) + 65) + result;
    num = Math.floor(num / 26) - 1;
  }
  return result;
}

export function GoogleSheetsView({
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
  onAnalyzeSheet,
  onToast,
}: GoogleSheetsViewProps) {
  const [sheets, setSheets] = useState<SpreadsheetSummary[]>([]);
  const [search, setSearch] = useState('');
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [meta, setMeta] = useState<SpreadsheetMeta | null>(null);
  const [activeTab, setActiveTab] = useState<string>('');
  const [originalRows, setOriginalRows] = useState<string[][]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [newRowDraft, setNewRowDraft] = useState('');

  const [newSheetOpen, setNewSheetOpen] = useState(false);
  const [newSheetTitle, setNewSheetTitle] = useState('');
  const [creatingSheet, setCreatingSheet] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadList = useCallback(async () => {
    if (!token) return;
    setLoadingList(true);
    setError(null);
    try {
      const items = await listSpreadsheets(token, search);
      setSheets(items);
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Unable to load Google Sheets.');
    } finally {
      setLoadingList(false);
    }
  }, [token, search, onAuthExpired]);

  useEffect(() => {
    if (token && !needsAuth) void loadList();
  }, [token, needsAuth, loadList]);

  const loadTabData = async (spreadsheetId: string, tabTitle: string) => {
    if (!token) return;
    setLoadingSheet(true);
    setError(null);
    try {
      const values = await getSheetValues(token, spreadsheetId, tabTitle);
      const norm = normalizeRows(values);
      setOriginalRows(norm);
      setRows(norm.map((r) => [...r]));
      setActiveTab(tabTitle);
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Unable to load sheet rows.');
    } finally {
      setLoadingSheet(false);
    }
  };

  const openSpreadsheet = async (summary: SpreadsheetSummary) => {
    if (!token) return;
    setLoadingSheet(true);
    setError(null);
    setNewRowDraft('');
    try {
      const details = await getSpreadsheetMeta(token, summary.id);
      setMeta(details);
      const firstTab = details.tabs[0]?.title;
      if (firstTab) {
        await loadTabData(details.spreadsheetId, firstTab);
      } else {
        setOriginalRows([]);
        setRows([]);
        setActiveTab('');
      }
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Unable to open spreadsheet.');
      setLoadingSheet(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="panel-obsidian rounded-2xl p-12 flex flex-col items-center justify-center gap-3 min-h-[380px]">
        <Loader2 className="w-6 h-6 animate-spin text-[#18f0ea]" />
        <p className="text-[13.5px] text-slate-400">Checking Google Sheets connection...</p>
      </div>
    );
  }

  if (needsAuth || !token) {
    return (
      <div className="max-w-[680px] mx-auto pt-4 sm:pt-8">
        <section className="panel-briefing rounded-[24px] p-8 sm:p-10 text-center space-y-6">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/12 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
            <FileSpreadsheet className="w-7 h-7" />
          </div>
          <div className="space-y-2.5 max-w-[46ch] mx-auto">
            <h1 className="font-display text-[26px] font-semibold text-white tracking-tight">
              Connect Google Sheets
            </h1>
            <p className="text-[14px] text-slate-300 leading-relaxed">
              Sign in with Google to browse spreadsheets, switch real sheet tabs, edit cells, export live Claude agent metrics, and analyze data with Gemini.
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

  const handleCreateSpreadsheet = async (exportAgents: boolean) => {
    const title = newSheetTitle.trim() || `${workspaceName} · Claude Metrics`;
    const tabName = exportAgents ? 'Agents' : 'Data';
    const seedRows = exportAgents
      ? [
          ['Agent Name', 'Model', 'Status', 'Success %', 'Error %', 'Tokens (k)', 'Avg Latency (ms)', 'Monthly Cost (USD)'],
          ...agents.map((a) => [
            a.name,
            a.model,
            a.status,
            String(a.successRate),
            String(a.errorRate),
            String(a.tokensUsedK),
            String(a.avgLatencyMs),
            a.monthlyCostUsd.toFixed(2),
          ]),
        ]
      : [];

    setCreatingSheet(true);
    setError(null);
    try {
      const created = await createSpreadsheet(token, title, tabName, seedRows);
      setNewSheetTitle('');
      setNewSheetOpen(false);
      setMeta(created);
      await loadTabData(created.spreadsheetId, tabName);
      onToast(`Created spreadsheet "${created.title}"`);
      void loadList();
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Unable to create spreadsheet.');
    } finally {
      setCreatingSheet(false);
    }
  };

  const handleCellChange = (rIdx: number, cIdx: number, value: string) => {
    setRows((prev) =>
      prev.map((row, i) =>
        i === rIdx ? row.map((cell, j) => (j === cIdx ? value : cell)) : row
      )
    );
  };

  const isDirty = JSON.stringify(rows) !== JSON.stringify(originalRows);

  const requestSaveEdits = () => {
    if (!meta || !activeTab) return;
    setConfirmState({
      title: 'Save spreadsheet edits?',
      description: `Update tab "${activeTab}" in "${meta.title}" with your edited cell values?`,
      confirmLabel: 'Save edits',
      action: async () => {
        await updateSheetValues(token, meta.spreadsheetId, activeTab, rows);
        setOriginalRows(rows.map((r) => [...r]));
        onToast(`Saved changes to "${activeTab}"`);
      },
    });
  };

  const requestAppendRow = (e: FormEvent) => {
    e.preventDefault();
    if (!meta || !activeTab || !newRowDraft.trim()) return;
    const cells = newRowDraft.split(',').map((c) => c.trim());
    setConfirmState({
      title: 'Append new row?',
      description: `Append a new row (${cells.join(' | ')}) to tab "${activeTab}" in "${meta.title}"?`,
      confirmLabel: 'Append row',
      action: async () => {
        await appendSheetRow(token, meta.spreadsheetId, activeTab, cells);
        setNewRowDraft('');
        onToast(`Added row to "${activeTab}"`);
        await loadTabData(meta.spreadsheetId, activeTab);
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

  const colCount = rows[0]?.length ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
            Google Sheets
          </h1>
          <p className="text-[13px] text-slate-400 mt-1">
            Connected as <span className="text-slate-200">{user?.email || 'Google account'}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadList()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.07] text-[12.5px] text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setNewSheetOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold hover:bg-[#52fff9] cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New sheet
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

      {/* Inline Sheet Creator */}
      {newSheetOpen && (
        <div className="panel-obsidian rounded-xl p-4 flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={newSheetTitle}
            onChange={(e) => setNewSheetTitle(e.target.value)}
            placeholder={`Spreadsheet title (default: ${workspaceName} · Claude Metrics)`}
            className="flex-1 min-w-[220px] h-9 px-3 rounded-lg bg-[#0a0d13] border border-white/[0.08] text-[13px] text-white focus:outline-none focus:border-[#18f0ea]/50"
            autoFocus
          />
          <button
            type="button"
            disabled={creatingSheet}
            onClick={() => void handleCreateSpreadsheet(false)}
            className="px-3.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-[12.5px] text-white cursor-pointer disabled:opacity-50"
          >
            {creatingSheet ? 'Creating...' : 'Create blank'}
          </button>
          <button
            type="button"
            disabled={creatingSheet}
            onClick={() => void handleCreateSpreadsheet(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Export agent metrics
          </button>
          <button
            type="button"
            onClick={() => setNewSheetOpen(false)}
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

      {/* Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <div className="xl:col-span-3 panel-obsidian rounded-2xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Sheets..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#0b0e14] border border-white/[0.06] text-[13px] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#18f0ea]/45"
            />
          </div>

          {loadingList ? (
            <div className="space-y-2 py-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-11 rounded-lg bg-white/[0.04] animate-pulse" />
              ))}
            </div>
          ) : sheets.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-slate-400">
              {search.trim()
                ? `No spreadsheets match "${search}".`
                : 'No Google Sheets found in your Drive.'}
            </div>
          ) : (
            <div className="space-y-1 max-h-[520px] overflow-y-auto pr-1">
              {sheets.map((s) => {
                const isSelected = meta?.spreadsheetId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => void openSpreadsheet(s)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#18f0ea]/10 border border-[#18f0ea]/35 text-white'
                        : 'border border-transparent hover:bg-white/[0.04] text-slate-300'
                    }`}
                  >
                    <FileSpreadsheet
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-emerald-300' : 'text-slate-500'
                      }`}
                    />
                    <span className="text-[13px] font-medium truncate">{s.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Grid Editor */}
        <div className="xl:col-span-9 panel-obsidian rounded-2xl p-5 min-h-[460px] flex flex-col gap-4">
          {loadingSheet ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-[#18f0ea]" />
              <span className="text-[13px]">Loading spreadsheet from Google Sheets...</span>
            </div>
          ) : !meta ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-12">
              <FileSpreadsheet className="w-8 h-8 text-slate-600" />
              <p className="text-[14px] text-slate-300">
                Select a spreadsheet on the left to inspect or edit rows.
              </p>
              <p className="text-[12.5px] text-slate-500">
                Or create a new sheet populated with your live Claude agent metrics.
              </p>
            </div>
          ) : (
            <>
              {/* Title + Actions */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/[0.06]">
                <div className="min-w-0">
                  <h2 className="font-display text-[18px] font-semibold text-white truncate">
                    {meta.title}
                  </h2>
                  <p className="text-[11.5px] font-mono-tabular text-slate-500 mt-0.5">
                    {rows.length} rows · {colCount} cols{isDirty ? ' · Unsaved edits' : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const csv = rows.map((r) => r.join(', ')).join('\n');
                      onAnalyzeSheet(`${meta.title} (${activeTab})`, csv);
                    }}
                    disabled={rows.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8576f5]/15 border border-[#8576f5]/40 text-[#d0c9ff] hover:bg-[#8576f5]/25 text-[12px] font-medium disabled:opacity-40 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Analyze with Gemini
                  </button>
                  {meta.spreadsheetUrl && (
                    <a
                      href={meta.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[12px] text-slate-200"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open in Sheets
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={!isDirty}
                    onClick={requestSaveEdits}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#18f0ea] text-[#052325] text-[12px] font-semibold hover:bg-[#52fff9] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save edits
                  </button>
                </div>
              </div>

              {/* Dynamic Tab Selector (actual sheet names from API metadata) */}
              {meta.tabs.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {meta.tabs.map((tab) => (
                    <button
                      key={tab.sheetId}
                      type="button"
                      onClick={() => void loadTabData(meta.spreadsheetId, tab.title)}
                      className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                        activeTab === tab.title
                          ? 'bg-[#28243c] text-white border border-[#8576f5]/45'
                          : 'bg-[#0b0e14] text-slate-400 border border-white/[0.06] hover:text-white'
                      }`}
                    >
                      {tab.title}
                    </button>
                  ))}
                </div>
              )}

              {/* Editable Spreadsheet Grid */}
              {rows.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-slate-400 bg-[#0b0e14] rounded-xl border border-white/[0.05]">
                  This sheet tab is currently empty. Add your first row below.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-white/[0.06] bg-[#0a0d13] max-h-[380px]">
                  <table className="w-full border-collapse text-[12.5px] font-mono-tabular">
                    <thead className="sticky top-0 bg-[#151822] z-10">
                      <tr>
                        <th className="w-10 py-2 px-2 text-center text-slate-500 border-r border-b border-white/[0.06] font-normal">
                          #
                        </th>
                        {Array.from({ length: colCount }).map((_, cIdx) => (
                          <th
                            key={cIdx}
                            className="py-2 px-2.5 text-left text-slate-400 border-r border-b border-white/[0.06] font-medium min-w-[120px]"
                          >
                            {colLetter(cIdx)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-white/[0.02]">
                          <td className="py-1 px-2 text-center text-slate-500 border-r border-b border-white/[0.05] select-none">
                            {rIdx + 1}
                          </td>
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className="p-0 border-r border-b border-white/[0.05]"
                            >
                              <input
                                type="text"
                                value={cell}
                                onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                                className={`w-full px-2.5 py-1.5 bg-transparent focus:outline-none focus:bg-[#18f0ea]/[0.08] ${
                                  rIdx === 0 ? 'font-semibold text-white' : 'text-slate-200'
                                }`}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Append Row Composer */}
              <form
                onSubmit={requestAppendRow}
                className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]"
              >
                <input
                  type="text"
                  value={newRowDraft}
                  onChange={(e) => setNewRowDraft(e.target.value)}
                  placeholder="Append comma-separated row (e.g. Value 1, Value 2, Value 3)"
                  className="flex-1 min-w-[220px] h-9 px-3 rounded-lg bg-[#0a0d13] border border-white/[0.08] text-[13px] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#18f0ea]/45"
                />
                <button
                  type="submit"
                  disabled={!newRowDraft.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-[12.5px] text-white disabled:opacity-40 cursor-pointer"
                >
                  Append row
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      <ConfirmActionModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirm'}
        destructive={false}
        busy={confirmBusy}
        onConfirm={() => void executeConfirmed()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
