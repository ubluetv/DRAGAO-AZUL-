import { useEffect, useMemo, useState } from 'react';
import { Command, FileCode2, KeyRound, Palette, Radar, Sliders, Type, X, Zap } from 'lucide-react';
import {
  FUTURISTIC_THEMES,
  MONO_FONTS,
  UI_FONT_PAIRS,
  VISUAL_PLUGINS,
} from '../data/themesAndPlugins';
import type {
  KodaView,
  VisualEnvironmentSettings,
  WorkspaceFile,
} from '../types/koda';

interface CommandAction {
  id: string;
  category: string;
  label: string;
  detail: string;
  icon: 'file' | 'theme' | 'font' | 'plugin' | 'action' | 'radar' | 'token';
  run: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  files: WorkspaceFile[];
  visualSettings: VisualEnvironmentSettings;
  onUpdateVisualSettings: (next: VisualEnvironmentSettings) => void;
  onSelectFile: (fileId: string) => void;
  onNavigate: (view: KodaView) => void;
  onScanRadar: () => Promise<void>;
  onActivateTeamMode: () => void;
  onNewSession: () => void;
  onOpenTokenStudio: () => void;
  onOpenPCInstaller?: () => void;
  onTriggerOpenFolder?: () => void;
  onOpenBluewhitePortal?: () => void;
}

