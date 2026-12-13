import express from 'express';
import { createServer as createHttpServer } from 'node:http';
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

function formatFilesContext(
  files: IncomingFile[],
  activeFilePath: string,
  compactContext = false,
): { text: string; fullChars: number; usedChars: number } {
  const active = files.slice(0, 10);
  const fullParts = active.map(
    (f) =>
      `### Arquivo: ${f.path} (${f.language})${f.path === activeFilePath ? ' [ATIVO]' : ''}\n\`\`\`\n${f.content.slice(0, 12000)}\n\`\`\``,
  );
  const fullText = fullParts.join('\n\n') || '(Nenhum arquivo aberto no workspace)';

  if (!compactContext || active.length <= 1) {
    return { text: fullText, fullChars: fullText.length, usedChars: fullText.length };
  }

  const compactParts = active.map((f) => {
    if (f.path === activeFilePath || f.content.length <= 900) {
      return `### Arquivo: ${f.path} (${f.language})${f.path === activeFilePath ? ' [ATIVO]' : ''}\n\`\`\`\n${f.content.slice(0, 12000)}\n\`\`\``;
    }
    const preview = f.content.slice(0, 650);
    return `### Arquivo resumido: ${f.path} (${f.language}, ${f.content.split('\n').length} linhas)\n\`\`\`\n${preview}\n... [contexto compactado para economia de tokens]\n\`\`\``;
  });
  const compactText = compactParts.join('\n\n');
  return {
    text: compactText,
    fullChars: fullText.length,
    usedChars: compactText.length,
  };
}

interface TokenMetricsAccumulator {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  exactFromProvider: boolean;
}

function parseModelJson<T>(raw: string): T | null {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callGeminiStructured<T extends Record<string, unknown>>(
  model: string,
  systemInstruction: string,
  contents: string,
  responseSchema: Record<string, unknown>,
  thinkingLevel: ThinkingLevel = ThinkingLevel.LOW,
): Promise<{ data: T; usage: TokenMetricsAccumulator }> {
  const safeModel =
    model === 'gemini-4-hydrogen' || model === 'gemini-3.5-flash-lite'
      ? model
      : 'gemini-4-hydrogen';

  const boundedSystem = `${systemInstruction}\n\nREGRAS DE FORMATO: Responda com JSON válido, objetivo e sem repetições excessivas. Inclua em patches apenas os arquivos realmente modificados ou criados.`;

  const runOnce = async (targetModel: string, level: ThinkingLevel, extraHint = '') => {
    const config: Record<string, unknown> = {
      systemInstruction: extraHint ? `${boundedSystem}\n${extraHint}` : boundedSystem,
      responseMimeType: 'application/json',
      responseSchema,
    };
    if (targetModel === 'gemini-4-hydrogen') {
      config.thinkingConfig = { thinkingLevel: level };
    }

    const timeoutMs = targetModel === 'gemini-4-hydrogen' ? 35000 : 25000;
    const response = await Promise.race([
      ai.models.generateContent({
        model: targetModel,
        contents,
        config,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`TIMEOUT_${targetModel}`)), timeoutMs),
      ),
    ]);

    const raw = (response.text ?? '{}').trim();
    const meta = response.usageMetadata;
    const promptTokens =
      meta?.promptTokenCount ?? Math.ceil((boundedSystem.length + contents.length) / 4);
    const outputTokens = meta?.candidatesTokenCount ?? Math.ceil(raw.length / 4);
    const totalTokens = meta?.totalTokenCount ?? promptTokens + outputTokens;

    return {
      raw,
      parsed: parseModelJson<T>(raw),
      usage: {
        promptTokens,
        outputTokens,
        totalTokens,
        exactFromProvider: Boolean(meta?.totalTokenCount),
      },
    };
  };

  try {
    const first = await runOnce(safeModel, thinkingLevel);
    if (first.parsed) {
      return { data: first.parsed, usage: first.usage };
    }

    const retry = await runOnce(
      'gemini-3.5-flash-lite',
      ThinkingLevel.LOW,
      'IMPORTANTE: Seja breve para que o JSON feche todas as chaves corretamente.',
    );
    if (retry.parsed) {
      return {
        data: retry.parsed,
        usage: {
          promptTokens: first.usage.promptTokens + retry.usage.promptTokens,
          outputTokens: first.usage.outputTokens + retry.usage.outputTokens,
          totalTokens: first.usage.totalTokens + retry.usage.totalTokens,
          exactFromProvider: first.usage.exactFromProvider && retry.usage.exactFromProvider,
        },
      };
    }

    const fallbackText = retry.raw.slice(0, 3500) || first.raw.slice(0, 3500);
    return {
      data: {
        reply: fallbackText,
        finalReply: fallbackText,
      } as unknown as T,
      usage: retry.usage,
    };
  } catch (err) {
    // If primary gemini-4-hydrogen timed out or stalled, immediately fall back to gemini-3.5-flash-lite
    if (safeModel === 'gemini-4-hydrogen') {
      const fast = await runOnce('gemini-3.5-flash-lite', ThinkingLevel.LOW);
      if (fast.parsed) {
        return { data: fast.parsed, usage: fast.usage };
      }
      return {
        data: {
          reply: fast.raw.slice(0, 3500),
          finalReply: fast.raw.slice(0, 3500),
        } as unknown as T,
        usage: fast.usage,
      };
    }
    throw err;
  }
}

