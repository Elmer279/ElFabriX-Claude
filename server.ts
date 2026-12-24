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

  // 4. Main Agent: Intelligent Input Editing, Standardization & Initial Project Description
  app.post('/api/gemini/enhance-input', async (req: Request, res: Response) => {
    try {
      const { title = '', originalInput = '', attachmentsSummary = '' } = req.body ?? {};
      const cleaned = String(originalInput).trim();
      if (!cleaned) {
        res.status(400).json({ error: 'Please enter original project requirements first.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction:
          'You are the Main Agent inside ElFabriX - Claude. Your task is to edit, organize, and standardize the user\'s raw project input into an implementation-ready technical specification WITHOUT silently altering user intent or asserting unverified facts. Explicitly label any additions as AI recommendations. Also generate AC1-AC8 acceptance criteria and an initial project description. Keep prose crisp and realistic.',
        input: `Project Title: ${String(title || 'Untitled Project').slice(0, 120)}\n\nOriginal User Input (authoritative):\n${cleaned.slice(0, 6000)}\n\nAttachments:\n${String(attachmentsSummary || 'None').slice(0, 1500)}`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string', description: 'One concise sentence summarizing edits made.' },
              enhancedText: { type: 'string', description: 'Well-structured, standardized project specification preserving original intent, with AI recommendations clearly labeled.' },
              ambiguities: { type: 'array', items: { type: 'string' } },
              missingDependencies: { type: 'array', items: { type: 'string' } },
              conflicts: { type: 'array', items: { type: 'string' } },
              risks: { type: 'array', items: { type: 'string' } },
              aiRecommendations: { type: 'array', items: { type: 'string' } },
              criteria: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    category: { type: 'string' },
                    statement: { type: 'string' },
                    verificationMethod: { type: 'string' },
                  },
                  required: ['id', 'category', 'statement', 'verificationMethod'],
                },
                description: '8 testable acceptance criteria labeled AC1 through AC8.',
              },
              initialDescription: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  background: { type: 'string' },
                  executiveSummary: { type: 'string' },
                  generalObjectives: { type: 'array', items: { type: 'string' } },
                  specificObjectives: { type: 'array', items: { type: 'string' } },
                  scope: { type: 'string' },
                  functionalRequirements: { type: 'array', items: { type: 'string' } },
                  technicalRequirements: { type: 'array', items: { type: 'string' } },
                  expectedOutputs: { type: 'array', items: { type: 'string' } },
                  risks: { type: 'array', items: { type: 'string' } },
                  lifecycleNote: { type: 'string' },
                },
                required: [
                  'title',
                  'background',
                  'executiveSummary',
                  'generalObjectives',
                  'specificObjectives',
                  'scope',
                  'functionalRequirements',
                  'technicalRequirements',
                  'expectedOutputs',
                  'risks',
                  'lifecycleNote',
                ],
              },
            },
            required: [
              'summary',
              'enhancedText',
              'ambiguities',
              'missingDependencies',
              'conflicts',
              'risks',
              'aiRecommendations',
              'criteria',
              'initialDescription',
            ],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Gemini returned an empty enhancement payload.' });
        return;
      }

      res.json({ result: JSON.parse(rawJson), model: MODEL });
    } catch (err) {
      const payload = getErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // 5. Optional Integration Recommendations
  app.post('/api/gemini/recommend-integrations', async (req: Request, res: Response) => {
    try {
      const { title = '', enhancedInput = '' } = req.body ?? {};
      const cleaned = String(enhancedInput).trim();
      if (!cleaned) {
        res.status(400).json({ error: 'Provide project requirements before requesting integration suggestions.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction:
          'You are the Main Agent recommending ONLY relevant optional integrations (APIs, MCP servers, plugins, databases, testing, monitoring, communications, deployment) for a Claude Code 6-subagent project (office-director, office-researcher, office-architect, office-builder, office-assessor, office-publisher). Prioritize free and open-source options. Mark compatibility strictly as "Verified" only for well-known official standards, otherwise "Unverified". Return 5 to 6 concise, practical integrations.',
        input: `Project: ${String(title).slice(0, 120)}\n\nAccepted Requirements:\n${cleaned.slice(0, 5000)}`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              integrations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    officialName: { type: 'string' },
                    category: { type: 'string' },
                    description: { type: 'string' },
                    purpose: { type: 'string' },
                    recommendedUse: { type: 'string' },
                    agentAssignment: { type: 'string' },
                    technicalRequirements: { type: 'string' },
                    compatibility: { type: 'string', enum: ['Verified', 'Unverified'] },
                    pricing: { type: 'string', enum: ['Free', 'Freemium', 'Paid'] },
                    priority: { type: 'string', enum: ['Essential', 'Recommended', 'Optional'] },
                    securityConsiderations: { type: 'string' },
                    configuration: { type: 'string' },
                    availability: { type: 'string', enum: ['Available', 'Needs Setup'] },
                  },
                  required: [
                    'officialName',
                    'category',
                    'description',
                    'purpose',
                    'recommendedUse',
                    'agentAssignment',
                    'technicalRequirements',
                    'compatibility',
                    'pricing',
                    'priority',
                    'securityConsiderations',
                    'configuration',
                    'availability',
                  ],
                },
              },
            },
            required: ['integrations'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Gemini returned an empty integrations payload.' });
        return;
      }

      res.json({ ...(JSON.parse(rawJson) as { integrations: unknown[] }), model: MODEL });
    } catch (err) {
      const payload = getErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // 6. Execute Specialist Workflow Stage (Stages 2–7)
  app.post('/api/gemini/run-stage', async (req: Request, res: Response) => {
    try {
      const {
        stageNumber,
        projectTitle = '',
        enhancedInput = '',
        subagent,
        criteria = [],
        enabledIntegrations = [],
        priorArtifacts = [],
      } = req.body ?? {};

      if (!subagent || !stageNumber || !enhancedInput) {
        res.status(400).json({ error: 'Missing stage configuration or accepted requirements.' });
        return;
      }

      const priorText = Array.isArray(priorArtifacts)
        ? priorArtifacts
            .map(
              (a: { filename?: string; summary?: string; content?: string }) =>
                `### ${a.filename ?? 'artifact'}\n${String(a.summary || a.content || '').slice(0, 1400)}`
            )
            .join('\n\n')
        : '';

      const criteriaText = Array.isArray(criteria)
        ? criteria
            .map((c: { id?: string; category?: string; statement?: string; status?: string }) => `- ${c.id} [${c.category}] (${c.status}): ${c.statement}`)
            .join('\n')
        : '';

      const isAssessor = subagent.id === 'office-assessor';

      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `You are acting strictly as the Claude Code specialist subagent "${subagent.name}" (${subagent.id}).
Soul: ${subagent.soul}
Role: ${subagent.jobDescription}
Permissions: ${subagent.permissions}
Strict Restriction (NEVER): ${subagent.never}
Expected Output: ${subagent.output}

Produce genuine, structured, implementation-grade output respecting your permissions and never fabricating live external test runs—clearly mark simulated/planned checks vs verified facts. Include an 8-step agentic loop trace (Analyze, Plan, Execute, Observe, Evaluate, Correct, Validate, Report).${
          isAssessor
            ? ' As Assessor, also provide honest status updates for AC1-AC8 (passed/failed/pending with concrete evidence notes) and realistic edge-case defects found or mitigated, plus an overall verdict (PASS, PASS WITH WARNINGS, or FAIL).'
            : ''
        }`,
        input: `Project: ${String(projectTitle).slice(0, 120)}
Stage: ${stageNumber}

Accepted Enhanced Requirements:
${String(enhancedInput).slice(0, 4500)}

Acceptance Criteria:
${criteriaText.slice(0, 2000)}

Enabled Integrations:
${Array.isArray(enabledIntegrations) ? enabledIntegrations.join(', ') : 'None'}

Prior Stage Artifacts:
${priorText || 'None yet.'}`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              artifactFilename: { type: 'string' },
              summary: { type: 'string', description: '2 concise sentences summarizing stage output.' },
              artifactContent: { type: 'string', description: 'Structured markdown artifact ready to save into workspace/ (clean, concise, concrete, no fluff).' },
              trace: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    step: {
                      type: 'string',
                      enum: ['Analyze', 'Plan', 'Execute', 'Observe', 'Evaluate', 'Correct', 'Validate', 'Report'],
                    },
                    detail: { type: 'string' },
                  },
                  required: ['step', 'detail'],
                },
                description: 'All 8 steps of the agentic execution loop.',
              },
              memoryTitle: { type: 'string' },
              memoryContent: { type: 'string' },
              acUpdates: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    status: { type: 'string', enum: ['passed', 'failed', 'pending'] },
                    evidence: { type: 'string' },
                  },
                  required: ['id', 'status', 'evidence'],
                },
                description: 'Optional AC status updates (populated primarily by office-assessor in Stage 6).',
              },
              defects: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    severity: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                    title: { type: 'string' },
                    detail: { type: 'string' },
                    status: { type: 'string', enum: ['open', 'fixed', 'accepted-risk'] },
                  },
                  required: ['severity', 'title', 'detail', 'status'],
                },
                description: 'Optional defects detected (primarily Stage 6 Assessor).',
              },
              verdictStatus: {
                type: 'string',
                enum: ['Pending', 'PASS', 'PASS WITH WARNINGS', 'FAIL'],
              },
              verdictSummary: { type: 'string' },
            },
            required: ['artifactFilename', 'summary', 'artifactContent', 'trace', 'memoryTitle', 'memoryContent'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Gemini returned an empty stage artifact.' });
        return;
      }

      res.json({ output: JSON.parse(rawJson), model: MODEL });
    } catch (err) {
      const payload = getErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // 7. Consolidated Final Project Description (strictly from verified artifacts)
  app.post('/api/gemini/final-overview', async (req: Request, res: Response) => {
    try {
      const { project } = req.body ?? {};
      if (!project || typeof project !== 'object') {
        res.status(400).json({ error: 'Missing project payload.' });
        return;
      }

      const stageSummary = Array.isArray(project.stages)
        ? project.stages
            .map(
              (s: { stageNumber: number; title: string; ownerLabel: string; status: string; artifactFilename?: string; summary?: string }) =>
                `- Stage ${s.stageNumber} (${s.ownerLabel}) [${s.status}]: ${s.title}${s.artifactFilename ? ` -> ${s.artifactFilename}` : ''} ${s.summary ? `| ${s.summary}` : ''}`
            )
            .join('\n')
        : '';

      const acSummary = Array.isArray(project.criteria)
        ? project.criteria
            .map((c: { id: string; category: string; status: string; evidence?: string }) => `- ${c.id} (${c.category}): ${c.status}${c.evidence ? ` — ${c.evidence}` : ''}`)
            .join('\n')
        : '';

      const defectSummary = Array.isArray(project.defects) && project.defects.length > 0
        ? project.defects.map((d: { severity: string; title: string; status: string }) => `- [${d.severity}/${d.status}] ${d.title}`).join('\n')
        : 'None recorded.';

      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction:
          'You are the Main Agent compiling the Final Project Description strictly from the project artifacts provided. Do NOT claim unexecuted stages or pending ACs as verified—explicitly label every feature with one of: "Proposed", "Pending", "Implemented", "Tested", or "Verified". Keep every section grounded and honest.',
        input: `Project: ${project.title}
Original Input: ${String(project.originalInput ?? '').slice(0, 1500)}
Accepted Input: ${project.inputAccepted ? 'YES' : 'NO'}
Human Approval: ${project.humanApproval?.approved ? `APPROVED by ${project.humanApproval.approvedBy}` : 'PENDING'}
Verdict: ${project.verdict?.status ?? 'Pending'} — ${project.verdict?.summary ?? ''}

Enabled Integrations: ${(project.integrations ?? []).filter((i: { enabled?: boolean }) => i.enabled).map((i: { officialName?: string }) => i.officialName).join(', ') || 'None'}

Stages:
${stageSummary}

Acceptance Criteria:
${acSummary}

Defects:
${defectSummary}`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              finalTitle: { type: 'string' },
              completedDescription: { type: 'string' },
              originalRequirementsSummary: { type: 'string' },
              implementedFeatures: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    status: {
                      type: 'string',
                      enum: ['Proposed', 'Pending', 'Implemented', 'Tested', 'Verified'],
                    },
                  },
                  required: ['label', 'status'],
                },
              },
              integratedTools: { type: 'array', items: { type: 'string' } },
              agentContributions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    agent: { type: 'string' },
                    contribution: { type: 'string' },
                  },
                  required: ['agent', 'contribution'],
                },
              },
              finalArchitecture: { type: 'string' },
              testSummary: { type: 'string' },
              deliverables: { type: 'array', items: { type: 'string' } },
              unresolvedIssues: { type: 'array', items: { type: 'string' } },
              recommendations: { type: 'array', items: { type: 'string' } },
              releaseStatus: {
                type: 'string',
                enum: ['Pending Approval', 'Approved for Release', 'Released'],
              },
              completionStatus: { type: 'string' },
            },
            required: [
              'finalTitle',
              'completedDescription',
              'originalRequirementsSummary',
              'implementedFeatures',
              'integratedTools',
              'agentContributions',
              'finalArchitecture',
              'testSummary',
              'deliverables',
              'unresolvedIssues',
              'recommendations',
              'releaseStatus',
              'completionStatus',
            ],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Gemini returned an empty final overview payload.' });
        return;
      }

      res.json({ overview: JSON.parse(rawJson), model: MODEL });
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
