import { useState, useRef, useEffect } from 'react';
import {
  Activity,
  Bot,
  ChevronsUpDown,
  Database,
  FileCode2,
  FileSpreadsheet,
  GitFork,
  Globe,
  HardDrive,
  HelpCircle,
  LayoutDashboard,
  Mail,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { NavView, WorkspaceOption } from '../types';

interface SidebarProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  workspaces: WorkspaceOption[];
  selectedWorkspace: WorkspaceOption;
  onSelectWorkspace: (ws: WorkspaceOption) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  label: string;
  items: { id: NavView; label: string; icon: typeof LayoutDashboard }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'General',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Agents',
    items: [
      { id: 'create-agent', label: 'Create an agent', icon: Plus },
      { id: 'agents', label: 'My agents', icon: Bot },
      {
        id: 'create-project',
        label: 'Create a Project (Multi-Agent Approach)',
        icon: GitFork,
      },
    ],
  },
  {
    label: 'Stores',
    items: [
      { id: 'create-store', label: 'Create a vector store', icon: Plus },
      { id: 'stores', label: 'My stores', icon: Database },
      { id: 'drive', label: 'Google Drive', icon: HardDrive },
      { id: 'docs', label: 'Google Docs', icon: FileCode2 },
      { id: 'sheets', label: 'Google Sheets', icon: FileSpreadsheet },
      { id: 'gmail', label: 'Gmail', icon: Mail },
    ],
  },
  {
    label: 'Community',
    items: [{ id: 'marketplace', label: 'Marketplace', icon: Globe }],
  },
];

const FOOTER_ITEMS: { id: NavView; label: string; icon: typeof HelpCircle }[] = [
  { id: 'documentation', label: 'Documentation', icon: FileCode2 },
  { id: 'support', label: 'Support', icon: HelpCircle },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeView,
  onNavigate,
  workspaces,
  selectedWorkspace,
  onSelectWorkspace,
  isOpenMobile,
  onCloseMobile,
}: SidebarProps) {
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [wsOpen, setWsOpen] = useState(false);
  const wsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (wsRef.current && !wsRef.current.contains(event.target as Node)) {
        setWsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const normalizedQuery = sidebarQuery.trim().toLowerCase();

  const filteredGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        !normalizedQuery || item.label.toLowerCase().includes(normalizedQuery)
    ),
  })).filter((group) => group.items.length > 0);

  const filteredFooter = FOOTER_ITEMS.filter(
    (item) =>
      !normalizedQuery || item.label.toLowerCase().includes(normalizedQuery)
  );

  const handleSelect = (view: NavView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <aside className="flex flex-col h-full w-[252px] rounded-[20px] bg-[#13161d]/95 border border-white/[0.06] text-slate-300 select-none overflow-hidden">
      {/* Top Brand + Workspace Switcher */}
      <div className="p-3.5 pb-2.5">
        <div className="flex items-center justify-between px-1.5 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-md bg-gradient-to-br from-[#ff7c52] to-[#18f0ea] flex items-center justify-center shrink-0">
              <Activity className="w-3.5 h-3.5 text-[#090d12]" strokeWidth={2.6} />
            </span>
            <span className="font-display font-semibold text-[15px] tracking-tight text-white truncate">
              ElFabriX - Claude
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative" ref={wsRef}>
          <button
            type="button"
            onClick={() => setWsOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#181c25] border border-white/[0.08] hover:border-white/[0.15] transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]/60"
            aria-expanded={wsOpen}
            aria-haspopup="listbox"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 tracking-wide">
                Workspace · {selectedWorkspace.plan}
              </div>
              <div className="text-[14px] font-medium text-white truncate mt-0.5">
                {selectedWorkspace.name}
              </div>
            </div>
            <ChevronsUpDown className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {wsOpen && (
            <div
              role="listbox"
              className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-xl bg-[#181b24] border border-white/10 p-1.5 shadow-2xl"
            >
              {workspaces.map((ws) => {
                const isSelected = ws.id === selectedWorkspace.id;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelectWorkspace(ws);
                      setWsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-[13px] transition-colors ${
                      isSelected
                        ? 'bg-[#18f0ea]/12 text-white'
                        : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{ws.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono-tabular">
                        {ws.region} · {ws.plan}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar Search */}
        <div className="relative mt-3.5">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={sidebarQuery}
            onChange={(e) => setSidebarQuery(e.target.value)}
            placeholder="Search menu..."
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#1b1f29] border border-white/[0.04] text-[13px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-[#18f0ea]/45 transition-colors"
            aria-label="Filter navigation"
          />
        </div>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3.5 py-2 space-y-5" aria-label="Main navigation">
        {filteredGroups.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-500 tracking-wide">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`relative w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13.5px] transition-colors text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]/50 ${
                      isActive
                        ? 'text-white font-medium bg-gradient-to-r from-[#18f0ea]/[0.16] via-[#18f0ea]/[0.06] to-transparent'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                    }`}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[#18f0ea] shadow-[0_0_10px_#18f0ea]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#18f0ea]' : 'text-slate-400'
                      }`}
                    />
                    <span className="leading-snug">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {filteredGroups.length === 0 && filteredFooter.length === 0 && (
          <p className="px-3 py-4 text-[13px] text-slate-500">
            No matching views for "{sidebarQuery}".
          </p>
        )}
      </nav>

      {/* Bottom Utility Links */}
      <div className="p-3.5 pt-2.5 border-t border-white/[0.05] space-y-0.5">
        {filteredFooter.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`relative w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13.5px] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]/50 ${
                isActive
                  ? 'text-white font-medium bg-gradient-to-r from-[#18f0ea]/[0.15] via-[#18f0ea]/[0.05] to-transparent'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
              }`}
            >
              {isActive && (
                <span
                  className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[#18f0ea]"
                  aria-hidden="true"
                />
              )}
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#18f0ea]' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block shrink-0 h-[calc(100vh-24px)] sticky top-3">
        {sidebarContent}
      </div>

      {/* Mobile drawer overlay */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 p-3 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
