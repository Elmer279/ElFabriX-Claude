import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Download, Shield } from 'lucide-react';
import {
  buildSubagentMarkdown,
  CLAUDE_SUBAGENT_SPECS,
  MAIN_AGENT_SPEC,
} from '../../data/claudeAgentSpecs';
import { ClaudeSubagentSpec } from '../../types';

interface AgentsTabProps {
  onToast: (msg: string) => void;
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function AgentsTab({ onToast }: AgentsTabProps) {
  const [expandedId, setExpandedId] = useState<string>('office-director');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopySpec = async (spec: ClaudeSubagentSpec) => {
    try {
      await navigator.clipboard.writeText(buildSubagentMarkdown(spec));
      setCopiedId(spec.id);
      onToast(`Copied ${spec.fileName}`);
      window.setTimeout(() => setCopiedId((c) => (c === spec.id ? null : c)), 2000);
    } catch {
      onToast('Clipboard unavailable in this browser context');
    }
  };

  const handleDownloadAll = () => {
    const bundle = CLAUDE_SUBAGENT_SPECS.map(
      (s) => `<!-- FILE: ${s.fileName} -->\n\n${buildSubagentMarkdown(s)}`
    ).join('\n\n---\n\n');
    downloadTextFile('claude-agents-bundle.md', bundle);
    onToast('Downloaded all 6 Claude Code subagent specs');
  };

  return (
    <div className="space-y-6">
      {/* Main Agent Card */}
      <section className="panel-obsidian rounded-2xl p-5 space-y-3 border border-[#18f0ea]/25">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-semibold text-white">
              {MAIN_AGENT_SPEC.name}
            </h2>
            <p className="text-[12.5px] text-[#18f0ea] mt-0.5">
              {MAIN_AGENT_SPEC.roleTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18f0ea]/12 border border-[#18f0ea]/40 text-[12px] text-[#9afffc] hover:bg-[#18f0ea]/20 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export all 6 subagent specs
          </button>
        </div>

        <p className="text-[13px] text-slate-300 leading-relaxed">
          {MAIN_AGENT_SPEC.description}
        </p>

        <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[12.5px] text-slate-400 list-disc pl-4">
          {MAIN_AGENT_SPEC.responsibilities.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </section>

      {/* Six Exact Claude Code Subagents */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-[16px] font-medium text-white">
            Claude Code Specialist Subagents (.claude/agents/)
          </h3>
          <span className="text-[11.5px] font-mono-tabular text-slate-500">
            Appendix A Specification Preserved
          </span>
        </div>

        {CLAUDE_SUBAGENT_SPECS.map((spec) => {
          const isOpen = expandedId === spec.id;
          return (
            <article
              key={spec.id}
              className="panel-obsidian rounded-2xl overflow-hidden border border-white/[0.06]"
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? '' : spec.id)}
                className="w-full p-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: spec.accentColor }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14.5px] font-semibold text-white">
                        {spec.name}
                      </span>
                      <code className="text-[11.5px] font-mono-tabular text-slate-400">
                        {spec.fileName}
                      </code>
                    </div>
                    <p className="text-[12px] text-slate-400 truncate mt-0.5">
                      Stage {spec.stageNumber} · {spec.roleTitle} · Model: {spec.model}
                      {spec.effort ? ` (${spec.effort} effort)` : ''}
                    </p>
                  </div>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-2 border-t border-white/[0.06] space-y-4">
                  <div className="rounded-xl bg-[#0a0d13] border border-white/[0.06] p-3.5 text-[13px] text-slate-200 italic">
                    “{spec.soul}”
                  </div>

                  <p className="text-[13px] text-slate-300">{spec.jobDescription}</p>

                  <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 text-[12.5px]">
                    <div>
                      <dt className="text-slate-500">Tools</dt>
                      <dd className="font-mono-tabular text-[11.5px] text-slate-200">
                        {spec.tools.join(', ')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Skill / Command</dt>
                      <dd className="text-slate-200">
                        {spec.skill}
                        {spec.command ? ` (${spec.command})` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Memory</dt>
                      <dd className="text-slate-300">{spec.memory}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">MCP &amp; Plugins</dt>
                      <dd className="text-slate-300">
                        MCP: {spec.mcp} · Plugins: {spec.plugins}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">CLI &amp; API</dt>
                      <dd className="font-mono-tabular text-[11.5px] text-slate-300">
                        {spec.cli} · API: {spec.api}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Output Artifact</dt>
                      <dd className="font-mono-tabular text-[11.5px] text-[#18f0ea]">
                        {spec.output}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Permissions</dt>
                      <dd className="text-slate-300">{spec.permissions}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Success Measure</dt>
                      <dd className="text-slate-300">{spec.successMeasure}</dd>
                    </div>
                    <div className="md:col-span-2 flex items-start gap-2 rounded-lg bg-[#ff7c52]/10 border border-[#ff7c52]/25 p-2.5 text-[#ffc0ac]">
                      <Shield className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        <strong>Never:</strong> {spec.never}
                      </span>
                    </div>
                    <div className="md:col-span-2">
                      <dt className="text-slate-500">First Assignment (Inquiry Desk)</dt>
                      <dd className="text-slate-300 mt-0.5">{spec.firstAssignment}</dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopySpec(spec)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[12px] text-slate-200 hover:bg-white/[0.09] cursor-pointer"
                    >
                      {copiedId === spec.id ? (
                        <Check className="w-3.5 h-3.5 text-[#34d399]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === spec.id ? 'Copied' : `Copy ${spec.id}.md`}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadTextFile(`${spec.id}.md`, buildSubagentMarkdown(spec));
                        onToast(`Downloaded ${spec.id}.md`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[12px] text-slate-200 hover:bg-white/[0.09] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download .md
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
