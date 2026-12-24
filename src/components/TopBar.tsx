import { useState, useRef, useEffect } from 'react';
import {
  Bell,
  ChevronRight,
  Menu,
  MessageSquare,
  Search,
} from 'lucide-react';
import { ClaudeAgent, NavView, NotificationItem } from '../types';

interface TopBarProps {
  activeView: NavView;
  agents: ClaudeAgent[];
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onNavigate: (view: NavView) => void;
  onInspectAgent: (agent: ClaudeAgent) => void;
  onOpenMobileMenu: () => void;
  onOpenBriefingFocus: () => void;
}

const VIEW_BREADCRUMBS: Record<NavView, [string, string]> = {
  dashboard: ['Dashboard', 'Overview'],
  billing: ['General', 'Billing'],
  'create-agent': ['Agents', 'Create an agent'],
  agents: ['Agents', 'My agents'],
  'create-store': ['Stores', 'Create a vector store'],
  stores: ['Stores', 'My stores'],
  drive: ['Stores', 'Google Drive'],
  marketplace: ['Community', 'Marketplace'],
  documentation: ['Resources', 'Documentation'],
  support: ['Resources', 'Support'],
  settings: ['Workspace', 'Settings'],
};

export function TopBar({
  activeView,
  agents,
  notifications,
  onMarkAllRead,
  onNavigate,
  onInspectAgent,
  onOpenMobileMenu,
  onOpenBriefingFocus,
}: TopBarProps) {
  const [command, setCommand] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const [crumbParent, crumbChild] = VIEW_BREADCRUMBS[activeView];

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
        inputRef.current?.blur();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const q = command.trim().toLowerCase();
  const matchedAgents = q
    ? agents.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.model.toLowerCase().includes(q) ||
          a.role.toLowerCase().includes(q)
      )
    : agents.slice(0, 4);

  const quickActionItems: { label: string; view: NavView }[] = [
    { label: 'Create a Claude agent', view: 'create-agent' },
    { label: 'Open vector stores', view: 'stores' },
    { label: 'Open Google Drive', view: 'drive' },
    { label: 'View billing & token usage', view: 'billing' },
    { label: 'Browse agent marketplace', view: 'marketplace' },
  ];
  const quickActions = quickActionItems.filter(
    (item) => !q || item.label.toLowerCase().includes(q)
  );

  return (
    <header className="flex items-center justify-between gap-4 sm:gap-6 h-[58px] px-1 shrink-0">
      {/* Left: Mobile toggle + Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 text-[13.5px] whitespace-nowrap">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            {crumbParent}
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
          <span className="text-slate-100 font-medium">{crumbChild}</span>
        </div>
      </div>

      {/* Center: Command Search Input */}
      <div ref={searchWrapRef} className="relative hidden md:block flex-1 max-w-[380px]">
        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={command}
          onFocus={() => setSearchFocused(true)}
          onChange={(e) => setCommand(e.target.value)}
          placeholder="Type anything to search agents..."
          className="w-full h-9 pl-9 pr-12 rounded-lg bg-[#14171f]/90 border border-white/[0.06] text-[13px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-[#18f0ea]/45 transition-colors"
          aria-label="Global agent search"
        />
        <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono-tabular text-slate-500 bg-white/[0.04] px-1.5 py-0.5 rounded border border-white/[0.06]">
          ⌘K
        </kbd>

        {searchFocused && (
          <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 rounded-xl bg-[#151822] border border-white/10 p-2 shadow-2xl">
            <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500">
              Claude agents
            </div>
            <div className="space-y-0.5">
              {matchedAgents.length > 0 ? (
                matchedAgents.map((agent) => (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => {
                      onInspectAgent(agent);
                      setSearchFocused(false);
                      setCommand('');
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left hover:bg-white/[0.06] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] text-slate-100 font-medium truncate">
                        {agent.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {agent.model} · {agent.role}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono-tabular text-[#18f0ea] shrink-0 ml-2">
                      {agent.successRate}%
                    </span>
                  </button>
                ))
              ) : (
                <div className="px-2.5 py-2 text-[12px] text-slate-500">
                  No agents match "{command}".
                </div>
              )}
            </div>

            {quickActions.length > 0 && (
              <div className="mt-2 pt-2 border-t border-white/[0.06]">
                <div className="px-2.5 py-1 text-[11px] font-medium text-slate-500">
                  Quick actions
                </div>
                {quickActions.map((qa) => (
                  <button
                    key={qa.view}
                    type="button"
                    onClick={() => {
                      onNavigate(qa.view);
                      setSearchFocused(false);
                      setCommand('');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[12.5px] text-slate-300 hover:bg-white/[0.06] hover:text-white transition-colors"
                  >
                    {qa.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Alerts, Briefing, Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]/50"
            aria-label="Notifications"
            aria-expanded={notifOpen}
          >
            <Bell className="w-[17px] h-[17px]" />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#ff7c52]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[300px] sm:w-[320px] rounded-xl bg-[#151822] border border-white/10 shadow-2xl p-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                <span className="text-[13px] font-medium text-white">
                  Alerts ({unreadCount})
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-[12px] text-[#18f0ea] hover:text-[#66fff9] transition-colors"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="mt-2 space-y-2 max-h-[260px] overflow-y-auto">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-2.5 rounded-lg border ${
                      n.read
                        ? 'bg-transparent border-white/[0.04] opacity-70'
                        : 'bg-white/[0.03] border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-medium text-slate-100 truncate">
                        {n.title}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-slate-500 shrink-0">
                        {n.time}
                      </span>
                    </div>
                    <p className="text-[12px] text-slate-400 mt-1 leading-snug">
                      {n.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenBriefingFocus}
          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]/50 cursor-pointer"
          aria-label="Open Gemini Advisor"
          title="Open Gemini Advisor"
        >
          <MessageSquare className="w-[17px] h-[17px]" />
        </button>

        <div className="h-5 w-px bg-white/[0.08] mx-0.5 hidden sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="flex items-center gap-2.5 pl-1 pr-1.5 py-1 rounded-lg hover:bg-white/[0.04] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]/50"
          aria-label="Open profile settings"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-200 via-slate-500 to-slate-800 border border-white/15 flex items-center justify-center text-[11px] font-display font-semibold text-[#080b0f] shrink-0">
            BM
          </div>
          <div className="hidden sm:block text-left leading-tight">
            <div className="text-[11px] text-slate-500">Admin</div>
            <div className="text-[13px] font-medium text-slate-100 whitespace-nowrap">
              Bakar M.
            </div>
          </div>
        </button>
      </div>
    </header>
  );
}
