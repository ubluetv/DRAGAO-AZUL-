import type {
  FuturisticThemeSpec,
  MonoFontSpec,
  UiFontPairSpec,
  VisualEnvironmentSettings,
  VisualPluginSpec,
} from '../types/koda';

export const FUTURISTIC_THEMES: FuturisticThemeSpec[] = [
  {
    id: 'abyssal-blue',
    name: 'Dragão Azul Abissal',
    subtitle: 'Obsidiana profunda com núcleo safira e contraste nítido de estúdio.',
    mode: 'dark',
    palette: {
      bg: '#050914',
      surface: '#0B1222',
      surfaceAlt: '#111B33',
      border: 'rgba(148, 163, 184, 0.16)',
      accent: '#2563EB',
      accentSoft: 'rgba(37, 99, 235, 0.15)',
      accentGlow: 'rgba(56, 189, 248, 0.28)',
      text: '#F1F5F9',
      muted: '#94A3B8',
    },
  },
  {
    id: 'orbital-aurora',
    name: 'Aurora Orbital',
    subtitle: 'Índigo espacial e ciano glacial inspirados em consoles aeroespaciais.',
    mode: 'dark',
    palette: {
      bg: '#060A18',
      surface: '#0D1529',
      surfaceAlt: '#13203C',
      border: 'rgba(56, 189, 248, 0.18)',
      accent: '#0EA5E9',
      accentSoft: 'rgba(14, 165, 233, 0.16)',
      accentGlow: 'rgba(34, 211, 238, 0.30)',
      text: '#F0F9FF',
      muted: '#93C5FD',
    },
  },
  {
    id: 'sidereal-titanium',
    name: 'Titânio Sideral',
    subtitle: 'Grafite anodizado com acentos cobalto-gelo para sessões prolongadas.',
    mode: 'dark',
    palette: {
      bg: '#090B10',
      surface: '#11141C',
      surfaceAlt: '#181C27',
      border: 'rgba(161, 161, 170, 0.17)',
      accent: '#3B82F6',
      accentSoft: 'rgba(59, 130, 246, 0.14)',
      accentGlow: 'rgba(96, 165, 250, 0.26)',
      text: '#FAFAFA',
      muted: '#A1A1AA',
    },
  },
  {
    id: 'quantum-emerald',
    name: 'Esmeralda Quântica',
    subtitle: 'Ardósia oceânica escura com contraste esmeralda técnico de alta precisão.',
    mode: 'dark',
    palette: {
      bg: '#040C0D',
      surface: '#0A1618',
      surfaceAlt: '#102225',
      border: 'rgba(52, 211, 153, 0.16)',
      accent: '#10B981',
      accentSoft: 'rgba(16, 185, 129, 0.15)',
      accentGlow: 'rgba(52, 211, 153, 0.26)',
      text: '#ECFDF5',
      muted: '#94A3B8',
    },
  },
  {
    id: 'solar-obsidian',
    name: 'Núcleo Solar',
    subtitle: 'Basalto vulcânico com iluminação âmbar dourada de alta legibilidade.',
    mode: 'dark',
    palette: {
      bg: '#0B0908',
      surface: '#151210',
      surfaceAlt: '#201B18',
      border: 'rgba(251, 191, 36, 0.16)',
      accent: '#D97706',
      accentSoft: 'rgba(217, 119, 6, 0.16)',
      accentGlow: 'rgba(245, 158, 11, 0.28)',
      text: '#FAF7F5',
      muted: '#A8A29E',
    },
  },
  {
    id: 'polar-lab',
    name: 'Laboratório Polar',
    subtitle: 'Alabastro limpo e superfícies claras com alto contraste azul cobalto.',
    mode: 'light',
    palette: {
      bg: '#F4F7FB',
      surface: '#FFFFFF',
      surfaceAlt: '#EBF0F7',
      border: 'rgba(15, 23, 42, 0.1)',
      accent: '#2563EB',
      accentSoft: 'rgba(37, 99, 235, 0.10)',
      accentGlow: 'rgba(37, 99, 235, 0.20)',
      text: '#0F172A',
      muted: '#475569',
    },
  },
];

export const UI_FONT_PAIRS: UiFontPairSpec[] = [
  {
    id: 'jakarta-dm',
    name: 'Jakarta + DM Sans',
    styleTag: 'Equilíbrio Moderno',
    displayFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    bodyFamily: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
    sampleHeadline: 'Arquitetura clara para sessões rápidas',
  },
  {
    id: 'orbitron-exo',
    name: 'Orbitron + Exo 2',
    styleTag: 'Aeroespacial Futurista',
    displayFamily: '"Orbitron", ui-sans-serif, system-ui, sans-serif',
    bodyFamily: '"Exo 2", ui-sans-serif, system-ui, sans-serif',
    sampleHeadline: 'Precisão geométrica em alta escala',
  },
  {
    id: 'rajdhani-chakra',
    name: 'Rajdhani + Chakra Petch',
    styleTag: 'Engenharia Cyber-Industrial',
    displayFamily: '"Rajdhani", ui-sans-serif, system-ui, sans-serif',
    bodyFamily: '"Chakra Petch", ui-sans-serif, system-ui, sans-serif',
    sampleHeadline: 'Ângulos técnicos de alta densidade',
  },
  {
    id: 'syne-outfit',
    name: 'Syne + Outfit',
    styleTag: 'Vanguarda Criativa',
    displayFamily: '"Syne", ui-sans-serif, system-ui, sans-serif',
    bodyFamily: '"Outfit", ui-sans-serif, system-ui, sans-serif',
    sampleHeadline: 'Presença expressiva e fluidez limpa',
  },
  {
    id: 'bricolage-manrope',
    name: 'Bricolage + Manrope',
    styleTag: 'Studio Contemporâneo',
    displayFamily: '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif',
    bodyFamily: '"Manrope", ui-sans-serif, system-ui, sans-serif',
    sampleHeadline: 'Leitura densa e hierarquia firme',
  },
];

