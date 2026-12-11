import type {
  AIProvider,
  AutonomousPermissions,
  DeepAgentSpec,
  ProjectMemory,
  WorkspaceFile,
} from '../types/koda';

export const BUILTIN_PROVIDERS: AIProvider[] = [
  {
    id: 'google-gemini',
    name: 'Google Gemini',
    protocol: 'google-gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    envVarName: 'GEMINI_API_KEY',
    enabled: true,
    builtIn: true,
    models: [
      {
        id: 'gemini-4-hydrogen',
        label: 'Gemini 4 Hydrogen',
        summary: 'Motor principal ágil do DRAGÃO AZUL para código, arquitetura e raciocínio multi-etapa.',
        contextWindow: '1M tokens',
      },
      {
        id: 'gemini-3.5-flash-lite',
        label: 'Gemini 3.5 Flash Lite',
        summary: 'Baixa latência para autocompletar, documentação e inspeção imediata.',
        contextWindow: '1M tokens',
      },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    envVarName: 'ANTHROPIC_API_KEY',
    enabled: true,
    builtIn: true,
    models: [
      {
        id: 'claude-sonnet-4-5',
        label: 'Claude Sonnet 4.5',
        summary: 'Edição multi-arquivo e raciocínio arquitetural consistente.',
        contextWindow: '200K tokens',
      },
      {
        id: 'claude-opus-4-1',
        label: 'Claude Opus 4.1',
        summary: 'Análise profunda de sistemas críticos e refatorações extensas.',
        contextWindow: '200K tokens',
      },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    envVarName: 'OPENAI_API_KEY',
    enabled: true,
    builtIn: true,
    models: [
      {
        id: 'gpt-5',
        label: 'GPT-5',
        summary: 'Implementação full-stack, contratos tipados e testes automatizados.',
        contextWindow: '256K tokens',
      },
      {
        id: 'o3-mini',
        label: 'o3-mini',
        summary: 'Raciocínio algorítmico e depuração lógica passo a passo.',
        contextWindow: '200K tokens',
      },
    ],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    envVarName: 'DEEPSEEK_API_KEY',
    enabled: true,
    builtIn: true,
    models: [
      {
        id: 'deepseek-reasoner',
        label: 'DeepSeek Reasoner',
        summary: 'Cadeia de raciocínio profundo para localizar causas-raiz.',
        contextWindow: '128K tokens',
      },
      {
        id: 'deepseek-chat',
        label: 'DeepSeek V3',
        summary: 'Geração rápida e direta de funções e scripts.',
        contextWindow: '128K tokens',
      },
    ],
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.mistral.ai/v1',
    envVarName: 'MISTRAL_API_KEY',
    enabled: true,
    builtIn: true,
    models: [
      {
        id: 'codestral-latest',
        label: 'Codestral',
        summary: 'Especialista em mais de 80 linguagens de programação.',
        contextWindow: '256K tokens',
      },
      {
        id: 'devstral-small-latest',
        label: 'Devstral',
        summary: 'Agente leve para tarefas rápidas de repositório.',
        contextWindow: '128K tokens',
      },
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    protocol: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    envVarName: 'OPENROUTER_API_KEY',
    enabled: true,
    builtIn: true,
    models: [
      {
        id: 'qwen/qwen3-coder',
        label: 'Qwen3 Coder',
        summary: 'Modelo aberto especializado em TypeScript, Python e Rust.',
        contextWindow: '256K tokens',
      },
    ],
  },
  {
    id: 'ollama',
    name: 'Ollama (Local)',
    protocol: 'ollama',
    baseUrl: 'http://localhost:11434/v1',
    envVarName: 'NONE',
    enabled: true,
    builtIn: true,
    models: [
      {
        id: 'qwen2.5-coder:32b',
        label: 'Qwen 2.5 Coder 32B',
        summary: 'Execução local privada na sua própria máquina.',
        contextWindow: '128K tokens',
      },
      {
        id: 'deepseek-r1:14b',
        label: 'DeepSeek R1 14B',
        summary: 'Raciocínio local sem tráfego externo.',
        contextWindow: '64K tokens',
      },
    ],
  },
];

// 4 Proprietary Deep Coding Agents of DRAGÃO AZUL - BLUE
export const DRAGAO_DEEP_AGENTS: DeepAgentSpec[] = [
  {
    id: 'blue-architect',
    name: 'Blue Architect',
    shortLabel: 'Blue Architect',
    roleTitle: 'Arquiteto Profundo',
    stageOrder: 1,
    isHouseAgent: true,
    description:
      'Mapeia a estrutura do projeto, define contratos entre módulos, prevê gargalos e prepara o plano técnico antes da escrita de código.',
    capabilities: [
      'Design modular multi-arquivo',
      'Contratos de tipos e APIs',
      'Análise de escalabilidade e memória evolutiva',
    ],
    defaultMode: 'plan',
    recommendedPrompt:
      'Analise a arquitetura atual do workspace e proponha os próximos passos para evoluir este projeto com segurança.',
  },
  {
    id: 'blue-core',
    name: 'Blue Core',
    shortLabel: 'Blue Core',
    roleTitle: 'Engenheiro Principal',
    stageOrder: 2,
    isHouseAgent: true,
    description:
      'Implementa código robusto de ponta a ponta, cria novos módulos quando necessário e aplica refatorações limpas em múltiplos arquivos.',
    capabilities: [
      'Implementação multi-arquivo',
      'Refatoração orientada a tipos',
      'Criação autônoma de utilitários e serviços',
    ],
    defaultMode: 'build',
    recommendedPrompt:
      'Implemente uma camada de validação e tratamento robusto de erros nos arquivos do projeto.',
  },
  {
    id: 'blue-shield',
    name: 'Blue Shield',
    shortLabel: 'Blue Shield',
    roleTitle: 'Auditor & Debugger Profundo',
    stageOrder: 3,
    isHouseAgent: true,
    description:
      'Inspeciona o código produzido em busca de falhas lógicas, race conditions, entradas não sanitizadas e vulnerabilidades antes de consolidar.',
    capabilities: [
      'Detecção profunda de bugs e edge cases',
      'Hardening de segurança e validação',
      'Correção automática de patches frágeis',
    ],
    defaultMode: 'build',
    recommendedPrompt:
      'Audite todos os arquivos do workspace procurando falhas de lógica, segurança ou casos de borda e aplique as correções.',
  },
  {
    id: 'blue-forge',
    name: 'Blue Forge',
    shortLabel: 'Blue Forge',
    roleTitle: 'Verificador & QA Profundo',
    stageOrder: 4,
    isHouseAgent: true,
    description:
      'Cria suítes de testes unitários, valida critérios de aceitação e atualiza a Memória Evolutiva do DRAGÃO AZUL com o que o projeto aprendeu.',
    capabilities: [
      'Geração de testes unitários completos',
      'Validação de contratos e cobertura',
      'Síntese da memória evolutiva do projeto',
    ],
    defaultMode: 'build',
    recommendedPrompt:
      'Crie um arquivo de testes unitários cobrindo todos os cenários válidos e inválidos do módulo principal.',
  },
];

export const DEFAULT_AUTONOMOUS_PERMISSIONS: AutonomousPermissions = {
  autoApplyPatches: true,
  autoCreateFiles: true,
  multiAgentCollaboration: true,
  autoRadarSelect: true,
  autoRadarFailover: true,
  autoLearnMemory: true,
};

export const INITIAL_PROJECT_MEMORY: ProjectMemory = {
  projectGoal: 'Construir módulos TypeScript confiáveis, testados e prontos para produção.',
  stack: ['TypeScript'],
  conventions: ['Tipagem estrita sem any', 'Funções puras com validação explícita de entrada'],
  decisions: [],
  recentChanges: [],
  updatedAt: new Date().toISOString(),
};

export const STARTER_WORKSPACE_FILES: WorkspaceFile[] = [
  {
    id: 'file-order-ts',
    path: 'src/orderService.ts',
    language: 'TypeScript',
    content: `export interface OrderItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export interface OrderSummary {
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
}

export function calculateOrderTotal(items: OrderItem[], couponPercent = 0): OrderSummary {
  const subtotalCents = items.reduce((acc, item) => {
    return acc + item.quantity * item.unitPriceCents;
  }, 0);

  const discountCents = Math.round(subtotalCents * (couponPercent / 100));
  const totalCents = subtotalCents - discountCents;

  return {
    subtotalCents,
    discountCents,
    totalCents,
  };
}
`,
  },
  {
    id: 'file-validator-ts',
    path: 'src/validator.ts',
    language: 'TypeScript',
    content: `export function isValidEmail(email: string): boolean {
  return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email.trim());
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
`,
  },
  {
    id: 'file-readme-md',
    path: 'README.md',
    language: 'Markdown',
    content: `# Projeto no DRAGÃO AZUL - BLUE

Este workspace conta com os **4 Agentes Profundos da casa DRAGÃO AZUL**:
1. **Blue Architect** — Arquitetura e contratos
2. **Blue Core** — Implementação multi-arquivo
3. **Blue Shield** — Auditoria de segurança e bugs
4. **Blue Forge** — Testes e memória evolutiva

Ative o modo **Equipe Completa (4 Agentes)** para que eles trabalhem em conjunto de forma autônoma, aplicando melhorias e evoluindo a inteligência do projeto a cada avanço.
`,
  },
];