async function callExternalProviderText(
  provider: NetworkInput,
  model: string,
  systemInstruction: string,
  messages: IncomingMessage[],
): Promise<{ text: string; usage: TokenMetricsAccumulator }> {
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
  const estimatedIn = Math.ceil(
    (systemInstruction.length + messages.reduce((acc, m) => acc + m.content.length, 0)) / 4,
  );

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
      usage?: { input_tokens?: number; output_tokens?: number };
      error?: { message?: string };
    };
    if (!upstream.ok) {
      throw new Error(data.error?.message || `HTTP ${upstream.status}`);
    }
    const outText = data.content?.[0]?.text || '';
    const promptTokens = data.usage?.input_tokens ?? estimatedIn;
    const outputTokens = data.usage?.output_tokens ?? Math.ceil(outText.length / 4);
    return {
      text: outText,
      usage: {
        promptTokens,
        outputTokens,
        totalTokens: promptTokens + outputTokens,
        exactFromProvider: Boolean(data.usage?.input_tokens),
      },
    };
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
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    error?: { message?: string };
  };
  if (!upstream.ok) {
    throw new Error(data.error?.message || `HTTP ${upstream.status}`);
  }
  const outText = data.choices?.[0]?.message?.content || '';
  const promptTokens = data.usage?.prompt_tokens ?? estimatedIn;
  const outputTokens = data.usage?.completion_tokens ?? Math.ceil(outText.length / 4);
  return {
    text: outText,
    usage: {
      promptTokens,
      outputTokens,
      totalTokens: data.usage?.total_tokens ?? promptTokens + outputTokens,
      exactFromProvider: Boolean(data.usage?.total_tokens),
    },
  };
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

interface PreviewBundle {
  id: string;
  files: Map<string, { path: string; content: string; language: string }>;
  hasCustomIndexHtml: boolean;
  updatedAt: string;
}

const PREVIEW_STORE = new Map<string, PreviewBundle>();

function sanitizePreviewFilePath(raw: string): string | null {
  const normalized = raw.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!normalized || normalized.includes('\0') || normalized.includes('..')) {
    return null;
  }
  return normalized.slice(0, 180);
}

