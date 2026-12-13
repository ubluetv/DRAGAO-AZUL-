import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Copy,
  FileCode2,
  KeyRound,
  Sparkles,
  X,
} from 'lucide-react';
import {
  FUTURISTIC_THEMES,
  MONO_FONTS,
  UI_FONT_PAIRS,
} from '../data/themesAndPlugins';
import {
  estimateWorkspaceTokens,
  generateDesignTokensCss,
  generateDesignTokensJson,
  generateProjectHandoffToken,
} from '../services/kodaService';
import type {
  AIProvider,
  ChatMessage,
  HandoffTokenRecord,
  ProjectMemory,
  VisualEnvironmentSettings,
  WorkspaceFile,
} from '../types/koda';

interface TokenHandoffModalProps {
  open: boolean;
  onClose: () => void;
  files: WorkspaceFile[];
  memory: ProjectMemory;
  messages: ChatMessage[];
  providers: AIProvider[];
  envStatus: Record<string, boolean>;
  selectedProviderId: string;
  selectedModelId: string;
  teamMode: boolean;
  visualSettings: VisualEnvironmentSettings;
  activeHandoffToken: HandoffTokenRecord | null;
  onSetActiveHandoffToken: (token: HandoffTokenRecord | null) => void;
  onUpdateVisualSettings: (next: VisualEnvironmentSettings) => void;
  onCreateOrUpdateFile: (path: string, language: string, content: string) => void;
  onSwitchToExternalAI: (
    providerId: string,
    modelId: string,
    handoff: HandoffTokenRecord,
    promptNow?: string,
  ) => void;
  onSwitchToPioneers: () => void;
}

const FINISH_PRESETS = [
  {
    id: 'finish-core',
    label: 'Concluir módulos & exportações',
    prompt:
      'Use o Token de Continuidade dos 4 Pioneiros para concluir os módulos pendentes, alinhar todas as exportações e deixar o projeto pronto para uso.',
  },
  {
    id: 'finish-security',
    label: 'Blindar segurança & validações',
    prompt:
      'Assuma a partir do estado atual dos Pioneiros e revise todas as validações de entrada, erros de borda e invariantes de segurança antes de encerrar.',
  },
  {
    id: 'finish-tests',
    label: 'Criar suíte completa de testes',
    prompt:
      'Com base no Token de Continuidade, crie arquivos de testes unitários cobrindo casos válidos, inválidos e limites para fechar o projeto com confiança.',
  },
  {
    id: 'finish-docs',
    label: 'Finalizar documentação & entrega',
    prompt:
      'Finalize o README.md com instruções reais de uso, exemplos das funções atuais e checklist final de entrega do projeto.',
  },
];

