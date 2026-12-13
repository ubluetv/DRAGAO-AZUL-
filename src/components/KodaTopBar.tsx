import type { KodaView } from '../types/koda';

interface KodaTopBarProps {
  activeView: KodaView;
  onNavigate: (view: KodaView) => void;
  onNewSession: () => void;
}

const NAV_ITEMS: Array<{ id: KodaView; label: string }> = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'agents', label: 'Agentes' },
  { id: 'radar', label: 'Radar' },
  { id: 'deploy', label: 'Servidores' },
  { id: 'plugins', label: 'Plugins' },
  { id: 'permissions', label: 'Permissões' },
];

export function KodaTopBar({ activeView, onNavigate, onNewSession }: KodaTopBarProps) {
  return (
    <header className="sticky top-0 z-30 dragao-surface dragao-glass border-b">
      <div className="max-w-[1600px] mx-auto px-5 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          className="text-base sm:text-lg font-display font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          style={{ color: 'var(--dragao-text)' }}
        >
          DRAGÃO AZUL - BLUE
        </button>

        {/* Zone 2: 5 single-line navigation links */}
        <nav className="flex items-center gap-5 sm:gap-6 text-sm font-medium overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                style={{
                  color: active ? 'var(--dragao-text)' : 'var(--dragao-muted)',
                  borderColor: active ? 'var(--dragao-accent)' : 'transparent',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewSession}
            className="dragao-accent-btn px-4 py-1.5 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Nova sessão
          </button>
        </div>
      </div>
    </header>
  );
}
