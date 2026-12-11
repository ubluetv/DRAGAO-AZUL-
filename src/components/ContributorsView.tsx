import { useEffect, useState, type FormEvent } from 'react';
import { Check, ExternalLink } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchPublicProfiles,
  updateDeveloperProfile,
} from '../services/opencodeService';
import type { DeveloperProfile } from '../types/opencode';

export function ContributorsView() {
  const { user, profile, refreshProfile, loginWithGoogle } = useAuth();
  const [contributors, setContributors] = useState<DeveloperProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [skillsRaw, setSkillsRaw] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setHandle(profile.handle);
      setBio(profile.bio);
      setSkillsRaw(profile.skills.join(', '));
      setGithubUrl(profile.githubUrl);
      setIsPublic(profile.isPublic);
    }
  }, [profile]);

  const loadProfiles = async () => {
    setLoading(true);
    try {
      const list = await fetchPublicProfiles();
      list.sort((a, b) => b.contributionsCount - a.contributionsCount);
      setContributors(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      const skills = skillsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      await updateDeveloperProfile(user.uid, {
        displayName,
        handle,
        bio,
        skills,
        githubUrl,
        isPublic,
      });
      refreshProfile({
        ...profile,
        displayName: displayName.trim(),
        handle: handle.trim(),
        bio: bio.trim(),
        skills,
        githubUrl: githubUrl.trim(),
        isPublic,
      });
      setSavedNotice(true);
      await loadProfiles();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-xl font-display font-semibold text-slate-900 dark:text-white">
          Contribuidores e Perfil
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Conecte-se com programadores da comunidade e mantenha suas habilidades visíveis para mantenedores.
        </p>
      </div>

      {/* Editable My Profile Panel */}
      {user && profile ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-3">
              <img
                src={profile.avatarUrl}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              />
              <div>
                <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
                  Seu perfil público de colaborador
                </h2>
                <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  @{profile.handle} · {profile.contributionsCount} contribuições registradas
                </p>
              </div>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                Salvo
              </span>
            )}
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nome de exibição
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Handle
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Bio técnica
              </label>
              <textarea
                rows={2}
                maxLength={320}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Linguagens e especialidades (vírgula)
                </label>
                <input
                  type="text"
                  value={skillsRaw}
                  onChange={(e) => setSkillsRaw(e.target.value)}
                  placeholder="TypeScript, Rust, Testes"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Link do portfólio ou Git (opcional)
                </label>
                <input
                  type="url"
                  maxLength={200}
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/seu-usuario"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-600"
                />
                Exibir meu perfil no diretório público
              </label>

              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors"
              >
                {saving ? 'Salvando...' : 'Atualizar perfil'}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
              Crie seu perfil de colaborador
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Entre com sua conta Google para editar suas especialidades e acompanhar suas contribuições.
            </p>
          </div>
          <button
            type="button"
            onClick={loginWithGoogle}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Entrar com Google
          </button>
        </section>
      )}

      {/* Community Directory */}
      <section className="space-y-4">
        <h2 className="text-base font-display font-semibold text-slate-900 dark:text-white">
          Diretório da comunidade
        </h2>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-32 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : contributors.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Ainda não há perfis públicos cadastrados.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {contributors.map((dev) => (
              <div
                key={dev.uid}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={dev.avatarUrl}
                      alt={dev.displayName}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white truncate">
                        {dev.displayName}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                        @{dev.handle}
                      </p>
                    </div>
                  </div>

                  {dev.githubUrl && (
                    <a
                      href={dev.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      title="Abrir link externo"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {dev.bio || 'Colaborador de código aberto no OpenCode.'}
                </p>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate">
                    {dev.skills.length > 0 ? dev.skills.join(' · ') : 'Open Source'}
                  </span>
                  <span className="font-mono tabular-nums shrink-0">
                    {dev.contributionsCount} contrib.
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
