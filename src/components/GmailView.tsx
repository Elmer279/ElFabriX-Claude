import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Loader2,
  LogOut,
  Mail,
  MailOpen,
  PenSquare,
  RefreshCw,
  Reply,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { DriveAuthError } from '../services/driveService';
import {
  deleteGmailMessagePermanently,
  getGmailMessage,
  GmailMessageDetail,
  GmailMessageSummary,
  listGmailMessages,
  modifyGmailLabels,
  sendGmailMessage,
  trashGmailMessage,
} from '../services/gmailService';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmActionModal } from './ConfirmActionModal';

type MailFolder = 'INBOX' | 'STARRED' | 'SENT' | 'DRAFT' | 'TRASH';

const FOLDERS: { id: MailFolder; label: string }[] = [
  { id: 'INBOX', label: 'Inbox' },
  { id: 'STARRED', label: 'Starred' },
  { id: 'SENT', label: 'Sent' },
  { id: 'DRAFT', label: 'Drafts' },
  { id: 'TRASH', label: 'Trash' },
];

interface GmailViewProps {
  user: User | null;
  token: string | null;
  isCheckingAuth: boolean;
  needsAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onAuthExpired: () => void;
  onAnalyzeEmail: (title: string, content: string) => void;
  onToast: (message: string) => void;
}

