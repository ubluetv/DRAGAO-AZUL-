import { ShieldCheck, Trash2 } from 'lucide-react';
import type { ActionAuditEntry, AutonomousPermissions } from '../types/koda';

interface PermissionsViewProps {
  permissions: AutonomousPermissions;
  auditLog: ActionAuditEntry[];
  onChangePermissions: (next: AutonomousPermissions) => void;
  onClearAuditLog: () => void;
}

const PERMISSION_ROWS: Array<{
  key: keyof AutonomousPermissions;
  title: string;
  description: string;
}> = [
  {
    key: 'autoApplyPatches',
    title: 'Aplicar alterações de código automaticamente',
    description:
      'Permite que os agentes do DRAGÃO AZUL apliquem patches aprovados diretamente nos arquivos do workspace sem confirmação manual a cada etapa.',
  },
  {
    key: 'autoCreateFiles',
    title: 'Criar novos arquivos e suítes de testes sozinho',
    description:
      'Autoriza Blue Core e Blue Forge a criarem novos módulos, utilitários e testes unitários quando o projeto precisar crescer.',
  },
  {
    key: 'multiAgentCollaboration',
    title: 'Pipeline cooperativo dos 4 Agentes Profundos',
    description:
      'Orquestra Blue Architect, Blue Core, Blue Shield e Blue Forge em sequência para revisar arquitetura, segurança e qualidade em uma única execução.',
  },
  {
    key: 'autoRadarSelect',
    title: 'Seleção automática da melhor rede pelo Radar',
    description:
      'Conecta o DRAGÃO AZUL automaticamente ao provedor com melhor latência e score de saúde detectado pelo Servidor Radar.',
  },
  {
    key: 'autoRadarFailover',
    title: 'Failover inteligente em caso de falha ou falta de chave',
    description:
      'Redireciona a execução automaticamente para o motor principal saudável quando uma rede externa estiver indisponível ou sem segredo configurado.',
  },
  {
    key: 'autoLearnMemory',
    title: 'Aprendizado evolutivo contínuo do projeto',
    description:
      'Extrai stack, convenções e decisões arquiteturais após cada entrega para tornar o DRAGÃO AZUL mais preciso conforme o projeto avança.',
  },
];

const AUDIT_KIND_LABELS: Record<ActionAuditEntry['kind'], string> = {
  patch_applied: 'Patch aplicado',
  file_created: 'Arquivo criado',
  radar_route: 'Rota Radar',
  memory_learned: 'Memória aprendida',
  team_run: 'Equipe 4 Agentes',
};

export function PermissionsView({
  permissions,
  auditLog,
  onChangePermissions,
  onClearAuditLog,
}: PermissionsViewProps) {
  const enableFullAutonomy = () => {
    onChangePermissions({
      autoApplyPatches: true,
      autoCreateFiles: true,
      multiAgentCollaboration: true,
      autoRadarSelect: true,
      autoRadarFailover: true,
      autoLearnMemory: true,
    });
  };

  const enableSupervisedMode = () => {
    onChangePermissions({
      autoApplyPatches: false,
      autoCreateFiles: false,
      multiAgentCollaboration: true,
      autoRadarSelect: true,
      autoRadarFailover: true,
      autoLearnMemory: true,
    });
  };

  const toggleKey = (key: keyof AutonomousPermissions) => {
    onChangePermissions({
      ...permissions,
      [key]: !permissions[key],
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto p-6 lg:p-8 space-y-8">
      {/* Header & Presets */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-display font-semibold text-slate-900 dark:text-white">
            Permissões &amp; Autonomia do DRAGÃO AZUL
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Defina o quanto o DRAGÃO AZUL - BLUE pode agir sozinho nos seus arquivos, redes e aprendizado contínuo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={enableSupervisedMode}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Modo Supervisionado
          </button>
          <button
            type="button"
            onClick={enableFullAutonomy}
            className="dragao-accent-btn px-3.5 py-2 text-xs font-medium rounded-lg"
          >
            Autonomia Máxima
          </button>
        </div>
      </div>

      {/* Security Boundary Banner */}
      <div className="rounded-xl border dragao-surface p-4 flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Todas as ações autônomas acontecem dentro do workspace seguro do projeto e ficam registradas abaixo com histórico reversível. Nenhuma chave secreta ou arquivo fora do workspace é acessado.
        </p>
      </div>

      {/* Permissions Matrix */}
      <div className="rounded-xl border dragao-surface divide-y divide-slate-100 dark:divide-slate-800">
        {PERMISSION_ROWS.map((row) => {
          const enabled = permissions[row.key];
          return (
            <div
              key={row.key}
              className="p-4 sm:p-5 flex items-center justify-between gap-6"
            >
              <div className="space-y-1">
                <h2 className="text-sm font-medium text-slate-900 dark:text-white">
                  {row.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-3xl leading-relaxed">
                  {row.description}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label={row.title}
                onClick={() => toggleKey(row.key)}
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
          );
        })}
      </div>

      {/* Autonomous Action Audit Log */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              Registro de ações autônomas executadas
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Auditoria em tempo real das decisões tomadas pelo DRAGÃO AZUL durante a sessão.
            </p>
          </div>
          {auditLog.length > 0 && (
            <button
              type="button"
              onClick={onClearAuditLog}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-500 hover:text-red-500 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar registro
            </button>
          )}
        </div>

        {auditLog.length === 0 ? (
          <div className="rounded-xl border dragao-surface p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Nenhuma ação autônoma registrada nesta sessão ainda. Envie um comando no Workspace ou faça uma varredura no Radar.
          </div>
        ) : (
          <div className="rounded-xl border dragao-surface divide-y divide-slate-100 dark:divide-slate-800">
            {auditLog.map((entry) => (
              <div
                key={entry.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-blue-600 dark:text-blue-400 shrink-0">
                    {AUDIT_KIND_LABELS[entry.kind]}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="text-slate-800 dark:text-slate-200 truncate">
                    {entry.summary}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  {new Date(entry.timestamp).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
