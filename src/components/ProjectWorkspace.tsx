import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Star,
  FileCode2,
  CircleDot,
  GitPullRequest,
  MessageSquare,
  Users,
  Plus,
  GitMerge,
  Copy,
  Check,
  Edit3,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  addDiscussionReply,
  addIssueComment,
  addPRComment,
  checkUserStarred,
  claimOrReleaseIssue,
  closePullRequest,
  createDiscussion,
  createProjectFile,
  createProjectIssue,
  createPullRequest,
  joinProjectAsContributor,
  mergePullRequest,
  subscribeDiscussionReplies,
  subscribeIssueComments,
  subscribePRComments,
  subscribeProjectDiscussions,
  subscribeProjectFiles,
  subscribeProjectIssues,
  subscribeProjectMembers,
  subscribeProjectPullRequests,
  toggleProjectStar,
  updateIssueStatus,
  updateMemberRole,
} from '../services/opencodeService';
import { computeLineDiff } from '../utils/diff';
import type {
  CommentEntry,
  Discussion,
  DiscussionCategory,
  IssueLabel,
  IssueStatus,
  Project,
  ProjectFile,
  ProjectIssue,
  ProjectMember,
  ProjectTab,
  PullRequest,
} from '../types/opencode';

interface ProjectWorkspaceProps {
  project: Project;
  initialTab?: ProjectTab;
  initialIssueId?: string | null;
  onBack: () => void;
}

const ISSUE_STATUS_TEXT: Record<IssueStatus, string> = {
  aberta: 'Aberta',
  em_progresso: 'Em progresso',
  fechada: 'Fechada',
};

const PR_STATUS_TEXT: Record<PullRequest['status'], string> = {
  aberto: 'Aberto',
  mesclado: 'Mesclado',
  fechado: 'Fechado',
};

const ROLE_LABELS: Record<ProjectMember['role'], string> = {
  owner: 'Criador',
  maintainer: 'Mantenedor',
  contributor: 'Colaborador',
};

