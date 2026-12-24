import { useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Lock,
  Loader2,
  Play,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  AgenticProject,
  AgentMemoryCategory,
  DefectRecord,
  WorkflowStageState,
} from '../../types';
import { CLAUDE_SUBAGENT_SPECS } from '../../data/claudeAgentSpecs';
import { runWorkflowStage } from '../../services/geminiClient';
import { ConfirmActionModal } from '../ConfirmActionModal';

interface PipelineTabProps {
  project: AgenticProject;
  onUpdateProject: (updater: (prev: AgenticProject) => AgenticProject) => void;
  onJumpToTab: (tab: 'input' | 'final' | 'qa') => void;
  onToast: (msg: string) => void;
}

const STAGE_MEMORY_CATEGORY: Record<number, AgentMemoryCategory> = {
  2: 'Decision & Approval',
  3: 'Research',
  4: 'Project',
  5: 'Development',
  6: 'Assessment',
  7: 'Handover',
};

export function PipelineTab({
  project,
  onUpdateProject,
  onJumpToTab,
  onToast,
}: PipelineTabProps) {
  const [selectedStageNum, setSelectedStageNum] = useState<number>(() => {
    const firstReady = project.stages.find((s) => s.status === 'ready');
    return firstReady?.stageNumber ?? 2;
  });
  const [runningStageNum, setRunningStageNum] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Human Approval Gate state
  const [approverName, setApproverName] = useState('');
  const [approvalNotes, setApprovalNotes] = useState(
    'Verified AC evidence, rollback steps, and external send guardrails.'
  );
  const [confirmApprovalOpen, setConfirmApprovalOpen] = useState(false);

  const selectedStage =
    project.stages.find((s) => s.stageNumber === selectedStageNum) ?? project.stages[0];

  const completedCount = project.stages.filter(
    (s) => s.status === 'completed' || s.status === 'approved'
  ).length;

  const handleRunStage = async (stage: WorkflowStageState) => {
    if (stage.stageNumber === 1) {
      onJumpToTab('input');
      return;
    }
    if (stage.stageNumber === 9) {
      onJumpToTab('final');
      return;
    }
    if (stage.stageNumber === 8) {
      setSelectedStageNum(8);
      return;
    }
    if (stage.status === 'locked') {
      setError(`Complete Stage ${stage.stageNumber - 1} before starting Stage ${stage.stageNumber}.`);
      return;
    }

    const subagent = CLAUDE_SUBAGENT_SPECS.find((s) => s.id === stage.owner);
    if (!subagent) return;

    setRunningStageNum(stage.stageNumber);
    setSelectedStageNum(stage.stageNumber);
    setError(null);

    try {
      const priorArtifacts = project.stages
        .filter((s) => s.stageNumber < stage.stageNumber && s.artifactFilename)
        .map((s) => ({
          filename: s.artifactFilename,
          summary: s.summary,
          content: s.artifactContent,
        }));

      const enabledIntegrations = project.integrations
        .filter((i) => i.enabled)
        .map((i) => `${i.officialName} (${i.pricing})`);

      const { output } = await runWorkflowStage({
        stageNumber: stage.stageNumber,
        projectTitle: project.title,
        enhancedInput: project.enhancedInput || project.originalInput,
        subagent,
        criteria: project.criteria,
        enabledIntegrations,
        priorArtifacts,
      });

      const stamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const nextStageNum = stage.stageNumber + 1;

      onUpdateProject((prev) => {
        const updatedCriteria =
          output.acUpdates && output.acUpdates.length > 0
            ? prev.criteria.map((c) => {
                const hit = output.acUpdates?.find((u) => u.id === c.id);
                return hit
                  ? {
                      ...c,
                      status: hit.status,
                      evidence: hit.evidence,
                      updatedBy: subagent.id,
                    }
                  : c;
              })
            : prev.criteria;

        const newDefects: DefectRecord[] = Array.isArray(output.defects)
          ? output.defects.map((d, idx) => ({
              ...d,
              id: `def-${Date.now()}-${idx}`,
              detectedBy: subagent.id,
            }))
          : [];

        return {
          ...prev,
          updatedAt: stamp,
          criteria: updatedCriteria,
          defects: [...newDefects, ...prev.defects],
          verdict:
            output.verdictStatus && output.verdictStatus !== 'Pending'
              ? {
                  status: output.verdictStatus,
                  summary: output.verdictSummary || output.summary,
                  evaluatedAt: stamp,
                }
              : prev.verdict,
          stages: prev.stages.map((s) => {
            if (s.stageNumber === stage.stageNumber) {
              return {
                ...s,
                status: 'completed',
                artifactFilename: output.artifactFilename,
                artifactContent: output.artifactContent,
                summary: output.summary,
                trace: output.trace ?? [],
                completedAt: stamp,
              };
            }
            if (s.stageNumber === nextStageNum && s.status === 'locked') {
              return { ...s, status: 'ready' };
            }
            return s;
          }),
          memory: [
            {
              id: `mem-${Date.now()}`,
              category: STAGE_MEMORY_CATEGORY[stage.stageNumber] ?? 'Project',
              title: output.memoryTitle || `Stage ${stage.stageNumber}: ${subagent.name}`,
              content: output.memoryContent || output.summary,
              status: 'verified',
              author: subagent.id,
              createdAt: stamp,
            },
            ...prev.memory,
          ],
        };
      });

      setSelectedStageNum(stage.stageNumber);
      onToast(`Stage ${stage.stageNumber} completed (${output.artifactFilename})`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to execute stage right now.'
      );
    } finally {
      setRunningStageNum(null);
    }
  };

  const handleConfirmHumanApproval = () => {
    const stamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const signer = approverName.trim() || 'Authorized Reviewer';

    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: stamp,
      humanApproval: {
        approved: true,
        approvedBy: signer,
        approvedAt: stamp,
        notes: approvalNotes.trim(),
        releaseScope: 'Release handover & approved external sending configuration',
      },
      stages: prev.stages.map((s) => {
        if (s.stageNumber === 8) {
          return {
            ...s,
            status: 'approved',
            completedAt: stamp,
            summary: `Explicit human release approval granted by ${signer}.`,
            artifactFilename: 'approval_record.json',
            artifactContent: JSON.stringify(
              {
                approved: true,
                approvedBy: signer,
                approvedAt: stamp,
                notes: approvalNotes.trim(),
                verdictAtApproval: prev.verdict.status,
              },
              null,
              2
            ),
          };
        }
        if (s.stageNumber === 9 && s.status === 'locked') {
          return { ...s, status: 'ready' };
        }
        return s;
      }),
      memory: [
        {
          id: `mem-${Date.now()}`,
          category: 'Decision & Approval',
          title: 'Stage 8 Human Release Approval',
          content: `Approved by ${signer} on ${stamp}. ${approvalNotes.trim()}`,
          status: 'verified',
          author: signer,
          createdAt: stamp,
        },
        ...prev.memory,
      ],
    }));

    setConfirmApprovalOpen(false);
    onToast(`Release approved by ${signer} — Stage 9 unlocked`);
  };

  return (
    <div className="space-y-5">
      {/* Progress Summary */}
      <div className="panel-obsidian rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-white">
            9-Stage Gated Orchestration Pipeline
          </h2>
          <p className="text-[13px] text-slate-400 mt-0.5">
            No stage starts without its upstream inputs. Every specialist run logs the full agentic loop: Analyze → Plan → Execute → Observe → Evaluate → Correct → Validate → Report.
          </p>
        </div>
        <div className="text-right font-mono-tabular">
          <div className="text-[20px] font-semibold text-[#18f0ea]">
            {completedCount}/9
          </div>
          <div className="text-[11px] text-slate-500">Stages Complete</div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#ff7c52]/40 bg-[#ff7c52]/10 px-4 py-3 text-[13px] text-[#ffc0ac]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Stage Stepper */}
        <div className="xl:col-span-5 space-y-2">
          {project.stages.map((stage) => {
            const active = selectedStage.stageNumber === stage.stageNumber;
            const isRunning = runningStageNum === stage.stageNumber;
            const done = stage.status === 'completed' || stage.status === 'approved';
            const locked = stage.status === 'locked';

            return (
              <button
                key={stage.stageNumber}
                type="button"
                onClick={() => setSelectedStageNum(stage.stageNumber)}
                className={`w-full rounded-xl border p-3.5 text-left transition-colors flex items-center gap-3 cursor-pointer ${
                  active
                    ? 'bg-[#161c28] border-[#18f0ea]/50'
                    : 'panel-obsidian border-white/[0.06] hover:border-white/15'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-[12px] font-mono-tabular font-semibold ${
                    done
                      ? 'bg-[#34d399]/15 text-[#6ee7b7] border border-[#34d399]/35'
                      : locked
                      ? 'bg-white/[0.04] text-slate-500 border border-white/[0.06]'
                      : 'bg-[#18f0ea]/15 text-[#18f0ea] border border-[#18f0ea]/40'
                  }`}
                >
                  {isRunning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : done ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : locked ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    stage.stageNumber
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-white truncate">
                    {stage.stageNumber}. {stage.title}
                  </div>
                  <div className="text-[11.5px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <span>{stage.ownerLabel}</span>
                    <span className="text-slate-600">·</span>
                    <span className="capitalize font-mono-tabular text-[11px]">
                      {stage.status}
                    </span>
                  </div>
                </div>

                <ChevronRight
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#18f0ea]' : 'text-slate-600'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Right: Stage Detail, Execution & Trace */}
        <div className="xl:col-span-7 panel-obsidian rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11.5px] font-mono-tabular text-[#18f0ea] uppercase tracking-wider">
                Stage {selectedStage.stageNumber} · {selectedStage.ownerLabel}
              </div>
              <h3 className="font-display text-[19px] font-semibold text-white mt-0.5">
                {selectedStage.title}
              </h3>
              <p className="text-[13px] text-slate-300 mt-1.5 leading-relaxed">
                {selectedStage.description}
              </p>
              <p className="text-[12px] font-mono-tabular text-slate-400 mt-2">
                Expected Output: <span className="text-slate-200">{selectedStage.expectedOutput}</span>
              </p>
            </div>

            {selectedStage.stageNumber >= 2 && selectedStage.stageNumber <= 7 && (
              <button
                type="button"
                onClick={() => void handleRunStage(selectedStage)}
                disabled={
                  selectedStage.status === 'locked' ||
                  runningStageNum !== null
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold hover:bg-[#52fff9] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                {runningStageNum === selectedStage.stageNumber ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                {selectedStage.status === 'completed'
                  ? 'Re-run Stage'
                  : 'Run Stage with Gemini'}
              </button>
            )}

            {selectedStage.stageNumber === 1 && (
              <button
                type="button"
                onClick={() => onJumpToTab('input')}
                className="px-3.5 py-2 rounded-lg bg-white/[0.06] border border-white/[0.1] text-[12.5px] text-white hover:bg-white/[0.1] cursor-pointer"
              >
                Open User Input
              </button>
            )}

            {selectedStage.stageNumber === 9 && (
              <button
                type="button"
                onClick={() => onJumpToTab('final')}
                className="px-3.5 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold hover:bg-[#52fff9] cursor-pointer"
              >
                Open Final Overview
              </button>
            )}
          </div>

          {/* Stage 8 Human Approval Gate Panel */}
          {selectedStage.stageNumber === 8 && (
            <div className="rounded-xl bg-[#0a0e15] border border-[#f59e0b]/35 p-4 space-y-3">
              <div className="flex items-center gap-2 text-[#fcd34d] font-medium text-[13.5px]">
                <UserCheck className="w-4 h-4" />
                Mandatory Human Authorization Gate
              </div>
              {project.humanApproval.approved ? (
                <div className="text-[13px] text-[#6ee7b7] flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    Approved by <strong>{project.humanApproval.approvedBy}</strong> on{' '}
                    {project.humanApproval.approvedAt}.
                    {project.humanApproval.notes && (
                      <p className="text-slate-300 mt-1">{project.humanApproval.notes}</p>
                    )}
                  </div>
                </div>
              ) : selectedStage.status === 'locked' ? (
                <p className="text-[13px] text-slate-400">
                  Complete Stage 7 (Release Officer handover) before authorizing release.
                </p>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[12px] text-slate-400 mb-1">
                      Authorized Reviewer Name
                    </label>
                    <input
                      type="text"
                      value={approverName}
                      onChange={(e) => setApproverName(e.target.value)}
                      placeholder="e.g. Project Owner"
                      className="w-full h-9 px-3 rounded-lg bg-[#0d121b] border border-white/[0.1] text-[13px] text-white focus:outline-none focus:border-[#18f0ea]/50"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-slate-400 mb-1">
                      Approval Notes &amp; Scope
                    </label>
                    <textarea
                      rows={2}
                      value={approvalNotes}
                      onChange={(e) => setApprovalNotes(e.target.value)}
                      className="w-full rounded-lg bg-[#0d121b] border border-white/[0.1] p-2.5 text-[13px] text-slate-200 focus:outline-none focus:border-[#18f0ea]/50"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmApprovalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#34d399] text-[#052318] text-[13px] font-semibold hover:bg-[#6ee7b7] cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Approve Release &amp; Unlock Stage 9
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Stage Summary & Generated Artifact */}
          {selectedStage.summary && (
            <div className="rounded-xl bg-[#0a0e15] border border-white/[0.06] p-3.5 text-[13px] text-slate-200">
              {selectedStage.summary}
            </div>
          )}

          {selectedStage.artifactContent && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[12px] font-mono-tabular">
                <span className="text-[#18f0ea]">
                  {selectedStage.artifactFilename || selectedStage.expectedOutput}
                </span>
                <span className="text-slate-500">
                  Completed {selectedStage.completedAt ?? ''}
                </span>
              </div>
              <pre className="rounded-xl bg-[#070a0f] border border-white/[0.07] p-4 text-[12px] text-slate-200 leading-relaxed overflow-x-auto max-h-[340px] overflow-y-auto whitespace-pre-wrap font-mono-tabular">
                {selectedStage.artifactContent}
              </pre>
            </div>
          )}

          {/* 8-Step Agentic Loop Trace */}
          {selectedStage.trace.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/[0.06]">
              <h4 className="text-[12px] uppercase tracking-wider text-slate-500">
                Agentic Execution Loop Trace
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {selectedStage.trace.map((step, i) => (
                  <div
                    key={`${step.step}-${i}`}
                    className="rounded-lg bg-[#0b0f17] border border-white/[0.05] p-2.5 text-[12px]"
                  >
                    <div className="font-mono-tabular text-[#8576f5] font-medium">
                      {i + 1}. {step.step}
                    </div>
                    <p className="text-slate-300 mt-0.5 leading-snug">{step.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmActionModal
        open={confirmApprovalOpen}
        title="Confirm Stage 8 Human Release Approval"
        description="This records explicit human authorization for release packaging and approved external send workflows, unlocking Stage 9 (Final Project Overview)."
        confirmLabel="Grant Approval"
        destructive={false}
        onCancel={() => setConfirmApprovalOpen(false)}
        onConfirm={handleConfirmHumanApproval}
      />
    </div>
  );
}
