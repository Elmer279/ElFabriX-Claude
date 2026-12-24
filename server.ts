import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function getErrorPayload(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; statusCode?: number; message?: string } | undefined;
  const rawMessage =
    anyErr?.message || (err instanceof Error ? err.message : 'Gemini API request failed.');
  const status = anyErr?.status || anyErr?.statusCode || 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message:
        'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('API_KEY_INVALID') || status === 400 && rawMessage.toLowerCase().includes('api key')) {
    return {
      status: 400,
      message: 'Your Gemini API key appears invalid. Please verify it in Settings > Secrets.',
    };
  }
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Access denied by the Gemini API. Please check your API key in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Wait a moment or check your billing tier in Settings > Secrets.',
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Live Executive Briefing
  app.post('/api/gemini/briefing', async (req: Request, res: Response) => {
    try {
      const {
        workspaceName = 'Alpha Team',
        activeAgentsCount = 0,
        avgSuccessRate = 0,
        totalTokensK = 0,
        topAgentName = 'Code Assistant',
        topErrorAgentName = 'Trend Analyzer',
        agents = [],
      } = req.body ?? {};

      const agentSummary = Array.isArray(agents)
        ? agents
            .slice(0, 8)
            .map(
              (a: { name?: string; model?: string; successRate?: number; errorRate?: number; tokensUsedK?: number; status?: string }) =>
                `- ${a.name ?? 'Agent'} (${a.model ?? 'Claude'}): ${a.successRate ?? 0}% ok, ${a.errorRate ?? 0}% err, ${a.tokensUsedK ?? 0}k tokens, status=${a.status ?? 'active'}`
            )
            .join('\n')
        : '';

      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction:
          'You are the executive operations narrator inside the ElFabriX - Claude dashboard. Write a single crisp, conversational 2-sentence overview briefing (under 42 words total, plain prose with no markdown, no bullets, no hashtags). Start with "Welcome back, Bakar." Highlight the most notable success or error pattern and one concrete next check.',
        input: `Workspace: ${workspaceName}\nActive agents: ${activeAgentsCount}\nAverage success rate: ${avgSuccessRate}%\nTotal tokens used: ${totalTokensK}k\nStrongest agent: ${topAgentName}\nHighest error agent: ${topErrorAgentName}\nAgents:\n${agentSummary}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: 'Gemini returned an empty briefing response.' });
        return;
      }

      res.json({ briefing: text, model: MODEL });
    } catch (err) {
      const payload = getErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // 2. Structured Agent Audit & Prompt Optimization
  app.post('/api/gemini/analyze-agent', async (req: Request, res: Response) => {
    try {
      const { agent } = req.body ?? {};
      if (!agent || typeof agent !== 'object' || !agent.name) {
        res.status(400).json({ error: 'Missing agent payload for analysis.' });
        return;
      }

      const traceLines = Array.isArray(agent.traces)
        ? agent.traces
            .slice(0, 6)
            .map(
              (t: { task?: string; status?: string; latencyMs?: number; toolUsed?: string }) =>
                `- [${t.status ?? 'unknown'}] ${t.task ?? 'task'} via ${t.toolUsed ?? 'tool'} (${t.latencyMs ?? 0}ms)`
            )
            .join('\n')
        : 'No traces recorded.';

      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction:
          'You are a senior AI agent reliability engineer reviewing a Claude agent inside ElFabriX. Analyze its success/error rate, latency, system prompt, and recent traces. Be concrete, concise, and practical.',
        input: `Agent: ${agent.name}\nRole: ${agent.role}\nModel: ${agent.model}\nSuccess Rate: ${agent.successRate}%\nError Rate: ${agent.errorRate}%\nAvg Latency: ${agent.avgLatencyMs}ms\nTokens Used: ${agent.tokensUsedK}k\nTemperature: ${agent.temperature}\nCurrent System Prompt:\n${agent.systemPrompt}\n\nRecent Traces:\n${traceLines}`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'One concise sentence diagnosing current reliability and cost posture.',
              },
              riskLevel: {
                type: 'string',
                enum: ['Low', 'Moderate', 'Elevated'],
                description: 'Overall operational risk level.',
              },
              suggestions: {
                type: 'array',
                items: { type: 'string' },
                description: 'Exactly 3 concrete engineering recommendations.',
              },
              improvedPrompt: {
                type: 'string',
                description: 'A refined, production-ready system prompt keeping the agent concise and grounded.',
              },
            },
            required: ['summary', 'riskLevel', 'suggestions', 'improvedPrompt'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Gemini returned an empty audit payload.' });
        return;
      }

      const parsed = JSON.parse(rawJson);
      res.json({ analysis: parsed, model: MODEL });
    } catch (err) {
      const payload = getErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // 3. Stateless Multi-turn Workspace Advisor Chat
  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    try {
      const { messages = [], workspaceContext = '' } = req.body ?? {};
      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Please provide at least one message.' });
        return;
      }

      const historyInput = messages.slice(-10).map((m: { role?: string; text?: string }) => {
        const text = String(m.text ?? '').slice(0, 4000);
        if (m.role === 'model') {
          return {
            type: 'model_output' as const,
            content: [{ type: 'text' as const, text }],
          };
        }
        return {
          type: 'user_input' as const,
          content: [{ type: 'text' as const, text }],
        };
      });

      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `You are Gemini, the live infrastructure advisor built into ElFabriX - Claude. Answer questions clearly and concisely using the live workspace snapshot below. Reference exact agent names, rates, and token numbers when helpful. Keep responses tight (under 140 words unless asked for detail) and avoid markdown tables.\n\nWorkspace snapshot:\n${String(workspaceContext).slice(0, 4000)}`,
        input: historyInput,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Gemini returned an empty reply.' });
        return;
      }

      res.json({ reply, model: MODEL });
    } catch (err) {
      const payload = getErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // Mount Vite middleware in dev or serve static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd || !fs.existsSync(distPath)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ElFabriX - Claude server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
