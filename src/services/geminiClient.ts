import { ClaudeAgent } from '../types';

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
