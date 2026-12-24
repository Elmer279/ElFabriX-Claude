import { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, MoreHorizontal, Pause, Play, Search, Trash2 } from 'lucide-react';
import { ClaudeAgent } from '../types';
import { TOOL_META, ToolIcon } from './ToolIcon';

interface AgentActivityTableProps {
  agents: ClaudeAgent[];
  onInspect: (agent: ClaudeAgent) => void;
  onToggleStatus: (agentId: string) => void;
  onDelete: (agentId: string) => void;
  onCreateClick: () => void;
}

type SortKey = 'success' | 'error' | 'tokens' | 'name';

const SORT_LABELS: Record<SortKey, string> = {
  success: 'Success Rate',
  error: 'Error Rate',
  tokens: 'Token Usage',
  name: 'Agent Name',
};

export function AgentActivityTable({
  agents,
  onInspect,
  onToggleStatus,
  onDelete,
  onCreateClick,
}: AgentActivityTableProps) {
  const [sortBy, setSortBy] = useState<SortKey>('tokens');
  const [sortOpen, setSortOpen] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
      if (!(e.target as HTMLElement).closest('[data-agent-menu]')) {
        setMenuOpenId(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const sortedAgents = useMemo(() => {
    const copy = [...agents];
    switch (sortBy) {
      case 'success':
        return copy.sort((a, b) => b.successRate - a.successRate);
      case 'error':
        return copy.sort((a, b) => b.errorRate - a.errorRate);
      case 'tokens':
        return copy.sort((a, b) => b.tokensUsedK - a.tokensUsedK);
      case 'name':
        return copy.sort((a, b) => a.name.localeCompare(b.name));
    }
  }, [agents, sortBy]);

  return (
    <section className="pt-2" aria-label="Agent Activity">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="font-display text-[17.5px] font-medium text-white tracking-tight">
          Agent Activity
        </h2>

        <div className="relative" ref={sortRef}>
          <button
            type="button"
            onClick={() => setSortOpen((v) => !v)}
            className="flex items-center gap-1.5 text-[12.5px] text-slate-300 hover:text-white transition-colors px-2 py-1 rounded-md hover:bg-white/[0.05] cursor-pointer whitespace-nowrap"
            aria-expanded={sortOpen}
            aria-haspopup="listbox"
          >
            <span>{SORT_LABELS[sortBy]}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          </button>

          {sortOpen && (
            <div
              role="listbox"
              className="absolute right-0 top-[calc(100%+6px)] z-30 w-40 rounded-lg bg-[#161924] border border-white/10 p-1 shadow-xl"
            >
              {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="option"
                  aria-selected={sortBy === key}
                  onClick={() => {
                    setSortBy(key);
                    setSortOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md text-[12.5px] transition-colors cursor-pointer ${
                    sortBy === key
                      ? 'bg-[#18f0ea]/12 text-[#18f0ea]'
                      : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  {SORT_LABELS[key]}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Table Surface */}
      {sortedAgents.length === 0 ? (
        <div className="rounded-xl border border-white/[0.06] bg-[#11141c]/80 p-8 text-center">
          <p className="text-[14px] text-slate-300">No Claude agents configured yet.</p>
          <button
            type="button"
            onClick={onCreateClick}
            className="mt-3 px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-medium hover:bg-[#52fff9] transition-colors cursor-pointer"
          >
            Create your first agent
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[540px] border-collapse">
            <thead>
              <tr className="bg-[#161922]/85 text-[11px] font-medium text-slate-400 tracking-[0.04em]">
                <th className="text-left font-medium py-2.5 px-3.5 rounded-l-lg">
                  Agent name
                </th>
                <th className="text-center font-medium py-2.5 px-3">
                  Error / Success
                </th>
                <th className="text-center font-medium py-2.5 px-3">
                  Bundle
                </th>
                <th className="text-right font-medium py-2.5 px-3">
                  Usage
                </th>
                <th className="text-right font-medium py-2.5 px-3.5 rounded-r-lg">
                  Settings
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.045]">
              {sortedAgents.slice(0, 6).map((agent) => {
                const isMenuOpen = menuOpenId === agent.id;
                return (
                  <tr
                    key={agent.id}
                    className={`group transition-colors hover:bg-white/[0.025] ${
                      agent.status === 'paused' ? 'opacity-65' : ''
                    }`}
                  >
                    {/* Agent Name */}
                    <td className="py-3 px-3.5">
                      <button
                        type="button"
                        onClick={() => onInspect(agent)}
                        className="text-left group/name cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]/50 rounded"
                      >
                        <div className="text-[13.5px] font-medium text-slate-100 group-hover/name:text-[#18f0ea] transition-colors whitespace-nowrap">
                          {agent.name}
                        </div>
                        <div className="text-[11px] text-slate-500 whitespace-nowrap">
                          {agent.model}
                          {agent.status === 'paused' ? ' · Paused' : ''}
                        </div>
                      </button>
                    </td>

                    {/* Split Error / Success Cell matching reference */}
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <span className="inline-flex items-center justify-center min-w-[42px] px-2 py-1 rounded-[5px] bg-[#3f2018]/90 text-[#f38d68] font-mono-tabular text-[12px] font-medium">
                          {agent.errorRate}%
                        </span>
                        <span className="h-4 w-px bg-white/15" aria-hidden="true" />
                        <span className="inline-flex items-center justify-center min-w-[42px] px-2 py-1 rounded-[5px] bg-[#0d3b3e]/95 text-[#22ebe5] font-mono-tabular text-[12px] font-medium">
                          {agent.successRate}%
                        </span>
                      </div>
                    </td>

                    {/* Tool Bundle Icons */}
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1.5 text-slate-400">
                        {agent.tools.slice(0, 3).map((tool) => (
                          <span
                            key={tool}
                            title={TOOL_META[tool].label}
                            className="w-6 h-6 rounded-md bg-white/[0.04] border border-white/[0.05] flex items-center justify-center text-slate-300"
                          >
                            <ToolIcon tool={tool} className="w-3.5 h-3.5" />
                          </span>
                        ))}
                        {agent.extraTools > 0 && (
                          <span className="text-[11.5px] font-mono-tabular text-slate-400 pl-0.5">
                            +{agent.extraTools}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Token Usage */}
                    <td className="py-3 px-3 text-right font-mono-tabular text-[13px] text-slate-200 whitespace-nowrap">
                      {agent.tokensUsedK}
                      <span className="text-slate-500 ml-0.5">tkn</span>
                    </td>

                    {/* Settings Menu */}
                    <td className="py-3 px-3.5 text-right relative" data-agent-menu>
                      <button
                        type="button"
                        onClick={() => setMenuOpenId(isMenuOpen ? null : agent.id)}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                        aria-label={`Actions for ${agent.name}`}
                        aria-expanded={isMenuOpen}
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute right-3.5 top-[calc(100%-6px)] z-30 w-40 rounded-lg bg-[#161924] border border-white/10 p-1 shadow-2xl text-left">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              onInspect(agent);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] text-slate-200 hover:bg-white/[0.06] cursor-pointer"
                          >
                            <Search className="w-3.5 h-3.5 text-[#18f0ea]" />
                            Inspect traces
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              onToggleStatus(agent.id);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] text-slate-200 hover:bg-white/[0.06] cursor-pointer"
                          >
                            {agent.status === 'active' ? (
                              <>
                                <Pause className="w-3.5 h-3.5 text-amber-400" />
                                Pause agent
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5 text-[#18f0ea]" />
                                Resume agent
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              onDelete(agent.id);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] text-[#ff7c52] hover:bg-[#ff7c52]/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
