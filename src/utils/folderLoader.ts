import type { ProjectMemory, WorkspaceFile } from '../types/koda';

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.cache',
  'coverage',
  '__pycache__',
  '.venv',
  'venv',
  'target',
]);

const TEXT_EXTENSIONS = new Set([
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'html',
  'htm',
  'css',
  'scss',
  'json',
  'md',
  'txt',
  'py',
  'go',
  'rs',
  'java',
  'kt',
  'cs',
  'cpp',
  'c',
  'h',
  'sql',
  'yml',
  'yaml',
  'toml',
  'xml',
  'svg',
  'sh',
  'bat',
  'ps1',
  'env',
]);

export function guessWorkspaceLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  const langMap: Record<string, string> = {
    ts: 'TypeScript',
    tsx: 'TypeScript',
    js: 'JavaScript',
    jsx: 'JavaScript',
    mjs: 'JavaScript',
    cjs: 'JavaScript',
    html: 'HTML',
    htm: 'HTML',
    css: 'CSS',
    scss: 'CSS',
    json: 'JSON',
    md: 'Markdown',
    py: 'Python',
    go: 'Go',
    rs: 'Rust',
    sql: 'SQL',
    yml: 'YAML',
    yaml: 'YAML',
    toml: 'TOML',
    sh: 'Shell',
    bat: 'Batch',
    ps1: 'PowerShell',
    svg: 'SVG',
  };
  return langMap[ext] || 'Text';
}

function isAllowedTextFile(relPath: string, size: number): boolean {
  if (size > 180_000) return false;
  const parts = relPath.split('/').filter(Boolean);
  for (const segment of parts.slice(0, -1)) {
    if (IGNORED_DIRS.has(segment)) return false;
  }
  const filename = parts[parts.length - 1] || '';
  if (!filename || filename.startsWith('.DS_Store')) return false;
  const ext = filename.includes('.') ? filename.split('.').pop()?.toLowerCase() || '' : '';
  return TEXT_EXTENSIONS.has(ext) || filename === 'Dockerfile' || filename === 'Makefile';
}

export interface OpenedFolderBundle {
  folderName: string;
  files: WorkspaceFile[];
  skippedCount: number;
  inferredStack: string[];
  suggestedMemory: ProjectMemory;
}

