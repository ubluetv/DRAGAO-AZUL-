import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AIProvider,
  AgentStepLog,
  AutonomousPermissions,
  ChatMessage,
  CodingSession,
  DeployPushResult,
  DeployTargetId,
  DeployTargetStatus,
  FilePatch,
  FuturisticThemeSpec,
  HandoffTokenRecord,
  PreviewPublishResult,
  ProjectMemory,
  RadarScanReport,
  TokenUsageStats,
  UiFontPairSpec,
  VisualEnvironmentSettings,
  WorkspaceFile,
} from '../types/koda';

const LOCAL_PROVIDERS_KEY = 'dragao_azul_providers_v1';
const LOCAL_SESSIONS_KEY = 'dragao_azul_sessions_v1';
const LOCAL_FILES_KEY = 'dragao_azul_files_v2';
const LOCAL_MEMORY_KEY = 'dragao_azul_memory_v1';
const LOCAL_PERMISSIONS_KEY = 'dragao_azul_permissions_v1';
const LOCAL_VISUAL_KEY = 'dragao_azul_visual_v2';

export function loadLocalCustomProviders(): AIProvider[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROVIDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AIProvider[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalCustomProviders(providers: AIProvider[]): void {
  localStorage.setItem(LOCAL_PROVIDERS_KEY, JSON.stringify(providers));
}

export function loadLocalSessions(): CodingSession[] {
  try {
    const raw = localStorage.getItem(LOCAL_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CodingSession[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalSessions(sessions: CodingSession[]): void {
  localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(sessions.slice(0, 25)));
}

export function loadLocalWorkspaceFiles(fallback: WorkspaceFile[]): WorkspaceFile[] {
  try {
    const raw = localStorage.getItem(LOCAL_FILES_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as WorkspaceFile[]) : fallback;
  } catch {
    return fallback;
  }
}

export function saveLocalWorkspaceFiles(files: WorkspaceFile[]): void {
  localStorage.setItem(LOCAL_FILES_KEY, JSON.stringify(files));
}

export function loadLocalMemory(fallback: ProjectMemory): ProjectMemory {
  try {
    const raw = localStorage.getItem(LOCAL_MEMORY_KEY);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<ProjectMemory>) };
  } catch {
    return fallback;
  }
}

export function saveLocalMemory(memory: ProjectMemory): void {
  localStorage.setItem(LOCAL_MEMORY_KEY, JSON.stringify(memory));
}

export function loadLocalPermissions(fallback: AutonomousPermissions): AutonomousPermissions {
  try {
    const raw = localStorage.getItem(LOCAL_PERMISSIONS_KEY);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<AutonomousPermissions>) };
  } catch {
    return fallback;
  }
}

export function saveLocalPermissions(perms: AutonomousPermissions): void {
  localStorage.setItem(LOCAL_PERMISSIONS_KEY, JSON.stringify(perms));
}

export function loadLocalVisualSettings(
  fallback: VisualEnvironmentSettings,
): VisualEnvironmentSettings {
  try {
    const raw = localStorage.getItem(LOCAL_VISUAL_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<VisualEnvironmentSettings>;
    return {
      ...fallback,
      ...parsed,
      enabledPlugins: {
        ...fallback.enabledPlugins,
        ...(parsed.enabledPlugins || {}),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveLocalVisualSettings(settings: VisualEnvironmentSettings): void {
  localStorage.setItem(LOCAL_VISUAL_KEY, JSON.stringify(settings));
}

export function estimateWorkspaceTokens(
  files: WorkspaceFile[],
  memory: ProjectMemory,
  messages: ChatMessage[],
): {
  filesTokens: number;
  memoryTokens: number;
  historyTokens: number;
  totalTokens: number;
} {
  const filesChars = files.reduce((acc, f) => acc + f.path.length + f.content.length, 0);
  const memoryChars =
    memory.projectGoal.length +
    memory.stack.join(',').length +
    memory.conventions.join(',').length +
    memory.decisions.join(',').length +
    memory.recentChanges.join(',').length;
  const historyChars = messages.slice(-14).reduce((acc, m) => acc + m.content.length, 0);

  const filesTokens = Math.ceil(filesChars / 4);
  const memoryTokens = Math.ceil(memoryChars / 4);
  const historyTokens = Math.ceil(historyChars / 4);
  return {
    filesTokens,
    memoryTokens,
    historyTokens,
    totalTokens: filesTokens + memoryTokens + historyTokens,
  };
}

export function generateProjectHandoffToken(params: {
  originEngine: string;
  targetGoal: string;
  files: WorkspaceFile[];
  memory: ProjectMemory;
  messages: ChatMessage[];
}): HandoffTokenRecord {
  const recentAssistantSteps = params.messages
    .filter((m) => m.role === 'assistant' && !m.errorFlag)
    .slice(-2)
    .map((m) => {
      const stepsSummary = m.agentSteps?.map((s) => `${s.agentName}: ${s.summary}`).join(' | ');
      return stepsSummary || m.content.slice(0, 220);
    });

  const fileList = params.files.map((f) => `${f.path} (${f.content.split('\n').length}L)`);
  const summaryLines = [
    `[DRAGÃO AZUL · TOKEN DE CONTINUIDADE]`,
    `Origem: ${params.originEngine}`,
    `Objetivo de conclusão: ${params.targetGoal}`,
    `Objetivo do projeto: ${params.memory.projectGoal}`,
    `Stack: ${params.memory.stack.join(', ') || 'TypeScript'}`,
    `Convenções: ${params.memory.conventions.slice(-4).join(' | ') || 'Padrão limpo'}`,
    `Decisões: ${params.memory.decisions.slice(-4).join(' | ') || 'Nenhuma registrada'}`,
    `Avanços recentes: ${params.memory.recentChanges.slice(-4).join(' | ') || 'Início do projeto'}`,
    `Arquivos (${fileList.length}): ${fileList.join(', ')}`,
    recentAssistantSteps.length > 0
      ? `Último estado dos Pioneiros: ${recentAssistantSteps.join(' || ')}`
      : `Estado: Pronto para execução imediata.`,
  ];

  const summaryText = summaryLines.join('\n');
  const shortHash = Array.from(summaryText)
    .reduce((acc, ch) => ((acc * 31 + ch.charCodeAt(0)) >>> 0), 7)
    .toString(36)
    .toUpperCase()
    .padStart(6, '0');

  return {
    tokenCode: `DAZ-${Date.now().toString(36).toUpperCase().slice(-4)}-${shortHash}`,
    createdAt: new Date().toISOString(),
    originEngine: params.originEngine,
    targetGoal: params.targetGoal,
    filesIncluded: params.files.map((f) => f.path),
    summaryText,
    estimatedTokens: Math.ceil(summaryText.length / 4),
  };
}

export function generateDesignTokensCss(
  theme: FuturisticThemeSpec,
  fontPair: UiFontPairSpec,
  monoFamily: string,
): string {
  const p = theme.palette;
  return `/* Design Tokens gerados automaticamente pelo DRAGÃO AZUL - BLUE (${theme.name}) */
:root {
  --color-bg: ${p.bg};
  --color-surface: ${p.surface};
  --color-surface-alt: ${p.surfaceAlt};
  --color-border: ${p.border};
  --color-accent: ${p.accent};
  --color-accent-soft: ${p.accentSoft};
  --color-accent-glow: ${p.accentGlow};
  --color-text: ${p.text};
  --color-muted: ${p.muted};
  --font-display: ${fontPair.displayFamily};
  --font-sans: ${fontPair.bodyFamily};
  --font-mono: ${monoFamily};
  --radius-card: 0.75rem;
  --radius-control: 0.5rem;
}
`;
}

export function generateDesignTokensJson(
  theme: FuturisticThemeSpec,
  fontPair: UiFontPairSpec,
  monoFamily: string,
): string {
  return JSON.stringify(
    {
      generator: 'DRAGÃO AZUL - BLUE · Token Studio',
      theme: {
        id: theme.id,
        name: theme.name,
        mode: theme.mode,
      },
      colors: theme.palette,
      typography: {
        display: fontPair.displayFamily,
        body: fontPair.bodyFamily,
        mono: monoFamily,
      },
    },
    null,
    2,
  );
}

export async function fetchProviderEnvStatus(envVars: string[]): Promise<Record<string, boolean>> {
  const unique = Array.from(new Set(envVars.filter((v) => v && v !== 'NONE')));
  if (unique.length === 0) return {};
  try {
    const res = await fetch(`/api/providers/status?vars=${encodeURIComponent(unique.join(','))}`);
    if (!res.ok) return {};
    const data = (await res.json()) as { configured?: Record<string, boolean> };
    return data.configured || {};
  } catch {
    return {};
  }
}

export async function runRadarNetworkScan(providers: AIProvider[]): Promise<RadarScanReport> {
  const response = await fetch('/api/radar/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      networks: providers.map((p) => ({
        id: p.id,
        name: p.name,
        protocol: p.protocol,
        baseUrl: p.baseUrl,
        envVarName: p.envVarName,
        enabled: p.enabled,
        models: p.models.map((m) => ({ id: m.id })),
      })),
    }),
  });

  if (!response.ok) {
    throw new Error('Falha ao executar varredura no servidor Radar.');
  }

  return (await response.json()) as RadarScanReport;
}

