import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  AcceptanceCriterion,
  AgenticProject,
  DefectRecord,
} from '../../types';

interface QualityTabProps {
  project: AgenticProject;
  onUpdateProject: (updater: (prev: AgenticProject) => AgenticProject) => void;
  onToast: (msg: string) => void;
}

export function QualityTab({ project, onUpdateProject, onToast }: QualityTabProps) {
  const [defectTitle, setDefectTitle] = useState('');
  const [defectDetail, setDefectDetail] = useState('');
  const [defectSeverity, setDefectSeverity] = useState<DefectRecord['severity']>('Medium');

  const updateAC = (
    id: string,
    patch: Partial<Pick<AcceptanceCriterion, 'status' | 'evidence'>>
  ) => {
    onUpdateProject((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) =>
        c.id === id ? { ...c, ...patch, updatedBy: 'manual-qa' } : c
      ),
    }));
  };

  const handleAddDefect = (e: FormEvent) => {
    e.preventDefault();
    if (!defectTitle.trim()) return;
    const item: DefectRecord = {
      id: `def-${Date.now()}`,
      severity: defectSeverity,
      title: defectTitle.trim(),
      detail: defectDetail.trim() || 'Recorded during manual QA review.',
      status: 'open',
      detectedBy: 'manual-qa',
    };
    onUpdateProject((prev) => ({
      ...prev,
      defects: [item, ...prev.defects],
    }));
    setDefectTitle('');
    setDefectDetail('');
    onToast('Logged defect record');
  };

  const updateDefectStatus = (id: string, status: DefectRecord['status']) => {
    onUpdateProject((prev) => ({
      ...prev,
      defects: prev.defects.map((d) => (d.id === id ? { ...d, status } : d)),
    }));
  };

  const deleteDefect = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      defects: prev.defects.filter((d) => d.id !== id),
    }));
  };

  const passed = project.criteria.filter((c) => c.status === 'passed').length;
  const failed = project.criteria.filter((c) => c.status === 'failed').length;
  const pending = project.criteria.filter((c) => c.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Verdict Header */}
      <div className="panel-obsidian rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11.5px] font-mono-tabular uppercase tracking-wider text-slate-400">
            Assessor Verdict ({project.verdict.evaluatedAt ?? 'Not yet run'})
          </div>
          <h2 className="font-display text-[20px] font-semibold text-white">
            {project.verdict.status}
          </h2>
          <p className="text-[13px] text-slate-400">{project.verdict.summary}</p>
        </div>

        <div className="flex items-center gap-5 font-mono-tabular text-center">
          <div>
            <div className="text-[20px] font-semibold text-[#34d399]">{passed}</div>
            <div className="text-[11px] text-slate-500">Passed</div>
          </div>
          <div>
            <div className="text-[20px] font-semibold text-[#ff7c52]">{failed}</div>
            <div className="text-[11px] text-slate-500">Failed</div>
          </div>
          <div>
            <div className="text-[20px] font-semibold text-slate-400">{pending}</div>
            <div className="text-[11px] text-slate-500">Pending</div>
          </div>
        </div>
      </div>

      {/* AC1–AC8 Interactive Matrix */}
      <section className="panel-obsidian rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="text-[15px] font-semibold text-white">
            Acceptance Criteria Verification Matrix (AC1–AC8)
          </h3>
          <p className="text-[12.5px] text-slate-400 mt-0.5">
            Run Stage 6 (Assessor) in the Pipeline tab for automated edge-case evaluation, or record evidence manually here. Failed checks block final release.
          </p>
        </div>

        <div className="space-y-3">
          {project.criteria.map((c) => (
            <div
              key={c.id}
              className="rounded-xl bg-[#0a0e15] border border-white/[0.06] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[13.5px] font-medium text-white">
                    <span className="font-mono-tabular text-[#18f0ea]">{c.id}</span>
                    <span>{c.category}</span>
                    <span className="text-[11px] text-slate-500 font-mono-tabular">
                      · by {c.updatedBy}
                    </span>
                  </div>
                  <p className="text-[13px] text-slate-300 mt-1">{c.statement}</p>
                  <p className="text-[11.5px] text-slate-500 mt-1">
                    Verification: {c.verificationMethod}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateAC(c.id, { status: 'passed' })}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11.5px] border cursor-pointer ${
                      c.status === 'passed'
                        ? 'bg-[#34d399]/15 border-[#34d399]/45 text-[#6ee7b7]'
                        : 'border-white/[0.08] text-slate-400 hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Pass
                  </button>
                  <button
                    type="button"
                    onClick={() => updateAC(c.id, { status: 'failed' })}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11.5px] border cursor-pointer ${
                      c.status === 'failed'
                        ? 'bg-[#ff7c52]/15 border-[#ff7c52]/45 text-[#ffb199]'
                        : 'border-white/[0.08] text-slate-400 hover:text-white'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Fail
                  </button>
                  <button
                    type="button"
                    onClick={() => updateAC(c.id, { status: 'pending' })}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11.5px] border cursor-pointer ${
                      c.status === 'pending'
                        ? 'bg-white/[0.08] border-white/25 text-slate-200'
                        : 'border-white/[0.08] text-slate-400 hover:text-white'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Pending
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={c.evidence}
                onChange={(e) => updateAC(c.id, { evidence: e.target.value })}
                placeholder="Record test evidence, output path, or verification notes..."
                className="w-full h-9 px-3 rounded-lg bg-[#0d121b] border border-white/[0.07] text-[12.5px] text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-[#18f0ea]/45"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Defects & Regressions Log */}
      <section className="panel-obsidian rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#ff7c52]" />
            Defects &amp; Correction History
          </h3>
          <span className="text-[12px] font-mono-tabular text-slate-500">
            {project.defects.length} recorded
          </span>
        </div>

        <form onSubmit={handleAddDefect} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <select
            value={defectSeverity}
            onChange={(e) => setDefectSeverity(e.target.value as DefectRecord['severity'])}
            className="md:col-span-2 h-9 px-2.5 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-[12.5px] text-slate-200 focus:outline-none"
          >
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <input
            type="text"
            value={defectTitle}
            onChange={(e) => setDefectTitle(e.target.value)}
            placeholder="Defect summary (e.g. Duplicate ID handling)"
            className="md:col-span-4 h-9 px-3 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-[12.5px] text-white placeholder:text-slate-600 focus:outline-none"
          />
          <input
            type="text"
            value={defectDetail}
            onChange={(e) => setDefectDetail(e.target.value)}
            placeholder="Evidence or edge-case detail"
            className="md:col-span-4 h-9 px-3 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-[12.5px] text-white placeholder:text-slate-600 focus:outline-none"
          />
          <button
            type="submit"
            className="md:col-span-2 h-9 rounded-lg bg-white/[0.06] border border-white/[0.1] text-[12.5px] text-white hover:bg-white/[0.1] inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Defect
          </button>
        </form>

        {project.defects.length === 0 ? (
          <p className="text-[13px] text-slate-500">
            No defects recorded yet. Known defects are preserved honestly once detected.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {project.defects.map((d) => (
              <div
                key={d.id}
                className="py-3 flex flex-wrap items-start justify-between gap-3 text-[13px]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] font-mono-tabular uppercase ${
                        d.severity === 'High'
                          ? 'text-[#ff7c52]'
                          : d.severity === 'Medium'
                          ? 'text-[#fcd34d]'
                          : 'text-slate-400'
                      }`}
                    >
                      [{d.severity}]
                    </span>
                    <span className="text-white font-medium">{d.title}</span>
                    <span className="text-[11px] text-slate-500 font-mono-tabular">
                      · {d.detectedBy}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-slate-400 mt-0.5">{d.detail}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={d.status}
                    onChange={(e) =>
                      updateDefectStatus(d.id, e.target.value as DefectRecord['status'])
                    }
                    className="h-8 px-2 rounded-md bg-[#0b0f17] border border-white/[0.08] text-[11.5px] text-slate-200 focus:outline-none"
                  >
                    <option value="open">Open</option>
                    <option value="fixed">Fixed</option>
                    <option value="accepted-risk">Accepted Risk</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteDefect(d.id)}
                    className="p-1.5 rounded text-slate-500 hover:text-[#ff7c52] cursor-pointer"
                    title="Delete defect record"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