export function ProjectWorkspace({
  project,
  initialTab = 'code',
  initialIssueId = null,
  onBack,
}: ProjectWorkspaceProps) {
  const { user, profile, loginWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<ProjectTab>(initialTab);

  // Live collections
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [issues, setIssues] = useState<ProjectIssue[]>([]);
  const [pullRequests, setPullRequests] = useState<PullRequest[]>([]);
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [starred, setStarred] = useState(false);

  // Selection states
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(initialIssueId);
  const [selectedPrId, setSelectedPrId] = useState<string | null>(null);
  const [selectedDiscussionId, setSelectedDiscussionId] = useState<string | null>(null);

  // Sub-threads
  const [issueComments, setIssueComments] = useState<CommentEntry[]>([]);
  const [prComments, setPrComments] = useState<CommentEntry[]>([]);
  const [discussionReplies, setDiscussionReplies] = useState<CommentEntry[]>([]);

  // Interactive modes
  const [copiedCode, setCopiedCode] = useState(false);
  const [proposingPr, setProposingPr] = useState(false);
  const [draftCode, setDraftCode] = useState('');
  const [prTitle, setPrTitle] = useState('');
  const [prDescription, setPrDescription] = useState('');
  const [prLinkedIssueId, setPrLinkedIssueId] = useState('');
  const [showDiffPreview, setShowDiffPreview] = useState(false);

  const [creatingFile, setCreatingFile] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [newFileLang, setNewFileLang] = useState<string>(project.language);
  const [newFileContent, setNewFileContent] = useState('');

  const [creatingIssue, setCreatingIssue] = useState(false);
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [issueLabel, setIssueLabel] = useState<IssueLabel>('good-first-issue');
  const [issueFilter, setIssueFilter] = useState<'todas' | IssueStatus>('todas');

  const [creatingDiscussion, setCreatingDiscussion] = useState(false);
  const [discTitle, setDiscTitle] = useState('');
  const [discBody, setDiscBody] = useState('');
  const [discCategory, setDiscCategory] = useState<DiscussionCategory>('rfc');

  const [commentText, setCommentText] = useState('');
  const [prCommentText, setPrCommentText] = useState('');
  const [replyText, setReplyText] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialIssueId) {
      setSelectedIssueId(initialIssueId);
    }
  }, [initialIssueId]);

  useEffect(() => {
    const unsubFiles = subscribeProjectFiles(project.id, (list) => {
      setFiles(list);
      setSelectedFileId((prev) => (prev && list.some((f) => f.id === prev) ? prev : list[0]?.id ?? null));
    });
    const unsubIssues = subscribeProjectIssues(project.id, (list) => {
      setIssues(list);
      setSelectedIssueId((prev) => (prev && list.some((i) => i.id === prev) ? prev : list[0]?.id ?? null));
    });
    const unsubPrs = subscribeProjectPullRequests(project.id, (list) => {
      setPullRequests(list);
      setSelectedPrId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0]?.id ?? null));
    });
    const unsubDisc = subscribeProjectDiscussions(project.id, (list) => {
      setDiscussions(list);
      setSelectedDiscussionId((prev) => (prev && list.some((d) => d.id === prev) ? prev : list[0]?.id ?? null));
    });
    const unsubMembers = subscribeProjectMembers(project.id, setMembers);

    return () => {
      unsubFiles();
      unsubIssues();
      unsubPrs();
      unsubDisc();
      unsubMembers();
    };
  }, [project.id]);

  useEffect(() => {
    if (!user) {
      setStarred(false);
      return;
    }
    checkUserStarred(project.id, user.uid).then(setStarred).catch(() => setStarred(false));
  }, [project.id, user]);

  useEffect(() => {
    if (!selectedIssueId) {
      setIssueComments([]);
      return;
    }
    return subscribeIssueComments(project.id, selectedIssueId, setIssueComments);
  }, [project.id, selectedIssueId]);

  useEffect(() => {
    if (!selectedPrId) {
      setPrComments([]);
      return;
    }
    return subscribePRComments(project.id, selectedPrId, setPrComments);
  }, [project.id, selectedPrId]);

  useEffect(() => {
    if (!selectedDiscussionId) {
      setDiscussionReplies([]);
      return;
    }
    return subscribeDiscussionReplies(project.id, selectedDiscussionId, setDiscussionReplies);
  }, [project.id, selectedDiscussionId]);

  const currentMember = useMemo(
    () => (user ? members.find((m) => m.uid === user.uid) ?? null : null),
    [members, user],
  );
  const isOwner = Boolean(user && project.ownerId === user.uid);
  const isMaintainer = Boolean(
    isOwner || currentMember?.role === 'owner' || currentMember?.role === 'maintainer',
  );

  const activeFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) ?? null,
    [files, selectedFileId],
  );
  const activeIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? null,
    [issues, selectedIssueId],
  );
  const activePr = useMemo(
    () => pullRequests.find((p) => p.id === selectedPrId) ?? null,
    [pullRequests, selectedPrId],
  );
  const activeDiscussion = useMemo(
    () => discussions.find((d) => d.id === selectedDiscussionId) ?? null,
    [discussions, selectedDiscussionId],
  );

  const filteredIssues = useMemo(() => {
    if (issueFilter === 'todas') return issues;
    return issues.filter((i) => i.status === issueFilter);
  }, [issues, issueFilter]);

  const draftDiff = useMemo(() => {
    if (!activeFile || !proposingPr) return null;
    return computeLineDiff(activeFile.content, draftCode);
  }, [activeFile, proposingPr, draftCode]);

  const activePrDiff = useMemo(() => {
    if (!activePr) return null;
    return computeLineDiff(activePr.originalContent, activePr.proposedContent);
  }, [activePr]);

  const handleToggleStar = async () => {
    if (!user) {
      await loginWithGoogle();
      return;
    }
    setActionError(null);
    try {
      const next = await toggleProjectStar(project.id, user.uid);
      setStarred(next);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível favoritar.');
    }
  };

  const handleJoinProject = async () => {
    if (!user || !profile) {
      await loginWithGoogle();
      return;
    }
    setActionBusy(true);
    setActionError(null);
    try {
      await joinProjectAsContributor(project.id, profile);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao participar do projeto.');
    } finally {
      setActionBusy(false);
    }
  };

  const startProposePr = () => {
    if (!user) {
      loginWithGoogle();
      return;
    }
    if (!activeFile) return;
    setDraftCode(activeFile.content);
    setPrTitle(`feat(${activeFile.path}): atualiza implementação`);
    setPrDescription('');
    setPrLinkedIssueId('');
    setShowDiffPreview(false);
    setProposingPr(true);
  };

  const handleSubmitPr = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !activeFile) return;
    if (draftCode === activeFile.content) {
      setActionError('Altere pelo menos uma linha do arquivo antes de abrir o Pull Request.');
      return;
    }
    if (prTitle.trim().length < 4 || prDescription.trim().length < 4) {
      setActionError('Informe um título e uma descrição com pelo menos 4 caracteres.');
      return;
    }

    setActionBusy(true);
    setActionError(null);
    try {
      await createPullRequest(project.id, profile, {
        title: prTitle,
        description: prDescription,
        targetFile: activeFile,
        proposedContent: draftCode,
        linkedIssueId: prLinkedIssueId,
      });
      setProposingPr(false);
      setActiveTab('prs');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao abrir Pull Request.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateFile = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !newFilePath.trim()) return;
    setActionBusy(true);
    setActionError(null);
    try {
      await createProjectFile(project.id, profile, {
        path: newFilePath,
        language: newFileLang,
        content: newFileContent,
      });
      setCreatingFile(false);
      setNewFilePath('');
      setNewFileContent('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao criar arquivo.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateIssue = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (issueTitle.trim().length < 4 || issueDesc.trim().length < 4) {
      setActionError('Título e descrição precisam ter pelo menos 4 caracteres.');
      return;
    }
    setActionBusy(true);
    setActionError(null);
    try {
      await createProjectIssue(project.id, profile, {
        title: issueTitle,
        description: issueDesc,
        label: issueLabel,
      });
      setCreatingIssue(false);
      setIssueTitle('');
      setIssueDesc('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao criar issue.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddIssueComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !activeIssue || !commentText.trim()) return;
    setActionBusy(true);
    try {
      await addIssueComment(project.id, activeIssue.id, profile, commentText);
      setCommentText('');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMergePr = async () => {
    if (!profile || !activePr) return;
    setActionBusy(true);
    setActionError(null);
    try {
      await mergePullRequest(project.id, activePr, profile);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao mesclar PR.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleClosePr = async () => {
    if (!activePr) return;
    setActionBusy(true);
    try {
      await closePullRequest(project.id, activePr.id);
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddPrComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !activePr || !prCommentText.trim()) return;
    setActionBusy(true);
    try {
      await addPRComment(project.id, activePr.id, profile, prCommentText);
      setPrCommentText('');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateDiscussion = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (discTitle.trim().length < 4 || discBody.trim().length < 4) {
      setActionError('Título e texto precisam ter pelo menos 4 caracteres.');
      return;
    }
    setActionBusy(true);
    setActionError(null);
    try {
      await createDiscussion(project.id, profile, {
        title: discTitle,
        body: discBody,
        category: discCategory,
      });
      setCreatingDiscussion(false);
      setDiscTitle('');
      setDiscBody('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao criar discussão.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !activeDiscussion || !replyText.trim()) return;
    setActionBusy(true);
    try {
      await addDiscussionReply(project.id, activeDiscussion.id, profile, replyText);
      setReplyText('');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCopyCode = () => {
    if (!activeFile) return;
    navigator.clipboard.writeText(activeFile.content);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const openPrCount = pullRequests.filter((p) => p.status === 'aberto').length;

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Repository Header */}
      <div className="space-y-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Projetos
          </button>
          <span aria-hidden="true">/</span>
          <span className="font-mono">@{project.ownerHandle}</span>
          <span aria-hidden="true">/</span>
          <span className="font-mono text-slate-900 dark:text-white font-medium">
            {project.name}
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
              {project.name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {project.description}
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums pt-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {project.language}
              </span>
              <span aria-hidden="true">·</span>
              <span>Licença {project.license}</span>
              <span aria-hidden="true">·</span>
              <span>{project.contributorsCount} colaboradores</span>
              <span aria-hidden="true">·</span>
              <span>{project.starsCount} estrelas</span>
              {project.tags.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{project.tags.join(', ')}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleStar}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                starred
                  ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${starred ? 'fill-amber-500 text-amber-500' : ''}`} />
              <span>{starred ? 'Com estrela' : 'Dar estrela'}</span>
              <span className="font-mono tabular-nums">{project.starsCount}</span>
            </button>

            {!currentMember && project.visibility === 'public' && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleJoinProject}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Participar como colaborador
              </button>
            )}
          </div>
        </div>

        {/* Workspace Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 pt-2">
          {(
            [
              { id: 'code', label: 'Código', count: files.length, icon: FileCode2 },
              { id: 'issues', label: 'Issues', count: project.openIssuesCount, icon: CircleDot },
              { id: 'prs', label: 'Pull Requests', count: openPrCount, icon: GitPullRequest },
              { id: 'discussions', label: 'Discussões', count: discussions.length, icon: MessageSquare },
              { id: 'members', label: 'Colaboradores', count: members.length, icon: Users },
            ] as Array<{ id: ProjectTab; label: string; count: number; icon: typeof FileCode2 }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums opacity-75">{tab.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs underline shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      {/* TAB 1: CODE & PR PROPOSAL */}
      {activeTab === 'code' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* File Tree */}
          <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Arquivos
              </span>
              {isMaintainer && (
                <button
                  type="button"
                  onClick={() => setCreatingFile((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Novo
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {files.length === 0 ? (
                <p className="p-4 text-xs text-slate-500 dark:text-slate-400">
                  Nenhum arquivo adicionado.
                </p>
              ) : (
                files.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSelectedFileId(f.id);
                      setProposingPr(false);
                    }}
                    className={`w-full text-left px-4 py-2.5 text-xs font-mono flex items-center justify-between gap-2 transition-colors ${
                      selectedFileId === f.id
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-medium'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="truncate">{f.path}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Code Viewer / New File Form / PR Proposal Editor */}
          <div className="lg:col-span-9 space-y-4">
            {creatingFile && isMaintainer && (
              <form
                onSubmit={handleCreateFile}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
                    Adicionar arquivo ao repositório
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCreatingFile(false)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={newFilePath}
                    onChange={(e) => setNewFilePath(e.target.value)}
                    placeholder="ex: src/utils/format.ts"
                    className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    required
                    value={newFileLang}
                    onChange={(e) => setNewFileLang(e.target.value)}
                    placeholder="Linguagem (ex: TypeScript)"
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <textarea
                  rows={8}
                  required
                  value={newFileContent}
                  onChange={(e) => setNewFileContent(e.target.value)}
                  placeholder="Cole ou escreva o código do arquivo..."
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                  >
                    Salvar arquivo
                  </button>
                </div>
              </form>
            )}

            {activeFile ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-medium text-slate-900 dark:text-white">
                      {activeFile.path}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {activeFile.language}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      Última edição por {activeFile.lastUpdatedByName}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCode ? 'Copiado' : 'Copiar'}
                    </button>
                    {!proposingPr && (
                      <button
                        type="button"
                        onClick={startProposePr}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Editar e propor PR
                      </button>
                    )}
                  </div>
                </div>

                {proposingPr ? (
                  <form onSubmit={handleSubmitPr} className="p-5 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Propor alteração em <span className="font-mono">{activeFile.path}</span>
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDiffPreview((v) => !v)}
                          className="px-3 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {showDiffPreview ? 'Voltar ao editor' : 'Visualizar diff'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setProposingPr(false)}
                          className="px-3 py-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>

                    {showDiffPreview && draftDiff ? (
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-slate-50 dark:bg-slate-950 font-mono text-xs">
                        <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 tabular-nums">
                          +{draftDiff.additions} adições · -{draftDiff.deletions} remoções
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-900">
                          {draftDiff.lines.map((line, idx) => (
                            <div
                              key={idx}
                              className={`flex px-3 py-0.5 whitespace-pre ${
                                line.type === 'added'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                                  : line.type === 'removed'
                                    ? 'bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
                                    : 'text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <span className="w-8 shrink-0 text-right pr-2 opacity-50 select-none tabular-nums">
                                {line.oldLineNumber ?? ''}
                              </span>
                              <span className="w-8 shrink-0 text-right pr-3 opacity-50 select-none tabular-nums">
                                {line.newLineNumber ?? ''}
                              </span>
                              <span className="w-4 shrink-0 select-none">
                                {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                              </span>
                              <span>{line.text}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <textarea
                        rows={14}
                        value={draftCode}
                        onChange={(e) => setDraftCode(e.target.value)}
                        className="w-full p-3 text-xs font-mono leading-relaxed rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        maxLength={140}
                        value={prTitle}
                        onChange={(e) => setPrTitle(e.target.value)}
                        placeholder="Título do Pull Request"
                        className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                      <select
                        value={prLinkedIssueId}
                        onChange={(e) => setPrLinkedIssueId(e.target.value)}
                        className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Vincular a uma issue (opcional)</option>
                        {issues
                          .filter((i) => i.status !== 'fechada')
                          .map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.title}
                            </option>
                          ))}
                      </select>
                    </div>

                    <textarea
                      rows={3}
                      required
                      maxLength={3000}
                      value={prDescription}
                      onChange={(e) => setPrDescription(e.target.value)}
                      placeholder="Descreva o que foi alterado e por quê..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors"
                      >
                        {actionBusy ? 'Enviando...' : 'Abrir Pull Request'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="overflow-x-auto bg-slate-50 dark:bg-slate-950 py-3 font-mono text-xs leading-relaxed">
                    {activeFile.content.split('\n').map((line, index) => (
                      <div key={index} className="flex px-4 hover:bg-slate-100/80 dark:hover:bg-slate-900/80">
                        <span className="w-10 shrink-0 text-right pr-4 text-slate-400 dark:text-slate-600 select-none tabular-nums">
                          {index + 1}
                        </span>
                        <span className="whitespace-pre text-slate-800 dark:text-slate-200">
                          {line}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
                Selecione um arquivo na árvore ao lado para visualizar o código.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ISSUES */}
      {activeTab === 'issues' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
              {(
                [
                  { id: 'todas', label: 'Todas' },
                  { id: 'aberta', label: 'Abertas' },
                  { id: 'em_progresso', label: 'Em progresso' },
                  { id: 'fechada', label: 'Fechadas' },
                ] as Array<{ id: 'todas' | IssueStatus; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIssueFilter(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    issueFilter === opt.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  loginWithGoogle();
                } else {
                  setCreatingIssue((v) => !v);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova issue
            </button>
          </div>

          {creatingIssue && user && (
            <form
              onSubmit={handleCreateIssue}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={issueTitle}
                  onChange={(e) => setIssueTitle(e.target.value)}
                  placeholder="Título claro da tarefa ou bug"
                  className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <select
                  value={issueLabel}
                  onChange={(e) => setIssueLabel(e.target.value as IssueLabel)}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="good-first-issue">good-first-issue</option>
                  <option value="bug">bug</option>
                  <option value="feature">feature</option>
                  <option value="docs">docs</option>
                  <option value="refactor">refactor</option>
                </select>
              </div>
              <textarea
                rows={3}
                required
                maxLength={4000}
                value={issueDesc}
                onChange={(e) => setIssueDesc(e.target.value)}
                placeholder="Critérios de aceitação, passos para reproduzir ou arquivos envolvidos..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreatingIssue(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  Publicar issue
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredIssues.length === 0 ? (
                <p className="p-6 text-sm text-slate-500 dark:text-slate-400 text-center">
                  Nenhuma issue nesta categoria.
                </p>
              ) : (
                filteredIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => setSelectedIssueId(issue.id)}
                    className={`w-full text-left p-4 space-y-1.5 transition-colors ${
                      selectedIssueId === issue.id
                        ? 'bg-blue-50/70 dark:bg-blue-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <CircleDot
                        className={`w-3.5 h-3.5 shrink-0 ${
                          issue.status === 'aberta'
                            ? 'text-emerald-600'
                            : issue.status === 'em_progresso'
                              ? 'text-amber-600'
                              : 'text-slate-400'
                        }`}
                      />
                      <span>{ISSUE_STATUS_TEXT[issue.status]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{issue.label}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white line-clamp-2">
                      {issue.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      por {issue.authorName}
                      {issue.assigneeName ? ` · assumida por ${issue.assigneeName}` : ''}
                    </p>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-7">
              {activeIssue ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                  <div className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {ISSUE_STATUS_TEXT[activeIssue.status]} · {activeIssue.label}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {user && profile && activeIssue.status !== 'fechada' && (
                          activeIssue.assigneeId === '' ? (
                            <button
                              type="button"
                              onClick={() => claimOrReleaseIssue(project.id, activeIssue.id, profile, 'claim')}
                              className="px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            >
                              Assumir issue
                            </button>
                          ) : activeIssue.assigneeId === user.uid ? (
                            <button
                              type="button"
                              onClick={() => claimOrReleaseIssue(project.id, activeIssue.id, profile, 'release')}
                              className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              Liberar issue
                            </button>
                          ) : null
                        )}

                        {isMaintainer && (
                          <button
                            type="button"
                            onClick={() =>
                              updateIssueStatus(
                                project.id,
                                activeIssue.id,
                                activeIssue.status,
                                activeIssue.status === 'fechada' ? 'aberta' : 'fechada',
                              )
                            }
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            {activeIssue.status === 'fechada' ? 'Reabrir issue' : 'Fechar issue'}
                          </button>
                        )}
                      </div>
                    </div>

                    <h3 className="text-lg font-display font-semibold text-slate-900 dark:text-white">
                      {activeIssue.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {activeIssue.description}
                    </p>
                  </div>

                  {/* Comments */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Comentários ({issueComments.length})
                    </h4>

                    {issueComments.map((c) => (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1.5"
                      >
                        <div className="flex items-center gap-2">
                          <img
                            src={c.authorAvatar}
                            alt={c.authorName}
                            referrerPolicy="no-referrer"
                            className="w-5 h-5 rounded-full object-cover"
                          />
                          <span className="text-xs font-medium text-slate-900 dark:text-white">
                            {c.authorName}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                          {c.body}
                        </p>
                      </div>
                    ))}

                    {user ? (
                      <form onSubmit={handleAddIssueComment} className="flex gap-2 pt-2">
                        <input
                          type="text"
                          required
                          maxLength={2000}
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          placeholder="Escreva um comentário técnico..."
                          className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                        >
                          Comentar
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={loginWithGoogle}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Entre com Google para comentar nesta issue
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
                  Selecione uma issue para acompanhar os detalhes e comentários.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PULL REQUESTS */}
      {activeTab === 'prs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {pullRequests.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Nenhum Pull Request aberto ainda.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('code')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Ir para Código e propor uma alteração
                </button>
              </div>
            ) : (
              pullRequests.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => setSelectedPrId(pr.id)}
                  className={`w-full text-left p-4 space-y-1.5 transition-colors ${
                    selectedPrId === pr.id
                      ? 'bg-blue-50/70 dark:bg-blue-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs">
                    <GitPullRequest
                      className={`w-3.5 h-3.5 shrink-0 ${
                        pr.status === 'aberto'
                          ? 'text-emerald-600'
                          : pr.status === 'mesclado'
                            ? 'text-blue-600'
                            : 'text-slate-400'
                      }`}
                    />
                    <span className="text-slate-600 dark:text-slate-300 font-medium">
                      {PR_STATUS_TEXT[pr.status]}
                    </span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 truncate">
                      {pr.targetFilePath}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white line-clamp-2">
                    {pr.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    por {pr.authorName}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8">
            {activePr && activePrDiff ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="space-y-1.5">
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {PR_STATUS_TEXT[activePr.status]} · {activePr.targetFilePath} · +{activePrDiff.additions} / -{activePrDiff.deletions}
                    </div>
                    <h3 className="text-lg font-display font-semibold text-slate-900 dark:text-white">
                      {activePr.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {activePr.description}
                    </p>
                  </div>

                  {activePr.status === 'aberto' && isMaintainer && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleMergePr}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        Aprovar e mesclar
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleClosePr}
                        className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Fechar PR
                      </button>
                    </div>
                  )}
                </div>

                {/* Line-by-line Diff Viewer */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-slate-50 dark:bg-slate-950 font-mono text-xs">
                  {activePrDiff.lines.map((line, idx) => (
                    <div
                      key={idx}
                      className={`flex px-3 py-0.5 whitespace-pre ${
                        line.type === 'added'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                          : line.type === 'removed'
                            ? 'bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
                            : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="w-8 shrink-0 text-right pr-2 opacity-50 select-none tabular-nums">
                        {line.oldLineNumber ?? ''}
                      </span>
                      <span className="w-8 shrink-0 text-right pr-3 opacity-50 select-none tabular-nums">
                        {line.newLineNumber ?? ''}
                      </span>
                      <span className="w-4 shrink-0 select-none">
                        {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                      </span>
                      <span>{line.text}</span>
                    </div>
                  ))}
                </div>

                {/* PR Review Comments */}
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Revisão de código ({prComments.length})
                  </h4>
                  {prComments.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1"
                    >
                      <div className="flex items-center gap-2">
                        <img
                          src={c.authorAvatar}
                          alt={c.authorName}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-cover"
                        />
                        <span className="text-xs font-medium text-slate-900 dark:text-white">
                          {c.authorName}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300">{c.body}</p>
                    </div>
                  ))}
                  {user && (
                    <form onSubmit={handleAddPrComment} className="flex gap-2">
                      <input
                        type="text"
                        required
                        maxLength={2000}
                        value={prCommentText}
                        onChange={(e) => setPrCommentText(e.target.value)}
                        placeholder="Adicionar comentário de revisão..."
                        className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                      >
                        Enviar revisão
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
                Selecione um Pull Request para inspecionar o diff de código.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DISCUSSIONS */}
      {activeTab === 'discussions' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (!user) loginWithGoogle();
                else setCreatingDiscussion((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova discussão
            </button>
          </div>

          {creatingDiscussion && user && (
            <form
              onSubmit={handleCreateDiscussion}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={discTitle}
                  onChange={(e) => setDiscTitle(e.target.value)}
                  placeholder="Assunto ou proposta técnica (RFC)"
                  className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <select
                  value={discCategory}
                  onChange={(e) => setDiscCategory(e.target.value as DiscussionCategory)}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="rfc">RFC</option>
                  <option value="arquitetura">Arquitetura</option>
                  <option value="duvida">Dúvida</option>
                  <option value="anuncio">Anúncio</option>
                </select>
              </div>
              <textarea
                rows={3}
                required
                maxLength={4000}
                value={discBody}
                onChange={(e) => setDiscBody(e.target.value)}
                placeholder="Compartilhe contexto técnico, alternativas e perguntas para a comunidade..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreatingDiscussion(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  Publicar discussão
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
              {discussions.length === 0 ? (
                <p className="p-6 text-sm text-slate-500 text-center">
                  Nenhuma discussão aberta neste projeto.
                </p>
              ) : (
                discussions.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDiscussionId(d.id)}
                    className={`w-full text-left p-4 space-y-1 transition-colors ${
                      selectedDiscussionId === d.id
                        ? 'bg-blue-50/70 dark:bg-blue-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {d.category} · {d.repliesCount} respostas
                    </p>
                    <p className="text-sm font-medium text-slate-900 dark:text-white line-clamp-2">
                      {d.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      por {d.authorName}
                    </p>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-7">
              {activeDiscussion ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                  <div className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {activeDiscussion.category} · por {activeDiscussion.authorName}
                    </span>
                    <h3 className="text-lg font-display font-semibold text-slate-900 dark:text-white">
                      {activeDiscussion.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {activeDiscussion.body}
                    </p>
                  </div>

                  <div className="space-y-3">
                    {discussionReplies.map((r) => (
                      <div
                        key={r.id}
                        className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1"
                      >
                        <div className="flex items-center gap-2">
                          <img
                            src={r.authorAvatar}
                            alt={r.authorName}
                            referrerPolicy="no-referrer"
                            className="w-5 h-5 rounded-full object-cover"
                          />
                          <span className="text-xs font-medium text-slate-900 dark:text-white">
                            {r.authorName}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-300">{r.body}</p>
                      </div>
                    ))}

                    {user && (
                      <form onSubmit={handleAddReply} className="flex gap-2">
                        <input
                          type="text"
                          required
                          maxLength={2000}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Responder à discussão..."
                          className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                        >
                          Responder
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
                  Selecione uma discussão para ler e participar.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: MEMBERS */}
      {activeTab === 'members' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Pessoa colaboradora</th>
                <th className="py-3 px-4">Handle</th>
                <th className="py-3 px-4">Papel</th>
                {isOwner && <th className="py-3 px-4 text-right">Permissão</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {members.map((m) => (
                <tr key={m.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={m.avatarUrl}
                        alt={m.displayName}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover"
                      />
                      <span className="font-medium text-slate-900 dark:text-white">
                        {m.displayName}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                    @{m.handle}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                    {ROLE_LABELS[m.role]}
                  </td>
                  {isOwner && (
                    <td className="py-3 px-4 text-right">
                      {m.role !== 'owner' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateMemberRole(
                              project.id,
                              m.uid,
                              m.role === 'maintainer' ? 'contributor' : 'maintainer',
                            )
                          }
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {m.role === 'maintainer'
                            ? 'Mover para colaborador'
                            : 'Promover a mantenedor'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
