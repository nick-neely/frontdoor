import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const V = (...a) => new T.Vector3(...a);
const { sin, cos, PI } = Math;
const ink = 0x27_19_12;
const brass = 0xce_84_34;
const cream = 0xff_f6_ce;
const shell = new T.MeshStandardMaterial({
  flatShading: true,
  metalness: 0.23,
  roughness: 0.42,
  vertexColors: true,
});
const shine = new T.MeshBasicMaterial({ vertexColors: true });
const silk = new T.MeshBasicMaterial({
  depthWrite: false,
  forceSinglePass: true,
  opacity: 0.66,
  side: T.DoubleSide,
  transparent: true,
  vertexColors: true,
});
function assembly(parent, material) {
  const parts = [];
  function add(geometry, color) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute("uv");
    g.deleteAttribute("normal");
    const p = g.attributes.position;
    const c = new T.Color();
    const colors = [];
    for (let i = 0; i < p.count; i += 1) {
      c.set(
        typeof color === "function"
          ? color(p.getX(i), p.getY(i), p.getZ(i))
          : color
      );
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    parts.push(g);
  }
  return {
    add,
    finish() {
      const g = mergeGeometries(parts);
      g.computeVertexNormals();
      const m = new T.Mesh(g, material);
      m.userData.fixed = true;
      parent.add(m);
      return m;
    },
    line(points, r, col, n = 8) {
      add(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(points.map((p) => V(...p))),
          n,
          r,
          5,
          false
        ),
        col
      );
    },
    oval(x, y, z, a, b, d, col, angle = 0, n = 1) {
      add(
        new T.IcosahedronGeometry(1, n)
          .scale(a, b, d)
          .rotateY(angle)
          .translate(x, y, z),
        col
      );
    },
  };
}
function group(parent, x, y, z) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
const glowMap = (() => {
  const data = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < 128 * 128; i += 1) {
    const r =
      (((i % 128) - 63.5) ** 2 + (Math.floor(i / 128) - 63.5) ** 2) / 4096;
    data.set(
      [255, 255, 255, 255 * (0.7 * Math.exp(-19 * r) + 0.3 * Math.exp(-5 * r))],
      4 * i
    );
  }
  const map = new T.DataTexture(data, 128, 128);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
})();
function wing(parent, index) {
  const panel = assembly(parent, silk);
  const veins = assembly(parent, shine);
  // A curved leading edge, broad scalloped tip and pleated trailing edge.
  function pt(u, v) {
    const w = Math.max(0, sin(PI * u)) ** 0.52 * (0.14 + 0.15 * u);
    return [
      0.665 * u,
      0.05 * sin(PI * u) * (1 - v * v) - 0.03 * u * u,
      -0.165 * u + 0.035 * sin(PI * u) + w * (v - 0.19),
    ];
  }
  const verts = [];
  for (let i = 0; i < 24; i += 1) {
    for (let j = 0; j < 6; j += 1) {
      const a = i / 24;
      const b = (i + 1) / 24;
      const v = j / 6 - 0.5;
      const h = v + 1 / 6;
      verts.push(
        ...pt(a, v),
        ...pt(a, h),
        ...pt(b, h),
        ...pt(b, h),
        ...pt(b, v),
        ...pt(a, v)
      );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  panel.add(g, (x) =>
    new T.Color(0xe5_89_31).lerp(new T.Color(0xf8_f7_f3), Math.min(1, x * 2.3))
  );
  panel.finish();
  for (const v of [-0.5, 0.5, 0.18]) {
    const points = Array.from({ length: 25 }, (_, i) =>
      pt((1 - cos((i * PI) / 24)) / 2, v)
    );
    veins.line(
      points,
      v === 0.5 ? 0.006 : 0.003,
      v === 0.5 ? cream : 0xf6_c6_74,
      24
    );
  }
  for (const u of [0.17, 0.39, 0.62]) {
    veins.line(
      [pt(u, 0.18), pt(u + 0.16, -0.07), pt(u + 0.31, -0.5)],
      0.0026,
      0xff_df_9e
    );
  }
  for (let i = 0; i <= index; i += 1) {
    veins.oval(...pt(0.91 - 0.061 * i, 0.33), 0.013, 0.006, 0.009, cream);
  }
  veins.finish();
}
export function createFirefly(index = 0) {
  const root = new T.Group();
  const body = assembly(root, shell);
  const head = group(root, 0, 0.018, 0.298);
  const face = assembly(head, shell);
  const spark = assembly(head, shine);
  const legs = group(root, 0, -0.07, 0.081);
  const feet = assembly(legs, shell);
  const tint = [0x87_41_22, 0xb8_5b_1c, 0x60_33_28][index % 3];
  body.oval(0, 0, 0.092, 0.18, 0.154, 0.193, ink, 0, 2);
  body.oval(0, 0.018, 0.186, 0.184, 0.157, 0.101, brass);
  body.oval(0, 0.031, 0.194, 0.176, 0.154, 0.098, tint);
  face.oval(0, 0, 0.034, 0.175, 0.148, 0.15, 0x46_27_1c, 0, 2);
  const sides = [];
  for (const s of [-1, 1]) {
    const side = group(root, s * 0.087, 0.115, 0.129);
    side.scale.x = s;
    const cover = group(side, 0, 0, 0);
    const casework = assembly(cover, shell);
    casework.oval(
      0.026,
      0.006,
      -0.215,
      0.1,
      0.061,
      0.241,
      0x37_23_1b,
      -0.12,
      2
    );
    casework.oval(0.026, 0.012, -0.208, 0.093, 0.062, 0.233, tint, -0.12, 2);
    casework.line(
      [
        [0.034, 0.045, -0.036],
        [0.06, 0.071, -0.175],
        [0.072, 0.053, -0.37],
      ],
      0.006,
      brass
    );
    for (let i = 0; i <= index; i += 1) {
      casework.oval(
        0.018,
        0.057 + i * 0.006,
        -0.334 + i * 0.048,
        0.018,
        0.009,
        0.021,
        cream
      );
    }
    casework.finish();
    const flight = group(side, 0.023, -0.027, -0.025);
    wing(flight, index);
    sides.push({ cover, flight });
    face.oval(0.108 * s, 0.01, 0.108, 0.079, 0.094, 0.065, brass, s * 0.64);
    face.oval(
      0.115 * s,
      0.012,
      0.118,
      0.075,
      0.088,
      0.065,
      0x12_0d_0b,
      s * 0.64,
      2
    );
    spark.oval(0.12 * s - 0.016, 0.051, 0.17, 0.02, 0.021, 0.016, cream);
    spark.oval(0.143 * s, -0.014, 0.173, 0.008, 0.008, 0.008, 0xff_bd_58);
    face.oval(0.067 * s, -0.065, 0.147, 0.028, 0.014, 0.014, 0xbf_54_25);
    const tip = [s * (0.177 + 0.018 * index), 0.237 + 0.032 * index, 0.166];
    face.line(
      [
        [s * 0.053, 0.106, 0.052],
        [s * 0.09, 0.194, 0.086],
        [s * 0.14, tip[1], 0.12],
        tip,
      ],
      0.01,
      ink
    );
    face.oval(...tip, 0.023, 0.022, 0.027, brass);
    spark.oval(tip[0], tip[1] + 0.007, 0.178, 0.017, 0.016, 0.019, 0xff_ce_64);
    for (let j = -1; j <= 1; j += 1) {
      const end = [s * (0.173 + 0.012 * j), -0.164, j * 0.165];
      feet.line(
        [
          [s * 0.096, 0.014, j * 0.071],
          [s * 0.188, -0.041, j * 0.108],
          [s * 0.201, -0.072, j * 0.127],
          end,
        ],
        0.012,
        ink,
        6
      );
      feet.oval(...end, 0.023, 0.018, 0.038, 0x5b_30_19, s * 0.32);
      feet.oval(s * 0.202, -0.071, j * 0.127, 0.017, 0.017, 0.017, brass, 0, 0);
    }
  }
  face.finish();
  spark.finish();
  feet.finish();
  const lamp = shine.clone();
  const bulb = assembly(root, lamp);
  const profile = [
    [-0.49, 0],
    [-0.475, 0.065],
    [-0.435, 0.113],
    [-0.373, 0.15],
    [-0.364, 0.146],
    [-0.35, 0.16],
    [-0.25, 0.18],
    [-0.237, 0.17],
    [-0.22, 0.181],
    [-0.126, 0.16],
    [-0.061, 0.104],
    [-0.04, 0],
  ];
  const glass = new T.LatheGeometry(
    profile.map(([z, r]) => new T.Vector2(r, z)),
    20
  )
    .rotateX(PI / 2)
    .scale(1, 0.94, 1)
    .translate(0, -0.021, 0);
  bulb.add(glass, (x, y, z) =>
    new T.Color(0xff_7b_11).lerp(
      new T.Color(0xff_f8_bb),
      Math.max(0, 1 - ((z + 0.313) / 0.168) ** 2) * (0.82 - y)
    )
  );
  bulb.finish();
  for (const [z, r, w, c] of [
    [-0.365, 0.147, 0.007, brass],
    [-0.237, 0.172, 0.008, brass],
    [-0.127, 0.16, 0.024, ink],
    [-0.15, 0.166, 0.007, brass],
    [-0.48, 0.06, 0.009, brass],
  ]) {
    body.add(
      new T.TorusGeometry(r, w, 5, 20)
        .scale(1, 0.94, 1)
        .translate(0, -0.021, z),
      c
    );
  }
  body.finish();
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      blending: T.AdditiveBlending,
      color: 0xff_93_1e,
      depthWrite: false,
      map: glowMap,
    })
  );
  halo.position.set(0, -0.021, -0.31);
  root.add(halo);
  const low = new T.Color(0xfb_86_29);
  const high = new T.Color(0xff_f8_e9).multiplyScalar(1.52);
  // June nods slowly, Pip bobs and Scout searches from side to side.
  const nod = [0.09, 0.17, 0.055][index];
  const scan = [0.115, 0.085, 0.28][index];
  function animate(t, exertion = 0, load = 0, tending = 0) {
    const phase = t * 3.4 + index * 2.1;
    const beat = t * (41 + index * 1.6) + index;
    for (const { cover, flight } of sides) {
      cover.rotation.y = -0.67 * exertion;
      cover.rotation.x = 0.045 + 0.41 * exertion;
      flight.scale.set(0.69 + 0.31 * exertion, 1, 0.76 + 0.24 * exertion);
      flight.rotation.y = 1.34 * (1 - exertion);
      flight.rotation.z = 0.14 + exertion * (0.22 + 0.74 * sin(beat));
      flight.rotation.x = 0.07 + 0.32 * cos(beat) * exertion;
    }
    head.rotation.x = nod * sin(phase) + 0.32 * tending;
    head.rotation.y = scan * sin(phase * 0.53) * (1 - tending);
    head.rotation.z = scan * 0.5 * sin(phase * 0.74) * (1 - exertion);
    legs.rotation.x = exertion * 0.49;
    legs.scale.y = 1 - 0.58 * exertion;
    const heat = 0.16 + 0.76 * load + 0.075 * sin(phase);
    lamp.color.copy(low).lerp(high, heat);
    halo.scale.setScalar(1.03 + heat * 1.06);
    halo.material.opacity = 0.45 + 0.54 * heat;
  }
  animate(0);
  return { animate, root };
}
