import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Brain,
  Check,
  Cloud,
  Command,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FolderOpen,
  GitCompare,
  Globe,
  History,
  KeyRound,
  Layers,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Plus,
  Radar,
  RefreshCw,
  Rocket,
  RotateCcw,
  Send,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { DRAGAO_DEEP_AGENTS } from '../data/marketCatalog';
import { FUTURISTIC_THEMES } from '../data/themesAndPlugins';
import { extractCodeSymbols, runStaticDiagnostics } from '../utils/codeAnalyzer';
import { computeLineDiff } from '../utils/diff';
import type {
  AIProvider,
  AutonomousPermissions,
  ChatMessage,
  DeepAgentSpec,
  FilePatch,
  HandoffTokenRecord,
  PreviewPublishResult,
  ProjectMemory,
  RadarScanReport,
  VisualEnvironmentSettings,
  WorkspaceFile,
} from '../types/koda';

interface KodaWorkspaceProps {
  files: WorkspaceFile[];
  activeFileId: string;
  onSelectFile: (id: string) => void;
  onUpdateFileContent: (id: string, content: string) => void;
  onCreateFile: (path: string, language: string) => void;
  onDeleteFile: (id: string) => void;
  onResetFiles: () => void;
  providers: AIProvider[];
  envStatus: Record<string, boolean>;
  radarReport: RadarScanReport | null;
  selectedProviderId: string;
  selectedModelId: string;
  onSelectProviderModel: (providerId: string, modelId: string) => void;
  selectedAgent: DeepAgentSpec;
  onSelectAgent: (agent: DeepAgentSpec) => void;
  teamMode: boolean;
  onToggleTeamMode: (value: boolean) => void;
  mode: 'build' | 'plan';
  onChangeMode: (mode: 'build' | 'plan') => void;
  messages: ChatMessage[];
  sessionsCount: number;
  sending: boolean;
  errorMsg: string | null;
  onSendPrompt: (text: string) => Promise<void>;
  onApplyPatches: (messageId: string, patches: FilePatch[]) => void;
  onOpenRadar: () => void;
  onOpenPermissions: () => void;
  onOpenPlugins: () => void;
  onOpenSessions: () => void;
  onOpenCommandPalette: () => void;
  onOpenTokenStudio: () => void;
  onOpenDeployHub: () => void;
  onOpenPCInstaller: () => void;
  onCreateStarterIndexHtml: () => void;
  previewInfo: PreviewPublishResult | null;
  publishingPreview: boolean;
  onPublishPreview: () => Promise<PreviewPublishResult | null>;
  activeHandoffToken: HandoffTokenRecord | null;
  onClearHandoffToken: () => void;
  onSwitchToPioneers: () => void;
  memory: ProjectMemory;
  onUpdateMemory: (next: ProjectMemory) => void;
  onResetMemory: () => void;
  permissions: AutonomousPermissions;
  visualSettings: VisualEnvironmentSettings;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  openedFolderName: string | null;
  folderNotice: string | null;
  onDismissFolderNotice: () => void;
  onTriggerOpenFolder: () => void;
  onOpenBluewhitePortal: () => void;
  onContinueOpenedProject: () => void;
}

