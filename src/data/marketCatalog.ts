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
  projectGoal:
    'Construir e evoluir a experiência 3D Bluewhite com paisagem do Céu, Nuvem 3D no centro e Porta interativa estilo game.',
  stack: ['HTML5', 'Canvas 3D', 'CSS3', 'JavaScript'],
  conventions: ['Zero dependências externas quebradas', 'Movimentação fluida estilo game (WASD / Setas / Toque)'],
  decisions: ['Tema oficial Bluewhite Céu com nuvem volumétrica central e porta de boas-vindas'],
  recentChanges: ['Projeto inicial Bluewhite 3D carregado no workspace.'],
  updatedAt: new Date().toISOString(),
};

export const STARTER_WORKSPACE_FILES: WorkspaceFile[] = [
  {
    id: 'file-index-html',
    path: 'index.html',
    language: 'HTML',
    content: `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Bluewhite · Céu &amp; Porta na Nuvem 3D</title>
    <link rel="stylesheet" href="src/styles/bluewhite.css" />
  </head>
  <body>
    <canvas id="skyCanvas" aria-label="Paisagem 3D do Céu Bluewhite"></canvas>

    <header class="hud-top">
      <div>
        <strong>Bluewhite</strong>
        <span id="distanceLabel">Distância até a Porta: 12.0 m</span>
      </div>
      <span class="hint">Use W A S D / Setas ou arraste para caminhar até a Porta</span>
    </header>

    <div class="hud-controls">
      <button type="button" data-move="left">◀</button>
      <button type="button" data-move="forward" class="primary">▲ Avançar</button>
      <button type="button" data-move="backward">▼</button>
      <button type="button" data-move="right">▶</button>
      <button type="button" id="enterDoorBtn">Abrir Porta</button>
    </div>

    <div id="welcomeOverlay" class="welcome-modal hidden" role="dialog" aria-modal="true">
      <div class="welcome-card">
        <p class="kicker">Portal Bluewhite 3D</p>
        <h1>Bem vindo ao Bluewhite</h1>
        <p>Você caminhou pela nuvem celeste e atravessou a porta principal.</p>
        <button type="button" id="replayBtn" class="primary">Explorar novamente</button>
      </div>
    </div>

    <script src="src/skyScene.js"></script>
  </body>
</html>
`,
  },
  {
    id: 'file-skyscene-js',
    path: 'src/skyScene.js',
    language: 'JavaScript',
    content: `// Cena interativa estilo game: Paisagem do Céu, Nuvem 3D central e Porta no topo
const canvas = document.getElementById('skyCanvas');
const ctx = canvas.getContext('2d');
const distanceLabel = document.getElementById('distanceLabel');
const welcomeOverlay = document.getElementById('welcomeOverlay');
const enterDoorBtn = document.getElementById('enterDoorBtn');
const replayBtn = document.getElementById('replayBtn');

const state = {
  x: 0,
  z: 12,
  yaw: 0,
  doorOpen: 0,
  entered: false,
  keys: {},
  move: { forward: 0, strafe: 0 },
  dragging: false,
  lastX: 0,
};

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

window.addEventListener('keydown', (e) => {
  state.keys[e.code] = true;
  if (e.code === 'KeyE' && state.z < 4) openAndEnter();
});
window.addEventListener('keyup', (e) => {
  state.keys[e.code] = false;
});

canvas.addEventListener('pointerdown', (e) => {
  state.dragging = true;
  state.lastX = e.clientX;
});
window.addEventListener('pointermove', (e) => {
  if (!state.dragging) return;
  state.yaw -= (e.clientX - state.lastX) * 0.004;
  state.lastX = e.clientX;
});
window.addEventListener('pointerup', () => {
  state.dragging = false;
});

document.querySelectorAll('[data-move]').forEach((btn) => {
  const dir = btn.getAttribute('data-move');
  const setMove = (active) => {
    state.move.forward = active && dir === 'forward' ? 1 : active && dir === 'backward' ? -1 : 0;
    state.move.strafe = active && dir === 'right' ? 1 : active && dir === 'left' ? -1 : 0;
  };
  btn.addEventListener('pointerdown', () => setMove(true));
  btn.addEventListener('pointerup', () => setMove(false));
  btn.addEventListener('pointerleave', () => setMove(false));
});

function openAndEnter() {
  state.z = 0.2;
  state.entered = true;
  welcomeOverlay.classList.remove('hidden');
}

enterDoorBtn.addEventListener('click', openAndEnter);
replayBtn.addEventListener('click', () => {
  state.x = 0;
  state.z = 12;
  state.yaw = 0;
  state.doorOpen = 0;
  state.entered = false;
  welcomeOverlay.classList.add('hidden');
});

function project(wx, wy, wz) {
  const dx = wx - state.x;
  const dz = wz - state.z;
  const cos = Math.cos(-state.yaw);
  const sin = Math.sin(-state.yaw);
  const rx = dx * cos - dz * sin;
  const rz = dx * sin + dz * cos;
  if (rz <= 0.25) return null;
  const scale = (canvas.height * 0.85) / rz;
  return {
    sx: canvas.width / 2 + rx * scale,
    sy: canvas.height * 0.56 - wy * scale,
    scale,
    depth: rz,
  };
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (!state.entered) {
    let fwd = state.move.forward;
    let strafe = state.move.strafe;
    if (state.keys.KeyW || state.keys.ArrowUp) fwd += 1;
    if (state.keys.KeyS || state.keys.ArrowDown) fwd -= 1;
    if (state.keys.KeyD || state.keys.ArrowRight) strafe += 1;
    if (state.keys.KeyA || state.keys.ArrowLeft) strafe -= 1;

    const speed = 5.4 * dt;
    state.z -= Math.cos(state.yaw) * fwd * speed - Math.sin(state.yaw) * strafe * speed;
    state.x += Math.sin(state.yaw) * fwd * speed + Math.cos(state.yaw) * strafe * speed;
    state.x = Math.max(-4.5, Math.min(4.5, state.x));
    state.z = Math.max(0.2, Math.min(14.5, state.z));

    if (state.z <= 1.1) {
      openAndEnter();
    }
  }

  state.doorOpen += ((state.z < 3.4 || state.entered ? 1 : 0) - state.doorOpen) * Math.min(1, dt * 5);
  distanceLabel.textContent = 'Distância até a Porta: ' + Math.max(0, state.z - 0.5).toFixed(1) + ' m';

  const w = canvas.width;
  const h = canvas.height;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, '#0284c7');
  skyGrad.addColorStop(0.55, '#7dd3fc');
  skyGrad.addColorStop(1, '#f8fbff');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Nuvem 3D Central em camadas volumétricas
  const cloudPuffs = [
    [-2.4, -0.45, 0.5, 2.2],
    [2.4, -0.45, 0.5, 2.2],
    [-1.4, -0.35, 2.6, 1.9],
    [1.4, -0.35, 2.6, 1.9],
    [0, -0.5, 0.1, 3.2],
    [0, -0.55, 5.0, 2.1],
    [0, -0.6, 8.2, 1.8],
  ];
  cloudPuffs.forEach(([cx, cy, cz, r]) => {
    const p = project(cx, cy, cz);
    if (!p) return;
    const rad = r * p.scale * 0.72;
    const g = ctx.createRadialGradient(p.sx, p.sy - rad * 0.2, rad * 0.1, p.sx, p.sy, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.7, 'rgba(240,249,255,0.92)');
    g.addColorStop(1, 'rgba(219,234,254,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, rad, 0, Math.PI * 2);
    ctx.fill();
  });

  // Porta sobre a Nuvem (moldura + arco + folhas que abrem)
  const doorBase = project(0, 0.15, 0);
  if (doorBase) {
    const dw = 2.4 * doorBase.scale;
    const dh = 3.2 * doorBase.scale;
    const x = doorBase.sx - dw / 2;
    const y = doorBase.sy - dh;

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = Math.max(2, doorBase.scale * 0.08);
    ctx.fillRect(x - dw * 0.12, y, dw * 1.24, dh);
    ctx.strokeRect(x - dw * 0.12, y, dw * 1.24, dh);

    // Luz do portal Bluewhite
    const glow = ctx.createLinearGradient(x, y, x, y + dh);
    glow.addColorStop(0, '#e0f2fe');
    glow.addColorStop(1, '#38bdf8');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y + dh * 0.06, dw, dh * 0.94);

    // Duas folhas da porta abrindo conforme proximidade
    const leafW = (dw / 2) * (1 - state.doorOpen * 0.86);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(x, y + dh * 0.06, leafW, dh * 0.94);
    ctx.fillRect(x + dw - leafW, y + dh * 0.06, leafW, dh * 0.94);
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  },
  {
    id: 'file-bluewhite-css',
    path: 'src/styles/bluewhite.css',
    language: 'CSS',
    content: `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  overflow: hidden;
  font-family: "Plus Jakarta Sans", system-ui, sans-serif;
  background: #eef5ff;
  color: #0b1d39;
}

#skyCanvas {
  display: block;
  width: 100vw;
  height: 100vh;
  cursor: grab;
}

