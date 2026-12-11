export type ProviderProtocol =
  | 'google-gemini'
  | 'openai-compatible'
  | 'anthropic'
  | 'ollama';

export interface ModelSpec {
  id: string;
  label: string;
  summary: string;
  contextWindow: string;
}

export interface AIProvider {
  id: string;
  name: string;
  protocol: ProviderProtocol;
  baseUrl: string;
  envVarName: string;
  enabled: boolean;
  builtIn: boolean;
  models: ModelSpec[];
}

export interface DeepAgentSpec {
  id: string;
  name: string;
  shortLabel: string;
  roleTitle: string;
  stageOrder: number;
  isHouseAgent: boolean;
  description: string;
  capabilities: string[];
  defaultMode: 'build' | 'plan';
  recommendedPrompt: string;
}

export interface WorkspaceFile {
  id: string;
  path: string;
  language: string;
  content: string;
}

export interface FilePatch {
  filePath: string;
  action: 'update' | 'create';
  summary: string;
  content: string;
}

export interface AgentStepLog {
  agentId: string;
  agentName: string;
  roleTitle: string;
  summary: string;
}

export interface ProjectMemory {
  projectGoal: string;
  stack: string[];
  conventions: string[];
  decisions: string[];
  recentChanges: string[];
  updatedAt: string;
}

export interface AutonomousPermissions {
  autoApplyPatches: boolean;
  autoCreateFiles: boolean;
  multiAgentCollaboration: boolean;
  autoRadarSelect: boolean;
  autoRadarFailover: boolean;
  autoLearnMemory: boolean;
}

export interface ActionAuditEntry {
  id: string;
  timestamp: string;
  kind: 'patch_applied' | 'file_created' | 'radar_route' | 'memory_learned' | 'team_run';
  summary: string;
}

export interface RadarNetworkResult {
  id: string;
  name: string;
  protocol: ProviderProtocol;
  reachable: boolean;
  envConfigured: boolean;
  latencyMs: number;
  score: number;
  statusLabel: string;
  recommendedModel: string;
}

export interface RadarScanReport {
  scannedAt: string;
  bestNetworkId: string | null;
  results: RadarNetworkResult[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  agentName?: string;
  modelUsed?: string;
  providerName?: string;
  failoverUsed?: boolean;
  mode?: 'build' | 'plan';
  patches?: FilePatch[];
  patchesApplied?: boolean;
  agentSteps?: AgentStepLog[];
  errorFlag?: boolean;
}

export interface CodingSession {
  id: string;
  title: string;
  providerId: string;
  modelId: string;
  agentId: string;
  mode: 'build' | 'plan';
  updatedAt: string;
  messages: ChatMessage[];
}

export type KodaView =
  | 'workspace'
  | 'agents'
  | 'radar'
  | 'plugins'
  | 'permissions'
  | 'sessions';

export interface ThemePalette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  accent: string;
  accentSoft: string;
  accentGlow: string;
  text: string;
  muted: string;
}

export interface FuturisticThemeSpec {
  id: string;
  name: string;
  subtitle: string;
  mode: 'dark' | 'light';
  palette: ThemePalette;
}

export interface UiFontPairSpec {
  id: string;
  name: string;
  styleTag: string;
  displayFamily: string;
  bodyFamily: string;
  sampleHeadline: string;
}

export interface MonoFontSpec {
  id: string;
  name: string;
  family: string;
  description: string;
}

export type PluginCategory = 'estetica' | 'tipografia' | 'produtividade';

export interface VisualPluginSpec {
  id: string;
  name: string;
  category: PluginCategory;
  description: string;
  effectLabel: string;
  hasIntensity?: boolean;
  intensityLabel?: string;
}

export interface VisualEnvironmentSettings {
  themeId: string;
  uiFontPairId: string;
  monoFontId: string;
  editorFontSize: number;
  editorLineHeight: number;
  enabledPlugins: Record<string, boolean>;
  gridOpacity: number;
  glassBlurPx: number;
  glowStrength: number;
}

export interface CodeSymbolItem {
  name: string;
  kind: 'function' | 'interface' | 'type' | 'class' | 'const' | 'heading';
  line: number;
}

export interface CodeDiagnostic {
  severity: 'error' | 'warning' | 'info';
  line: number;
  message: string;
}

