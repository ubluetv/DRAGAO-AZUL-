import { useEffect, useMemo, useState } from 'react';
import { CircleDot, ArrowUpRight, Search } from 'lucide-react';
import { fetchOpenIssuesAcrossProjects } from '../services/opencodeService';
import type { IssueLabel, Project, ProjectIssue } from '../types/opencode';

interface OpenIssuesViewProps {
  projects: Project[];
  onSelectIssueProject: (project: Project, issueId: string) => void;
}

const LABEL_NAMES: Record<IssueLabel | 'todas', string> = {
  todas: 'Todas',
  'good-first-issue': 'Good First Issue',
  bug: 'Bug',
  feature: 'Funcionalidade',
  docs: 'Documentação',
  refactor: 'Refatoração',
};

export function OpenIssuesView({ projects, onSelectIssueProject }: OpenIssuesViewProps) {
  const [issues, setIssues] = useState<ProjectIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [labelFilter, setLabelFilter] = useState<IssueLabel | 'todas'>('todas');
  const [queryText, setQueryText] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (projects.length === 0) {
      setIssues([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchOpenIssuesAcrossProjects(projects)
      .then((res) => {
        if (!cancelled) setIssues(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projects]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return issues.filter((issue) => {
      if (labelFilter !== 'todas' && issue.label !== labelFilter) return false;
      if (!q) return true;
      return (
        issue.title.toLowerCase().includes(q) ||
        issue.description.toLowerCase().includes(q) ||
        (issue.projectName || '').toLowerCase().includes(q)
      );
    });
  }, [issues, labelFilter, queryText]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-display font-semibold text-slate-900 dark:text-white">
            Issues abertas na comunidade
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Encontre tarefas prontas para contribuição nos repositórios públicos ativos.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Filtrar issues..."
            className="pl-9 pr-3 py-2 w-64 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
        {(Object.keys(LABEL_NAMES) as Array<IssueLabel | 'todas'>).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setLabelFilter(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              labelFilter === key
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {LABEL_NAMES[key]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Nenhuma issue aberta encontrada com os filtros atuais.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          {filtered.map((issue) => {
            const parentProject = projects.find((p) => p.id === issue.projectId);
            return (
              <div
                key={`${issue.projectId}-${issue.id}`}
                className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <CircleDot
                      className={`w-3.5 h-3.5 shrink-0 ${
                        issue.status === 'em_progresso' ? 'text-amber-600' : 'text-emerald-600'
                      }`}
                    />
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {issue.projectName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{LABEL_NAMES[issue.label]}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {issue.status === 'em_progresso'
                        ? `Em progresso (${issue.assigneeName || 'atribuída'})`
                        : 'Aberta'}
                    </span>
                  </div>

                  <h3 className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {issue.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {issue.description}
                  </p>
                </div>

                {parentProject && (
                  <button
                    type="button"
                    onClick={() => onSelectIssueProject(parentProject, issue.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors whitespace-nowrap shrink-0"
                  >
                    Ver issue
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
