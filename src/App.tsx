import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { WifiOff } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BluewhitePortal3D } from './components/BluewhitePortal3D';
import { KodaTopBar } from './components/KodaTopBar';
import { KodaWorkspace } from './components/KodaWorkspace';
import { AgentsCatalogView } from './components/AgentsCatalogView';
import { RadarView } from './components/RadarView';
import { DeployHubView } from './components/DeployHubView';
import { PluginsView } from './components/PluginsView';
import { PermissionsView } from './components/PermissionsView';
import { SessionsView } from './components/SessionsView';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { TokenHandoffModal } from './components/TokenHandoffModal';
import { PCInstallerModal } from './components/PCInstallerModal';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  openFolderWithNativePicker,
  readFolderFromFileList,
  type OpenedFolderBundle,
} from './utils/folderLoader';
import {
  BUILTIN_PROVIDERS,
  DEFAULT_AUTONOMOUS_PERMISSIONS,
  DRAGAO_DEEP_AGENTS,
  INITIAL_PROJECT_MEMORY,
  STARTER_WORKSPACE_FILES,
} from './data/marketCatalog';
import {
  DEFAULT_VISUAL_SETTINGS,
  FUTURISTIC_THEMES,
  MONO_FONTS,
  UI_FONT_PAIRS,
} from './data/themesAndPlugins';
import {
  deleteFirestoreProvider,
  fetchFirestoreMemory,
  fetchFirestorePermissions,
  fetchFirestoreProviders,
  fetchFirestoreSessions,
  fetchProviderEnvStatus,
  loadLocalCustomProviders,
  loadLocalMemory,
  loadLocalPermissions,
  loadLocalSessions,
  loadLocalVisualSettings,
  loadLocalWorkspaceFiles,
  orchestrateAgents,
  persistSessionTurn,
  publishLivePreview,
  runRadarNetworkScan,
  saveFirestoreMemory,
  saveFirestorePermissions,
  saveFirestoreProvider,
  saveLocalCustomProviders,
  saveLocalMemory,
  saveLocalPermissions,
  saveLocalSessions,
  saveLocalVisualSettings,
  saveLocalWorkspaceFiles,
} from './services/kodaService';
import type {
  AIProvider,
  ActionAuditEntry,
  AutonomousPermissions,
  ChatMessage,
  CodingSession,
  DeepAgentSpec,
  FilePatch,
  HandoffTokenRecord,
  KodaView,
  PreviewPublishResult,
  ProjectMemory,
  RadarScanReport,
  VisualEnvironmentSettings,
  WorkspaceFile,
} from './types/koda';

function makeSafeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function guessLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  const langMap: Record<string, string> = {
    ts: 'TypeScript',
    tsx: 'TypeScript',
    js: 'JavaScript',
    jsx: 'JavaScript',
    py: 'Python',
    go: 'Go',
    rs: 'Rust',
    md: 'Markdown',
    json: 'JSON',
    css: 'CSS',
  };
  return langMap[ext] || 'TypeScript';
}

