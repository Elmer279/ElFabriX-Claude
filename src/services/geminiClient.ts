import {
  AcceptanceCriterion,
  AgenticLoopStep,
  AgenticProject,
  ClaudeAgent,
  ClaudeSubagentSpec,
  DefectRecord,
  FinalProjectDescription,
  InitialProjectDescription,
  IntegrationRecommendation,
} from '../types';

export interface GeminiAgentAudit {
  summary: string;
  riskLevel: 'Low' | 'Moderate' | 'Elevated';
  suggestions: string[];
  improvedPrompt: string;
}

export interface GeminiChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface EnhanceInputApiResult {
  summary: string;
  enhancedText: string;
  ambiguities: string[];
  missingDependencies: string[];
  conflicts: string[];
  risks: string[];
  aiRecommendations: string[];
  criteria: Array<{
    id: string;
    category: string;
    statement: string;
    verificationMethod: string;
  }>;
  initialDescription: Omit<InitialProjectDescription, 'updatedAt'>;
}

export interface RunStageApiResult {
  artifactFilename: string;
  summary: string;
  artifactContent: string;
  trace: AgenticLoopStep[];
  memoryTitle: string;
  memoryContent: string;
  acUpdates?: Array<{
    id: string;
    status: 'passed' | 'failed' | 'pending';
    evidence: string;
  }>;
  defects?: Array<Omit<DefectRecord, 'id' | 'detectedBy'>>;
  verdictStatus?: 'Pending' | 'PASS' | 'PASS WITH WARNINGS' | 'FAIL';
  verdictSummary?: string;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function generateGeminiBriefing(payload: {
  workspaceName: string;
  activeAgentsCount: number;
  avgSuccessRate: number;
  totalTokensK: number;
  topAgentName: string;
  topErrorAgentName: string;
  agents: ClaudeAgent[];
}): Promise<{ briefing: string; model: string }> {
  return postJson('/api/gemini/briefing', payload);
}

export async function analyzeAgentWithGemini(
  agent: ClaudeAgent
): Promise<{ analysis: GeminiAgentAudit; model: string }> {
  return postJson('/api/gemini/analyze-agent', { agent });
}

export async function sendGeminiAdvisorMessage(payload: {
  messages: GeminiChatMessage[];
  workspaceContext: string;
}): Promise<{ reply: string; model: string }> {
  return postJson('/api/gemini/chat', payload);
}

export async function enhanceProjectInput(payload: {
  title: string;
  originalInput: string;
  attachmentsSummary: string;
}): Promise<{ result: EnhanceInputApiResult; model: string }> {
  return postJson('/api/gemini/enhance-input', payload);
}

export async function recommendProjectIntegrations(payload: {
  title: string;
  enhancedInput: string;
}): Promise<{
  integrations: Array<Omit<IntegrationRecommendation, 'id' | 'enabled'>>;
  model: string;
}> {
  return postJson('/api/gemini/recommend-integrations', payload);
}

export async function runWorkflowStage(payload: {
  stageNumber: number;
  projectTitle: string;
  enhancedInput: string;
  subagent: ClaudeSubagentSpec;
  criteria: AcceptanceCriterion[];
  enabledIntegrations: string[];
  priorArtifacts: Array<{ filename?: string; summary?: string; content?: string }>;
}): Promise<{ output: RunStageApiResult; model: string }> {
  return postJson('/api/gemini/run-stage', payload);
}

export async function generateFinalProjectOverview(
  project: AgenticProject
): Promise<{ overview: Omit<FinalProjectDescription, 'generatedAt'>; model: string }> {
  return postJson('/api/gemini/final-overview', { project });
}