export interface OrchestrateResponse {
  reply: string;
  patches: FilePatch[];
  agentSteps: AgentStepLog[];
  learnedInsights: {
    projectGoal?: string;
    newStack?: string[];
    newConventions?: string[];
    newDecisions?: string[];
    milestoneSummary?: string;
  } | null;
  modelUsed: string;
  routedProviderName: string;
  failoverUsed: boolean;
  failoverReason?: string;
  tokenUsage?: TokenUsageStats;
}

export async function orchestrateAgents(params: {
  provider: AIProvider;
  modelId: string;
  agentId: string;
  agentName: string;
  teamMode: boolean;
  mode: 'build' | 'plan';
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  files: WorkspaceFile[];
  activeFilePath: string;
  projectMemory: ProjectMemory;
  permissions: AutonomousPermissions;
  compactContext?: boolean;
  handoffTokenContext?: string;
}): Promise<OrchestrateResponse> {
  const response = await fetch('/api/agent/orchestrate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: {
        id: params.provider.id,
        name: params.provider.name,
        protocol: params.provider.protocol,
        baseUrl: params.provider.baseUrl,
        envVarName: params.provider.envVarName,
        enabled: params.provider.enabled,
        models: params.provider.models.map((m) => ({ id: m.id })),
      },
      model: params.modelId,
      agentId: params.agentId,
      agentName: params.agentName,
      teamMode: params.teamMode,
      mode: params.mode,
      messages: params.messages,
      files: params.files.map((f) => ({
        path: f.path,
        language: f.language,
        content: f.content,
      })),
      activeFilePath: params.activeFilePath,
      projectMemory: params.projectMemory,
      allowCreateFiles: params.permissions.autoCreateFiles,
      autoRadarFailover: params.permissions.autoRadarFailover,
      compactContext: Boolean(params.compactContext),
      handoffTokenContext: params.handoffTokenContext || '',
    }),
  });

  const data = (await response.json()) as OrchestrateResponse & { message?: string };
  if (!response.ok) {
    throw new Error(data.message || 'Falha na orquestração dos agentes DRAGÃO AZUL.');
  }
  return data;
}

