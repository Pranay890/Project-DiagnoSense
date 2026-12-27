// Decorative coronary branches for the polished display mesh. Sample the front
// surface with barycentric coordinates so the small tubes follow its contours.
module.exports = function vessels(xyz, normals, faces) {
  const limit = faces.length;
  function front(x, y) {
    let z = -1;
    for (let i = 0; i < limit; i += 3) {
      const a = xyz[faces[i]],
        b = xyz[faces[i + 1]],
        c = xyz[faces[i + 2]];
      if (Math.max(a[1], b[1], c[1]) < y || Math.min(a[1], b[1], c[1]) > y)
        continue;
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        vx = c[0] - a[0],
        vy = c[1] - a[1];
      const det = ux * vy - uy * vx;
      if (!det) continue;
      const u = ((x - a[0]) * vy - (y - a[1]) * vx) / det,
        v = ((y - a[1]) * ux - (x - a[0]) * uy) / det;
      if (u >= 0 && v >= 0 && u + v <= 1)
        z = Math.max(z, (1 - u - v) * a[2] + u * b[2] + v * c[2]);
    }
    if (z === -1) throw Error("outside mesh");
    return z;
  }
  const unit = (v) => v.map((n) => n / (Math.hypot(...v) || 1));
  const cross = (a, b) =>
    a.map(
      (_, j) =>
        a[(j + 1) % 3] * b[(j + 2) % 3] - b[(j + 1) % 3] * a[(j + 2) % 3],
    );
  function branch(radius, a, b, c, d) {
    const path = [],
      N = 36,
      K = 9;
    for (let i = 0; i <= N; i++) {
      const u = i / N,
        v = 1 - u;
      const [x, y] = a.map(
        (n, j) =>
          v * v * v * n +
          3 * v * v * u * b[j] +
          3 * v * u * u * c[j] +
          u * u * u * d[j],
      );
      path.push([x, y, front(x, y)]);
    }
    const start = xyz.length;
    for (let i = 0; i <= N; i++) {
      const next = path[Math.min(N, i + 1)],
        prev = path[Math.max(0, i - 1)];
      const tangent = unit(next.map((n, j) => n - prev[j]));
      const side = unit(cross(tangent, [0, 0, 1])),
        up = cross(side, tangent);
      const r = radius * (1 - (0.93 * i) / N);
      for (let k = 0; k < K; k++) {
        const a = (k * 2 * Math.PI) / K;
        const normal = side.map(
          (n, j) => n * Math.cos(a) + up[j] * Math.sin(a),
        );
        xyz.push(path[i].map((p, j) => p + normal[j] * r));
        normals.push(normal);
        if (i < N) {
          const m = start + i * K + k,
            n = start + i * K + ((k + 1) % K);
          faces.push(m, n, n + K, m, n + K, m + K);
        }
      }
    }
  }
  branch(0.021, [0.19, 0.19], [0.25, -0.18], [-0.16, -0.37], [0.16, -0.87]);
  branch(0.012, [0.168, -0.06], [0.06, -0.14], [-0.14, -0.12], [-0.37, -0.29]);
  branch(0.007, [-0.1, -0.15], [-0.16, -0.18], [-0.14, -0.27], [-0.25, -0.34]);
  branch(0.014, [0.107, -0.21], [0.26, -0.22], [0.32, -0.3], [0.41, -0.46]);
  branch(0.009, [0.25, -0.25], [0.33, -0.22], [0.38, -0.28], [0.44, -0.24]);
  branch(0.013, [0.057, -0.36], [-0.04, -0.46], [-0.21, -0.45], [-0.32, -0.59]);
  branch(0.007, [-0.12, -0.47], [-0.1, -0.52], [-0.18, -0.54], [-0.2, -0.62]);
  branch(0.012, [0.039, -0.49], [0.15, -0.57], [0.28, -0.49], [0.36, -0.68]);
  branch(0.007, [0.15, -0.535], [0.23, -0.57], [0.17, -0.67], [0.25, -0.75]);
  branch(0.008, [0.063, -0.655], [-0.02, -0.73], [-0.1, -0.7], [-0.15, -0.8]);
  branch(0.011, [-0.41, 0.11], [-0.3, 0.13], [-0.23, 0.02], [-0.1, 0.06]);
  branch(0.011, [-0.41, 0.11], [-0.31, -0.01], [-0.48, -0.12], [-0.45, -0.33]);
};
