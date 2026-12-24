import { useState } from 'react';
import {
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { AgenticProject, IntegrationRecommendation } from '../../types';
import { recommendProjectIntegrations } from '../../services/geminiClient';
import { ConfirmActionModal } from '../ConfirmActionModal';

interface IntegrationsTabProps {
  project: AgenticProject;
  onUpdateProject: (updater: (prev: AgenticProject) => AgenticProject) => void;
  onToast: (msg: string) => void;
}

export function IntegrationsTab({
  project,
  onUpdateProject,
  onToast,
}: IntegrationsTabProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingPaid, setPendingPaid] = useState<IntegrationRecommendation | null>(null);

  const toggleIntegration = (item: IntegrationRecommendation) => {
    if (!item.enabled && item.pricing === 'Paid') {
      setPendingPaid(item);
      return;
    }
    applyToggle(item.id);
  };

  const applyToggle = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      integrations: prev.integrations.map((i) =>
        i.id === id ? { ...i, enabled: !i.enabled } : i
      ),
    }));
  };

  const handleRefreshWithGemini = async () => {
    const source = project.enhancedInput || project.originalInput;
    if (!source.trim()) {
      setError('Add project requirements in User Input before suggesting integrations.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { integrations } = await recommendProjectIntegrations({
        title: project.title,
        enhancedInput: source,
      });
      const mapped: IntegrationRecommendation[] = integrations.map((item, idx) => ({
        ...item,
        id: `int-ai-${Date.now()}-${idx}`,
        enabled: item.priority === 'Essential' && item.pricing === 'Free',
      }));
      onUpdateProject((prev) => ({
        ...prev,
        integrations: mapped,
        memory: [
          {
            id: `mem-${Date.now()}`,
            category: 'Research',
            title: 'Optional Integrations Refreshed',
            content: `Recommended ${mapped.length} integrations prioritized toward free/open-source options.`,
            status: 'suggestion',
            author: 'Main Agent',
            createdAt: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          },
          ...prev.memory,
        ],
      }));
      onToast(`Updated ${mapped.length} integration recommendations`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to fetch integration recommendations.'
      );
    } finally {
      setLoading(false);
    }
  };

  const enabledCount = project.integrations.filter((i) => i.enabled).length;

  return (
    <div className="space-y-5">
      <div className="panel-obsidian rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-white">
            Optional Integration Recommendations
          </h2>
          <p className="text-[13px] text-slate-400 mt-0.5">
            Free and open-source choices are prioritized. Paid services require explicit user confirmation and are never activated automatically.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[12px] font-mono-tabular text-slate-400">
            {enabledCount}/{project.integrations.length} enabled
          </span>
          <button
            type="button"
            onClick={() => void handleRefreshWithGemini()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8576f5]/15 border border-[#8576f5]/45 text-[12.5px] text-[#d0c9ff] hover:bg-[#8576f5]/25 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            Suggest with Gemini
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#ff7c52]/40 bg-[#ff7c52]/10 px-4 py-3 text-[13px] text-[#ffc0ac]">
          {error}
        </div>
      )}

      {project.integrations.length === 0 ? (
        <div className="panel-obsidian rounded-2xl p-10 text-center text-[13px] text-slate-400">
          No integration recommendations yet. Click <strong className="text-[#d0c9ff]">Suggest with Gemini</strong> to analyze your requirements.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {project.integrations.map((item) => (
            <article
              key={item.id}
              className={`panel-obsidian rounded-2xl p-5 flex flex-col gap-3 border transition-colors ${
                item.enabled ? 'border-[#18f0ea]/35' : 'border-white/[0.06]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-[14.5px] font-semibold text-white">
                      {item.officialName}
                    </h3>
                    {item.officialUrl && (
                      <a
                        href={item.officialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-500 hover:text-[#18f0ea]"
                        title="Official documentation"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                  <p className="text-[11.5px] text-slate-400 mt-0.5 font-mono-tabular">
                    {item.category} · {item.priority} · {item.pricing} · {item.compatibility}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleIntegration(item)}
                  className={`inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 cursor-pointer ${
                    item.enabled ? 'text-[#18f0ea]' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {item.enabled ? (
                    <ToggleRight className="w-6 h-6" />
                  ) : (
                    <ToggleLeft className="w-6 h-6" />
                  )}
                  <span>{item.enabled ? 'Enabled' : 'Disabled'}</span>
                </button>
              </div>

              <p className="text-[13px] text-slate-300 leading-relaxed">
                {item.description}
              </p>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-white/[0.06] text-[12px]">
                <div>
                  <dt className="text-slate-500">Purpose</dt>
                  <dd className="text-slate-200">{item.purpose}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Assigned Agents</dt>
                  <dd className="text-[#b7fffc] font-mono-tabular text-[11.5px]">
                    {item.agentAssignment}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Recommended Use</dt>
                  <dd className="text-slate-300">{item.recommendedUse}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Availability</dt>
                  <dd className="text-slate-200">{item.availability}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Technical Requirements</dt>
                  <dd className="text-slate-300">{item.technicalRequirements}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Configuration</dt>
                  <dd className="font-mono-tabular text-[11.5px] text-slate-300">
                    {item.configuration}
                  </dd>
                </div>
                <div className="sm:col-span-2 flex items-start gap-1.5 text-[#fcd34d]/90">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{item.securityConsiderations}</span>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(pendingPaid)}
        title="Enable Paid Integration?"
        description={
          pendingPaid
            ? `"${pendingPaid.officialName}" is classified as a Paid integration. Confirm you authorize adding it to this project plan.`
            : ''
        }
        confirmLabel="Enable Integration"
        destructive={false}
        onCancel={() => setPendingPaid(null)}
        onConfirm={() => {
          if (pendingPaid) {
            applyToggle(pendingPaid.id);
            onToast(`Enabled ${pendingPaid.officialName}`);
          }
          setPendingPaid(null);
        }}
      />
    </div>
  );
}