export async function publishLivePreview(
  files: WorkspaceFile[],
  previewId?: string,
): Promise<PreviewPublishResult> {
  const response = await fetch('/api/preview/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      previewId,
      files: files.map((f) => ({
        path: f.path,
        language: f.language,
        content: f.content,
      })),
    }),
  });
  if (!response.ok) {
    throw new Error('Falha ao publicar pré-visualização no servidor.');
  }
  return (await response.json()) as PreviewPublishResult;
}

export async function fetchDeployTargets(): Promise<DeployTargetStatus[]> {
  const response = await fetch('/api/deploy/targets');
  if (!response.ok) {
    throw new Error('Falha ao consultar servidores de deploy.');
  }
  const data = (await response.json()) as { targets?: DeployTargetStatus[] };
  return data.targets || [];
}

export async function pushToDeployTarget(params: {
  targetId: DeployTargetId;
  files: WorkspaceFile[];
  repoOwner?: string;
  repoName?: string;
  branch?: string;
  commitMessage?: string;
  projectName?: string;
  serviceId?: string;
  siteId?: string;
}): Promise<DeployPushResult> {
  const response = await fetch('/api/deploy/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...params,
      files: params.files.map((f) => ({
        path: f.path,
        language: f.language,
        content: f.content,
      })),
    }),
  });
  return (await response.json()) as DeployPushResult;
}

