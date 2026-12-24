import { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  DUAL_RATES_BY_RANGE,
  INITIAL_AGENTS,
  INITIAL_MEMBERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SETTINGS,
  INITIAL_STORES,
  PERFORMANCE_BY_RANGE,
  WORKSPACES,
} from './data/seedData';
import {
  AgenticProject,
  ClaudeAgent,
  DashboardSettings,
  MarketplaceTemplate,
  NavView,
  NotificationItem,
  TeamMember,
  TimeRange,
  VectorStore,
  WorkspaceOption,
} from './types';
import {
  createBlankAgenticProject,
  createInquiryDeskReferenceProject,
} from './data/claudeAgentSpecs';
import {
  clearCachedAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './services/googleAuth';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AgentBriefingCard } from './components/AgentBriefingCard';
import { SuccessErrorChart } from './components/SuccessErrorChart';
import { InviteMembersCard } from './components/InviteMembersCard';
import { OverallPerformanceChart } from './components/OverallPerformanceChart';
import { AgentActivityTable } from './components/AgentActivityTable';
import { AgentInspectorDrawer } from './components/AgentInspectorDrawer';
import { InviteMemberModal } from './components/InviteMemberModal';
import { GeminiAdvisorDrawer } from './components/GeminiAdvisorDrawer';
import { GoogleDriveView } from './components/GoogleDriveView';
import { GoogleDocsView } from './components/GoogleDocsView';
import { GoogleSheetsView } from './components/GoogleSheetsView';
import { GmailView } from './components/GmailView';
import { CreateProjectView } from './components/CreateProjectView';
import {
  CreateAgentView,
  CreateStoreView,
  DocumentationView,
  MarketplaceView,
  MyAgentsView,
  SettingsView,
  SupportView,
  VectorStoresView,
} from './components/SecondaryViews';

const STORAGE_KEY = 'elfabrix_claude_state_v1';

interface PersistedState {
  agents: ClaudeAgent[];
  stores: VectorStore[];
  agenticProjects: AgenticProject[];
  members: TeamMember[];
  settings: DashboardSettings;
  workspaceId: string;
}

function loadPersistedState(): PersistedState {
  const defaultProjects = [createInquiryDeskReferenceProject()];
  if (typeof window === 'undefined') {
    return {
      agents: INITIAL_AGENTS,
      stores: INITIAL_STORES,
      agenticProjects: defaultProjects,
      members: INITIAL_MEMBERS,
      settings: INITIAL_SETTINGS,
      workspaceId: WORKSPACES[0].id,
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) throw new Error('empty');
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      agents: Array.isArray(parsed.agents) ? parsed.agents : INITIAL_AGENTS,
      stores: Array.isArray(parsed.stores) ? parsed.stores : INITIAL_STORES,
      agenticProjects:
        Array.isArray(parsed.agenticProjects) && parsed.agenticProjects.length > 0
          ? parsed.agenticProjects
          : defaultProjects,
      members: Array.isArray(parsed.members) ? parsed.members : INITIAL_MEMBERS,
      settings: parsed.settings ? { ...INITIAL_SETTINGS, ...parsed.settings } : INITIAL_SETTINGS,
      workspaceId: parsed.workspaceId ?? WORKSPACES[0].id,
    };
  } catch {
    return {
      agents: INITIAL_AGENTS,
      stores: INITIAL_STORES,
      agenticProjects: defaultProjects,
      members: INITIAL_MEMBERS,
      settings: INITIAL_SETTINGS,
      workspaceId: WORKSPACES[0].id,
    };
  }
}