.hud-top {
  position: fixed;
  top: 14px;
  left: 16px;
  right: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(2, 132, 199, 0.2);
  font-size: 13px;
}

.hud-top span {
  margin-left: 10px;
  color: #0369a1;
  font-family: monospace;
}

.hud-controls {
  position: fixed;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(2, 132, 199, 0.2);
}

button {
  border: 1px solid rgba(15, 42, 82, 0.14);
  background: #ffffff;
  color: #0b1d39;
  padding: 8px 14px;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
}

button.primary {
  background: #0284c7;
  color: #ffffff;
  border-color: #0284c7;
}

.welcome-modal {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(11, 29, 57, 0.35);
}

.welcome-modal.hidden {
  display: none;
}

.welcome-card {
  max-width: 420px;
  background: #ffffff;
  padding: 28px;
  border-radius: 16px;
  text-align: center;
  border: 1px solid #bae6fd;
}

.kicker {
  font-size: 12px;
  color: #0284c7;
  font-family: monospace;
  margin: 0 0 6px;
}
`,
  },
  {
    id: 'file-readme-md',
    path: 'README.md',
    language: 'Markdown',
    content: `# Bluewhite · Projeto Inicial 3D no DRAGÃO AZUL - BLUE

Este é o projeto inicial **Bluewhite Céu**:
- **Paisagem do Céu** com gradiente azul-branco atmosférico
- **Nuvem 3D** central interativa com **Porta** no topo
- **Movimentação estilo game** (WASD / Setas / Arrastar / Botões)
- Ao atravessar a porta: **"Bem vindo ao Bluewhite"**

Você também pode clicar em **Abrir Pasta** no painel esquerdo para carregar qualquer projeto do seu computador e avançar com os **4 Agentes Pioneiros**.
`,
  },
];

