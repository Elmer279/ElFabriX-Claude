import { FormEvent, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ClaudeAgent,
  ClaudeModel,
  DashboardSettings,
  MarketplaceTemplate,
  ToolKey,
  VectorStore,
  WorkspaceOption,
} from '../types';
import { BILLING_INVOICES, MARKETPLACE_TEMPLATES } from '../data/seedData';
import { ClaudeAgentEmblem, TOOL_META, ToolIcon } from './ToolIcon';

const ALL_MODELS: ClaudeModel[] = [
  'Claude Sonnet 4.5',
  'Claude Opus 4.1',
  'Claude Haiku 4.5',
];

const ALL_TOOLS: ToolKey[] = [
  'github',
  'terminal',
  'search',
  'database',
  'slack',
  'docs',
  'calendar',
  'shield',
  'code',
  'workflow',
];

/* ----------------- My Agents View ----------------- */
export function MyAgentsView({
  agents,
  onInspect,
  onToggleStatus,
  onDelete,
  onCreateNew,
}: {
  agents: ClaudeAgent[];
  onInspect: (agent: ClaudeAgent) => void;
  onToggleStatus: (id: string) => void;
  onDelete: (id: string) => void;
  onCreateNew: () => void;
}) {
  const [modelFilter, setModelFilter] = useState<'all' | ClaudeModel>('all');
  const [query, setQuery] = useState('');

  const filtered = agents.filter((a) => {
    const matchModel = modelFilter === 'all' || a.model === modelFilter;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.role.toLowerCase().includes(q) ||
      a.model.toLowerCase().includes(q);
    return matchModel && matchQuery;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
            My Claude Agents
          </h1>
          <p className="text-[13.5px] text-slate-400 mt-1">
            {agents.length} configured agents · {agents.filter((a) => a.status === 'active').length} active
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold hover:bg-[#52fff9] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Create an agent
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#13161f] border border-white/[0.06]">
          {(['all', ...ALL_MODELS] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModelFilter(m)}
              className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                modelFilter === m
                  ? 'bg-[#28243c] text-white border border-[#8576f5]/45'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {m === 'all' ? 'All models' : m.replace('Claude ', '')}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter agents..."
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#13161f] border border-white/[0.06] text-[13px] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#18f0ea]/45"
          />
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="panel-obsidian rounded-2xl p-10 text-center">
          <p className="text-[14px] text-slate-300">No agents match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setModelFilter('all');
              setQuery('');
            }}
            className="mt-3 text-[13px] text-[#18f0ea] hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((agent) => (
            <article
              key={agent.id}
              className="panel-obsidian rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-white/[0.14] transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <ClaudeAgentEmblem size={38} />
                    <div className="min-w-0">
                      <h2 className="font-display text-[15.5px] font-semibold text-white truncate">
                        {agent.name}
                      </h2>
                      <p className="text-[12px] text-slate-400 truncate">
                        {agent.model} · {agent.status === 'active' ? 'Active' : 'Paused'}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-[13px] text-slate-400 leading-relaxed mt-3 line-clamp-2">
                  {agent.systemPrompt}
                </p>

                <div className="mt-4 flex items-center gap-4 text-[12px] font-mono-tabular">
                  <span className="text-[#18f0ea]">{agent.successRate}% ok</span>
                  <span className="text-[#ff7c52]">{agent.errorRate}% err</span>
                  <span className="text-slate-400">{agent.tokensUsedK}k tkn</span>
                  <span className="text-slate-500">{agent.avgLatencyMs}ms</span>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {agent.tools.slice(0, 3).map((t) => (
                    <span
                      key={t}
                      title={TOOL_META[t].label}
                      className="w-6 h-6 rounded-md bg-white/[0.04] flex items-center justify-center text-slate-300"
                    >
                      <ToolIcon tool={t} className="w-3.5 h-3.5" />
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleStatus(agent.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                    title={agent.status === 'active' ? 'Pause agent' : 'Resume agent'}
                  >
                    {agent.status === 'active' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(agent.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-[#ff7c52] hover:bg-[#ff7c52]/10 cursor-pointer"
                    title="Delete agent"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspect(agent)}
                    className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[12px] text-white cursor-pointer"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ----------------- Create Agent View ----------------- */
export function CreateAgentView({
  defaultModel,
  onCreate,
  onCancel,
}: {
  defaultModel: ClaudeModel;
  onCreate: (agent: Omit<ClaudeAgent, 'id' | 'traces' | 'lastActive'>) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('Code review & workflow automation');
  const [model, setModel] = useState<ClaudeModel>(defaultModel);
  const [tools, setTools] = useState<ToolKey[]>(['github', 'docs', 'workflow']);
  const [temperature, setTemperature] = useState(0.2);
  const [maxTokens, setMaxTokens] = useState(4096);
  const [systemPrompt, setSystemPrompt] = useState(
    'Operate as a specialized Claude agent inside ElFabriX. Validate inputs before invoking external tools and return structured summaries.'
  );

  const toggleTool = (tool: ToolKey) => {
    setTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate({
      name: name.trim(),
      role: role.trim() || 'Autonomous task specialist',
      model,
      errorRate: 3,
      successRate: 97,
      tools: tools.length ? tools.slice(0, 3) : ['workflow'],
      extraTools: Math.max(0, tools.length - 3),
      tokensUsedK: 12,
      monthlyCostUsd: 7.4,
      avgLatencyMs: model === 'Claude Haiku 4.5' ? 260 : model === 'Claude Opus 4.1' ? 860 : 510,
      totalRuns: 0,
      status: 'active',
      systemPrompt,
      temperature,
      maxTokens,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-[760px] space-y-6">
      <div>
        <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
          Create a Claude Agent
        </h1>
        <p className="text-[13.5px] text-slate-400 mt-1">
          Configure model routing, tool permissions, and system instructions.
        </p>
      </div>

      <div className="panel-obsidian rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12px] text-slate-400 mb-1.5">Agent name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. PR Security Auditor"
              className="w-full h-10 px-3 rounded-lg bg-[#0c0f15] border border-white/[0.08] text-[13.5px] text-white focus:outline-none focus:border-[#18f0ea]/50"
            />
          </div>
          <div>
            <label className="block text-[12px] text-slate-400 mb-1.5">Primary role</label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0c0f15] border border-white/[0.08] text-[13.5px] text-white focus:outline-none focus:border-[#18f0ea]/50"
            />
          </div>
        </div>

        <div>
          <label className="block text-[12px] text-slate-400 mb-2">Claude Model</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {ALL_MODELS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModel(m)}
                className={`p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                  model === m
                    ? 'bg-[#18f0ea]/10 border-[#18f0ea]/55 text-white'
                    : 'bg-[#0c0f15] border-white/[0.06] text-slate-400 hover:border-white/15 hover:text-slate-200'
                }`}
              >
                <div className="text-[13px] font-medium">{m}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {m.includes('Opus')
                    ? 'Deep reasoning'
                    : m.includes('Haiku')
                      ? 'Low-latency triage'
                      : 'Balanced coding & tools'}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[12px] text-slate-400 mb-2">
            Tool Bundle ({tools.length} selected)
          </label>
          <div className="flex flex-wrap gap-2">
            {ALL_TOOLS.map((tool) => {
              const active = tools.includes(tool);
              return (
                <button
                  key={tool}
                  type="button"
                  onClick={() => toggleTool(tool)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#18f0ea]/12 border-[#18f0ea]/50 text-white'
                      : 'bg-[#0c0f15] border-white/[0.07] text-slate-400 hover:text-white'
                  }`}
                >
                  <ToolIcon tool={tool} className="w-3.5 h-3.5" />
                  <span>{TOOL_META[tool].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <div className="flex items-center justify-between text-[12px] mb-1.5">
              <label className="text-slate-400">Temperature</label>
              <span className="font-mono-tabular text-[#18f0ea]">{temperature.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full accent-[#18f0ea]"
            />
          </div>
          <div>
            <label className="block text-[12px] text-slate-400 mb-1.5">Max output tokens</label>
            <select
              value={maxTokens}
              onChange={(e) => setMaxTokens(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-lg bg-[#0c0f15] border border-white/[0.08] text-[13px] font-mono-tabular text-white"
            >
              <option value={1024}>1024</option>
              <option value={2048}>2048</option>
              <option value={4096}>4096</option>
              <option value={8192}>8192</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[12px] text-slate-400 mb-1.5">System prompt</label>
          <textarea
            rows={4}
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            className="w-full rounded-xl bg-[#0c0f15] border border-white/[0.08] p-3 text-[13px] text-slate-200 leading-relaxed focus:outline-none focus:border-[#18f0ea]/50"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-[13px] text-slate-300 hover:bg-white/[0.06] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold hover:bg-[#52fff9] transition-colors cursor-pointer"
          >
            Launch agent
          </button>
        </div>
      </div>
    </form>
  );
}

/* ----------------- Vector Stores View ----------------- */
export function VectorStoresView({
  stores,
  onDelete,
  onCreateNew,
}: {
  stores: VectorStore[];
  onDelete: (id: string) => void;
  onCreateNew: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
            Vector Stores
          </h1>
          <p className="text-[13.5px] text-slate-400 mt-1">
            Indexed knowledge bases attached to your Claude agents.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold hover:bg-[#52fff9] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New vector store
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {stores.map((s) => (
          <article key={s.id} className="panel-obsidian rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#18f0ea]/10 border border-[#18f0ea]/25 flex items-center justify-center text-[#18f0ea]">
                  <Database className="w-4 h-4" />
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(s.id)}
                  className="p-1.5 rounded-md text-slate-500 hover:text-[#ff7c52] hover:bg-[#ff7c52]/10 cursor-pointer"
                  aria-label={`Delete ${s.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <h2 className="font-display text-[16px] font-semibold text-white mt-3">
                {s.name}
              </h2>
              <p className="text-[13px] text-slate-400 mt-1 leading-relaxed">
                {s.description}
              </p>
            </div>

            <div className="pt-3 border-t border-white/[0.06] space-y-2 text-[12px] font-mono-tabular">
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-500">Documents</span>
                <span>{s.documents}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-500">Chunks</span>
                <span>{s.chunks.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-500">Benchmark</span>
                <span className="text-[#18f0ea]">{s.retrievalMetric}</span>
              </div>
              <div className="text-[11px] text-slate-500 pt-1">
                Updated {s.updatedAt} · {s.dimensions}d · {s.sizeMb} MB
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function CreateStoreView({
  onCreate,
  onCancel,
}: {
  onCreate: (store: Omit<VectorStore, 'id' | 'updatedAt' | 'retrievalMetric'>) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [dimensions, setDimensions] = useState(1536);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate({
      name: name.trim(),
      description: description.trim() || 'Private RAG index for workspace agents.',
      documents: 12,
      chunks: 940,
      dimensions,
      sizeMb: 3.8,
      connectedAgents: [],
    });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-[620px] space-y-6">
      <div>
        <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
          Create a Vector Store
        </h1>
        <p className="text-[13.5px] text-slate-400 mt-1">
          Index documentation, runbooks, or specs for grounded Claude retrieval.
        </p>
      </div>

      <div className="panel-obsidian rounded-2xl p-6 space-y-4">
        <div>
          <label className="block text-[12px] text-slate-400 mb-1.5">Store name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Architecture Decision Records"
            className="w-full h-10 px-3 rounded-lg bg-[#0c0f15] border border-white/[0.08] text-[13.5px] text-white focus:outline-none focus:border-[#18f0ea]/50"
          />
        </div>
        <div>
          <label className="block text-[12px] text-slate-400 mb-1.5">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe which documents belong in this store..."
            className="w-full rounded-xl bg-[#0c0f15] border border-white/[0.08] p-3 text-[13px] text-white focus:outline-none focus:border-[#18f0ea]/50"
          />
        </div>
        <div>
          <label className="block text-[12px] text-slate-400 mb-1.5">Embedding dimensions</label>
          <select
            value={dimensions}
            onChange={(e) => setDimensions(Number(e.target.value))}
            className="w-full h-10 px-3 rounded-lg bg-[#0c0f15] border border-white/[0.08] text-[13px] font-mono-tabular text-white"
          >
            <option value={1024}>1024 (Fast / Compact)</option>
            <option value={1536}>1536 (Balanced)</option>
            <option value={3072}>3072 (High precision)</option>
          </select>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-[13px] text-slate-300 hover:bg-white/[0.06] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold hover:bg-[#52fff9] cursor-pointer"
          >
            Create store
          </button>
        </div>
      </div>
    </form>
  );
}

/* ----------------- Billing View ----------------- */
export function BillingView({
  agents,
  workspace,
}: {
  agents: ClaudeAgent[];
  workspace: WorkspaceOption;
}) {
  const totalSpend = agents.reduce((sum, a) => sum + a.monthlyCostUsd, 0);
  const pctUsed = Math.min(100, Math.round((totalSpend / workspace.monthlyBudgetUsd) * 100));

  const exportCsv = () => {
    const header = 'Invoice,Period,Model Mix,Tokens,Amount,Status\n';
    const rows = BILLING_INVOICES.map(
      (i) => `${i.id},${i.period},"${i.modelMix}",${i.tokens},${i.amount},${i.status}`
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'elfabrix-claude-invoices.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
            Billing & Token Spend
          </h1>
          <p className="text-[13.5px] text-slate-400 mt-1">
            {workspace.name} · {workspace.plan} plan
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[13px] text-white cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#18f0ea]" />
          Download CSV
        </button>
      </div>

      <div className="panel-obsidian rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-[12px] text-slate-400">Current billing cycle</div>
            <div className="font-display text-[30px] font-semibold font-mono-tabular text-white mt-0.5">
              ${totalSpend.toFixed(2)}
              <span className="text-[15px] text-slate-500 font-normal ml-2">
                / ${workspace.monthlyBudgetUsd.toLocaleString()} budget
              </span>
            </div>
          </div>
          <span className="font-mono-tabular text-[13px] text-[#18f0ea]">{pctUsed}% utilized</span>
        </div>

        <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#18f0ea] via-[#8576f5] to-[#ff7c52] transition-all"
            style={{ width: `${pctUsed}%` }}
          />
        </div>
      </div>

      <div className="panel-obsidian rounded-2xl p-5 overflow-x-auto">
        <h2 className="font-display text-[16px] font-medium text-white mb-4">Invoices</h2>
        <table className="w-full min-w-[540px] border-collapse">
          <thead>
            <tr className="text-[11px] text-slate-500 border-b border-white/[0.06]">
              <th className="text-left pb-2.5 font-medium">Invoice</th>
              <th className="text-left pb-2.5 font-medium">Period</th>
              <th className="text-left pb-2.5 font-medium">Model mix</th>
              <th className="text-right pb-2.5 font-medium">Tokens</th>
              <th className="text-right pb-2.5 font-medium">Amount</th>
              <th className="text-right pb-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.045] text-[13px]">
            {BILLING_INVOICES.map((inv) => (
              <tr key={inv.id} className="hover:bg-white/[0.02]">
                <td className="py-3 font-mono-tabular text-slate-200">{inv.id}</td>
                <td className="py-3 text-slate-400">{inv.period}</td>
                <td className="py-3 text-slate-400">{inv.modelMix}</td>
                <td className="py-3 text-right font-mono-tabular text-slate-200">{inv.tokens}</td>
                <td className="py-3 text-right font-mono-tabular text-white">{inv.amount}</td>
                <td className="py-3 text-right">
                  <span className={inv.status === 'Paid' ? 'text-[#18f0ea]' : 'text-[#ff7c52]'}>
                    {inv.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ----------------- Marketplace View ----------------- */
export function MarketplaceView({
  onDeployTemplate,
}: {
  onDeployTemplate: (tpl: MarketplaceTemplate) => void;
}) {
  const [installedIds, setInstalledIds] = useState<string[]>([]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
          Agent Marketplace
        </h1>
        <p className="text-[13.5px] text-slate-400 mt-1">
          Deploy pre-tuned Claude agent blueprints directly into your workspace.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {MARKETPLACE_TEMPLATES.map((tpl) => {
          const isDeployed = installedIds.includes(tpl.id);
          return (
            <article key={tpl.id} className="panel-obsidian rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11.5px] text-slate-500">
                      {tpl.category} · {tpl.model}
                    </div>
                    <h2 className="font-display text-[17px] font-semibold text-white mt-0.5">
                      {tpl.name}
                    </h2>
                  </div>
                  <span className="font-mono-tabular text-[12px] text-[#18f0ea]">
                    {tpl.avgSuccess}% ok
                  </span>
                </div>
                <p className="text-[13px] text-slate-400 mt-2.5 leading-relaxed">
                  {tpl.description}
                </p>
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {tpl.tools.map((t) => (
                    <span
                      key={t}
                      className="w-6 h-6 rounded-md bg-white/[0.04] flex items-center justify-center text-slate-300"
                    >
                      <ToolIcon tool={t} className="w-3.5 h-3.5" />
                    </span>
                  ))}
                  <span className="text-[11.5px] font-mono-tabular text-slate-500 ml-1">
                    {tpl.installs} deploys
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isDeployed}
                  onClick={() => {
                    onDeployTemplate(tpl);
                    setInstalledIds((prev) => [...prev, tpl.id]);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                    isDeployed
                      ? 'bg-[#18f0ea]/15 text-[#18f0ea] cursor-default'
                      : 'bg-[#18f0ea] text-[#052325] hover:bg-[#52fff9]'
                  }`}
                >
                  {isDeployed ? 'Deployed' : 'Deploy agent'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------- Documentation View ----------------- */
const SDK_SNIPPET = `import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();
const run = await client.messages.create({
  model: "claude-sonnet-4-5",
  max_tokens: 4096,
  system: "Operate inside ElFabriX workspace guardrails.",
  messages: [{ role: "user", content: "Audit PR #1842 for retry edge cases." }]
});`;

export function DocumentationView() {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(SDK_SNIPPET);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="max-w-[780px] space-y-6">
      <div>
        <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
          Documentation
        </h1>
        <p className="text-[13.5px] text-slate-400 mt-1">
          Quickstart reference for orchestrating Claude agents in ElFabriX.
        </p>
      </div>

      <div className="panel-obsidian rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[16px] font-medium text-white">
            Basic Agent Dispatch
          </h2>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.1] text-[12px] text-slate-200 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#18f0ea]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre className="rounded-xl bg-[#0a0d13] border border-white/[0.06] p-4 overflow-x-auto text-[12.5px] font-mono-tabular text-slate-200 leading-relaxed">
          <code>{SDK_SNIPPET}</code>
        </pre>
        <p className="text-[13px] text-slate-400 leading-relaxed">
          Route high-volume triage workflows through <strong className="text-slate-200">Claude Haiku 4.5</strong>, default code generation to <strong className="text-slate-200">Claude Sonnet 4.5</strong>, and reserve <strong className="text-slate-200">Claude Opus 4.1</strong> for deep architectural reviews.
        </p>
      </div>
    </div>
  );
}

/* ----------------- Support View ----------------- */
export function SupportView() {
  const [submitted, setSubmitted] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    setSubmitted(true);
    setSubject('');
    setMessage('');
  };

  return (
    <div className="max-w-[640px] space-y-6">
      <div>
        <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
          Support
        </h1>
        <p className="text-[13.5px] text-slate-400 mt-1">
          Send a note to the ElFabriX infrastructure team.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="panel-obsidian rounded-2xl p-6 space-y-4">
        {submitted && (
          <div className="p-3 rounded-lg bg-[#18f0ea]/10 border border-[#18f0ea]/35 text-[13px] text-[#18f0ea]">
            Support request logged. Expected reply within 4 business hours.
          </div>
        )}
        <div>
          <label className="block text-[12px] text-slate-400 mb-1.5">Subject</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Rate limit increase for Alpha Team"
            className="w-full h-10 px-3 rounded-lg bg-[#0c0f15] border border-white/[0.08] text-[13.5px] text-white focus:outline-none focus:border-[#18f0ea]/50"
          />
        </div>
        <div>
          <label className="block text-[12px] text-slate-400 mb-1.5">Details</label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Include agent IDs or timestamp windows..."
            className="w-full rounded-xl bg-[#0c0f15] border border-white/[0.08] p-3 text-[13px] text-white focus:outline-none focus:border-[#18f0ea]/50"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-semibold hover:bg-[#52fff9] cursor-pointer"
          >
            Submit request
          </button>
        </div>
      </form>
    </div>
  );
}

/* ----------------- Settings View ----------------- */
export function SettingsView({
  settings,
  onChange,
  onResetDemo,
}: {
  settings: DashboardSettings;
  onChange: (next: DashboardSettings) => void;
  onResetDemo: () => void;
}) {
  return (
    <div className="max-w-[680px] space-y-6">
      <div>
        <h1 className="font-display text-[24px] font-semibold text-white tracking-tight">
          Workspace Settings
        </h1>
        <p className="text-[13.5px] text-slate-400 mt-1">
          Configure defaults for ElFabriX - Claude agent execution.
        </p>
      </div>

      <div className="panel-obsidian rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12px] text-slate-400 mb-1.5">Default model</label>
            <select
              value={settings.defaultModel}
              onChange={(e) =>
                onChange({ ...settings, defaultModel: e.target.value as ClaudeModel })
              }
              className="w-full h-10 px-3 rounded-lg bg-[#0c0f15] border border-white/[0.08] text-[13px] text-white"
            >
              {ALL_MODELS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] text-slate-400 mb-1.5">Max concurrent agents</label>
            <input
              type="number"
              min={1}
              max={64}
              value={settings.maxConcurrentAgents}
              onChange={(e) =>
                onChange({ ...settings, maxConcurrentAgents: Number(e.target.value) || 1 })
              }
              className="w-full h-10 px-3 rounded-lg bg-[#0c0f15] border border-white/[0.08] text-[13px] font-mono-tabular text-white"
            />
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 py-2 border-t border-white/[0.06] cursor-pointer">
          <div>
            <div className="text-[13.5px] text-white font-medium">Auto-retry on timeout</div>
            <div className="text-[12px] text-slate-500">Retry transient tool timeouts with exponential backoff.</div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoRetryOnTimeout}
            onChange={(e) => onChange({ ...settings, autoRetryOnTimeout: e.target.checked })}
            className="w-4 h-4 accent-[#18f0ea]"
          />
        </label>

        <label className="flex items-center justify-between gap-4 py-2 border-t border-white/[0.06] cursor-pointer">
          <div>
            <div className="text-[13.5px] text-white font-medium">Speak overview briefing</div>
            <div className="text-[12px] text-slate-500">Use browser speech synthesis when playing the Claude briefing card.</div>
          </div>
          <input
            type="checkbox"
            checked={settings.streamBriefingVoice}
            onChange={(e) => onChange({ ...settings, streamBriefingVoice: e.target.checked })}
            className="w-4 h-4 accent-[#18f0ea]"
          />
        </label>

        <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between gap-4">
          <div className="text-[12px] text-slate-500">
            Restore initial sample agents, stores, and team members.
          </div>
          <button
            type="button"
            onClick={onResetDemo}
            className="px-3.5 py-1.5 rounded-lg border border-[#ff7c52]/40 text-[#ff7c52] hover:bg-[#ff7c52]/10 text-[12.5px] font-medium cursor-pointer"
          >
            Reset sample data
          </button>
        </div>
      </div>
    </div>
  );
}
