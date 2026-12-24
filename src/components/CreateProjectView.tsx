import { FormEvent, useState } from 'react';
import {
  Bot,
  CheckSquare,
  Database,
  FileCheck2,
  FileText,
  GitBranch,
  LayoutDashboard,
  PlugZap,
  Plus,
  Trash2,
} from 'lucide-react';
import { AgenticProject, ProjectDashboardTab } from '../types';
import { ConfirmActionModal } from './ConfirmActionModal';
import { UserInputTab } from './project/UserInputTab';
import { ProjectOverviewTab } from './project/ProjectOverviewTab';
import { IntegrationsTab } from './project/IntegrationsTab';
import { AgentsTab } from './project/AgentsTab';
import { PipelineTab } from './project/PipelineTab';
import { QualityTab } from './project/QualityTab';
import { MemoryTab } from './project/MemoryTab';
import { FinalOverviewTab } from './project/FinalOverviewTab';

interface CreateProjectViewProps {
  projects: AgenticProject[];
  onCreateProject: (title: string, originalInput: string) => string;
  onUpdateProject: (
    projectId: string,
    updater: (prev: AgenticProject) => AgenticProject
  ) => void;
  onDeleteProject: (projectId: string) => void;
  onLoadReferenceProject: () => void;
  onToast: (msg: string) => void;
}

