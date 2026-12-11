import { useMemo, useState } from 'react';
import {
  Search,
  Star,
  GitFork,
  ArrowUpRight,
  FolderPlus,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { seedStarterProjects } from '../services/opencodeService';
import type {
  Project,
  ProjectDifficulty,
  ProjectLanguage,
} from '../types/opencode';

interface ExploreViewProps {
  title: string;
  subtitle: string;
  projects: Project[];
  loading: boolean;
  myProjectsOnly?: boolean;
  selectedLanguage: ProjectLanguage | 'Todas';
  selectedDifficulty: ProjectDifficulty | 'Todas';
  onOpenProject: (project: Project) => void;
  onOpenNewProject: () => void;
}

type SortMode = 'recent' | 'stars' | 'issues';

const DIFFICULTY_LABELS: Record<ProjectDifficulty, string> = {
  iniciante: 'Iniciante',
  intermediario: 'Intermediário',
  avancado: 'Avançado',
};

export function ExploreView({
  title,
  subtitle,
  projects,
  loading,
  myProjectsOnly = false,
  selectedLanguage,
  selectedDifficulty,
  onOpenProject,
  onOpenNewProject,
}: ExploreViewProps) {
  const { user, profile, loginWithGoogle } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (selectedLanguage !== 'Todas' && p.language !== selectedLanguage) return false;
      if (selectedDifficulty !== 'Todas' && p.difficulty !== selectedDifficulty) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        p.ownerHandle.toLowerCase().includes(q)
      );
    });

    const copy = [...list];
    if (sortMode === 'stars') {
      copy.sort((a, b) => b.starsCount - a.starsCount);
    } else if (sortMode === 'issues') {
      copy.sort((a, b) => b.openIssuesCount - a.openIssuesCount);
    } else {
      copy.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
    }
    return copy;
  }, [projects, selectedLanguage, selectedDifficulty, searchQuery, sortMode]);

  const handleSeed = async () => {
    if (!profile) return;
    setSeeding(true);
    setSeedError(null);
    try {
      await seedStarterProjects(profile);
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : 'Erro ao popular projetos.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner (shown on Explore) */}
      {!myProjectsOnly && (
        <section className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[220px] flex items-end">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/hero_opencode_workspace_1797009338703.jpg"
              alt="Mesa de engenharia de software minimalista com código aberto"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-slate-950/25" />

          <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight text-balance">
                Colabore em código aberto do primeiro commit ao merge
              </h1>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                Explore repositórios públicos, assuma tarefas documentadas para iniciantes e envie Pull Requests com revisão linha a linha em tempo real.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={onOpenNewProject}
                  className="px-4 py-2.5 text-sm font-medium text-slate-950 bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  Publicar repositório
                </button>
              ) : (
                <button
                  type="button"
                  onClick={loginWithGoogle}
                  className="px-4 py-2.5 text-sm font-medium text-slate-950 bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  Entrar para contribuir
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Header + Search + Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-display font-semibold text-slate-900 dark:text-white">
            {title}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar repositório ou tópico..."
              className="pl-9 pr-3 py-2 w-64 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            {(
              [
                { id: 'recent', label: 'Recentes' },
                { id: 'stars', label: 'Estrelas' },
                { id: 'issues', label: 'Issues' },
              ] as Array<{ id: SortMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortMode(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  sortMode === opt.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {seedError && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {seedError}
        </div>
      )}

      {/* Loading Skeletons */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-40 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 animate-pulse space-y-3"
            >
              <div className="h-5 w-40 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-4 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-4 w-2/3 bg-slate-100 dark:bg-slate-800/70 rounded" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        /* Empty State */
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
          <div className="mx-auto w-11 h-11 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
            <GitFork className="w-5 h-5" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              {projects.length === 0
                ? 'Nenhum repositório publicado ainda'
                : 'Nenhum projeto encontrado com esses filtros'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {projects.length === 0
                ? 'Crie o primeiro projeto aberto da comunidade ou carregue exemplos reais com código, issues e pull requests prontos para testar.'
                : 'Ajuste sua busca, linguagem ou nível de dificuldade na barra lateral.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={onOpenNewProject}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                >
                  <FolderPlus className="w-4 h-4" />
                  Publicar primeiro projeto
                </button>
                {projects.length === 0 && !myProjectsOnly && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeed}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    {seeding ? 'Criando exemplos...' : 'Popular com projetos de exemplo'}
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={loginWithGoogle}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              >
                Entrar com Google para começar
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Populated 2-Column Repository Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((project) => (
            <article
              key={project.id}
              onClick={() => onOpenProject(project)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenProject(project);
                }
              }}
              className="group cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                      @{project.ownerHandle}
                    </p>
                    <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                      {project.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0 pt-0.5">
                    <Star className="w-3.5 h-3.5 text-amber-500" />
                    <span>{project.starsCount}</span>
                  </div>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {project.description}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
                {/* Zero-pill unboxed metadata with typographic separators */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {project.language}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{project.license}</span>
                  <span aria-hidden="true">·</span>
                  <span>{DIFFICULTY_LABELS[project.difficulty]}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {project.openIssuesCount}{' '}
                    {project.openIssuesCount === 1 ? 'issue aberta' : 'issues abertas'}
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 whitespace-nowrap shrink-0">
                  Abrir
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
