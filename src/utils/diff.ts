export interface DiffLine {
  type: 'context' | 'added' | 'removed';
  oldLineNumber: number | null;
  newLineNumber: number | null;
  text: string;
}

/**
 * Computes a clean Myers/LCS line-by-line unified diff between original and proposed file contents.
 */
export function computeLineDiff(original: string, proposed: string): {
  lines: DiffLine[];
  additions: number;
  deletions: number;
} {
  const oldLines = original.split('\n');
  const newLines = proposed.split('\n');
  const m = oldLines.length;
  const n = newLines.length;

  // Guard against excessively large DP matrices
  if (m * n > 250000) {
    const lines: DiffLine[] = [
      ...oldLines.map((text, idx) => ({
        type: 'removed' as const,
        oldLineNumber: idx + 1,
        newLineNumber: null,
        text,
      })),
      ...newLines.map((text, idx) => ({
        type: 'added' as const,
        oldLineNumber: null,
        newLineNumber: idx + 1,
        text,
      })),
    ];
    return { lines, additions: newLines.length, deletions: oldLines.length };
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let additions = 0;
  let deletions = 0;

  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      lines.push({
        type: 'context',
        oldLineNumber: i + 1,
        newLineNumber: j + 1,
        text: oldLines[i],
      });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({
        type: 'removed',
        oldLineNumber: i + 1,
        newLineNumber: null,
        text: oldLines[i],
      });
      deletions++;
      i++;
    } else {
      lines.push({
        type: 'added',
        oldLineNumber: null,
        newLineNumber: j + 1,
        text: newLines[j],
      });
      additions++;
      j++;
    }
  }

  while (i < m) {
    lines.push({
      type: 'removed',
      oldLineNumber: i + 1,
      newLineNumber: null,
      text: oldLines[i],
    });
    deletions++;
    i++;
  }

  while (j < n) {
    lines.push({
      type: 'added',
      oldLineNumber: null,
      newLineNumber: j + 1,
      text: newLines[j],
    });
    additions++;
    j++;
  }

  return { lines, additions, deletions };
}