const TABS: {
  id: ProjectDashboardTab;
  label: string;
  shortLabel: string;
  icon: typeof FileText;
}[] = [
  { id: 'input', label: 'A. User Input', shortLabel: 'Input', icon: FileText },
  { id: 'overview', label: 'B. Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'integrations', label: 'C. Integrations', shortLabel: 'Integrations', icon: PlugZap },
  { id: 'agents', label: 'D. Agents', shortLabel: 'Agents', icon: Bot },
  { id: 'pipeline', label: 'E. Pipeline', shortLabel: 'Pipeline', icon: GitBranch },
  { id: 'qa', label: 'F. QA & ACs', shortLabel: 'QA', icon: CheckSquare },
  { id: 'memory', label: 'G. Memory', shortLabel: 'Memory', icon: Database },
  { id: 'final', label: 'H. Final Handover', shortLabel: 'Final', icon: FileCheck2 },
];

export function CreateProjectView({
  projects,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onLoadReferenceProject,
  onToast,
}: CreateProjectViewProps) {
  const [selectedId, setSelectedId] = useState<string>(projects[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<ProjectDashboardTab>('input');
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const activeProject =
    projects.find((p) => p.id === selectedId) ?? projects[0] ?? null;

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newPrompt.trim()) return;
    const id = onCreateProject(newTitle.trim(), newPrompt.trim());
    setSelectedId(id);
    setActiveTab('input');
    setCreating(false);
    setNewTitle('');
    setNewPrompt('');
  };

  const completedStages = activeProject
    ? activeProject.stages.filter(
        (s) => s.status === 'completed' || s.status === 'approved'
      ).length
    : 0;
  const passedACs = activeProject
    ? activeProject.criteria.filter((c) => c.status === 'passed').length
    : 0;
  const enabledInts = activeProject
    ? activeProject.integrations.filter((i) => i.enabled).length
    : 0;

  return (
    <div className="space-y-6 max-w-[1160px]">
      {/* Header + Project Switcher */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
            Create a Project (Multi-Agent Approach)
          </h1>
          <p className="text-[13.5px] text-slate-400 mt-1">
            Fully agentic orchestration with Main Agent input enhancement, optional integrations, six Claude Code specialist subagents, AC1–AC8 gating, and human release approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {projects.length > 0 && (
            <select
              value={activeProject?.id ?? ''}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Select project"
              className="h-9 px-3 rounded-lg bg-[#0d1119] border border-white/[0.1] text-[13px] text-white focus:outline-none focus:border-[#18f0ea]/50 max-w-[260px]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold hover:bg-[#52fff9] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>

          {activeProject && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="h-9 w-9 rounded-lg border border-white/[0.08] bg-white/[0.03] text-slate-400 hover:text-[#ff7c52] hover:border-[#ff7c52]/40 flex items-center justify-center cursor-pointer"
              title="Delete current project"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Inline New Project Form */}
      {creating && (
        <form
          onSubmit={handleCreateSubmit}
          className="panel-obsidian rounded-2xl p-5 border border-[#18f0ea]/35 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[16px] font-semibold text-white">
              Start a New Multi-Agent Project
            </h2>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="text-[12px] text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div>
            <label className="block text-[12px] text-slate-400 mb-1.5">
              Project title
            </label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Support Triage CLI & Dashboard"
              className="w-full h-10 px-3 rounded-lg bg-[#0b0f17] border border-white/[0.09] text-[13.5px] text-white placeholder:text-slate-600 focus:outline-none focus:border-[#18f0ea]/50"
            />
          </div>
          <div>
            <label className="block text-[12px] text-slate-400 mb-1.5">
              Original project input (saved verbatim as authoritative source)
            </label>
            <textarea
              required
              rows={4}
              value={newPrompt}
              onChange={(e) => setNewPrompt(e.target.value)}
              placeholder="Describe goals, features, deliverables, constraints, and preferred tools..."
              className="w-full rounded-xl bg-[#0b0f17] border border-white/[0.09] p-3 text-[13.5px] text-white placeholder:text-slate-600 focus:outline-none focus:border-[#18f0ea]/50 resize-y"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onLoadReferenceProject}
              className="px-3.5 py-2 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[12.5px] text-slate-200 hover:bg-white/[0.09] cursor-pointer"
            >
              Restore Inquiry Desk Reference
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold hover:bg-[#52fff9] cursor-pointer"
            >
              Create &amp; Capture Input
            </button>
          </div>
        </form>
      )}

      {/* Empty State */}
      {!activeProject ? (
        <div className="panel-obsidian rounded-2xl p-10 text-center space-y-4">
          <h2 className="font-display text-[18px] font-medium text-white">
            No Multi-Agent Projects Active
          </h2>
          <p className="text-[13.5px] text-slate-400 max-w-md mx-auto">
            Create a new project from your own requirements or load the Inquiry Desk reference project defined in the attached implementation instructions.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold hover:bg-[#52fff9] cursor-pointer"
            >
              New Project
            </button>
            <button
              type="button"
              onClick={onLoadReferenceProject}
              className="px-4 py-2 rounded-lg bg-white/[0.06] border border-white/[0.1] text-[13px] text-white hover:bg-white/[0.1] cursor-pointer"
            >
              Load Inquiry Desk Reference
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Compact Status Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-tabular">
            <div className="panel-obsidian rounded-xl px-4 py-3">
              <div className="text-[11px] text-slate-500 uppercase tracking-wider">
                Pipeline Progress
              </div>
              <div className="text-[19px] font-semibold text-[#18f0ea] mt-0.5">
                {completedStages}/9 stages
              </div>
            </div>
            <div className="panel-obsidian rounded-xl px-4 py-3">
              <div className="text-[11px] text-slate-500 uppercase tracking-wider">
                Acceptance Gates
              </div>
              <div className="text-[19px] font-semibold text-white mt-0.5">
                {passedACs}/{activeProject.criteria.length} passed
              </div>
            </div>
            <div className="panel-obsidian rounded-xl px-4 py-3">
              <div className="text-[11px] text-slate-500 uppercase tracking-wider">
                Integrations
              </div>
              <div className="text-[19px] font-semibold text-white mt-0.5">
                {enabledInts} enabled
              </div>
            </div>
            <div className="panel-obsidian rounded-xl px-4 py-3">
              <div className="text-[11px] text-slate-500 uppercase tracking-wider">
                Release Gate
              </div>
              <div
                className={`text-[15px] font-semibold mt-1.5 ${
                  activeProject.humanApproval.approved
                    ? 'text-[#6ee7b7]'
                    : 'text-[#fcd34d]'
                }`}
              >
                {activeProject.humanApproval.approved ? 'Human Approved' : 'Approval Pending'}
              </div>
            </div>
          </div>

          {/* 8-Section Main Agent Navigation Tabs (A–H) */}
          <nav
            aria-label="Project dashboard sections"
            className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-white/[0.07]"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'border-[#18f0ea] text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      active ? 'text-[#18f0ea]' : 'text-slate-500'
                    }`}
                  />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Section Content */}
          <div>
            {activeTab === 'input' && (
              <UserInputTab
                project={activeProject}
                onUpdateProject={(fn) => onUpdateProject(activeProject.id, fn)}
                onToast={onToast}
              />
            )}

            {activeTab === 'overview' && (
              <ProjectOverviewTab
                project={activeProject}
                onJumpToTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'integrations' && (
              <IntegrationsTab
                project={activeProject}
                onUpdateProject={(fn) => onUpdateProject(activeProject.id, fn)}
                onToast={onToast}
              />
            )}

            {activeTab === 'agents' && <AgentsTab onToast={onToast} />}

            {activeTab === 'pipeline' && (
              <PipelineTab
                project={activeProject}
                onUpdateProject={(fn) => onUpdateProject(activeProject.id, fn)}
                onJumpToTab={(tab) => setActiveTab(tab)}
                onToast={onToast}
              />
            )}

            {activeTab === 'qa' && (
              <QualityTab
                project={activeProject}
                onUpdateProject={(fn) => onUpdateProject(activeProject.id, fn)}
                onToast={onToast}
              />
            )}

            {activeTab === 'memory' && (
              <MemoryTab
                project={activeProject}
                onUpdateProject={(fn) => onUpdateProject(activeProject.id, fn)}
                onToast={onToast}
              />
            )}

            {activeTab === 'final' && (
              <FinalOverviewTab
                project={activeProject}
                onUpdateProject={(fn) => onUpdateProject(activeProject.id, fn)}
                onToast={onToast}
              />
            )}
          </div>
        </>
      )}

      <ConfirmActionModal
        open={confirmDelete && Boolean(activeProject)}
        title="Delete Project?"
        description={
          activeProject
            ? `Permanently remove "${activeProject.title}" along with its revisions, artifacts, memory records, and approval log.`
            : ''
        }
        confirmLabel="Delete Project"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          if (activeProject) {
            const remaining = projects.filter((p) => p.id !== activeProject.id);
            onDeleteProject(activeProject.id);
            setSelectedId(remaining[0]?.id ?? '');
          }
          setConfirmDelete(false);
        }}
      />
    </div>
  );
}
