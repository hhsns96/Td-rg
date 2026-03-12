/**
 * Procedural Map Generator
 * Guided random-walk that creates an enemy path from the left edge
 * to the right edge of the grid, with natural turns and good coverage.
 *
 * Returns: { grid, path, entrance, exit }
 *   grid[row][col] = 'path' | 'build'
 *   path            = Array<{row, col}> in walk order
 */

/* global CONFIG */
class MapGenerator {
  /**
   * Generate the best map from up to `attempts` random candidates.
   */
  static generate(cols = CONFIG.COLS, rows = CONFIG.ROWS, attempts = 40) {
    let best = null;
    let bestScore = -Infinity;

    for (let i = 0; i < attempts; i++) {
      const result = MapGenerator._tryBuild(cols, rows);
      if (!result) continue;
      const score = MapGenerator._score(result);
      if (score > bestScore) {
        bestScore = score;
        best = result;
      }
    }

    return best || MapGenerator._fallback(cols, rows);
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  static _tryBuild(cols, rows) {
    const grid = Array.from({ length: rows }, () => Array(cols).fill('build'));

    const startRow = Math.floor(rows * 0.15 + Math.random() * rows * 0.7);
    const endRow   = Math.floor(rows * 0.15 + Math.random() * rows * 0.7);

    const path    = [{ row: startRow, col: 0 }];
    const visited = new Set([`${startRow},0`]);
    let   cur     = { row: startRow, col: 0 };

    const maxSteps = cols * rows * 3;

    for (let step = 0; step < maxSteps; step++) {
      if (cur.col === cols - 1) break;

      const nbrs = MapGenerator._neighbors(cur, cols, rows, visited);
      if (!nbrs.length) break;

      // Weighted choice: bias right + bias toward endRow
      const weights = nbrs.map(n => {
        let w = 1;
        if (n.col > cur.col) w += 4;                                  // prefer rightward
        if (Math.abs(n.row - endRow) < Math.abs(cur.row - endRow)) w += 1.5; // pull toward exit row
        w += Math.random() * 0.8;
        return w;
      });

      cur = MapGenerator._weightedChoice(nbrs, weights);
      path.push(cur);
      visited.add(`${cur.row},${cur.col}`);
    }

    if (cur.col !== cols - 1) return null;
    if (path.length < cols + rows * 0.4) return null;

    for (const c of path) grid[c.row][c.col] = 'path';

    return {
      grid,
      path,
      entrance: { row: path[0].row, col: 0 },
      exit:     { row: path[path.length - 1].row, col: cols - 1 },
    };
  }

  static _neighbors(cur, cols, rows, visited) {
    const dirs = [
      { dr:  0, dc:  1 },  // right
      { dr:  1, dc:  0 },  // down
      { dr: -1, dc:  0 },  // up
      { dr:  0, dc: -1 },  // left (rarely beneficial)
    ];

    return dirs
      .map(d => ({ row: cur.row + d.dr, col: cur.col + d.dc }))
      .filter(n =>
        n.row >= 0 && n.row < rows &&
        n.col >= 0 && n.col < cols &&
        !visited.has(`${n.row},${n.col}`) &&
        MapGenerator._noAdjacent(n, visited, cur, rows, cols)
      );
  }

  /** Prevent the path from doubling back on itself (max 1 visited non-parent neighbor). */
  static _noAdjacent(cell, visited, parent, rows, cols) {
    let count = 0;
    for (const [dr, dc] of [[0,1],[0,-1],[1,0],[-1,0]]) {
      const nr = cell.row + dr, nc = cell.col + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (nr === parent.row && nc === parent.col) continue;
      if (visited.has(`${nr},${nc}`)) count++;
    }
    return count < 2;
  }

  static _weightedChoice(arr, weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < arr.length; i++) {
      r -= weights[i];
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  }

  /** Score a layout — higher = more interesting. */
  static _score({ path }) {
    let score = path.length * 0.5;

    // Count direction changes (turns = interesting)
    let turns = 0;
    for (let i = 1; i < path.length - 1; i++) {
      const prev = path[i - 1], cur = path[i], next = path[i + 1];
      const dr1 = cur.row - prev.row, dc1 = cur.col - prev.col;
      const dr2 = next.row - cur.row, dc2 = next.col - cur.col;
      if (dr1 !== dr2 || dc1 !== dc2) turns++;
    }
    score += turns * 2.5;

    // Penalise long straight runs
    let straight = 0, maxStr = 0;
    for (let i = 1; i < path.length; i++) {
      if (path[i].col === path[i - 1].col + 1) { straight++; maxStr = Math.max(maxStr, straight); }
      else straight = 0;
    }
    score -= maxStr * 2;

    // Reward row diversity
    score += new Set(path.map(p => p.row)).size * 1.5;

    return score;
  }

  /** Simple S-curve fallback if random walk keeps failing. */
  static _fallback(cols, rows) {
    const grid = Array.from({ length: rows }, () => Array(cols).fill('build'));
    const path = [];
    const mid  = Math.floor(rows / 2);

    for (let c = 0; c < cols; c++) {
      path.push({ row: mid, col: c });
      grid[mid][c] = 'path';
    }

    return {
      grid, path,
      entrance: { row: mid, col: 0 },
      exit:     { row: mid, col: cols - 1 },
    };
  }
}
