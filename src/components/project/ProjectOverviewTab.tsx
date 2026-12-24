import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import { AgenticProject } from '../../types';

interface ProjectOverviewTabProps {
  project: AgenticProject;
  onJumpToTab: (tab: 'input' | 'qa') => void;
}

export function ProjectOverviewTab({ project, onJumpToTab }: ProjectOverviewTabProps) {
  const desc = project.initialDescription;

  if (!desc) {
    return (
      <div className="panel-obsidian rounded-2xl p-10 text-center space-y-3">
        <h3 className="font-display text-[17px] font-medium text-white">
          Initial Project Description Not Generated Yet
        </h3>
        <p className="text-[13px] text-slate-400 max-w-md mx-auto">
          Run <strong>AI Enhance &amp; Standardize</strong> in the User Input tab to automatically generate the executive summary, objectives, scope, functional/technical requirements, risks, and AC1–AC8.
        </p>
        <button
          type="button"
          onClick={() => onJumpToTab('input')}
          className="px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold hover:bg-[#52fff9] cursor-pointer"
        >
          Go to User Input
        </button>
      </div>
    );
  }

  const passedCount = project.criteria.filter((c) => c.status === 'passed').length;

  return (
    <div className="space-y-6">
      <div className="panel-obsidian rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-[20px] font-semibold text-white">
              {desc.title}
            </h2>
            <p className="text-[12px] text-slate-500 mt-1">
              Initial Project Description · Updated {desc.updatedAt} · Operational status:{' '}
              <span className={project.inputAccepted ? 'text-[#6ee7b7]' : 'text-[#fcd34d]'}>
                {project.inputAccepted ? 'Synchronized with Accepted Input' : 'Draft / Pending Acceptance'}
              </span>
            </p>
          </div>
          <div className="text-right font-mono-tabular">
            <div className="text-[18px] font-semibold text-[#18f0ea]">
              {passedCount}/{project.criteria.length}
            </div>
            <div className="text-[11px] text-slate-500">ACs Verified</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-white/[0.06]">
          <div className="space-y-2">
            <h3 className="text-[12px] uppercase tracking-wider text-slate-500">
              Executive Summary
            </h3>
            <p className="text-[13.5px] text-slate-200 leading-relaxed">
              {desc.executiveSummary}
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-[12px] uppercase tracking-wider text-slate-500">
              Background &amp; Scope
            </h3>
            <p className="text-[13px] text-slate-300 leading-relaxed">{desc.background}</p>
            <p className="text-[12.5px] text-slate-400 leading-relaxed">{desc.scope}</p>
          </div>
        </div>
      </div>

      {/* Objectives & Requirements */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="panel-obsidian rounded-2xl p-5 space-y-3">
          <h3 className="text-[13.5px] font-semibold text-white">General Objectives</h3>
          <ul className="space-y-1.5 text-[13px] text-slate-300 list-disc pl-4">
            {desc.generalObjectives.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
          <h3 className="text-[13.5px] font-semibold text-white pt-2">Specific Objectives</h3>
          <ul className="space-y-1.5 text-[13px] text-slate-300 list-disc pl-4">
            {desc.specificObjectives.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="panel-obsidian rounded-2xl p-5 space-y-3">
          <h3 className="text-[13.5px] font-semibold text-white">Functional Requirements</h3>
          <ul className="space-y-1.5 text-[13px] text-slate-300 list-disc pl-4">
            {desc.functionalRequirements.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
          <h3 className="text-[13.5px] font-semibold text-white pt-2">Technical Requirements</h3>
          <ul className="space-y-1.5 text-[13px] text-slate-300 list-disc pl-4">
            {desc.technicalRequirements.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Expected Outputs & Risks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="panel-obsidian rounded-2xl p-5 space-y-2.5">
          <h3 className="text-[13.5px] font-semibold text-white">Expected Outputs</h3>
          <ul className="space-y-1.5 text-[13px] font-mono-tabular text-[#b7fffc] list-disc pl-4">
            {desc.expectedOutputs.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="panel-obsidian rounded-2xl p-5 space-y-2.5">
          <h3 className="text-[13.5px] font-semibold text-[#ff9b7b] flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4" />
            Key Risks &amp; Guardrails
          </h3>
          <ul className="space-y-1.5 text-[13px] text-slate-300 list-disc pl-4">
            {desc.risks.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* AC1-AC8 Snapshot */}
      <div className="panel-obsidian rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-semibold text-white">
              Acceptance Criteria Snapshot (AC1–AC8)
            </h3>
            <p className="text-[11.5px] text-slate-500 mt-0.5">{desc.lifecycleNote}</p>
          </div>
          <button
            type="button"
            onClick={() => onJumpToTab('qa')}
            className="text-[12px] text-[#18f0ea] hover:underline cursor-pointer"
          >
            Open QA Matrix
          </button>
        </div>

        <div className="divide-y divide-white/[0.06]">
          {project.criteria.map((c) => (
            <div key={c.id} className="py-2.5 flex items-start gap-3 text-[13px]">
              {c.status === 'passed' ? (
                <CheckCircle2 className="w-4 h-4 text-[#34d399] shrink-0 mt-0.5" />
              ) : (
                <Clock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-white font-medium">
                  <span className="font-mono-tabular text-[#18f0ea] mr-2">{c.id}</span>
                  <span>{c.category}</span>
                </div>
                <p className="text-slate-400 text-[12.5px] mt-0.5">{c.statement}</p>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-500 uppercase shrink-0">
                {c.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
