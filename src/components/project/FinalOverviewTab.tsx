import { useState } from 'react';
import { Download, Loader2, Sparkles } from 'lucide-react';
import { AgenticProject, RequirementLifecycleStatus } from '../../types';
import { buildProjectHandoverMarkdown } from '../../data/claudeAgentSpecs';
import { generateFinalProjectOverview } from '../../services/geminiClient';

interface FinalOverviewTabProps {
  project: AgenticProject;
  onUpdateProject: (updater: (prev: AgenticProject) => AgenticProject) => void;
  onToast: (msg: string) => void;
}

const STATUS_STYLE: Record<RequirementLifecycleStatus, string> = {
  Verified: 'border-[#34d399]/40 bg-[#34d399]/10 text-[#6ee7b7]',
  Tested: 'border-[#18f0ea]/40 bg-[#18f0ea]/10 text-[#9afffc]',
  Implemented: 'border-[#38bdf8]/40 bg-[#38bdf8]/10 text-[#bae6fd]',
  Pending: 'border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#fcd34d]',
  Proposed: 'border-[#8576f5]/40 bg-[#8576f5]/10 text-[#d0c9ff]',
};

export function FinalOverviewTab({
  project,
  onUpdateProject,
  onToast,
}: FinalOverviewTabProps) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const { overview } = await generateFinalProjectOverview(project);
      const stamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: stamp,
        finalDescription: { ...overview, generatedAt: stamp },
        stages: prev.stages.map((s) =>
          s.stageNumber === 9
            ? {
                ...s,
                status: prev.humanApproval.approved ? 'completed' : s.status,
                completedAt: prev.humanApproval.approved ? stamp : s.completedAt,
                summary: overview.completionStatus,
              }
            : s
        ),
        memory: [
          {
            id: `mem-${Date.now()}`,
            category: 'Handover',
            title: 'Final Project Overview Compiled',
            content: overview.completionStatus,
            status: 'verified',
            author: 'Main Agent',
            createdAt: stamp,
          },
          ...prev.memory,
        ],
      }));
      onToast('Generated Final Project Description');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate final project overview.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleExportHandover = () => {
    const md = buildProjectHandoverMarkdown(project);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-handover.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onToast('Exported complete handover package (.md)');
  };

  const finalDesc = project.finalDescription;

  return (
    <div className="space-y-5">
      <div className="panel-obsidian rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-white">
            Final Project Overview &amp; Handover
          </h2>
          <p className="text-[13px] text-slate-400 mt-0.5">
            Compiled strictly from completed artifacts and AC records. Explicitly labels Proposed, Pending, Implemented, Tested, and Verified items.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold hover:bg-[#52fff9] disabled:opacity-50 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {finalDesc ? 'Refresh Overview' : 'Generate Final Overview'}
          </button>
          <button
            type="button"
            onClick={handleExportHandover}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[12.5px] text-slate-200 hover:bg-white/[0.09] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Handover (.md)
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#ff7c52]/40 bg-[#ff7c52]/10 px-4 py-3 text-[13px] text-[#ffc0ac]">
          {error}
        </div>
      )}

      {!finalDesc ? (
        <div className="panel-obsidian rounded-2xl p-10 text-center space-y-2 text-[13px] text-slate-400">
          <p>
            Click <strong className="text-[#18f0ea]">Generate Final Overview</strong> to synthesize verified deliverables, stage outputs, AC statuses, unresolved issues, and handover recommendations.
          </p>
          <p className="text-[12px] text-slate-500">
            Current human release approval:{' '}
            {project.humanApproval.approved ? 'Approved' : 'Pending Stage 8 sign-off'}.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="panel-obsidian rounded-2xl p-6 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-[20px] font-semibold text-white">
                  {finalDesc.finalTitle}
                </h3>
                <p className="text-[12px] font-mono-tabular text-slate-500 mt-0.5">
                  Release Status: {finalDesc.releaseStatus} · Generated {finalDesc.generatedAt}
                </p>
              </div>
              <span className="text-[12px] font-mono-tabular px-2.5 py-1 rounded border border-[#18f0ea]/35 bg-[#18f0ea]/10 text-[#9afffc]">
                {finalDesc.completionStatus}
              </span>
            </div>
            <p className="text-[13.5px] text-slate-200 leading-relaxed">
              {finalDesc.completedDescription}
            </p>
            <p className="text-[12.5px] text-slate-400 border-t border-white/[0.06] pt-3">
              <strong className="text-slate-300">Original Requirements:</strong>{' '}
              {finalDesc.originalRequirementsSummary}
            </p>
          </div>

          {/* Explicit Lifecycle Labels */}
          <div className="panel-obsidian rounded-2xl p-5 space-y-3">
            <h4 className="text-[14px] font-semibold text-white">
              Feature Verification Breakdown
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {finalDesc.implementedFeatures.map((f, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-[#0a0e15] border border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-3 text-[13px]"
                >
                  <span className="text-slate-200">{f.label}</span>
                  <span
                    className={`text-[11px] font-mono-tabular px-2 py-0.5 rounded border shrink-0 ${
                      STATUS_STYLE[f.status] ?? STATUS_STYLE.Pending
                    }`}
                  >
                    {f.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="panel-obsidian rounded-2xl p-5 space-y-2.5">
              <h4 className="text-[14px] font-semibold text-white">Agent Contributions</h4>
              <ul className="space-y-2 text-[12.5px] text-slate-300">
                {finalDesc.agentContributions.map((ac, i) => (
                  <li key={i}>
                    <strong className="text-[#18f0ea] font-mono-tabular">{ac.agent}:</strong>{' '}
                    {ac.contribution}
                  </li>
                ))}
              </ul>
            </div>

            <div className="panel-obsidian rounded-2xl p-5 space-y-2.5">
              <h4 className="text-[14px] font-semibold text-white">
                Architecture &amp; Test Summary
              </h4>
              <p className="text-[12.5px] text-slate-300 leading-relaxed">
                {finalDesc.finalArchitecture}
              </p>
              <p className="text-[12.5px] text-slate-400 leading-relaxed pt-2 border-t border-white/[0.06]">
                {finalDesc.testSummary}
              </p>
            </div>

            <div className="panel-obsidian rounded-2xl p-5 space-y-2.5">
              <h4 className="text-[14px] font-semibold text-white">Deliverables &amp; Tools</h4>
              <ul className="list-disc pl-4 space-y-1 text-[12.5px] text-slate-300 font-mono-tabular">
                {finalDesc.deliverables.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
              {finalDesc.integratedTools.length > 0 && (
                <p className="text-[12px] text-slate-400 pt-2 border-t border-white/[0.06]">
                  Integrated: {finalDesc.integratedTools.join(', ')}
                </p>
              )}
            </div>

            <div className="panel-obsidian rounded-2xl p-5 space-y-2.5">
              <h4 className="text-[14px] font-semibold text-[#ff9b7b]">
                Unresolved Issues &amp; Next Recommendations
              </h4>
              <ul className="list-disc pl-4 space-y-1 text-[12.5px] text-slate-300">
                {finalDesc.unresolvedIssues.map((u, i) => (
                  <li key={`u-${i}`} className="text-[#ffc0ac]">
                    {u}
                  </li>
                ))}
                {finalDesc.recommendations.map((r, i) => (
                  <li key={`r-${i}`}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
