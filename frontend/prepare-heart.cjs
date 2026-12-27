// Convert the CC0 Mint anatomical heart (see README) into an untextured indexed mesh.
const fs = require("node:fs");
const data = fs.readFileSync(process.argv[2]);
const size = data.readUInt32LE(12);
const meta = JSON.parse(data.subarray(20, 20 + size));
function read(i, Type, stride) {
  const accessor = meta.accessors[i],
    view = meta.bufferViews[accessor.bufferView];
  return new Type(
    data.buffer,
    data.byteOffset +
      28 +
      size +
      (view.byteOffset || 0) +
      (accessor.byteOffset || 0),
    accessor.count * stride,
  );
}
const pos = read(0, Float32Array, 3),
  ix = read(3, Uint32Array, 1);
const points = [],
  lookup = new Map(),
  mapping = [];
for (let i = 0; i < pos.length; i += 3) {
  const point = Array.from(pos.slice(i, i + 3)),
    key = point.map((n) => Math.round(n * 100000)).join(",");
  if (!lookup.has(key)) {
    lookup.set(key, points.length);
    points.push(point);
  }
  mapping.push(lookup.get(key));
}
const faces = Array.from(ix, (i) => mapping[i]);
const neighbors = points.map(() => new Set());
for (let i = 0; i < faces.length; i += 3) {
  for (let j = 0; j < 3; j++) {
    const a = faces[i + j],
      b = faces[i + ((j + 1) % 3)];
    neighbors[a].add(b);
    neighbors[b].add(a);
  }
}
function polish(values, ratio) {
  return values.map((p, i) =>
    p.map((v, k) => {
      const adj = Array.from(neighbors[i]);
      return adj.length
        ? v * (1 - ratio) +
            (ratio * adj.reduce((sum, n) => sum + values[n][k], 0)) / adj.length
        : v;
    }),
  );
}
let xyz = points;
for (let n = 0; n < 3; n++) xyz = polish(xyz, 0.48);
let normals = xyz.map(() => [0, 0, 0]);
for (let i = 0; i < faces.length; i += 3) {
  const ids = faces.slice(i, i + 3);
  const [a, b, c] = ids.map((j) => xyz[j]);
  const u = b.map((n, k) => n - a[k]),
    v = c.map((n, k) => n - a[k]);
  for (const j of ids)
    for (let k = 0; k < 3; k++) {
      const l = (k + 1) % 3,
        m = (k + 2) % 3;
      normals[j][k] += u[l] * v[m] - v[l] * u[m];
    }
}
for (let n = 0; n < 2; n++) normals = polish(normals, 0.5);
require("./vessels.cjs")(xyz, normals, faces);
const out = Buffer.alloc(4 + xyz.length * 12 + faces.length * 2);
out.writeUInt32LE(xyz.length);
xyz.forEach((p, i) => {
  const normal = normals[i],
    len = Math.hypot(...normal) || 1;
  [...p, ...normal.map((n) => n / len)].forEach((n, k) =>
    out.writeInt16LE(Math.round(n * 32767), 4 + i * 12 + k * 2),
  );
});
faces.forEach((id, i) => out.writeUInt16LE(id, 4 + xyz.length * 12 + i * 2));
fs.writeFileSync(__dirname + "/public/heart.bin", out);
