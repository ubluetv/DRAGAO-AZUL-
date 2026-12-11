import { useMemo, useState } from 'react';
import { Check, Layers, Search } from 'lucide-react';
import { DRAGAO_DEEP_AGENTS } from '../data/marketCatalog';
import type { AIProvider, DeepAgentSpec } from '../types/koda';

interface AgentsCatalogViewProps {
  providers: AIProvider[];
  envStatus: Record<string, boolean>;
  selectedProviderId: string;
  selectedModelId: string;
  selectedAgentId: string;
  teamMode: boolean;
  onSelectAgent: (agent: DeepAgentSpec) => void;
  onActivateTeamMode: () => void;
  onSelectModel: (providerId: string, modelId: string) => void;
  onOpenRadar: () => void;
}

export function AgentsCatalogView({
  providers,
  envStatus,
  selectedProviderId,
  selectedModelId,
  selectedAgentId,
  teamMode,
  onSelectAgent,
  onActivateTeamMode,
  onSelectModel,
  onOpenRadar,
}: AgentsCatalogViewProps) {
  const [providerFilter, setProviderFilter] = useState<string>('todos');
  const [search, setSearch] = useState('');

  const enabledProviders = useMemo(
    () => providers.filter((p) => p.enabled),
    [providers],
  );

  const flatModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enabledProviders.flatMap((prov) =>
      prov.models
        .filter((m) => {
          if (providerFilter !== 'todos' && prov.id !== providerFilter) return false;
          if (!q) return true;
          return (
            m.id.toLowerCase().includes(q) ||
            m.label.toLowerCase().includes(q) ||
            m.summary.toLowerCase().includes(q) ||
            prov.name.toLowerCase().includes(q)
          );
        })
        .map((m) => ({ provider: prov, model: m })),
    );
  }, [enabledProviders, providerFilter, search]);

  const isProviderReady = (p: AIProvider) => {
    if (p.protocol === 'ollama') return true;
    return Boolean(envStatus[p.envVarName]);
  };

  return (
    <div className="max-w-[1440px] mx-auto p-6 lg:p-8 space-y-10">
      {/* Section 1: 4 Proprietary Deep Agents of DRAGÃO AZUL - BLUE */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-display font-semibold text-slate-900 dark:text-white">
              4 Agentes Profundos da casa DRAGÃO AZUL
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Especialistas internos que cooperam em pipeline sequencial para arquitetar, implementar, auditar e validar seus projetos.
            </p>
          </div>

          <button
            type="button"
            onClick={onActivateTeamMode}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              teamMode
                ? 'dragao-accent-btn dragao-glow-active'
                : 'border border-blue-500/50 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10'
            }`}
          >
            <Layers className="w-4 h-4" />
            {teamMode ? 'Equipe Completa Ativa (4 Agentes)' : 'Executar Equipe Completa (4 Agentes)'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DRAGAO_DEEP_AGENTS.map((agent) => {
            const active = !teamMode && selectedAgentId === agent.id;
            return (
              <div
                key={agent.id}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors dragao-glow-focus ${
                  active || teamMode
                    ? 'border-blue-500/60 dragao-surface dragao-glow-active'
                    : 'dragao-surface'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                        <span>0{agent.stageOrder}.</span>
                        <span aria-hidden="true">·</span>
                        <span>{agent.roleTitle}</span>
                      </div>
                      <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white mt-0.5">
                        {agent.name}
                      </h2>
                    </div>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                      modo {agent.defaultMode}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {agent.description}
                  </p>

                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {agent.capabilities.map((cap, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        <span className="w-1 h-1 rounded-full bg-blue-500 shrink-0" />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {teamMode
                      ? 'Participa do pipeline cooperativo'
                      : active
                        ? 'Ativo individualmente no workspace'
                        : 'Pronto para atuação dedicada'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectAgent(agent)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {active ? 'Abrir Workspace' : 'Ativar agente'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Market Models & Providers Directory */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-display font-semibold text-slate-900 dark:text-white">
              Agentes e modelos do mercado
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Motores disponíveis para alimentar os agentes do DRAGÃO AZUL. Adicione novas redes e provedores na aba Radar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar modelo..."
                className="pl-9 pr-3 py-1.5 w-56 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <button
              type="button"
              onClick={onOpenRadar}
              className="px-3.5 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Abrir Servidor Radar
            </button>
          </div>
        </div>

        {/* Segmented Provider Filter */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setProviderFilter('todos')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              providerFilter === 'todos'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Todos
          </button>
          {enabledProviders.map((prov) => (
            <button
              key={prov.id}
              type="button"
              onClick={() => setProviderFilter(prov.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                providerFilter === prov.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {prov.name}
            </button>
          ))}
        </div>

        <div className="rounded-xl border dragao-surface overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Modelo</th>
                <th className="py-3 px-4">Provedor</th>
                <th className="py-3 px-4">Contexto</th>
                <th className="py-3 px-4">Disponibilidade</th>
                <th className="py-3 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {flatModels.map(({ provider, model }) => {
                const isSelected =
                  selectedProviderId === provider.id && selectedModelId === model.id;
                const ready = isProviderReady(provider);
                return (
                  <tr
                    key={`${provider.id}-${model.id}`}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900 dark:text-white">{model.label}</p>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {model.id}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {model.summary}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {provider.name}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {model.contextWindow}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      {ready ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          {provider.protocol === 'ollama' ? 'Endpoint local' : 'Ativo no servidor'}
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">
                          Requer {provider.envVarName}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectModel(provider.id, model.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                          isSelected
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                        {isSelected ? 'Selecionado' : 'Usar modelo'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
