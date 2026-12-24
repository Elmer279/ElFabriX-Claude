import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  FileText,
  GitCompare,
  History,
  Loader2,
  Paperclip,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AgenticProject,
  InputRevision,
  ProjectAttachment,
} from '../../types';
import { enhanceProjectInput } from '../../services/geminiClient';

interface UserInputTabProps {
  project: AgenticProject;
  onUpdateProject: (updater: (prev: AgenticProject) => AgenticProject) => void;
  onToast: (msg: string) => void;
}

function computeLineDiff(original: string, enhanced: string) {
  const origLines = original.split('\n');
  const enhLines = enhanced.split('\n');
  const origSet = new Set(origLines.map((l) => l.trim()).filter(Boolean));
  const enhSet = new Set(enhLines.map((l) => l.trim()).filter(Boolean));

  return {
    orig: origLines.map((text, idx) => ({
      id: `o-${idx}`,
      text,
      changed: Boolean(text.trim()) && !enhSet.has(text.trim()),
    })),
    enh: enhLines.map((text, idx) => ({
      id: `e-${idx}`,
      text,
      changed: Boolean(text.trim()) && !origSet.has(text.trim()),
    })),
  };
}

export function UserInputTab({ project, onUpdateProject, onToast }: UserInputTabProps) {
  const [draftOriginal, setDraftOriginal] = useState(project.originalInput);
  const [draftEnhanced, setDraftEnhanced] = useState(project.enhancedInput);
  const [editingEnhanced, setEditingEnhanced] = useState(false);
  const [compareMode, setCompareMode] = useState(true);
  const [enhancing, setEnhancing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRevisionId, setSelectedRevisionId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync local drafts when switching projects
  const [lastProjectId, setLastProjectId] = useState(project.id);
  if (project.id !== lastProjectId) {
    setLastProjectId(project.id);
    setDraftOriginal(project.originalInput);
    setDraftEnhanced(project.enhancedInput);
    setEditingEnhanced(false);
    setError(null);
    setSelectedRevisionId(null);
  }

  const diff = useMemo(
    () => computeLineDiff(draftOriginal, draftEnhanced || project.enhancedInput),
    [draftOriginal, draftEnhanced, project.enhancedInput]
  );

  const handleAttachFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let excerpt = `Attached file (${file.type || 'unknown type'}).`;
    if (
      file.type.startsWith('text/') ||
      /\.(md|txt|json|csv|py|ts|tsx)$/i.test(file.name)
    ) {
      try {
        const text = await file.text();
        excerpt = text.slice(0, 800);
      } catch {
        // Keep metadata excerpt
      }
    }
    const attachment: ProjectAttachment = {
      id: `att-${Date.now()}`,
      name: file.name,
      sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      mimeType: file.type || 'application/octet-stream',
      excerpt,
    };
    onUpdateProject((prev) => ({
      ...prev,
      attachments: [...prev.attachments, attachment],
      updatedAt: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    }));
    onToast(`Attached ${file.name}`);
    e.target.value = '';
  };

  const handleRemoveAttachment = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((a) => a.id !== id),
    }));
  };

  const handleRunEnhance = async () => {
    if (!draftOriginal.trim()) {
      setError('Enter your original project description before running AI enhancement.');
      return;
    }
    setEnhancing(true);
    setError(null);
    try {
      const attachmentsSummary = project.attachments
        .map((a) => `- ${a.name} (${a.sizeLabel}): ${a.excerpt.slice(0, 260)}`)
        .join('\n');

      const { result } = await enhanceProjectInput({
        title: project.title,
        originalInput: draftOriginal,
        attachmentsSummary,
      });

      const stamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const nextVersion = project.revisions.length + 1;
      const newRev: InputRevision = {
        id: `rev-${Date.now()}`,
        version: nextVersion,
        createdAt: stamp,
        note: result.summary,
        originalText: project.originalInput.trim() ? project.originalInput : draftOriginal,
        enhancedText: result.enhancedText,
        accepted: false,
        source: 'ai-enhanced',
      };

      setDraftEnhanced(result.enhancedText);
      setEditingEnhanced(false);
      setCompareMode(true);

      onUpdateProject((prev) => ({
        ...prev,
        originalInput: prev.originalInput.trim() ? prev.originalInput : draftOriginal,
        enhancedInput: result.enhancedText,
        inputAccepted: false,
        updatedAt: stamp,
        inputAnalysis: {
          summary: result.summary,
          enhancedText: result.enhancedText,
          ambiguities: result.ambiguities,
          missingDependencies: result.missingDependencies,
          conflicts: result.conflicts,
          risks: result.risks,
          aiRecommendations: result.aiRecommendations,
          generatedAt: stamp,
        },
        criteria: result.criteria.slice(0, 8).map((c, idx) => ({
          id: c.id || `AC${idx + 1}`,
          category: c.category,
          statement: c.statement,
          verificationMethod: c.verificationMethod,
          status: 'pending',
          evidence: '',
          updatedBy: 'main-agent',
        })),
        initialDescription: {
          ...result.initialDescription,
          updatedAt: stamp,
        },
        revisions: [...prev.revisions, newRev],
        memory: [
          {
            id: `mem-${Date.now()}`,
            category: 'Project',
            title: `AI-Enhanced Input v${nextVersion}`,
            content: result.summary,
            status: 'suggestion',
            author: 'Main Agent',
            createdAt: stamp,
          },
          ...prev.memory,
        ],
      }));
      onToast(`Generated AI-Enhanced Instructions v${nextVersion}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach Gemini API right now.'
      );
    } finally {
      setEnhancing(false);
    }
  };

  const handleAcceptEnhanced = () => {
    const finalText = draftEnhanced.trim() || project.enhancedInput.trim();
    if (!finalText) return;
    const stamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const nextVersion = project.revisions.length + 1;

    onUpdateProject((prev) => ({
      ...prev,
      enhancedInput: finalText,
      inputAccepted: true,
      acceptedAt: stamp,
      updatedAt: stamp,
      revisions: [
        ...prev.revisions,
        {
          id: `rev-${Date.now()}`,
          version: nextVersion,
          createdAt: stamp,
          note: 'User accepted enhanced instructions as operational reference',
          originalText: prev.originalInput,
          enhancedText: finalText,
          accepted: true,
          source: 'user',
        },
      ],
      stages: prev.stages.map((s) => {
        if (s.stageNumber === 1) {
          return {
            ...s,
            status: 'completed',
            completedAt: stamp,
            summary: 'Enhanced instructions accepted as authoritative operational reference.',
          };
        }
        if (s.stageNumber === 2 && s.status === 'locked') {
          return { ...s, status: 'ready' };
        }
        return s;
      }),
      memory: [
        {
          id: `mem-${Date.now()}`,
          category: 'Decision & Approval',
          title: `Accepted Requirements v${nextVersion}`,
          content: 'User explicitly accepted AI-enhanced instructions; Stage 2 (Office Director) unlocked.',
          status: 'verified',
          author: 'Authorized User',
          createdAt: stamp,
        },
        ...prev.memory,
      ],
    }));
    setEditingEnhanced(false);
    onToast('Enhanced instructions accepted — Stage 2 unlocked');
  };

  const handleSaveVersion = () => {
    const stamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const nextVersion = project.revisions.length + 1;
    onUpdateProject((prev) => ({
      ...prev,
      originalInput: prev.originalInput.trim() ? prev.originalInput : draftOriginal,
      enhancedInput: draftEnhanced,
      updatedAt: stamp,
      revisions: [
        ...prev.revisions,
        {
          id: `rev-${Date.now()}`,
          version: nextVersion,
          createdAt: stamp,
          note: editingEnhanced ? 'Manual edit saved' : 'Manual version snapshot',
          originalText: prev.originalInput.trim() ? prev.originalInput : draftOriginal,
          enhancedText: draftEnhanced,
          accepted: false,
          source: 'user',
        },
      ],
    }));
    setEditingEnhanced(false);
    onToast(`Saved version v${nextVersion}`);
  };

  const handleRestoreOriginal = () => {
    const orig = project.originalInput || draftOriginal;
    setDraftEnhanced(orig);
    setEditingEnhanced(false);
    const stamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    onUpdateProject((prev) => ({
      ...prev,
      enhancedInput: orig,
      inputAccepted: false,
      revisions: [
        ...prev.revisions,
        {
          id: `rev-${Date.now()}`,
          version: prev.revisions.length + 1,
          createdAt: stamp,
          note: 'Restored authoritative original input',
          originalText: prev.originalInput,
          enhancedText: orig,
          accepted: false,
          source: 'restored',
        },
      ],
    }));
    onToast('Restored authoritative original input');
  };

  const handleLoadRevision = (rev: InputRevision) => {
    setSelectedRevisionId(rev.id);
    setDraftEnhanced(rev.enhancedText);
    setEditingEnhanced(false);
    onToast(`Viewing v${rev.version} (${rev.createdAt})`);
  };

  return (
    <div className="space-y-6">
      {/* Input Authoritative Status Strip */}
      <div className="panel-obsidian rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h2 className="font-display text-[17px] font-semibold text-white">
            Main Agent: Intelligent User Input
          </h2>
          <p className="text-[13px] text-slate-400">
            Original text is preserved verbatim and never overwritten. AI editing creates a standardized revision with highlighted differences and clearly labeled recommendations.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <span
            className={`text-[12px] font-mono-tabular px-2.5 py-1 rounded border ${
              project.inputAccepted
                ? 'border-[#34d399]/40 bg-[#34d399]/10 text-[#6ee7b7]'
                : 'border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#fcd34d]'
            }`}
          >
            {project.inputAccepted ? `Accepted (${project.acceptedAt ?? 'Active'})` : 'Pending Acceptance'}
          </span>
          <span className="text-[12px] font-mono-tabular text-slate-400">
            {project.revisions.length} versions
          </span>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleRunEnhance()}
          disabled={enhancing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold hover:bg-[#52fff9] disabled:opacity-50 cursor-pointer"
        >
          {enhancing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {project.enhancedInput ? 'Regenerate' : 'AI Enhance & Standardize'}
        </button>

        <button
          type="button"
          onClick={handleAcceptEnhanced}
          disabled={!draftEnhanced.trim() && !project.enhancedInput.trim()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#34d399]/15 border border-[#34d399]/40 text-[#6ee7b7] text-[12.5px] font-medium hover:bg-[#34d399]/25 disabled:opacity-40 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          Accept
        </button>

        <button
          type="button"
          onClick={() => setEditingEnhanced((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-200 text-[12.5px] hover:bg-white/[0.08] cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" />
          {editingEnhanced ? 'Preview' : 'Edit'}
        </button>

        <button
          type="button"
          onClick={() => setCompareMode((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[12.5px] cursor-pointer ${
            compareMode
              ? 'bg-[#8576f5]/15 border-[#8576f5]/45 text-[#d0c9ff]'
              : 'bg-white/[0.04] border-white/[0.08] text-slate-200 hover:bg-white/[0.08]'
          }`}
        >
          <GitCompare className="w-3.5 h-3.5" />
          Compare
        </button>

        <button
          type="button"
          onClick={handleSaveVersion}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-200 text-[12.5px] hover:bg-white/[0.08] cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          Save Version
        </button>

        <button
          type="button"
          onClick={handleRestoreOriginal}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300 text-[12.5px] hover:text-[#ff9b7b] hover:border-[#ff7c52]/40 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restore Original
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300 text-[12.5px] hover:bg-white/[0.08] cursor-pointer ml-auto"
        >
          <Paperclip className="w-3.5 h-3.5" />
          Attach Spec
        </button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => void handleAttachFile(e)}
        />
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#ff7c52]/40 bg-[#ff7c52]/10 px-4 py-3 text-[13px] text-[#ffc0ac]">
          {error}
        </div>
      )}

      {/* Attachments Row */}
      {project.attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {project.attachments.map((att) => (
            <div
              key={att.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0d1119] border border-white/[0.08] text-[12px] text-slate-300"
            >
              <FileText className="w-3.5 h-3.5 text-[#18f0ea]" />
              {att.path ? (
                <a
                  href={att.path}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#18f0ea] underline decoration-white/20"
                >
                  {att.name}
                </a>
              ) : (
                <span>{att.name}</span>
              )}
              <span className="text-slate-500 font-mono-tabular">({att.sizeLabel})</span>
              {!att.path && (
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(att.id)}
                  className="text-slate-500 hover:text-[#ff7c52] cursor-pointer"
                  title="Remove attachment"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Side-by-Side Original vs AI-Enhanced Instructions */}
      <div className={`grid grid-cols-1 ${compareMode ? 'lg:grid-cols-2' : ''} gap-5`}>
        {/* Original User Input */}
        <section className="panel-obsidian rounded-2xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[13.5px] font-semibold text-white">
                Original User Input
              </h3>
              <p className="text-[11.5px] text-slate-500">
                Authoritative source — preserved verbatim with provenance
              </p>
            </div>
            <span className="text-[11px] font-mono-tabular text-slate-400">
              {project.originalInput.trim() ? 'Locked Snapshot' : 'Drafting'}
            </span>
          </div>

          {project.originalInput.trim() && compareMode ? (
            <div className="rounded-xl bg-[#090c12] border border-white/[0.06] p-3.5 text-[12.5px] leading-relaxed font-mono-tabular space-y-1 max-h-[380px] overflow-y-auto">
              {diff.orig.map((line) => (
                <div
                  key={line.id}
                  className={`px-2 py-0.5 rounded whitespace-pre-wrap ${
                    line.changed
                      ? 'bg-[#ff7c52]/12 text-[#ffd2c2] border-l-2 border-[#ff7c52]'
                      : 'text-slate-300'
                  }`}
                >
                  {line.text || '\u00A0'}
                </div>
              ))}
            </div>
          ) : (
            <textarea
              rows={11}
              value={draftOriginal}
              onChange={(e) => setDraftOriginal(e.target.value)}
              readOnly={Boolean(project.originalInput.trim())}
              placeholder="Describe your project objectives, features, technical specifications, deliverables, and constraints..."
              className="w-full rounded-xl bg-[#090c12] border border-white/[0.08] p-3.5 text-[13px] text-slate-200 leading-relaxed focus:outline-none focus:border-[#18f0ea]/50 resize-y"
            />
          )}
        </section>

        {/* AI-Enhanced Instructions */}
        <section className="panel-obsidian rounded-2xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[13.5px] font-semibold text-white">
                AI-Enhanced Instructions
              </h3>
              <p className="text-[11.5px] text-slate-500">
                Standardized operational reference — additions explicitly labeled
              </p>
            </div>
            {draftEnhanced && (
              <button
                type="button"
                onClick={() => void handleRunEnhance()}
                disabled={enhancing}
                className="text-[11.5px] text-[#18f0ea] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${enhancing ? 'animate-spin' : ''}`} />
                Re-run
              </button>
            )}
          </div>

          {editingEnhanced ? (
            <textarea
              rows={13}
              value={draftEnhanced}
              onChange={(e) => setDraftEnhanced(e.target.value)}
              className="w-full rounded-xl bg-[#090c12] border border-[#18f0ea]/40 p-3.5 text-[13px] text-slate-100 leading-relaxed focus:outline-none resize-y"
            />
          ) : draftEnhanced ? (
            <div className="rounded-xl bg-[#090c12] border border-white/[0.06] p-3.5 text-[12.5px] leading-relaxed font-mono-tabular space-y-1 max-h-[380px] overflow-y-auto">
              {diff.enh.map((line) => (
                <div
                  key={line.id}
                  className={`px-2 py-0.5 rounded whitespace-pre-wrap ${
                    line.changed
                      ? 'bg-[#18f0ea]/10 text-[#b7fffc] border-l-2 border-[#18f0ea]/70'
                      : 'text-slate-300'
                  }`}
                >
                  {line.text || '\u00A0'}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-[#090c12] border border-dashed border-white/[0.1] p-8 text-center text-[13px] text-slate-400">
              Click <strong className="text-[#18f0ea]">AI Enhance &amp; Standardize</strong> to transform your raw requirements into structured instructions, acceptance criteria, and risk checks.
            </div>
          )}
        </section>
      </div>

      {/* Analysis Grid: Ambiguities, Missing Dependencies, Conflicts, Risks, AI Recommendations */}
      {project.inputAnalysis && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <div className="panel-obsidian rounded-2xl p-4 space-y-2">
            <h4 className="text-[12.5px] font-semibold text-[#fcd34d] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Ambiguities &amp; Dependencies
            </h4>
            <ul className="text-[12.5px] text-slate-300 space-y-1.5 list-disc pl-4">
              {project.inputAnalysis.ambiguities.map((item, i) => (
                <li key={`amb-${i}`}>{item}</li>
              ))}
              {project.inputAnalysis.missingDependencies.map((item, i) => (
                <li key={`dep-${i}`} className="text-slate-400">
                  Dependency: {item}
                </li>
              ))}
              {project.inputAnalysis.ambiguities.length === 0 &&
                project.inputAnalysis.missingDependencies.length === 0 && (
                  <li className="text-slate-500">None flagged.</li>
                )}
            </ul>
          </div>

          <div className="panel-obsidian rounded-2xl p-4 space-y-2">
            <h4 className="text-[12.5px] font-semibold text-[#ff9b7b]">
              Conflicts &amp; Risks
            </h4>
            <ul className="text-[12.5px] text-slate-300 space-y-1.5 list-disc pl-4">
              {project.inputAnalysis.conflicts.map((item, i) => (
                <li key={`conf-${i}`}>Conflict: {item}</li>
              ))}
              {project.inputAnalysis.risks.map((item, i) => (
                <li key={`risk-${i}`}>{item}</li>
              ))}
              {project.inputAnalysis.conflicts.length === 0 &&
                project.inputAnalysis.risks.length === 0 && (
                  <li className="text-slate-500">No material risks identified.</li>
                )}
            </ul>
          </div>

          <div className="panel-obsidian rounded-2xl p-4 space-y-2 md:col-span-2 xl:col-span-1">
            <h4 className="text-[12.5px] font-semibold text-[#d0c9ff] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#8576f5]" />
              AI Recommendations (Proposed)
            </h4>
            <ul className="text-[12.5px] text-slate-300 space-y-1.5 list-disc pl-4">
              {project.inputAnalysis.aiRecommendations.map((item, i) => (
                <li key={`rec-${i}`}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Revision History */}
      <section className="panel-obsidian rounded-2xl p-5 space-y-3">
        <h3 className="text-[13.5px] font-semibold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-[#18f0ea]" />
          Revision History &amp; Provenance
        </h3>
        {project.revisions.length === 0 ? (
          <p className="text-[12.5px] text-slate-500">No revisions saved yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {[...project.revisions].reverse().map((rev) => (
              <div
                key={rev.id}
                className={`py-2.5 flex flex-wrap items-center justify-between gap-3 text-[12.5px] ${
                  selectedRevisionId === rev.id ? 'bg-white/[0.03] -mx-2 px-2 rounded-lg' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-white font-medium">
                      v{rev.version}
                    </span>
                    <span className="text-slate-300">{rev.note}</span>
                    {rev.accepted && (
                      <span className="text-[11px] text-[#6ee7b7] font-mono-tabular">
                        [Accepted]
                      </span>
                    )}
                  </div>
                  <div className="text-[11.5px] text-slate-500 mt-0.5">
                    Source: {rev.source} · {rev.createdAt}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleLoadRevision(rev)}
                  className="text-[12px] text-[#18f0ea] hover:underline cursor-pointer"
                >
                  Load into preview
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