export function CommandPaletteModal({
  open,
  onClose,
  files,
  visualSettings,
  onUpdateVisualSettings,
  onSelectFile,
  onNavigate,
  onScanRadar,
  onActivateTeamMode,
  onNewSession,
  onOpenTokenStudio,
  onOpenPCInstaller,
  onTriggerOpenFolder,
  onOpenBluewhitePortal,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) {
      setQuery('');
    }
  }, [open]);

  const actions = useMemo<CommandAction[]>(() => {
    const list: CommandAction[] = [
      {
        id: 'act-token-studio',
        category: 'Tokens',
        label: 'Abrir Gerador de Tokens & Trocar de IA (Pioneiros → Externa)',
        detail: 'Gerar Token de Continuidade, Design Tokens CSS/JSON ou passar bastão',
        icon: 'token',
        run: () => {
          onOpenTokenStudio();
          onClose();
        },
      },
      {
        id: 'act-team',
        category: 'Agentes',
        label: 'Ativar Equipe Completa (4 Agentes DRAGÃO AZUL)',
        detail: 'Architect · Core · Shield · Forge em pipeline',
        icon: 'action',
        run: () => {
          onActivateTeamMode();
          onClose();
        },
      },
      {
        id: 'act-radar',
        category: 'Radar',
        label: 'Executar Varredura de Redes no Radar',
        detail: 'Mede latência real e escolhe a melhor rede',
        icon: 'radar',
        run: () => {
          onScanRadar();
          onNavigate('radar');
          onClose();
        },
      },
      {
        id: 'act-new-sess',
        category: 'Sessão',
        label: 'Iniciar Nova Sessão no Workspace',
        detail: 'Limpa o histórico atual e mantém arquivos',
        icon: 'action',
        run: () => {
          onNewSession();
          onClose();
        },
      },
      {
        id: 'nav-plugins',
        category: 'Navegação',
        label: 'Abrir Estúdio de Temas, Fontes & Plugins',
        detail: 'Configurar visual futurista e CSS',
        icon: 'plugin',
        run: () => {
          onNavigate('plugins');
          onClose();
        },
      },
      {
        id: 'nav-deploy',
        category: 'Servidores',
        label: 'Abrir Servidores de Internet, Preview & Push Multi-Site',
        detail: 'Prévia ao vivo e Push para GitHub, Cloudflare, Render, Vercel e Netlify',
        icon: 'action',
        run: () => {
          onNavigate('deploy');
          onClose();
        },
      },
      {
        id: 'act-pc-installer',
        category: 'Desktop',
        label: 'Instalar DRAGÃO AZUL no PC / Baixar Setup Windows',
        detail: 'App Desktop nativo e instalador Windows (.bat / .ps1) + Linux/macOS',
        icon: 'action',
        run: () => {
          onOpenPCInstaller?.();
          onClose();
        },
      },
      {
        id: 'act-open-folder',
        category: 'Pasta',
        label: 'Abrir Pasta Local do Computador',
        detail: 'Carregar projeto existente no Workspace e avançar com os 4 Pioneiros',
        icon: 'file',
        run: () => {
          onTriggerOpenFolder?.();
          onClose();
        },
      },
      {
        id: 'act-bluewhite-portal',
        category: 'Portal 3D',
        label: 'Entrar no Portal 3D Bluewhite (Céu, Nuvem & Porta)',
        detail: 'Explorar a cena 3D interativa com movimento de jogo',
        icon: 'action',
        run: () => {
          onOpenBluewhitePortal?.();
          onClose();
        },
      },
      {
        id: 'nav-sessions',
        category: 'Navegação',
        label: 'Abrir Histórico de Sessões',
        detail: 'Retomar sessões anteriores salvas',
        icon: 'action',
        run: () => {
          onNavigate('sessions');
          onClose();
        },
      },
    ];

    for (const file of files) {
      list.push({
        id: `file-${file.id}`,
        category: 'Arquivo',
        label: `Abrir ${file.path}`,
        detail: file.language,
        icon: 'file',
        run: () => {
          onSelectFile(file.id);
          onNavigate('workspace');
          onClose();
        },
      });
    }

    for (const theme of FUTURISTIC_THEMES) {
      list.push({
        id: `theme-${theme.id}`,
        category: 'Tema',
        label: `Tema: ${theme.name}`,
        detail: theme.subtitle,
        icon: 'theme',
        run: () => {
          onUpdateVisualSettings({ ...visualSettings, themeId: theme.id });
          onClose();
        },
      });
    }

    for (const fontPair of UI_FONT_PAIRS) {
      list.push({
        id: `uifont-${fontPair.id}`,
        category: 'Fonte UI',
        label: `Fonte Interface: ${fontPair.name}`,
        detail: fontPair.styleTag,
        icon: 'font',
        run: () => {
          onUpdateVisualSettings({ ...visualSettings, uiFontPairId: fontPair.id });
          onClose();
        },
      });
    }

    for (const mono of MONO_FONTS) {
      list.push({
        id: `monofont-${mono.id}`,
        category: 'Fonte Código',
        label: `Fonte Editor: ${mono.name}`,
        detail: mono.description,
        icon: 'font',
        run: () => {
          onUpdateVisualSettings({ ...visualSettings, monoFontId: mono.id });
          onClose();
        },
      });
    }

    for (const plugin of VISUAL_PLUGINS) {
      const enabled = Boolean(visualSettings.enabledPlugins[plugin.id]);
      list.push({
        id: `plugin-${plugin.id}`,
        category: 'Plugin',
        label: `${enabled ? 'Desativar' : 'Ativar'} Plugin: ${plugin.name}`,
        detail: plugin.effectLabel,
        icon: 'plugin',
        run: () => {
          onUpdateVisualSettings({
            ...visualSettings,
            enabledPlugins: {
              ...visualSettings.enabledPlugins,
              [plugin.id]: !enabled,
            },
          });
          onClose();
        },
      });
    }

    return list;
  }, [
    files,
    visualSettings,
    onUpdateVisualSettings,
    onSelectFile,
    onNavigate,
    onScanRadar,
    onActivateTeamMode,
    onNewSession,
    onOpenTokenStudio,
    onOpenPCInstaller,
    onTriggerOpenFolder,
    onOpenBluewhitePortal,
    onClose,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 14);
    return actions
      .filter(
        (a) =>
          a.label.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.detail.toLowerCase().includes(q),
      )
      .slice(0, 16);
  }, [actions, query]);

  if (!open) return null;

  const renderIcon = (kind: CommandAction['icon']) => {
    if (kind === 'file') return <FileCode2 className="w-4 h-4 text-blue-500" />;
    if (kind === 'theme') return <Palette className="w-4 h-4 text-emerald-500" />;
    if (kind === 'font') return <Type className="w-4 h-4 text-amber-500" />;
    if (kind === 'plugin') return <Sliders className="w-4 h-4 text-sky-500" />;
    if (kind === 'radar') return <Radar className="w-4 h-4 text-blue-500" />;
    if (kind === 'token') return <KeyRound className="w-4 h-4 text-blue-500" />;
    return <Zap className="w-4 h-4 text-blue-500" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-16 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border dragao-surface dragao-glass dragao-glow-active overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Command className="w-4 h-4 text-blue-500 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'Enter' && filtered[0]) {
                e.preventDefault();
                filtered[0].run();
              }
            }}
            placeholder="Buscar arquivo, tema futurista, fonte, plugin ou comando..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar paleta de comandos"
            className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Nenhum comando encontrado para &quot;{query}&quot;.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.run}
                className="w-full text-left px-4 py-3 flex items-center justify-between gap-4 hover:bg-blue-500/10 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {renderIcon(item.icon)}
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-white truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.detail}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-400 shrink-0">
                  {item.category}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
