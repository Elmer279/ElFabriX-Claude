import { FormEvent, useState } from 'react';
import { Database, Plus, Trash2 } from 'lucide-react';
import {
  AgenticProject,
  AgentMemoryCategory,
  AgentMemoryEntry,
} from '../../types';

interface MemoryTabProps {
  project: AgenticProject;
  onUpdateProject: (updater: (prev: AgenticProject) => AgenticProject) => void;
  onToast: (msg: string) => void;
}

const CATEGORIES: AgentMemoryCategory[] = [
  'Project',
  'Decision & Approval',
  'Research',
  'Development',
  'Assessment',
  'Handover',
];

export function MemoryTab({ project, onUpdateProject, onToast }: MemoryTabProps) {
  const [filter, setFilter] = useState<'All' | AgentMemoryCategory>('All');
  const [category, setCategory] = useState<AgentMemoryCategory>('Project');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [status, setStatus] = useState<'verified' | 'suggestion'>('verified');

  const visibleEntries =
    filter === 'All'
      ? project.memory
      : project.memory.filter((m) => m.category === filter);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const entry: AgentMemoryEntry = {
      id: `mem-${Date.now()}`,
      category,
      title: title.trim(),
      content: content.trim(),
      status,
      author: 'Authorized User',
      createdAt: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    };
    onUpdateProject((prev) => ({
      ...prev,
      memory: [entry, ...prev.memory],
    }));
    setTitle('');
    setContent('');
    onToast('Added memory record');
  };

  const handleToggleVerified = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      memory: prev.memory.map((m) =>
        m.id === id
          ? { ...m, status: m.status === 'verified' ? 'suggestion' : 'verified' }
          : m
      ),
    }));
  };

  const handleDelete = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      memory: prev.memory.filter((m) => m.id !== id),
    }));
    onToast('Removed memory entry');
  };

  return (
    <div className="space-y-5">
      <div className="panel-obsidian rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-[#18f0ea]" />
            Isolated Project Memory &amp; Knowledge
          </h2>
          <p className="text-[13px] text-slate-400 mt-0.5">
            Scoped strictly to <strong>{project.title}</strong>. Clearly separates verified facts from AI suggestions and never stores raw secrets.
          </p>
        </div>
        <span className="text-[12px] font-mono-tabular text-slate-400">
          {project.memory.length} records
        </span>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2 text-[12px]">
        {(['All', ...CATEGORIES] as const).map((cat) => {
          const active = filter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#18f0ea]/12 border-[#18f0ea]/45 text-[#9afffc]'
                  : 'bg-white/[0.03] border-white/[0.07] text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Add Memory Form */}
      <form onSubmit={handleAdd} className="panel-obsidian rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-2.5">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as AgentMemoryCategory)}
          className="md:col-span-3 h-9 px-2.5 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-[12.5px] text-slate-200 focus:outline-none"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Memory title"
          className="md:col-span-3 h-9 px-3 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-[12.5px] text-white placeholder:text-slate-600 focus:outline-none"
        />
        <input
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Fact, decision rationale, or source URL (no secrets)..."
          className="md:col-span-4 h-9 px-3 rounded-lg bg-[#0b0f17] border border-white/[0.08] text-[12.5px] text-white placeholder:text-slate-600 focus:outline-none"
        />
        <div className="md:col-span-2 flex gap-1.5">
          <button
            type="button"
            onClick={() => setStatus((s) => (s === 'verified' ? 'suggestion' : 'verified'))}
            className={`px-2 rounded-lg border text-[11px] font-mono-tabular cursor-pointer ${
              status === 'verified'
                ? 'border-[#34d399]/40 text-[#6ee7b7] bg-[#34d399]/10'
                : 'border-[#8576f5]/40 text-[#d0c9ff] bg-[#8576f5]/10'
            }`}
            title="Toggle Verified vs Suggestion"
          >
            {status === 'verified' ? 'VER' : 'SUG'}
          </button>
          <button
            type="submit"
            className="flex-1 h-9 rounded-lg bg-[#18f0ea] text-[#052325] text-[12.5px] font-semibold hover:bg-[#52fff9] inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Save
          </button>
        </div>
      </form>

      {/* Memory Entries */}
      {visibleEntries.length === 0 ? (
        <div className="panel-obsidian rounded-2xl p-8 text-center text-[13px] text-slate-400">
          No memory entries match this category.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleEntries.map((entry) => (
            <article
              key={entry.id}
              className="panel-obsidian rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono-tabular text-slate-400 uppercase tracking-wider">
                      {entry.category}
                    </div>
                    <h3 className="text-[14px] font-semibold text-white mt-0.5">
                      {entry.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleVerified(entry.id)}
                    className={`text-[11px] font-mono-tabular px-2 py-0.5 rounded border cursor-pointer shrink-0 ${
                      entry.status === 'verified'
                        ? 'border-[#34d399]/35 bg-[#34d399]/10 text-[#6ee7b7]'
                        : 'border-[#8576f5]/35 bg-[#8576f5]/10 text-[#d0c9ff]'
                    }`}
                  >
                    {entry.status === 'verified' ? 'Verified' : 'Suggestion'}
                  </button>
                </div>
                <p className="text-[13px] text-slate-300 leading-relaxed">
                  {entry.content}
                </p>
              </div>

              <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11.5px] text-slate-500 font-mono-tabular">
                <span>
                  {entry.author} · {entry.createdAt}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(entry.id)}
                  className="text-slate-500 hover:text-[#ff7c52] cursor-pointer"
                  title="Delete memory record"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
