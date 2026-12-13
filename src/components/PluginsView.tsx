import { useMemo, useState } from 'react';
import { Check, KeyRound, Palette, RotateCcw, Sliders, Sparkles, Type } from 'lucide-react';
import {
  DEFAULT_VISUAL_SETTINGS,
  FUTURISTIC_THEMES,
  MONO_FONTS,
  UI_FONT_PAIRS,
  VISUAL_PLUGINS,
} from '../data/themesAndPlugins';
import type { PluginCategory, VisualEnvironmentSettings } from '../types/koda';

interface PluginsViewProps {
  settings: VisualEnvironmentSettings;
  onChangeSettings: (next: VisualEnvironmentSettings) => void;
  onOpenCommandPalette: () => void;
  onOpenTokenStudio: () => void;
}

const CATEGORY_LABELS: Record<'todos' | PluginCategory, string> = {
  todos: 'Todos',
  estetica: 'Estética & CSS',
  tipografia: 'Tipografia & Foco',
  produtividade: 'Produtividade',
};

export function PluginsView({
  settings,
  onChangeSettings,
  onOpenCommandPalette,
  onOpenTokenStudio,
}: PluginsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'todos' | PluginCategory>('todos');

  const activeTheme = useMemo(
    () => FUTURISTIC_THEMES.find((t) => t.id === settings.themeId) ?? FUTURISTIC_THEMES[0],
    [settings.themeId],
  );

  const filteredPlugins = useMemo(() => {
    if (categoryFilter === 'todos') return VISUAL_PLUGINS;
    return VISUAL_PLUGINS.filter((p) => p.category === categoryFilter);
  }, [categoryFilter]);

  const activePluginCount = useMemo(
    () => VISUAL_PLUGINS.filter((p) => Boolean(settings.enabledPlugins[p.id])).length,
    [settings.enabledPlugins],
  );

  const togglePlugin = (pluginId: string) => {
    onChangeSettings({
      ...settings,
      enabledPlugins: {
        ...settings.enabledPlugins,
        [pluginId]: !settings.enabledPlugins[pluginId],
      },
    });
  };

  const enableAllPlugins = () => {
    const nextMap: Record<string, boolean> = {};
    for (const p of VISUAL_PLUGINS) {
      nextMap[p.id] = true;
    }
    onChangeSettings({
      ...settings,
      enabledPlugins: nextMap,
    });
  };

  const resetDefaults = () => {
    onChangeSettings(DEFAULT_VISUAL_SETTINGS);
  };

  return (
    <div className="max-w-[1440px] mx-auto p-6 lg:p-8 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-display font-semibold text-slate-900 dark:text-white">
            Estúdio de Temas Futuristas, Fontes &amp; Plugins
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {activePluginCount} de {VISUAL_PLUGINS.length} plugins ativos · Tema atual:{' '}
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {activeTheme.name}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenTokenStudio}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-blue-500/40 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-500/10 transition-colors whitespace-nowrap"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Estúdio de Tokens &amp; Troca de IA
          </button>
          {settings.enabledPlugins['plugin-command-palette'] && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Abrir Paleta (Ctrl+K)
            </button>
          )}
          <button
            type="button"
            onClick={resetDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar padrão
          </button>
          <button
            type="button"
            onClick={enableAllPlugins}
            className="dragao-accent-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Ativar todos os plugins
          </button>
        </div>
      </div>

      {/* Section 1: 6 Futuristic CSS Themes */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-blue-500" />
          <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
            Temas Futuristas de Alto Contraste
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FUTURISTIC_THEMES.map((theme) => {
            const active = settings.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onChangeSettings({ ...settings, themeId: theme.id })}
                className={`text-left rounded-xl border p-5 transition-all flex flex-col justify-between gap-4 dragao-glow-focus ${
                  active
                    ? 'dragao-glow-active border-blue-500'
                    : 'dragao-surface hover:border-slate-400/50'
                }`}
              >
                <div className="space-y-3 w-full">
                  {/* Real Palette Preview Strip */}
                  <div
                    className="h-14 rounded-lg border p-2.5 flex items-center justify-between"
                    style={{
                      backgroundColor: theme.palette.bg,
                      borderColor: theme.palette.border,
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-5 h-5 rounded-md border"
                        style={{
                          backgroundColor: theme.palette.surface,
                          borderColor: theme.palette.border,
                        }}
                      />
                      <span
                        className="w-5 h-5 rounded-md"
                        style={{ backgroundColor: theme.palette.accent }}
                      />
                      <span
                        className="text-xs font-mono font-medium"
                        style={{ color: theme.palette.text }}
                      >
                        const blue = true;
                      </span>
                    </div>
                    <span
                      className="text-[11px] font-mono"
                      style={{ color: theme.palette.muted }}
                    >
                      {theme.mode === 'dark' ? 'Escuro' : 'Claro'}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
                        {theme.name}
                      </h3>
                      {active && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {theme.subtitle}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2: Expressive UI Fonts & Code Monospace Fonts */}
      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <Type className="w-4 h-4 text-blue-500" />
          <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
            Sistema Tipográfico: Fontes de Interface &amp; Programação
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* UI Display & Body Font Pairs */}
          <div className="space-y-3">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pares de fontes para títulos e interface
            </h3>
            <div className="space-y-2.5">
              {UI_FONT_PAIRS.map((pair) => {
                const active = settings.uiFontPairId === pair.id;
                return (
                  <button
                    key={pair.id}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, uiFontPairId: pair.id })}
                    className={`w-full text-left rounded-xl border p-4 transition-colors flex items-center justify-between gap-4 ${
                      active
                        ? 'border-blue-500 bg-blue-500/5 dragao-glow-active'
                        : 'dragao-surface hover:border-slate-400/50'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-900 dark:text-white">
                          {pair.name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{pair.styleTag}</span>
                      </div>
                      <p
                        className="text-base font-semibold text-slate-900 dark:text-white truncate"
                        style={{ fontFamily: pair.displayFamily }}
                      >
                        {pair.sampleHeadline}
                      </p>
                      <p
                        className="text-xs text-slate-500 dark:text-slate-400 truncate"
                        style={{ fontFamily: pair.bodyFamily }}
                      >
                        DRAGÃO AZUL - BLUE · Orquestração autônoma e código limpo.
                      </p>
                    </div>
                    {active && <Check className="w-4 h-4 text-blue-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Monospace Coding Fonts + Editor Scale */}
          <div className="space-y-3">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Fontes monoespaçadas para editor, diffs e métricas
            </h3>
            <div className="space-y-2.5">
              {MONO_FONTS.map((mono) => {
                const active = settings.monoFontId === mono.id;
                return (
                  <button
                    key={mono.id}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, monoFontId: mono.id })}
                    className={`w-full text-left rounded-xl border p-3.5 transition-colors flex items-center justify-between gap-4 ${
                      active
                        ? 'border-blue-500 bg-blue-500/5 dragao-glow-active'
                        : 'dragao-surface hover:border-slate-400/50'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-medium text-slate-900 dark:text-white">
                          {mono.name}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          {mono.description}
                        </span>
                      </div>
                      <p
                        className="text-xs text-blue-600 dark:text-blue-400 truncate"
                        style={{ fontFamily: mono.family }}
                      >
                        export const dragao = (ms: number) =&gt; ms &lt;= 180 ? &quot;ótimo&quot; : &quot;ok&quot;;
                      </p>
                    </div>
                    {active && <Check className="w-4 h-4 text-blue-500 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Editor & UI Typography Scale Controls */}
            <div className="rounded-xl border dragao-surface p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Tamanho do código
                    </span>
                    <span className="font-mono tabular-nums text-blue-600 dark:text-blue-400">
                      {settings.editorFontSize}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={11}
                    max={17}
                    step={0.5}
                    value={settings.editorFontSize}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        editorFontSize: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Altura de linha
                    </span>
                    <span className="font-mono tabular-nums text-blue-600 dark:text-blue-400">
                      {settings.editorLineHeight.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.4}
                    max={2.0}
                    step={0.05}
                    value={settings.editorLineHeight}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        editorLineHeight: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Escala da interface
                  </span>
                  <div className="flex items-center gap-1 p-0.5 dragao-surface-alt border rounded-md">
                    {[
                      { label: '95%', val: 0.95 },
                      { label: '100%', val: 1 },
                      { label: '105%', val: 1.05 },
                    ].map((opt) => {
                      const active = Math.abs((settings.uiFontScale ?? 1) - opt.val) < 0.01;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() =>
                            onChangeSettings({ ...settings, uiFontScale: opt.val })
                          }
                          className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded transition-colors ${
                            active
                              ? 'dragao-accent-btn'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Ligaduras de código
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.codeLigatures !== false}
                    onClick={() =>
                      onChangeSettings({
                        ...settings,
                        codeLigatures: settings.codeLigatures === false,
                      })
                    }
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      settings.codeLigatures !== false
                        ? 'bg-blue-600'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        settings.codeLigatures !== false ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </label>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: 8 Real Interactive Plugins */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-500" />
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              Plugins Visuais &amp; Produtividade ({VISUAL_PLUGINS.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 dragao-surface-alt border rounded-lg w-fit">
            {(['todos', 'estetica', 'tipografia', 'produtividade'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPlugins.map((plugin) => {
            const enabled = Boolean(settings.enabledPlugins[plugin.id]);
            return (
              <div
                key={plugin.id}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  enabled ? 'border-blue-500/50 dragao-surface dragao-glow-active' : 'dragao-surface'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400">
                        {CATEGORY_LABELS[plugin.category]} · {plugin.effectLabel}
                      </span>
                      <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white mt-0.5">
                        {plugin.name}
                      </h3>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={`Alternar ${plugin.name}`}
                      onClick={() => togglePlugin(plugin.id)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {plugin.description}
                  </p>
                </div>

                {/* Real live tuning sliders for CSS plugins */}
                {enabled && plugin.id === 'plugin-grid-canvas' && (
                  <label className="pt-3 border-t border-slate-200/60 dark:border-slate-800 block space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{plugin.intensityLabel}</span>
                      <span className="font-mono tabular-nums">
                        {Math.round(settings.gridOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.02}
                      max={0.14}
                      step={0.01}
                      value={settings.gridOpacity}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          gridOpacity: Number(e.target.value),
                        })
                      }
                      className="w-full accent-blue-600"
                    />
                  </label>
                )}

                {enabled && plugin.id === 'plugin-obsidian-glass' && (
                  <label className="pt-3 border-t border-slate-200/60 dark:border-slate-800 block space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{plugin.intensityLabel}</span>
                      <span className="font-mono tabular-nums">{settings.glassBlurPx}px</span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={28}
                      step={2}
                      value={settings.glassBlurPx}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          glassBlurPx: Number(e.target.value),
                        })
                      }
                      className="w-full accent-blue-600"
                    />
                  </label>
                )}

                {enabled && plugin.id === 'plugin-luminous-edges' && (
                  <label className="pt-3 border-t border-slate-200/60 dark:border-slate-800 block space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{plugin.intensityLabel}</span>
                      <span className="font-mono tabular-nums">
                        {Math.round(settings.glowStrength * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={1.5}
                      step={0.1}
                      value={settings.glowStrength}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          glowStrength: Number(e.target.value),
                        })
                      }
                      className="w-full accent-blue-600"
                    />
                  </label>
                )}

                {enabled && plugin.id === 'plugin-token-studio' && (
                  <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">
                        Modo Economia de Tokens
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(settings.compactContextTokens)}
                        onClick={() =>
                          onChangeSettings({
                            ...settings,
                            compactContextTokens: !settings.compactContextTokens,
                          })
                        }
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          settings.compactContextTokens
                            ? 'bg-blue-600'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            settings.compactContextTokens ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </label>

                    <button
                      type="button"
                      onClick={onOpenTokenStudio}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 border border-blue-500/40 rounded-lg hover:bg-blue-500/10"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Abrir Gerador de Tokens
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
