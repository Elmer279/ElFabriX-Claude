export type NavView =
  | 'dashboard'
  | 'billing'
  | 'create-agent'
  | 'agents'
  | 'create-store'
  | 'stores'
  | 'drive'
  | 'marketplace'
  | 'documentation'
  | 'support'
  | 'settings';

export type TimeRange = 'Y' | 'M' | 'D' | 'H';

export type ClaudeModel =
  | 'Claude Sonnet 4.5'
  | 'Claude Opus 4.1'
  | 'Claude Haiku 4.5';

export type ToolKey =
  | 'github'
  | 'terminal'
  | 'search'
  | 'database'
  | 'slack'
  | 'docs'
  | 'calendar'
  | 'shield'
  | 'code'
  | 'workflow';

export interface AgentTrace {
  id: string;
  timestamp: string;
  task: string;
  latencyMs: number;
  tokens: number;
  status: 'success' | 'error';
  toolUsed: string;
}

export interface ClaudeAgent {
  id: string;
  name: string;
  role: string;
  model: ClaudeModel;
  errorRate: number;
  successRate: number;
  tools: ToolKey[];
  extraTools: number;
  tokensUsedK: number;
  monthlyCostUsd: number;
  avgLatencyMs: number;
  totalRuns: number;
  status: 'active' | 'paused';
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  lastActive: string;
  traces: AgentTrace[];
}

export interface VectorStore {
  id: string;
  name: string;
  description: string;
  documents: number;
  chunks: number;
  dimensions: number;
  sizeMb: number;
  updatedAt: string;
  connectedAgents: string[];
  retrievalMetric: string;
}

export interface TeamMember {
  id: string;
  name: string;
  initials: string;
  role: string;
  email: string;
  accentFrom: string;
  accentTo: string;
  ringX: number; // percentage position in orbital radar
  ringY: number;
  size: number;
  opacity?: number;
}

export interface PerformancePoint {
  label: string;
  value: number; // 0..100 step height
  deltaPct: number;
  note: string;
  runs: string;
  successRate: number;
}

export interface DualRateColumn {
  label: string;
  success: number;
  error: number;
  latencyMs: number;
  calls: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  kind: 'info' | 'warning' | 'success';
  read: boolean;
}

export interface MarketplaceTemplate {
  id: string;
  name: string;
  category: string;
  model: ClaudeModel;
  description: string;
  tools: ToolKey[];
  extraTools: number;
  installs: string;
  avgSuccess: number;
  systemPrompt: string;
}

export interface WorkspaceOption {
  id: string;
  name: string;
  plan: string;
  region: string;
  monthlyBudgetUsd: number;
}

export interface DashboardSettings {
  defaultModel: ClaudeModel;
  maxConcurrentAgents: number;
  autoRetryOnTimeout: boolean;
  streamBriefingVoice: boolean;
  budgetAlertThresholdPct: number;
  retentionDays: number;
}