function escapeHtmlServer(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildFallbackPreviewHtml(files: IncomingFile[]): string {
  const fileCards = files
    .map(
      (f) =>
        `<div class="card"><div class="meta"><strong>${escapeHtmlServer(f.path)}</strong><span>${escapeHtmlServer(f.language)} · ${f.content.split('\n').length} linhas</span></div><pre>${escapeHtmlServer(f.content.slice(0, 2200))}</pre></div>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pré-visualização · DRAGÃO AZUL - BLUE</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #050914; color: #f1f5f9; padding: 24px; line-height: 1.5; }
    .header { border-bottom: 1px solid rgba(148,163,184,0.2); padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .header h1 { font-size: 16px; margin: 0; color: #38bdf8; }
    .header p { margin: 4px 0 0; font-size: 12px; color: #94a3b8; }
    .grid { display: grid; gap: 14px; }
    .card { background: #0b1222; border: 1px solid rgba(148,163,184,0.2); border-radius: 10px; overflow: hidden; }
    .meta { padding: 10px 14px; background: #111b33; display: flex; justify-content: space-between; font-size: 12px; color: #cbd5e1; }
    pre { margin: 0; padding: 14px; font-family: ui-monospace, monospace; font-size: 12px; overflow-x: auto; color: #e2e8f0; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Servidor de Pré-visualização · DRAGÃO AZUL - BLUE</h1>
      <p>Projeto renderizado ao vivo a partir de ${files.length} arquivo(s) do workspace. Adicione ou gere um <code>index.html</code> para prévia web customizada.</p>
    </div>
  </div>
  <div class="grid">${fileCards}</div>
</body>
</html>`;
}

function getMimeType(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'text/html; charset=utf-8';
  if (lower.endsWith('.css')) return 'text/css; charset=utf-8';
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'application/javascript; charset=utf-8';
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.md')) return 'text/markdown; charset=utf-8';
  return 'text/plain; charset=utf-8';
}

function isEnvConfigured(name: string): boolean {
  const val = process.env[name];
  return Boolean(val && val.trim().length > 0 && !val.startsWith('MY_'));
}

async function startServer() {
  const app = express();
  const httpServer = createHttpServer(app);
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

  // Live Preview Server (Stores workspace snapshot and serves over HTTP at /preview/:previewId/)
  app.post('/api/preview/publish', (req, res) => {
    const body = req.body as { previewId?: string; files?: IncomingFile[] };
    const rawId = typeof body.previewId === 'string' ? body.previewId.trim() : '';
    const previewId =
      /^[a-zA-Z0-9_-]{4,40}$/.test(rawId)
        ? rawId
        : `daz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    const incomingFiles = Array.isArray(body.files) ? body.files.slice(0, 30) : [];
    const fileMap = new Map<string, { path: string; content: string; language: string }>();

    for (const f of incomingFiles) {
      if (!f || typeof f.path !== 'string' || typeof f.content !== 'string') continue;
      const safePath = sanitizePreviewFilePath(f.path);
      if (!safePath) continue;
      fileMap.set(safePath, {
        path: safePath,
        language: typeof f.language === 'string' ? f.language : 'Text',
        content: f.content.slice(0, 250000),
      });
    }

    const hasCustomIndexHtml = fileMap.has('index.html') || fileMap.has('public/index.html');
    if (!hasCustomIndexHtml) {
      fileMap.set('index.html', {
        path: 'index.html',
        language: 'HTML',
        content: buildFallbackPreviewHtml(Array.from(fileMap.values())),
      });
    } else if (!fileMap.has('index.html') && fileMap.has('public/index.html')) {
      fileMap.set('index.html', fileMap.get('public/index.html')!);
    }

    if (PREVIEW_STORE.size >= 40) {
      const oldestKey = PREVIEW_STORE.keys().next().value;
      if (oldestKey) PREVIEW_STORE.delete(oldestKey);
    }

    const updatedAt = new Date().toISOString();
    PREVIEW_STORE.set(previewId, {
      id: previewId,
      files: fileMap,
      hasCustomIndexHtml,
      updatedAt,
    });

    res.json({
      previewId,
      previewUrl: `/preview/${previewId}/`,
      fileCount: incomingFiles.length,
      hasCustomIndexHtml,
      updatedAt,
    });
  });

  app.get('/preview/:previewId/*', (req, res) => {
    const id = req.params.previewId;
    if (!/^[a-zA-Z0-9_-]{4,40}$/.test(id)) {
      res.status(400).send('ID de pré-visualização inválido.');
      return;
    }
    const bundle = PREVIEW_STORE.get(id);
    if (!bundle) {
      res.status(404).send('Pré-visualização não encontrada ou expirada. Publique novamente no Workspace.');
      return;
    }

    const wild = (req.params as Record<string, string>)[0] || '';
    const requested = sanitizePreviewFilePath(wild) || 'index.html';
    const entry =
      bundle.files.get(requested) ??
      (requested === 'index.html' ? bundle.files.get('index.html') : undefined);
    if (!entry) {
      res.status(404).send(`Arquivo ${requested} não encontrado nesta prévia.`);
      return;
    }

    res.setHeader('Content-Type', getMimeType(entry.path));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(entry.content);
  });

  app.get('/preview/:previewId', (req, res) => {
    const id = req.params.previewId;
    if (!/^[a-zA-Z0-9_-]{4,40}$/.test(id)) {
      res.status(400).send('ID de pré-visualização inválido.');
      return;
    }
    if (!req.path.endsWith('/')) {
      res.redirect(`/preview/${id}/`);
      return;
    }
    const bundle = PREVIEW_STORE.get(id);
    if (!bundle) {
      res.status(404).send('Pré-visualização não encontrada ou expirada. Publique novamente no Workspace.');
      return;
    }
    const entry = bundle.files.get('index.html');
    if (!entry) {
      res.status(404).send('index.html não encontrado nesta prévia.');
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(entry.content);
  });

  // Multi-Platform Internet Hosting & Push Targets Status
  app.get('/api/deploy/targets', (_req, res) => {
    res.json({
      targets: [
        {
          id: 'github',
          name: 'GitHub',
          category: 'git',
          envVars: ['GITHUB_TOKEN'],
          configured: isEnvConfigured('GITHUB_TOKEN'),
          supportsDirectPush: true,
          description: 'Commit e push real de todos os arquivos do workspace direto na branch do repositório.',
          configFileName: '.github/workflows/dragao-deploy.yml',
        },
        {
          id: 'cloudflare',
          name: 'Cloudflare Pages',
          category: 'edge',
          envVars: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
          configured:
            isEnvConfigured('CLOUDFLARE_API_TOKEN') && isEnvConfigured('CLOUDFLARE_ACCOUNT_ID'),
          supportsDirectPush: true,
          description: 'Deploy em rede edge global da Cloudflare via Pages API & wrangler.toml.',
          configFileName: 'wrangler.toml',
        },
        {
          id: 'render',
          name: 'Render',
          category: 'cloud',
          envVars: ['RENDER_API_KEY'],
          configured: isEnvConfigured('RENDER_API_KEY'),
          supportsDirectPush: true,
          description: 'Dispara builds e deploys contínuos no Render Cloud via API e render.yaml.',
          configFileName: 'render.yaml',
        },
        {
          id: 'vercel',
          name: 'Vercel',
          category: 'edge',
          envVars: ['VERCEL_TOKEN'],
          configured: isEnvConfigured('VERCEL_TOKEN'),
          supportsDirectPush: true,
          description: 'Publicação instantânea de arquivos do workspace via Vercel Deployments API.',
          configFileName: 'vercel.json',
        },
        {
          id: 'netlify',
          name: 'Netlify',
          category: 'edge',
          envVars: ['NETLIFY_AUTH_TOKEN'],
          configured: isEnvConfigured('NETLIFY_AUTH_TOKEN'),
          supportsDirectPush: true,
          description: 'Aciona builds de produção no Netlify e gera netlify.toml configurado.',
          configFileName: 'netlify.toml',
        },
        {
          id: 'railway',
          name: 'Railway',
          category: 'cloud',
          envVars: ['RAILWAY_TOKEN'],
          configured: isEnvConfigured('RAILWAY_TOKEN'),
          supportsDirectPush: false,
          description: 'Gera manifesto railway.json + Dockerfile pronto para push via CLI ou GitHub.',
          configFileName: 'railway.json',
        },
        {
          id: 'fly',
          name: 'Fly.io',
          category: 'cloud',
          envVars: ['FLY_API_TOKEN'],
          configured: isEnvConfigured('FLY_API_TOKEN'),
          supportsDirectPush: false,
          description: 'Gera fly.toml + Dockerfile multi-estágio para containers distribuídos.',
          configFileName: 'fly.toml',
        },
      ],
    });
  });

  // Real Server-Side Multi-Platform Push Endpoint
  app.post('/api/deploy/push', async (req, res) => {
    const body = req.body as {
      targetId?: string;
      repoOwner?: string;
      repoName?: string;
      branch?: string;
      commitMessage?: string;
      projectName?: string;
      serviceId?: string;
      siteId?: string;
      files?: IncomingFile[];
    };

    const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : '';
    const files = Array.isArray(body.files) ? body.files.slice(0, 25) : [];
    const safeSlug = /^[a-zA-Z0-9._-]{1,80}$/;
    const timestamp = new Date().toISOString();

    if (files.length === 0) {
      res.status(400).json({
        ok: false,
        targetId,
        status: 'error',
        message: 'Nenhum arquivo no workspace para enviar.',
        timestamp,
      });
      return;
    }

    try {
      if (targetId === 'github') {
        if (!isEnvConfigured('GITHUB_TOKEN')) {
          res.json({
            ok: false,
            targetId: 'github',
            status: 'manifest_only',
            message:
              'Adicione GITHUB_TOKEN em Settings > Secrets para ativar o git push automático via API do GitHub. Você já pode gerar o workflow do GitHub ou baixar o pacote Setup.',
            timestamp,
          });
          return;
        }
        const owner = (body.repoOwner || '').trim();
        const repo = (body.repoName || '').trim();
        const branch = (body.branch || 'main').trim();
        const message = (body.commitMessage || 'feat: push via DRAGÃO AZUL - BLUE').trim().slice(0, 140);

        if (!safeSlug.test(owner) || !safeSlug.test(repo) || !/^[a-zA-Z0-9._/-]{1,64}$/.test(branch)) {
          res.status(400).json({
            ok: false,
            targetId: 'github',
            status: 'error',
            message: 'Informe dono (owner), nome do repositório e branch válidos.',
            timestamp,
          });
          return;
        }

        const token = process.env.GITHUB_TOKEN!;
        const details: string[] = [];
        for (const f of files) {
          const cleanPath = sanitizePreviewFilePath(f.path);
          if (!cleanPath) continue;
          const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath.split('/').map(encodeURIComponent).join('/')}`;
          let existingSha: string | undefined;
          const checkResp = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/vnd.github+json',
              'User-Agent': 'dragao-azul-blue',
            },
            signal: AbortSignal.timeout(10000),
          });
          if (checkResp.ok) {
            const existingData = (await checkResp.json()) as { sha?: string };
            existingSha = existingData.sha;
          }

          const putResp = await fetch(apiUrl, {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/vnd.github+json',
              'Content-Type': 'application/json',
              'User-Agent': 'dragao-azul-blue',
            },
            body: JSON.stringify({
              message,
              branch,
              content: Buffer.from(f.content, 'utf8').toString('base64'),
              ...(existingSha ? { sha: existingSha } : {}),
            }),
            signal: AbortSignal.timeout(12000),
          });
          if (!putResp.ok) {
            const errBody = (await putResp.json().catch(() => ({}))) as { message?: string };
            throw new Error(`GitHub (${cleanPath}): ${errBody.message || `HTTP ${putResp.status}`}`);
          }
          details.push(`${cleanPath} enviado`);
        }

        res.json({
          ok: true,
          targetId: 'github',
          status: 'pushed',
          message: `Push concluído com sucesso para ${owner}/${repo} (${branch}).`,
          url: `https://github.com/${owner}/${repo}/tree/${branch}`,
          details,
          timestamp,
        });
        return;
      }

      if (targetId === 'render') {
        if (!isEnvConfigured('RENDER_API_KEY')) {
          res.json({
            ok: false,
            targetId: 'render',
            status: 'manifest_only',
            message:
              'Adicione RENDER_API_KEY em Settings > Secrets para disparar deploys diretos no Render. Gere o arquivo render.yaml no workspace para deploy automático.',
            timestamp,
          });
          return;
        }
        const serviceId = (body.serviceId || '').trim();
        if (!/^srv-[a-zA-Z0-9]{8,40}$/.test(serviceId)) {
          res.status(400).json({
            ok: false,
            targetId: 'render',
            status: 'error',
            message: 'Informe um Service ID válido do Render (ex: srv-xxxxxxxxxxxxxxxx).',
            timestamp,
          });
          return;
        }
        const resp = await fetch(`https://api.render.com/v1/services/${encodeURIComponent(serviceId)}/deploys`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RENDER_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ clearCache: 'do_not_clear' }),
          signal: AbortSignal.timeout(12000),
        });
        const data = (await resp.json().catch(() => ({}))) as { id?: string; message?: string };
        if (!resp.ok) {
          throw new Error(data.message || `Render HTTP ${resp.status}`);
        }
        res.json({
          ok: true,
          targetId: 'render',
          status: 'triggered',
          message: `Deploy iniciado no Render para ${serviceId}.`,
          url: `https://dashboard.render.com/web/${serviceId}`,
          details: data.id ? [`Deploy ID: ${data.id}`] : undefined,
          timestamp,
        });
        return;
      }

      if (targetId === 'cloudflare') {
        if (!isEnvConfigured('CLOUDFLARE_API_TOKEN') || !isEnvConfigured('CLOUDFLARE_ACCOUNT_ID')) {
          res.json({
            ok: false,
            targetId: 'cloudflare',
            status: 'manifest_only',
            message:
              'Adicione CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID em Settings > Secrets para publicar direto na Cloudflare Pages. Gere wrangler.toml no workspace para deploy imediato.',
            timestamp,
          });
          return;
        }
        const projectName = (body.projectName || '').trim().toLowerCase();
        if (!/^[a-z0-9-]{2,64}$/.test(projectName)) {
          res.status(400).json({
            ok: false,
            targetId: 'cloudflare',
            status: 'error',
            message: 'Informe um nome de projeto Cloudflare Pages válido (letras minúsculas e hífens).',
            timestamp,
          });
          return;
        }
        const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!.trim();
        if (!/^[a-f0-9]{16,64}$/i.test(accountId)) {
          throw new Error('CLOUDFLARE_ACCOUNT_ID inválido.');
        }
        const resp = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/pages/projects/${encodeURIComponent(projectName)}/deployments`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
            },
            signal: AbortSignal.timeout(12000),
          },
        );
        const data = (await resp.json().catch(() => ({}))) as {
          success?: boolean;
          result?: { url?: string; id?: string };
          errors?: Array<{ message?: string }>;
        };
        if (!resp.ok || !data.success) {
          throw new Error(data.errors?.[0]?.message || `Cloudflare HTTP ${resp.status}`);
        }
        res.json({
          ok: true,
          targetId: 'cloudflare',
          status: 'triggered',
          message: `Deploy Cloudflare Pages acionado para ${projectName}.`,
          url: data.result?.url || `https://${projectName}.pages.dev`,
          timestamp,
        });
        return;
      }

      if (targetId === 'vercel') {
        if (!isEnvConfigured('VERCEL_TOKEN')) {
          res.json({
            ok: false,
            targetId: 'vercel',
            status: 'manifest_only',
            message:
              'Adicione VERCEL_TOKEN em Settings > Secrets para fazer push direto dos arquivos para a Vercel. Gere vercel.json no workspace se preferir.',
            timestamp,
          });
          return;
        }
        const projectName = (body.projectName || 'dragao-azul-projeto').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const payloadFiles = files
          .map((f) => {
            const p = sanitizePreviewFilePath(f.path);
            return p ? { file: p, data: f.content } : null;
          })
          .filter(Boolean);

        const resp = await fetch('https://api.vercel.com/v13/deployments', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: projectName.slice(0, 60) || 'dragao-azul-app',
            files: payloadFiles,
            projectSettings: { framework: null },
          }),
          signal: AbortSignal.timeout(15000),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          url?: string;
          error?: { message?: string };
        };
        if (!resp.ok || !data.url) {
          throw new Error(data.error?.message || `Vercel HTTP ${resp.status}`);
        }
        res.json({
          ok: true,
          targetId: 'vercel',
          status: 'pushed',
          message: `Arquivos publicados na Vercel (${projectName}).`,
          url: `https://${data.url}`,
          timestamp,
        });
        return;
      }

      if (targetId === 'netlify') {
        if (!isEnvConfigured('NETLIFY_AUTH_TOKEN')) {
          res.json({
            ok: false,
            targetId: 'netlify',
            status: 'manifest_only',
            message:
              'Adicione NETLIFY_AUTH_TOKEN em Settings > Secrets para acionar builds diretos no Netlify. Gere netlify.toml no workspace.',
            timestamp,
          });
          return;
        }
        const siteId = (body.siteId || '').trim();
        if (!safeSlug.test(siteId)) {
          res.status(400).json({
            ok: false,
            targetId: 'netlify',
            status: 'error',
            message: 'Informe um Site ID válido do Netlify.',
            timestamp,
          });
          return;
        }
        const resp = await fetch(
          `https://api.netlify.com/api/v1/sites/${encodeURIComponent(siteId)}/builds`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${process.env.NETLIFY_AUTH_TOKEN}`,
            },
            signal: AbortSignal.timeout(12000),
          },
        );
        if (!resp.ok) {
          throw new Error(`Netlify HTTP ${resp.status}`);
        }
        res.json({
          ok: true,
          targetId: 'netlify',
          status: 'triggered',
          message: `Build disparado no Netlify para o site ${siteId}.`,
          url: `https://app.netlify.com/sites/${siteId}/deploys`,
          timestamp,
        });
        return;
      }

      res.json({
        ok: false,
        targetId,
        status: 'manifest_only',
        message: 'Gere o manifesto da plataforma no workspace ou exporte o pacote para deploy via CLI.',
        timestamp,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        targetId,
        status: 'error',
        message: err instanceof Error ? err.message : 'Erro ao enviar para o servidor remoto.',
        timestamp,
      });
    }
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
      compactContext?: boolean;
      handoffTokenContext?: string;
    };

    const mode: 'build' | 'plan' = body.mode === 'plan' ? 'plan' : 'build';
    const teamMode = Boolean(body.teamMode);
    const allowCreateFiles = body.allowCreateFiles !== false;
    const autoRadarFailover = body.autoRadarFailover !== false;
    const compactContext = Boolean(body.compactContext);
    const handoffSection =
      typeof body.handoffTokenContext === 'string' && body.handoffTokenContext.trim()
        ? `\n\nToken de Continuidade / Handoff dos Pioneiros:\n${body.handoffTokenContext.trim().slice(0, 3500)}`
        : '';
    const messages = Array.isArray(body.messages) ? body.messages.slice(-14) : [];
    const files = Array.isArray(body.files) ? body.files.slice(0, 10) : [];
    const activeFilePath = typeof body.activeFilePath === 'string' ? body.activeFilePath : '';
    const memoryText = formatMemoryContext(body.projectMemory);
    const filesContext = formatFilesContext(files, activeFilePath, compactContext);
    const filesText = filesContext.text;
    const savedTokensEstimate = Math.max(
      0,
      Math.ceil((filesContext.fullChars - filesContext.usedChars) / 4),
    );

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
          required: ['architectPlan', 'coreSummary'],
          properties: {
            architectPlan: {
              type: Type.STRING,
              description: 'Plano arquitetural objetivo elaborado pelo Blue Architect (máximo 4 linhas).',
            },
            coreSummary: {
              type: Type.STRING,
              description: 'Resumo técnico da implementação feita pelo Blue Core (máximo 4 linhas).',
            },
            patches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ['filePath', 'action', 'summary', 'content'],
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

        const stage1Sys = `Você coordena os dois primeiros agentes pioneiros da casa DRAGÃO AZUL - BLUE:
1. Blue Architect: analisa arquitetura, dependências e contratos do projeto.
2. Blue Core: implementa código robusto de produção em múltiplos arquivos se necessário.
Modo atual: ${mode.toUpperCase()}. ${mode === 'plan' ? 'Não gere patches (patches deve ser array vazio).' : allowCreateFiles ? 'Você pode atualizar arquivos existentes (action="update") ou criar novos arquivos úteis (action="create").' : 'Atualize apenas arquivos já existentes (action="update").'}

Memória Evolutiva do Projeto:
${memoryText}${handoffSection}

Arquivos do Workspace:
${filesText}`;

        const stage1Res = await callGeminiStructured<{
          architectPlan?: string;
          coreSummary?: string;
          patches?: FilePatch[];
        }>(
          geminiModel,
          stage1Sys,
          conversationText,
          stage1Schema,
          ThinkingLevel.LOW,
        );
        const stage1 = stage1Res.data;

        // STAGE 2: Blue Shield (Security & Edge-Case Audit) + Blue Forge (Tests & Evolving Memory)
        const stage2Schema = {
          type: Type.OBJECT,
          required: ['shieldAudit', 'forgeReport', 'finalReply'],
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
                required: ['filePath', 'action', 'summary', 'content'],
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

        const stage2Sys = `Você coordena os agentes revisores pioneiros da casa DRAGÃO AZUL - BLUE:
3. Blue Shield: audita os patches propostos pelo Blue Core contra falhas de lógica, segurança e edge cases, corrigindo o código se necessário.
4. Blue Forge: garante testes/qualidade (podendo incluir arquivo de teste se útil e permitido no modo BUILD), consolida a resposta final e extrai aprendizados para a Memória Evolutiva do Projeto.

Modo: ${mode.toUpperCase()}. ${mode === 'plan' ? 'Mantenha refinedPatches vazio [].' : 'Retorne em refinedPatches os arquivos finais já revisados (ou vazio [] se nenhum código mudou).'}
Responda sempre em Português (Brasil).`;

        const stage2Input = `Pedido original:
${conversationText}

Plano do Blue Architect:
${stage1.architectPlan || ''}

Implementação inicial do Blue Core (${stage1.coreSummary || ''}):
${JSON.stringify(stage1.patches || [])}`;

        const stage2Res = await callGeminiStructured<{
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
          ThinkingLevel.LOW,
        );
        const stage2 = stage2Res.data;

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
          tokenUsage: {
            promptTokens: stage1Res.usage.promptTokens + stage2Res.usage.promptTokens,
            outputTokens: stage1Res.usage.outputTokens + stage2Res.usage.outputTokens,
            totalTokens: stage1Res.usage.totalTokens + stage2Res.usage.totalTokens,
            savedTokensEstimate,
            exactFromProvider:
              stage1Res.usage.exactFromProvider && stage2Res.usage.exactFromProvider,
          },
        };
      }

      // Single Agent Deep Execution
      const singleSchema = {
        type: Type.OBJECT,
        required: ['reply'],
        properties: {
          reply: { type: Type.STRING },
          patches: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['filePath', 'action', 'summary', 'content'],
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
Responda em Português (Brasil), com precisão de engenharia sênior e concisão.
Modo: ${mode.toUpperCase()}. ${mode === 'plan' ? 'Não gere patches (retorne patches: []).' : allowCreateFiles ? 'Para alterar ou criar arquivos, inclua os objetos completos em patches (action="update" ou "create").' : 'Inclua apenas atualizações em arquivos existentes (action="update").'}

Memória Evolutiva do Projeto:
${memoryText}${handoffSection}

Arquivos do Workspace:
${filesText}`;

      const singleWrapped = await callGeminiStructured<{
        reply?: string;
        patches?: FilePatch[];
        learnedInsights?: {
          projectGoal?: string;
          newStack?: string[];
          newConventions?: string[];
          newDecisions?: string[];
          milestoneSummary?: string;
        };
      }>(geminiModel, singleSys, conversationText, singleSchema, ThinkingLevel.LOW);
      const singleRes = singleWrapped.data;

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
        tokenUsage: {
          ...singleWrapped.usage,
          savedTokensEstimate,
        },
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

      // External AI Continuation / Swap Provider Attempt
      const sysPrompt = `Você é a IA substituta/continuadora (${primaryProvider.name} · ${model}) assumindo o bastão dos 4 Agentes Pioneiros do DRAGÃO AZUL - BLUE.
Responda em Português (Brasil) no modo ${mode.toUpperCase()}.
Memória do Projeto:\n${memoryText}${handoffSection}\n\nArquivos:\n${filesText}\n\nSe propor código em modo BUILD, retorne JSON válido com { "reply": "...", "patches": [{ "filePath": "...", "action": "update", "summary": "...", "content": "..." }] } ou markdown claro.`;

      try {
        const externalRes = await callExternalProviderText(primaryProvider, model, sysPrompt, messages);
        let reply = externalRes.text;
        let patches: FilePatch[] = [];
        try {
          const parsed = JSON.parse(externalRes.text) as { reply?: string; patches?: FilePatch[] };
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
              agentId: body.agentId || 'external-continuation',
              agentName: `${primaryProvider.name} (${model})`,
              roleTitle: 'Continuação Externa',
              summary: handoffSection
                ? 'Continuidade recebida dos 4 Pioneiros via Token de Handoff.'
                : `Executado via ${primaryProvider.name}`,
            },
          ],
          learnedInsights: null,
          modelUsed: model,
          routedProviderName: primaryProvider.name,
          failoverUsed: false,
          tokenUsage: {
            ...externalRes.usage,
            savedTokensEstimate,
          },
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
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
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

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`DRAGÃO AZUL - BLUE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
