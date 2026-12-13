import { useState } from 'react';
import {
  Check,
  Download,
  FolderCog,
  Laptop,
  Monitor,
  ShieldCheck,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { WorkspaceFile } from '../types/koda';

interface PCInstallerModalProps {
  open: boolean;
  onClose: () => void;
  files: WorkspaceFile[];
}

function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8',
) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function PCInstallerModal({ open, onClose, files }: PCInstallerModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [downloadedName, setDownloadedName] = useState<string | null>(null);
  const [installingPWA, setInstallingPWA] = useState(false);

  if (!open) return null;

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const handleNativeInstall = async () => {
    setInstallingPWA(true);
    try {
      await install();
    } finally {
      setInstallingPWA(false);
    }
  };

  // Reinforced Windows .bat installer with AppData install, Edge/Chrome/Brave auto-discovery,
  // Start Menu + Desktop shortcuts, dedicated app profile, and uninstaller.
  const handleDownloadWindowsSetup = () => {
    const lines = [
      '@echo off',
      'chcp 65001 >nul',
      'title DRAGAO AZUL - BLUE :: Setup Completo para Windows',
      'echo ==============================================================',
      'echo   DRAGAO AZUL - BLUE (Bluewhite) :: Instalador Windows PC',
      'echo ==============================================================',
      'echo.',
      `set "APP_URL=${appOrigin}"`,
      'set "INSTALL_DIR=%LOCALAPPDATA%\\DragaoAzulBlue"',
      'set "PROFILE_DIR=%INSTALL_DIR%\\WebAppProfile"',
      'set "DESKTOP_DIR=%USERPROFILE%\\Desktop"',
      'set "STARTMENU_DIR=%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs"',
      '',
      'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
      'if not exist "%PROFILE_DIR%" mkdir "%PROFILE_DIR%"',
      'if not exist "%STARTMENU_DIR%" mkdir "%STARTMENU_DIR%"',
      '',
      'set "BROWSER_EXE="',
      'for %%B in (',
      '  "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
      '  "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
      '  "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
      '  "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
      '  "%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe"',
      '  "%ProgramFiles%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"',
      ') do (',
      '  if not defined BROWSER_EXE if exist %%~B set "BROWSER_EXE=%%~B"',
      ')',
      '',
      'echo [1/4] Criando launcher dedicado em %INSTALL_DIR%...',
      '(',
      '  echo @echo off',
      '  if defined BROWSER_EXE (',
      '    echo start "" "%BROWSER_EXE%" --app="%APP_URL%" --user-data-dir="%PROFILE_DIR%"',
      '  ) else (',
      '    echo start "" "%APP_URL%"',
      '  )',
      ') > "%INSTALL_DIR%\\Iniciar-DragaoAzul.cmd"',
      '',
      'echo [2/4] Criando script de desinstalacao...',
      '(',
      '  echo @echo off',
      '  echo del /q "%DESKTOP_DIR%\\DRAGAO AZUL - BLUE.lnk" 2^>nul',
      '  echo del /q "%DESKTOP_DIR%\\DRAGAO AZUL - BLUE.url" 2^>nul',
      '  echo del /q "%STARTMENU_DIR%\\DRAGAO AZUL - BLUE.lnk" 2^>nul',
      '  echo rmdir /s /q "%INSTALL_DIR%"',
      '  echo echo DRAGAO AZUL removido com sucesso.',
      '  echo pause',
      ') > "%INSTALL_DIR%\\Desinstalar-DragaoAzul.bat"',
      '',
      'echo [3/4] Criando atalho na Area de Trabalho e Menu Iniciar...',
      'if defined BROWSER_EXE (',
      '  powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; foreach ($dst in @(\'%DESKTOP_DIR%\\DRAGAO AZUL - BLUE.lnk\', \'%STARTMENU_DIR%\\DRAGAO AZUL - BLUE.lnk\')) { $s = $ws.CreateShortcut($dst); $s.TargetPath = \'%BROWSER_EXE%\'; $s.Arguments = \'--app=%APP_URL% --user-data-dir=%PROFILE_DIR%\'; $s.WorkingDirectory = \'%INSTALL_DIR%\'; $s.Description = \'DRAGAO AZUL - BLUE (Bluewhite)\'; $s.Save() }"',
      ') else (',
      '  (',
      '    echo [InternetShortcut]',
      '    echo URL=%APP_URL%',
      '  ) > "%DESKTOP_DIR%\\DRAGAO AZUL - BLUE.url"',
      ')',
      '',
      'echo [4/4] Iniciando o aplicativo DRAGAO AZUL - BLUE...',
      'call "%INSTALL_DIR%\\Iniciar-DragaoAzul.cmd"',
      'echo.',
      'echo Setup concluido com sucesso! Voce pode abrir pelo Desktop ou Menu Iniciar.',
      'pause',
    ];
    downloadTextFile('DRAGAO-AZUL-Setup-Windows.bat', lines.join('\r\n'));
    setDownloadedName('DRAGAO-AZUL-Setup-Windows.bat');
  };

  // PowerShell Windows installer + local workspace extractor
  const handleDownloadWindowsPowerShellSetup = () => {
    const escapedFiles = files.map((f) => ({
      path: f.path,
      contentB64: btoa(unescape(encodeURIComponent(f.content))),
    }));

    const ps1 = `# DRAGAO AZUL - BLUE :: Instalador PowerShell para Windows 10/11
$ErrorActionPreference = "Stop"
$AppUrl = "${appOrigin}"
$InstallDir = Join-Path $env:LOCALAPPDATA "DragaoAzulBlue"
$ProjectDir = Join-Path ([Environment]::GetFolderPath("Desktop")) "Bluewhite-Projeto"

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "  DRAGAO AZUL - BLUE :: Setup Windows + Projeto" -ForegroundColor White
Write-Host "=====================================================" -ForegroundColor Cyan

New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
New-Item -ItemType Directory -Force -Path $ProjectDir | Out-Null

# 1. Extrair arquivos atuais do workspace para a pasta do projeto
$workspaceFiles = @'
${JSON.stringify(escapedFiles)}
'@ | ConvertFrom-Json

foreach ($item in $workspaceFiles) {
  $targetPath = Join-Path $ProjectDir $item.path
  $parentDir = Split-Path $targetPath -Parent
  if (-not (Test-Path $parentDir)) {
    New-Item -ItemType Directory -Force -Path $parentDir | Out-Null
  }
  $bytes = [Convert]::FromBase64String($item.contentB64)
  [System.IO.File]::WriteAllBytes($targetPath, $bytes)
}
Write-Host "Arquivos do projeto extraidos em: $ProjectDir" -ForegroundColor Green

# 2. Detectar Edge ou Chrome e criar atalho no Desktop e Menu Iniciar
$candidates = @(
  "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe",
  "\${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe",
  "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",
  "$env:LOCALAPPDATA\\Google\\Chrome\\Application\\chrome.exe"
)
$browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

$ws = New-Object -ComObject WScript.Shell
$desktopLink = Join-Path ([Environment]::GetFolderPath("Desktop")) "DRAGAO AZUL - BLUE.lnk"
$startMenuLink = Join-Path $env:APPDATA "Microsoft\\Windows\\Start Menu\\Programs\\DRAGAO AZUL - BLUE.lnk"

if ($browser) {
  foreach ($lnk in @($desktopLink, $startMenuLink)) {
    $s = $ws.CreateShortcut($lnk)
    $s.TargetPath = $browser
    $s.Arguments = "--app=$AppUrl --user-data-dir=$InstallDir\\Profile"
    $s.WorkingDirectory = $InstallDir
    $s.Save()
  }
  Start-Process $browser "--app=$AppUrl --user-data-dir=$InstallDir\\Profile"
} else {
  Start-Process $AppUrl
}

Start-Process explorer.exe $ProjectDir
Write-Host "Instalacao concluida!" -ForegroundColor Green
`;
    downloadTextFile('DRAGAO-AZUL-Windows-Setup.ps1', ps1);
    setDownloadedName('DRAGAO-AZUL-Windows-Setup.ps1');
  };

  const handleDownloadUnixSetup = () => {
    const sh = `#!/usr/bin/env bash
set -euo pipefail

APP_URL="${appOrigin}"
echo "======================================================"
echo "  DRAGÃO AZUL - BLUE :: Instalador Linux / macOS"
echo "======================================================"

if [[ "$(uname -s)" == "Darwin" ]]; then
  APP_DIR="$HOME/Applications/DRAGAO-AZUL-BLUE.app/Contents/MacOS"
  mkdir -p "$APP_DIR"
  cat > "$APP_DIR/dragao-azul" << 'EOF'
#!/usr/bin/env bash
if [ -d "/Applications/Google Chrome.app" ]; then
  open -a "Google Chrome" --args --app="${appOrigin}"
elif [ -d "/Applications/Microsoft Edge.app" ]; then
  open -a "Microsoft Edge" --args --app="${appOrigin}"
else
  open "${appOrigin}"
fi
EOF
  chmod +x "$APP_DIR/dragao-azul"
  echo "App instalado em $HOME/Applications/DRAGAO-AZUL-BLUE.app"
else
  DESKTOP_DIR="$HOME/.local/share/applications"
  mkdir -p "$DESKTOP_DIR"
  cat > "$DESKTOP_DIR/dragao-azul-blue.desktop" << EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=DRAGÃO AZUL - BLUE
Comment=Ambiente Inteligente Multi-Agente Bluewhite
Exec=xdg-open ${appOrigin}
Terminal=false
Categories=Development;IDE;
EOF
  chmod +x "$DESKTOP_DIR/dragao-azul-blue.desktop"
  echo "Atalho instalado em $DESKTOP_DIR/dragao-azul-blue.desktop"
fi
`;
    downloadTextFile('install-dragao-azul.sh', sh);
    setDownloadedName('install-dragao-azul.sh');
  };

  const handleDownloadWorkspaceSetupScript = () => {
    const fileLines = files
      .map((f) => {
        const escaped = f.content.replace(/EOF_DRAGAO/g, 'EOF_FILE');
        const dir = f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : '.';
        return `mkdir -p "${dir}"\ncat << 'EOF_DRAGAO' > "${f.path}"\n${escaped}\nEOF_DRAGAO\n`;
      })
      .join('\n');

    const bundle = `#!/usr/bin/env bash
set -euo pipefail

mkdir -p bluewhite-projeto
cd bluewhite-projeto

${fileLines}
echo "Projeto Bluewhite extraído com ${files.length} arquivos em $(pwd)."
`;
    downloadTextFile('setup-projeto-bluewhite.sh', bundle);
    setDownloadedName('setup-projeto-bluewhite.sh');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border dragao-surface dragao-glass dragao-glow-active p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-sky-600 dark:text-sky-400">
              <Monitor className="w-3.5 h-3.5" />
              <span>Instalador Desktop &amp; Setup Reforçado para Windows / PC</span>
            </div>
            <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-white mt-0.5">
              Instalar o DRAGÃO AZUL - BLUE no computador
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar instalador"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-500/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Native Browser / Desktop PWA Install Card */}
        <div className="rounded-xl border border-sky-500/40 dragao-surface-alt p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
                Instalação Nativa Instantânea (App Desktop / PWA)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isInstalled
                  ? 'O DRAGÃO AZUL - BLUE já está instalado e rodando em modo aplicativo.'
                  : isInstallable
                    ? 'Seu navegador liberou o instalador nativo. Clique para instalar como aplicativo independente com janela própria.'
                    : isIOS
                      ? 'No Safari (iPhone/iPad), toque em Compartilhar e depois em Adicionar à Tela de Início.'
                      : 'Use os instaladores reforçados para Windows abaixo (Desktop + Menu Iniciar + Desinstalador) ou o menu Instalar na barra do navegador.'}
              </p>
            </div>

            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                <Check className="w-4 h-4" />
                Instalado
              </span>
            ) : isInstallable ? (
              <button
                type="button"
                disabled={installingPWA}
                onClick={handleNativeInstall}
                className="dragao-accent-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                {installingPWA ? 'Instalando...' : 'Instalar App agora'}
              </button>
            ) : isIOS ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-sky-600 dark:text-sky-400 shrink-0">
                <Smartphone className="w-4 h-4" />
                Safari · Tela de Início
              </span>
            ) : null}
          </div>
        </div>

        {/* Reinforced Windows Setup Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
              Setup Completo para Windows 10 / 11 (sem exigir administrador)
            </h3>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Desktop + Menu Iniciar + Edge/Chrome App
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDownloadWindowsSetup}
              className="text-left rounded-xl border border-sky-500/45 dragao-surface hover:border-sky-500 p-4 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between">
                <Monitor className="w-4 h-4 text-sky-600" />
                <span className="text-[10px] font-mono text-sky-600">Recomendado Windows</span>
              </div>
              <p className="text-xs font-display font-semibold text-slate-900 dark:text-white">
                Instalador Windows (.bat)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Instala em %LOCALAPPDATA%\DragaoAzulBlue, detecta Edge/Chrome/Brave automaticamente, cria atalhos no Desktop e Menu Iniciar e inclui desinstalador.
              </p>
            </button>

            <button
              type="button"
              onClick={handleDownloadWindowsPowerShellSetup}
              className="text-left rounded-xl border border-emerald-500/40 dragao-surface hover:border-emerald-500 p-4 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between">
                <FolderCog className="w-4 h-4 text-emerald-600" />
                <span className="text-[10px] font-mono text-emerald-600">App + {files.length} arquivos</span>
              </div>
              <p className="text-xs font-display font-semibold text-slate-900 dark:text-white">
                Setup Windows + Projeto (.ps1)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Instala o aplicativo Windows no Desktop/Menu Iniciar E extrai toda a pasta do projeto atual para Desktop\Bluewhite-Projeto.
              </p>
            </button>
          </div>
        </div>

        {/* Linux / macOS & Project Bundle */}
        <div className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Outras plataformas &amp; Pacote do Workspace
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDownloadUnixSetup}
              className="text-left rounded-xl border dragao-surface hover:border-sky-500/60 p-4 space-y-2 transition-colors"
            >
              <Laptop className="w-4 h-4 text-sky-500" />
              <p className="text-xs font-display font-semibold text-slate-900 dark:text-white">
                Setup Linux / macOS (.sh)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Registra o DRAGÃO AZUL no menu de aplicativos (.desktop / .app).
              </p>
            </button>

            <button
              type="button"
              onClick={handleDownloadWorkspaceSetupScript}
              className="text-left rounded-xl border dragao-surface hover:border-emerald-500/60 p-4 space-y-2 transition-colors"
            >
              <Terminal className="w-4 h-4 text-emerald-500" />
              <p className="text-xs font-display font-semibold text-slate-900 dark:text-white">
                Extrair Projeto ({files.length} arquivos)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Script auto-extraível com todos os arquivos atuais em bluewhite-projeto/.
              </p>
            </button>
          </div>

          {downloadedName && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              Download iniciado: <span className="font-mono">{downloadedName}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