export function KodaWorkspace({
  files,
  activeFileId,
  onSelectFile,
  onUpdateFileContent,
  onCreateFile,
  onDeleteFile,
  onResetFiles,
  providers,
  envStatus,
  radarReport,
  selectedProviderId,
  selectedModelId,
  onSelectProviderModel,
  selectedAgent,
  onSelectAgent,
  teamMode,
  onToggleTeamMode,
  mode,
  onChangeMode,
  messages,
  sessionsCount,
  sending,
  errorMsg,
  onSendPrompt,
  onApplyPatches,
  onOpenRadar,
  onOpenPermissions,
  onOpenPlugins,
  onOpenSessions,
  onOpenCommandPalette,
  onOpenTokenStudio,
  onOpenDeployHub,
  onOpenPCInstaller,
  onCreateStarterIndexHtml,
  previewInfo,
  publishingPreview,
  onPublishPreview,
  activeHandoffToken,
  onClearHandoffToken,
  onSwitchToPioneers,
  memory,
  onUpdateMemory,
  onResetMemory,
  permissions,
  visualSettings,
  darkMode,
  onToggleDarkMode,
  openedFolderName,
  folderNotice,
  onDismissFolderNotice,
  onTriggerOpenFolder,
  onOpenBluewhitePortal,
  onContinueOpenedProject,
}: KodaWorkspaceProps) {
  const { user, profile, loginWithGoogle, logout } = useAuth();
  const [centerTab, setCenterTab] = useState<'editor' | 'diff' | 'preview' | 'memory'>('editor');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewNonce, setPreviewNonce] = useState(0);
  const [previewErrors, setPreviewErrors] = useState<string[]>([]);
  const [copiedPreviewUrl, setCopiedPreviewUrl] = useState(false);
  const [previewPatch, setPreviewPatch] = useState<{
    messageId: string;
    patch: FilePatch;
  } | null>(null);

  const [addingFile, setAddingFile] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [copied, setCopied] = useState(false);
  const [promptInput, setPromptInput] = useState('');
  const [newStackInput, setNewStackInput] = useState('');
  const [cursorPos, setCursorPos] = useState<{ line: number; col: number }>({
    line: 1,
    col: 1,
  });

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeFileId) ?? files[0] ?? null,
    [files, activeFileId],
  );

  const enabledProviders = useMemo(
    () => providers.filter((p) => p.enabled && p.models.length > 0),
    [providers],
  );

  const activeProvider = useMemo(
    () =>
      enabledProviders.find((p) => p.id === selectedProviderId) ??
      enabledProviders[0],
    [enabledProviders, selectedProviderId],
  );

  const activeRadarNetwork = useMemo(() => {
    if (!radarReport || !activeProvider) return null;
    return radarReport.results.find((r) => r.id === activeProvider.id) ?? null;
  }, [radarReport, activeProvider]);

  const activeTheme = useMemo(
    () =>
      FUTURISTIC_THEMES.find((t) => t.id === visualSettings.themeId) ??
      FUTURISTIC_THEMES[0],
    [visualSettings.themeId],
  );

  const showActiveLinePlugin = Boolean(visualSettings.enabledPlugins['plugin-active-line']);
  const showSymbolsPlugin = Boolean(visualSettings.enabledPlugins['plugin-code-minimap']);
  const showDiagnosticsPlugin = Boolean(
    visualSettings.enabledPlugins['plugin-syntax-diagnostics'],
  );
  const showCommandPalettePlugin = Boolean(
    visualSettings.enabledPlugins['plugin-command-palette'],
  );
  const showTokenStudioPlugin = Boolean(
    visualSettings.enabledPlugins['plugin-token-studio'] ?? true,
  );

  const symbols = useMemo(() => {
    if (!activeFile || !showSymbolsPlugin) return [];
    return extractCodeSymbols(activeFile.content, activeFile.language);
  }, [activeFile, showSymbolsPlugin]);

  const diagnostics = useMemo(() => {
    if (!activeFile || !showDiagnosticsPlugin) return [];
    return runStaticDiagnostics(activeFile.content, activeFile.language);
  }, [activeFile, showDiagnosticsPlugin]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  // Listen to runtime errors reported by sandboxed preview iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const payload = event.data as { source?: string; message?: string } | null;
      if (!payload || payload.source !== 'dragao-preview' || !payload.message) return;
      setPreviewErrors((prev) =>
        prev.includes(payload.message!) ? prev : [...prev.slice(-4), payload.message!],
      );
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const hasCustomIndexHtml = useMemo(
    () => files.some((f) => f.path === 'index.html' || f.path === 'public/index.html'),
    [files],
  );

  const previewSrcDoc = useMemo(() => {
    const errorHookScript = `<script>
(function(){
  function report(msg){
    try { window.parent.postMessage({ source: 'dragao-preview', message: String(msg) }, '*'); } catch (e) {}
  }
  window.addEventListener('error', function(ev){
    report((ev && ev.message ? ev.message : 'Erro de execucao') + (ev && ev.lineno ? ' (linha ' + ev.lineno + ')' : ''));
  });
  window.addEventListener('unhandledrejection', function(ev){
    report('Promise rejeitada: ' + (ev && ev.reason ? (ev.reason.message || ev.reason) : 'erro desconhecido'));
  });
  var origErr = console.error;
  console.error = function(){
    try { report(Array.prototype.slice.call(arguments).join(' ')); } catch (e) {}
    return origErr.apply(console, arguments);
  };
})();
</script>`;

    const indexFile =
      files.find((f) => f.path === 'index.html') ||
      files.find((f) => f.path === 'public/index.html');

    const cssBlocks = files
      .filter((f) => f.path.endsWith('.css'))
      .map((f) => `<style data-file="${f.path.replace(/"/g, '')}">\n${f.content}\n</style>`)
      .join('\n');

    const jsBlocks = files
      .filter((f) => f.path.endsWith('.js'))
      .map((f) => `<script data-file="${f.path.replace(/"/g, '')}">\n${f.content}\n</script>`)
      .join('\n');

    if (indexFile) {
      let html = indexFile.content;
      if (/<head[^>]*>/i.test(html)) {
        html = html.replace(/<head([^>]*)>/i, `<head$1>${errorHookScript}\n${cssBlocks}`);
      } else {
        html = `${errorHookScript}\n${cssBlocks}\n${html}`;
      }
      if (/<\/body>/i.test(html)) {
        html = html.replace(/<\/body>/i, `${jsBlocks}\n</body>`);
      } else {
        html = `${html}\n${jsBlocks}`;
      }
      return html;
    }

    const escHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const fileCards = files
      .map(
        (f) =>
          `<div class="card"><div class="meta"><strong>${escHtml(f.path)}</strong><span>${escHtml(f.language)} · ${f.content.split('\n').length} linhas</span></div><pre>${escHtml(f.content.slice(0, 650))}${f.content.length > 650 ? '\n...' : ''}</pre></div>`,
      )
      .join('');

    return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
${errorHookScript}
<style>
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #070d1b; color: #e2e8f0; padding: 20px; }
  .banner { border: 1px solid rgba(59,130,246,0.35); background: rgba(15,23,42,0.85); border-radius: 12px; padding: 16px; margin-bottom: 16px; }
  .banner h1 { margin: 0 0 6px; font-size: 16px; color: #f8fafc; }
  .banner p { margin: 0; font-size: 12px; color: #94a3b8; line-height: 1.5; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
  .card { border: 1px solid rgba(51,65,85,0.8); background: rgba(15,23,42,0.7); border-radius: 10px; padding: 12px; }
  .meta { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; color: #60a5fa; margin-bottom: 8px; font-family: monospace; }
  .meta span { color: #94a3b8; }
  pre { margin: 0; font-size: 11px; color: #cbd5e1; white-space: pre-wrap; word-break: break-word; max-height: 180px; overflow: auto; }
</style>
${cssBlocks}
</head>
<body>
  <div class="banner">
    <h1>Pré-visualização do Projeto — DRAGÃO AZUL - BLUE</h1>
    <p>${escHtml(memory.projectGoal)} · Clique em <strong>Criar index.html inicial</strong> na barra superior ou peça aos agentes para construir sua página Web.</p>
  </div>
  <div class="grid">${fileCards}</div>
  ${jsBlocks}
</body>
</html>`;
  }, [files, memory.projectGoal, previewNonce]);

  const diffResult = useMemo(() => {
    if (!previewPatch) return null;
    const targetFile = files.find((f) => f.path === previewPatch.patch.filePath);
    const original = targetFile ? targetFile.content : '';
    return computeLineDiff(original, previewPatch.patch.content);
  }, [files, previewPatch]);

  const jumpToLine = (targetLine: number) => {
    if (!activeFile || !editorRef.current) return;
    const lines = activeFile.content.split('\n');
    const clampedLine = Math.max(1, Math.min(targetLine, lines.length));
    let charIndex = 0;
    for (let i = 0; i < clampedLine - 1; i++) {
      charIndex += lines[i].length + 1;
    }
    const el = editorRef.current;
    el.focus();
    el.setSelectionRange(charIndex, charIndex + (lines[clampedLine - 1]?.length || 0));
    setCursorPos({ line: clampedLine, col: 1 });
  };

  const syncCursorTelemetry = () => {
    const el = editorRef.current;
    if (!el || !activeFile) return;
    const pos = el.selectionStart || 0;
    const textBefore = activeFile.content.slice(0, pos);
    const split = textBefore.split('\n');
    setCursorPos({
      line: split.length,
      col: (split[split.length - 1]?.length || 0) + 1,
    });
  };

  const handleCreateFileSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newFilePath.trim();
    if (!cleaned) return;
    const ext = cleaned.split('.').pop()?.toLowerCase() || '';
    const langMap: Record<string, string> = {
      ts: 'TypeScript',
      tsx: 'TypeScript',
      js: 'JavaScript',
      jsx: 'JavaScript',
      html: 'HTML',
      htm: 'HTML',
      py: 'Python',
      go: 'Go',
      rs: 'Rust',
      md: 'Markdown',
      json: 'JSON',
      css: 'CSS',
    };
    onCreateFile(cleaned, langMap[ext] || 'TypeScript');
    setNewFilePath('');
    setAddingFile(false);
    setCenterTab('editor');
  };

  const handleCopy = () => {
    if (!activeFile) return;
    navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleExportProject = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      workspace: 'DRAGÃO AZUL - BLUE',
      memory,
      files: files.map((f) => ({ path: f.path, language: f.language, content: f.content })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'dragao-azul-projeto.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleSend = async (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed || sending) return;
    setPromptInput('');
    await onSendPrompt(trimmed);
  };

  const handleModelDropdownChange = (composite: string) => {
    const sepIdx = composite.indexOf('::');
    if (sepIdx === -1) return;
    const provId = composite.slice(0, sepIdx);
    const modId = composite.slice(sepIdx + 2);
    onSelectProviderModel(provId, modId);
  };

  const handleAddStackItem = (e: FormEvent) => {
    e.preventDefault();
    const val = newStackInput.trim();
    if (!val) return;
    if (!memory.stack.includes(val)) {
      onUpdateMemory({
        ...memory,
        stack: [...memory.stack, val],
        updatedAt: new Date().toISOString(),
      });
    }
    setNewStackInput('');
  };

  const isSelectedProviderReady =
    activeProvider?.protocol === 'ollama' ||
    Boolean(activeProvider && envStatus[activeProvider.envVarName]);

  const lineCount = activeFile ? activeFile.content.split('\n').length : 1;
  const memoryInsightsCount =
    memory.decisions.length + memory.recentChanges.length + memory.conventions.length;
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;

  return (
    <div className="flex-1 max-w-[1600px] w-full mx-auto flex flex-col lg:flex-row min-h-[calc(100vh-3.5rem)]">
      {/* PANE 1: LEFT EXPLORER, 4 DEEP AGENTS & EVOLVING MEMORY */}
      <aside className="w-full lg:w-[258px] shrink-0 border-b lg:border-b-0 lg:border-r dragao-surface dragao-glass flex flex-col justify-between">
        <div className="p-3.5 space-y-5">
          {/* Files Section */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 px-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Arquivos
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onTriggerOpenFolder}
                  title="Abrir uma pasta do computador para continuar o projeto"
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  Pasta
                </button>
                <button
                  type="button"
                  onClick={() => setAddingFile((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Novo
                </button>
              </div>
            </div>

            {openedFolderName && (
              <div className="mx-1 px-2.5 py-2 rounded-lg border border-sky-500/35 bg-sky-500/10 space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-[11px] font-mono text-sky-800 dark:text-sky-200">
                  <span className="truncate">Pasta: {openedFolderName}</span>
                </div>
                <button
                  type="button"
                  onClick={onContinueOpenedProject}
                  className="dragao-accent-btn w-full px-2 py-1 rounded text-[11px] font-medium flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3 h-3" />
                  Avançar projeto
                </button>
              </div>
            )}

            {addingFile && (
              <form onSubmit={handleCreateFileSubmit} className="px-1 py-1 space-y-1.5">
                <input
                  type="text"
                  autoFocus
                  value={newFilePath}
                  onChange={(e) => setNewFilePath(e.target.value)}
                  placeholder="src/novoArquivo.ts"
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAddingFile(false)}
                    className="px-2 py-1 text-[11px] text-slate-500"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="dragao-accent-btn px-2.5 py-1 text-[11px] font-medium rounded"
                  >
                    Criar
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-0.5">
              {files.map((file) => {
                const isActive = activeFile?.id === file.id;
                return (
                  <div
                    key={file.id}
                    className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-md text-xs font-mono transition-colors ${
                      isActive
                        ? 'bg-blue-500/15 text-blue-600 dark:text-blue-300 font-medium'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-500/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectFile(file.id);
                        setCenterTab('editor');
                      }}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left"
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                      <span className="truncate">{file.path}</span>
                    </button>
                    {files.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteFile(file.id)}
                        title={`Remover ${file.path}`}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-500 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* DRAGÃO AZUL 4 Deep Agents Section */}
          <div className="space-y-2 pt-3 border-t border-slate-200/70 dark:border-slate-800/80">
            <div className="flex items-center justify-between px-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Agentes DRAGÃO AZUL
              </span>
            </div>

            <button
              type="button"
              onClick={() => onToggleTeamMode(!teamMode)}
              className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between gap-2 border ${
                teamMode
                  ? 'dragao-accent-btn border-transparent dragao-glow-active'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-500/10'
              }`}
            >
              <span className="flex items-center gap-1.5 truncate">
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Pioneiros (4 Agentes)</span>
              </span>
              <span className="font-mono text-[11px] opacity-90">
                {teamMode ? 'ON' : 'OFF'}
              </span>
            </button>

            <div className="space-y-0.5">
              {DRAGAO_DEEP_AGENTS.map((agent) => {
                const active = !teamMode && selectedAgent.id === agent.id;
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => {
                      onToggleTeamMode(false);
                      onSelectAgent(agent);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-slate-900 dark:bg-slate-800 text-white'
                        : teamMode
                          ? 'text-blue-700 dark:text-blue-300/90 hover:bg-slate-500/10'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-500/10 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono opacity-60 mr-1.5">0{agent.stageOrder}</span>
                      {agent.shortLabel}
                    </span>
                    <span className="text-[11px] font-mono opacity-60">{agent.defaultMode}</span>
                  </button>
                );
              })}
            </div>

            {showTokenStudioPlugin && (
              <button
                type="button"
                onClick={onOpenTokenStudio}
                className="w-full px-2.5 py-1.5 rounded-md text-[11px] font-medium text-blue-600 dark:text-blue-400 border border-blue-500/30 hover:bg-blue-500/10 transition-colors flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Gerar Token / Trocar IA</span>
                </span>
              </button>
            )}
          </div>

          {/* Evolving Project Memory & Quick Shortcuts */}
          <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-1.5 dragao-zen-subtle">
            <button
              type="button"
              onClick={() => setCenterTab('memory')}
              className={`w-full text-left p-2.5 rounded-lg border transition-colors space-y-1 ${
                centerTab === 'memory'
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-slate-200/70 dark:border-slate-800 hover:bg-slate-500/10'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-900 dark:text-white">
                <span className="flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-blue-500" />
                  Memória Evolutiva
                </span>
                <span className="font-mono tabular-nums text-[11px] text-blue-600 dark:text-blue-400">
                  {memoryInsightsCount}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                {memory.projectGoal}
              </p>
            </button>

            <button
              type="button"
              onClick={onOpenSessions}
              className="w-full text-left px-2.5 py-1.5 rounded-md text-[11px] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-500/10 transition-colors flex items-center justify-between"
            >
              <span className="flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                Histórico de sessões
              </span>
              <span className="font-mono tabular-nums">{sessionsCount}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPlugins}
              className="w-full text-left px-2.5 py-1.5 rounded-md text-[11px] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-500/10 transition-colors flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Palette className="w-3.5 h-3.5 shrink-0" />
                Tema visual
              </span>
              <span className="font-mono text-blue-600 dark:text-blue-400 truncate max-w-[110px]">
                {activeTheme.name.split(' ')[0]}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenPermissions}
              className="w-full text-left px-2.5 py-1.5 rounded-md text-[11px] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-500/10 transition-colors flex items-center justify-between"
            >
              <span>Autonomia</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">
                {permissions.autoApplyPatches ? 'Auto-Patch ON' : 'Manual'}
              </span>
            </button>
          </div>
        </div>

        {/* Left Rail Footer: Portal 3D, PC Setup, Deploy & Account Sync */}
        <div className="p-3.5 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2">
          <button
            type="button"
            onClick={onOpenBluewhitePortal}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium text-sky-700 dark:text-sky-300 border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5" />
              <span>Portal Bluewhite Céu 3D</span>
            </span>
            <Sparkles className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenPCInstaller}
            className="dragao-accent-btn w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5" />
              <span>Instalar no PC / Setup</span>
            </span>
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenDeployHub}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium text-blue-600 dark:text-blue-400 border border-blue-500/35 hover:bg-blue-500/10 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              <span>Servidores &amp; Push</span>
            </span>
            <Rocket className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-500/10 transition-colors"
          >
            <span>{darkMode ? 'Tema escuro' : 'Tema claro'}</span>
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          {user && profile ? (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                    {profile.displayName}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    Sincronizado
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Sair"
                aria-label="Sair"
                className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-slate-500/10"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={loginWithGoogle}
              className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-500/10 transition-colors"
            >
              Sincronizar com Google
            </button>
          )}
        </div>
      </aside>

      {/* PANE 2: CENTER CODE EDITOR, DIFF VIEWER & PROJECT MEMORY */}
      <section className="flex-1 min-w-0 flex flex-col border-b lg:border-b-0 lg:border-r dragao-surface">
        {/* File & Mode Toolbar */}
        <div className="px-4 py-2.5 border-b border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 dragao-surface-alt">
          <div className="flex items-center gap-3 min-w-0">
            {centerTab === 'memory' ? (
              <span className="text-xs font-medium text-slate-900 dark:text-white">
                Inteligência Evolutiva do Projeto
              </span>
            ) : (
              activeFile && (
                <div className="flex items-center gap-2 text-xs min-w-0">
                  <span className="font-mono font-medium text-slate-900 dark:text-white truncate">
                    {activeFile.path}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">{activeFile.language}</span>
                </div>
              )
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-0.5 dragao-surface border rounded-md">
              <button
                type="button"
                onClick={() => setCenterTab('editor')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                  centerTab === 'editor'
                    ? 'dragao-accent-btn'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Editor
              </button>
              <button
                type="button"
                onClick={() => setCenterTab('preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                  centerTab === 'preview'
                    ? 'dragao-accent-btn'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Eye className="w-3 h-3" />
                Prévia
              </button>
              {previewPatch && (
                <button
                  type="button"
                  onClick={() => setCenterTab('diff')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                    centerTab === 'diff'
                      ? 'dragao-accent-btn'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Diff sugerido
                </button>
              )}
              <button
                type="button"
                onClick={() => setCenterTab('memory')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors tabular-nums ${
                  centerTab === 'memory'
                    ? 'dragao-accent-btn'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Memória ({memoryInsightsCount})
              </button>
            </div>

            {showCommandPalettePlugin && (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                title="Abrir Paleta de Comandos (Ctrl+K)"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-500/10"
              >
                <Command className="w-3.5 h-3.5" />
                Comandos
              </button>
            )}

            {showTokenStudioPlugin && (
              <button
                type="button"
                onClick={onOpenTokenStudio}
                title="Gerador de Tokens & Revezamento de IAs"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-blue-600 dark:text-blue-400 border border-blue-500/40 rounded-md hover:bg-blue-500/10"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Tokens
              </button>
            )}

            {centerTab === 'editor' && (
              <>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-500/10"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>

                <button
                  type="button"
                  onClick={handleExportProject}
                  title="Exportar workspace em JSON"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-500/10"
                >
                  <Download className="w-3 h-3" />
                  Exportar
                </button>

                <button
                  type="button"
                  onClick={onResetFiles}
                  title="Restaurar arquivos iniciais"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-500/10"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restaurar
                </button>
              </>
            )}
          </div>
        </div>

        {/* Folder Loaded Notice Banner */}
        {folderNotice && (
          <div className="px-4 py-2 border-b border-sky-500/35 bg-sky-500/10 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900 dark:text-sky-100">
            <div className="flex items-center gap-2 min-w-0">
              <FolderOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="truncate">{folderNotice}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onContinueOpenedProject}
                className="dragao-accent-btn px-2.5 py-1 rounded text-[11px] font-medium"
              >
                Avançar com Pioneiros
              </button>
              <button
                type="button"
                onClick={onDismissFolderNotice}
                aria-label="Fechar aviso da pasta"
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Plugin: Code Symbols Outline Bar */}
        {centerTab === 'editor' && showSymbolsPlugin && symbols.length > 0 && (
          <div className="px-4 py-2 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center gap-3 overflow-x-auto text-[11px] dragao-surface">
            <span className="text-slate-500 dark:text-slate-400 shrink-0 font-medium">
              Símbolos:
            </span>
            {symbols.map((sym, idx) => (
              <button
                key={`${sym.name}-${idx}`}
                type="button"
                onClick={() => jumpToLine(sym.line)}
                className="font-mono text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                {sym.name}
                <span className="text-slate-400 ml-1 tabular-nums">:{sym.line}</span>
              </button>
            ))}
          </div>
        )}

        {/* Center Canvas Content */}
        {centerTab === 'memory' ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-slate-800">
              <div>
                <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
                  Memória Evolutiva do DRAGÃO AZUL - BLUE
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Os 4 agentes registram automaticamente a stack, convenções e decisões arquiteturais conforme o projeto evolui.
                </p>
              </div>
              <button
                type="button"
                onClick={onResetMemory}
                className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-500/10 shrink-0"
              >
                Reiniciar memória
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Objetivo principal do projeto
              </label>
              <textarea
                rows={2}
                value={memory.projectGoal}
                onChange={(e) =>
                  onUpdateMemory({
                    ...memory,
                    projectGoal: e.target.value,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Stack técnica reconhecida
                </h3>
                <form onSubmit={handleAddStackItem} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newStackInput}
                    onChange={(e) => setNewStackInput(e.target.value)}
                    placeholder="Adicionar tecnologia..."
                    className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="dragao-accent-btn px-2.5 py-1 text-xs font-medium rounded"
                  >
                    +
                  </button>
                </form>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-mono text-slate-700 dark:text-slate-300">
                {memory.stack.map((tech) => (
                  <span key={tech} className="inline-flex items-center gap-1.5">
                    <span>{tech}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMemory({
                          ...memory,
                          stack: memory.stack.filter((s) => s !== tech),
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      aria-label={`Remover ${tech}`}
                      className="text-slate-400 hover:text-red-500"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-xl border p-4 space-y-2.5 dragao-surface-alt">
                <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Convenções aprendidas ({memory.conventions.length})
                </h3>
                {memory.conventions.length === 0 ? (
                  <p className="text-xs text-slate-500">Nenhuma convenção registrada ainda.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {memory.conventions.map((conv, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono text-blue-500">·</span>
                        <span>{conv}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border p-4 space-y-2.5 dragao-surface-alt">
                <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Decisões arquiteturais ({memory.decisions.length})
                </h3>
                {memory.decisions.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    As decisões surgem automaticamente ao concluir tarefas com os agentes.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {memory.decisions.map((dec, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono text-emerald-500">·</span>
                        <span>{dec}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="rounded-xl border p-4 space-y-2.5 dragao-surface-alt">
              <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Evolução recente do projeto ({memory.recentChanges.length})
              </h3>
              {memory.recentChanges.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nenhum marco concluído ainda nesta linha do tempo.
                </p>
              ) : (
                <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {memory.recentChanges.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono tabular-nums text-slate-400">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        ) : centerTab === 'preview' ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Preview Controls Bar */}
            <div className="px-4 py-2.5 dragao-surface-alt border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1 p-0.5 dragao-surface border rounded-md">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  title="Desktop"
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded ${
                    previewViewport === 'desktop'
                      ? 'dragao-accent-btn'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Monitor className="w-3 h-3" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('tablet')}
                  title="Tablet (768px)"
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded ${
                    previewViewport === 'tablet'
                      ? 'dragao-accent-btn'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Tablet className="w-3 h-3" />
                  Tablet
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  title="Mobile (390px)"
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded ${
                    previewViewport === 'mobile'
                      ? 'dragao-accent-btn'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Smartphone className="w-3 h-3" />
                  Mobile
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!hasCustomIndexHtml && (
                  <button
                    type="button"
                    onClick={() => {
                      onCreateStarterIndexHtml();
                      setPreviewNonce((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-500/10"
                  >
                    <Plus className="w-3 h-3" />
                    Criar index.html inicial
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setPreviewErrors([]);
                    setPreviewNonce((n) => n + 1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-500/10"
                >
                  <RefreshCw className="w-3 h-3" />
                  Atualizar
                </button>

                <button
                  type="button"
                  disabled={publishingPreview}
                  onClick={onPublishPreview}
                  className="dragao-accent-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md disabled:opacity-50"
                >
                  <Globe className="w-3 h-3" />
                  {publishingPreview
                    ? 'Publicando...'
                    : previewInfo
                      ? 'Sincronizar link na rede'
                      : 'Publicar link ao vivo'}
                </button>

                {previewInfo && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const url = previewInfo.previewUrl.startsWith('http')
                          ? previewInfo.previewUrl
                          : `${window.location.origin}${previewInfo.previewUrl}`;
                        navigator.clipboard.writeText(url);
                        setCopiedPreviewUrl(true);
                        setTimeout(() => setCopiedPreviewUrl(false), 1600);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-500/10"
                    >
                      {copiedPreviewUrl ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      {copiedPreviewUrl ? 'Copiado' : 'Copiar URL'}
                    </button>
                    <a
                      href={previewInfo.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 border border-blue-500/40 rounded-md hover:bg-blue-500/10"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Abrir
                    </a>
                  </>
                )}
              </div>
            </div>

            {previewErrors.length > 0 && (
              <div className="px-4 py-2 border-b border-red-500/35 bg-red-500/10 flex flex-wrap items-center justify-between gap-2 text-xs text-red-700 dark:text-red-300">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate font-mono">{previewErrors[previewErrors.length - 1]}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSendPrompt(
                      `Corrija este erro capturado na pré-visualização ao vivo do projeto: ${previewErrors.join(' | ')}`,
                    )
                  }
                  className="px-2.5 py-1 text-[11px] font-medium rounded bg-red-600 text-white hover:bg-red-700 shrink-0"
                >
                  Corrigir com DRAGÃO AZUL
                </button>
              </div>
            )}

            <div className="flex-1 overflow-auto p-3 dragao-surface flex justify-center">
              <div
                className="h-full min-h-[440px] rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white overflow-hidden transition-all"
                style={{
                  width:
                    previewViewport === 'mobile'
                      ? '390px'
                      : previewViewport === 'tablet'
                        ? '768px'
                        : '100%',
                  maxWidth: '100%',
                }}
              >
                <iframe
                  key={previewNonce}
                  title="Pré-visualização ao vivo DRAGÃO AZUL"
                  sandbox="allow-scripts"
                  srcDoc={previewSrcDoc}
                  className="w-full h-full min-h-[440px] border-0"
                />
              </div>
            </div>
          </div>
        ) : centerTab === 'diff' && previewPatch && diffResult ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 dragao-surface-alt border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <span className="font-mono font-medium text-slate-900 dark:text-white">
                  {previewPatch.patch.filePath}
                </span>
                <span className="mx-2 text-slate-400">·</span>
                <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  +{diffResult.additions}
                </span>
                <span className="mx-1 text-slate-400">/</span>
                <span className="font-mono tabular-nums text-red-600 dark:text-red-400">
                  -{diffResult.deletions}
                </span>
                <span className="ml-3 text-slate-600 dark:text-slate-400">
                  {previewPatch.patch.summary}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  onApplyPatches(previewPatch.messageId, [previewPatch.patch]);
                  setCenterTab('editor');
                  setPreviewPatch(null);
                }}
                className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition-colors"
              >
                Aplicar no editor
              </button>
            </div>

            <div className="flex-1 overflow-auto font-mono text-xs py-2 dragao-surface">
              {diffResult.lines.map((line, idx) => (
                <div
                  key={idx}
                  className={`flex px-4 py-0.5 whitespace-pre ${
                    line.type === 'added'
                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                      : line.type === 'removed'
                        ? 'bg-red-500/15 text-red-800 dark:text-red-200'
                        : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="w-8 shrink-0 text-right pr-2 opacity-45 select-none tabular-nums">
                    {line.oldLineNumber ?? ''}
                  </span>
                  <span className="w-8 shrink-0 text-right pr-3 opacity-45 select-none tabular-nums">
                    {line.newLineNumber ?? ''}
                  </span>
                  <span className="w-4 shrink-0 select-none">
                    {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                  </span>
                  <span>{line.text}</span>
                </div>
              ))}
            </div>
          </div>
        ) : activeFile ? (
          <>
            <div className="flex-1 flex overflow-auto dragao-editor-input dragao-surface dragao-glow-focus">
              <div
                aria-hidden="true"
                className="py-4 px-3 text-right select-none text-slate-400 dark:text-slate-600 border-r border-slate-200/60 dark:border-slate-800/70 tabular-nums shrink-0"
              >
                {Array.from({ length: lineCount }, (_, idx) => {
                  const ln = idx + 1;
                  const isActiveLn = showActiveLinePlugin && cursorPos.line === ln;
                  return (
                    <div
                      key={idx}
                      className={isActiveLn ? 'text-blue-500 font-semibold' : undefined}
                    >
                      {ln}
                    </div>
                  );
                })}
              </div>
              <textarea
                ref={editorRef}
                spellCheck={false}
                aria-label={`Editor de código para ${activeFile.path}`}
                value={activeFile.content}
                onChange={(e) => {
                  onUpdateFileContent(activeFile.id, e.target.value);
                  syncCursorTelemetry();
                }}
                onClick={syncCursorTelemetry}
                onKeyUp={syncCursorTelemetry}
                className="flex-1 min-h-[420px] p-4 bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none resize-none dragao-editor-input"
              />
            </div>

            {/* Real Static Diagnostics Bar */}
            {showDiagnosticsPlugin && diagnostics.length > 0 && (
              <div className="px-4 py-2 border-t border-slate-200/70 dark:border-slate-800 dragao-surface-alt space-y-1 max-h-28 overflow-y-auto">
                {diagnostics.slice(0, 4).map((diag, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => jumpToLine(diag.line)}
                    className="w-full text-left flex items-center gap-2 text-xs hover:underline"
                  >
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 ${
                        diag.severity === 'error'
                          ? 'text-red-500'
                          : diag.severity === 'warning'
                            ? 'text-amber-500'
                            : 'text-blue-500'
                      }`}
                    />
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Ln {diag.line}
                    </span>
                    <span className="text-slate-800 dark:text-slate-200 truncate">
                      {diag.message}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Real Cursor & Static Check Footer */}
            {(showActiveLinePlugin || showDiagnosticsPlugin) && (
              <div className="px-4 py-1.5 border-t border-slate-200/70 dark:border-slate-800/80 dragao-surface-alt flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  {showActiveLinePlugin && (
                    <>
                      <span>
                        Ln {cursorPos.line}, Col {cursorPos.col}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{lineCount} linhas</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeFile.content.length} caracteres</span>
                    </>
                  )}
                </div>
                {showDiagnosticsPlugin && (
                  <span
                    className={
                      errorCount > 0
                        ? 'text-red-500'
                        : diagnostics.length > 0
                          ? 'text-amber-500'
                          : 'text-emerald-500'
                    }
                  >
                    {diagnostics.length === 0
                      ? 'Validação estática: sem falhas'
                      : `${errorCount} erros · ${diagnostics.length} apontamentos`}
                  </span>
                )}
              </div>
            )}
          </>
        ) : null}
      </section>

      {/* PANE 3: RIGHT OPENCODE-STYLE MULTI-AGENT CHAT & PATCH STREAM */}
      <section className="w-full lg:w-[450px] xl:w-[490px] shrink-0 flex flex-col dragao-surface dragao-glass">
        {/* Radar Network + Model + Mode Header */}
        <div className="p-3.5 border-b border-slate-200/70 dark:border-slate-800/80 space-y-2.5 dragao-surface">
          <div className="flex items-center justify-between gap-2">
            <select
              aria-label="Selecionar rede e modelo de mercado"
              value={`${selectedProviderId}::${selectedModelId}`}
              onChange={(e) => handleModelDropdownChange(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {enabledProviders.map((prov) => (
                <optgroup key={prov.id} label={prov.name}>
                  {prov.models.map((mod) => (
                    <option key={`${prov.id}::${mod.id}`} value={`${prov.id}::${mod.id}`}>
                      {prov.name} — {mod.id}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenRadar}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-500/10 whitespace-nowrap shrink-0"
            >
              <Radar className="w-3.5 h-3.5" />
              Radar
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                {teamMode
                  ? 'Pioneiros DRAGÃO AZUL'
                  : activeHandoffToken
                    ? 'IA Externa em Continuação'
                    : selectedAgent.name}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  isSelectedProviderReady
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }
              >
                {isSelectedProviderReady
                  ? activeRadarNetwork
                    ? `${activeRadarNetwork.latencyMs} ms`
                    : activeProvider?.protocol === 'ollama'
                      ? 'Local'
                      : 'Pronto'
                  : `Falta ${activeProvider?.envVarName}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!teamMode && (
                <button
                  type="button"
                  onClick={onSwitchToPioneers}
                  className="px-2 py-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 border border-blue-500/35 rounded hover:bg-blue-500/10"
                >
                  4 Pioneiros
                </button>
              )}

              {showTokenStudioPlugin && (
                <button
                  type="button"
                  onClick={onOpenTokenStudio}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-500/10"
                >
                  <ArrowRightLeft className="w-3 h-3" />
                  Trocar IA
                </button>
              )}

              {/* Build / Plan OpenCode Mode Switch */}
              <div className="flex items-center gap-0.5 p-0.5 dragao-surface-alt border rounded-md shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeMode('build')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                    mode === 'build'
                      ? 'dragao-accent-btn'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Build
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMode('plan')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                    mode === 'plan'
                      ? 'bg-slate-900 dark:bg-slate-700 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Plan
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Conversation Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="py-6 space-y-4">
              <div className="space-y-1.5">
                <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
                  DRAGÃO AZUL - BLUE pronto para evoluir seu projeto
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {teamMode
                    ? 'Os 4 agentes profundos (Architect, Core, Shield e Forge) vão cooperar entre si para implementar, auditar, testar e aprender com o código.'
                    : `Agente dedicado ativo: ${selectedAgent.name} (${selectedAgent.roleTitle}).`}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Comandos sugeridos para {activeFile?.path || 'o workspace'}
                </p>
                {[
                  'Evolua o projeto completo: valide entradas, corrija falhas de borda e crie testes unitários completos.',
                  selectedAgent.recommendedPrompt,
                  'Refatore os módulos atuais aplicando boas práticas de tipos e registre as convenções na memória.',
                ].map((suggestion, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSendPrompt(suggestion)}
                    className="w-full text-left p-2.5 rounded-lg border dragao-surface-alt hover:border-blue-500/60 text-xs text-slate-700 dark:text-slate-300 transition-colors flex items-start gap-2 dragao-glow-focus"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                    <span>{suggestion}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl border p-3.5 space-y-3 ${
                  msg.role === 'user'
                    ? 'border-blue-500/30 bg-blue-500/10 ml-6'
                    : msg.errorFlag
                      ? 'border-red-500/40 bg-red-500/10 mr-2'
                      : 'dragao-surface-alt mr-2'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {msg.role === 'user' ? 'Você' : msg.agentName || 'DRAGÃO AZUL'}
                  </span>
                  {msg.modelUsed && (
                    <span className="font-mono truncate">
                      {msg.providerName ? `${msg.providerName} · ` : ''}
                      {msg.modelUsed}
                    </span>
                  )}
                </div>

                {msg.failoverUsed && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    Radar redirecionou automaticamente para a rota saudável principal.
                  </p>
                )}

                {msg.handoffStage === 'external-continuation' && (
                  <p className="text-[11px] font-mono text-blue-600 dark:text-blue-400">
                    Continuação executada via Token de Continuidade
                  </p>
                )}

                {/* Sequential 4-Agent Steps Trace */}
                {msg.agentSteps && msg.agentSteps.length > 0 && (
                  <div className="rounded-lg dragao-surface border p-2.5 space-y-2">
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Pipeline cooperativo ({msg.agentSteps.length} etapas)
                    </p>
                    <div className="space-y-1.5">
                      {msg.agentSteps.map((step, idx) => (
                        <div key={`${step.agentId}-${idx}`} className="text-[11px] leading-snug">
                          <span className="font-mono font-medium text-blue-600 dark:text-blue-400">
                            {step.agentName}
                          </span>
                          <span className="text-slate-400 mx-1">·</span>
                          <span className="text-slate-500 dark:text-slate-400">{step.roleTitle}:</span>{' '}
                          <span className="text-slate-700 dark:text-slate-300">{step.summary}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {msg.content}
                </div>

                {msg.errorFlag && activeProvider?.id !== 'google-gemini' && (
                  <button
                    type="button"
                    onClick={() => onSelectProviderModel('google-gemini', 'gemini-4-hydrogen')}
                    className="dragao-accent-btn px-3 py-1.5 text-xs font-medium rounded-md"
                  >
                    Alternar para Google Gemini (Ativo)
                  </button>
                )}

                {/* Multi-File Patches List */}
                {msg.patches && msg.patches.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                        Alterações ({msg.patches.length}{' '}
                        {msg.patches.length === 1 ? 'arquivo' : 'arquivos'})
                      </span>

                      {msg.patchesApplied ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                          <Check className="w-3.5 h-3.5" />
                          Aplicado no workspace
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onApplyPatches(msg.id, msg.patches!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                        >
                          <Check className="w-3 h-3" />
                          Aplicar todos
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {msg.patches.map((patch, idx) => (
                        <div
                          key={`${patch.filePath}-${idx}`}
                          className="p-2 rounded-lg dragao-surface border flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="font-mono font-medium text-slate-900 dark:text-white truncate">
                                {patch.filePath}
                              </span>
                              <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400 shrink-0">
                                {patch.action === 'create' ? 'novo' : 'editar'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {patch.summary}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setPreviewPatch({ messageId: msg.id, patch });
                              setCenterTab('diff');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-500/10 shrink-0"
                          >
                            <GitCompare className="w-3 h-3" />
                            Diff
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {msg.role === 'assistant' && !msg.errorFlag && (msg.tokenUsage || (showTokenStudioPlugin && msg.agentSteps && msg.agentSteps.length >= 4)) && (
                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {msg.tokenUsage ? (
                      <span>
                        {msg.tokenUsage.totalTokens} tokens · entrada {msg.tokenUsage.promptTokens} / saída {msg.tokenUsage.outputTokens}
                        {msg.tokenUsage.savedTokensEstimate > 0
                          ? ` · -${msg.tokenUsage.savedTokensEstimate} economizados`
                          : ''}
                      </span>
                    ) : (
                      <span />
                    )}

                    {showTokenStudioPlugin && msg.agentSteps && msg.agentSteps.length >= 4 && (
                      <button
                        type="button"
                        onClick={onOpenTokenStudio}
                        className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-sans font-medium"
                      >
                        <ArrowRightLeft className="w-3 h-3" />
                        Passar bastão para outra IA
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="rounded-xl border dragao-surface-alt p-3.5 mr-2 text-xs text-slate-500 dark:text-slate-400 space-y-1">
              <p className="font-medium text-slate-800 dark:text-slate-200">
                {teamMode
                  ? 'Coordenando os 4 Agentes Profundos do DRAGÃO AZUL...'
                  : `Consultando ${selectedAgent.name}...`}
              </p>
              <p className="font-mono text-[11px]">
                Rota: {activeProvider?.name} · {selectedModelId}
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Prompt Composer */}
        <form
          onSubmit={handleSend}
          className="p-3.5 border-t border-slate-200/70 dark:border-slate-800/80 dragao-surface space-y-2"
        >
          {activeHandoffToken && (
            <div className="px-2.5 py-1.5 rounded-md border border-blue-500/35 bg-blue-500/10 flex items-center justify-between gap-2 text-[11px]">
              <span className="font-mono tabular-nums text-blue-700 dark:text-blue-300 truncate">
                Token {activeHandoffToken.tokenCode} anexado · ~{activeHandoffToken.estimatedTokens} tokens
              </span>
              <button
                type="button"
                onClick={onClearHandoffToken}
                className="text-slate-500 hover:text-red-500 shrink-0"
              >
                Remover
              </button>
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-mono truncate">
              Contexto: @{activeFile?.path || 'workspace'}
              {visualSettings.compactContextTokens ? ' · Economia ON' : ''}
            </span>
            <span>Enter envia · Shift+Enter quebra linha</span>
          </div>

          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                teamMode
                  ? `Comande a Equipe DRAGÃO AZUL (${mode})...`
                  : `Peça algo a ${selectedAgent.shortLabel} (${mode})...`
              }
              className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none dragao-glow-focus"
            />
            <button
              type="submit"
              disabled={sending || !promptInput.trim()}
              aria-label="Enviar instrução"
              className="dragao-accent-btn px-3.5 py-2.5 disabled:opacity-50 rounded-lg shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