export default function App() {
  const initial = useMemo(() => loadPersistedState(), []);

  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [range, setRange] = useState<TimeRange>('Y');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [agents, setAgents] = useState<ClaudeAgent[]>(initial.agents);
  const [stores, setStores] = useState<VectorStore[]>(initial.stores);
  const [agenticProjects, setAgenticProjects] = useState<AgenticProject[]>(
    initial.agenticProjects
  );
  const [members, setMembers] = useState<TeamMember[]>(initial.members);
  const [settings, setSettings] = useState<DashboardSettings>(initial.settings);
  const [workspaceId, setWorkspaceId] = useState<string>(initial.workspaceId);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  const [inspectedAgentId, setInspectedAgentId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [attachedDriveDoc, setAttachedDriveDoc] = useState<{
    title: string;
    content: string;
  } | null>(null);
  const [briefingFocusCount, setBriefingFocusCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Google Drive Auth state (OAuth token strictly in memory)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [isSigningInDrive, setIsSigningInDrive] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setDriveUser(signedInUser);
        setDriveToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setDriveUser(null);
        setDriveToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async () => {
    setIsSigningInDrive(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setDriveUser(result.user);
        setDriveToken(result.accessToken);
        setNeedsAuth(false);
        showToast('Connected to Google Drive');
      }
    } catch (err) {
      console.error('Google sign-in error:', err);
      setAuthNotice(
        'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsSigningInDrive(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logoutGoogle();
    setDriveUser(null);
    setDriveToken(null);
    setNeedsAuth(true);
    showToast('Disconnected Google Drive');
  };

  const handleDriveAuthExpired = () => {
    clearCachedAccessToken();
    setDriveToken(null);
    setNeedsAuth(true);
    setAuthNotice('Your Google Drive session expired. Please sign in again.');
  };

  const selectedWorkspace: WorkspaceOption =
    WORKSPACES.find((w) => w.id === workspaceId) ?? WORKSPACES[0];

  const inspectedAgent = agents.find((a) => a.id === inspectedAgentId) ?? null;

  useEffect(() => {
    try {
      const payload: PersistedState = {
        agents,
        stores,
        agenticProjects,
        members,
        settings,
        workspaceId,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [agents, stores, agenticProjects, members, settings, workspaceId]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  // Derived metrics for briefing card
  const activeAgents = agents.filter((a) => a.status === 'active');
  const avgSuccessRate = agents.length
    ? Math.round(agents.reduce((s, a) => s + a.successRate, 0) / agents.length)
    : 0;
  const totalTokensK = agents.reduce((s, a) => s + a.tokensUsedK, 0);
  const topAgent = [...agents].sort((a, b) => b.successRate - a.successRate)[0];
  const topErrorAgent = [...agents].sort((a, b) => b.errorRate - a.errorRate)[0];

  const perfData = PERFORMANCE_BY_RANGE[range];
  const dualRateData = DUAL_RATES_BY_RANGE[range];

  // Handlers
  const handleToggleAgentStatus = (id: string) => {
    setAgents((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, status: a.status === 'active' ? 'paused' : 'active' }
          : a
      )
    );
  };

  const handleDeleteAgent = (id: string) => {
    const target = agents.find((a) => a.id === id);
    setAgents((prev) => prev.filter((a) => a.id !== id));
    if (inspectedAgentId === id) setInspectedAgentId(null);
    if (target) showToast(`Removed ${target.name}`);
  };

  const handleUpdatePrompt = (agentId: string, prompt: string) => {
    setAgents((prev) =>
      prev.map((a) => (a.id === agentId ? { ...a, systemPrompt: prompt } : a))
    );
    showToast('System prompt updated');
  };

  const handleCreateAgent = (
    draft: Omit<ClaudeAgent, 'id' | 'traces' | 'lastActive'>
  ) => {
    const created: ClaudeAgent = {
      ...draft,
      id: `ag-${Date.now()}`,
      lastActive: 'Just now',
      traces: [],
    };
    setAgents((prev) => [created, ...prev]);
    setActiveView('dashboard');
    showToast(`Launched ${created.name}`);
  };

  const handleDeployTemplate = (tpl: MarketplaceTemplate) => {
    const created: ClaudeAgent = {
      id: `ag-${Date.now()}`,
      name: tpl.name,
      role: tpl.category,
      model: tpl.model,
      errorRate: 100 - tpl.avgSuccess,
      successRate: tpl.avgSuccess,
      tools: tpl.tools,
      extraTools: tpl.extraTools,
      tokensUsedK: 0,
      monthlyCostUsd: 0,
      avgLatencyMs: tpl.model.includes('Haiku') ? 280 : tpl.model.includes('Opus') ? 890 : 520,
      totalRuns: 0,
      status: 'active',
      systemPrompt: tpl.systemPrompt,
      temperature: 0.2,
      maxTokens: 4096,
      lastActive: 'Just now',
      traces: [],
    };
    setAgents((prev) => [created, ...prev]);
    showToast(`Deployed ${tpl.name} to ${selectedWorkspace.name}`);
  };

  const handleCreateStore = (
    draft: Omit<VectorStore, 'id' | 'updatedAt' | 'retrievalMetric'>
  ) => {
    const created: VectorStore = {
      ...draft,
      id: `vs-${Date.now()}`,
      updatedAt: 'Just now',
      retrievalMetric: 'Indexing',
    };
    setStores((prev) => [created, ...prev]);
    setActiveView('stores');
    showToast(`Created store ${created.name}`);
  };

  const handleDeleteStore = (id: string) => {
    const target = stores.find((s) => s.id === id);
    setStores((prev) => prev.filter((s) => s.id !== id));
    if (target) showToast(`Deleted ${target.name}`);
  };

  const handleInviteMember = (
    draft: Omit<TeamMember, 'id' | 'ringX' | 'ringY' | 'size'>
  ) => {
    const newMember: TeamMember = {
      ...draft,
      id: `tm-${Date.now()}`,
      ringX: 25 + Math.floor(Math.random() * 52),
      ringY: 28 + Math.floor(Math.random() * 34),
      size: 34,
    };
    setMembers((prev) => [newMember, ...prev]);
    showToast(`Invitation sent to ${draft.name}`);
  };

  const handleCreateProject = (title: string, originalInput: string): string => {
    const created = createBlankAgenticProject(title, originalInput);
    setAgenticProjects((prev) => [created, ...prev]);
    showToast(`Created project "${created.title}"`);
    return created.id;
  };

  const handleUpdateProject = (
    projectId: string,
    updater: (prev: AgenticProject) => AgenticProject
  ) => {
    setAgenticProjects((prev) =>
      prev.map((p) => (p.id === projectId ? updater(p) : p))
    );
  };

  const handleDeleteProject = (id: string) => {
    const target = agenticProjects.find((p) => p.id === id);
    setAgenticProjects((prev) => prev.filter((p) => p.id !== id));
    if (target) showToast(`Removed project "${target.title}"`);
  };

  const handleLoadReferenceProject = () => {
    const ref = createInquiryDeskReferenceProject();
    setAgenticProjects((prev) => {
      if (prev.some((p) => p.id === ref.id)) return prev;
      return [ref, ...prev];
    });
    showToast('Inquiry Desk reference project ready');
  };

  const handleResetDemo = () => {
    setAgents(INITIAL_AGENTS);
    setStores(INITIAL_STORES);
    setAgenticProjects([createInquiryDeskReferenceProject()]);
    setMembers(INITIAL_MEMBERS);
    setSettings(INITIAL_SETTINGS);
    setWorkspaceId(WORKSPACES[0].id);
    setNotifications(INITIAL_NOTIFICATIONS);
    showToast('Sample workspace data restored');
  };

  return (
    <div className="min-h-screen w-full p-2.5 sm:p-3 flex gap-3 lg:gap-5 text-slate-100 max-w-[1600px] mx-auto">
      {/* Persistent Floating Rounded Sidebar */}
      <Sidebar
        activeView={activeView}
        onNavigate={setActiveView}
        workspaces={WORKSPACES}
        selectedWorkspace={selectedWorkspace}
        onSelectWorkspace={(ws) => {
          setWorkspaceId(ws.id);
          showToast(`Switched to ${ws.name}`);
        }}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col gap-5 pb-6 px-1 sm:px-2 lg:pr-4">
        <TopBar
          activeView={activeView}
          agents={agents}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onNavigate={setActiveView}
          onInspectAgent={(agent) => setInspectedAgentId(agent.id)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenBriefingFocus={() => {
            setAdvisorOpen(true);
            setBriefingFocusCount((c) => c);
          }}
        />

        <main className="flex-1 min-w-0">
          {activeView === 'dashboard' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 xl:gap-9 items-start">
              {/* Left Column: Claude Briefing + Dual Success/Error Chart + Orbital Invite */}
              <div className="xl:col-span-5 flex flex-col gap-7 min-w-0">
                <AgentBriefingCard
                  workspaceName={selectedWorkspace.name}
                  agents={agents}
                  activeAgentsCount={activeAgents.length}
                  avgSuccessRate={avgSuccessRate}
                  totalTokensK={totalTokensK}
                  topAgentName={topAgent?.name ?? 'Code Assistant'}
                  topErrorAgentName={topErrorAgent?.name ?? 'Trend Analyzer'}
                  voiceEnabled={settings.streamBriefingVoice}
                  focusTrigger={briefingFocusCount}
                  onQuickAction={(action) => {
                    if (action === 'advisor') {
                      setAdvisorOpen(true);
                    } else if (action === 'top-error' && topErrorAgent) {
                      setInspectedAgentId(topErrorAgent.id);
                    } else if (action === 'agents' && topAgent) {
                      setInspectedAgentId(topAgent.id);
                    } else {
                      setActiveView('create-project');
                    }
                  }}
                />

                <SuccessErrorChart columns={dualRateData} range={range} />

                <InviteMembersCard
                  members={members}
                  onOpenInvite={() => setInviteOpen(true)}
                />
              </div>

              {/* Right Column: Hero Stepped Area Chart + Agent Activity Table */}
              <div className="xl:col-span-7 flex flex-col gap-8 min-w-0">
                <OverallPerformanceChart
                  range={range}
                  onRangeChange={setRange}
                  growthPct={perfData.growthPct}
                  headlineNote={perfData.headlineNote}
                  points={perfData.points}
                />

                <AgentActivityTable
                  agents={agents}
                  onInspect={(agent) => setInspectedAgentId(agent.id)}
                  onToggleStatus={handleToggleAgentStatus}
                  onDelete={handleDeleteAgent}
                  onCreateClick={() => setActiveView('create-agent')}
                />
              </div>
            </div>
          )}

          {activeView === 'agents' && (
            <MyAgentsView
              agents={agents}
              onInspect={(a) => setInspectedAgentId(a.id)}
              onToggleStatus={handleToggleAgentStatus}
              onDelete={handleDeleteAgent}
              onCreateNew={() => setActiveView('create-agent')}
            />
          )}

          {activeView === 'create-agent' && (
            <CreateAgentView
              defaultModel={settings.defaultModel}
              onCreate={handleCreateAgent}
              onCancel={() => setActiveView('agents')}
            />
          )}

          {activeView === 'create-project' && (
            <CreateProjectView
              projects={agenticProjects}
              onCreateProject={handleCreateProject}
              onUpdateProject={handleUpdateProject}
              onDeleteProject={handleDeleteProject}
              onLoadReferenceProject={handleLoadReferenceProject}
              onToast={showToast}
            />
          )}

          {activeView === 'stores' && (
            <VectorStoresView
              stores={stores}
              onDelete={handleDeleteStore}
              onCreateNew={() => setActiveView('create-store')}
            />
          )}

          {activeView === 'create-store' && (
            <CreateStoreView
              onCreate={handleCreateStore}
              onCancel={() => setActiveView('stores')}
            />
          )}

          {activeView === 'drive' && (
            <GoogleDriveView
              user={driveUser}
              token={driveToken}
              isCheckingAuth={isCheckingAuth}
              needsAuth={needsAuth}
              isSigningIn={isSigningInDrive}
              authNotice={authNotice}
              onSignIn={() => void handleGoogleSignIn()}
              onSignOut={() => void handleGoogleSignOut()}
              onAuthExpired={handleDriveAuthExpired}
              onAnalyzeFile={(title, content) => {
                setAttachedDriveDoc({ title, content });
                setAdvisorOpen(true);
              }}
              onToast={showToast}
            />
          )}

          {activeView === 'docs' && (
            <GoogleDocsView
              user={driveUser}
              token={driveToken}
              isCheckingAuth={isCheckingAuth}
              needsAuth={needsAuth}
              isSigningIn={isSigningInDrive}
              authNotice={authNotice}
              workspaceName={selectedWorkspace.name}
              agents={agents}
              onSignIn={() => void handleGoogleSignIn()}
              onSignOut={() => void handleGoogleSignOut()}
              onAuthExpired={handleDriveAuthExpired}
              onAnalyzeDoc={(title, content) => {
                setAttachedDriveDoc({ title, content });
                setAdvisorOpen(true);
              }}
              onToast={showToast}
            />
          )}

          {activeView === 'sheets' && (
            <GoogleSheetsView
              user={driveUser}
              token={driveToken}
              isCheckingAuth={isCheckingAuth}
              needsAuth={needsAuth}
              isSigningIn={isSigningInDrive}
              authNotice={authNotice}
              workspaceName={selectedWorkspace.name}
              agents={agents}
              onSignIn={() => void handleGoogleSignIn()}
              onSignOut={() => void handleGoogleSignOut()}
              onAuthExpired={handleDriveAuthExpired}
              onAnalyzeSheet={(title, content) => {
                setAttachedDriveDoc({ title, content });
                setAdvisorOpen(true);
              }}
              onToast={showToast}
            />
          )}

          {activeView === 'gmail' && (
            <GmailView
              user={driveUser}
              token={driveToken}
              isCheckingAuth={isCheckingAuth}
              needsAuth={needsAuth}
              isSigningIn={isSigningInDrive}
              authNotice={authNotice}
              onSignIn={() => void handleGoogleSignIn()}
              onSignOut={() => void handleGoogleSignOut()}
              onAuthExpired={handleDriveAuthExpired}
              onAnalyzeEmail={(title, content) => {
                setAttachedDriveDoc({ title, content });
                setAdvisorOpen(true);
              }}
              onToast={showToast}
            />
          )}

          {activeView === 'marketplace' && (
            <MarketplaceView onDeployTemplate={handleDeployTemplate} />
          )}

          {activeView === 'documentation' && <DocumentationView />}

          {activeView === 'support' && <SupportView />}

          {activeView === 'settings' && (
            <SettingsView
              settings={settings}
              onChange={(next) => {
                setSettings(next);
                showToast('Settings saved');
              }}
              onResetDemo={handleResetDemo}
            />
          )}
        </main>
      </div>

      {/* Slide-over Agent Inspector */}
      <AgentInspectorDrawer
        agent={inspectedAgent}
        onClose={() => setInspectedAgentId(null)}
        onUpdatePrompt={handleUpdatePrompt}
        onToggleStatus={handleToggleAgentStatus}
      />

      {/* Invite Team Member Modal */}
      <InviteMemberModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onInvite={handleInviteMember}
      />

      {/* Gemini Live Workspace Advisor Drawer */}
      <GeminiAdvisorDrawer
        open={advisorOpen}
        onClose={() => setAdvisorOpen(false)}
        workspaceName={selectedWorkspace.name}
        attachedDoc={attachedDriveDoc}
        onClearAttachedDoc={() => setAttachedDriveDoc(null)}
        workspaceContext={[
          `Workspace: ${selectedWorkspace.name} (${selectedWorkspace.plan}, budget $${selectedWorkspace.monthlyBudgetUsd}/mo)`,
          `Active agents: ${activeAgents.length}/${agents.length}, avg success: ${avgSuccessRate}%, total tokens: ${totalTokensK}k`,
          `Vector stores (${stores.length}): ${stores.map((s) => `${s.name} (${s.chunks} chunks, ${s.retrievalMetric})`).join('; ')}`,
          'Agents:',
          ...agents.map(
            (a) =>
              `- ${a.name} (${a.model}, ${a.status}): ${a.successRate}% ok, ${a.errorRate}% err, ${a.avgLatencyMs}ms, ${a.tokensUsedK}k tokens, $${a.monthlyCostUsd.toFixed(2)}`
          ),
        ].join('\n')}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#161a26] border border-[#18f0ea]/35 text-[13px] text-slate-100 shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