export function GmailView({
  user,
  token,
  isCheckingAuth,
  needsAuth,
  isSigningIn,
  authNotice,
  onSignIn,
  onSignOut,
  onAuthExpired,
  onAnalyzeEmail,
  onToast,
}: GmailViewProps) {
  const [folder, setFolder] = useState<MailFolder>('INBOX');
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<GmailMessageDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    destructive: boolean;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadMessages = useCallback(async () => {
    if (!token) return;
    setLoadingList(true);
    setError(null);
    try {
      const items = await listGmailMessages({ token, labelId: folder, query });
      setMessages(items);
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Unable to load Gmail messages.');
    } finally {
      setLoadingList(false);
    }
  }, [token, folder, query, onAuthExpired]);

  useEffect(() => {
    if (token && !needsAuth) void loadMessages();
  }, [token, needsAuth, loadMessages]);

  const openMessage = async (msg: GmailMessageSummary) => {
    if (!token) return;
    setLoadingDetail(true);
    setError(null);
    try {
      const detail = await getGmailMessage(token, msg.id);
      setSelected(detail);
      if (detail.unread) {
        await modifyGmailLabels(token, detail.id, { removeLabelIds: ['UNREAD'] });
        setMessages((prev) =>
          prev.map((m) => (m.id === detail.id ? { ...m, unread: false } : m))
        );
        setSelected((prev) => (prev ? { ...prev, unread: false } : null));
      }
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Unable to open email.');
    } finally {
      setLoadingDetail(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="panel-obsidian rounded-2xl p-12 flex flex-col items-center justify-center gap-3 min-h-[380px]">
        <Loader2 className="w-6 h-6 animate-spin text-[#18f0ea]" />
        <p className="text-[13.5px] text-slate-400">Checking Gmail connection...</p>
      </div>
    );
  }

  if (needsAuth || !token) {
    return (
      <div className="max-w-[680px] mx-auto pt-4 sm:pt-8">
        <section className="panel-briefing rounded-[24px] p-8 sm:p-10 text-center space-y-6">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#ff7c52]/12 border border-[#ff7c52]/30 flex items-center justify-center text-[#ff9b7b]">
            <Mail className="w-7 h-7" />
          </div>
          <div className="space-y-2.5 max-w-[46ch] mx-auto">
            <h1 className="font-display text-[26px] font-semibold text-white tracking-tight">
              Connect Gmail
            </h1>
            <p className="text-[14px] text-slate-300 leading-relaxed">
              Sign in with Google to read, search, star, compose, and manage your Gmail inbox directly inside ElFabriX - Claude, and summarize threads with Gemini.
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

  const handleToggleStar = async (msg: GmailMessageSummary | GmailMessageDetail) => {
    try {
      const add = msg.starred ? [] : ['STARRED'];
      const remove = msg.starred ? ['STARRED'] : [];
      await modifyGmailLabels(token, msg.id, { addLabelIds: add, removeLabelIds: remove });
      const nextStarred = !msg.starred;
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, starred: nextStarred } : m))
      );
      if (selected?.id === msg.id) setSelected({ ...selected, starred: nextStarred });
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Unable to update star.');
    }
  };

  const handleToggleUnread = async (msg: GmailMessageDetail) => {
    try {
      await modifyGmailLabels(token, msg.id, {
        addLabelIds: msg.unread ? [] : ['UNREAD'],
        removeLabelIds: msg.unread ? ['UNREAD'] : [],
      });
      const nextUnread = !msg.unread;
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, unread: nextUnread } : m))
      );
      setSelected({ ...msg, unread: nextUnread });
    } catch (err) {
      if (err instanceof DriveAuthError) onAuthExpired();
      else setError(err instanceof Error ? err.message : 'Unable to update read status.');
    }
  };

  const requestTrashOrDelete = (msg: GmailMessageDetail) => {
    const permanent = folder === 'TRASH';
    setConfirmState({
      title: permanent ? 'Delete email permanently?' : 'Move email to Trash?',
      description: permanent
        ? `Permanently delete "${msg.subject}" from Gmail? This action cannot be undone.`
        : `Move "${msg.subject}" from ${msg.from} to Gmail Trash?`,
      confirmLabel: permanent ? 'Delete permanently' : 'Move to Trash',
      destructive: true,
      action: async () => {
        if (permanent) {
          await deleteGmailMessagePermanently(token, msg.id);
        } else {
          await trashGmailMessage(token, msg.id);
        }
        setSelected(null);
        onToast(permanent ? 'Email deleted' : 'Moved email to Trash');
        await loadMessages();
      },
    });
  };

  const requestSendEmail = (e: FormEvent) => {
    e.preventDefault();
    const to = composeTo.trim();
    const subject = composeSubject.trim();
    if (!to || !subject) return;

    setConfirmState({
      title: 'Send email via Gmail?',
      description: `Send "${subject}" to ${to} on your behalf?`,
      confirmLabel: 'Send email',
      destructive: false,
      action: async () => {
        await sendGmailMessage(token, { to, subject, body: composeBody });
        setComposeOpen(false);
        setComposeTo('');
        setComposeSubject('');
        setComposeBody('');
        onToast(`Sent email to ${to}`);
        if (folder === 'SENT') await loadMessages();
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
      else setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
            Gmail
          </h1>
          <p className="text-[13px] text-slate-400 mt-1">
            Connected as <span className="text-slate-200">{user?.email || 'Google account'}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadMessages()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.07] text-[12.5px] text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setComposeTo('');
              setComposeSubject('');
              setComposeBody('');
              setComposeOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold hover:bg-[#52fff9] cursor-pointer"
          >
            <PenSquare className="w-3.5 h-3.5" />
            Compose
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

      {/* Folder Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#13161f] border border-white/[0.06]">
          {FOLDERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFolder(f.id);
                setSelected(null);
              }}
              className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                folder === f.id
                  ? 'bg-[#28243c] text-white border border-[#8576f5]/45'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Gmail (e.g. from:alice)"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#13161f] border border-white/[0.06] text-[13px] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#18f0ea]/45"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#3f2018]/70 border border-[#ff7c52]/40 px-4 py-3 text-[13px] text-[#ffb199]"
        >
          {error}
        </div>
      )}

      {/* Split Mail List + Reader */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-5 panel-obsidian rounded-2xl p-3 space-y-1 max-h-[580px] overflow-y-auto">
          {loadingList ? (
            <div className="p-2 space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-16 rounded-lg bg-white/[0.04] animate-pulse" />
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-slate-400">
              {query.trim()
                ? `No emails match "${query}".`
                : `No emails in ${folder.toLowerCase()}.`}
            </div>
          ) : (
            messages.map((msg) => {
              const isSelected = selected?.id === msg.id;
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => void openMessage(msg)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#18f0ea]/10 border-[#18f0ea]/35'
                      : 'border-transparent hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[13px] truncate ${
                        msg.unread ? 'font-semibold text-white' : 'text-slate-300'
                      }`}
                    >
                      {msg.from.replace(/<.*>/, '').trim() || msg.from}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleStar(msg);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.stopPropagation();
                            void handleToggleStar(msg);
                          }
                        }}
                        className="p-0.5 text-slate-500 hover:text-amber-300"
                        aria-label={msg.starred ? 'Unstar' : 'Star'}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            msg.starred ? 'fill-amber-300 text-amber-300' : ''
                          }`}
                        />
                      </span>
                    </div>
                  </div>
                  <div
                    className={`text-[12.5px] truncate mt-0.5 ${
                      msg.unread ? 'text-slate-100 font-medium' : 'text-slate-400'
                    }`}
                  >
                    {msg.subject}
                  </div>
                  <div className="text-[11.5px] text-slate-500 truncate mt-0.5">
                    {msg.snippet}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Reading Pane */}
        <div className="xl:col-span-7 panel-obsidian rounded-2xl p-6 min-h-[460px] flex flex-col gap-4">
          {loadingDetail ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-[#18f0ea]" />
              <span className="text-[13px]">Loading email...</span>
            </div>
          ) : !selected ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-12">
              <Mail className="w-8 h-8 text-slate-600" />
              <p className="text-[14px] text-slate-300">
                Select an email on the left to read it.
              </p>
            </div>
          ) : (
            <>
              <div className="pb-4 border-b border-white/[0.06] space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="font-display text-[19px] font-semibold text-white">
                    {selected.subject}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onAnalyzeEmail(
                          `Email: ${selected.subject}`,
                          `From: ${selected.from}\nDate: ${selected.date}\n\n${selected.bodyText}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#8576f5]/15 border border-[#8576f5]/40 text-[#d0c9ff] hover:bg-[#8576f5]/25 text-[12px] cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Summarize with Gemini
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setComposeTo(selected.from);
                        setComposeSubject(
                          selected.subject.startsWith('Re:')
                            ? selected.subject
                            : `Re: ${selected.subject}`
                        );
                        setComposeBody(`\n\n--- Original message ---\n${selected.bodyText.slice(0, 600)}`);
                        setComposeOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                      title="Reply"
                    >
                      <Reply className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleUnread(selected)}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                      title={selected.unread ? 'Mark read' : 'Mark unread'}
                    >
                      {selected.unread ? <MailOpen className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => requestTrashOrDelete(selected)}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-[#ff7c52] hover:bg-[#ff7c52]/10 cursor-pointer"
                      title={folder === 'TRASH' ? 'Delete permanently' : 'Move to Trash'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="text-[12.5px] text-slate-400">
                  <span className="text-slate-200">{selected.from}</span>
                  {selected.date && (
                    <>
                      <span className="mx-2 text-slate-600">·</span>
                      <span className="font-mono-tabular text-[11.5px]">{selected.date}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto whitespace-pre-wrap text-[13.5px] leading-relaxed text-slate-200">
                {selected.bodyText}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Compose Modal */}
      {composeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Compose email"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setComposeOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={requestSendEmail}
            className="relative z-10 w-full max-w-[540px] rounded-2xl bg-[#131620] border border-white/10 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[17px] font-semibold text-white">
                Compose email
              </h3>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close composer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={composeTo}
              onChange={(e) => setComposeTo(e.target.value)}
              placeholder="To (e.g. teammate@example.com)"
              className="w-full h-10 px-3 rounded-lg bg-[#0a0d13] border border-white/[0.08] text-[13px] text-white focus:outline-none focus:border-[#18f0ea]/50"
            />
            <input
              type="text"
              required
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              placeholder="Subject"
              className="w-full h-10 px-3 rounded-lg bg-[#0a0d13] border border-white/[0.08] text-[13px] text-white focus:outline-none focus:border-[#18f0ea]/50"
            />
            <textarea
              rows={7}
              required
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              placeholder="Write your message..."
              className="w-full rounded-xl bg-[#0a0d13] border border-white/[0.08] p-3 text-[13px] text-white focus:outline-none focus:border-[#18f0ea]/50"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="px-4 py-2 rounded-lg text-[13px] text-slate-300 hover:bg-white/[0.06] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold hover:bg-[#52fff9] cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Review & send
              </button>
            </div>
          </form>
        </div>
      )}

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
