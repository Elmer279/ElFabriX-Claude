import { FormEvent, useEffect, useRef, useState } from 'react';
import { Loader2, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import {
  GeminiChatMessage,
  sendGeminiAdvisorMessage,
} from '../services/geminiClient';

interface GeminiAdvisorDrawerProps {
  open: boolean;
  onClose: () => void;
  workspaceName: string;
  workspaceContext: string;
  attachedDoc?: { title: string; content: string } | null;
  onClearAttachedDoc?: () => void;
}

const STARTER_PROMPTS = [
  'Which agent needs reliability tuning first?',
  'How can I cut token spend this cycle?',
  'Summarize my model routing balance.',
];

export function GeminiAdvisorDrawer({
  open,
  onClose,
  workspaceName,
  workspaceContext,
  attachedDoc = null,
  onClearAttachedDoc,
}: GeminiAdvisorDrawerProps) {
  const [messages, setMessages] = useState<GeminiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && open) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!open) return null;

  const sendPrompt = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const nextMessages: GeminiChatMessage[] = [
      ...messages,
      { role: 'user', text: trimmed },
    ];
    setMessages(nextMessages);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const fullContext = attachedDoc
        ? `${workspaceContext}\n\nAttached Google Drive file "${attachedDoc.title}":\n${attachedDoc.content.slice(0, 3200)}`
        : workspaceContext;
      const { reply } = await sendGeminiAdvisorMessage({
        messages: nextMessages,
        workspaceContext: fullContext,
      });
      setMessages((prev) => [...prev, { role: 'model', text: reply }]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach the Gemini API.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Gemini Workspace Advisor"
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[440px] h-full bg-[#10131c] border-l border-white/[0.08] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8576f5]/30 to-[#18f0ea]/25 border border-white/10 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#18f0ea]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-[15.5px] font-semibold text-white truncate">
                Gemini Advisor
              </h3>
              <p className="text-[11.5px] text-slate-400 truncate">
                {workspaceName} · Live workspace context
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              aria-label="Close advisor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Attached Google Drive Context Strip */}
        {attachedDoc && (
          <div className="px-5 py-2.5 bg-[#151a27] border-b border-white/[0.06] flex items-center justify-between gap-2 text-[12px]">
            <span className="text-slate-300 truncate">
              Attached: <strong className="text-[#18f0ea] font-medium">{attachedDoc.title}</strong>
            </span>
            {onClearAttachedDoc && (
              <button
                type="button"
                onClick={onClearAttachedDoc}
                className="text-slate-500 hover:text-white cursor-pointer shrink-0"
                aria-label="Remove attached file"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 pt-4">
              <p className="text-[13.5px] text-slate-300 leading-relaxed">
                Ask Gemini about your Claude agents, error rates, latency patterns, vector stores, or token budgets.
              </p>
              <div className="space-y-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendPrompt(prompt)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-[#161a25] border border-white/[0.06] hover:border-[#18f0ea]/45 text-[13px] text-slate-200 hover:text-white transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#28243c] border border-[#8576f5]/40 text-white'
                      : 'bg-[#161a25] border border-white/[0.06] text-slate-200'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-[12.5px] text-slate-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#18f0ea]" />
              <span>Analyzing workspace...</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#3f2018]/70 border border-[#ff7c52]/40 px-3.5 py-2.5 text-[12.5px] text-[#ffb199]"
            >
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-white/[0.06] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Gemini about your agents..."
            disabled={loading}
            className="flex-1 h-10 px-3.5 rounded-xl bg-[#0a0d13] border border-white/[0.08] text-[13px] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#18f0ea]/50 disabled:opacity-60"
            aria-label="Message Gemini Advisor"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="w-10 h-10 rounded-xl bg-[#18f0ea] text-[#052325] flex items-center justify-center hover:bg-[#52fff9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
