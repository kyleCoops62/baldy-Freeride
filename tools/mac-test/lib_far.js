// In-page helper: height of the drawn far terrain (the 512² grid mesh) at x,z by bilinear interpolation of its vertices.
window.__farH = (() => { let far = null, N = 0, x0, z0, dx, dz, P;
  return (x, z) => {
    if (!far) { const g = window.__game; let scene = g.skier; while (scene.parent) scene = scene.parent;
      scene.traverse(o => { if (o.isMesh && o.geometry?.attributes?.position?.count === 262144) far = o; });
      P = far.geometry.attributes.position.array; N = 512; x0 = P[0]; z0 = P[2]; dx = P[3] - P[0]; dz = P[N * 3 + 2] - P[2]; }
    let gx = (x - x0) / dx, gz = (z - z0) / dz; if (gx < 0 || gz < 0 || gx >= N - 1 || gz >= N - 1) return NaN;
    const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, y = k => P[k * 3 + 1], k = j * N + i;
    return (y(k) * (1 - fx) + y(k + 1) * fx) * (1 - fz) + (y(k + N) * (1 - fx) + y(k + N + 1) * fx) * fz;
  }; })();