export const MONO_FONTS: MonoFontSpec[] = [
  {
    id: 'jetbrains-mono',
    name: 'JetBrains Mono',
    family: '"JetBrains Mono", ui-monospace, monospace',
    description: 'Padrão técnico com excelente diferenciação entre símbolos e números.',
  },
  {
    id: 'fira-code',
    name: 'Fira Code',
    family: '"Fira Code", ui-monospace, monospace',
    description: 'Clássica para programação com ritmo visual fluido em operadores.',
  },
  {
    id: 'ibm-plex-mono',
    name: 'IBM Plex Mono',
    family: '"IBM Plex Mono", ui-monospace, monospace',
    description: 'Precisão industrial para tabelas, latências de Radar e diffs.',
  },
  {
    id: 'victor-mono',
    name: 'Victor Mono',
    family: '"Victor Mono", ui-monospace, monospace',
    description: 'Traço fino e elegante para revisões longas de código.',
  },
  {
    id: 'source-code-pro',
    name: 'Source Code Pro',
    family: '"Source Code Pro", ui-monospace, monospace',
    description: 'Equilíbrio tradicional e alta legibilidade em qualquer resolução.',
  },
];

export const VISUAL_PLUGINS: VisualPluginSpec[] = [
  {
    id: 'plugin-grid-canvas',
    name: 'Malha Espacial & Grade Arquitetural',
    category: 'estetica',
    description:
      'Projeta uma grade milimetrada sutil e halos atmosféricos suaves ao fundo do ambiente sem prejudicar a leitura.',
    effectLabel: 'Camada CSS de grade & profundidade',
    hasIntensity: true,
    intensityLabel: 'Opacidade da grade',
  },
  {
    id: 'plugin-obsidian-glass',
    name: 'Superfícies Glassmorphism & Profundidade',
    category: 'estetica',
    description:
      'Aplica desfoque óptico real (backdrop-filter) e reflexos de borda na barra superior e painéis principais.',
    effectLabel: 'Desfoque óptico em tempo real',
    hasIntensity: true,
    intensityLabel: 'Intensidade do desfoque',
  },
  {
    id: 'plugin-luminous-edges',
    name: 'Bordas Luminescentes de Foco',
    category: 'estetica',
    description:
      'Destaca editores ativos, cartões selecionados e campos em foco com aura direcional da cor do tema.',
    effectLabel: 'Realce luminoso dinâmico',
    hasIntensity: true,
    intensityLabel: 'Força do brilho',
  },
  {
    id: 'plugin-zen-contrast',
    name: 'Modo Foco Zen & Contraste Óptico',
    category: 'tipografia',
    description:
      'Suaviza painéis secundários e ajusta o rastreamento tipográfico para máxima concentração durante codificação.',
    effectLabel: 'Compensação óptica global',
  },
  {
    id: 'plugin-active-line',
    name: 'Telemetria de Cursor & Escala do Editor',
    category: 'tipografia',
    description:
      'Exibe linha/coluna exatas do cursor, contagem de caracteres e aplica escala tipográfica personalizada ao editor.',
    effectLabel: 'Barra de cursor + escala real',
  },
  {
    id: 'plugin-code-minimap',
    name: 'Inspetor de Símbolos & Estrutura',
    category: 'produtividade',
    description:
      'Analisa funções, interfaces, tipos e títulos do arquivo ativo permitindo navegar até a linha exata com 1 clique.',
    effectLabel: 'Navegação por símbolos no editor',
  },
  {
    id: 'plugin-syntax-diagnostics',
    name: 'Validador Estático em Tempo Real',
    category: 'produtividade',
    description:
      'Verifica fechamento de chaves/parênteses, JSON inválido, uso de any e console.log diretamente no Workspace.',
    effectLabel: 'Diagnóstico automático de código',
  },
  {
    id: 'plugin-command-palette',
    name: 'Paleta de Comandos Rápidos (Ctrl+K)',
    category: 'produtividade',
    description:
      'Habilita o atalho Ctrl+K (e botão Comandos) para trocar temas, fontes, arquivos, Radar e agentes instantaneamente.',
    effectLabel: 'Atalho global Ctrl+K ativo',
  },
];

export const DEFAULT_VISUAL_SETTINGS: VisualEnvironmentSettings = {
  themeId: 'abyssal-blue',
  uiFontPairId: 'orbitron-exo',
  monoFontId: 'jetbrains-mono',
  editorFontSize: 13,
  editorLineHeight: 1.65,
  enabledPlugins: {
    'plugin-grid-canvas': true,
    'plugin-obsidian-glass': true,
    'plugin-luminous-edges': true,
    'plugin-zen-contrast': false,
    'plugin-active-line': true,
    'plugin-code-minimap': true,
    'plugin-syntax-diagnostics': true,
    'plugin-command-palette': true,
  },
  gridOpacity: 0.05,
  glassBlurPx: 14,
  glowStrength: 0.9,
};