function DragaoAzulShell() {
  const { user, authReady } = useAuth();
  const isOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<KodaView>('workspace');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [pcInstallerOpen, setPcInstallerOpen] = useState(false);
  const [showPortal3D, setShowPortal3D] = useState(true);
  const [openedFolderName, setOpenedFolderName] = useState<string | null>(null);
  const [folderNotice, setFolderNotice] = useState<string | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [activeHandoffToken, setActiveHandoffToken] = useState<HandoffTokenRecord | null>(null);
  const [previewInfo, setPreviewInfo] = useState<PreviewPublishResult | null>(null);
  const [publishingPreview, setPublishingPreview] = useState(false);

  // Futuristic Theme, Fonts & Visual Plugins Engine
  const [visualSettings, setVisualSettings] = useState<VisualEnvironmentSettings>(() =>
    loadLocalVisualSettings(DEFAULT_VISUAL_SETTINGS),
  );
  const [lastDarkThemeId, setLastDarkThemeId] = useState<string>('abyssal-blue');

  const activeTheme = useMemo(
    () =>
      FUTURISTIC_THEMES.find((t) => t.id === visualSettings.themeId) ??
      FUTURISTIC_THEMES[0],
    [visualSettings.themeId],
  );
  const darkMode = activeTheme.mode === 'dark';

  const handleUpdateVisualSettings = useCallback((next: VisualEnvironmentSettings) => {
    const targetTheme = FUTURISTIC_THEMES.find((t) => t.id === next.themeId);
    if (targetTheme && targetTheme.mode === 'dark') {
      setLastDarkThemeId(targetTheme.id);
    }
    setVisualSettings(next);
    saveLocalVisualSettings(next);
  }, []);

  const handleToggleDarkMode = useCallback(() => {
    if (darkMode) {
      handleUpdateVisualSettings({ ...visualSettings, themeId: 'bluewhite-sky' });
    } else {
      handleUpdateVisualSettings({
        ...visualSettings,
        themeId: lastDarkThemeId || 'abyssal-blue',
      });
    }
  }, [darkMode, lastDarkThemeId, visualSettings, handleUpdateVisualSettings]);

  // Apply live CSS variables and font families to documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (activeTheme.mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const p = activeTheme.palette;
    root.style.setProperty('--dragao-bg', p.bg);
    root.style.setProperty('--dragao-surface', p.surface);
    root.style.setProperty('--dragao-surface-alt', p.surfaceAlt);
    root.style.setProperty('--dragao-border', p.border);
    root.style.setProperty('--dragao-accent', p.accent);
    root.style.setProperty('--dragao-accent-soft', p.accentSoft);
    root.style.setProperty('--dragao-accent-glow', p.accentGlow);
    root.style.setProperty('--dragao-text', p.text);
    root.style.setProperty('--dragao-muted', p.muted);

    const uiPair =
      UI_FONT_PAIRS.find((f) => f.id === visualSettings.uiFontPairId) ??
      UI_FONT_PAIRS[0];
    const monoFont =
      MONO_FONTS.find((m) => m.id === visualSettings.monoFontId) ?? MONO_FONTS[0];

    root.style.setProperty('--font-display', uiPair.displayFamily);
    root.style.setProperty('--font-sans', uiPair.bodyFamily);
    root.style.setProperty('--font-mono', monoFont.family);
    root.style.setProperty('--ui-font-scale', String(visualSettings.uiFontScale ?? 1));
    root.style.setProperty('--editor-font-size', `${visualSettings.editorFontSize}px`);
    root.style.setProperty('--editor-line-height', String(visualSettings.editorLineHeight));
    root.style.setProperty(
      '--editor-ligatures',
      visualSettings.codeLigatures === false ? 'none' : 'normal',
    );
    root.style.setProperty('--dragao-grid-opacity', String(visualSettings.gridOpacity));
    root.style.setProperty('--dragao-glass-blur', `${visualSettings.glassBlurPx}px`);
    root.style.setProperty('--dragao-glow-strength', String(visualSettings.glowStrength));
  }, [activeTheme, visualSettings]);

  // Global Ctrl+K / Cmd+K listener when plugin-command-palette is enabled
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        visualSettings.enabledPlugins['plugin-command-palette']
      ) {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visualSettings.enabledPlugins]);

  // Providers & Server Secrets Status
  const [customProviders, setCustomProviders] = useState<AIProvider[]>(() =>
    loadLocalCustomProviders(),
  );
  const [disabledBuiltinIds, setDisabledBuiltinIds] = useState<string[]>([]);
  const [envStatus, setEnvStatus] = useState<Record<string, boolean>>({});

  // Autonomous Permissions, Evolving Memory & Audit Log
  const [permissions, setPermissions] = useState<AutonomousPermissions>(() =>
    loadLocalPermissions(DEFAULT_AUTONOMOUS_PERMISSIONS),
  );
  const [memory, setMemory] = useState<ProjectMemory>(() =>
    loadLocalMemory(INITIAL_PROJECT_MEMORY),
  );
  const [auditLog, setAuditLog] = useState<ActionAuditEntry[]>([]);

  const appendAudit = useCallback(
    (kind: ActionAuditEntry['kind'], summary: string) => {
      setAuditLog((prev) => [
        {
          id: makeSafeId('audit'),
          timestamp: new Date().toISOString(),
          kind,
          summary,
        },
        ...prev.slice(0, 49),
      ]);
    },
    [],
  );

  // Radar State
  const [radarReport, setRadarReport] = useState<RadarScanReport | null>(null);
  const [scanningRadar, setScanningRadar] = useState(false);

  // Agent, Model, Mode & Session State
  const [selectedProviderId, setSelectedProviderId] = useState<string>('google-gemini');
  const [selectedModelId, setSelectedModelId] = useState<string>('gemini-4-hydrogen');
  const [selectedAgent, setSelectedAgent] = useState<DeepAgentSpec>(DRAGAO_DEEP_AGENTS[1]);
  const [teamMode, setTeamMode] = useState<boolean>(() => permissions.multiAgentCollaboration);
  const [mode, setMode] = useState<'build' | 'plan'>('build');

  const allProviders = useMemo<AIProvider[]>(() => {
    const builtins = BUILTIN_PROVIDERS.map((p) => ({
      ...p,
      enabled: !disabledBuiltinIds.includes(p.id),
    }));
    return [...builtins, ...customProviders];
  }, [customProviders, disabledBuiltinIds]);

  const refreshEnvStatus = useCallback(async (list: AIProvider[]) => {
    const vars = list.map((p) => p.envVarName).filter((v) => v && v !== 'NONE');
    const status = await fetchProviderEnvStatus(vars);
    setEnvStatus(status);
  }, []);

  const handleScanRadar = useCallback(async () => {
    setScanningRadar(true);
    try {
      const report = await runRadarNetworkScan(allProviders);
      setRadarReport(report);
      if (permissions.autoRadarSelect && report.bestNetworkId) {
        const bestNet = report.results.find((r) => r.id === report.bestNetworkId);
        const targetProv = allProviders.find((p) => p.id === report.bestNetworkId);
        if (bestNet && targetProv && targetProv.models.length > 0) {
          setSelectedProviderId(targetProv.id);
          setSelectedModelId(bestNet.recommendedModel || targetProv.models[0].id);
          appendAudit(
            'radar_route',
            `Radar conectou em ${bestNet.name} (${bestNet.latencyMs} ms · score ${bestNet.score}).`,
          );
        }
      }
    } catch {
      // Radar scan failure leaves previous route intact
    } finally {
      setScanningRadar(false);
    }
  }, [allProviders, permissions.autoRadarSelect, appendAudit]);

  useEffect(() => {
    refreshEnvStatus(allProviders);
  }, [allProviders, refreshEnvStatus]);

  useEffect(() => {
    handleScanRadar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allProviders.length]);

  // Load Firestore data when signed in
  useEffect(() => {
    if (!authReady || !user) return;

    fetchFirestoreProviders(user.uid)
      .then((remote) => {
        if (remote.length > 0) {
          setCustomProviders(remote);
          saveLocalCustomProviders(remote);
        }
      })
      .catch(() => {});

    fetchFirestoreSessions(user.uid)
      .then((remoteSessions) => {
        if (remoteSessions.length > 0) {
          setSessions(remoteSessions);
          saveLocalSessions(remoteSessions);
        }
      })
      .catch(() => {});

    fetchFirestoreMemory(user.uid)
      .then((remoteMemory) => {
        if (remoteMemory) {
          setMemory(remoteMemory);
          saveLocalMemory(remoteMemory);
        }
      })
      .catch(() => {});

    fetchFirestorePermissions(user.uid)
      .then((remotePerms) => {
        if (remotePerms) {
          setPermissions(remotePerms);
          saveLocalPermissions(remotePerms);
          setTeamMode(remotePerms.multiAgentCollaboration);
        }
      })
      .catch(() => {});
  }, [authReady, user]);

  // Workspace Files
  const [files, setFiles] = useState<WorkspaceFile[]>(() =>
    loadLocalWorkspaceFiles(STARTER_WORKSPACE_FILES),
  );
  const [activeFileId, setActiveFileId] = useState<string>(() => files[0]?.id ?? '');

  useEffect(() => {
    saveLocalWorkspaceFiles(files);
  }, [files]);

  const [sessions, setSessions] = useState<CodingSession[]>(() => loadLocalSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>(() => makeSafeId('sess'));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const handleChangePermissions = async (next: AutonomousPermissions) => {
    setPermissions(next);
    setTeamMode(next.multiAgentCollaboration);
    saveLocalPermissions(next);
    if (user) {
      await saveFirestorePermissions(user.uid, next).catch(() => {});
    }
  };

  const handleUpdateMemory = async (next: ProjectMemory) => {
    setMemory(next);
    saveLocalMemory(next);
    if (user) {
      await saveFirestoreMemory(user.uid, next).catch(() => {});
    }
  };

  const handleResetMemory = () => {
    const fresh: ProjectMemory = {
      ...INITIAL_PROJECT_MEMORY,
      updatedAt: new Date().toISOString(),
    };
    handleUpdateMemory(fresh);
  };

  const handleSelectProviderModel = (providerId: string, modelId: string) => {
    setSelectedProviderId(providerId);
    setSelectedModelId(modelId);
    setActiveView('workspace');
  };

  const handleSelectAgent = (agent: DeepAgentSpec) => {
    setSelectedAgent(agent);
    setTeamMode(false);
    setMode(agent.defaultMode);
    setActiveView('workspace');
  };

  const handleActivateTeamMode = () => {
    setTeamMode(true);
    setMode('build');
    setActiveView('workspace');
  };

  const handleNewSession = () => {
    setActiveSessionId(makeSafeId('sess'));
    setMessages([]);
    setChatError(null);
    setActiveView('workspace');
  };

  const handleResumeSession = (session: CodingSession) => {
    setActiveSessionId(session.id);
    setSelectedProviderId(session.providerId);
    setSelectedModelId(session.modelId);
    const foundAgent =
      DRAGAO_DEEP_AGENTS.find((a) => a.id === session.agentId) ?? DRAGAO_DEEP_AGENTS[1];
    setSelectedAgent(foundAgent);
    setMode(session.mode);
    setMessages(session.messages);
    setChatError(null);
    setActiveView('workspace');
  };

  const handleDeleteSession = (sessionId: string) => {
    const next = sessions.filter((s) => s.id !== sessionId);
    setSessions(next);
    saveLocalSessions(next);
    if (sessionId === activeSessionId) {
      handleNewSession();
    }
  };

  const handleAddProvider = async (provider: AIProvider) => {
    const next = [...customProviders, provider];
    setCustomProviders(next);
    saveLocalCustomProviders(next);
    if (user) {
      await saveFirestoreProvider(user.uid, provider);
    }
    const updatedList = [...BUILTIN_PROVIDERS, ...next];
    runRadarNetworkScan(updatedList)
      .then((report) => setRadarReport(report))
      .catch(() => {});
  };

  const handleToggleProvider = async (providerId: string) => {
    const customTarget = customProviders.find((p) => p.id === providerId);
    if (customTarget) {
      const updated: AIProvider = { ...customTarget, enabled: !customTarget.enabled };
      const next = customProviders.map((p) => (p.id === providerId ? updated : p));
      setCustomProviders(next);
      saveLocalCustomProviders(next);
      if (user) {
        await saveFirestoreProvider(user.uid, updated);
      }
      return;
    }

    setDisabledBuiltinIds((prev) =>
      prev.includes(providerId)
        ? prev.filter((id) => id !== providerId)
        : [...prev, providerId],
    );
  };

  const handleDeleteProvider = async (providerId: string) => {
    const next = customProviders.filter((p) => p.id !== providerId);
    setCustomProviders(next);
    saveLocalCustomProviders(next);
    if (selectedProviderId === providerId) {
      setSelectedProviderId('google-gemini');
      setSelectedModelId('gemini-4-hydrogen');
    }
    if (user) {
      await deleteFirestoreProvider(user.uid, providerId);
    }
  };

  const applyPatchesToWorkspace = useCallback(
    (patches: FilePatch[], allowCreate: boolean) => {
      if (patches.length === 0) return;

      setFiles((prev) => {
        const nextFiles = [...prev];
        let lastTouchedId: string | null = null;

        for (const patch of patches) {
          const existingIndex = nextFiles.findIndex((f) => f.path === patch.filePath);
          if (existingIndex >= 0) {
            const target = nextFiles[existingIndex];
            nextFiles[existingIndex] = { ...target, content: patch.content };
            lastTouchedId = target.id;
            appendAudit('patch_applied', `Atualizado ${patch.filePath}: ${patch.summary}`);
          } else if (allowCreate || patch.action === 'create') {
            const created: WorkspaceFile = {
              id: makeSafeId('file'),
              path: patch.filePath,
              language: guessLanguage(patch.filePath),
              content: patch.content,
            };
            nextFiles.push(created);
            lastTouchedId = created.id;
            appendAudit('file_created', `Criado ${patch.filePath}: ${patch.summary}`);
          }
        }

        if (lastTouchedId) {
          setActiveFileId(lastTouchedId);
        }
        return nextFiles;
      });
    },
    [appendAudit],
  );

  const handleApplyPatchesManual = (messageId: string, patches: FilePatch[]) => {
    applyPatchesToWorkspace(patches, true);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, patchesApplied: true } : m)),
    );
  };

  const handleSendPrompt = async (
    text: string,
    overrides?: {
      providerIdOverride?: string;
      modelIdOverride?: string;
      teamModeOverride?: boolean;
      handoffOverride?: HandoffTokenRecord | null;
    },
  ) => {
    const effectiveProviderId = overrides?.providerIdOverride ?? selectedProviderId;
    const effectiveModelId = overrides?.modelIdOverride ?? selectedModelId;
    const effectiveTeamMode = overrides?.teamModeOverride ?? teamMode;
    const effectiveHandoff =
      overrides?.handoffOverride !== undefined ? overrides.handoffOverride : activeHandoffToken;

    const provider =
      allProviders.find((p) => p.id === effectiveProviderId) ?? allProviders[0];
    const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];

    const userMsg: ChatMessage = {
      id: makeSafeId('msg'),
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setSending(true);
    setChatError(null);

    try {
      const result = await orchestrateAgents({
        provider,
        modelId: effectiveModelId,
        agentId: selectedAgent.id,
        agentName: selectedAgent.name,
        teamMode: effectiveTeamMode,
        mode,
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        files,
        activeFilePath: activeFile?.path || '',
        projectMemory: memory,
        permissions,
        compactContext: Boolean(visualSettings.compactContextTokens),
        handoffTokenContext: effectiveHandoff?.summaryText,
      });

      if (effectiveHandoff) {
        setActiveHandoffToken(null);
      }

      if (effectiveTeamMode) {
        appendAudit(
          'team_run',
          `Pioneiros DRAGÃO AZUL executados via ${result.routedProviderName} (${result.modelUsed}).`,
        );
      } else if (effectiveHandoff) {
        appendAudit(
          'team_run',
          `Continuação com ${result.routedProviderName} (${result.modelUsed}) usando token ${effectiveHandoff.tokenCode}.`,
        );
      }

      if (result.failoverUsed && result.failoverReason) {
        appendAudit('radar_route', result.failoverReason);
      }

      const eligiblePatches = permissions.autoCreateFiles
        ? result.patches
        : result.patches.filter((p) => p.action !== 'create');

      const shouldAutoApply = permissions.autoApplyPatches && eligiblePatches.length > 0;
      if (shouldAutoApply) {
        applyPatchesToWorkspace(eligiblePatches, permissions.autoCreateFiles);
      }

      if (permissions.autoLearnMemory && result.learnedInsights) {
        const insights = result.learnedInsights;
        const mergeUnique = (base: string[], additions?: string[], max = 16) => {
          const set = new Set(base);
          for (const item of additions || []) {
            if (item && item.trim()) set.add(item.trim());
          }
          return Array.from(set).slice(-max);
        };

        const updatedMemory: ProjectMemory = {
          projectGoal: insights.projectGoal?.trim() || memory.projectGoal,
          stack: mergeUnique(memory.stack, insights.newStack, 16),
          conventions: mergeUnique(memory.conventions, insights.newConventions, 16),
          decisions: mergeUnique(memory.decisions, insights.newDecisions, 24),
          recentChanges: insights.milestoneSummary?.trim()
            ? [...memory.recentChanges, insights.milestoneSummary.trim()].slice(-24)
            : memory.recentChanges,
          updatedAt: new Date().toISOString(),
        };
        handleUpdateMemory(updatedMemory);
        if (insights.milestoneSummary) {
          appendAudit('memory_learned', insights.milestoneSummary);
        }
      }

      const assistantMsg: ChatMessage = {
        id: makeSafeId('msg'),
        role: 'assistant',
        content: result.reply,
        createdAt: new Date().toISOString(),
        agentName: effectiveTeamMode
          ? 'Pioneiros DRAGÃO AZUL (4 Agentes)'
          : effectiveHandoff
            ? `Continuação · ${provider.name}`
            : selectedAgent.shortLabel,
        modelUsed: result.modelUsed,
        providerName: result.routedProviderName,
        failoverUsed: result.failoverUsed,
        mode,
        patches: result.patches,
        patchesApplied: shouldAutoApply,
        agentSteps: result.agentSteps,
        tokenUsage: result.tokenUsage,
        handoffStage: effectiveTeamMode
          ? 'pioneers'
          : effectiveHandoff
            ? 'external-continuation'
            : undefined,
      };

      const finalMessages = [...nextMessages, assistantMsg];
      setMessages(finalMessages);

      const isNewSession = messages.length === 0;
      const updatedSession: CodingSession = {
        id: activeSessionId,
        title: nextMessages[0]?.content.slice(0, 72) || 'Sessão DRAGÃO AZUL',
        providerId: provider.id,
        modelId: result.modelUsed,
        agentId: effectiveTeamMode ? 'team-4' : selectedAgent.id,
        mode,
        updatedAt: new Date().toISOString(),
        messages: finalMessages,
      };

      const mergedSessions = [
        updatedSession,
        ...sessions.filter((s) => s.id !== activeSessionId),
      ];
      setSessions(mergedSessions);
      saveLocalSessions(mergedSessions);

      if (user) {
        persistSessionTurn(
          user.uid,
          updatedSession,
          [userMsg, assistantMsg],
          isNewSession,
        ).catch(() => {});
      }
    } catch (err) {
      const errorText =
        err instanceof Error ? err.message : 'Erro ao consultar os agentes DRAGÃO AZUL.';
      const errMsg: ChatMessage = {
        id: makeSafeId('msg'),
        role: 'assistant',
        content: errorText,
        createdAt: new Date().toISOString(),
        agentName: effectiveTeamMode ? 'Pioneiros DRAGÃO AZUL' : selectedAgent.shortLabel,
        modelUsed: effectiveModelId,
        providerName: provider.name,
        errorFlag: true,
      };
      setMessages([...nextMessages, errMsg]);
    } finally {
      setSending(false);
    }
  };

  const handleUpdateFileContent = (id: string, content: string) => {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, content } : f)));
  };

  const handleCreateFile = (path: string, language: string) => {
    const existing = files.find((f) => f.path === path);
    if (existing) {
      setActiveFileId(existing.id);
      return;
    }
    const created: WorkspaceFile = {
      id: makeSafeId('file'),
      path,
      language,
      content: `// ${path}\n`,
    };
    setFiles((prev) => [...prev, created]);
    setActiveFileId(created.id);
  };

  const handleDeleteFile = (id: string) => {
    setFiles((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (id === activeFileId && next[0]) {
        setActiveFileId(next[0].id);
      }
      return next;
    });
  };

  const handleResetFiles = () => {
    setFiles(STARTER_WORKSPACE_FILES);
    setActiveFileId(STARTER_WORKSPACE_FILES[0].id);
    setOpenedFolderName(null);
    setFolderNotice(null);
  };

  const handleCreateOrUpdateFile = (path: string, language: string, content: string) => {
    setFiles((prev) => {
      const idx = prev.findIndex((f) => f.path === path);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], content };
        setActiveFileId(next[idx].id);
        return next;
      }
      const created: WorkspaceFile = {
        id: makeSafeId('file'),
        path,
        language,
        content,
      };
      setActiveFileId(created.id);
      return [...prev, created];
    });
    appendAudit('file_created', `Design tokens salvos em ${path}.`);
  };

  const handlePublishPreview = useCallback(async (): Promise<PreviewPublishResult | null> => {
    setPublishingPreview(true);
    try {
      const result = await publishLivePreview(files, previewInfo?.previewId);
      setPreviewInfo(result);
      appendAudit(
        'radar_route',
        `Prévia ao vivo publicada (${result.fileCount} arquivos) em ${result.previewUrl}.`,
      );
      return result;
    } catch {
      return null;
    } finally {
      setPublishingPreview(false);
    }
  }, [files, previewInfo?.previewId, appendAudit]);

  const handleCreateStarterIndexHtml = useCallback(() => {
    const htmlContent = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Projeto DRAGÃO AZUL - BLUE</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; min-height: 100vh; display: grid; place-items: center; background: #040914; color: #f8fafc; }
      main { max-width: 560px; padding: 32px; border-radius: 16px; border: 1px solid rgba(56,189,248,0.35); background: rgba(15,23,42,0.85); }
      h1 { margin: 0 0 8px; font-size: 24px; color: #38bdf8; }
      p { margin: 0 0 18px; color: #cbd5e1; line-height: 1.5; }
      button { background: #2563eb; color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; }
      button:hover { background: #1d4ed8; }
    </style>
  </head>
  <body>
    <main>
      <h1>DRAGÃO AZUL - BLUE · Web Starter</h1>
      <p>Edite este arquivo no Workspace ou peça aos 4 Agentes Pioneiros para evoluir sua aplicação.</p>
      <button type="button" onclick="document.getElementById('status').textContent = 'Interação ativa em ' + new Date().toLocaleTimeString()">Testar interação</button>
      <p id="status" style="margin-top: 14px; font-family: monospace; color: #34d399;"></p>
    </main>
  </body>
</html>
`;
    handleCreateOrUpdateFile('index.html', 'HTML', htmlContent);
  }, []);

  const handleAskPioneersPrepareDeploy = useCallback(() => {
    setTeamMode(true);
    setMode('build');
    setActiveView('workspace');
    handleSendPrompt(
      'Revise os arquivos atuais, valide tipagem, garanta que exista um index.html pronto para produção e configure os manifestos de deploy necessários.',
      { teamModeOverride: true },
    );
  }, [handleSendPrompt]);

  const handleSwitchToPioneers = () => {
    setTeamMode(true);
    setMode('build');
    setActiveView('workspace');
    appendAudit('team_run', 'Retomou os 4 Agentes Pioneiros DRAGÃO AZUL.');
  };

  const applyOpenedFolderBundle = useCallback(
    (bundle: OpenedFolderBundle) => {
      if (bundle.files.length === 0) {
        setFolderNotice(
          `Nenhum arquivo de código editável foi encontrado em "${bundle.folderName}".`,
        );
        setShowPortal3D(false);
        setActiveView('workspace');
        return;
      }
      setFiles(bundle.files);
      setActiveFileId(bundle.files[0]?.id ?? '');
      handleUpdateMemory(bundle.suggestedMemory);
      setOpenedFolderName(bundle.folderName);
      setPreviewInfo(null);
      setShowPortal3D(false);
      setActiveView('workspace');
      const skippedText =
        bundle.skippedCount > 0 ? ` · ${bundle.skippedCount} ignorados` : '';
      setFolderNotice(
        `Pasta "${bundle.folderName}" aberta (${bundle.files.length} arquivos · Stack: ${bundle.inferredStack.join(', ')}${skippedText}).`,
      );
      appendAudit(
        'file_created',
        `Pasta local "${bundle.folderName}" carregada (${bundle.files.length} arquivos).`,
      );
    },
    [appendAudit],
  );

  const handleTriggerOpenFolder = useCallback(async () => {
    try {
      const bundle = await openFolderWithNativePicker(memory);
      if (bundle) {
        applyOpenedFolderBundle(bundle);
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      // Fallback to directory <input webkitdirectory> inside sandboxed iframes or unsupported browsers
    }
    folderInputRef.current?.click();
  }, [memory, applyOpenedFolderBundle]);

  const handleFolderInputChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const fileList = e.target.files;
      if (!fileList || fileList.length === 0) return;
      try {
        const bundle = await readFolderFromFileList(fileList, memory);
        applyOpenedFolderBundle(bundle);
      } finally {
        e.target.value = '';
      }
    },
    [memory, applyOpenedFolderBundle],
  );

  const handleContinueOpenedProject = useCallback(() => {
    setTeamMode(true);
    setMode('build');
    setActiveView('workspace');
    const targetName = openedFolderName || 'projeto aberto';
    handleSendPrompt(
      `Analise toda a estrutura da pasta local "${targetName}" (${files.length} arquivos carregados no Workspace), mapeie o que já está implementado e proponha + execute os próximos avanços de código mantendo total compatibilidade com o projeto existente.`,
      { teamModeOverride: true },
    );
  }, [openedFolderName, files.length, handleSendPrompt]);

  const handleSwitchToExternalAI = (
    providerId: string,
    modelId: string,
    handoff: HandoffTokenRecord,
    promptNow?: string,
  ) => {
    setSelectedProviderId(providerId);
    setSelectedModelId(modelId);
    setTeamMode(false);
    setActiveHandoffToken(handoff);
    setActiveView('workspace');
    appendAudit(
      'team_run',
      `Passou o bastão dos Pioneiros para ${providerId} (${modelId}) via ${handoff.tokenCode}.`,
    );
    if (promptNow) {
      handleSendPrompt(promptNow, {
        providerIdOverride: providerId,
        modelIdOverride: modelId,
        teamModeOverride: false,
        handoffOverride: handoff,
      });
    }
  };

  return (
    <div
      className="dragao-shell flex flex-col"
      data-plugin-grid={String(Boolean(visualSettings.enabledPlugins['plugin-grid-canvas']))}
      data-plugin-glass={String(Boolean(visualSettings.enabledPlugins['plugin-obsidian-glass']))}
      data-plugin-glow={String(Boolean(visualSettings.enabledPlugins['plugin-luminous-edges']))}
      data-plugin-zen={String(Boolean(visualSettings.enabledPlugins['plugin-zen-contrast']))}
    >
      <input
        ref={folderInputRef}
        type="file"
        multiple
        onChange={handleFolderInputChange}
        className="hidden"
        aria-hidden="true"
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
      />

      {showPortal3D ? (
        <BluewhitePortal3D
          onEnterWorkspace={() => {
            setShowPortal3D(false);
            setActiveView('workspace');
          }}
          onOpenFolderFromPortal={handleTriggerOpenFolder}
          onOpenPCInstaller={() => setPcInstallerOpen(true)}
        />
      ) : (
        <>
          <KodaTopBar
            activeView={activeView}
            onNavigate={setActiveView}
            onNewSession={handleNewSession}
          />

          {!isOnline && (
            <div className="px-5 py-2 border-b border-amber-500/40 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-center gap-2">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>
                Modo offline ativo — edição local e cache PWA disponíveis; conexão necessária para chamar IAs ou fazer push.
              </span>
            </div>
          )}

          {activeView === 'workspace' && (
            <KodaWorkspace
              files={files}
              activeFileId={activeFileId}
              onSelectFile={setActiveFileId}
              onUpdateFileContent={handleUpdateFileContent}
              onCreateFile={handleCreateFile}
              onDeleteFile={handleDeleteFile}
              onResetFiles={handleResetFiles}
              providers={allProviders}
              envStatus={envStatus}
              radarReport={radarReport}
              selectedProviderId={selectedProviderId}
              selectedModelId={selectedModelId}
              onSelectProviderModel={handleSelectProviderModel}
              selectedAgent={selectedAgent}
              onSelectAgent={handleSelectAgent}
              teamMode={teamMode}
              onToggleTeamMode={setTeamMode}
              mode={mode}
              onChangeMode={setMode}
              messages={messages}
              sessionsCount={sessions.length}
              sending={sending}
              errorMsg={chatError}
              onSendPrompt={handleSendPrompt}
              onApplyPatches={handleApplyPatchesManual}
              onOpenRadar={() => setActiveView('radar')}
              onOpenPermissions={() => setActiveView('permissions')}
              onOpenPlugins={() => setActiveView('plugins')}
              onOpenSessions={() => setActiveView('sessions')}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
              onOpenTokenStudio={() => setTokenModalOpen(true)}
              onOpenDeployHub={() => setActiveView('deploy')}
              onOpenPCInstaller={() => setPcInstallerOpen(true)}
              onCreateStarterIndexHtml={handleCreateStarterIndexHtml}
              previewInfo={previewInfo}
              publishingPreview={publishingPreview}
              onPublishPreview={handlePublishPreview}
              activeHandoffToken={activeHandoffToken}
              onClearHandoffToken={() => setActiveHandoffToken(null)}
              onSwitchToPioneers={handleSwitchToPioneers}
              memory={memory}
              onUpdateMemory={handleUpdateMemory}
              onResetMemory={handleResetMemory}
              permissions={permissions}
              visualSettings={visualSettings}
              darkMode={darkMode}
              onToggleDarkMode={handleToggleDarkMode}
              openedFolderName={openedFolderName}
              folderNotice={folderNotice}
              onDismissFolderNotice={() => setFolderNotice(null)}
              onTriggerOpenFolder={handleTriggerOpenFolder}
              onOpenBluewhitePortal={() => setShowPortal3D(true)}
              onContinueOpenedProject={handleContinueOpenedProject}
            />
          )}

          {activeView === 'agents' && (
            <AgentsCatalogView
              providers={allProviders}
              envStatus={envStatus}
              selectedProviderId={selectedProviderId}
              selectedModelId={selectedModelId}
              selectedAgentId={selectedAgent.id}
              teamMode={teamMode}
              onSelectAgent={handleSelectAgent}
              onActivateTeamMode={handleActivateTeamMode}
              onSelectModel={handleSelectProviderModel}
              onOpenRadar={() => setActiveView('radar')}
            />
          )}

          {activeView === 'radar' && (
            <RadarView
              providers={allProviders}
              envStatus={envStatus}
              radarReport={radarReport}
              scanningRadar={scanningRadar}
              autoRadarSelect={permissions.autoRadarSelect}
              selectedProviderId={selectedProviderId}
              onScanRadar={handleScanRadar}
              onToggleAutoRadarSelect={(val) =>
                handleChangePermissions({ ...permissions, autoRadarSelect: val })
              }
              onAddProvider={handleAddProvider}
              onToggleProvider={handleToggleProvider}
              onDeleteProvider={handleDeleteProvider}
              onSelectProviderModel={handleSelectProviderModel}
            />
          )}

          {activeView === 'deploy' && (
            <DeployHubView
              files={files}
              previewInfo={previewInfo}
              publishingPreview={publishingPreview}
              onPublishPreview={handlePublishPreview}
              onCreateStarterIndexHtml={handleCreateStarterIndexHtml}
              onCreateOrUpdateFile={handleCreateOrUpdateFile}
              onOpenPCInstaller={() => setPcInstallerOpen(true)}
              onAskPioneersPrepareDeploy={handleAskPioneersPrepareDeploy}
            />
          )}

          {activeView === 'plugins' && (
            <PluginsView
              settings={visualSettings}
              onChangeSettings={handleUpdateVisualSettings}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
              onOpenTokenStudio={() => setTokenModalOpen(true)}
            />
          )}

          {activeView === 'permissions' && (
            <PermissionsView
              permissions={permissions}
              auditLog={auditLog}
              onChangePermissions={handleChangePermissions}
              onClearAuditLog={() => setAuditLog([])}
            />
          )}

          {activeView === 'sessions' && (
            <SessionsView
              sessions={sessions}
              activeSessionId={activeSessionId}
              onResumeSession={handleResumeSession}
              onDeleteSession={handleDeleteSession}
              onNewSession={handleNewSession}
            />
          )}
        </>
      )}

      <CommandPaletteModal
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        files={files}
        visualSettings={visualSettings}
        onUpdateVisualSettings={handleUpdateVisualSettings}
        onSelectFile={setActiveFileId}
        onNavigate={setActiveView}
        onScanRadar={handleScanRadar}
        onActivateTeamMode={handleActivateTeamMode}
        onNewSession={handleNewSession}
        onOpenTokenStudio={() => setTokenModalOpen(true)}
        onOpenPCInstaller={() => setPcInstallerOpen(true)}
        onTriggerOpenFolder={handleTriggerOpenFolder}
        onOpenBluewhitePortal={() => setShowPortal3D(true)}
      />

      <TokenHandoffModal
        open={tokenModalOpen}
        onClose={() => setTokenModalOpen(false)}
        files={files}
        memory={memory}
        messages={messages}
        providers={allProviders}
        envStatus={envStatus}
        selectedProviderId={selectedProviderId}
        selectedModelId={selectedModelId}
        teamMode={teamMode}
        visualSettings={visualSettings}
        activeHandoffToken={activeHandoffToken}
        onSetActiveHandoffToken={setActiveHandoffToken}
        onUpdateVisualSettings={handleUpdateVisualSettings}
        onCreateOrUpdateFile={handleCreateOrUpdateFile}
        onSwitchToExternalAI={handleSwitchToExternalAI}
        onSwitchToPioneers={handleSwitchToPioneers}
      />

      <PCInstallerModal
        open={pcInstallerOpen}
        onClose={() => setPcInstallerOpen(false)}
        files={files}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DragaoAzulShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