export function generateDeployConfigFile(
  targetId: DeployTargetId,
  projectName = 'dragao-azul-app',
): { path: string; language: string; content: string } {
  const slug = projectName.toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'dragao-azul-app';
  switch (targetId) {
    case 'github':
      return {
        path: '.github/workflows/dragao-deploy.yml',
        language: 'YAML',
        content: `name: DRAGAO AZUL - CI & Deploy

on:
  push:
    branches: [ main ]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci || npm install
      - run: npm run build
`,
      };
    case 'cloudflare':
      return {
        path: 'wrangler.toml',
        language: 'TOML',
        content: `name = "${slug}"
compatibility_date = "2026-06-01"
pages_build_output_dir = "dist"
`,
      };
    case 'render':
      return {
        path: 'render.yaml',
        language: 'YAML',
        content: `services:
  - type: web
    name: ${slug}
    runtime: node
    plan: free
    buildCommand: npm install && npm run build
    startCommand: npm start
    envVars:
      - key: NODE_ENV
        value: production
`,
      };
    case 'vercel':
      return {
        path: 'vercel.json',
        language: 'JSON',
        content: JSON.stringify(
          {
            version: 2,
            buildCommand: 'npm run build',
            outputDirectory: 'dist',
            rewrites: [{ source: '/(.*)', destination: '/index.html' }],
          },
          null,
          2,
        ),
      };
    case 'netlify':
      return {
        path: 'netlify.toml',
        language: 'TOML',
        content: `[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
`,
      };
    case 'railway':
      return {
        path: 'railway.json',
        language: 'JSON',
        content: JSON.stringify(
          {
            $schema: 'https://railway.app/railway.schema.json',
            build: { builder: 'NIXPACKS' },
            deploy: { startCommand: 'npm start', restartPolicyType: 'ON_FAILURE' },
          },
          null,
          2,
        ),
      };
    case 'fly':
      return {
        path: 'fly.toml',
        language: 'TOML',
        content: `app = "${slug}"
primary_region = "gru"

[http_service]
  internal_port = 3000
  force_https = true
  auto_stop_machines = "stop"
  auto_start_machines = true
`,
      };
  }
}

