import {
  Compass,
  FolderGit2,
  CircleDot,
  Users,
  Sun,
  Moon,
  LogOut,
  Plus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import type { AppView, Project, ProjectDifficulty, ProjectLanguage } from '../types/opencode';

interface SidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  selectedLanguage: ProjectLanguage | 'Todas';
  onSelectLanguage: (lang: ProjectLanguage | 'Todas') => void;
  selectedDifficulty: ProjectDifficulty | 'Todas';
  onSelectDifficulty: (diff: ProjectDifficulty | 'Todas') => void;
  recentProjects: Project[];
  onOpenProject: (project: Project) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenNewProject: () => void;
}

const LANGUAGES: Array<ProjectLanguage | 'Todas'> = [
  'Todas',
  'TypeScript',
  'Python',
  'Rust',
  'Go',
  'JavaScript',
];

export function Sidebar({
  activeView,
  onNavigate,
  selectedLanguage,
  onSelectLanguage,
  selectedDifficulty,
  onSelectDifficulty,
  recentProjects,
  onOpenProject,
  darkMode,
  onToggleDarkMode,
  onOpenNewProject,
}: SidebarProps) {
  const { user, profile, logout, loginWithGoogle } = useAuth();

  const navItems: Array<{ id: AppView; label: string; icon: typeof Compass }> = [
    { id: 'explore', label: 'Explorar', icon: Compass },
    { id: 'my-projects', label: 'Meus Projetos', icon: FolderGit2 },
    { id: 'open-issues', label: 'Issues Abertas', icon: CircleDot },
    { id: 'contributors', label: 'Contribuidores', icon: Users },
  ];

  return (
    <aside className="w-full lg:w-[260px] shrink-0 lg:border-r border-b lg:border-b-0 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 flex flex-col justify-between">
      <div className="p-4 space-y-6">
        {/* Mobile/Quick Navigation */}
        <div className="space-y-1">
          <p className="px-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Navegação
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Language Filters */}
        <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <p className="px-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            Linguagem
          </p>
          <div className="space-y-0.5">
            {LANGUAGES.map((lang) => {
              const active = selectedLanguage === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    onSelectLanguage(lang);
                    if (activeView !== 'explore') onNavigate('explore');
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  {lang}
                </button>
              );
            })}
          </div>
        </div>

        {/* Difficulty Filter */}
        <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <p className="px-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            Nível de entrada
          </p>
          <select
            aria-label="Filtrar por nível de dificuldade"
            value={selectedDifficulty}
            onChange={(e) => {
              onSelectDifficulty(e.target.value as ProjectDifficulty | 'Todas');
              if (activeView !== 'explore') onNavigate('explore');
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="Todas">Todos os níveis</option>
            <option value="iniciante">Iniciante (Good First Issue)</option>
            <option value="intermediario">Intermediário</option>
            <option value="avancado">Avançado</option>
          </select>
        </div>

        {/* Active Repositories Quick List */}
        {recentProjects.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800 hidden lg:block">
            <div className="flex items-center justify-between px-2.5 mb-1">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Repositórios ativos
              </p>
              {user && (
                <button
                  type="button"
                  onClick={onOpenNewProject}
                  title="Novo projeto"
                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="space-y-0.5">
              {recentProjects.slice(0, 5).map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onOpenProject(proj)}
                  className="w-full text-left px-2.5 py-1.5 rounded-md text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between gap-2"
                >
                  <span className="truncate font-mono">{proj.name}</span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {proj.openIssuesCount}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Profile & Theme Controls */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <span>{darkMode ? 'Tema escuro' : 'Tema claro'}</span>
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {user && profile ? (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onNavigate('contributors')}
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-80 transition-opacity"
            >
              <img
                src={profile.avatarUrl}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                  {profile.displayName}
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  @{profile.handle}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={logout}
              title="Sair"
              aria-label="Sair da conta"
              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={loginWithGoogle}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Entrar para colaborar
          </button>
        )}
      </div>
    </aside>
  );
}
