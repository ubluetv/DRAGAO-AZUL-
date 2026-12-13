import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  GitBranch,
  Globe,
  Monitor,
  RefreshCw,
  Rocket,
  Server,
  Sparkles,
} from 'lucide-react';
import {
  fetchDeployTargets,
  generateDeployConfigFile,
  pushToDeployTarget,
} from '../services/kodaService';
import type {
  DeployPushResult,
  DeployTargetId,
  DeployTargetStatus,
  PreviewPublishResult,
  WorkspaceFile,
} from '../types/koda';

interface DeployHubViewProps {
  files: WorkspaceFile[];
  previewInfo: PreviewPublishResult | null;
  publishingPreview: boolean;
  onPublishPreview: () => Promise<PreviewPublishResult | null>;
  onCreateStarterIndexHtml: () => void;
  onCreateOrUpdateFile: (path: string, language: string, content: string) => void;
  onOpenPCInstaller: () => void;
  onAskPioneersPrepareDeploy: () => void;
}

export function DeployHubView({
  files,
  previewInfo,
  publishingPreview,
  onPublishPreview,
  onCreateStarterIndexHtml,
  onCreateOrUpdateFile,
  onOpenPCInstaller,
  onAskPioneersPrepareDeploy,
}: DeployHubViewProps) {
  const [targets, setTargets] = useState<DeployTargetStatus[]>([]);
  const [loadingTargets, setLoadingTargets] = useState(true);
  const [targetsError, setTargetsError] = useState<string | null>(null);

  // Non-secret destination metadata only (tokens live strictly in server-side process.env)
  const [repoOwner, setRepoOwner] = useState('');
  const [repoName, setRepoName] = useState('dragao-azul-projeto');
  const [branch, setBranch] = useState('main');
  const [commitMessage, setCommitMessage] = useState('feat: atualizar projeto via DRAGÃO AZUL - BLUE');
  const [projectName, setProjectName] = useState('dragao-azul-app');
  const [renderServiceId, setRenderServiceId] = useState('');
  const [netlifySiteId, setNetlifySiteId] = useState('');

  const [pushingTargetId, setPushingTargetId] = useState<DeployTargetId | null>(null);
  const [pushResults, setPushResults] = useState<Record<string, DeployPushResult>>({});
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [generatedNote, setGeneratedNote] = useState<string | null>(null);

  const loadTargets = useCallback(async () => {
    setLoadingTargets(true);
    setTargetsError(null);
    try {
      const list = await fetchDeployTargets();
      setTargets(list);
    } catch (err) {
      setTargetsError(
        err instanceof Error ? err.message : 'Erro ao consultar servidores de internet.',
      );
    } finally {
      setLoadingTargets(false);
    }
  }, []);

  useEffect(() => {
    loadTargets();
  }, [loadTargets]);

  const hasCustomIndexHtml = files.some(
    (f) => f.path === 'index.html' || f.path === 'public/index.html',
  );

  const handleCopyPreviewUrl = () => {
    if (!previewInfo) return;
    const fullUrl =
      previewInfo.previewUrl.startsWith('http')
        ? previewInfo.previewUrl
        : `${window.location.origin}${previewInfo.previewUrl}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handlePush = async (targetId: DeployTargetId) => {
    setPushingTargetId(targetId);
    try {
      const result = await pushToDeployTarget({
        targetId,
        files,
        repoOwner: repoOwner.trim(),
        repoName: repoName.trim(),
        branch: branch.trim() || 'main',
        commitMessage: commitMessage.trim(),
        projectName: projectName.trim() || 'dragao-azul-app',
        serviceId: renderServiceId.trim(),
        siteId: netlifySiteId.trim(),
      });
      setPushResults((prev) => ({ ...prev, [targetId]: result }));
    } catch (err) {
      setPushResults((prev) => ({
        ...prev,
        [targetId]: {
          ok: false,
          targetId,
          status: 'error',
          message: err instanceof Error ? err.message : 'Falha na comunicação com o servidor.',
          timestamp: new Date().toISOString(),
        },
      }));
    } finally {
      setPushingTargetId(null);
    }
  };

  const handleGenerateConfig = (targetId: DeployTargetId) => {
    const cfg = generateDeployConfigFile(targetId, projectName || repoName || 'dragao-azul-app');
    onCreateOrUpdateFile(cfg.path, cfg.language, cfg.content);
    setGeneratedNote(`Arquivo ${cfg.path} criado/atualizado no Workspace.`);
    setTimeout(() => setGeneratedNote(null), 3500);
  };

  const handleDownloadDeployBundle = () => {
    const manifests = (['github', 'cloudflare', 'render', 'vercel', 'netlify', 'railway', 'fly'] as DeployTargetId[]).map(
      (id) => generateDeployConfigFile(id, projectName || 'dragao-azul-app'),
    );
    const payload = {
      generator: 'DRAGÃO AZUL - BLUE · Multi-Cloud Deploy Bundle',
      exportedAt: new Date().toISOString(),
      projectName: projectName || 'dragao-azul-app',
      files: files.map((f) => ({ path: f.path, language: f.language, content: f.content })),
      deployManifests: manifests,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(projectName || 'dragao-azul-app').toLowerCase()}-deploy-bundle.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200/70 dark:border-slate-800">
        <div className="space-y-1">
          <p className="text-xs font-mono text-blue-600 dark:text-blue-400">
            Servidores de Internet, Pré-visualização Ao Vivo &amp; Setup Desktop
          </p>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
            Lançar Projeto &amp; Push Multi-Site
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Hospede a prévia do seu projeto em URL real de servidor, instale o DRAGÃO AZUL no PC e envie alterações para GitHub, Cloudflare, Render, Vercel, Netlify, Railway e Fly.io.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenPCInstaller}
            className="dragao-accent-btn inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg"
          >
            <Monitor className="w-4 h-4" />
            Instalar no PC / Setup
          </button>

          <button
            type="button"
            onClick={handleDownloadDeployBundle}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface text-slate-700 dark:text-slate-200 hover:bg-slate-500/10"
          >
            <Download className="w-3.5 h-3.5" />
            Pacote de Deploy
          </button>

          <button
            type="button"
            onClick={onAskPioneersPrepareDeploy}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Preparar com Pioneiros
          </button>
        </div>
      </div>

      {generatedNote && (
        <div className="px-4 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{generatedNote}</span>
        </div>
      )}

      {/* 1. Live Internet Preview Server Card */}
      <section className="rounded-xl border dragao-surface dragao-glass p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-blue-600 dark:text-blue-400">
              <Globe className="w-4 h-4" />
              <span>Servidor HTTP de Pré-visualização Ao Vivo</span>
            </div>
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              Preview do Projeto na Rede ({files.length} arquivos ativos)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Publica instantaneamente os arquivos atuais do workspace em uma rota HTTP dedicada para testar em qualquer aba ou dispositivo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!hasCustomIndexHtml && (
              <button
                type="button"
                onClick={onCreateStarterIndexHtml}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-500/10"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Criar index.html
              </button>
            )}

            <button
              type="button"
              disabled={publishingPreview}
              onClick={onPublishPreview}
              className="dragao-accent-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg disabled:opacity-50"
            >
              <Rocket className="w-3.5 h-3.5" />
              {publishingPreview
                ? 'Publicando...'
                : previewInfo
                  ? 'Atualizar Prévia Ao Vivo'
                  : 'Publicar Prévia Ao Vivo'}
            </button>
          </div>
        </div>

        {previewInfo && (
          <div className="rounded-lg border border-emerald-500/35 dragao-surface-alt p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                Pré-visualização ativa no servidor ({previewInfo.fileCount} arquivos · {previewInfo.hasCustomIndexHtml ? 'HTML customizado' : 'Página gerada automaticamente'})
              </p>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                {typeof window !== 'undefined' ? `${window.location.origin}${previewInfo.previewUrl}` : previewInfo.previewUrl}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyPreviewUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-500/10"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUrl ? 'Copiado' : 'Copiar link'}
              </button>

              <a
                href={previewInfo.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="dragao-accent-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir no navegador
              </a>
            </div>
          </div>
        )}
      </section>

      {/* 2. Target Metadata Parameters (Non-Secret) */}
      <section className="rounded-xl border dragao-surface dragao-glass p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
              Destino do Push &amp; Parâmetros do Repositório
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chaves e tokens de autenticação permanecem protegidos no servidor em Settings &gt; Secrets. Informe apenas os identificadores de destino abaixo.
            </p>
          </div>
          <button
            type="button"
            onClick={loadTargets}
            disabled={loadingTargets}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-500/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingTargets ? 'animate-spin' : ''}`} />
            Verificar Secrets
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Nome do Projeto (Cloudflare / Vercel / Configs)
            </label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="dragao-azul-app"
              className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
              GitHub · Dono / Organização
            </label>
            <input
              type="text"
              value={repoOwner}
              onChange={(e) => setRepoOwner(e.target.value)}
              placeholder="seu-usuario-github"
              className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
              GitHub · Repositório e Branch
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={repoName}
                onChange={(e) => setRepoName(e.target.value)}
                placeholder="meu-projeto"
                className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="main"
                className="w-24 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Mensagem de Commit (GitHub Push)
            </label>
            <input
              type="text"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder="feat: atualizar arquivos via DRAGÃO AZUL"
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Render · Service ID (ex: srv-xxxxxx)
            </label>
            <input
              type="text"
              value={renderServiceId}
              onChange={(e) => setRenderServiceId(e.target.value)}
              placeholder="srv-..."
              className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Netlify · Site ID
            </label>
            <input
              type="text"
              value={netlifySiteId}
              onChange={(e) => setNetlifySiteId(e.target.value)}
              placeholder="uuid-do-site-netlify"
              className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </section>

      {/* 3. Multi-Site Push Grid */}
      {targetsError && (
        <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-600 dark:text-red-300">
          {targetsError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {targets.map((target) => {
          const result = pushResults[target.id];
          const busy = pushingTargetId === target.id;
          return (
            <div
              key={target.id}
              className="rounded-xl border dragao-surface dragao-glass p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {target.category === 'git' ? (
                      <GitBranch className="w-4 h-4 text-blue-500 shrink-0" />
                    ) : target.category === 'edge' ? (
                      <Globe className="w-4 h-4 text-sky-500 shrink-0" />
                    ) : (
                      <Server className="w-4 h-4 text-emerald-500 shrink-0" />
                    )}
                    <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
                      {target.name}
                    </h3>
                  </div>

                  <span
                    className={`text-[11px] font-mono ${
                      target.configured
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {target.configured
                      ? 'Secret ativo'
                      : target.envVars.length > 0
                        ? `Secret: ${target.envVars[0]}`
                        : 'Via CLI / Git'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {target.description}
                </p>

                {target.envVars.length > 0 && !target.configured && (
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Defina {target.envVars.join(' + ')} em Settings &gt; Secrets para push direto por API.
                  </p>
                )}
              </div>

              {result && (
                <div
                  className={`rounded-lg border p-3 space-y-1.5 text-xs ${
                    result.ok
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                      : result.status === 'manifest_only'
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                        : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                  }`}
                >
                  <p className="font-medium leading-snug">{result.message}</p>
                  {result.details && result.details.length > 0 && (
                    <ul className="space-y-0.5 text-[11px] opacity-90">
                      {result.details.map((d, idx) => (
                        <li key={idx}>· {d}</li>
                      ))}
                    </ul>
                  )}
                  {result.url && (
                    <a
                      href={result.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-mono underline pt-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {result.url}
                    </a>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePush(target.id)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors disabled:opacity-50 ${
                    target.supportsDirectPush
                      ? 'dragao-accent-btn'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-500/10'
                  }`}
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  {busy
                    ? 'Enviando...'
                    : target.supportsDirectPush
                      ? 'Fazer Push Agora'
                      : 'Verificar / Gerar'}
                </button>

                <button
                  type="button"
                  onClick={() => handleGenerateConfig(target.id)}
                  title={`Criar ${target.configFileName} no Workspace`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-500/10"
                >
                  <FileCode2 className="w-3 h-3" />
                  {target.configFileName.split('/').pop()}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