// Firestore Persistence
export async function fetchFirestoreProviders(uid: string): Promise<AIProvider[]> {
  const path = `users/${uid}/providers`;
  try {
    const q = query(collection(db, path), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<AIProvider, 'builtIn'>),
      builtIn: false,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveFirestoreProvider(uid: string, provider: AIProvider): Promise<void> {
  const path = `users/${uid}/providers/${provider.id}`;
  try {
    await setDoc(doc(db, path), {
      id: provider.id,
      name: provider.name.trim().slice(0, 80),
      protocol: provider.protocol,
      baseUrl: provider.baseUrl.trim().slice(0, 240),
      envVarName: provider.envVarName.trim().slice(0, 64),
      enabled: provider.enabled,
      models: provider.models.slice(0, 12),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFirestoreProvider(uid: string, providerId: string): Promise<void> {
  const path = `users/${uid}/providers/${providerId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchFirestoreMemory(uid: string): Promise<ProjectMemory | null> {
  const path = `users/${uid}/projectMemory/default`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) return null;
    const d = snap.data() as ProjectMemory & { updatedAt?: { toDate?: () => Date } };
    return {
      projectGoal: d.projectGoal || '',
      stack: Array.isArray(d.stack) ? d.stack : [],
      conventions: Array.isArray(d.conventions) ? d.conventions : [],
      decisions: Array.isArray(d.decisions) ? d.decisions : [],
      recentChanges: Array.isArray(d.recentChanges) ? d.recentChanges : [],
      updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveFirestoreMemory(uid: string, memory: ProjectMemory): Promise<void> {
  const path = `users/${uid}/projectMemory/default`;
  try {
    await setDoc(doc(db, path), {
      projectGoal: memory.projectGoal.slice(0, 400),
      stack: memory.stack.slice(0, 16),
      conventions: memory.conventions.slice(0, 16),
      decisions: memory.decisions.slice(0, 24),
      recentChanges: memory.recentChanges.slice(0, 24),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchFirestorePermissions(uid: string): Promise<AutonomousPermissions | null> {
  const path = `users/${uid}/settings/autonomous`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) return null;
    const d = snap.data() as AutonomousPermissions;
    return {
      autoApplyPatches: Boolean(d.autoApplyPatches),
      autoCreateFiles: Boolean(d.autoCreateFiles),
      multiAgentCollaboration: Boolean(d.multiAgentCollaboration),
      autoRadarSelect: Boolean(d.autoRadarSelect),
      autoRadarFailover: Boolean(d.autoRadarFailover),
      autoLearnMemory: Boolean(d.autoLearnMemory),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveFirestorePermissions(
  uid: string,
  perms: AutonomousPermissions,
): Promise<void> {
  const path = `users/${uid}/settings/autonomous`;
  try {
    await setDoc(doc(db, path), {
      ...perms,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchFirestoreSessions(uid: string): Promise<CodingSession[]> {
  const path = `users/${uid}/codingSessions`;
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(20));
    const snap = await getDocs(q);
    const sessions: CodingSession[] = [];
    for (const d of snap.docs) {
      const data = d.data() as {
        id: string;
        title: string;
        providerId: string;
        modelId: string;
        agentId: string;
        mode: 'build' | 'plan';
        updatedAt?: { toDate?: () => Date };
      };
      const msgsSnap = await getDocs(
        query(
          collection(db, `users/${uid}/codingSessions/${data.id}/messages`),
          orderBy('createdAt', 'asc'),
          limit(40),
        ),
      );
      const messages: ChatMessage[] = msgsSnap.docs.map((m) => {
        const md = m.data() as {
          role: 'user' | 'assistant';
          content: string;
          agentName: string;
          modelUsed: string;
          providerName: string;
          patchFilePath: string;
          patchSummary: string;
          patchContent: string;
          createdAt?: { toDate?: () => Date };
        };
        return {
          id: m.id,
          role: md.role,
          content: md.content,
          agentName: md.agentName || undefined,
          modelUsed: md.modelUsed || undefined,
          providerName: md.providerName || undefined,
          createdAt: md.createdAt?.toDate ? md.createdAt.toDate().toISOString() : new Date().toISOString(),
          patches: md.patchFilePath
            ? [
                {
                  filePath: md.patchFilePath,
                  action: 'update',
                  summary: md.patchSummary,
                  content: md.patchContent,
                },
              ]
            : undefined,
        };
      });
      sessions.push({
        id: data.id,
        title: data.title,
        providerId: data.providerId,
        modelId: data.modelId,
        agentId: data.agentId,
        mode: data.mode,
        updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : new Date().toISOString(),
        messages,
      });
    }
    return sessions;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function persistSessionTurn(
  uid: string,
  session: CodingSession,
  newMessages: ChatMessage[],
  isNewSession: boolean,
): Promise<void> {
  const sessionPath = `users/${uid}/codingSessions/${session.id}`;
  const sessionRef = doc(db, sessionPath);
  try {
    if (isNewSession) {
      await setDoc(sessionRef, {
        id: session.id,
        title: session.title.slice(0, 140),
        providerId: session.providerId,
        modelId: session.modelId,
        agentId: session.agentId,
        mode: session.mode,
        messageCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const batch = writeBatch(db);
    for (const msg of newMessages) {
      const msgRef = doc(db, `${sessionPath}/messages`, msg.id);
      const firstPatch = msg.patches?.[0];
      batch.set(msgRef, {
        role: msg.role,
        content: msg.content.slice(0, 30000),
        agentName: (msg.agentName || '').slice(0, 80),
        modelUsed: (msg.modelUsed || '').slice(0, 128),
        providerName: (msg.providerName || '').slice(0, 80),
        patchFilePath: (firstPatch ? firstPatch.filePath : '').slice(0, 160),
        patchSummary: (firstPatch ? firstPatch.summary : '').slice(0, 300),
        patchContent: (firstPatch ? firstPatch.content : '').slice(0, 50000),
        createdAt: serverTimestamp(),
      });
    }
    batch.update(sessionRef, {
      title: session.title.slice(0, 140),
      providerId: session.providerId,
      modelId: session.modelId,
      agentId: session.agentId,
      mode: session.mode,
      messageCount: increment(newMessages.length),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sessionPath);
  }
}
