import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Loader2,
  LogOut,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  createDriveFolder,
  DRIVE_FOLDER_MIME,
  DriveActivityEntry,
  DriveAuthError,
  DriveFileItem,
  DriveQuotaInfo,
  formatBytes,
  getDriveAbout,
  listDriveFiles,
  permanentlyDeleteDriveFile,
  queryDriveActivity,
  readDriveFileText,
  renameDriveFile,
  trashDriveFile,
  uploadDriveFile,
} from '../services/driveService';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmActionModal } from './ConfirmActionModal';

type DriveFilter = 'all' | 'folders' | 'docs' | 'sheets' | 'starred' | 'trash';

interface GoogleDriveViewProps {
  user: User | null;
  token: string | null;
  isCheckingAuth: boolean;
  needsAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onAuthExpired: () => void;
  onAnalyzeFile: (title: string, content: string) => void;
  onToast: (message: string) => void;
}

const FILTER_TABS: { id: DriveFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'folders', label: 'Folders' },
  { id: 'docs', label: 'Docs & PDFs' },
  { id: 'sheets', label: 'Sheets' },
  { id: 'starred', label: 'Starred' },
  { id: 'trash', label: 'Trash' },
];

export function GoogleDriveView({
  user,
  token,
  isCheckingAuth,
  needsAuth,
  isSigningIn,
  authNotice,
  onSignIn,
  onSignOut,
  onAuthExpired,
  onAnalyzeFile,
  onToast,
}: GoogleDriveViewProps) {
  const [filter, setFilter] = useState<DriveFilter>('all');
  const [search, setSearch] = useState('');
  const [folderTrail, setFolderTrail] = useState<{ id: string | null; name: string }[]>([
    { id: null, name: 'My Drive' },
  ]);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quota, setQuota] = useState<DriveQuotaInfo | null>(null);
  const [activity, setActivity] = useState<DriveActivityEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewFile, setPreviewFile] = useState<{ file: DriveFileItem; content: string } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [renameTarget, setRenameTarget] = useState<{ file: DriveFileItem; draft: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    destructive: boolean;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const uploadInputRef = useRef<HTMLInputElement>(null);
  const currentFolder = folderTrail[folderTrail.length - 1];

  const loadFiles = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    setSelectedIds([]);
    try {
      const items = await listDriveFiles({
        token,
        search,
        filter,
        folderId: currentFolder.id,
      });
      setFiles(items);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to load Google Drive files.');
    } finally {
      setLoading(false);
    }
  }, [token, search, filter, currentFolder.id, onAuthExpired]);

  const loadMeta = useCallback(async () => {
    if (!token) return;
    try {
      const [aboutData, actData] = await Promise.allSettled([
        getDriveAbout(token),
        queryDriveActivity(token, 5),
      ]);
      if (aboutData.status === 'fulfilled') {
        setQuota(aboutData.value);
      } else if (aboutData.reason instanceof DriveAuthError) {
        onAuthExpired();
        return;
      }
      if (actData.status === 'fulfilled') {
        setActivity(actData.value);
      }
    } catch {
      // Non-fatal metadata fetch
    }
  }, [token, onAuthExpired]);

  useEffect(() => {
    if (token && !needsAuth) {
      void loadFiles();
    }
  }, [token, needsAuth, loadFiles]);

  useEffect(() => {
    if (token && !needsAuth) {
      void loadMeta();
    }
  }, [token, needsAuth, loadMeta]);

  // Auth loading state
  if (isCheckingAuth) {
    return (
      <div className="panel-obsidian rounded-2xl p-12 flex flex-col items-center justify-center gap-3 min-h-[380px]">
        <Loader2 className="w-6 h-6 animate-spin text-[#18f0ea]" />
        <p className="text-[13.5px] text-slate-400">Checking Google Drive connection...</p>
      </div>
    );
  }

  // Signed-out connect screen (zero mock Drive data)
  if (needsAuth || !token) {
    return (
      <div className="max-w-[680px] mx-auto pt-4 sm:pt-8">
        <section className="panel-briefing rounded-[24px] p-8 sm:p-10 text-center space-y-6">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#18f0ea]/12 border border-[#18f0ea]/30 flex items-center justify-center text-[#18f0ea]">
            <HardDrive className="w-7 h-7" />
          </div>

          <div className="space-y-2.5 max-w-[46ch] mx-auto">
            <h1 className="font-display text-[26px] font-semibold text-white tracking-tight">
              Connect Google Drive
            </h1>
            <p className="text-[14px] text-slate-300 leading-relaxed">
              Sign in with Google to browse, search, upload, and organize your Drive files directly inside ElFabriX - Claude, and send documents straight to Gemini for analysis.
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

          <div className="pt-4 border-t border-white/[0.07] grid grid-cols-1 sm:grid-cols-3 gap-4 text-left text-[12.5px] text-slate-400">
            <div>
              <div className="text-slate-200 font-medium mb-0.5">Browse & search</div>
              <p>Navigate folders, Docs, Sheets, PDFs, starred files, and recent activity.</p>
            </div>
            <div>
              <div className="text-slate-200 font-medium mb-0.5">Upload & manage</div>
              <p>Create folders, upload files, rename items, or trash with confirmation.</p>
            </div>
            <div>
              <div className="text-slate-200 font-medium mb-0.5">Gemini analysis</div>
              <p>Read document contents and inspect them with the live Gemini Advisor.</p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const usageBytes = Number(quota?.storageQuota?.usage ?? 0);
  const limitBytes = Number(quota?.storageQuota?.limit ?? 0);
  const usagePct = limitBytes > 0 ? Math.min(100, Math.round((usageBytes / limitBytes) * 100)) : 0;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOpenFolder = (file: DriveFileItem) => {
    setFilter('all');
    setFolderTrail((prev) => [...prev, { id: file.id, name: file.name }]);
  };

  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    try {
      await createDriveFolder(token, trimmed, currentFolder.id);
      setNewFolderName('');
      setNewFolderOpen(false);
      onToast(`Created folder "${trimmed}"`);
      void loadFiles();
      void loadMeta();
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Unable to create folder.');
    }
  };

  const handleUploadSelected = async (filesList: FileList | null) => {
    if (!filesList || filesList.length === 0) return;
    const file = filesList[0];
    setUploading(true);
    setError(null);
    try {
      await uploadDriveFile(token, file, currentFolder.id);
      onToast(`Uploaded "${file.name}" to ${currentFolder.name}`);
      void loadFiles();
      void loadMeta();
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploading(false);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const handlePreview = async (file: DriveFileItem) => {
    setPreviewLoading(true);
    setPreviewFile({ file, content: '' });
    try {
      const content = await readDriveFileText(token, file);
      setPreviewFile({ file, content });
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setPreviewFile(null);
        onAuthExpired();
      } else {
        setPreviewFile({
          file,
          content: `Preview unavailable for this file type.\n\n${err instanceof Error ? err.message : ''}`,
        });
      }
    } finally {
      setPreviewLoading(false);
    }
  };

  const requestRename = (e: FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const nextName = renameTarget.draft.trim();
    if (!nextName || nextName === renameTarget.file.name) {
      setRenameTarget(null);
      return;
    }
    const target = renameTarget.file;
    setRenameTarget(null);
    setConfirmState({
      title: 'Rename Drive file?',
      description: `Rename "${target.name}" to "${nextName}" in Google Drive?`,
      confirmLabel: 'Rename',
      destructive: false,
      action: async () => {
        await renameDriveFile(token, target.id, nextName);
        onToast(`Renamed to "${nextName}"`);
        await loadFiles();
      },
    });
  };

  const requestTrashOrDelete = (targets: DriveFileItem[], permanent: boolean) => {
    const names = targets.slice(0, 3).map((t) => `"${t.name}"`).join(', ');
    const more = targets.length > 3 ? ` and ${targets.length - 3} more` : '';
    setConfirmState({
      title: permanent
        ? `Permanently delete ${targets.length} item${targets.length > 1 ? 's' : ''}?`
        : `Move ${targets.length} item${targets.length > 1 ? 's' : ''} to Trash?`,
      description: permanent
        ? `This will permanently delete ${names}${more} from Google Drive. This action cannot be undone.`
        : `Move ${names}${more} to Google Drive Trash? You can restore items from Trash later.`,
      confirmLabel: permanent ? 'Delete permanently' : 'Move to Trash',
      destructive: true,
      action: async () => {
        for (const item of targets) {
          if (permanent) {
            await permanentlyDeleteDriveFile(token, item.id);
          } else {
            await trashDriveFile(token, item.id, true);
          }
        }
        onToast(
          permanent
            ? `Deleted ${targets.length} item${targets.length > 1 ? 's' : ''}`
            : `Moved ${targets.length} item${targets.length > 1 ? 's' : ''} to Trash`
        );
        await loadFiles();
        await loadMeta();
      },
    });
  };

  const requestRestore = (file: DriveFileItem) => {
    setConfirmState({
      title: 'Restore from Trash?',
      description: `Restore "${file.name}" back to your Google Drive?`,
      confirmLabel: 'Restore',
      destructive: false,
      action: async () => {
        await trashDriveFile(token, file.id, false);
        onToast(`Restored "${file.name}"`);
        await loadFiles();
      },
    });
  };

  const executeConfirmedAction = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch (err) {
      setConfirmState(null);
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setConfirmBusy(false);
    }
  };

  const selectedFiles = files.filter((f) => selectedIds.includes(f.id));

  const renderFileIcon = (mimeType: string) => {
    if (mimeType === DRIVE_FOLDER_MIME) {
      return <Folder className="w-4 h-4 text-[#18f0ea]" />;
    }
    if (mimeType.includes('spreadsheet') || mimeType === 'text/csv') {
      return <FileSpreadsheet className="w-4 h-4 text-emerald-400" />;
    }
    return <FileText className="w-4 h-4 text-slate-300" />;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
            Google Drive
          </h1>
          <p className="text-[13px] text-slate-400 mt-1">
            Connected as <span className="text-slate-200">{user?.email || quota?.user?.emailAddress || 'Google account'}</span>
            {limitBytes > 0 && (
              <>
                <span className="mx-2 text-slate-600">·</span>
                <span className="font-mono-tabular">
                  {formatBytes(String(usageBytes))} / {formatBytes(String(limitBytes))} ({usagePct}%)
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={uploadInputRef}
            type="file"
            className="hidden"
            onChange={(e) => void handleUploadSelected(e.target.files)}
          />
          <button
            type="button"
            onClick={() => {
              void loadFiles();
              void loadMeta();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.07] text-[12.5px] text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setNewFolderOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.07] text-[12.5px] text-slate-200 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 text-[#18f0ea]" />
            New folder
          </button>
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold hover:bg-[#52fff9] disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {uploading ? 'Uploading...' : 'Upload file'}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            title="Disconnect Google Drive"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {/* Inline New Folder Creator */}
      {newFolderOpen && (
        <form
          onSubmit={(e) => void handleCreateFolder(e)}
          className="panel-obsidian rounded-xl p-3.5 flex flex-wrap items-center gap-2.5"
        >
          <input
            type="text"
            required
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder={`New folder inside ${currentFolder.name}...`}
            className="flex-1 min-w-[200px] h-9 px-3 rounded-lg bg-[#0a0d13] border border-white/[0.08] text-[13px] text-white focus:outline-none focus:border-[#18f0ea]/50"
            autoFocus
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold cursor-pointer"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => setNewFolderOpen(false)}
            className="px-3 py-1.5 rounded-lg text-[12.5px] text-slate-400 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Storage Quota Bar */}
      {limitBytes > 0 && (
        <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#18f0ea] to-[#8576f5] transition-all"
            style={{ width: `${usagePct}%` }}
          />
        </div>
      )}

      {/* Filter Tabs + Search + Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#13161f] border border-white/[0.06]">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilter(tab.id);
                if (tab.id === 'trash' || tab.id === 'starred') {
                  setFolderTrail([{ id: null, name: 'My Drive' }]);
                }
              }}
              className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#28243c] text-white border border-[#8576f5]/45'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Drive files..."
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#13161f] border border-white/[0.06] text-[13px] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#18f0ea]/45"
          />
        </div>
      </div>

      {/* Folder Breadcrumb Trail + Bulk Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
        <div className="flex items-center gap-1 text-slate-400 overflow-x-auto">
          {folderTrail.map((crumb, idx) => (
            <span key={`${crumb.id ?? 'root'}-${idx}`} className="inline-flex items-center gap-1 whitespace-nowrap">
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-600" />}
              <button
                type="button"
                onClick={() => setFolderTrail((prev) => prev.slice(0, idx + 1))}
                className={`hover:text-white transition-colors cursor-pointer ${
                  idx === folderTrail.length - 1 ? 'text-white font-medium' : ''
                }`}
              >
                {crumb.name}
              </button>
            </span>
          ))}
        </div>

        {selectedFiles.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="font-mono-tabular text-slate-400">
              {selectedFiles.length} selected
            </span>
            <button
              type="button"
              onClick={() => requestTrashOrDelete(selectedFiles, filter === 'trash')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#ff7c52]/15 border border-[#ff7c52]/40 text-[#ff9b7b] hover:bg-[#ff7c52]/25 text-[12px] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {filter === 'trash' ? 'Delete selected' : 'Trash selected'}
            </button>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#3f2018]/70 border border-[#ff7c52]/40 px-4 py-3 flex items-center justify-between gap-3 text-[13px] text-[#ffb199]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadFiles()}
            className="text-[12px] font-medium text-white underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Split: File Table + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-9 panel-obsidian rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-4 space-y-2.5" aria-busy="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-11 rounded-lg bg-white/[0.04] animate-pulse"
                />
              ))}
            </div>
          ) : files.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <p className="text-[14px] text-slate-300">
                {search.trim()
                  ? `No Google Drive files match "${search}".`
                  : filter === 'trash'
                    ? 'Your Google Drive Trash is empty.'
                    : 'No files in this folder yet.'}
              </p>
              {!search.trim() && filter !== 'trash' && (
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  className="mt-2 px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold cursor-pointer"
                >
                  Upload first file
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse">
                <thead>
                  <tr className="bg-[#161922]/85 text-[11px] font-medium text-slate-400 tracking-[0.04em]">
                    <th className="w-10 py-2.5 pl-4 text-left">
                      <input
                        type="checkbox"
                        checked={files.length > 0 && selectedIds.length === files.length}
                        onChange={(e) =>
                          setSelectedIds(e.target.checked ? files.map((f) => f.id) : [])
                        }
                        className="accent-[#18f0ea]"
                        aria-label="Select all files"
                      />
                    </th>
                    <th className="text-left font-medium py-2.5 px-3">Name</th>
                    <th className="text-left font-medium py-2.5 px-3">Modified</th>
                    <th className="text-right font-medium py-2.5 px-3">Size</th>
                    <th className="text-right font-medium py-2.5 pr-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.045]">
                  {files.map((file) => {
                    const isFolder = file.mimeType === DRIVE_FOLDER_MIME;
                    const isSelected = selectedIds.includes(file.id);
                    const modified = file.modifiedTime
                      ? new Date(file.modifiedTime).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : '—';

                    return (
                      <tr key={file.id} className="hover:bg-white/[0.025] transition-colors">
                        <td className="py-3 pl-4">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(file.id)}
                            className="accent-[#18f0ea]"
                            aria-label={`Select ${file.name}`}
                          />
                        </td>
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() =>
                              isFolder ? handleOpenFolder(file) : void handlePreview(file)
                            }
                            className="flex items-center gap-2.5 text-left group cursor-pointer max-w-[320px]"
                          >
                            {renderFileIcon(file.mimeType)}
                            <span className="text-[13.5px] font-medium text-slate-100 group-hover:text-[#18f0ea] truncate transition-colors">
                              {file.name}
                            </span>
                          </button>
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-[12px] text-slate-400 whitespace-nowrap">
                          {modified}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-tabular text-[12px] text-slate-400 whitespace-nowrap">
                          {isFolder ? '—' : formatBytes(file.size)}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center justify-end gap-1">
                            {!isFolder && !file.trashed && (
                              <button
                                type="button"
                                onClick={() => void handlePreview(file)}
                                className="p-1.5 rounded-md text-slate-400 hover:text-[#18f0ea] hover:bg-[#18f0ea]/10 cursor-pointer"
                                title="Preview or analyze with Gemini"
                                aria-label={`Preview ${file.name}`}
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!file.trashed && (
                              <button
                                type="button"
                                onClick={() => setRenameTarget({ file, draft: file.name })}
                                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                                title="Rename"
                                aria-label={`Rename ${file.name}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06]"
                                title="Open in Google Drive"
                                aria-label={`Open ${file.name} in Google Drive`}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {file.trashed ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => requestRestore(file)}
                                  className="p-1.5 rounded-md text-slate-400 hover:text-[#18f0ea] hover:bg-[#18f0ea]/10 cursor-pointer"
                                  title="Restore"
                                  aria-label={`Restore ${file.name}`}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => requestTrashOrDelete([file], true)}
                                  className="p-1.5 rounded-md text-slate-400 hover:text-[#ff7c52] hover:bg-[#ff7c52]/10 cursor-pointer"
                                  title="Delete permanently"
                                  aria-label={`Delete ${file.name} permanently`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => requestTrashOrDelete([file], false)}
                                className="p-1.5 rounded-md text-slate-400 hover:text-[#ff7c52] hover:bg-[#ff7c52]/10 cursor-pointer"
                                title="Move to Trash"
                                aria-label={`Move ${file.name} to Trash`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Activity Rail */}
        <aside className="xl:col-span-3 panel-obsidian rounded-2xl p-4 space-y-3">
          <h2 className="font-display text-[14.5px] font-medium text-white">
            Recent Activity
          </h2>
          {activity.length === 0 ? (
            <p className="text-[12.5px] text-slate-500">
              No recent Drive activity reported.
            </p>
          ) : (
            <div className="space-y-3">
              {activity.map((entry) => (
                <div key={entry.id} className="text-[12.5px] border-b border-white/[0.045] pb-2.5 last:border-b-0 last:pb-0">
                  <div className="text-slate-200 font-medium truncate">
                    {entry.targetName}
                  </div>
                  <div className="text-[11.5px] text-slate-500 mt-0.5">
                    {entry.action} · {entry.actor}
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Inline File Preview & Send to Gemini Modal */}
      {previewFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewFile.file.name}`}
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setPreviewFile(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-[660px] max-h-[82vh] rounded-2xl bg-[#11141d] border border-white/10 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.06]">
              <div className="min-w-0">
                <h3 className="font-display text-[16px] font-semibold text-white truncate">
                  {previewFile.file.name}
                </h3>
                <p className="text-[11.5px] text-slate-500 font-mono-tabular">
                  {formatBytes(previewFile.file.size)} · Google Drive
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={previewLoading || !previewFile.content}
                  onClick={() => {
                    onAnalyzeFile(previewFile.file.name, previewFile.content);
                    setPreviewFile(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18f0ea] text-[#052325] text-[12px] font-semibold hover:bg-[#52fff9] disabled:opacity-40 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Analyze with Gemini
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                  aria-label="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {previewLoading ? (
                <div className="flex items-center gap-2 text-[13px] text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-[#18f0ea]" />
                  <span>Loading file contents from Google Drive...</span>
                </div>
              ) : (
                <pre className="text-[12.5px] font-mono-tabular text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {previewFile.content}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rename Modal (triggers explicit confirmation before mutating) */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Rename Drive file"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setRenameTarget(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={requestRename}
            className="relative z-10 w-full max-w-[400px] rounded-2xl bg-[#131620] border border-white/10 p-6 space-y-4"
          >
            <h3 className="font-display text-[17px] font-semibold text-white">
              Rename file
            </h3>
            <input
              type="text"
              required
              value={renameTarget.draft}
              onChange={(e) =>
                setRenameTarget({ ...renameTarget, draft: e.target.value })
              }
              className="w-full h-10 px-3 rounded-lg bg-[#0a0d13] border border-white/[0.08] text-[13.5px] text-white focus:outline-none focus:border-[#18f0ea]/50"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-4 py-2 rounded-lg text-[13px] text-slate-300 hover:bg-white/[0.06] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold cursor-pointer"
              >
                Continue
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mandatory Explicit Confirmation Modal for Mutations / Deletes */}
      <ConfirmActionModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirm'}
        destructive={confirmState?.destructive ?? true}
        busy={confirmBusy}
        onConfirm={() => void executeConfirmedAction()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
