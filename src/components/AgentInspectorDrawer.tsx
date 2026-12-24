import { useState, useEffect } from 'react';
import { Check, Loader2, Pause, Play, Sparkles, X } from 'lucide-react';
import { ClaudeAgent } from '../types';
import { analyzeAgentWithGemini, GeminiAgentAudit } from '../services/geminiClient';
import { ClaudeAgentEmblem, TOOL_META, ToolIcon } from './ToolIcon';

interface AgentInspectorDrawerProps {
  agent: ClaudeAgent | null;
  onClose: () => void;
  onUpdatePrompt: (agentId: string, prompt: string) => void;
  onToggleStatus: (agentId: string) => void;
}

export function AgentInspectorDrawer({
  agent,
  onClose,
  onUpdatePrompt,
  onToggleStatus,
}: AgentInspectorDrawerProps) {
  const [promptDraft, setPromptDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [audit, setAudit] = useState<GeminiAgentAudit | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  useEffect(() => {
    if (agent) {
      setPromptDraft(agent.systemPrompt);
      setSavedNotice(false);
      setAudit(null);
      setAuditError(null);
    }
  }, [agent]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && agent) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [agent, onClose]);

  if (!agent) return null;

  const handleSave = () => {
    onUpdatePrompt(agent.id, promptDraft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleRunAudit = async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const { analysis } = await analyzeAgentWithGemini(agent);
      setAudit(analysis);
    } catch (err) {
      setAuditError(
        err instanceof Error ? err.message : 'Unable to complete Gemini audit.'
      );
    } finally {
      setAuditLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Inspect ${agent.name}`}>
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[460px] h-full bg-[#11141c] border-l border-white/[0.08] flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 p-5 border-b border-white/[0.06]">
          <div className="flex items-center gap-3 min-w-0">
            <ClaudeAgentEmblem size={42} />
            <div className="min-w-0">
              <h3 className="font-display text-[17px] font-semibold text-white truncate">
                {agent.name}
              </h3>
              <p className="text-[12.5px] text-slate-400 truncate">
                {agent.model} · {agent.role}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            aria-label="Close inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Metrics Strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-[#161a24] border border-white/[0.05]">
              <div className="text-[11px] text-slate-500">Success</div>
              <div className="text-[20px] font-mono-tabular font-semibold text-[#18f0ea] mt-0.5">
                {agent.successRate}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#161a24] border border-white/[0.05]">
              <div className="text-[11px] text-slate-500">Avg Latency</div>
              <div className="text-[20px] font-mono-tabular font-semibold text-slate-100 mt-0.5">
                {agent.avgLatencyMs}ms
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#161a24] border border-white/[0.05]">
              <div className="text-[11px] text-slate-500">Tokens</div>
              <div className="text-[20px] font-mono-tabular font-semibold text-slate-100 mt-0.5">
                {agent.tokensUsedK}k
              </div>
            </div>
          </div>

          {/* Runtime Controls */}
          <div className="flex items-center justify-between gap-3 py-3 border-y border-white/[0.06]">
            <div className="text-[13px] text-slate-300">
              Status:{' '}
              <span className={agent.status === 'active' ? 'text-[#18f0ea] font-medium' : 'text-[#ff7c52] font-medium'}>
                {agent.status === 'active' ? 'Active' : 'Paused'}
              </span>
              <span className="mx-2 text-slate-600">·</span>
              <span className="text-slate-500 text-[12px] font-mono-tabular">
                Temp {agent.temperature.toFixed(2)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onToggleStatus(agent.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[12.5px] text-white transition-colors cursor-pointer"
            >
              {agent.status === 'active' ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-amber-400" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-[#18f0ea]" />
                  Resume
                </>
              )}
            </button>
          </div>

          {/* Tool Bundle */}
          <div>
            <h4 className="text-[12px] font-medium text-slate-400 mb-2.5">
              Connected Tool Bundle
            </h4>
            <div className="flex flex-wrap gap-2">
              {agent.tools.map((tool) => (
                <div
                  key={tool}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161a24] border border-white/[0.06] text-[12.5px] text-slate-200"
                >
                  <ToolIcon tool={tool} className="w-3.5 h-3.5 text-[#18f0ea]" />
                  <span>{TOOL_META[tool].label}</span>
                </div>
              ))}
              {agent.extraTools > 0 && (
                <div className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-[#161a24] border border-white/[0.06] text-[12px] font-mono-tabular text-slate-400">
                  +{agent.extraTools} more
                </div>
              )}
            </div>
          </div>

          {/* Gemini Reliability Audit */}
          <div className="rounded-xl bg-[#151825] border border-white/[0.07] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#18f0ea]" />
                <span className="text-[13px] font-medium text-white">Gemini Audit</span>
              </div>
              <button
                type="button"
                onClick={() => void handleRunAudit()}
                disabled={auditLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#18f0ea]/12 border border-[#18f0ea]/35 text-[12px] font-medium text-[#18f0ea] hover:bg-[#18f0ea]/20 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {auditLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Auditing...
                  </>
                ) : (
                  'Run audit'
                )}
              </button>
            </div>

            {auditError && (
              <p role="alert" className="text-[12px] text-[#ffb199]">
                {auditError}
              </p>
            )}

            {audit ? (
              <div className="space-y-2.5 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Risk assessment</span>
                  <span
                    className={`font-mono-tabular font-medium ${
                      audit.riskLevel === 'Low'
                        ? 'text-[#18f0ea]'
                        : audit.riskLevel === 'Moderate'
                          ? 'text-amber-300'
                          : 'text-[#ff7c52]'
                    }`}
                  >
                    {audit.riskLevel}
                  </span>
                </div>
                <p className="text-slate-200 leading-relaxed">{audit.summary}</p>
                <ul className="space-y-1 text-slate-400 list-disc pl-4">
                  {audit.suggestions.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setPromptDraft(audit.improvedPrompt)}
                  className="mt-1 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[12px] text-white transition-colors cursor-pointer"
                >
                  Apply suggested prompt
                </button>
              </div>
            ) : !auditLoading && !auditError ? (
              <p className="text-[12px] text-slate-500">
                Inspect traces and generate a tuned system prompt with Gemini.
              </p>
            ) : null}
          </div>

          {/* Editable System Prompt */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-[12px] font-medium text-slate-400">
                System Prompt
              </h4>
              <span className="text-[11px] font-mono-tabular text-slate-500">
                max {agent.maxTokens} tokens
              </span>
            </div>
            <textarea
              value={promptDraft}
              onChange={(e) => setPromptDraft(e.target.value)}
              rows={4}
              className="w-full rounded-xl bg-[#0c0f15] border border-white/[0.08] p-3 text-[13px] leading-relaxed text-slate-200 focus:outline-none focus:border-[#18f0ea]/50 resize-none"
            />
            <div className="mt-2.5 flex items-center justify-end gap-2">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-[12px] text-[#18f0ea]">
                  <Check className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={promptDraft === agent.systemPrompt}
                className="px-3.5 py-1.5 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-medium hover:bg-[#52fff9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Save Prompt
              </button>
            </div>
          </div>

          {/* Recent Execution Traces */}
          <div>
            <h4 className="text-[12px] font-medium text-slate-400 mb-2.5">
              Recent Traces ({agent.traces.length})
            </h4>
            {agent.traces.length === 0 ? (
              <p className="text-[13px] text-slate-500">No execution traces recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {agent.traces.map((trace) => (
                  <div
                    key={trace.id}
                    className="p-3 rounded-xl bg-[#161a24] border border-white/[0.05] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-slate-100 truncate">
                        {trace.task}
                      </span>
                      <span
                        className={`text-[11px] font-mono-tabular font-medium shrink-0 ${
                          trace.status === 'success' ? 'text-[#18f0ea]' : 'text-[#ff7c52]'
                        }`}
                      >
                        {trace.status === 'success' ? 'OK' : 'ERR'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11.5px] font-mono-tabular text-slate-500">
                      <span>{trace.timestamp}</span>
                      <span>·</span>
                      <span>{trace.toolUsed}</span>
                      <span>·</span>
                      <span>{trace.latencyMs}ms</span>
                      <span>·</span>
                      <span>{trace.tokens} tkn</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
