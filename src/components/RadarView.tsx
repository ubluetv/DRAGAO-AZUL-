import { useMemo, useState, type FormEvent } from 'react';
import { Check, Plus, Radar, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  AIProvider,
  ProviderProtocol,
  RadarNetworkResult,
  RadarScanReport,
} from '../types/koda';

interface RadarViewProps {
  providers: AIProvider[];
  envStatus: Record<string, boolean>;
  radarReport: RadarScanReport | null;
  scanningRadar: boolean;
  autoRadarSelect: boolean;
  selectedProviderId: string;
  onScanRadar: () => Promise<void>;
  onToggleAutoRadarSelect: (value: boolean) => void;
  onAddProvider: (provider: AIProvider) => Promise<void>;
  onToggleProvider: (providerId: string) => Promise<void>;
  onDeleteProvider: (providerId: string) => Promise<void>;
  onSelectProviderModel: (providerId: string, modelId: string) => void;
}

const PROTOCOL_LABELS: Record<ProviderProtocol, string> = {
  'google-gemini': 'Google Gemini SDK',
  'openai-compatible': 'OpenAI-Compatible (REST)',
  anthropic: 'Anthropic Messages API',
  ollama: 'Ollama Local',
};

export function RadarView({
  providers,
  envStatus,
  radarReport,
  scanningRadar,
  autoRadarSelect,
  selectedProviderId,
  onScanRadar,
  onToggleAutoRadarSelect,
  onAddProvider,
  onToggleProvider,
  onDeleteProvider,
  onSelectProviderModel,
}: RadarViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [protocol, setProtocol] = useState<ProviderProtocol>('openai-compatible');
  const [baseUrl, setBaseUrl] = useState('https://api.groq.com/openai/v1');
  const [envVarName, setEnvVarName] = useState('GROQ_API_KEY');
  const [modelsRaw, setModelsRaw] = useState('llama-3.3-70b-versatile, qwen-2.5-coder-32b');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const radarById = useMemo(() => {
    const map = new Map<string, RadarNetworkResult>();
    if (radarReport) {
      for (const r of radarReport.results) {
        map.set(r.id, r);
      }
    }
    return map;
  }, [radarReport]);

  const bestResult = useMemo(() => {
    if (!radarReport?.bestNetworkId) return null;
    return radarById.get(radarReport.bestNetworkId) ?? null;
  }, [radarReport, radarById]);

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) ?? providers[0],
    [providers, selectedProviderId],
  );

  const handleProtocolChange = (next: ProviderProtocol) => {
    setProtocol(next);
    if (next === 'ollama') {
      setBaseUrl('http://localhost:11434/v1');
      setEnvVarName('NONE');
    } else if (next === 'anthropic') {
      setBaseUrl('https://api.anthropic.com');
      setEnvVarName('ANTHROPIC_API_KEY');
    } else if (next === 'google-gemini') {
      setBaseUrl('https://generativelanguage.googleapis.com');
      setEnvVarName('GEMINI_API_KEY');
    } else {
      setBaseUrl('https://api.openai.com/v1');
      setEnvVarName('CUSTOM_PROVIDER_API_KEY');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError('Informe um nome com pelo menos 2 caracteres.');
      return;
    }

    const cleanEnv = envVarName.trim().toUpperCase();
    if (cleanEnv !== 'NONE' && !/^[A-Z][A-Z0-9_]{2,48}$/.test(cleanEnv)) {
      setError('Use um nome de variável válido em maiúsculas (ex: GROQ_API_KEY) ou NONE para Ollama local.');
      return;
    }

    const modelIds = modelsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);
    if (modelIds.length === 0) {
      setError('Adicione pelo menos um identificador de modelo.');
      return;
    }

    const safeId =
      'prov-' +
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) +
      '-' +
      Date.now().toString(36);

    const newProvider: AIProvider = {
      id: safeId,
      name: cleanName,
      protocol,
      baseUrl: baseUrl.trim(),
      envVarName: cleanEnv,
      enabled: true,
      builtIn: false,
      models: modelIds.map((id) => ({
        id,
        label: id,
        summary: `Rede configurada em ${cleanName}.`,
        contextWindow: '128K tokens',
      })),
    };

    setSaving(true);
    try {
      await onAddProvider(newProvider);
      setName('');
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar provedor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-display font-semibold text-slate-900 dark:text-white">
            Servidor Radar Inteligente &amp; Redes
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Inspeciona latência real e disponibilidade das redes conectadas para posicionar o DRAGÃO AZUL na melhor rota.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onScanRadar}
            disabled={scanningRadar}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${scanningRadar ? 'animate-spin' : ''}`} />
            {scanningRadar ? 'Varrendo redes...' : 'Varrer redes agora'}
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="dragao-accent-btn inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Adicionar provedor / rede
          </button>
        </div>
      </div>

      {/* Radar Summary Strip */}
      <div className="rounded-xl border dragao-surface dragao-glow-active p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Radar className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-slate-900 dark:text-white">
                Melhor rede detectada:{' '}
                {bestResult ? bestResult.name : activeProvider?.name || 'Google Gemini'}
              </span>
              {bestResult && (
                <>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-xs text-emerald-600 dark:text-emerald-400">
                    {bestResult.latencyMs} ms
                  </span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-xs text-blue-600 dark:text-blue-400">
                    score {bestResult.score}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Rota em uso no Workspace:{' '}
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {activeProvider?.name}
              </span>
              {radarReport?.scannedAt && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Última varredura às{' '}
                    {new Date(radarReport.scannedAt).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-3 cursor-pointer select-none shrink-0">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Roteamento automático pelo Radar
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={autoRadarSelect}
            onClick={() => onToggleAutoRadarSelect(!autoRadarSelect)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              autoRadarSelect ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                autoRadarSelect ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </label>
      </div>

      {/* Security Note */}
      <div className="rounded-xl border dragao-surface p-4 flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          As credenciais das redes permanecem exclusivamente no servidor via{' '}
          <span className="font-medium text-slate-800 dark:text-slate-200">Settings &gt; Secrets</span>.
          O Radar valida apenas endpoints seguros e testa acessibilidade real sem expor chaves no navegador.
        </p>
      </div>

      {/* Add Provider Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border dragao-surface p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              Conectar novo provedor / rede ao Radar
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Cancelar
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nome da rede / provedor
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ex: Groq Cloud ou Together AI"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Protocolo
              </label>
              <select
                value={protocol}
                onChange={(e) => handleProtocolChange(e.target.value as ProviderProtocol)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="openai-compatible">OpenAI-Compatible (REST)</option>
                <option value="anthropic">Anthropic Messages API</option>
                <option value="google-gemini">Google Gemini SDK</option>
                <option value="ollama">Ollama Local</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                URL base do endpoint
              </label>
              <input
                type="url"
                required
                maxLength={240}
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.groq.com/openai/v1"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Variável de segredo no servidor
              </label>
              <input
                type="text"
                required
                maxLength={64}
                value={envVarName}
                onChange={(e) => setEnvVarName(e.target.value.toUpperCase())}
                placeholder="GROQ_API_KEY (ou NONE para local)"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              IDs dos modelos (separados por vírgula)
            </label>
            <input
              type="text"
              required
              value={modelsRaw}
              onChange={(e) => setModelsRaw(e.target.value)}
              placeholder="llama-3.3-70b-versatile, qwen-2.5-coder-32b"
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg"
            >
              {saving ? 'Salvando...' : 'Conectar ao Radar'}
            </button>
          </div>
        </form>
      )}

      {/* Network & Providers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {providers.map((prov) => {
          const scan = radarById.get(prov.id);
          const isConfigured =
            prov.protocol === 'ollama' || Boolean(envStatus[prov.envVarName]);
          const isBest = radarReport?.bestNetworkId === prov.id;
          const isSelected = selectedProviderId === prov.id;

          return (
            <div
              key={prov.id}
              className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors dragao-surface ${
                isBest ? 'border-blue-500/70 dragao-glow-active' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white truncate">
                        {prov.name}
                      </h3>
                      {isBest && (
                        <span className="text-xs font-medium text-blue-600 dark:text-blue-400 shrink-0">
                          Melhor rota
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {PROTOCOL_LABELS[prov.protocol]} ·{' '}
                      <span className="font-mono">{prov.envVarName}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleProvider(prov.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                        prov.enabled
                          ? 'border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {prov.enabled ? 'Habilitado' : 'Desabilitado'}
                    </button>

                    {!prov.builtIn && (
                      <button
                        type="button"
                        onClick={() => onDeleteProvider(prov.id)}
                        aria-label={`Remover ${prov.name}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Radar Metrics */}
                <div className="grid grid-cols-3 gap-2 py-2 px-3 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-xs">
                  <div>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      Latência
                    </span>
                    <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                      {scan ? `${scan.latencyMs} ms` : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      Score Radar
                    </span>
                    <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                      {scan ? `${scan.score}/100` : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      Status
                    </span>
                    <span
                      className={`font-medium truncate block ${
                        scan?.reachable && scan?.envConfigured
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : scan?.reachable
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {scan ? scan.statusLabel : isConfigured ? 'Pronto' : 'Sem segredo'}
                    </span>
                  </div>
                </div>

                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {prov.baseUrl}
                </p>

                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Modelos ({prov.models.length}):
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {prov.models.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectProviderModel(prov.id, m.id)}
                        className="text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline text-left"
                      >
                        {m.id}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs gap-3">
                {isConfigured ? (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                    <Check className="w-3.5 h-3.5" />
                    {prov.protocol === 'ollama' ? 'Endpoint local' : 'Secret ativo'}
                  </span>
                ) : (
                  <span className="text-amber-600 dark:text-amber-400">
                    Aguardando {prov.envVarName}
                  </span>
                )}

                <button
                  type="button"
                  disabled={!prov.enabled || prov.models.length === 0}
                  onClick={() => {
                    if (prov.models[0]) {
                      onSelectProviderModel(prov.id, prov.models[0].id);
                    }
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {isSelected ? 'Rede em uso' : 'Usar esta rede'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
