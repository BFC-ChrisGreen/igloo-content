// Walking: a floor grid for click-to-walk paths (A*, then straightened), and circle-against-box
// collision for walking with the keys or the Surface movement pad.
export function createNav(colliders, rooms, opts = {}) {
  const CELL = opts.cell ?? 0.2, R = opts.radius ?? 0.28, PAD = R + 0.04;
  const X0 = -9.2, Z0 = -8.2, NX = Math.ceil(18.4 / CELL), NZ = Math.ceil(16.4 / CELL);
  const blocked = new Uint8Array(NX * NZ);
  const rects = Object.values(rooms).map((r) => r.rect);
  const inRooms = (x, z) => rects.some(([a, b, c, d]) => x > a + 0.05 && x < c - 0.05 && z > b + 0.05 && z < d - 0.05);
  const cx = (i) => X0 + (i + 0.5) * CELL, cz = (j) => Z0 + (j + 0.5) * CELL;
  const ci = (x) => Math.floor((x - X0) / CELL), cj = (z) => Math.floor((z - Z0) / CELL);

  function rebuild() {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = cx(i), z = cz(j);
      let b = !inRooms(x, z);
      if (!b) for (const c of colliders) if (x > c.x0 - PAD && x < c.x1 + PAD && z > c.z0 - PAD && z < c.z1 + PAD) { b = true; break; }
      blocked[j * NX + i] = b ? 1 : 0;
    }
  }
  rebuild();
  const freeCell = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && !blocked[j * NX + i];
  const free = (x, z) => freeCell(ci(x), cj(z));

  function nearestFree(x, z) {
    const si = ci(x), sj = cj(z);
    if (freeCell(si, sj)) return [x, z];
    for (let r = 1; r < 40; r++) {
      let best = null, bd = Infinity;
      for (let j = sj - r; j <= sj + r; j++) for (let i = si - r; i <= si + r; i++) {
        if (Math.max(Math.abs(i - si), Math.abs(j - sj)) !== r || !freeCell(i, j)) continue;
        const d = (cx(i) - x) ** 2 + (cz(j) - z) ** 2;
        if (d < bd) { bd = d; best = [cx(i), cz(j)]; }
      }
      if (best) return best;
    }
    return null;
  }
  function clear(ax, az, bx, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL * 0.4));
    for (let k = 0; k <= n; k++) { const t = k / Math.max(1, n); if (!free(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }
  // A* over the grid (8 neighbours, no corner cutting), then pull the string tight
  function path(from, to) {
    const s = nearestFree(from[0], from[1]), e = nearestFree(to[0], to[1]);
    if (!s || !e) return null;
    const si = ci(s[0]), sj = cj(s[1]), ei = ci(e[0]), ej = cj(e[1]);
    const N = NX * NZ, g = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const open = [], h = (i, j) => Math.hypot(i - ei, j - ej);
    const start = sj * NX + si, goal = ej * NX + ei;
    g[start] = 0; open.push([h(si, sj), start]);
    const push = (item) => { open.push(item); let k = open.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (open[p][0] <= open[k][0]) break; [open[p], open[k]] = [open[k], open[p]]; k = p; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === k) break; [open[m], open[k]] = [open[k], open[m]]; k = m; } } return top; };
    open.length = 0; push([h(si, sj), start]);
    let found = false;
    while (open.length) {
      const [, cur] = pop();
      if (closed[cur]) continue;
      if (cur === goal) { found = true; break; }
      closed[cur] = 1;
      const i = cur % NX, j = (cur / NX) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (!freeCell(ni, nj)) continue;
        if (di && dj && (!freeCell(i + di, j) || !freeCell(i, j + dj))) continue;
        const nk = nj * NX + ni, ng = g[cur] + (di && dj ? 1.4142 : 1);
        if (ng < g[nk]) { g[nk] = ng; came[nk] = cur; push([ng + h(ni, nj), nk]); }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let k = goal; k !== -1; k = came[k]) cells.push([cx(k % NX), cz((k / NX) | 0)]);
    cells.reverse();
    cells[0] = s; cells[cells.length - 1] = e;
    // straighten
    const out = [cells[0]];
    let a = 0;
    while (a < cells.length - 1) {
      let b = cells.length - 1;
      while (b > a + 1 && !clear(cells[a][0], cells[a][1], cells[b][0], cells[b][1])) b--;
      out.push(cells[b]); a = b;
    }
    return out;
  }
  // keep a walker of radius R out of every solid box
  function collide(p) {
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const c of colliders) {
        const qx = Math.max(c.x0, Math.min(p.x, c.x1)), qz = Math.max(c.z0, Math.min(p.z, c.z1));
        const dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
        if (d2 >= R * R) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (R - d) / d; p.x += dx * k; p.z += dz * k; }
        else { // centre inside the box: push out the shortest way
          const opts2 = [[c.x0 - R - p.x, 0], [c.x1 + R - p.x, 0], [0, c.z0 - R - p.z], [0, c.z1 + R - p.z]];
          opts2.sort((u, v) => Math.abs(u[0] + u[1]) - Math.abs(v[0] + v[1]));
          p.x += opts2[0][0]; p.z += opts2[0][1];
        }
        moved = true;
      }
      if (!moved) break;
    }
    return p;
  }
  return { rebuild, free, nearestFree, path, collide, clear, radius: R };
}
