import { Trash2, ArrowUpRight, MessageSquareCode } from 'lucide-react';
import type { CodingSession } from '../types/koda';

interface SessionsViewProps {
  sessions: CodingSession[];
  activeSessionId: string;
  onResumeSession: (session: CodingSession) => void;
  onDeleteSession: (sessionId: string) => void;
  onNewSession: () => void;
}

export function SessionsView({
  sessions,
  activeSessionId,
  onResumeSession,
  onDeleteSession,
  onNewSession,
}: SessionsViewProps) {
  return (
    <div className="max-w-[1440px] mx-auto p-6 lg:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-display font-semibold text-slate-900 dark:text-white">
            Histórico de sessões
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Retome conversas técnicas, planos de arquitetura e alterações propostas pelos agentes.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewSession}
          className="dragao-accent-btn px-4 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
        >
          Iniciar nova sessão
        </button>
      </div>

      {sessions.length === 0 ? (
        <div className="rounded-xl border dragao-surface p-10 text-center space-y-3">
          <div className="mx-auto w-10 h-10 rounded-lg dragao-surface-alt flex items-center justify-center text-slate-500">
            <MessageSquareCode className="w-5 h-5" />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Nenhuma sessão salva ainda. Envie seu primeiro prompt no Workspace para registrar uma sessão.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border dragao-surface divide-y divide-slate-100 dark:divide-slate-800">
          {sessions.map((s) => {
            const isActive = s.id === activeSessionId;
            return (
              <div
                key={s.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {s.modelId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>modo {s.mode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{s.messages.length} mensagens</span>
                    {isActive && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-blue-600 dark:text-blue-400 font-medium">
                          Sessão atual
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {s.title}
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onResumeSession(s)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                  >
                    Retomar
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSession(s.id)}
                    aria-label="Excluir sessão"
                    className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
