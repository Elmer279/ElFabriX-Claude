export type NavView =
  | 'dashboard'
  | 'create-agent'
  | 'agents'
  | 'create-project'
  | 'create-store'
  | 'stores'
  | 'drive'
  | 'docs'
  | 'sheets'
  | 'gmail'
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

export type ClaudeSubagentId =
  | 'office-director'
  | 'office-researcher'
  | 'office-architect'
  | 'office-builder'
  | 'office-assessor'
  | 'office-publisher';

export interface ClaudeSubagentSpec {
  id: ClaudeSubagentId;
  fileName: string;
  name: string;
  roleTitle: string;
  soul: string;
  jobDescription: string;
  model: 'opus' | 'sonnet';
  effort?: 'high' | 'medium';
  tools: string[];
  skill: string;
  command?: string;
  memory: string;
  mcp: string;
  plugins: string;
  integrations: string;
  cli: string;
  connectors: string;
  api: string;
  permissions: string;
  output: string;
  successMeasure: string;
  never: string;
  firstAssignment: string;
  stageNumber: number;
  accentColor: string;
}

export interface ProjectAttachment {
  id: string;
  name: string;
  sizeLabel: string;
  mimeType: string;
  excerpt: string;
  path?: string;
}

export interface InputRevision {
  id: string;
  version: number;
  createdAt: string;
  note: string;
  originalText: string;
  enhancedText: string;
  accepted: boolean;
  source: 'user' | 'ai-enhanced' | 'restored';
}

export interface EnhancedInputAnalysis {
  summary: string;
  enhancedText: string;
  ambiguities: string[];
  missingDependencies: string[];
  conflicts: string[];
  risks: string[];
  aiRecommendations: string[];
  generatedAt: string;
}

export type RequirementLifecycleStatus =
  | 'Proposed'
  | 'Pending'
  | 'Implemented'
  | 'Tested'
  | 'Verified';

export interface AcceptanceCriterion {
  id: string; // e.g. AC1..AC8
  category: string;
  statement: string;
  verificationMethod: string;
  status: 'pending' | 'passed' | 'failed';
  evidence: string;
  updatedBy: string;
}

export interface IntegrationRecommendation {
  id: string;
  officialName: string;
  category: string;
  description: string;
  purpose: string;
  recommendedUse: string;
  agentAssignment: string;
  technicalRequirements: string;
  compatibility: 'Verified' | 'Unverified';
  pricing: 'Free' | 'Freemium' | 'Paid';
  priority: 'Essential' | 'Recommended' | 'Optional';
  securityConsiderations: string;
  configuration: string;
  availability: 'Available' | 'Needs Setup' | 'Connected';
  enabled: boolean;
  officialUrl?: string;
}

export type AgenticLoopStepName =
  | 'Analyze'
  | 'Plan'
  | 'Execute'
  | 'Observe'
  | 'Evaluate'
  | 'Correct'
  | 'Validate'
  | 'Report';

export interface AgenticLoopStep {
  step: AgenticLoopStepName;
  detail: string;
}

export interface WorkflowStageState {
  stageNumber: number; // 1..9
  title: string;
  owner: string; // 'main-agent' | ClaudeSubagentId | 'human'
  ownerLabel: string;
  description: string;
  expectedOutput: string;
  status: 'locked' | 'ready' | 'running' | 'completed' | 'blocked' | 'approved';
  artifactFilename?: string;
  artifactContent?: string;
  summary?: string;
  trace: AgenticLoopStep[];
  completedAt?: string;
}

export type AgentMemoryCategory =
  | 'Project'
  | 'Decision & Approval'
  | 'Research'
  | 'Development'
  | 'Assessment'
  | 'Handover';

export interface AgentMemoryEntry {
  id: string;
  category: AgentMemoryCategory;
  title: string;
  content: string;
  status: 'verified' | 'suggestion';
  author: string;
  createdAt: string;
}

export interface DefectRecord {
  id: string;
  severity: 'High' | 'Medium' | 'Low';
  title: string;
  detail: string;
  status: 'open' | 'fixed' | 'accepted-risk';
  detectedBy: string;
}

export interface InitialProjectDescription {
  title: string;
  background: string;
  executiveSummary: string;
  generalObjectives: string[];
  specificObjectives: string[];
  scope: string;
  functionalRequirements: string[];
  technicalRequirements: string[];
  expectedOutputs: string[];
  risks: string[];
  lifecycleNote: string;
  updatedAt: string;
}

export interface FinalProjectDescription {
  finalTitle: string;
  completedDescription: string;
  originalRequirementsSummary: string;
  implementedFeatures: { label: string; status: RequirementLifecycleStatus }[];
  integratedTools: string[];
  agentContributions: { agent: string; contribution: string }[];
  finalArchitecture: string;
  testSummary: string;
  deliverables: string[];
  unresolvedIssues: string[];
  recommendations: string[];
  releaseStatus: 'Pending Approval' | 'Approved for Release' | 'Released';
  completionStatus: string;
  generatedAt: string;
}

export interface HumanApprovalRecord {
  approved: boolean;
  approvedBy?: string;
  approvedAt?: string;
  notes?: string;
  releaseScope?: string;
}

export interface AgenticProject {
  id: string;
  isReference?: boolean;
  title: string;
  createdAt: string;
  updatedAt: string;
  originalInput: string;
  enhancedInput: string;
  inputAccepted: boolean;
  acceptedAt?: string;
  inputAnalysis: EnhancedInputAnalysis | null;
  attachments: ProjectAttachment[];
  revisions: InputRevision[];
  initialDescription: InitialProjectDescription | null;
  finalDescription: FinalProjectDescription | null;
  criteria: AcceptanceCriterion[];
  integrations: IntegrationRecommendation[];
  stages: WorkflowStageState[];
  memory: AgentMemoryEntry[];
  defects: DefectRecord[];
  verdict: {
    status: 'Pending' | 'PASS' | 'PASS WITH WARNINGS' | 'FAIL';
    summary: string;
    evaluatedAt?: string;
  };
  humanApproval: HumanApprovalRecord;
}

export type ProjectDashboardTab =
  | 'input'
  | 'overview'
  | 'integrations'
  | 'agents'
  | 'pipeline'
  | 'qa'
  | 'memory'
  | 'final';