function inferProjectSummary(
  folderName: string,
  files: WorkspaceFile[],
  previousMemory?: ProjectMemory,
): { stack: string[]; memory: ProjectMemory } {
  const stackSet = new Set<string>();
  const pkgFile = files.find((f) => f.path === 'package.json');
  let pkgDescription = '';

  if (pkgFile) {
    try {
      const parsed = JSON.parse(pkgFile.content) as {
        description?: string;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      if (parsed.description) pkgDescription = parsed.description;
      const deps = {
        ...(parsed.dependencies || {}),
        ...(parsed.devDependencies || {}),
      };
      if (deps.react) stackSet.add('React');
      if (deps.vite) stackSet.add('Vite');
      if (deps.three) stackSet.add('Three.js');
      if (deps.tailwindcss || deps['@tailwindcss/vite']) stackSet.add('Tailwind CSS');
      if (deps.express) stackSet.add('Express');
      if (deps.typescript) stackSet.add('TypeScript');
    } catch {
      // Ignore invalid JSON
    }
  }

  for (const f of files) {
    if (f.path.endsWith('.ts') || f.path.endsWith('.tsx')) stackSet.add('TypeScript');
    if (f.path.endsWith('.html')) stackSet.add('HTML5');
    if (f.path.endsWith('.css')) stackSet.add('CSS3');
    if (f.path.endsWith('.py')) stackSet.add('Python');
    if (f.path.endsWith('.go')) stackSet.add('Go');
    if (f.path.endsWith('.rs')) stackSet.add('Rust');
  }

  const stack = Array.from(stackSet).slice(0, 12);
  if (stack.length === 0) stack.push('Código Local');

  return {
    stack,
    memory: {
      projectGoal:
        pkgDescription ||
        `Continuar e evoluir o projeto "${folderName}" aberto do computador.`,
      stack,
      conventions: previousMemory?.conventions || [
        'Preservar estrutura e contratos existentes da pasta aberta',
      ],
      decisions: previousMemory?.decisions || [],
      recentChanges: [
        ...(previousMemory?.recentChanges || []).slice(-8),
        `Pasta "${folderName}" carregada com ${files.length} arquivos para continuação.`,
      ],
      updatedAt: new Date().toISOString(),
    },
  };
}

export async function readFolderFromFileList(
  fileList: FileList,
  previousMemory?: ProjectMemory,
): Promise<OpenedFolderBundle> {
  const rawEntries = Array.from(fileList);
  const firstRel = (rawEntries[0] as File & { webkitRelativePath?: string })?.webkitRelativePath || '';
  const folderName = firstRel.includes('/') ? firstRel.split('/')[0] : 'projeto-local';

  const collected: WorkspaceFile[] = [];
  let skippedCount = 0;

  // Sort shallowest / core entry files first so key files always fit inside cap
  rawEntries.sort((a, b) => {
    const pa = (a as File & { webkitRelativePath?: string }).webkitRelativePath || a.name;
    const pb = (b as File & { webkitRelativePath?: string }).webkitRelativePath || b.name;
    return pa.split('/').length - pb.split('/').length || pa.localeCompare(pb);
  });

  for (const file of rawEntries) {
    if (collected.length >= 36) {
      skippedCount++;
      continue;
    }
    const fullRel =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const relPath = fullRel.startsWith(`${folderName}/`)
      ? fullRel.slice(folderName.length + 1)
      : fullRel;

    if (!isAllowedTextFile(relPath, file.size)) {
      skippedCount++;
      continue;
    }

    const text = await file.text();
    collected.push({
      id: `local_${collected.length}_${Date.now().toString(36)}`,
      path: relPath,
      language: guessWorkspaceLanguage(relPath),
      content: text,
    });
  }

  const { stack, memory } = inferProjectSummary(folderName, collected, previousMemory);
  return {
    folderName,
    files: collected,
    skippedCount,
    inferredStack: stack,
    suggestedMemory: memory,
  };
}

interface DirectoryHandleLike {
  kind: 'directory' | 'file';
  name: string;
  values?: () => AsyncIterable<DirectoryHandleLike>;
  getFile?: () => Promise<File>;
}

export async function openFolderWithNativePicker(
  previousMemory?: ProjectMemory,
): Promise<OpenedFolderBundle | null> {
  const win = window as unknown as {
    showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<DirectoryHandleLike>;
  };
  if (typeof win.showDirectoryPicker !== 'function') {
    return null;
  }

  const rootHandle = await win.showDirectoryPicker({ mode: 'read' });
  const folderName = rootHandle.name || 'projeto-local';
  const collected: WorkspaceFile[] = [];
  let skippedCount = 0;

  const walk = async (dir: DirectoryHandleLike, prefix: string, depth: number) => {
    if (depth > 5 || collected.length >= 36 || !dir.values) return;
    for await (const entry of dir.values()) {
      if (collected.length >= 36) {
        skippedCount++;
        continue;
      }
      const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.kind === 'directory') {
        if (IGNORED_DIRS.has(entry.name)) {
          skippedCount++;
          continue;
        }
        await walk(entry, relPath, depth + 1);
      } else if (entry.kind === 'file' && entry.getFile) {
        const file = await entry.getFile();
        if (!isAllowedTextFile(relPath, file.size)) {
          skippedCount++;
          continue;
        }
        const text = await file.text();
        collected.push({
          id: `fs_${collected.length}_${Date.now().toString(36)}`,
          path: relPath,
          language: guessWorkspaceLanguage(relPath),
          content: text,
        });
      }
    }
  };

  await walk(rootHandle, '', 0);
  const { stack, memory } = inferProjectSummary(folderName, collected, previousMemory);
  return {
    folderName,
    files: collected,
    skippedCount,
    inferredStack: stack,
    suggestedMemory: memory,
  };
}
