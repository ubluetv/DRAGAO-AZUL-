import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ENV_VAR_REGEX = /^[A-Z][A-Z0-9_]{2,48}$/;

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '[::1]' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

function validateProviderUrl(rawUrl: string, protocol: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (protocol === 'ollama') {
      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      ) {
        return parsed;
      }
      return null;
    }
    if (parsed.protocol !== 'https:') return null;
    if (isPrivateOrBlockedHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface IncomingFile {
  path: string;
  language: string;
  content: string;
}

interface IncomingMemory {
  projectGoal?: string;
  stack?: string[];
  conventions?: string[];
  decisions?: string[];
  recentChanges?: string[];
}

interface FilePatch {
  filePath: string;
  action: 'update' | 'create';
  summary: string;
  content: string;
}

interface AgentStepLog {
  agentId: string;
  agentName: string;
  roleTitle: string;
  summary: string;
}

interface NetworkInput {
  id: string;
  name: string;
  protocol: 'google-gemini' | 'openai-compatible' | 'anthropic' | 'ollama';
  baseUrl: string;
  envVarName: string;
  enabled: boolean;
  models: Array<{ id: string }>;
}

function formatMemoryContext(memory?: IncomingMemory): string {
  if (!memory) return 'Sem memória prévia acumulada.';
  const parts: string[] = [];
  if (memory.projectGoal) parts.push(`Objetivo principal: ${memory.projectGoal}`);
  if (memory.stack?.length) parts.push(`Stack identificada: ${memory.stack.join(', ')}`);
  if (memory.conventions?.length) parts.push(`Convenções: ${memory.conventions.join(' | ')}`);
  if (memory.decisions?.length) parts.push(`Decisões arquiteturais: ${memory.decisions.join(' | ')}`);
  if (memory.recentChanges?.length) parts.push(`Avanços recentes: ${memory.recentChanges.slice(-5).join(' | ')}`);
  return parts.length > 0 ? parts.join('\n') : 'Projeto recém-iniciado.';
}

function formatFilesContext(files: IncomingFile[], activeFilePath: string): string {
  return (
    files
      .slice(0, 10)
      .map(
        (f) =>
          `### Arquivo: ${f.path} (${f.language})${f.path === activeFilePath ? ' [ATIVO]' : ''}\n\`\`\`\n${f.content.slice(0, 12000)}\n\`\`\``,
      )
      .join('\n\n') || '(Nenhum arquivo aberto no workspace)'
  );
}

async function callGeminiStructured<T>(
  model: string,
  systemInstruction: string,
  contents: string,
  responseSchema: Record<string, unknown>,
  thinkingLevel: ThinkingLevel = ThinkingLevel.MEDIUM,
): Promise<T> {
  const safeModel =
    model === 'gemini-4-hydrogen' || model === 'gemini-3.5-flash-lite'
      ? model
      : 'gemini-4-hydrogen';

  const config: Record<string, unknown> = {
    systemInstruction,
    responseMimeType: 'application/json',
    responseSchema,
  };
  if (safeModel === 'gemini-4-hydrogen') {
    config.thinkingConfig = { thinkingLevel };
  }

  const response = await ai.models.generateContent({
    model: safeModel,
    contents,
    config,
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw) as T;
}

async function callExternalProviderText(
  provider: NetworkInput,
  model: string,
  systemInstruction: string,
  messages: IncomingMessage[],
): Promise<string> {
  const envVarName = provider.envVarName.trim();
  if (envVarName !== 'NONE' && !ENV_VAR_REGEX.test(envVarName)) {
    throw new Error('Nome de variável de ambiente inválido.');
  }
  const secretValue = envVarName === 'NONE' ? '' : process.env[envVarName];
  if (envVarName !== 'NONE' && (!secretValue || secretValue.trim().length === 0)) {
    throw new Error(`Variável ${envVarName} não configurada em Settings > Secrets.`);
  }

  const validatedUrl = validateProviderUrl(provider.baseUrl, provider.protocol);
  if (!validatedUrl) {
    throw new Error('URL do provedor inválida ou bloqueada pela política de segurança.');
  }

  const cleanBase = validatedUrl.toString().replace(/\/+$/, '');
  if (provider.protocol === 'anthropic') {
    const upstream = await fetch(`${cleanBase}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': secretValue || '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 3000,
        system: systemInstruction,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      }),
      signal: AbortSignal.timeout(30000),
    });
    const data = (await upstream.json()) as {
      content?: Array<{ text?: string }>;
      error?: { message?: string };
    };
    if (!upstream.ok) {
      throw new Error(data.error?.message || `HTTP ${upstream.status}`);
    }
    return data.content?.[0]?.text || '';
  }

  const endpoint = cleanBase.endsWith('/v1')
    ? `${cleanBase}/chat/completions`
    : `${cleanBase}/v1/chat/completions`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (secretValue) {
    headers.Authorization = `Bearer ${secretValue}`;
  }

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemInstruction },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    }),
    signal: AbortSignal.timeout(30000),
  });
  const data = (await upstream.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!upstream.ok) {
    throw new Error(data.error?.message || `HTTP ${upstream.status}`);
  }
  return data.choices?.[0]?.message?.content || '';
}

async function probeSingleNetwork(net: NetworkInput) {
  const envConfigured =
    net.protocol === 'ollama' ||
    Boolean(
      ENV_VAR_REGEX.test(net.envVarName) &&
        process.env[net.envVarName] &&
        !process.env[net.envVarName]!.startsWith('MY_'),
    );

  const validatedUrl = validateProviderUrl(net.baseUrl, net.protocol);
  if (!validatedUrl) {
    return {
      id: net.id,
      name: net.name,
      protocol: net.protocol,
      reachable: false,
      envConfigured,
      latencyMs: 0,
      score: 0,
      statusLabel: 'URL bloqueada pela política de segurança',
      recommendedModel: net.models?.[0]?.id || '',
    };
  }

  const cleanBase = validatedUrl.toString().replace(/\/+$/, '');
  const start = performance.now();
  let reachable = false;
  let statusCode = 0;

  try {
    let probeUrl = cleanBase;
    const headers: Record<string, string> = {};
    if (net.protocol === 'google-gemini') {
      probeUrl = `${cleanBase}/v1beta/models`;
      if (process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.startsWith('MY_')) {
        headers['x-goog-api-key'] = process.env.GEMINI_API_KEY;
      }
    } else if (net.protocol === 'ollama') {
      probeUrl = cleanBase.replace(/\/v1$/, '') + '/api/tags';
    } else if (net.protocol === 'anthropic') {
      probeUrl = `${cleanBase}/v1/models`;
      if (envConfigured && process.env[net.envVarName]) {
        headers['x-api-key'] = process.env[net.envVarName]!;
        headers['anthropic-version'] = '2023-06-01';
      }
    } else {
      probeUrl = cleanBase.endsWith('/v1') ? `${cleanBase}/models` : `${cleanBase}/v1/models`;
      if (envConfigured && process.env[net.envVarName]) {
        headers.Authorization = `Bearer ${process.env[net.envVarName]}`;
      }
    }

    const resp = await fetch(probeUrl, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(3500),
    });
    statusCode = resp.status;
    // If host responds with HTTP (< 500), network path is reachable
    reachable = resp.status < 500;
  } catch {
    reachable = false;
  }

  const latencyMs = Math.max(1, Math.round(performance.now() - start));

  let score = 0;
  let statusLabel = 'Offline';

  if (net.protocol === 'ollama') {
    if (reachable) {
      score = Math.max(60, 95 - Math.floor(latencyMs / 30));
      statusLabel = 'Nó local ativo';
    } else {
      score = 0;
      statusLabel = 'Instância local offline';
    }
  } else if (envConfigured && reachable) {
    score = Math.max(65, 100 - Math.floor(latencyMs / 35));
    statusLabel = statusCode >= 400 ? `Conectado (HTTP ${statusCode})` : 'Operacional';
  } else if (reachable) {
    score = 22;
    statusLabel = `Rede acessível · Falta ${net.envVarName}`;
  } else if (envConfigured) {
    score = 15;
    statusLabel = 'Secret ativo · Rede inacessível';
  } else {
    score = 0;
    statusLabel = `Inativa · Falta ${net.envVarName}`;
  }

  return {
    id: net.id,
    name: net.name,
    protocol: net.protocol,
    reachable,
    envConfigured,
    latencyMs: reachable ? latencyMs : 0,
    score,
    statusLabel,
    recommendedModel: net.models?.[0]?.id || '',
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1.5mb' }));

  app.get('/api/providers/status', (req, res) => {
    const rawVars = typeof req.query.vars === 'string' ? req.query.vars : 'GEMINI_API_KEY';
    const names = rawVars
      .split(',')
      .map((s) => s.trim())
      .filter((s) => ENV_VAR_REGEX.test(s))
      .slice(0, 20);

    const configured: Record<string, boolean> = {};
    for (const name of names) {
      const val = process.env[name];
      configured[name] = Boolean(val && val.trim().length > 0 && !val.startsWith('MY_'));
    }
    res.json({ configured });
  });

  app.post('/api/radar/scan', async (req, res) => {
    const body = req.body as { networks?: NetworkInput[] };
    const networks = Array.isArray(body.networks) ? body.networks.filter((n) => n.enabled).slice(0, 15) : [];

    if (networks.length === 0) {
      res.json({
        scannedAt: new Date().toISOString(),
        bestNetworkId: null,
        results: [],
      });
      return;
    }

    const results = await Promise.all(networks.map(probeSingleNetwork));
    const sorted = [...results].sort((a, b) => b.score - a.score);
    const best = sorted.find((r) => r.score >= 50) ?? sorted[0] ?? null;

    res.json({
      scannedAt: new Date().toISOString(),
      bestNetworkId: best?.id || null,
      results,
    });
  });

  app.post('/api/agent/orchestrate', async (req, res) => {
    const body = req.body as {
      provider?: NetworkInput;
      fallbackProviders?: NetworkInput[];
      model?: string;
      agentId?: string;
      agentName?: string;
      teamMode?: boolean;
      mode?: 'build' | 'plan';
      messages?: IncomingMessage[];
      files?: IncomingFile[];
      activeFilePath?: string;
      projectMemory?: IncomingMemory;
      allowCreateFiles?: boolean;
      autoRadarFailover?: boolean;
    };

    const mode: 'build' | 'plan' = body.mode === 'plan' ? 'plan' : 'build';
    const teamMode = Boolean(body.teamMode);
    const allowCreateFiles = body.allowCreateFiles !== false;
    const autoRadarFailover = body.autoRadarFailover !== false;
    const messages = Array.isArray(body.messages) ? body.messages.slice(-14) : [];
    const files = Array.isArray(body.files) ? body.files.slice(0, 10) : [];
    const activeFilePath = typeof body.activeFilePath === 'string' ? body.activeFilePath : '';
    const memoryText = formatMemoryContext(body.projectMemory);
    const filesText = formatFilesContext(files, activeFilePath);

    if (messages.length === 0) {
      res.status(400).json({ error: 'EMPTY_MESSAGES', message: 'Envie uma instrução para o agente.' });
      return;
    }

    const primaryProvider = body.provider;
    const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : 'gemini-4-hydrogen';
    const conversationText = messages
      .map((m) => `${m.role === 'user' ? 'Programador' : 'DRAGÃO AZUL'}: ${m.content}`)
      .join('\n\n');

    const runGeminiOrchestration = async (geminiModel: string) => {
      if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.startsWith('MY_')) {
        throw new Error('A chave GEMINI_API_KEY não está configurada em Settings > Secrets.');
      }

      if (teamMode) {
        // STAGE 1: Blue Architect (Design) + Blue Core (Multi-file Implementation)
        const stage1Schema = {
          type: Type.OBJECT,
          properties: {
            architectPlan: {
              type: Type.STRING,
              description: 'Plano arquitetural objetivo elaborado pelo Blue Architect.',
            },
            coreSummary: {
              type: Type.STRING,
              description: 'Resumo técnico da implementação feita pelo Blue Core.',
            },
            patches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  filePath: { type: Type.STRING },
                  action: { type: Type.STRING, description: 'update ou create' },
                  summary: { type: Type.STRING },
                  content: { type: Type.STRING },
                },
              },
            },
          },
        };

        const stage1Sys = `Você coordena os dois primeiros agentes profundos da casa DRAGÃO AZUL - BLUE:
1. Blue Architect: analisa arquitetura, dependências e contratos do projeto.
2. Blue Core: implementa código robusto de produção em múltiplos arquivos se necessário.
Modo atual: ${mode.toUpperCase()}. ${mode === 'plan' ? 'Não gere patches (patches deve ser array vazio).' : allowCreateFiles ? 'Você pode atualizar arquivos existentes (action="update") ou criar novos arquivos úteis (action="create").' : 'Atualize apenas arquivos já existentes (action="update").'}

Memória Evolutiva do Projeto:
${memoryText}

Arquivos do Workspace:
${filesText}`;

        const stage1 = await callGeminiStructured<{
          architectPlan?: string;
          coreSummary?: string;
          patches?: FilePatch[];
        }>(
          geminiModel,
          stage1Sys,
          conversationText,
          stage1Schema,
          ThinkingLevel.HIGH,
        );

        // STAGE 2: Blue Shield (Security & Edge-Case Audit) + Blue Forge (Tests & Evolving Memory)
        const stage2Schema = {
          type: Type.OBJECT,
          properties: {
            shieldAudit: {
              type: Type.STRING,
              description: 'Revisão de segurança, validações e edge cases do Blue Shield.',
            },
            forgeReport: {
              type: Type.STRING,
              description: 'Verificação de qualidade, testes e próximos passos do Blue Forge.',
            },
            finalReply: {
              type: Type.STRING,
              description: 'Resposta consolidada clara em Português para o programador.',
            },
            refinedPatches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  filePath: { type: Type.STRING },
                  action: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  content: { type: Type.STRING },
                },
              },
            },
            learnedInsights: {
              type: Type.OBJECT,
              properties: {
                projectGoal: { type: Type.STRING },
                newStack: { type: Type.ARRAY, items: { type: Type.STRING } },
                newConventions: { type: Type.ARRAY, items: { type: Type.STRING } },
                newDecisions: { type: Type.ARRAY, items: { type: Type.STRING } },
                milestoneSummary: { type: Type.STRING },
              },
            },
          },
        };

        const stage2Sys = `Você coordena os agentes revisores profundos da casa DRAGÃO AZUL - BLUE:
3. Blue Shield: audita os patches propostos pelo Blue Core contra falhas de lógica, segurança e edge cases, corrigindo o código se necessário.
4. Blue Forge: garante testes/qualidade (podendo incluir arquivo de teste se útil e permitido no modo BUILD), consolida a resposta final e extrai aprendizados para a Memória Evolutiva do Projeto.

Modo: ${mode.toUpperCase()}. ${mode === 'plan' ? 'Mantenha refinedPatches vazio [].' : 'Retorne em refinedPatches os arquivos finais já revisados e endurecidos (com conteúdo completo).'}
Responda sempre em Português (Brasil).`;

        const stage2Input = `Pedido original:
${conversationText}

Plano do Blue Architect:
${stage1.architectPlan || ''}

Implementação inicial do Blue Core (${stage1.coreSummary || ''}):
${JSON.stringify(stage1.patches || [])}`;

        const stage2 = await callGeminiStructured<{
          shieldAudit?: string;
          forgeReport?: string;
          finalReply?: string;
          refinedPatches?: FilePatch[];
          learnedInsights?: {
            projectGoal?: string;
            newStack?: string[];
            newConventions?: string[];
            newDecisions?: string[];
            milestoneSummary?: string;
          };
        }>(
          geminiModel,
          stage2Sys,
          stage2Input,
          stage2Schema,
          ThinkingLevel.MEDIUM,
        );

        const rawPatches =
          mode === 'plan'
            ? []
            : (stage2.refinedPatches?.length ? stage2.refinedPatches : stage1.patches) || [];

        const validPatches: FilePatch[] = rawPatches
          .filter((p) => p && typeof p.filePath === 'string' && typeof p.content === 'string' && p.content.length > 0)
          .map((p) => ({
            filePath: p.filePath.trim(),
            action: p.action === 'create' && allowCreateFiles ? 'create' : 'update',
            summary: p.summary || 'Atualização colaborativa DRAGÃO AZUL',
            content: p.content,
          }));

        const agentSteps: AgentStepLog[] = [
          {
            agentId: 'blue-architect',
            agentName: 'Blue Architect',
            roleTitle: 'Arquitetura & Contrato',
            summary: stage1.architectPlan || 'Estrutura avaliada.',
          },
          {
            agentId: 'blue-core',
            agentName: 'Blue Core',
            roleTitle: 'Implementação Multi-Arquivo',
            summary: stage1.coreSummary || 'Código implementado.',
          },
          {
            agentId: 'blue-shield',
            agentName: 'Blue Shield',
            roleTitle: 'Auditoria & Hardening',
            summary: stage2.shieldAudit || 'Validações e segurança verificadas.',
          },
          {
            agentId: 'blue-forge',
            agentName: 'Blue Forge',
            roleTitle: 'Testes & Consolidação',
            summary: stage2.forgeReport || 'Verificação concluída.',
          },
        ];

        return {
          reply: stage2.finalReply || stage1.coreSummary || 'Equipe DRAGÃO AZUL concluiu a tarefa.',
          patches: validPatches,
          agentSteps,
          learnedInsights: stage2.learnedInsights || null,
          modelUsed: geminiModel,
        };
      }

      // Single Agent Deep Execution
      const singleSchema = {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING },
          patches: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                filePath: { type: Type.STRING },
                action: { type: Type.STRING },
                summary: { type: Type.STRING },
                content: { type: Type.STRING },
              },
            },
          },
          learnedInsights: {
            type: Type.OBJECT,
            properties: {
              projectGoal: { type: Type.STRING },
              newStack: { type: Type.ARRAY, items: { type: Type.STRING } },
              newConventions: { type: Type.ARRAY, items: { type: Type.STRING } },
              newDecisions: { type: Type.ARRAY, items: { type: Type.STRING } },
              milestoneSummary: { type: Type.STRING },
            },
          },
        },
      };

      const agentName = body.agentName || 'Blue Core';
      const singleSys = `Você é o agente profundo "${agentName}" da plataforma DRAGÃO AZUL - BLUE.
Responda em Português (Brasil), com precisão de engenharia sênior.
Modo: ${mode.toUpperCase()}. ${mode === 'plan' ? 'Não gere patches (retorne patches: []).' : allowCreateFiles ? 'Para alterar ou criar arquivos, inclua os objetos completos em patches (action="update" ou "create").' : 'Inclua apenas atualizações em arquivos existentes (action="update").'}

Memória Evolutiva do Projeto:
${memoryText}

Arquivos do Workspace:
${filesText}`;

      const singleRes = await callGeminiStructured<{
        reply?: string;
        patches?: FilePatch[];
        learnedInsights?: {
          projectGoal?: string;
          newStack?: string[];
          newConventions?: string[];
          newDecisions?: string[];
          milestoneSummary?: string;
        };
      }>(geminiModel, singleSys, conversationText, singleSchema, ThinkingLevel.MEDIUM);

      const validPatches: FilePatch[] =
        mode === 'plan'
          ? []
          : (singleRes.patches || [])
              .filter((p) => p && typeof p.filePath === 'string' && typeof p.content === 'string' && p.content.length > 0)
              .map((p) => ({
                filePath: p.filePath.trim(),
                action: p.action === 'create' && allowCreateFiles ? 'create' : 'update',
                summary: p.summary || `Patch por ${agentName}`,
                content: p.content,
              }));

      return {
        reply: singleRes.reply || '',
        patches: validPatches,
        agentSteps: [
          {
            agentId: body.agentId || 'blue-core',
            agentName,
            roleTitle: 'Execução Profunda',
            summary: `Análise concluída no modo ${mode}.`,
          },
        ],
        learnedInsights: singleRes.learnedInsights || null,
        modelUsed: geminiModel,
      };
    };

    try {
      if (!primaryProvider || primaryProvider.protocol === 'google-gemini') {
        const result = await runGeminiOrchestration(model);
        res.json({
          ...result,
          routedProviderName: primaryProvider?.name || 'Google Gemini',
          failoverUsed: false,
        });
        return;
      }

      // External provider attempt
      const sysPrompt = `Você é o agente "${body.agentName || 'Blue Core'}" da plataforma DRAGÃO AZUL - BLUE.
Responda em Português (Brasil) no modo ${mode.toUpperCase()}.
Memória do Projeto:\n${memoryText}\n\nArquivos:\n${filesText}\n\nSe propor código em modo BUILD, retorne JSON válido com { "reply": "...", "patches": [{ "filePath": "...", "action": "update", "summary": "...", "content": "..." }] } ou markdown claro.`;

      try {
        const rawText = await callExternalProviderText(primaryProvider, model, sysPrompt, messages);
        let reply = rawText;
        let patches: FilePatch[] = [];
        try {
          const parsed = JSON.parse(rawText) as { reply?: string; patches?: FilePatch[] };
          if (typeof parsed.reply === 'string') {
            reply = parsed.reply;
            if (mode === 'build' && Array.isArray(parsed.patches)) {
              patches = parsed.patches.filter((p) => p?.filePath && p?.content);
            }
          }
        } catch {
          // Plain text response from external provider
        }

        res.json({
          reply,
          patches,
          agentSteps: [
            {
              agentId: body.agentId || 'external',
              agentName: body.agentName || 'Agente Externo',
              roleTitle: primaryProvider.name,
              summary: `Executado via ${primaryProvider.name}`,
            },
          ],
          learnedInsights: null,
          modelUsed: model,
          routedProviderName: primaryProvider.name,
          failoverUsed: false,
        });
        return;
      } catch (primaryErr) {
        // Automatic Radar Failover to Google Gemini if permitted and key exists
        if (
          autoRadarFailover &&
          process.env.GEMINI_API_KEY &&
          !process.env.GEMINI_API_KEY.startsWith('MY_')
        ) {
          const result = await runGeminiOrchestration('gemini-4-hydrogen');
          res.json({
            ...result,
            routedProviderName: 'Google Gemini (Failover Radar)',
            failoverUsed: true,
            failoverReason:
              primaryErr instanceof Error ? primaryErr.message : 'Rede principal indisponível.',
          });
          return;
        }
        throw primaryErr;
      }
    } catch (err) {
      res.status(502).json({
        error: 'ORCHESTRATION_ERROR',
        message: err instanceof Error ? err.message : 'Falha na execução do agente.',
      });
    }
  });

  // Legacy single-chat endpoint preserved for compatibility
  app.post('/api/agent/chat', async (req, res) => {
    const body = req.body as {
      model?: string;
      agentRole?: string;
      mode?: 'build' | 'plan';
      messages?: IncomingMessage[];
      files?: IncomingFile[];
      activeFilePath?: string;
    };
    try {
      if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.startsWith('MY_')) {
        res.status(503).json({
          error: 'PROVIDER_KEY_MISSING',
          message: 'A chave GEMINI_API_KEY não está configurada em Settings > Secrets.',
        });
        return;
      }
      const filesText = formatFilesContext(body.files || [], body.activeFilePath || '');
      const conversationText = (body.messages || [])
        .map((m) => `${m.role === 'user' ? 'Programador' : 'Agente'}: ${m.content}`)
        .join('\n\n');
      const r = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: conversationText,
        config: {
          systemInstruction: `Você é ${body.agentRole || 'Blue Core'} do DRAGÃO AZUL - BLUE.\n${filesText}`,
        },
      });
      res.json({ reply: r.text || '', modelUsed: 'gemini-4-hydrogen' });
    } catch (err) {
      res.status(502).json({
        error: 'UPSTREAM_ERROR',
        message: err instanceof Error ? err.message : 'Erro no servidor.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DRAGÃO AZUL - BLUE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