export function TokenHandoffModal({
  open,
  onClose,
  files,
  memory,
  messages,
  providers,
  envStatus,
  selectedProviderId,
  selectedModelId,
  teamMode,
  visualSettings,
  activeHandoffToken,
  onSetActiveHandoffToken,
  onUpdateVisualSettings,
  onCreateOrUpdateFile,
  onSwitchToExternalAI,
  onSwitchToPioneers,
}: TokenHandoffModalProps) {
  const [selectedGoal, setSelectedGoal] = useState(FINISH_PRESETS[0].prompt);
  const [targetComposite, setTargetComposite] = useState(() => {
    const ext = providers.find((p) => p.enabled && p.id !== 'google-gemini' && p.models.length > 0);
    if (ext) return `${ext.id}::${ext.models[0].id}`;
    return `${selectedProviderId}::${selectedModelId}`;
  });
  const [copiedCode, setCopiedCode] = useState(false);
  const [designGeneratedNotice, setDesignGeneratedNotice] = useState<string | null>(null);

  const tokenBudget = useMemo(
    () => estimateWorkspaceTokens(files, memory, messages),
    [files, memory, messages],
  );

  const enabledProviders = useMemo(
    () => providers.filter((p) => p.enabled && p.models.length > 0),
    [providers],
  );

  if (!open) return null;

  const activeTheme =
    FUTURISTIC_THEMES.find((t) => t.id === visualSettings.themeId) ??
    FUTURISTIC_THEMES[0];
  const activeFontPair =
    UI_FONT_PAIRS.find((f) => f.id === visualSettings.uiFontPairId) ??
    UI_FONT_PAIRS[0];
  const activeMono =
    MONO_FONTS.find((m) => m.id === visualSettings.monoFontId) ?? MONO_FONTS[0];

  const handleGenerateToken = (): HandoffTokenRecord => {
    const originEngine = teamMode
      ? '4 Agentes Pioneiros DRAGÃO AZUL (Architect · Core · Shield · Forge)'
      : `${selectedProviderId} (${selectedModelId})`;
    const generated = generateProjectHandoffToken({
      originEngine,
      targetGoal: selectedGoal,
      files,
      memory,
      messages,
    });
    onSetActiveHandoffToken(generated);
    return generated;
  };

  const handleCopyToken = () => {
    const token = activeHandoffToken ?? handleGenerateToken();
    navigator.clipboard.writeText(`${token.tokenCode}\n\n${token.summaryText}`);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  const handlePassBatonNow = (runPromptImmediately: boolean) => {
    const sep = targetComposite.indexOf('::');
    if (sep === -1) return;
    const provId = targetComposite.slice(0, sep);
    const modId = targetComposite.slice(sep + 2);
    const token = handleGenerateToken();
    onSwitchToExternalAI(
      provId,
      modId,
      token,
      runPromptImmediately ? selectedGoal : undefined,
    );
    onClose();
  };

  const handleGenerateDesignTokens = (format: 'css' | 'json') => {
    if (format === 'css') {
      const css = generateDesignTokensCss(activeTheme, activeFontPair, activeMono.family);
      onCreateOrUpdateFile('src/tokens.css', 'CSS', css);
      setDesignGeneratedNotice('src/tokens.css criado/atualizado no Workspace.');
    } else {
      const json = generateDesignTokensJson(activeTheme, activeFontPair, activeMono.family);
      onCreateOrUpdateFile('src/tokens.json', 'JSON', json);
      setDesignGeneratedNotice('src/tokens.json criado/atualizado no Workspace.');
    }
    setTimeout(() => setDesignGeneratedNotice(null), 2600);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border dragao-surface dragao-glass dragao-glow-active p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-blue-600 dark:text-blue-400">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Plugin de Geração de Tokens &amp; Revezamento Multi-IA</span>
            </div>
            <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-white mt-0.5">
              Acelerar conclusão do projeto &amp; trocar de IA sem perder contexto
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar estúdio de tokens"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-500/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Real Context Token Budget + Optimizer Toggle */}
        <div className="rounded-xl border dragao-surface-alt p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-900 dark:text-white">
              Uso real estimado do contexto atual
            </p>
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {tokenBudget.filesTokens} tokens arquivos · {tokenBudget.memoryTokens} tokens memória ·{' '}
              {tokenBudget.historyTokens} tokens chat · Total: {tokenBudget.totalTokens}
            </p>
          </div>

          <label className="inline-flex items-center gap-2.5 cursor-pointer shrink-0">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Modo Economia de Tokens
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={visualSettings.compactContextTokens}
              onClick={() =>
                onUpdateVisualSettings({
                  ...visualSettings,
                  compactContextTokens: !visualSettings.compactContextTokens,
                })
              }
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                visualSettings.compactContextTokens
                  ? 'bg-blue-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  visualSettings.compactContextTokens ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </label>
        </div>

        {/* Section 1: Pioneer Agents -> Other AI Handoff Token */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
                1. Token de Continuidade (Pioneiros DRAGÃO AZUL → Outras IAs)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Os 4 agentes pioneiros iniciam e estruturam o projeto; gere um token compacto e passe o bastão para qualquer outra IA continuar ou finalizar.
              </p>
            </div>
            {!teamMode && (
              <button
                type="button"
                onClick={() => {
                  onSwitchToPioneers();
                  onClose();
                }}
                className="px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 border border-blue-500/40 rounded-lg hover:bg-blue-500/10"
              >
                Voltar aos 4 Pioneiros
              </button>
            )}
          </div>

          {/* Finish Presets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {FINISH_PRESETS.map((preset) => {
              const active = selectedGoal === preset.prompt;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedGoal(preset.prompt)}
                  className={`text-left p-3 rounded-lg border text-xs transition-colors ${
                    active
                      ? 'border-blue-500 bg-blue-500/10 text-slate-900 dark:text-white'
                      : 'dragao-surface hover:border-slate-400/50 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <p className="font-medium">{preset.label}</p>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Objetivo codificado no Token de Continuidade
            </label>
            <textarea
              rows={2}
              value={selectedGoal}
              onChange={(e) => setSelectedGoal(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />
          </div>

          {/* Target AI Provider Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Escolha a IA para continuar o projeto
              </label>
              <select
                value={targetComposite}
                onChange={(e) => setTargetComposite(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 dragao-surface-alt text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {enabledProviders.map((prov) => {
                  const ready =
                    prov.protocol === 'ollama' || Boolean(envStatus[prov.envVarName]);
                  return (
                    <optgroup
                      key={prov.id}
                      label={`${prov.name} (${ready ? 'Ativo' : `Requer ${prov.envVarName}`})`}
                    >
                      {prov.models.map((mod) => (
                        <option key={`${prov.id}::${mod.id}`} value={`${prov.id}::${mod.id}`}>
                          {prov.name} — {mod.id}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGenerateToken}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-500/10"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                Gerar Token
              </button>

              <button
                type="button"
                onClick={() => handlePassBatonNow(true)}
                className="dragao-accent-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Trocar IA e Executar
              </button>
            </div>
          </div>

          {/* Generated Token Preview */}
          {activeHandoffToken && (
            <div className="rounded-xl border border-blue-500/40 dragao-surface-alt p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-mono">
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    {activeHandoffToken.tokenCode}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">
                    ~{activeHandoffToken.estimatedTokens} tokens
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyToken}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-500/10"
                  >
                    {copiedCode ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedCode ? 'Copiado' : 'Copiar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetActiveHandoffToken(null)}
                    className="text-[11px] text-slate-500 hover:text-red-500"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              <pre className="text-[11px] font-mono text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
                {activeHandoffToken.summaryText}
              </pre>
            </div>
          )}
        </section>

        {/* Section 2: Design Tokens Generator into Workspace */}
        <section className="pt-4 border-t border-slate-200/70 dark:border-slate-800 space-y-3">
          <div>
            <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
              2. Gerador de Design Tokens para o Projeto
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Injeta imediatamente variáveis CSS ou JSON baseadas no tema ({activeTheme.name}) e fonte ({activeFontPair.name}) dentro dos arquivos do seu projeto.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleGenerateDesignTokens('css')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-500/10"
            >
              <FileCode2 className="w-3.5 h-3.5 text-blue-500" />
              Gerar src/tokens.css no Workspace
            </button>
            <button
              type="button"
              onClick={() => handleGenerateDesignTokens('json')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-500/10"
            >
              <FileCode2 className="w-3.5 h-3.5 text-emerald-500" />
              Gerar src/tokens.json no Workspace
            </button>

            {designGeneratedNotice && (
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {designGeneratedNotice}
              </span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
