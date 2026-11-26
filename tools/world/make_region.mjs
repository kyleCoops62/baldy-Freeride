// High-detail terrain region from USGS 3DEP 1 m lidar: world/<name>_dem.png (base grid, R*256+G dm) and
// world/<name>_fine.f32 (fine grid, metres) for the layer builder.  node tools/world/make_region.mjs dollar lat0 lat1 lon0 lon1 baseStep fineStep
import { fetchDEP } from './dep.mjs'; import { encode } from './tiles.mjs'; import { xOf, zOf } from './world.mjs'; import fs from 'fs';
const [name, ...a] = process.argv.slice(2); const [lat0, lat1, lon0, lon1, bs, fsz] = a.map(Number);
const x0 = xOf(lon0), x1 = xOf(lon1), z0 = zOf(lat1), z1 = zOf(lat0);
const grid = async step => { const nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1, dlon = (lon1 - lon0) / (nx - 1), dlat = (lat1 - lat0) / (nz - 1);
  return { nx, nz, g: await fetchDEP(lat0 - dlat / 2, lat1 + dlat / 2, lon0 - dlon / 2, lon1 + dlon / 2, nx, nz) }; };
const B = await grid(bs), F = await grid(fsz);
const px = new Uint8Array(B.nx * B.nz * 4); for (let i = 0; i < B.nx * B.nz; i++) { const v = Math.round(B.g[i] * 10); px[i * 4] = v >> 8; px[i * 4 + 1] = v & 255; px[i * 4 + 3] = 255; }
encode(px, B.nx, B.nz, `world/${name}_dem.png`, 'rgba');
fs.mkdirSync(process.env.HOME + '/Baldy-Freeride/worlddata/reg', { recursive: true });
fs.writeFileSync(`${process.env.HOME}/Baldy-Freeride/worlddata/reg/${name}_fine.f32`, Buffer.from(F.g.buffer));
const meta = { name, lat0, lat1, lon0, lon1, x0, x1, z0, z1, nx: B.nx, nz: B.nz, rw: F.nx, rh: F.nz };
fs.writeFileSync(`world/${name}.json`, JSON.stringify(meta)); console.log(meta, Math.min(...B.g), Math.max(...B.g));
